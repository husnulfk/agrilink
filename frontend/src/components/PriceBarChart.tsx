"use client";

import React, { useState } from "react";
import type { MarketBenchmark } from "@/types/api";
import { formatRupiah } from "@/lib/api";
import { formatDateIndo } from "@/components/StatusBadges";

interface PriceBarChartProps {
  benchmark: MarketBenchmark | null;
  bidPrice?: number | null;
  flat?: boolean;
}

export function PriceBarChart({
  benchmark,
  bidPrice,
  flat = false,
}: PriceBarChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (!benchmark || !benchmark.price_trend_7d?.length) {
    return (
      <div
        className={flat ? "space-y-3" : "p-5 rounded-[24px] space-y-3"}
        style={
          flat
            ? undefined
            : {
                backgroundColor: "var(--m3-surface)",
                boxShadow: "var(--m3-elev-1)",
              }
        }
        aria-busy="true"
      >
        <div
          className="h-7 w-44 rounded-lg animate-pulse"
          style={{ backgroundColor: "var(--m3-surface-mid)" }}
        />
        <div className="grid grid-cols-7 gap-2 items-end h-32">
          {[45, 62, 54, 70, 66, 80, 74].map((h, i) => (
            <div
              key={i}
              className="rounded-t-xl animate-pulse"
              style={{
                height: `${h}%`,
                backgroundColor: "var(--m3-surface-mid)",
              }}
            />
          ))}
        </div>
        <p className="text-sm m-0" style={{ color: "var(--m3-ink-muted)" }}>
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
      : null;

  return (
    <div
      className={flat ? "space-y-4" : "p-5 rounded-[24px] space-y-4"}
      style={
        flat
          ? undefined
          : {
              backgroundColor: "var(--m3-surface)",
              boxShadow: "var(--m3-elev-1)",
            }
      }
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-baseline gap-2">
            <span
              className="num text-2xl sm:text-3xl font-semibold"
              style={{ color: "var(--m3-primary)" }}
            >
              {formatRupiah(activePoint.producer_price)}
            </span>
            <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
              per kg petani
            </span>
          </div>
          <div className="text-sm mt-1" style={{ color: "var(--m3-ink-sub)" }}>
            Harga Pasar Konsumen:{" "}
            <strong className="num font-semibold" style={{ color: "var(--m3-ink)" }}>
              {formatRupiah(activePoint.consumer_price)}/kg
            </strong>
          </div>
        </div>

        <span
          className="num text-sm font-medium px-3.5 py-1.5 rounded-full"
          style={{
            backgroundColor: "var(--m3-surface-low)",
            color: "var(--m3-ink-sub)",
          }}
        >
          {formatDateIndo(activePoint.date)}
        </span>
      </div>

      <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
        {points.map((pt, idx) => {
          const active = idx === activeIdx;
          const pct = Math.max(
            28,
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
              aria-label={`Tanggal ${formatDateIndo(pt.date)}, harga petani ${formatRupiah(pt.producer_price)}, harga konsumen ${formatRupiah(pt.consumer_price)}`}
              aria-pressed={active}
              className="flex flex-col items-center justify-end h-full gap-1.5 bg-transparent border-none p-0 cursor-pointer"
            >
              <div
                className="w-full rounded-t-xl flex items-start justify-center pt-1.5 transition-opacity"
                style={{
                  height: `${pct}%`,
                  backgroundColor: active
                    ? "var(--m3-primary)"
                    : "var(--m3-surface-mid)",
                  border: active ? "none" : "1px solid var(--m3-outline)",
                }}
              >
                {active && ratioPct !== null && idx === points.length - 1 ? (
                  <span
                    className="num text-xs font-semibold"
                    style={{ color: "var(--m3-on-primary)" }}
                  >
                    {ratioPct}%
                  </span>
                ) : null}
              </div>
              <span
                className="num text-xs"
                style={{
                  color: active ? "var(--m3-ink)" : "var(--m3-ink-muted)",
                  fontWeight: active ? 600 : 400,
                }}
              >
                {dayLabel}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-2 text-xs pt-3"
        style={{
          color: "var(--m3-ink-muted)",
          borderTop: "1px solid var(--m3-divider)",
        }}
      >
        <span>Pilih tanggal untuk cek acuan resmi Bapanas &amp; SILINDA Jabar</span>
        <span className="num">Pembaruan {formatDateIndo(benchmark.last_updated)}</span>
      </div>
    </div>
  );
}
