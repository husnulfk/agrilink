"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Package, Plus, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  StatusBadge,
  commodityImage,
  formatDateIndo,
  storageLabel,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { farmerApi, formatRupiah, publicApi } from "@/lib/api";
import { getStockPhotoLocal } from "@/lib/activity";
import type { FarmerStock, LatestBenchmarkSummary } from "@/types/api";

export default function FarmerStocksPage() {
  const { user } = useAuth();
  const [stocks, setStocks] = useState<FarmerStock[]>([]);
  const [priceMap, setPriceMap] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<"ALL" | "AVAILABLE" | "ALLOCATED">("ALL");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const savedMsg = sessionStorage.getItem("agrilink_stock_created");
    if (savedMsg) {
      setToast(savedMsg);
      sessionStorage.removeItem("agrilink_stock_created");
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [sRes, bRes] = await Promise.all([
        farmerApi.listStocks(1, 50),
        publicApi.benchmarks("jawa_barat"),
      ]);
      setStocks(sRes.data || []);
      const map: Record<string, number> = {};
      (bRes.data || []).forEach((b: LatestBenchmarkSummary) => {
        map[b.commodity_slug] = b.producer_price_per_kg;
      });
      setPriceMap(map);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar stok. Periksa sinyal internet Anda."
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

  const sorted = [...stocks].sort((a, b) => {
    const aAvail = a.available_volume_kg > 0 ? 1 : 0;
    const bAvail = b.available_volume_kg > 0 ? 1 : 0;
    if (aAvail !== bAvail) return bAvail - aAvail;
    return b.harvest_date.localeCompare(a.harvest_date);
  });

  const filtered = sorted.filter((s) => {
    if (filter === "AVAILABLE") return s.available_volume_kg > 0;
    if (filter === "ALLOCATED") return s.available_volume_kg <= 0;
    return true;
  });

  const totalAvailableKg = stocks.reduce((sum, s) => sum + (s.available_volume_kg || 0), 0);
  const totalAllocatedKg = stocks.reduce((sum, s) => sum + (s.allocated_volume_kg || 0), 0);

  return (
    <AppShell requiredRole="FARMER">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#112416]">
            Stok Barang Anda
          </h1>
          <p className="text-base lg:text-sm text-[#4F6153] mt-0.5">
            Daftar hasil panen yang tersedia untuk pembeli restoran dan UMKM.
          </p>
        </div>
        <Link
          href="/farmer/stocks/new"
          className="min-h-14 lg:min-h-11 px-6 lg:px-5 rounded-2xl lg:rounded-xl bg-[#0D2914] hover:bg-[#13351A] text-white text-base font-extrabold inline-flex items-center gap-2 shadow-sm whitespace-nowrap"
        >
          <Plus className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
          <span>Jual Panen</span>
        </Link>
      </div>

      {toast ? (
        <div role="status" className="rounded-2xl agri-guardrail-green p-4 text-base">
          <div className="font-extrabold text-lg">Stok Tersimpan</div>
          <div className="mt-1">{toast}</div>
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl bg-[#EDF6E8] border-2 border-[#A8D69E] p-5 lg:p-4">
          <div className="text-base lg:text-sm font-bold text-[#164E1C]">Stok Tersedia</div>
          <div className="font-mono-code text-2xl lg:text-xl font-extrabold text-[#112416] mt-1">
            {totalAvailableKg} kg
          </div>
        </div>
        <div className="agri-card p-5 lg:p-4">
          <div className="text-base lg:text-sm font-bold text-[#4F6153]">Sudah Dipesan</div>
          <div className="font-mono-code text-2xl lg:text-xl font-extrabold text-[#112416] mt-1">
            {totalAllocatedKg} kg
          </div>
        </div>
        <div className="agri-card p-5 lg:p-4">
          <div className="text-base lg:text-sm font-bold text-[#4F6153]">Jumlah Catatan</div>
          <div className="font-mono-code text-2xl lg:text-xl font-extrabold text-[#112416] mt-1">
            {stocks.length} catatan
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["ALL", `Semua (${stocks.length})`],
            ["AVAILABLE", `Tersedia (${stocks.filter((s) => s.available_volume_kg > 0).length})`],
            ["ALLOCATED", `Sudah Dipesan (${stocks.filter((s) => s.available_volume_kg <= 0).length})`],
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

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2].map((i) => (
            <div key={i} className="agri-card p-5 space-y-3">
              <div className="h-6 w-48 rounded bg-[#E6ECE3] animate-pulse" />
              <div className="h-5 w-72 rounded bg-[#E6ECE3] animate-pulse" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="agri-card p-8 text-center space-y-4">
          <Package className="w-10 h-10 text-[#4F6153] mx-auto" aria-hidden="true" />
          <div className="text-base text-[#334738]">Belum ada stok pada kategori ini.</div>
          <Link
            href="/farmer/stocks/new"
            className="inline-flex agri-control items-center gap-2 px-6 bg-[#0D2914] text-white text-base font-extrabold"
          >
            <Plus className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
            <span>Jual Panen Pertama</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((s) => {
            const total = Math.max(
              1,
              s.estimated_volume_kg || s.available_volume_kg + s.allocated_volume_kg
            );
            const allocatedPct = Math.min(
              100,
              Math.round(((s.allocated_volume_kg || 0) / total) * 100)
            );
            const refPrice = priceMap[s.commodity_slug] || 0;
            const estValue = refPrice > 0 ? s.available_volume_kg * refPrice : 0;
            const localImg = getStockPhotoLocal(s.stock_id);

            return (
              <div
                key={s.stock_id}
                className="agri-card bg-white p-5 flex flex-col sm:flex-row gap-5"
              >
                <div className="relative w-full sm:w-32 h-40 sm:h-32 rounded-2xl overflow-hidden border border-[#D8E0D4] shrink-0 bg-[#F7F9F5]">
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
                      sizes="(max-width: 640px) 100vw, 128px"
                      className="object-cover"
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-extrabold text-[#112416]">
                          {s.commodity}
                        </h2>
                        <StatusBadge
                          status={
                            s.available_volume_kg > 0
                              ? "ACTIVE_IN_POOL"
                              : "FULLY_ALLOCATED"
                          }
                          mode="hulu"
                        />
                      </div>
                      <p className="text-base text-[#334738]">
                        Panen: <strong>{formatDateIndo(s.harvest_date)}</strong> •{" "}
                        {storageLabel(s.storage_method, "hulu")}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <div className="text-sm font-semibold text-[#4F6153]">Sisa Tersedia</div>
                      <div className="font-mono-code text-2xl font-extrabold text-[#164E1C]">
                        {s.available_volume_kg} kg
                      </div>
                      {estValue > 0 ? (
                        <div className="font-mono-code text-sm font-bold text-[#4F6153]">
                          Est. {formatRupiah(estValue)}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-base text-[#334738]">
                      <span>
                        Sudah dipesan:{" "}
                        <strong className="font-mono-code text-[#112416]">
                          {s.allocated_volume_kg} kg
                        </strong>{" "}
                        dari{" "}
                        <strong className="font-mono-code text-[#112416]">
                          {s.estimated_volume_kg} kg
                        </strong>
                      </span>
                      <span className="font-mono-code font-extrabold text-[#164E1C]">
                        {allocatedPct}%
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-[#E6ECE3] overflow-hidden">
                      <div
                        className="h-full rounded-full agri-bar-active"
                        style={{ width: `${allocatedPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <Link
                      href="/farmer/allocations"
                      className="min-h-12 px-5 inline-flex items-center gap-2 rounded-xl border-2 border-[#C9D4C4] bg-white text-base font-bold text-[#112416] hover:bg-[#EDF6E8] transition"
                    >
                      <span>Cek Pesanan Masuk</span>
                      <ArrowRight className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
