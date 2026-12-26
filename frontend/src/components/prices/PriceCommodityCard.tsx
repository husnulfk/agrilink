"use client";

import React from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, BarChart3, Minus, ShoppingBag } from "lucide-react";
import { CommodityPriceChart } from "@/components/CommodityPriceChart";
import { formatRupiah } from "@/lib/api";
import { CATEGORY_MAP } from "@/lib/marketplace";
import { anomalyBadgeInfo, type EnrichedPriceRow } from "@/lib/priceHelpers";

interface PriceCommodityCardProps {
  item: EnrichedPriceRow;
  loadingTrends: boolean;
  onOpenDetail: (item: EnrichedPriceRow) => void;
}

export function PriceCommodityCard({ item, loadingTrends, onOpenDetail }: PriceCommodityCardProps) {
  const catMeta = CATEGORY_MAP[item.category];
  const anomaly = anomalyBadgeInfo(item.anomalyStatus);
  const isUp = item.deltaPct >= 1;
  const isDown = item.deltaPct <= -1;
  const shopHref = item.firstStockId
    ? `/buyer?commodity=${encodeURIComponent(item.slug)}&view=detail&stockId=${encodeURIComponent(item.firstStockId)}`
    : `/buyer?commodity=${encodeURIComponent(item.slug)}&view=detail`;

  return (
    <article className="tonal-card !p-4 sm:!p-5 flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- local commodity thumbnails */}
          <img
            src={item.imageUrl}
            alt={item.displayName}
            loading="lazy"
            decoding="async"
            className="w-12 h-12 rounded-[15px] object-cover shrink-0 bg-[var(--md-sys-color-surface-container-highest)]"
          />
          <div className="min-w-0">
            <h3 className="font-display text-[15.5px] font-extrabold leading-snug m-0 truncate">
              {item.displayName}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <span className="px-2 py-0.5 rounded-full font-display text-[10.5px] font-bold bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)]">
                {catMeta.label}
              </span>
              {anomaly ? (
                <span className={`px-2 py-0.5 rounded-full font-display text-[10.5px] font-bold ${anomaly.className}`}>
                  {anomaly.label}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full font-display text-[11px] font-extrabold num shrink-0 ${
            isUp
              ? "m3-guard-yellow"
              : isDown
              ? "m3-guard-green"
              : "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]"
          }`}
          title="Perubahan harga petani dalam 7 hari terakhir"
        >
          {isUp ? (
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          ) : isDown ? (
            <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Minus className="w-3 h-3" aria-hidden="true" />
          )}
          <span>{isUp ? `+${item.deltaPct}%` : isDown ? `${item.deltaPct}%` : "Stabil"}</span>
        </span>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 num">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="font-display text-xl font-extrabold text-[var(--md-sys-color-primary)]">
            {formatRupiah(item.producerPrice)}
            <span className="text-xs font-medium ml-0.5 text-[var(--md-sys-color-on-surface-variant)]">/kg</span>
          </span>
          {item.consumerPrice > item.producerPrice ? (
            <span className="text-xs line-through text-[var(--md-sys-color-outline)]">
              Pasar {formatRupiah(item.consumerPrice)}/kg
            </span>
          ) : null}
        </div>
        {item.savePct > 0 ? <span className="pill-hemat">Hemat {item.savePct}%</span> : null}
      </div>

      <CommodityPriceChart points={item.points} loading={loadingTrends && !item.hasLiveTrend} />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <span className="text-xs num text-[var(--md-sys-color-on-surface-variant)]">
          {item.stockCount > 0
            ? `${item.stockCount} stok petani · ${item.totalStockKg.toLocaleString("id-ID")} kg`
            : `Sentra ${catMeta.sentra.split(",")[0]}`}
        </span>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => onOpenDetail(item)} className="m3-btn m3-btn-tonal m3-btn-sm">
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Rincian</span>
          </button>
          <Link href={shopHref} className="m3-btn m3-btn-primary-tonal m3-btn-sm">
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lihat Stok</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
