"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, Check, Plus, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FarmerAiPanel } from "@/components/FarmerAiPanel";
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
import { farmerApi, formatRupiah, publicApi } from "@/lib/api";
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

export default function FarmerDashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [stocks, setStocks] = useState<FarmerStock[]>([]);
  const [stockFilter, setStockFilter] = useState<"AVAILABLE" | "ALL">("AVAILABLE");
  const [allocations, setAllocations] = useState<FarmerAllocation[]>([]);
  const [priceSlug, setPriceSlug] = useState("cabai_merah_keriting");
  const [benchmark, setBenchmark] = useState<MarketBenchmark | null>(null);
  const [todayLabel, setTodayLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: "ok" | "warn"; title: string; body: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dynamicPriceApplied, setDynamicPriceApplied] = useState(false);

  const [shortfallTarget, setShortfallTarget] = useState<FarmerAllocation | null>(null);
  const [confirmedKg, setConfirmedKg] = useState<number>(80);
  const [reason, setReason] = useState("Sebagian buah terdampak hujan di lahan atas");

  useEffect(() => {
    setTodayLabel(todayIndo());
    const savedMsg = sessionStorage.getItem("agrilink_stock_created");
    if (savedMsg) {
      setToast({
        type: "ok",
        title: "Stok Panen Berhasil Dicatat!",
        body: savedMsg,
      });
      sessionStorage.removeItem("agrilink_stock_created");
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [sRes, aRes] = await Promise.all([
        farmerApi.listStocks(1, 50),
        farmerApi.listAllocations(1, 50),
      ]);
      setStocks(sRes.data || []);
      setAllocations(aRes.data || []);
    } catch (err) {
      setToast({
        type: "warn",
        title: "Belum terhubung ke server",
        body: err instanceof Error ? err.message : "Periksa koneksi internet Anda",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    publicApi
      .benchmark(priceSlug)
      .then((res) => setBenchmark(res.data || null))
      .catch(() => {});
  }, [priceSlug]);

  const waitingAllocations = allocations.filter(
    (a) => a.allocation_status === "WAITING_CONFIRMATION"
  );
  const primaryAlloc = waitingAllocations[0] || allocations[0] || null;

  // Urutkan stok yang masih tersedia (> 0 kg) & tanggal panen terbaru di paling depan!
  const sortedStocks = [...stocks].sort((a, b) => {
    const aAvail = a.available_volume_kg > 0 ? 1 : 0;
    const bAvail = b.available_volume_kg > 0 ? 1 : 0;
    if (aAvail !== bAvail) return bAvail - aAvail;
    return b.harvest_date.localeCompare(a.harvest_date);
  });

  const availableStocks = sortedStocks.filter((s) => s.available_volume_kg > 0);
  const displayedStocks =
    stockFilter === "AVAILABLE" && availableStocks.length > 0
      ? availableStocks
      : sortedStocks;

  const handleAccept = async (alloc: FarmerAllocation) => {
    setBusyId(alloc.allocation_id);
    setToast(null);
    try {
      const res = await farmerApi.respondAllocation(alloc.allocation_id, {
        action: "ACCEPT",
        confirmed_volume_kg: alloc.my_quota_kg,
      });
      setToast({
        type: "ok",
        title: "Kuota Panen Berhasil Disetujui",
        body: res.data.message || `Kuota ${alloc.my_quota_kg} kg sudah terkunci.`,
      });
      await loadData();
    } catch (err) {
      setToast({
        type: "warn",
        title: "Gagal menyetujui kuota",
        body: err instanceof Error ? err.message : "Terjadi kesalahan",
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
        title: "Kekurangan Stok Dialihkan Otomatis",
        body: res.data.message,
      });
      setShortfallTarget(null);
      await loadData();
    } catch (err) {
      setToast({
        type: "warn",
        title: "Gagal mengirim laporan",
        body: err instanceof Error ? err.message : "Terjadi kesalahan",
      });
    } finally {
      setBusyId(null);
    }
  };

  const pct =
    primaryAlloc && primaryAlloc.total_pool_kg > 0
      ? Math.round((primaryAlloc.my_quota_kg / primaryAlloc.total_pool_kg) * 100)
      : 0;

  return (
    <AppShell
      requiredRole="FARMER"
      badgeCount={waitingAllocations.length}
      rightPanel={
        <FarmerAiPanel
          pendingAllocation={primaryAlloc}
          referencePrice={benchmark?.producer_price_per_kg || 22500}
          onQuickCreateFromAi={() => router.push("/farmer/stocks/new")}
        />
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-[26px] font-bold tracking-[-0.025em] text-[#14281D]">
            Kebun {user?.name || "Petani"}
          </h1>
          <p className="text-xs text-[#637469] mt-0.5">
            {user?.district || "Lembang"}, {user?.regency || "Kab. Bandung Barat"}
            {todayLabel ? ` • ${todayLabel}` : ""}
          </p>
        </div>
        <Link
          href="/farmer/stocks/new"
          className="min-h-11 px-5 py-2 rounded-full bg-[#62A441] text-white text-xs font-bold hover:bg-[#569438] shadow-sm transition inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Catat Hasil Panen Baru</span>
        </Link>
      </div>

      {toast ? (
        <div
          className={`rounded-2xl border p-4 text-xs ${
            toast.type === "warn"
              ? "bg-[#FEF6E6] border-[#F5DFB3] text-[#8F5A12]"
              : "bg-[#EAF5E4] border-[#CDE6C2] text-[#225C30]"
          }`}
        >
          <div className="font-bold text-sm">{toast.title}</div>
          <div className="mt-0.5">{toast.body}</div>
        </div>
      ) : null}

      {primaryAlloc ? (
        <section className="rounded-[24px] bg-[#F6F8F4] border border-[#CDE6C2] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#3C7B30]">
              {primaryAlloc.allocation_status === "WAITING_CONFIRMATION"
                ? "Tawaran Pembeli Menunggu Jawaban Anda"
                : "Status Tawaran Terakhir"}
            </div>
            <div className="text-[16px] font-bold text-[#14281D]">
              {primaryAlloc.my_quota_kg} kg {primaryAlloc.commodity}{" "}
              <span className="text-[#236B2D] tabular-nums">
                ({formatRupiah(primaryAlloc.estimated_gross_revenue)})
              </span>
            </div>
            <div className="text-xs text-[#5C6E63] flex flex-wrap items-center gap-2">
              <span>Pembeli: {primaryAlloc.buyer_area}</span>
              <span>•</span>
              <strong className="font-semibold text-[#192E22]">
                {formatRupiah(primaryAlloc.offered_price_per_kg)}/kg
              </strong>
              <PriceBadge status={primaryAlloc.price_status} />
            </div>
          </div>

          {primaryAlloc.allocation_status === "WAITING_CONFIRMATION" ? (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyId === primaryAlloc.allocation_id}
                onClick={() => {
                  setShortfallTarget(primaryAlloc);
                  setConfirmedKg(Math.max(0, Math.round(primaryAlloc.my_quota_kg * 0.5)));
                }}
                className="min-h-11 px-4 py-2 rounded-full border border-[#DCE3D7] bg-white text-[#192E22] text-xs font-semibold hover:bg-[#FEF9EC] cursor-pointer inline-flex items-center gap-1.5 transition"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-[#C78514]" />
                <span>Lapor Stok Berkurang</span>
              </button>
              <button
                type="button"
                disabled={busyId === primaryAlloc.allocation_id}
                onClick={() => handleAccept(primaryAlloc)}
                className="min-h-11 px-5 py-2 rounded-full bg-[#122B1D] text-white text-xs font-bold hover:bg-[#193A27] cursor-pointer inline-flex items-center gap-1.5 transition disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>
                  {busyId === primaryAlloc.allocation_id
                    ? "Menyimpan..."
                    : `Setujui & Siap Panen (${primaryAlloc.my_quota_kg} kg)`}
                </span>
              </button>
            </div>
          ) : (
            <StatusBadge status={primaryAlloc.allocation_status} />
          )}
        </section>
      ) : null}

      {/* SEMUA STOK PANEN SAYA (TIDAK TERPOTONG LAGI!) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-[#14281D]">
            Daftar Stok Panen Saya ({stocks.length})
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStockFilter("AVAILABLE")}
              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition ${
                stockFilter === "AVAILABLE"
                  ? "bg-[#62A441] text-white"
                  : "bg-[#F2F4EF] text-[#4D6055]"
              }`}
            >
              Tersedia ({availableStocks.length})
            </button>
            <button
              type="button"
              onClick={() => setStockFilter("ALL")}
              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition ${
                stockFilter === "ALL"
                  ? "bg-[#122B1D] text-white"
                  : "bg-[#F2F4EF] text-[#4D6055]"
              }`}
            >
              Semua ({stocks.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
          {loading ? (
            <div className="col-span-3 rounded-[24px] border border-[#E6EBE2] p-6 text-sm text-[#5C6E63]">
              Memuat stok kebun Anda...
            </div>
          ) : (
            displayedStocks.map((s) => (
              <div
                key={s.stock_id}
                onClick={() => {
                  router.push("/farmer/stocks");
                }}
                className="cursor-pointer crop-card rounded-[24px] p-4 min-h-[205px] flex flex-col justify-between text-white shadow-sm"
              >
                <img
                  src={commodityImage(s.commodity_slug || s.commodity)}
                  alt={s.commodity}
                  className="crop-card-bg"
                />
                <div className="crop-scrim" />
                <div className="flex items-center justify-between gap-2 relative z-10">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      s.available_volume_kg > 0
                        ? "bg-[#62A441] text-white"
                        : "bg-white text-[#14281D]"
                    }`}
                  >
                    {s.available_volume_kg > 0 ? "Tersedia di Pool" : "Sudah Dipesan"}
                  </span>
                  <span className="w-8 h-8 rounded-full bg-black/35 inline-flex items-center justify-center">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
                <div className="relative z-10 space-y-1 pt-8">
                  <div className="text-[19px] font-bold leading-snug">
                    {s.commodity}
                  </div>
                  <div className="text-xs text-white/95 font-semibold">
                    Tersedia {s.available_volume_kg} kg • Panen {formatDateIndo(s.harvest_date)}
                  </div>
                  <div className="text-xs text-white/80">
                    {storageLabel(s.storage_method)} • Total catat {s.estimated_volume_kg} kg
                  </div>
                </div>
              </div>
            ))
          )}

          <Link
            href="/farmer/stocks/new"
            className="crop-card rounded-[24px] p-4 min-h-[205px] flex flex-col justify-between text-left text-white shadow-sm"
          >
            <img
              src="/images/hero-lembang.jpg"
              alt="Catat Panen Baru"
              className="crop-card-bg"
            />
            <div className="crop-scrim" />
            <div className="flex items-center justify-between w-full relative z-10">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/15 text-[#DCF7D6] border border-white/25">
                Mudah &amp; Cepat
              </span>
              <span className="w-9 h-9 rounded-full bg-[#62A441] text-white inline-flex items-center justify-center">
                <Plus className="w-5 h-5" />
              </span>
            </div>
            <div className="relative z-10 space-y-1 pt-8">
              <div className="text-[19px] font-bold leading-snug">
                Catat Panen Baru
              </div>
              <div className="text-xs text-white/85">
                Tambahkan komoditas lain agar langsung tampil di sini.
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* PANDUAN HARGA 5 KOMODITAS & PORSI PANEN */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-2.5">
          <div>
            <h2 className="text-[15px] font-bold text-[#14281D]">
              Panduan Harga Petani Jawa Barat (7 Hari)
            </h2>
            <p className="text-xs text-[#6B7C71]">
              Pilih komoditas di bawah untuk melihat tren harga resminya
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRICE_TABS.map((t) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => setPriceSlug(t.slug)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
                  priceSlug === t.slug
                    ? "bg-[#122B1D] text-[#9CE07D]"
                    : "bg-[#F2F4EF] text-[#4D6055] hover:bg-[#E5EAE1]"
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
        </div>

        <div className="xl:col-span-5 space-y-2.5">
          <div>
            <h2 className="text-[15px] font-bold text-[#14281D]">
              Porsi Panen &amp; Diskon Cepat Jual
            </h2>
            <p className="text-xs text-[#6B7C71]">
              Hanya menampilkan bagian panen Anda
            </p>
          </div>

          <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-4 space-y-3.5">
            {primaryAlloc ? (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>
                    Bagian Anda: {primaryAlloc.my_quota_kg} /{" "}
                    {primaryAlloc.total_pool_kg} kg
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#E6EBE2] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#5E9E3D]"
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#5C6E63]">
                Belum ada pesanan aktif.
              </div>
            )}

            <div
              className={`rounded-2xl border p-4 space-y-2.5 ${
                dynamicPriceApplied
                  ? "bg-[#EAF5E4] border-[#CDE6C2]"
                  : "bg-[#FEF6E6] border-[#F5DFB3]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span>Bantu Jual Cepat Sebelum Layu</span>
                <span
                  className={
                    dynamicPriceApplied ? "text-[#225C30]" : "text-[#8F5A12]"
                  }
                >
                  {dynamicPriceApplied ? "Aktif -8%" : "Saran AI"}
                </span>
              </div>
              <p className="text-xs text-[#57695E] leading-relaxed">
                {dynamicPriceApplied
                  ? "Potongan harga -8% sudah aktif agar stok cepat dibeli katering."
                  : "Aktifkan potongan ringan -8% untuk stok yang hampir lewat masa segar supaya bebas rugi busuk."}
              </p>
              {!dynamicPriceApplied ? (
                <button
                  type="button"
                  onClick={() => setDynamicPriceApplied(true)}
                  className="min-h-9 rounded-full bg-[#122B1D] hover:bg-[#1A3B28] px-4 py-1.5 text-xs font-semibold text-[#9CE07D] inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Aktifkan Diskon -8%</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {shortfallTarget ? (
        <div className="fixed inset-0 z-50 bg-[#122B1D]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleShortfallSubmit}
            className="bg-white border border-[#E2E8DD] rounded-[28px] w-full max-w-md p-6 shadow-2xl space-y-4"
          >
            <div>
              <h3 className="text-lg font-bold text-[#14281D]">
                Lapor Stok Panen Berkurang
              </h3>
              <p className="text-xs text-[#5C6E63] mt-1">
                Kuota awal Anda <strong>{shortfallTarget.my_quota_kg} kg</strong>.
                Isi jumlah yang sanggup Anda setor, sisanya otomatis dicarikan dari petani terdekat.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#192E22] mb-1.5 ml-1">
                Jumlah yang Sanggup Disetor (kg)
              </label>
              <input
                type="number"
                min={0}
                max={shortfallTarget.my_quota_kg - 1}
                required
                value={confirmedKg}
                onChange={(e) => setConfirmedKg(Number(e.target.value))}
                className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-[#F8FAF6] px-5 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#192E22] mb-1.5 ml-1">
                Alasan Kendala di Kebun
              </label>
              <textarea
                rows={2}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-2xl border border-[#DCE3D7] bg-[#F8FAF6] p-3.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShortfallTarget(null)}
                className="min-h-10 px-4 rounded-full border border-[#DCE3D7] text-xs font-semibold text-[#192E22] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyId === shortfallTarget.allocation_id}
                className="min-h-10 px-5 rounded-full bg-[#122B1D] text-white text-xs font-semibold cursor-pointer"
              >
                Kirim Laporan
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}