"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Package, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FarmerAiPanel } from "@/components/FarmerAiPanel";
import {
  StatusBadge,
  commodityImage,
  formatDateIndo,
  storageLabel,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { farmerApi, formatRupiah, publicApi } from "@/lib/api";
import type { FarmerStock, LatestBenchmarkSummary } from "@/types/api";

export default function FarmerStocksPage() {
  const { user } = useAuth();
  const [stocks, setStocks] = useState<FarmerStock[]>([]);
  const [priceMap, setPriceMap] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<"ALL" | "AVAILABLE" | "ALLOCATED">("ALL");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const savedMsg = sessionStorage.getItem("agrilink_stock_created");
    if (savedMsg) {
      setToast(savedMsg);
      sessionStorage.removeItem("agrilink_stock_created");
    }
  }, []);

  const loadData = useCallback(async () => {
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
    <AppShell requiredRole="FARMER" rightPanel={<FarmerAiPanel />}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-[#14281D]">
            Daftar Stok Panen Saya
          </h1>
          <p className="text-xs text-[#637469] mt-0.5">
            Semua hasil panen yang sudah Anda catat dan siap digabung ke pesanan pembeli.
          </p>
        </div>
        <Link
          href="/farmer/stocks/new"
          className="min-h-11 px-5 rounded-full bg-[#62A441] hover:bg-[#569438] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>Catat Panen Baru</span>
        </Link>
      </div>

      {toast ? (
        <div className="rounded-2xl border border-[#CDE6C2] bg-[#EAF5E4] p-4 text-xs text-[#225C30]">
          <div className="font-bold text-sm">Berhasil Disimpan!</div>
          <div className="mt-0.5">{toast}</div>
        </div>
      ) : null}

      {/* 3 Ringkasan Angka Stok */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[22px] border border-[#E6EBE2] bg-[#F8FAF6] p-4">
          <div className="text-xs font-medium text-[#637469]">Stok Tersedia di Pool</div>
          <div className="text-2xl font-bold text-[#225C30] tabular-nums mt-1">
            {totalAvailableKg} kg
          </div>
        </div>
        <div className="rounded-[22px] border border-[#E6EBE2] bg-[#F8FAF6] p-4">
          <div className="text-xs font-medium text-[#637469]">Sudah Dipesan Pembeli</div>
          <div className="text-2xl font-bold text-[#14281D] tabular-nums mt-1">
            {totalAllocatedKg} kg
          </div>
        </div>
        <div className="rounded-[22px] border border-[#E6EBE2] bg-[#F8FAF6] p-4">
          <div className="text-xs font-medium text-[#637469]">Total Catatan Panen</div>
          <div className="text-2xl font-bold text-[#14281D] tabular-nums mt-1">
            {stocks.length} catatan
          </div>
        </div>
      </div>

      {/* Filter Pill */}
      <div className="flex flex-wrap gap-1.5">
        {[
          ["ALL", `Semua (${stocks.length})`],
          ["AVAILABLE", `Tersedia (${stocks.filter((s) => s.available_volume_kg > 0).length})`],
          ["ALLOCATED", `Sudah Dipesan (${stocks.filter((s) => s.available_volume_kg <= 0).length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key as "ALL" | "AVAILABLE" | "ALLOCATED")}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
              filter === key
                ? "bg-[#122B1D] text-white"
                : "bg-[#F2F4EF] text-[#4D6055] hover:bg-[#E5EAE1]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Daftar Detail Setiap Stok */}
      {loading ? (
        <div className="rounded-[24px] border border-[#E6EBE2] p-6 text-sm text-[#5C6E63]">
          Memuat daftar stok panen...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-8 text-center space-y-3">
          <Package className="w-8 h-8 text-[#829287] mx-auto" />
          <div className="text-sm text-[#5C6E63]">Belum ada stok pada filter ini.</div>
          <Link
            href="/farmer/stocks/new"
            className="inline-flex min-h-11 items-center gap-1.5 px-5 rounded-full bg-[#62A441] text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Hasil Panen Pertama</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((s) => {
            const total = Math.max(1, s.estimated_volume_kg || s.available_volume_kg + s.allocated_volume_kg);
            const allocatedPct = Math.min(100, Math.round(((s.allocated_volume_kg || 0) / total) * 100));
            const refPrice = priceMap[s.commodity_slug] || 0;
            const estValue = refPrice > 0 ? s.available_volume_kg * refPrice : 0;

            return (
              <div
                key={s.stock_id}
                className="rounded-[24px] border border-[#E6EBE2] bg-white p-4 sm:p-5 botanical-shadow flex flex-col sm:flex-row gap-4"
              >
                <img
                  src={commodityImage(s.commodity_slug || s.commodity)}
                  alt={s.commodity}
                  className="w-full sm:w-28 h-36 sm:h-28 rounded-2xl object-cover shrink-0"
                />

                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-[#14281D]">
                          {s.commodity}
                        </h2>
                        <StatusBadge
                          status={
                            s.available_volume_kg > 0
                              ? "ACTIVE_IN_POOL"
                              : "FULLY_ALLOCATED"
                          }
                        />
                      </div>
                      <p className="text-xs text-[#5C6E63] mt-0.5">
                        Jadwal Panen:{" "}
                        <strong className="text-[#192E22]">
                          {formatDateIndo(s.harvest_date)}
                        </strong>{" "}
                        • Penyimpanan:{" "}
                        <strong className="text-[#192E22]">
                          {storageLabel(s.storage_method)}
                        </strong>
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <div className="text-xs text-[#637469]">Sisa Tersedia</div>
                      <div className="text-xl font-bold text-[#225C30] tabular-nums">
                        {s.available_volume_kg} kg
                      </div>
                      {estValue > 0 ? (
                        <div className="text-[11px] text-[#5C6E63] tabular-nums">
                          Est. {formatRupiah(estValue)}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Bar Alokasi */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-[#5C6E63]">
                      <span>
                        Sudah dipesan: <strong className="text-[#14281D]">{s.allocated_volume_kg} kg</strong> dari{" "}
                        <strong className="text-[#14281D]">{s.estimated_volume_kg} kg</strong>
                      </span>
                      <span className="font-semibold text-[#14281D]">{allocatedPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E6EBE2] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#5E9E3D]"
                        style={{ width: `${allocatedPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <Link
                      href="/farmer/allocations"
                      className="min-h-9 px-4 inline-flex items-center gap-1.5 rounded-full border border-[#DCE3D7] bg-white text-xs font-semibold text-[#192E22] hover:bg-[#EDF5E8] transition"
                    >
                      <span>Cek Tawaran Pembeli</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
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