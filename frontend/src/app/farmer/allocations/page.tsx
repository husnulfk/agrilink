"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  MessageCircle,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PriceBadge, StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { buildAdminWhatsAppUrl, farmerApi, formatRupiah } from "@/lib/api";
import type { FarmerAllocation } from "@/types/api";

const QUICK_REASONS = [
  "Curah hujan tinggi",
  "Serangan hama/penyakit",
  "Sebagian belum matang",
  "Kendala angkutan",
];

export default function FarmerAllocationsPage() {
  const { user } = useAuth();
  const [allocations, setAllocations] = useState<FarmerAllocation[]>([]);
  const [filter, setFilter] = useState<"ALL" | "WAITING" | "CONFIRMED" | "COMPLETED">("ALL");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [partialKgMap, setPartialKgMap] = useState<Record<string, number>>({});
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [openPartialId, setOpenPartialId] = useState<string | null>(null);
  const [acceptTarget, setAcceptTarget] = useState<FarmerAllocation | null>(null);

  const loadAllocations = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await farmerApi.listAllocations(1, 50);
      setAllocations(res.data || []);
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
      loadAllocations();
    }
  }, [user, loadAllocations]);

  const handleRespond = async (
    alloc: FarmerAllocation,
    action: "ACCEPT" | "PARTIAL_OR_REJECT"
  ) => {
    setBusyId(alloc.allocation_id);
    setMessage(null);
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
      setMessage({
        type: "ok",
        text:
          res.data.message ||
          (action === "ACCEPT"
            ? `Pesanan ${alloc.my_quota_kg} kg ${alloc.commodity} disetujui.`
            : "Laporan stok turun terkirim."),
      });
      setOpenPartialId(null);
      setAcceptTarget(null);
      await loadAllocations();
    } catch (err) {
      setMessage({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Gagal memproses pesanan. Periksa koneksi internet Anda.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const waitingCount = allocations.filter(
    (a) => a.allocation_status === "WAITING_CONFIRMATION"
  ).length;
  const completedAllocs = allocations.filter((a) => a.allocation_status === "COMPLETED");
  const totalDanaCair = completedAllocs.reduce(
    (sum, a) => sum + (a.estimated_gross_revenue || 0),
    0
  );
  const totalKuotaTerkunci = allocations
    .filter((a) => a.allocation_status !== "WAITING_CONFIRMATION")
    .reduce((sum, a) => sum + (a.my_quota_kg || 0), 0);

  const filtered = allocations.filter((a) => {
    if (filter === "WAITING") return a.allocation_status === "WAITING_CONFIRMATION";
    if (filter === "CONFIRMED")
      return (
        a.allocation_status === "CONFIRMED" ||
        a.allocation_status === "CONFIRMED_FOR_HARVEST" ||
        a.allocation_status === "PARTIAL_CONFIRMED"
      );
    if (filter === "COMPLETED") return a.allocation_status === "COMPLETED";
    return true;
  });

  const waHelpGeneral = buildAdminWhatsAppUrl(
    `Halo Admin AgriLink Jabar, saya petani ${user?.name || ""} butuh bantuan mengenai pesanan dan pencairan dana.`
  );

  return (
    <AppShell requiredRole="FARMER" badgeCount={waitingCount}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#112416]">
            Pesanan Masuk &amp; Rekap Pendapatan
          </h1>
          <p className="text-base lg:text-sm text-[#4F6153] mt-0.5">
            Terima pesanan pembeli, laporkan kendala stok, dan pantau uang masuk Anda.
          </p>
        </div>

        <a
          href={waHelpGeneral}
          target="_blank"
          rel="noreferrer"
          className="agri-control px-4 bg-[#EDF6E8] border-2 border-[#A8D69E] text-[#164E1C] hover:bg-[#E4F6E0] text-base lg:text-sm font-extrabold inline-flex items-center gap-2 whitespace-nowrap"
        >
          <MessageCircle className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
          <span>Hubungi WhatsApp Admin</span>
        </a>
      </div>

      {/* Ringkasan Uang Masuk */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl bg-[#EDF6E8] border-2 border-[#A8D69E] p-5 lg:p-4">
          <div className="text-base lg:text-sm font-bold text-[#164E1C] flex items-center gap-2">
            <Wallet className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
            <span>Total Dana Cair (Selesai)</span>
          </div>
          <div className="font-mono-code text-2xl lg:text-xl font-extrabold text-[#112416] mt-1">
            {formatRupiah(totalDanaCair)}
          </div>
        </div>
        <div className="agri-card p-5 lg:p-4">
          <div className="text-base lg:text-sm font-bold text-[#4F6153]">Total Kuota Siap Panen</div>
          <div className="font-mono-code text-2xl lg:text-xl font-extrabold text-[#112416] mt-1">
            {totalKuotaTerkunci} kg
          </div>
        </div>
        <div className="agri-card p-5 lg:p-4">
          <div className="text-base lg:text-sm font-bold text-[#4F6153]">Menunggu Konfirmasi</div>
          <div className="font-mono-code text-2xl lg:text-xl font-extrabold text-[#6E4B00] mt-1">
            {waitingCount} pesanan
          </div>
        </div>
      </div>

      {/* Filter Status */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["ALL", `Semua (${allocations.length})`],
            ["WAITING", `Menunggu Konfirmasi (${waitingCount})`],
            ["CONFIRMED", "Siap Panen"],
            ["COMPLETED", `Selesai (${completedAllocs.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`min-h-12 lg:min-h-10 px-4 lg:px-3.5 rounded-xl text-base lg:text-sm font-bold cursor-pointer transition border-2 ${
              filter === key
                ? "bg-[#0D2914] text-white border-[#0D2914]"
                : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#EDF6E8]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {message ? (
        <div
          role="status"
          className={`rounded-2xl p-4 text-base font-bold ${
            message.type === "err" ? "agri-guardrail-red" : "agri-guardrail-green"
          }`}
        >
          {message.text}
        </div>
      ) : null}

      {loadError ? (
        <div role="alert" className="rounded-2xl agri-guardrail-red p-5 space-y-3">
          <div className="text-base font-extrabold">{loadError}</div>
          <button
            type="button"
            onClick={loadAllocations}
            className="agri-control px-5 bg-[#8F1717] text-white text-base font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-5 h-5" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2].map((i) => (
            <div key={i} className="agri-card p-5 space-y-3">
              <div className="h-6 w-52 rounded bg-[#E6ECE3] animate-pulse" />
              <div className="h-5 w-72 rounded bg-[#E6ECE3] animate-pulse" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="agri-card p-8 text-center text-base text-[#4F6153]">
          Belum ada pesanan pada kategori ini.
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((a, idx) => {
            const ratio = a.reference_price_per_kg
              ? Math.round((a.offered_price_per_kg / a.reference_price_per_kg) * 100)
              : 100;
            const waiting = a.allocation_status === "WAITING_CONFIRMATION";
            const currentReason = reasonMap[a.allocation_id] || QUICK_REASONS[0];

            return (
              <div key={a.allocation_id} className="agri-card bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#4F6153]">
                        Pesanan #{idx + 1} • {a.buyer_area}
                      </span>
                      <StatusBadge status={a.allocation_status} mode="hulu" />
                    </div>
                    <h2 className="text-xl font-extrabold text-[#112416]">
                      {a.commodity}: Kuota Anda{" "}
                      <span className="font-mono-code">{a.my_quota_kg} kg</span>
                    </h2>
                    <p className="text-base text-[#334738]">
                      Total Pesanan Bersama:{" "}
                      <strong className="font-mono-code">{a.total_pool_kg} kg</strong> • Batas
                      Panen: <strong>{formatDateIndo(a.harvest_deadline)}</strong>
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-sm font-semibold text-[#4F6153]">
                      {a.allocation_status === "COMPLETED"
                        ? "Dana Cair Diterima"
                        : "Perkiraan Dana Cair"}
                    </div>
                    <div className="font-mono-code text-2xl font-extrabold text-[#164E1C]">
                      {formatRupiah(a.estimated_gross_revenue)}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F7F9F5] border border-[#D8E0D4] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-base">
                    <span>
                      Harga Tawar:{" "}
                      <strong className="font-mono-code text-lg text-[#112416]">
                        {formatRupiah(a.offered_price_per_kg)}/kg
                      </strong>{" "}
                      (Acuan Jabar{" "}
                      <strong className="font-mono-code text-[#334738]">
                        {formatRupiah(a.reference_price_per_kg)}/kg
                      </strong>
                      )
                    </span>
                    <PriceBadge status={a.price_status} suffix={`(${ratio}%)`} />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  {waiting ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === a.allocation_id}
                        onClick={() => setAcceptTarget(a)}
                        className="agri-control px-6 bg-[#0D2914] hover:bg-[#13351A] text-white text-base font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <Check className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
                        <span>Terima Pesanan ({a.my_quota_kg} kg)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenPartialId(
                            openPartialId === a.allocation_id ? null : a.allocation_id
                          )
                        }
                        className="agri-control px-5 bg-white border-2 border-[#6E4B00] text-[#6E4B00] hover:bg-[#FFF3C4] text-base font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                        <span>Lapor Stok Turun</span>
                      </button>
                    </>
                  ) : null}

                  <a
                    href={buildAdminWhatsAppUrl(
                      `Halo Admin AgriLink Jabar, saya petani ${user?.name || ""} butuh bantuan soal pesanan ${a.commodity} (${a.my_quota_kg} kg, area ${a.buyer_area}).`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="agri-control px-4 bg-white border-2 border-[#A8D69E] text-[#164E1C] hover:bg-[#EDF6E8] text-base font-bold inline-flex items-center gap-2"
                  >
                    <MessageCircle className="w-5 h-5" aria-hidden="true" />
                    <span>Hubungi WhatsApp Admin</span>
                  </a>
                </div>

                {waiting && openPartialId === a.allocation_id ? (
                  <div className="rounded-2xl agri-guardrail-yellow p-5 space-y-4">
                    <div className="space-y-2">
                      <span className="block text-base font-extrabold">
                        Pilih Alasan di Kebun:
                      </span>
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
                            className={`min-h-12 px-4 rounded-xl text-sm font-bold cursor-pointer transition border-2 ${
                              currentReason === chip
                                ? "bg-[#0D2914] text-white border-[#0D2914]"
                                : "bg-white text-[#6E4B00] border-[#E5C158]"
                            }`}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-3">
                      <div className="flex-1 min-w-[200px]">
                        <label
                          htmlFor={`partial-kg-${a.allocation_id}`}
                          className="block text-base font-bold mb-1.5"
                        >
                          Jumlah Sanggup Disetor (kg, kurang dari {a.my_quota_kg} kg)
                        </label>
                        <input
                          id={`partial-kg-${a.allocation_id}`}
                          type="number"
                          min={0}
                          max={a.my_quota_kg - 1}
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
                          className="agri-control w-full border-2 border-[#E5C158] bg-white px-4 font-mono-code text-xl font-extrabold text-[#112416]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={busyId === a.allocation_id}
                        onClick={() => handleRespond(a, "PARTIAL_OR_REJECT")}
                        className="agri-control px-6 bg-[#0D2914] text-white text-base font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        {busyId === a.allocation_id ? "Mengirim..." : "Kirim Laporan Stok"}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(acceptTarget)}
        title="Konfirmasi Terima Pesanan"
        description="Dengan menyetujui pesanan ini, kuota panen Anda dikunci untuk pengiriman sesuai jadwal."
        items={
          acceptTarget
            ? [
                { label: "Komoditas", value: acceptTarget.commodity },
                { label: "Jumlah Pesanan", value: `${acceptTarget.my_quota_kg} kg` },
                {
                  label: "Harga per Kg",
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
        confirmLabel="Ya, Terima Pesanan"
        busy={Boolean(busyId)}
        onConfirm={() => {
          if (acceptTarget) handleRespond(acceptTarget, "ACCEPT");
        }}
        onCancel={() => setAcceptTarget(null)}
      />
    </AppShell>
  );
}
