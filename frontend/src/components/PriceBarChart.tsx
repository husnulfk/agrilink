"use client";

import React, { useState } from "react";
import type { MarketBenchmark } from "@/types/api";
import { formatRupiah } from "@/lib/api";
import { CountUp } from "@/components/CountUp";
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
  const [selected, setSelected] = useState<{ slug: string; idx: number } | null>(
    null
  );

  if (!benchmark || !benchmark.price_trend_7d?.length) {
    return (
      <div
        className={flat ? "space-y-3" : "tonal-card space-y-3"}
        aria-busy="true"
      >
        <div
          className="h-7 w-44 rounded-lg animate-pulse"
          style={{ backgroundColor: "var(--md-sys-color-surface-container-highest)" }}
        />
        <div className="grid grid-cols-7 gap-2 items-end h-32">
          {[45, 62, 54, 70, 66, 80, 74].map((h, i) => (
            <div
              key={i}
              className="rounded-t-[14px] rounded-b-[6px] animate-pulse"
              style={{
                height: `${h}%`,
                backgroundColor: "var(--md-sys-color-surface-container-highest)",
              }}
            />
          ))}
        </div>
        <p
          className="text-sm m-0"
          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
        >
          Memuat grafik harga pasar Jawa Barat...
        </p>
      </div>
    );
  }

  const points = benchmark.price_trend_7d.slice(-7);
  const commodityKey = benchmark.commodity;
  const activeIdx =
    selected && selected.slug === commodityKey && selected.idx < points.length
      ? selected.idx
      : points.length - 1;
  const activePoint = points[activeIdx];
  const activeKey = `${commodityKey}-${activePoint.date}`;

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
    <div className={flat ? "space-y-4" : "tonal-card space-y-4"}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-baseline gap-2">
            <CountUp
              value={activePoint.producer_price}
              mode="currency"
              duration={0.75}
              updateDuration={0.42}
              className="font-display text-2xl font-extrabold"
              style={{ color: "var(--md-sys-color-primary)" }}
            />
            <span
              className="text-sm"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              /kg petani
            </span>
          </div>
          <div
            className="text-xs sm:text-sm mt-0.5"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Harga Pasar Konsumen:{" "}
            <strong
              className="num font-bold"
              style={{ color: "var(--md-sys-color-on-surface)" }}
            >
              <CountUp
                value={activePoint.consumer_price}
                mode="currency"
                suffix="/kg"
                duration={0.75}
                updateDuration={0.42}
              />
            </strong>
          </div>
        </div>

        <span
          key={`date-${activeKey}`}
          className="font-display num text-xs font-bold px-3 py-1.5 rounded-full m3-price-swap"
          style={{
            backgroundColor: "var(--md-sys-color-secondary-container)",
            color: "var(--md-sys-color-on-secondary-container)",
          }}
        >
          {formatDateIndo(activePoint.date)}
        </span>
      </div>

      <div
        key={commodityKey}
        className="grid grid-cols-7 gap-2 items-end h-36 pt-3"
      >
        {points.map((pt, idx) => {
          const active = idx === activeIdx;
          const pct = Math.max(
            32,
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
              onClick={() => setSelected({ slug: commodityKey, idx })}
              aria-label={`Tanggal ${formatDateIndo(pt.date)}, harga petani ${formatRupiah(pt.producer_price)}, harga konsumen ${formatRupiah(pt.consumer_price)}`}
              aria-pressed={active}
              className="m3-chart-bar-btn"
            >
              <div
                className={`m3-chart-bar m3-chart-bar-wave ${active ? "active" : ""}`}
                style={
                  {
                    height: `${pct}%`,
                    "--bar-i": idx,
                    backgroundColor: active
                      ? "var(--md-sys-color-primary)"
                      : "var(--md-sys-color-surface-container-high)",
                    color: active
                      ? "var(--md-sys-color-on-primary)"
                      : "var(--md-sys-color-on-surface-variant)",
                  } as React.CSSProperties
                }
              >
                {active ? (
                  <span
                    key={`badge-${commodityKey}-${pt.date}`}
                    className="font-display num text-[11px] font-extrabold m3-chart-badge"
                  >
                    <CountUp
                      value={ratioPct}
                      mode="percent"
                      duration={0.55}
                      updateDuration={0.35}
                      startWhenVisible={false}
                    />
                  </span>
                ) : null}
              </div>
              <span
                className={`num text-xs font-bold m3-chart-day ${active ? "active" : ""}`}
                style={{
                  color: active
                    ? "var(--md-sys-color-on-surface)"
                    : "var(--md-sys-color-on-surface-variant)",
                }}
              >
                {dayLabel}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2"
        style={{ color: "var(--md-sys-color-on-surface-variant)" }}
      >
        <span>Ketuk batang tanggal untuk melihat rincian harga acuan</span>
        <span className="num">Pembaruan {formatDateIndo(benchmark.last_updated)}</span>
      </div>
    </div>
  );
}
