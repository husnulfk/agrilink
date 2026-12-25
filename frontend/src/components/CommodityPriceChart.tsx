"use client";

import React, { useId, useState } from "react";
import { formatRupiah } from "@/lib/api";
import type { PriceTrendPoint } from "@/types/api";

interface CommodityPriceChartProps {
  points: PriceTrendPoint[];
  loading?: boolean;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function formatShortDay(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso.slice(-2);
  const day = Number(parts[2]);
  const monthIdx = Number(parts[1]) - 1;
  const mon = SHORT_MONTHS[monthIdx] || "";
  return Number.isFinite(day) && mon ? `${day} ${mon}` : iso.slice(-2);
}

function formatCompactPrice(val: number): string {
  if (val >= 1000) {
    const rb = val / 1000;
    const str = Number.isInteger(rb) ? String(rb) : rb.toFixed(1).replace(".", ",");
    return `${str}rb`;
  }
  return String(Math.round(val));
}

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function CommodityPriceChart({
  points,
  loading = false,
}: CommodityPriceChartProps) {
  const gradId = useId().replace(/:/g, "");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (loading && points.length === 0) {
    return (
      <div
        className="rounded-[18px] p-3 space-y-2.5"
        style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
        aria-busy="true"
      >
        <div className="flex items-center justify-between gap-2">
          <div
            className="h-3.5 w-24 rounded-full animate-pulse"
            style={{ backgroundColor: "var(--md-sys-color-surface-container-highest)" }}
          />
          <div
            className="h-3.5 w-28 rounded-full animate-pulse"
            style={{ backgroundColor: "var(--md-sys-color-surface-container-highest)" }}
          />
        </div>
        <div
          className="h-[118px] w-full rounded-xl animate-pulse"
          style={{ backgroundColor: "var(--md-sys-color-surface-container-highest)" }}
        />
      </div>
    );
  }

  const series = points.slice(-7);
  if (series.length === 0) return null;

  const activeIdx =
    hoverIdx !== null && hoverIdx < series.length ? hoverIdx : series.length - 1;
  const activePoint = series[activeIdx];

  const W = 360;
  const H = 128;
  const padLeft = 42;
  const padRight = 12;
  const padTop = 14;
  const padBottom = 22;
  const plotW = W - padLeft - padRight;
  const plotH = H - padTop - padBottom;

  const allValues = series.flatMap((p) =>
    p.consumer_price > 0 ? [p.producer_price, p.consumer_price] : [p.producer_price]
  );
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const span = Math.max(1200, rawMax - rawMin);
  const minY = Math.max(0, rawMin - span * 0.18);
  const maxY = rawMax + span * 0.16;
  const midY = (minY + maxY) / 2;

  const toX = (idx: number) =>
    series.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (series.length - 1)) * plotW;

  const toY = (val: number) => {
    const ratio = (val - minY) / Math.max(1, maxY - minY);
    return padTop + plotH - ratio * plotH;
  };

  const producerCoords = series.map((pt, idx) => ({
    x: toX(idx),
    y: toY(pt.producer_price),
  }));
  const hasConsumer = series.some((pt) => pt.consumer_price > 0);
  const consumerCoords = hasConsumer
    ? series.map((pt, idx) => ({
        x: toX(idx),
        y: toY(pt.consumer_price),
      }))
    : [];

  const producerPath = buildSmoothPath(producerCoords);
  const consumerPath = hasConsumer ? buildSmoothPath(consumerCoords) : "";
  const baselineY = padTop + plotH;
  const areaPath =
    producerCoords.length > 0
      ? `${producerPath} L ${producerCoords[producerCoords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${producerCoords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
      : "";

  const activeProd = producerCoords[activeIdx];
  const activeCons = hasConsumer ? consumerCoords[activeIdx] : null;
  const colWidth = plotW / Math.max(1, series.length - 1);

  return (
    <div
      className="rounded-[18px] p-3 space-y-2"
      style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
      onMouseLeave={() => setHoverIdx(null)}
    >
      {/* Live Scrubbing Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] num">
        <span
          className="font-display font-bold px-2 py-0.5 rounded-full"
          style={{
            backgroundColor: "var(--md-sys-color-surface-container-highest)",
            color: "var(--md-sys-color-on-surface)",
          }}
        >
          {formatShortDay(activePoint.date)}
        </span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: "var(--md-sys-color-primary)" }}
              aria-hidden="true"
            />
            <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
              Petani
            </span>
            <strong
              className="font-display font-extrabold"
              style={{ color: "var(--md-sys-color-primary)" }}
            >
              {formatRupiah(activePoint.producer_price)}
            </strong>
          </span>
          {activePoint.consumer_price > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-0 shrink-0"
                style={{
                  borderTop: "1.5px dashed var(--md-sys-color-outline)",
                }}
                aria-hidden="true"
              />
              <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                Pasar
              </span>
              <strong
                className="font-display font-bold"
                style={{ color: "var(--md-sys-color-on-surface)" }}
              >
                {formatRupiah(activePoint.consumer_price)}
              </strong>
            </span>
          ) : null}
        </div>
      </div>

      {/* Crisp Dual-Line Interactive SVG */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[126px] block overflow-visible select-none"
        role="img"
        aria-label={`Grafik tren harga 7 hari terakhir, harga petani terbaru ${formatRupiah(series[series.length - 1].producer_price)} per kg`}
      >
        <defs>
          <linearGradient id={`prodFill-${gradId}`} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--md-sys-color-primary)"
              stopOpacity="0.28"
            />
            <stop
              offset="100%"
              stopColor="var(--md-sys-color-primary)"
              stopOpacity="0.01"
            />
          </linearGradient>
        </defs>

        {/* Horizontal Reference Gridlines & Y Labels */}
        {[
          { y: padTop, val: maxY },
          { y: padTop + plotH / 2, val: midY },
          { y: baselineY, val: minY },
        ].map((g, i) => (
          <g key={i}>
            <line
              x1={padLeft}
              y1={g.y}
              x2={W - padRight}
              y2={g.y}
              stroke="var(--md-sys-color-outline-variant)"
              strokeOpacity="0.38"
              strokeWidth="1"
              strokeDasharray={i === 2 ? undefined : "3 3"}
            />
            <text
              x={padLeft - 6}
              y={g.y + 3.5}
              textAnchor="end"
              fontSize="9.5"
              fontFamily="var(--font-display)"
              fontWeight="600"
              fill="var(--md-sys-color-on-surface-variant)"
              opacity="0.82"
            >
              {formatCompactPrice(g.val)}
            </text>
          </g>
        ))}

        {/* Active Day Vertical Crosshair */}
        <line
          x1={activeProd.x}
          y1={padTop - 2}
          x2={activeProd.x}
          y2={baselineY}
          stroke="var(--md-sys-color-primary)"
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeDasharray="2 3"
        />

        {/* Producer Area Gradient Fill */}
        <path d={areaPath} fill={`url(#prodFill-${gradId})`} />

        {/* Consumer Market Reference Curve (Dashed) */}
        {consumerPath ? (
          <path
            d={consumerPath}
            fill="none"
            stroke="var(--md-sys-color-outline)"
            strokeWidth="1.6"
            strokeDasharray="4 4"
            strokeLinecap="round"
            opacity="0.78"
          />
        ) : null}

        {/* Producer Price Hero Curve */}
        <path
          d={producerPath}
          fill="none"
          stroke="var(--md-sys-color-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Consumer Active Point */}
        {activeCons ? (
          <circle
            cx={activeCons.x}
            cy={activeCons.y}
            r="3.4"
            fill="var(--md-sys-color-surface-container)"
            stroke="var(--md-sys-color-outline)"
            strokeWidth="1.8"
          />
        ) : null}

        {/* Producer Active Point Halo + Core */}
        <circle
          cx={activeProd.x}
          cy={activeProd.y}
          r="7.5"
          fill="var(--md-sys-color-primary)"
          opacity="0.2"
        />
        <circle
          cx={activeProd.x}
          cy={activeProd.y}
          r="4.2"
          fill="var(--md-sys-color-primary)"
          stroke="var(--md-sys-color-surface-container)"
          strokeWidth="2"
        />

        {/* X-Axis Day Labels */}
        {series.map((pt, idx) => {
          const isActive = idx === activeIdx;
          const x = toX(idx);
          const dayNum = pt.date.slice(-2);
          return (
            <text
              key={pt.date}
              x={x}
              y={H - 5}
              textAnchor="middle"
              fontSize="10"
              fontFamily="var(--font-display)"
              fontWeight={isActive ? "800" : "600"}
              fill={
                isActive
                  ? "var(--md-sys-color-primary)"
                  : "var(--md-sys-color-on-surface-variant)"
              }
              opacity={isActive ? 1 : 0.78}
            >
              {dayNum}
            </text>
          );
        })}

        {/* Invisible Interactive Scrub Columns */}
        {series.map((pt, idx) => {
          const cx = toX(idx);
          const xStart = idx === 0 ? padLeft : cx - colWidth / 2;
          const width =
            idx === 0 || idx === series.length - 1 ? colWidth / 2 : colWidth;
          return (
            <rect
              key={`hit-${pt.date}`}
              x={Math.max(padLeft, xStart)}
              y={0}
              width={Math.max(16, width)}
              height={H}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(idx)}
              onClick={() => setHoverIdx(idx)}
            />
          );
        })}
      </svg>
    </div>
  );
}
