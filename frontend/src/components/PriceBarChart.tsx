"use client";

import React from "react";
import type { MarketBenchmark } from "@/types/api";
import { formatRupiah } from "@/lib/api";
import { formatDateIndo } from "@/components/StatusBadges";

interface PriceBarChartProps {
  benchmark: MarketBenchmark | null;
  bidPrice?: number | null;
}

export function PriceBarChart({ benchmark, bidPrice }: PriceBarChartProps) {
  if (!benchmark || !benchmark.price_trend_7d?.length) {
    return (
      <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-5 text-sm text-[#5C6E63]">
        Memuat grafik harga pasar Jawa Barat...
      </div>
    );
  }

  const points = benchmark.price_trend_7d.slice(-7);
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
    <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-5 space-y-3">
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <div>
          <span className="text-2xl font-bold text-[#14281D] tabular-nums">
            {formatRupiah(benchmark.producer_price_per_kg)}
          </span>
          <span className="text-xs text-[#637469] font-medium ml-1">
            / kg acuan petani
          </span>
        </div>
        <span className="text-xs font-medium text-[#637469]">
          Pasar Konsumen:{" "}
          <strong className="font-bold text-[#14281D] tabular-nums">
            {formatRupiah(benchmark.consumer_price_per_kg)}/kg
          </strong>
        </span>
      </div>

      <div className="grid grid-cols-7 gap-2.5 items-end h-[175px] pt-8">
        {points.map((pt, idx) => {
          const active = idx === points.length - 1;
          const pct = Math.max(
            26,
            Math.min(
              100,
              Math.round(((pt.producer_price - minVal) / (maxVal - minVal)) * 100)
            )
          );
          const dayLabel = pt.date.slice(-2);
          const shortRp = `Rp${(pt.producer_price / 1000).toFixed(1)}rb`;

          return (
            <div
              key={pt.date}
              title={`${formatDateIndo(pt.date)} • Petani: ${formatRupiah(pt.producer_price)} | Konsumen: ${formatRupiah(pt.consumer_price)}`}
              className="flex flex-col items-center justify-end h-full gap-2 relative group"
            >
              {active ? (
                <div className="absolute -top-8 whitespace-nowrap px-2.5 py-1 rounded-full bg-[#122B1D] text-white text-[11px] font-bold shadow-sm tabular-nums">
                  {shortRp}
                </div>
              ) : null}

              <div
                className="w-full rounded-t-2xl flex items-start justify-center pt-2 transition-all duration-300 group-hover:brightness-95"
                style={{
                  height: `${pct}%`,
                  background: active
                    ? "linear-gradient(180deg, #74DB66 0%, #C8F2C1 100%)"
                    : "linear-gradient(180deg, #E3E7E0 0%, #F2F4F0 100%)",
                }}
              >
                {active ? (
                  <span className="text-xs font-bold text-[#122B1D] tabular-nums">
                    {ratioPct}%
                  </span>
                ) : null}
              </div>

              <span
                className={`text-xs tabular-nums ${
                  active ? "font-bold text-[#14281D]" : "font-medium text-[#7A8A7D]"
                }`}
              >
                {dayLabel}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#637469] pt-2 border-t border-[#EDF0EA]">
        <span>Data Resmi Bapanas &amp; SILINDA Jabar</span>
        <span>Diperbarui {formatDateIndo(benchmark.last_updated)}</span>
      </div>
    </div>
  );
}