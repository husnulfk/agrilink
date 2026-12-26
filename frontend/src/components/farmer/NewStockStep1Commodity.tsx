"use client";

import React from "react";
import { Check } from "lucide-react";
import { categoryLabel, commodityImage } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import { JABAR_CATEGORIES } from "@/lib/marketplace";
import type { Commodity, CommodityCategory } from "@/types/api";

interface NewStockStep1CommodityProps {
  commodities: Commodity[];
  visibleCommodities: Commodity[];
  catFilter: "ALL" | CommodityCategory;
  selectedSlug: string;
  livePrices: Record<string, number>;
  refPrices: Record<string, number>;
  getCommodityCat: (c: Commodity) => CommodityCategory;
  onCatFilterChange: (cat: "ALL" | CommodityCategory) => void;
  onSelectSlug: (slug: string) => void;
}

export function NewStockStep1Commodity({
  commodities,
  visibleCommodities,
  catFilter,
  selectedSlug,
  livePrices,
  refPrices,
  getCommodityCat,
  onCatFilterChange,
  onSelectSlug,
}: NewStockStep1CommodityProps) {
  return (
    <div className="space-y-3.5">
      <div className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
        <button
          type="button"
          aria-pressed={catFilter === "ALL"}
          onClick={() => onCatFilterChange("ALL")}
          className={`m3-chip ${catFilter === "ALL" ? "active" : ""}`}
        >
          {catFilter === "ALL" ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
          <span>Semua ({commodities.length})</span>
        </button>
        {JABAR_CATEGORIES.map((cat) => {
          const count = commodities.filter((c) => getCommodityCat(c) === cat.code).length;
          if (count === 0) return null;
          const active = catFilter === cat.code;
          return (
            <button
              key={cat.code}
              type="button"
              aria-pressed={active}
              onClick={() => onCatFilterChange(cat.code)}
              className={`m3-chip ${active ? "active" : ""}`}
            >
              {active ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{cat.label} ({count})</span>
            </button>
          );
        })}
      </div>

      <div className="m3-group">
        {visibleCommodities.map((item) => {
          const active = item.commodity_slug === selectedSlug;
          const price = livePrices[item.commodity_slug] || refPrices[item.commodity_slug] || 20000;
          const itemCat = getCommodityCat(item);
          return (
            <button
              key={item.commodity_slug}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectSlug(item.commodity_slug)}
              className={`m3-group-item w-full text-left border-none cursor-pointer flex items-center gap-3.5 sm:gap-4 ${
                active ? "bg-[var(--m3-primary-container)] text-[var(--m3-on-primary-container)]" : "bg-[var(--m3-surface)] text-[var(--m3-ink)]"
              }`}
            >
              <div className="photo-tile w-14 h-14 rounded-2xl shrink-0 bg-[var(--m3-surface-low)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- commodity preview */}
                <img src={item.image_url || commodityImage(item.commodity_slug)} alt={item.display_name} loading="lazy" decoding="async" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-display text-sm font-bold truncate">{item.display_name}</span>
                  <span
                    className={`font-display text-[10.5px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      active
                        ? "bg-[color-mix(in_srgb,var(--m3-on-primary-container)_14%,transparent)] text-[var(--m3-on-primary-container)]"
                        : "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]"
                    }`}
                  >
                    {categoryLabel(itemCat)}
                  </span>
                </div>
                <div className="num text-xs opacity-85 mt-0.5">
                  Acuan {formatRupiah(price)}/kg · tahan {item.shelf_life_ventilated_shade_days} hari
                </div>
              </div>
              {active ? <Check className="w-5 h-5 shrink-0" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
