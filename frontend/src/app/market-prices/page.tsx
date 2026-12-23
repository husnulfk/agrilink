"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, RefreshCw, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PriceBarChart } from "@/components/PriceBarChart";
import { formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { formatRupiah, publicApi } from "@/lib/api";
import type { LatestBenchmarkSummary, MarketBenchmark } from "@/types/api";

const FALLBACK_BENCHMARKS: LatestBenchmarkSummary[] = [
  {
    commodity: "Cabai Merah Keriting",
    commodity_slug: "cabai_merah_keriting",
    region: "Jawa Barat",
    producer_price_per_kg: 22500,
    consumer_price_per_kg: 31000,
    anomaly_status: "NORMAL",
    source: "Bapanas & SILINDA",
    last_updated: "2026-12-22",
  },
  {
    commodity: "Cabai Rawit Merah",
    commodity_slug: "cabai_rawit_merah",
    region: "Jawa Barat",
    producer_price_per_kg: 35000,
    consumer_price_per_kg: 45000,
    anomaly_status: "NORMAL",
    source: "Bapanas & SILINDA",
    last_updated: "2026-12-22",
  },
  {
    commodity: "Tomat Merah",
    commodity_slug: "tomat_merah",
    region: "Jawa Barat",
    producer_price_per_kg: 9500,
    consumer_price_per_kg: 14000,
    anomaly_status: "NORMAL",
    source: "Bapanas & SILINDA",
    last_updated: "2026-12-22",
  },
  {
    commodity: "Bawang Merah",
    commodity_slug: "bawang_merah",
    region: "Jawa Barat",
    producer_price_per_kg: 28000,
    consumer_price_per_kg: 36000,
    anomaly_status: "NORMAL",
    source: "Bapanas & SILINDA",
    last_updated: "2026-12-22",
  },
  {
    commodity: "Kentang",
    commodity_slug: "kentang",
    region: "Jawa Barat",
    producer_price_per_kg: 13000,
    consumer_price_per_kg: 18000,
    anomaly_status: "NORMAL",
    source: "Bapanas & SILINDA",
    last_updated: "2026-12-22",
  },
];

export default function MarketPricesPage() {
  const { user } = useAuth();
  const [summaries, setSummaries] = useState<LatestBenchmarkSummary[]>(FALLBACK_BENCHMARKS);
  const [selectedSlug, setSelectedSlug] = useState<string>("cabai_merah_keriting");
  const [benchmark, setBenchmark] = useState<MarketBenchmark | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoadingList(true);
    setLoadError(null);
    try {
      const res = await publicApi.benchmarks("jawa_barat");
      if (res.data && res.data.length > 0) {
        setSummaries(res.data);
        setSelectedSlug((prev) =>
          res.data.some((item) => item.commodity_slug === prev)
            ? prev
            : res.data[0].commodity_slug
        );
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar harga pasar terbaru. Menampilkan acuan terakhir."
      );
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (!selectedSlug) return;
    let active = true;
    publicApi
      .benchmark(selectedSlug, "jawa_barat")
      .then((res) => {
        if (active) setBenchmark(res.data || null);
      })
      .catch(() => {
        if (active) setBenchmark(null);
      });
    return () => {
      active = false;
    };
  }, [selectedSlug]);

  const activeSummary =
    summaries.find((s) => s.commodity_slug === selectedSlug) || summaries[0];

  return (
    <AppShell requiredRole="ANY">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6ECE3]">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#112416]">
            Acuan Harga Pasar Jawa Barat
          </h1>
          <p className="text-base lg:text-sm text-[#4F6153] mt-0.5">
            Data harga produsen dan konsumen 7 hari terakhir dari Open Data Jabar (Bapanas &amp; SILINDA).
          </p>
        </div>

        {user?.role === "BUYER" ? (
          <Link
            href={`/buyer?commodity=${encodeURIComponent(selectedSlug)}`}
            className="agri-control px-4 bg-[#0D2914] hover:bg-[#13351A] text-white text-base lg:text-sm font-extrabold inline-flex items-center gap-2 whitespace-nowrap"
          >
            <span>Pesan {activeSummary?.commodity || "Komoditas"}</span>
            <ArrowRight className="w-4 h-4 text-[#86E076]" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      {loadError ? (
        <div role="alert" className="rounded-2xl agri-guardrail-yellow p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-base lg:text-sm font-bold">{loadError}</span>
          <button
            type="button"
            onClick={loadList}
            className="agri-control px-4 bg-[#6E4B00] text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {/* Pilih Komoditas (Dinamis dari API market-prices) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl lg:text-lg font-extrabold text-[#112416]">
            Pilih Komoditas ({summaries.length})
          </h2>
          <span className="text-sm text-[#4F6153]">
            Menampilkan komoditas yang memiliki data acuan resmi
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {summaries.map((item) => {
            const active = item.commodity_slug === selectedSlug;
            return (
              <button
                key={item.commodity_slug}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedSlug(item.commodity_slug)}
                className={`min-h-12 lg:min-h-10 px-4 lg:px-3.5 rounded-xl text-base lg:text-sm font-bold cursor-pointer transition border-2 ${
                  active
                    ? "bg-[#0D2914] text-white border-[#0D2914]"
                    : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#EDF6E8]"
                }`}
              >
                {item.commodity}
              </button>
            );
          })}
        </div>
      </section>

      {/* Grafik 7 Hari */}
      <section className="space-y-2">
        <PriceBarChart benchmark={benchmark} />
      </section>

      {/* Ringkasan Tabel Perbandingan Semua Komoditas */}
      <section className="space-y-3 pt-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
          <h2 className="text-xl lg:text-lg font-extrabold text-[#112416]">
            Perbandingan Harga Hari Ini (Produsen vs Konsumen)
          </h2>
        </div>

        {loadingList ? (
          <div className="space-y-3" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div key={i} className="agri-card p-4 h-16 animate-pulse bg-[#F7F9F5]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {summaries.map((s) => {
              const selisih = Math.max(0, s.consumer_price_per_kg - s.producer_price_per_kg);
              const hematPct =
                s.consumer_price_per_kg > 0
                  ? Math.round((selisih / s.consumer_price_per_kg) * 100)
                  : 0;
              const isSelected = s.commodity_slug === selectedSlug;
              return (
                <button
                  key={s.commodity_slug}
                  type="button"
                  onClick={() => setSelectedSlug(s.commodity_slug)}
                  className={`agri-card p-4 text-left transition cursor-pointer space-y-2 ${
                    isSelected
                      ? "border-2 border-[#0D2914] bg-[#EDF6E8]/50"
                      : "bg-white hover:border-[#164E1C]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-lg lg:text-base font-extrabold text-[#112416]">
                      {s.commodity}
                    </span>
                    <span className="rounded-full agri-guardrail-green px-2.5 py-0.5 text-xs font-extrabold">
                      Selisih {hematPct}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="text-xs font-semibold text-[#4F6153]">Harga Petani</div>
                      <div className="font-mono-code text-lg font-extrabold text-[#164E1C]">
                        {formatRupiah(s.producer_price_per_kg)}/kg
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#4F6153]">Pasar Konsumen</div>
                      <div className="font-mono-code text-lg font-extrabold text-[#112416]">
                        {formatRupiah(s.consumer_price_per_kg)}/kg
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-[#4F6153] pt-1 border-t border-[#E6ECE3] flex justify-between">
                    <span>{s.region}</span>
                    <span>Update {formatDateIndo(s.last_updated)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}
