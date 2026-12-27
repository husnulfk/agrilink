"use client";

import React, { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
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
  const [search, setSearch] = useState("");

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return visibleCommodities;
    return commodities.filter((item) => {
      const cat = getCommodityCat(item);
      return `${item.display_name} ${item.short_name || ""} ${item.commodity_slug} ${categoryLabel(cat)}`
        .toLowerCase()
        .includes(q);
    });
  }, [search, visibleCommodities, commodities, getCommodityCat]);

  return (
    <div className="space-y-3.5">
      <div className="relative">
        <Search
          className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari komoditas... (misal daging, ikan nila, tahu, lengkuas, cabai)"
          aria-label="Cari komoditas panen"
          className="m3-input w-full pl-10 pr-9"
        />
        {search ? (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Hapus pencarian"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center bg-transparent border-none cursor-pointer"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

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
        {filteredList.length === 0 ? (
          <div className="p-6 text-center text-sm" style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
            Komoditas tidak ditemukan untuk &ldquo;{search}&rdquo;. Coba kata kunci lain ya.
          </div>
        ) : null}
        {filteredList.map((item) => {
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
