"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, MessageCircle, RefreshCw, Wallet } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PriceBadge, StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { farmerApi, formatRupiah } from "@/lib/api";
import { normalizeSlug } from "@/lib/marketplace";
import type { FarmerAllocation, WhatsAppLogAPI } from "@/types/api";

const QUICK_REASONS = [
  "Curah hujan tinggi",
  "Serangan hama/penyakit",
  "Sebagian belum matang",
  "Kendala angkutan",
];

export default function FarmerAllocationsPage() {
  const { user } = useAuth();
  const { openOrCreateChat } = useMarketplace();
  const { showSnack } = useTheme();
  const router = useRouter();

  const [allocations, setAllocations] = useState<FarmerAllocation[]>([]);
  const [waLogs, setWaLogs] = useState<WhatsAppLogAPI[]>([]);
  const [waBusyId, setWaBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"ALL" | "WAITING" | "CONFIRMED" | "COMPLETED">("ALL");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [partialKgMap, setPartialKgMap] = useState<Record<string, number>>({});
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [openPartialId, setOpenPartialId] = useState<string | null>(null);
  const [acceptTarget, setAcceptTarget] = useState<FarmerAllocation | null>(null);
  const [shortfallConfirmTarget, setShortfallConfirmTarget] =
    useState<FarmerAllocation | null>(null);

  const loadAllocations = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [res, waRes] = await Promise.all([
        farmerApi.listAllocations(1, 50),
        farmerApi.listWhatsAppLogs().catch(() => ({ data: [] as WhatsAppLogAPI[] })),
      ]);
      setAllocations(res.data || []);
      setWaLogs(waRes.data || []);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar pesanan. Periksa sinyal internet Anda."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "FARMER") {
      Promise.resolve().then(() => loadAllocations());
    }
  }, [user, loadAllocations]);

  const handleRespond = async (
    alloc: FarmerAllocation,
    action: "ACCEPT" | "PARTIAL_OR_REJECT"
  ) => {
    setBusyId(alloc.allocation_id);
    try {
      const confirmed =
        action === "ACCEPT"
          ? alloc.my_quota_kg
          : Math.max(
              0,
              Math.min(
                partialKgMap[alloc.allocation_id] ?? Math.round(alloc.my_quota_kg * 0.5),
                alloc.my_quota_kg - 1
              )
            );
      const res = await farmerApi.respondAllocation(alloc.allocation_id, {
        action,
        confirmed_volume_kg: confirmed,
        reason:
          action === "PARTIAL_OR_REJECT"
            ? reasonMap[alloc.allocation_id] || QUICK_REASONS[0]
            : undefined,
      });
      showSnack(
        res.data.message ||
          (action === "ACCEPT"
            ? `Pesanan ${alloc.my_quota_kg} kg ${alloc.commodity} berhasil diterima`
            : "Laporan stok turun terkirim tanpa denda")
      );
      setOpenPartialId(null);
      setAcceptTarget(null);
      setShortfallConfirmTarget(null);
      await loadAllocations();
    } catch (err) {
      showSnack(
        err instanceof Error
          ? err.message
          : "Gagal memproses pesanan. Periksa koneksi internet Anda."
      );
    } finally {
      setBusyId(null);
    }
  };

  const openChatForAlloc = async (alloc: FarmerAllocation) => {
    await openOrCreateChat({
      slug: normalizeSlug(alloc.commodity),
      orderId: alloc.order_id,
      txId: alloc.order_id.slice(0, 14).toUpperCase(),
      qtyKg: alloc.my_quota_kg,
      buyerName: `Pembeli ${alloc.buyer_area}`,
      buyerId: alloc.order_id.slice(0, 10),
      buyerArea: alloc.buyer_area,
      farmerId: user?.user_id,
      farmerName: user?.name || "Kebun Petani",
      farmerArea: `${user?.district || "Lembang"}, ${user?.regency || "Kab. Bandung Barat"}`,
    });
    router.push("/chat");
  };

  const handleQuickWaReply = async (
    log: WhatsAppLogAPI,
    action: "ACCEPT" | "PARTIAL_OR_REJECT"
  ) => {
    const matched = allocations.find((a) => a.allocation_id === log.allocation_id);
    const quota = matched?.my_quota_kg || 100;
    const confirmedKg = action === "ACCEPT" ? quota : Math.max(10, Math.round(quota * 0.5));
    setWaBusyId(log.log_id);
    try {
      const res = await farmerApi.replyWhatsAppLog(log.log_id, {
        action,
        confirmed_volume_kg: confirmedKg,
        reason: action === "PARTIAL_OR_REJECT" ? "Stok kebun berkurang (balas cepat WA)" : undefined,
      });
      showSnack(res.data.message || "Konfirmasi dari WhatsApp berhasil disimpan");
      await loadAllocations();
    } catch (err) {
      showSnack(
        err instanceof Error ? err.message : "Gagal memproses balasan WhatsApp."
      );
    } finally {
      setWaBusyId(null);
    }
  };

  const waitingCount = allocations.filter(
    (a) => a.allocation_status === "WAITING_CONFIRMATION"
  ).length;
  const completedCount = allocations.filter(
    (a) => a.allocation_status === "COMPLETED"
  ).length;

  const filtered = allocations.filter((a) => {
    if (filter === "WAITING") return a.allocation_status === "WAITING_CONFIRMATION";
    if (filter === "CONFIRMED") {
      return (
        a.allocation_status === "CONFIRMED" ||
        a.allocation_status === "CONFIRMED_FOR_HARVEST" ||
        a.allocation_status === "PARTIAL_CONFIRMED"
      );
    }
    if (filter === "COMPLETED") return a.allocation_status === "COMPLETED";
    return true;
  });

  return (
    <AppShell requiredRole="FARMER" badgeCount={waitingCount} showTopBar={false}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium m-0">Pesanan Masuk dan Rekap Dana</h1>
          <div className="text-sm mt-0.5" style={{ color: "var(--m3-ink-sub)" }}>
            Terima pesanan pembeli, laporkan stok turun, dan pantau dana cair
          </div>
        </div>

        <Link href="/farmer/payouts" className="m3-btn m3-btn-primary-tonal w-full sm:w-auto">
          <Wallet className="w-4 h-4" aria-hidden="true" />
          <span>Rekap Dana</span>
        </Link>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
        {(
          [
            ["ALL", `Semua (${allocations.length})`],
            ["WAITING", `Menunggu Konfirmasi (${waitingCount})`],
            ["CONFIRMED", "Siap Panen"],
            ["COMPLETED", `Selesai & Cair (${completedCount})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`m3-chip ${filter === key ? "active" : ""}`}
          >
            {filter === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {loadError ? (
        <div role="alert" className="p-5 rounded-[24px] m3-guard-red space-y-3">
          <div className="text-base font-medium">{loadError}</div>
          <button
            type="button"
            onClick={loadAllocations}
            className="m3-btn"
            style={{ backgroundColor: "var(--m3-error-fill)", color: "var(--m3-on-error-fill)" }}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="m3-group" aria-busy="true">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="m3-group-item h-28 animate-pulse"
              style={{ backgroundColor: "var(--m3-surface-mid)" }}
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-base" style={{ color: "var(--m3-ink-sub)" }}>
          Belum ada pesanan pada kategori ini.
        </div>
      ) : (
        <div className="m3-group">
          {filtered.map((a) => {
            const ratio = a.reference_price_per_kg
              ? Math.round((a.offered_price_per_kg / a.reference_price_per_kg) * 100)
              : 100;
            const waiting = a.allocation_status === "WAITING_CONFIRMATION";
            const currentReason = reasonMap[a.allocation_id] || QUICK_REASONS[0];

            return (
              <div key={a.allocation_id} className="m3-group-item space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={a.allocation_status} mode="hulu" />
                      {waiting ? (
                        <span
                          className="text-xs font-medium px-2.5 py-1 rounded-full"
                          style={{
                            backgroundColor: "var(--m3-surface-low)",
                            color: "var(--m3-ink-sub)",
                          }}
                        >
                          Sisa waktu 18 jam
                        </span>
                      ) : null}
                      <PriceBadge status={a.price_status} suffix={`(${ratio}%)`} />
                    </div>
                    <div className="text-lg font-medium">
                      {a.my_quota_kg} kg {a.commodity}
                    </div>
                    <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                      Pembeli {a.buyer_area} (panen{" "}
                      {formatDateIndo(a.harvest_deadline)} • total pool {a.total_pool_kg} kg)
                    </div>
                  </div>

                  <div className="sm:text-right">
                    <div
                      className="num text-xl font-semibold"
                      style={{ color: "var(--m3-primary)" }}
                    >
                      {formatRupiah(a.estimated_gross_revenue)}
                    </div>
                    <div className="num text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                      {formatRupiah(a.offered_price_per_kg)} per kg
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {waiting ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === a.allocation_id}
                        onClick={() => setAcceptTarget(a)}
                        className="m3-btn m3-btn-filled"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Terima Pesanan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenPartialId(
                            openPartialId === a.allocation_id ? null : a.allocation_id
                          )
                        }
                        className="m3-btn m3-btn-outlined"
                      >
                        Lapor Stok Turun
                      </button>
                    </>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => openChatForAlloc(a)}
                    className="m3-btn m3-btn-tonal"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Chat Pembeli</span>
                  </button>
                </div>

                {waiting && openPartialId === a.allocation_id ? (
                  <div
                    className="p-4 rounded-2xl space-y-4 mt-2"
                    style={{ backgroundColor: "var(--m3-surface-low)" }}
                  >
                    <div className="space-y-2">
                      <div
                        className="text-sm font-medium"
                        style={{ color: "var(--m3-ink-sub)" }}
                      >
                        Pilih Alasan di Kebun
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {QUICK_REASONS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            aria-pressed={currentReason === chip}
                            onClick={() =>
                              setReasonMap((prev) => ({
                                ...prev,
                                [a.allocation_id]: chip,
                              }))
                            }
                            className={`m3-chip ${currentReason === chip ? "active" : ""}`}
                            style={{ minHeight: 42, fontSize: 14 }}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-3">
                      <div className="flex-1 min-w-[200px] space-y-1.5">
                        <label
                          htmlFor={`partial-kg-${a.allocation_id}`}
                          className="block text-sm font-medium"
                          style={{ color: "var(--m3-ink-sub)" }}
                        >
                          Jumlah Sanggup Disetor (kurang dari {a.my_quota_kg} kg)
                        </label>
                        <input
                          id={`partial-kg-${a.allocation_id}`}
                          type="number"
                          min={0}
                          max={Math.max(0, a.my_quota_kg - 1)}
                          value={
                            partialKgMap[a.allocation_id] ??
                            Math.round(a.my_quota_kg * 0.5)
                          }
                          onChange={(e) =>
                            setPartialKgMap((prev) => ({
                              ...prev,
                              [a.allocation_id]: Number(e.target.value),
                            }))
                          }
                          className="m3-input num w-full"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={busyId === a.allocation_id}
                        onClick={() => setShortfallConfirmTarget(a)}
                        className="m3-btn m3-btn-filled w-full sm:w-auto"
                      >
                        {busyId === a.allocation_id ? "Mengirim..." : "Kirim Laporan"}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <section className="m3-section-rule space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-medium m-0">
              Pesan WhatsApp Pesanan Masuk
            </h2>
            <div className="text-xs" style={{ color: "var(--m3-ink-sub)" }}>
              Terima pesanan atau laporkan stok berkurang langsung dari pesan WhatsApp dalam 24 jam
            </div>
          </div>
          <span
            className="px-3 py-1 rounded-full text-xs font-medium"
            style={{
              backgroundColor: "var(--m3-primary-container)",
              color: "var(--m3-on-primary-container)",
            }}
          >
            {waLogs.length} log pesan
          </span>
        </div>

        {waLogs.length === 0 ? (
          <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
            Belum ada pesan WhatsApp pesanan masuk.
          </div>
        ) : (
          <div className="m3-group">
            {waLogs.map((log) => {
              const canReply =
                log.direction === "OUTBOUND" &&
                log.status === "SENT" &&
                allocations.some(
                  (a) =>
                    a.allocation_id === log.allocation_id &&
                    a.allocation_status === "WAITING_CONFIRMATION"
                );
              return (
                <div key={log.log_id} className="m3-group-item space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        log.direction === "OUTBOUND" ? "m3-guard-green" : "m3-btn-primary-tonal"
                      }`}
                    >
                      {log.direction === "OUTBOUND" ? "Pesan Masuk" : "Balasan Anda"}
                    </span>
                    <span className="text-xs num" style={{ color: "var(--m3-ink-muted)" }}>
                      {log.phone} • {log.status}
                    </span>
                  </div>
                  <div className="text-sm leading-relaxed">{log.message}</div>
                  {canReply ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={waBusyId === log.log_id}
                        onClick={() => void handleQuickWaReply(log, "ACCEPT")}
                        className="m3-btn m3-btn-filled"
                        style={{ minHeight: 40, padding: "0 16px", fontSize: 13 }}
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Terima Pesanan</span>
                      </button>
                      <button
                        type="button"
                        disabled={waBusyId === log.log_id}
                        onClick={() => void handleQuickWaReply(log, "PARTIAL_OR_REJECT")}
                        className="m3-btn m3-btn-tonal"
                        style={{ minHeight: 40, padding: "0 16px", fontSize: 13 }}
                      >
                        Lapor Stok Kurang 50%
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(acceptTarget)}
        title={`Terima Pesanan ${acceptTarget?.my_quota_kg || 0} kg?`}
        description="Kuota panen Anda akan dikunci untuk pengiriman sesuai jadwal."
        items={
          acceptTarget
            ? [
                { label: "Komoditas", value: acceptTarget.commodity },
                { label: "Jumlah", value: `${acceptTarget.my_quota_kg} kg` },
                {
                  label: "Harga",
                  value: `${formatRupiah(acceptTarget.offered_price_per_kg)}/kg`,
                },
                {
                  label: "Batas Panen",
                  value: formatDateIndo(acceptTarget.harvest_deadline),
                },
                {
                  label: "Perkiraan Dana Cair",
                  value: formatRupiah(acceptTarget.estimated_gross_revenue),
                  highlight: true,
                },
              ]
            : []
        }
        confirmLabel="Terima"
        busy={Boolean(busyId)}
        onConfirm={() => {
          if (acceptTarget) handleRespond(acceptTarget, "ACCEPT");
        }}
        onCancel={() => setAcceptTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(shortfallConfirmTarget)}
        title="Lapor Stok Turun?"
        description="Sisa kuota yang tidak terpenuhi dialihkan otomatis ke petani cadangan dalam radius 30 km tanpa denda."
        items={
          shortfallConfirmTarget
            ? (() => {
                const cap = Math.max(
                  0,
                  Math.min(
                    partialKgMap[shortfallConfirmTarget.allocation_id] ??
                      Math.round(shortfallConfirmTarget.my_quota_kg * 0.5),
                    shortfallConfirmTarget.my_quota_kg - 1
                  )
                );
                const rem = Math.max(0, shortfallConfirmTarget.my_quota_kg - cap);
                return [
                  {
                    label: "Kuota Awal",
                    value: `${shortfallConfirmTarget.my_quota_kg} kg`,
                  },
                  { label: "Sanggup Disetor", value: `${cap} kg` },
                  {
                    label: "Dialihkan Otomatis",
                    value: `${rem} kg`,
                    highlight: true,
                  },
                  {
                    label: "Alasan",
                    value:
                      reasonMap[shortfallConfirmTarget.allocation_id] ||
                      QUICK_REASONS[0],
                  },
                ];
              })()
            : []
        }
        confirmLabel="Kirim Laporan"
        tone="warning"
        busy={Boolean(busyId)}
        onConfirm={() => {
          if (shortfallConfirmTarget) {
            void handleRespond(shortfallConfirmTarget, "PARTIAL_OR_REJECT");
          }
        }}
        onCancel={() => setShortfallConfirmTarget(null)}
      />
    </AppShell>
  );
}
