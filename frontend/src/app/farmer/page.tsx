"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, MessageCircle, Plus, RefreshCw, Wallet } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CountUp } from "@/components/CountUp";
import { PriceBarChart } from "@/components/PriceBarChart";
import {
  PriceBadge,
  StatusBadge,
  categoryLabel,
  commodityImage,
  formatDateIndo,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { farmerApi, formatRupiah, publicApi } from "@/lib/api";
import { getStockPhotoLocal } from "@/lib/activity";
import { inferCommodityCategory, normalizeSlug } from "@/lib/marketplace";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import type {
  FarmerAllocation,
  FarmerDashboardAPI,
  FarmerStock,
  MarketBenchmark,
} from "@/types/api";

const PRICE_TABS = [
  { slug: "beras_medium_jabar", label: "Beras" },
  { slug: "jagung_manis", label: "Jagung" },
  { slug: "cabai_merah_keriting", label: "Cabai" },
  { slug: "kubis_hijau", label: "Kubis" },
  { slug: "tomat_merah", label: "Tomat" },
  { slug: "bawang_merah", label: "Bawang" },
  { slug: "jahe_merah", label: "Jahe" },
  { slug: "pisang_ambon", label: "Pisang" },
  { slug: "mangga_gedong_gincu", label: "Mangga" },
  { slug: "kopi_arabika_jabar", label: "Kopi" },
  { slug: "kelapa_tua_jabar", label: "Kelapa" },
  { slug: "tembakau_garut", label: "Tembakau" },
];

const QUICK_SHORTFALL_REASONS = [
  "Curah hujan tinggi di lahan",
  "Serangan hama / penyakit",
  "Sebagian belum matang",
  "Kendala angkutan kebun",
];

export default function FarmerDashboardPage() {
  const { user } = useAuth();
  const { openOrCreateChat } = useMarketplace();
  const { showSnack } = useTheme();
  const router = useRouter();

  const [stocks, setStocks] = useState<FarmerStock[]>([]);
  const [allocations, setAllocations] = useState<FarmerAllocation[]>([]);
  const [dashboard, setDashboard] = useState<FarmerDashboardAPI | null>(null);
  const [priceSlug, setPriceSlug] = useState("cabai_merah_keriting");
  const [benchmark, setBenchmark] = useState<MarketBenchmark | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [acceptTarget, setAcceptTarget] = useState<FarmerAllocation | null>(null);
  const [shortfallTarget, setShortfallTarget] = useState<FarmerAllocation | null>(null);
  const [confirmedKg, setConfirmedKg] = useState<number>(80);
  const [reason, setReason] = useState(QUICK_SHORTFALL_REASONS[0]);

  useEffect(() => {
    const savedMsg = sessionStorage.getItem("agrilink_stock_created");
    if (savedMsg) {
      sessionStorage.removeItem("agrilink_stock_created");
      showSnack(savedMsg);
    }
  }, [showSnack]);

  const shortfallDlgRef = useDialogFocusTrap(Boolean(shortfallTarget), () => {
    if (!busyId) setShortfallTarget(null);
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [sRes, aRes, dRes] = await Promise.all([
        farmerApi.listStocks(1, 50),
        farmerApi.listAllocations(1, 50),
        farmerApi.dashboard().catch(() => null),
      ]);
      setStocks(sRes.data || []);
      setAllocations(aRes.data || []);
      if (dRes?.data) setDashboard(dRes.data);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data kebun. Coba cek sinyal internet kamu lalu ulangi lagi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "FARMER") {
      Promise.resolve().then(() => loadData());
    }
  }, [user, loadData]);

  useEffect(() => {
    let active = true;
    publicApi
      .benchmark(priceSlug)
      .then((res) => {
        if (active) setBenchmark(res.data || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [priceSlug]);

  const waitingAllocations = allocations.filter(
    (a) => a.allocation_status === "WAITING_CONFIRMATION"
  );
  const primaryAlloc = waitingAllocations[0] || null;
  const totalDanaCair =
    dashboard?.disbursed_revenue ??
    allocations
      .filter((a) => a.allocation_status === "COMPLETED")
      .reduce((sum, a) => sum + (a.payout_amount || a.estimated_gross_revenue || 0), 0);
  const totalAvailableKg =
    dashboard?.total_available_kg ??
    stocks.reduce((sum, s) => sum + (s.available_volume_kg || 0), 0);

  const activeStocks = [...stocks]
    .sort((a, b) => {
      const aAvail = a.available_volume_kg > 0 ? 1 : 0;
      const bAvail = b.available_volume_kg > 0 ? 1 : 0;
      if (aAvail !== bAvail) return bAvail - aAvail;
      return b.harvest_date.localeCompare(a.harvest_date);
    })
    .slice(0, 4);

  const confirmAccept = async () => {
    if (!acceptTarget) return;
    setBusyId(acceptTarget.allocation_id);
    try {
      const res = await farmerApi.respondAllocation(acceptTarget.allocation_id, {
        action: "ACCEPT",
        confirmed_volume_kg: acceptTarget.my_quota_kg,
      });
      showSnack(
        res.data.message ||
          `Pesanan ${acceptTarget.my_quota_kg} kg ${acceptTarget.commodity} berhasil diterima`
      );
      setAcceptTarget(null);
      await loadData();
    } catch (err) {
      showSnack(
        err instanceof Error
          ? err.message
          : "Gagal menyetujui pesanan. Coba lagi."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleShortfallSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shortfallTarget) return;
    setBusyId(shortfallTarget.allocation_id);
    try {
      const safeKg = Math.max(0, Math.min(confirmedKg, shortfallTarget.my_quota_kg - 1));
      const res = await farmerApi.respondAllocation(shortfallTarget.allocation_id, {
        action: "PARTIAL_OR_REJECT",
        confirmed_volume_kg: safeKg,
        reason,
      });
      showSnack(
        res.data.message ||
          "Laporan terkirim. Sisa kuota dialihkan ke petani terdekat tanpa denda."
      );
      setShortfallTarget(null);
      await loadData();
    } catch (err) {
      showSnack(
        err instanceof Error ? err.message : "Gagal mengirim laporan stok."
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

  return (
    <AppShell
      requiredRole="FARMER"
      badgeCount={waitingAllocations.length}
      showTopBar={false}
    >
      <div>
        <h1 className="m3-page-title">
          Kebun {user?.name || "Petani"}
        </h1>
        <p className="m3-page-subtitle">
          {user?.district || "Lembang"}, {user?.regency || "Kabupaten Bandung Barat"}
        </p>
      </div>

      {loadError ? (
        <div role="alert" className="p-5 rounded-[24px] m3-guard-red space-y-3">
          <div className="text-base font-medium">{loadError}</div>
          <button
            type="button"
            onClick={loadData}
            className="m3-btn"
            style={{ backgroundColor: "var(--m3-error-fill)", color: "var(--m3-on-error-fill)" }}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {/* Rekap Pendapatan (Clickable ke Rincian Pencairan Dana) */}
      <Link
        href="/farmer/payouts"
        aria-label="Ringkasan kebun dan pencairan dana"
        className="p-5 sm:p-6 rounded-[24px] flex flex-wrap items-end justify-between gap-4 no-underline"
        style={{
          backgroundColor: "var(--md-sys-color-primary-container)",
          color: "var(--md-sys-color-on-primary-container)",
        }}
      >
        <div>
          <div className="font-display text-xs font-bold opacity-85 flex items-center gap-1.5">
            <Wallet className="w-4 h-4" aria-hidden="true" />
            <span>Uang Masuk (Dana Cair)</span>
          </div>
          <div className="font-display num text-3xl sm:text-4xl font-extrabold mt-1">
            <CountUp
              value={totalDanaCair}
              mode="currency"
              duration={1.0}
              updateDuration={0.55}
            />
          </div>
          <div className="text-xs font-semibold mt-1.5 underline">
            Lihat rincian pencairan dana
          </div>
        </div>
        <div className="flex gap-6">
          <div>
            <div className="text-xs opacity-75">Stok Tersedia</div>
            <div className="font-display num text-base font-extrabold">
              <CountUp
                value={totalAvailableKg}
                mode="integer"
                suffix=" kg"
                duration={0.9}
                delay={0.08}
              />
            </div>
          </div>
          <div>
            <div className="text-xs opacity-75">Menunggu</div>
            <div className="font-display num text-base font-extrabold">
              <CountUp
                value={waitingAllocations.length}
                mode="integer"
                suffix=" pesanan"
                duration={0.7}
                delay={0.14}
              />
            </div>
          </div>
        </div>
      </Link>

      {/* Pesanan Masuk */}
      {primaryAlloc ? (
        <section className="tonal-card space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className="photo-tile w-16 h-16 rounded-2xl shrink-0"
                style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- commodity thumbnail */}
                <img
                  src={commodityImage(primaryAlloc.commodity)}
                  alt={primaryAlloc.commodity}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={primaryAlloc.allocation_status} mode="hulu" />
                  <span
                    className="font-display text-xs font-bold px-2.5 py-1 rounded-full leading-none"
                    style={{
                      backgroundColor: "var(--md-sys-color-surface-container-high)",
                      color: "var(--md-sys-color-on-surface-variant)",
                    }}
                  >
                    Sisa waktu 18 jam
                  </span>
                  <PriceBadge status={primaryAlloc.price_status} />
                </div>
                <div className="font-display text-base font-extrabold">
                  {primaryAlloc.my_quota_kg} kg {primaryAlloc.commodity}
                </div>
                <div
                  className="text-xs"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Pembeli {primaryAlloc.buyer_area}, panen{" "}
                  {formatDateIndo(primaryAlloc.harvest_deadline)}
                </div>
              </div>
            </div>
            <div className="sm:text-right">
              <div
                className="font-display num text-xl font-extrabold"
                style={{ color: "var(--md-sys-color-primary)" }}
              >
                {formatRupiah(primaryAlloc.estimated_gross_revenue)}
              </div>
              <div
                className="num text-xs"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                {formatRupiah(primaryAlloc.offered_price_per_kg)}/kg
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busyId === primaryAlloc.allocation_id}
              onClick={() => setAcceptTarget(primaryAlloc)}
              className="m3-btn m3-btn-filled col-span-2 sm:col-span-1"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Terima Pesanan</span>
            </button>
            <button
              type="button"
              disabled={busyId === primaryAlloc.allocation_id}
              onClick={() => {
                setShortfallTarget(primaryAlloc);
                setConfirmedKg(Math.max(0, Math.round(primaryAlloc.my_quota_kg * 0.5)));
              }}
              className="m3-btn m3-btn-outlined"
            >
              Lapor Stok Turun
            </button>
            <button
              type="button"
              onClick={() => openChatForAlloc(primaryAlloc)}
              className="m3-btn m3-btn-tonal"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>Chat Pembeli</span>
            </button>
          </div>
        </section>
      ) : null}

      {/* Stok Barang (Android Segmented List) */}
      <section className="m3-section-rule space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m3-section-title">
            Stok Barang Kamu ({stocks.length})
          </h2>
          <Link href="/farmer/stocks" className="m3-btn m3-btn-text m3-btn-sm">
            Lihat Semua
          </Link>
        </div>

        {loading ? (
          <div className="m3-group" aria-busy="true">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="m3-group-item h-20 animate-pulse"
                style={{ backgroundColor: "var(--m3-surface-mid)" }}
              />
            ))}
          </div>
        ) : activeStocks.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <div className="text-base" style={{ color: "var(--m3-ink-sub)" }}>
              Kamu belum mencatat hasil panen.
            </div>
            <Link href="/farmer/stocks/new" className="m3-btn m3-btn-filled">
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Catat Panen Pertama</span>
            </Link>
          </div>
        ) : (
          <div className="m3-group">
            {activeStocks.map((s) => {
              const isSoldOut = (s.available_volume_kg || 0) <= 0;
              const total = Math.max(
                1,
                s.estimated_volume_kg || s.available_volume_kg + s.allocated_volume_kg
              );
              const pct = Math.min(
                100,
                Math.round(((s.allocated_volume_kg || 0) / total) * 100)
              );
              const localImg = getStockPhotoLocal(s.stock_id);

              return (
                <Link
                  key={s.stock_id}
                  href="/farmer/stocks"
                  className="m3-group-item flex items-center gap-4 no-underline"
                  style={{ color: "var(--m3-ink)" }}
                >
                  <div
                    className="photo-tile w-16 h-16 rounded-2xl shrink-0"
                    style={{ backgroundColor: "var(--m3-surface-low)" }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- local compressed or static image */}
                    <img
                      src={localImg || commodityImage(s.commodity_slug || s.commodity)}
                      alt={s.commodity}
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-display text-base font-bold truncate">
                          {s.title || s.commodity}
                        </span>
                        <span
                          className="font-display text-[10.5px] font-bold px-2 py-0.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: "var(--md-sys-color-surface-container-high)",
                            color: "var(--md-sys-color-on-surface-variant)",
                          }}
                        >
                          {categoryLabel(inferCommodityCategory(s.commodity_slug || s.commodity))}
                        </span>
                        {isSoldOut ? (
                          <span className="inline-flex items-center rounded-full px-2.5 py-1 font-display text-xs font-bold leading-none m3-guard-red shrink-0">
                            Habis
                          </span>
                        ) : null}
                      </div>
                      <span
                        className="font-display num text-base font-extrabold shrink-0"
                        style={{
                          color: isSoldOut
                            ? "var(--md-sys-color-error)"
                            : "var(--md-sys-color-primary)",
                        }}
                      >
                        {s.available_volume_kg} kg
                      </span>
                    </div>
                    <div
                      className="text-xs"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      Panen {formatDateIndo(s.harvest_date)} (terpesan{" "}
                      {s.allocated_volume_kg} dari {s.estimated_volume_kg} kg)
                    </div>
                    <div
                      className="h-1.5 rounded-full overflow-hidden"
                      style={{
                        backgroundColor:
                          "var(--md-sys-color-surface-container-highest)",
                      }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isSoldOut
                            ? "var(--m3-outline)"
                            : "var(--m3-primary)",
                        }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Harga Acuan 7 Hari (Flat Section) */}
      <section className="m3-section-rule space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m3-section-title">Banding Harga Pasar</h2>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {PRICE_TABS.map((t) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => setPriceSlug(t.slug)}
                className={`m3-chip ${priceSlug === t.slug ? "active" : ""}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <PriceBarChart
          flat
          benchmark={benchmark}
          bidPrice={
            priceSlug === "cabai_merah_keriting"
              ? primaryAlloc?.offered_price_per_kg
              : null
          }
        />
      </section>

      <ConfirmDialog
        open={Boolean(acceptTarget)}
        title={`Terima Pesanan ${acceptTarget?.my_quota_kg || 0} kg?`}
        description="Kuota panen kamu akan dikunci sesuai jadwal pengiriman."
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
                  label: "Perkiraan Uang Masuk",
                  value: formatRupiah(acceptTarget.estimated_gross_revenue),
                  highlight: true,
                },
              ]
            : []
        }
        confirmLabel="Terima"
        busy={Boolean(busyId)}
        onConfirm={confirmAccept}
        onCancel={() => setAcceptTarget(null)}
      />

      {shortfallTarget ? (
        <div
          ref={shortfallDlgRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortfall-modal-title"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !busyId) setShortfallTarget(null);
          }}
        >
          <form
            onSubmit={handleShortfallSubmit}
            className="w-full max-w-[420px] p-6 rounded-[28px] space-y-5"
            style={{
              backgroundColor: "var(--m3-surface-low)",
              color: "var(--m3-ink)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <div>
              <h3 id="shortfall-modal-title" className="text-xl font-medium m-0">
                Lapor Stok Turun?
              </h3>
              <p className="text-sm mt-1 m-0" style={{ color: "var(--m3-ink-sub)" }}>
                Kuota awal {shortfallTarget.my_quota_kg} kg. Sisa kuota dialihkan otomatis ke petani terdekat radius 30 km tanpa denda.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="shortfall-kg"
                className="block text-sm font-medium"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Jumlah yang Sanggup Disetor (kg)
              </label>
              <input
                id="shortfall-kg"
                type="number"
                min={0}
                max={Math.max(0, shortfallTarget.my_quota_kg - 1)}
                required
                value={confirmedKg}
                onChange={(e) => setConfirmedKg(Number(e.target.value))}
                className="m3-input num w-full"
              />
            </div>

            <div className="space-y-2">
              <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
                Alasan di Kebun
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_SHORTFALL_REASONS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    aria-pressed={reason === chip}
                    onClick={() => setReason(chip)}
                    className={`m3-chip ${reason === chip ? "active" : ""}`}
                    style={{ minHeight: 42, fontSize: 14 }}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShortfallTarget(null)}
                className="m3-btn m3-btn-text"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyId === shortfallTarget.allocation_id}
                className="m3-btn m3-btn-filled"
              >
                {busyId ? "Mengirim..." : "Kirim Laporan"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
