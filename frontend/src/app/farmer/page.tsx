"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  MessageCircle,
  Plus,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PriceBarChart } from "@/components/PriceBarChart";
import {
  PriceBadge,
  StatusBadge,
  commodityImage,
  formatDateIndo,
  storageLabel,
  todayIndo,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { buildAdminWhatsAppUrl, farmerApi, formatRupiah, publicApi } from "@/lib/api";
import { getStockPhotoLocal } from "@/lib/activity";
import type {
  FarmerAllocation,
  FarmerStock,
  MarketBenchmark,
} from "@/types/api";

const PRICE_TABS = [
  { slug: "cabai_merah_keriting", label: "Cabai Merah" },
  { slug: "cabai_rawit_merah", label: "Cabai Rawit" },
  { slug: "tomat_merah", label: "Tomat" },
  { slug: "bawang_merah", label: "Bawang Merah" },
  { slug: "kentang", label: "Kentang" },
];

const QUICK_SHORTFALL_REASONS = [
  "Curah hujan tinggi di lahan",
  "Serangan hama / penyakit",
  "Sebagian belum matang",
  "Kendala angkutan kebun",
];

export default function FarmerDashboardPage() {
  const { user } = useAuth();
  const [stocks, setStocks] = useState<FarmerStock[]>([]);
  const [allocations, setAllocations] = useState<FarmerAllocation[]>([]);
  const [priceSlug, setPriceSlug] = useState("cabai_merah_keriting");
  const [benchmark, setBenchmark] = useState<MarketBenchmark | null>(null);
  const [todayLabel, setTodayLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "warn"; title: string; body: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [acceptTarget, setAcceptTarget] = useState<FarmerAllocation | null>(null);
  const [shortfallTarget, setShortfallTarget] = useState<FarmerAllocation | null>(null);
  const [confirmedKg, setConfirmedKg] = useState<number>(80);
  const [reason, setReason] = useState(QUICK_SHORTFALL_REASONS[0]);

  useEffect(() => {
    setTodayLabel(todayIndo());
    const savedMsg = sessionStorage.getItem("agrilink_stock_created");
    if (savedMsg) {
      setToast({
        type: "ok",
        title: "Stok Panen Tersimpan",
        body: savedMsg,
      });
      sessionStorage.removeItem("agrilink_stock_created");
    }
  }, []);

  useEffect(() => {
    if (!shortfallTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyId) setShortfallTarget(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shortfallTarget, busyId]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [sRes, aRes] = await Promise.all([
        farmerApi.listStocks(1, 50),
        farmerApi.listAllocations(1, 50),
      ]);
      setStocks(sRes.data || []);
      setAllocations(aRes.data || []);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data kebun. Periksa sinyal internet Anda lalu coba lagi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "FARMER") {
      loadData();
    }
  }, [user, loadData]);

  useEffect(() => {
    publicApi
      .benchmark(priceSlug)
      .then((res) => setBenchmark(res.data || null))
      .catch(() => {});
  }, [priceSlug]);

  const waitingAllocations = allocations.filter(
    (a) => a.allocation_status === "WAITING_CONFIRMATION"
  );
  const primaryAlloc = waitingAllocations[0] || null;
  const totalDanaCair = allocations
    .filter((a) => a.allocation_status === "COMPLETED")
    .reduce((sum, a) => sum + (a.estimated_gross_revenue || 0), 0);
  const totalAvailableKg = stocks.reduce(
    (sum, s) => sum + (s.available_volume_kg || 0),
    0
  );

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
    setToast(null);
    try {
      const res = await farmerApi.respondAllocation(acceptTarget.allocation_id, {
        action: "ACCEPT",
        confirmed_volume_kg: acceptTarget.my_quota_kg,
      });
      setToast({
        type: "ok",
        title: "Pesanan Disetujui",
        body:
          res.data.message ||
          `Pesanan ${acceptTarget.my_quota_kg} kg ${acceptTarget.commodity} sudah dikunci.`,
      });
      setAcceptTarget(null);
      await loadData();
    } catch (err) {
      setToast({
        type: "warn",
        title: "Gagal Menyetujui Pesanan",
        body:
          err instanceof Error
            ? err.message
            : "Periksa koneksi internet Anda lalu coba lagi.",
      });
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
      setToast({
        type: "warn",
        title: "Laporan Stok Terkirim",
        body: res.data.message || "Sisa pesanan dialihkan ke petani terdekat tanpa denda.",
      });
      setShortfallTarget(null);
      await loadData();
    } catch (err) {
      setToast({
        type: "warn",
        title: "Gagal Mengirim Laporan",
        body:
          err instanceof Error
            ? err.message
            : "Periksa koneksi internet Anda lalu coba lagi.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell requiredRole="FARMER" badgeCount={waitingAllocations.length}>
      {/* Header + 1 Aksi Utama */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6ECE3]">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#112416]">
            Kebun {user?.name || "Petani"}
          </h1>
          <p className="text-base lg:text-sm text-[#4F6153] mt-0.5">
            {user?.district || "Lembang"}, {user?.regency || "Kab. Bandung Barat"}
            {todayLabel ? ` • ${todayLabel}` : ""}
          </p>
        </div>

        <Link
          href="/farmer/stocks/new"
          className="min-h-14 lg:min-h-11 px-6 lg:px-5 rounded-2xl lg:rounded-xl bg-[#0D2914] hover:bg-[#13351A] text-white text-lg lg:text-base font-extrabold shadow-sm inline-flex items-center justify-center gap-2 transition shrink-0"
        >
          <Plus className="w-6 h-6 lg:w-5 lg:h-5 text-[#86E076]" aria-hidden="true" />
          <span>Jual Panen</span>
        </Link>
      </div>

      {toast ? (
        <div
          role="status"
          className={`rounded-2xl p-4 text-base ${
            toast.type === "warn" ? "agri-guardrail-yellow" : "agri-guardrail-green"
          }`}
        >
          <div className="font-extrabold text-lg">{toast.title}</div>
          <div className="mt-1">{toast.body}</div>
        </div>
      ) : null}

      {loadError ? (
        <div role="alert" className="rounded-2xl agri-guardrail-red p-5 space-y-3">
          <div className="text-base font-extrabold">{loadError}</div>
          <button
            type="button"
            onClick={loadData}
            className="agri-control px-5 bg-[#8F1717] text-white text-base font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-5 h-5" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {/* Ringkasan Uang Masuk & Status Utama */}
      <section aria-label="Ringkasan kebun" className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <Link
          href="/farmer/allocations"
          className="rounded-2xl bg-[#EDF6E8] border-2 border-[#A8D69E] p-5 lg:p-4 hover:bg-[#E4F6E0] transition block"
        >
          <div className="text-base lg:text-sm font-bold text-[#164E1C] flex items-center gap-2">
            <Wallet className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
            <span>Uang Masuk (Dana Cair)</span>
          </div>
          <div className="font-mono-code text-2xl lg:text-xl font-extrabold text-[#112416] mt-1.5">
            {formatRupiah(totalDanaCair)}
          </div>
          <div className="text-sm lg:text-xs font-semibold text-[#164E1C] mt-1">
            Lihat rincian pendapatan
          </div>
        </Link>

        <Link
          href="/farmer/allocations"
          className="agri-card p-5 lg:p-4 hover:border-[#0D2914] transition block"
        >
          <div className="text-base lg:text-sm font-bold text-[#4F6153]">
            Menunggu Konfirmasi
          </div>
          <div className="font-mono-code text-2xl lg:text-xl font-extrabold text-[#6E4B00] mt-1.5">
            {waitingAllocations.length} pesanan
          </div>
          <div className="text-sm lg:text-xs font-semibold text-[#4F6153] mt-1">
            Ketuk untuk lihat tawaran
          </div>
        </Link>

        <Link
          href="/farmer/stocks"
          className="agri-card p-5 lg:p-4 hover:border-[#0D2914] transition block"
        >
          <div className="text-base lg:text-sm font-bold text-[#4F6153]">
            Stok Barang Tersedia
          </div>
          <div className="font-mono-code text-2xl lg:text-xl font-extrabold text-[#112416] mt-1.5">
            {totalAvailableKg} kg
          </div>
          <div className="text-sm lg:text-xs font-semibold text-[#4F6153] mt-1">
            Dari {stocks.length} catatan panen
          </div>
        </Link>
      </section>

      {/* Pesanan Masuk Perlu Konfirmasi */}
      {primaryAlloc ? (
        <section className="rounded-2xl bg-[#FFF3C4]/50 border-2 border-[#E5C158] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <StatusBadge status={primaryAlloc.allocation_status} mode="hulu" />
              <h2 className="text-xl font-extrabold text-[#112416]">
                {primaryAlloc.commodity}:{" "}
                <span className="font-mono-code">{primaryAlloc.my_quota_kg} kg</span>
              </h2>
              <p className="text-base text-[#334738]">
                Pembeli: <strong>{primaryAlloc.buyer_area}</strong> • Panen{" "}
                <strong>{formatDateIndo(primaryAlloc.harvest_deadline)}</strong>
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-sm font-semibold text-[#4F6153]">
                Perkiraan Uang Masuk
              </div>
              <div className="font-mono-code text-2xl font-extrabold text-[#164E1C]">
                {formatRupiah(primaryAlloc.estimated_gross_revenue)}
              </div>
              <div className="font-mono-code text-lg font-bold text-[#112416] mt-0.5">
                {formatRupiah(primaryAlloc.offered_price_per_kg)}/kg
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PriceBadge status={primaryAlloc.price_status} />
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              disabled={busyId === primaryAlloc.allocation_id}
              onClick={() => setAcceptTarget(primaryAlloc)}
              className="agri-control px-6 bg-[#0D2914] hover:bg-[#13351A] text-white text-base font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Check className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
              <span>Terima Pesanan ({primaryAlloc.my_quota_kg} kg)</span>
            </button>

            <button
              type="button"
              disabled={busyId === primaryAlloc.allocation_id}
              onClick={() => {
                setShortfallTarget(primaryAlloc);
                setConfirmedKg(Math.max(0, Math.round(primaryAlloc.my_quota_kg * 0.5)));
              }}
              className="agri-control px-5 bg-white border-2 border-[#6E4B00] text-[#6E4B00] hover:bg-[#FFF3C4] text-base font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              <span>Lapor Stok Turun</span>
            </button>

            <a
              href={buildAdminWhatsAppUrl(
                `Halo Admin AgriLink Jabar, saya petani ${user?.name || ""} butuh bantuan soal pesanan ${primaryAlloc.commodity} (${primaryAlloc.my_quota_kg} kg).`
              )}
              target="_blank"
              rel="noreferrer"
              className="agri-control px-5 bg-white border-2 border-[#A8D69E] text-[#164E1C] hover:bg-[#EDF6E8] text-base font-bold inline-flex items-center gap-2"
            >
              <MessageCircle className="w-5 h-5" aria-hidden="true" />
              <span>Hubungi WhatsApp Admin</span>
            </a>
          </div>
        </section>
      ) : null}

      {/* Daftar Ringkas Stok Barang (Putih Bersih Kontras Tinggi) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold text-[#112416]">
            Stok Barang Anda ({stocks.length})
          </h2>
          <Link
            href="/farmer/stocks"
            className="min-h-12 px-4 rounded-xl border border-[#C9D4C4] bg-white hover:bg-[#F7F9F5] text-base font-bold text-[#164E1C] inline-flex items-center gap-2"
          >
            <span>Lihat Semua Stok</span>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" aria-busy="true">
            {[1, 2].map((i) => (
              <div key={i} className="agri-card p-5 space-y-3">
                <div className="h-6 w-40 rounded bg-[#E6ECE3] animate-pulse" />
                <div className="h-5 w-56 rounded bg-[#E6ECE3] animate-pulse" />
                <div className="h-5 w-32 rounded bg-[#E6ECE3] animate-pulse" />
              </div>
            ))}
          </div>
        ) : activeStocks.length === 0 ? (
          <div className="agri-card p-8 text-center space-y-4">
            <p className="text-base text-[#334738]">
              Anda belum mencatat hasil panen. Mulai unggah stok panen pertama Anda.
            </p>
            <Link
              href="/farmer/stocks/new"
              className="agri-control px-6 bg-[#0D2914] text-white text-base font-extrabold inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
              <span>Jual Panen Sekarang</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeStocks.map((s) => {
              const localImg = getStockPhotoLocal(s.stock_id);
              return (
                <Link
                  key={s.stock_id}
                  href="/farmer/stocks"
                  className="agri-card bg-white p-4 flex items-center gap-4 hover:border-[#0D2914] transition"
                >
                  <div className="relative w-24 h-24 rounded-2xl overflow-hidden border border-[#D8E0D4] shrink-0 bg-[#F7F9F5]">
                    {localImg ? (
                      // eslint-disable-next-line @next/next/no-img-element -- local compressed data URL from camera
                      <img
                        src={localImg}
                        alt={s.commodity}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Image
                        src={commodityImage(s.commodity_slug || s.commodity)}
                        alt={s.commodity}
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-extrabold text-[#112416]">
                        {s.commodity}
                      </h3>
                      <StatusBadge
                        status={
                          s.available_volume_kg > 0 ? "ACTIVE_IN_POOL" : "FULLY_ALLOCATED"
                        }
                        mode="hulu"
                      />
                    </div>
                    <div className="font-mono-code text-xl font-extrabold text-[#164E1C]">
                      Sisa {s.available_volume_kg} kg
                    </div>
                    <div className="text-sm text-[#334738]">
                      Panen {formatDateIndo(s.harvest_date)} •{" "}
                      {storageLabel(s.storage_method, "hulu")}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Grafik Harga Pasar Acuan */}
      <section className="space-y-3 pt-2">
        <div>
          <h2 className="text-xl font-extrabold text-[#112416]">
            Harga Pasar Jawa Barat (7 Hari Terakhir)
          </h2>
          <p className="text-base text-[#4F6153]">
            Pilih komoditas untuk membandingkan harga acuan resmi Bapanas &amp; SILINDA.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {PRICE_TABS.map((t) => (
            <button
              key={t.slug}
              type="button"
              aria-pressed={priceSlug === t.slug}
              onClick={() => setPriceSlug(t.slug)}
              className={`min-h-12 lg:min-h-10 px-4 lg:px-3.5 rounded-xl text-base lg:text-sm font-bold cursor-pointer transition border-2 ${
                priceSlug === t.slug
                  ? "bg-[#0D2914] text-white border-[#0D2914]"
                  : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#EDF6E8]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <PriceBarChart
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
        title="Konfirmasi Terima Pesanan"
        description="Pastikan hasil panen Anda siap dikirim sesuai jadwal sebelum menyetujui pesanan ini."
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
                  label: "Perkiraan Uang Masuk",
                  value: formatRupiah(acceptTarget.estimated_gross_revenue),
                  highlight: true,
                },
              ]
            : []
        }
        confirmLabel="Ya, Terima Pesanan"
        busy={Boolean(busyId)}
        onConfirm={confirmAccept}
        onCancel={() => setAcceptTarget(null)}
      />

      {shortfallTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortfall-modal-title"
          className="fixed inset-0 z-50 bg-[#08190C]/65 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleShortfallSubmit}
            className="bg-white border-2 border-[#C9D4C4] rounded-[22px] w-full max-w-md p-6 shadow-2xl space-y-5"
          >
            <div>
              <h3 id="shortfall-modal-title" className="text-xl font-extrabold text-[#112416]">
                Lapor Stok Panen Turun
              </h3>
              <p className="text-base text-[#334738] mt-1">
                Kuota awal{" "}
                <strong className="font-mono-code">{shortfallTarget.my_quota_kg} kg</strong>.
                Sisa kuota dialihkan ke petani terdekat tanpa denda.
              </p>
            </div>

            <div>
              <label
                htmlFor="shortfall-kg"
                className="block text-base font-bold text-[#112416] mb-1.5"
              >
                Jumlah yang Sanggup Disetor (kg)
              </label>
              <input
                id="shortfall-kg"
                type="number"
                min={0}
                max={shortfallTarget.my_quota_kg - 1}
                required
                value={confirmedKg}
                onChange={(e) => setConfirmedKg(Number(e.target.value))}
                className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-mono-code text-xl font-extrabold text-[#112416]"
              />
            </div>

            <div className="space-y-2.5">
              <span className="block text-base font-bold text-[#112416]">
                Pilih Alasan di Kebun
              </span>
              <div className="flex flex-wrap gap-2">
                {QUICK_SHORTFALL_REASONS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    aria-pressed={reason === chip}
                    onClick={() => setReason(chip)}
                    className={`min-h-12 px-4 rounded-xl text-sm font-bold cursor-pointer transition border-2 ${
                      reason === chip
                        ? "bg-[#0D2914] text-white border-[#0D2914]"
                        : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#F7F9F5]"
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShortfallTarget(null)}
                className="agri-control px-4 border-2 border-[#C9D4C4] text-base font-bold text-[#112416] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyId === shortfallTarget.allocation_id}
                className="agri-control px-5 bg-[#0D2914] text-white text-base font-extrabold cursor-pointer disabled:opacity-60"
              >
                {busyId ? "Mengirim..." : "Kirim Laporan Stok"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
