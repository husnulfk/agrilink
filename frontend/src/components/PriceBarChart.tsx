"use client";

import React, { useState } from "react";
import type { MarketBenchmark } from "@/types/api";
import { formatRupiah } from "@/lib/api";
import { formatDateIndo } from "@/components/StatusBadges";

interface PriceBarChartProps {
  benchmark: MarketBenchmark | null;
  bidPrice?: number | null;
}

export function PriceBarChart({ benchmark, bidPrice }: PriceBarChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (!benchmark || !benchmark.price_trend_7d?.length) {
    return (
      <div className="agri-card p-5 space-y-3" aria-busy="true">
        <div className="h-6 w-48 rounded-lg bg-[#E6ECE3] animate-pulse" />
        <div className="grid grid-cols-7 gap-2 items-end h-[140px]">
          {[45, 62, 54, 70, 66, 80, 74].map((h, i) => (
            <div
              key={i}
              className="rounded-t-xl bg-[#E6ECE3] animate-pulse"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
        <p className="text-sm text-[#4F6153]">
          Memuat grafik harga pasar Jawa Barat...
        </p>
      </div>
    );
  }

  const points = benchmark.price_trend_7d.slice(-7);
  const activeIdx =
    selectedIdx !== null && selectedIdx < points.length
      ? selectedIdx
      : points.length - 1;
  const activePoint = points[activeIdx];

  const prices = points.map((p) => p.producer_price);
  const rawMin = Math.min(...prices);
  const rawMax = Math.max(...prices);
  const spread = Math.max(1000, rawMax - rawMin);
  const minVal = rawMin - Math.round(spread * 0.75);
  const maxVal = rawMax + Math.round(spread * 0.25);

  const ratioPct =
    bidPrice && benchmark.producer_price_per_kg > 0
      ? Math.round((bidPrice / benchmark.producer_price_per_kg) * 100)
      : 100;

  return (
    <div className="agri-card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono-code text-2xl font-extrabold text-[#112416]">
              {formatRupiah(activePoint.producer_price)}
            </span>
            <span className="text-sm text-[#4F6153] font-semibold">
              / kg petani
            </span>
          </div>
          <div className="text-sm text-[#334738] mt-1">
            Harga Pasar Konsumen:{" "}
            <strong className="font-mono-code text-base font-extrabold text-[#164E1C]">
              {formatRupiah(activePoint.consumer_price)}/kg
            </strong>
          </div>
        </div>
        <span className="font-mono-code text-sm font-bold text-[#164E1C] bg-[#EDF6E8] border border-[#A8D69E] px-3.5 py-1.5 rounded-full">
          {formatDateIndo(activePoint.date)}
        </span>
      </div>

      <div className="grid grid-cols-7 gap-2 items-end h-[168px] pt-6">
        {points.map((pt, idx) => {
          const active = idx === activeIdx;
          const pct = Math.max(
            30,
            Math.min(
              100,
              Math.round(((pt.producer_price - minVal) / (maxVal - minVal)) * 100)
            )
          );
          const dayLabel = pt.date.slice(-2);

          return (
            <button
              key={pt.date}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-label={`Tanggal ${formatDateIndo(pt.date)}, harga petani ${formatRupiah(pt.producer_price)}`}
              aria-pressed={active}
              className="flex flex-col items-center justify-end h-full gap-1.5 group cursor-pointer rounded-xl focus-visible:ring-2 focus-visible:ring-[#0D2914]"
            >
              <div
                className={`w-full rounded-t-xl flex items-start justify-center pt-1.5 transition-opacity duration-150 ${
                  active
                    ? "agri-bar-active ring-2 ring-[#164E1C]/35"
                    : "agri-bar-muted group-hover:opacity-85"
                }`}
                style={{ height: `${pct}%` }}
              >
                {active && idx === points.length - 1 ? (
                  <span className="font-mono-code text-xs font-extrabold text-[#0D2914]">
                    {ratioPct}%
                  </span>
                ) : null}
              </div>

              <span
                className={`font-mono-code text-sm ${
                  active ? "font-extrabold text-[#0D2914]" : "font-semibold text-[#4F6153]"
                }`}
              >
                {dayLabel}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#4F6153] pt-3 border-t border-[#E6ECE3]">
        <span>Pilih tanggal untuk cek harga (Open Data Jabar)</span>
        <span className="font-mono-code font-semibold">
          Pembaruan {formatDateIndo(benchmark.last_updated)}
        </span>
      </div>
    </div>
  );
}
