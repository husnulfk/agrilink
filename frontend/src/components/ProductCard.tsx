"use client";

import React from "react";
import { Calendar, Check, MapPin } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { formatRupiah } from "@/lib/api";
import { calcSavePct, type MarketplaceProduct } from "@/lib/marketplace";
import { gradeLabel } from "@/components/StatusBadges";

interface ProductCardProps {
  product: MarketplaceProduct;
  selected?: boolean;
  onSelect: (product: MarketplaceProduct) => void;
}

export function ProductCard({
  product,
  selected = false,
  onSelect,
}: ProductCardProps) {
  const { dark } = useTheme();
  const save = calcSavePct(product);
  const harvestShort = product.harvestLabel.replace("Panen ", "");

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onSelect(product)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(product);
        }
      }}
      className={`m3-prod-card ${selected ? "selected" : ""} flex flex-col text-left`}
    >
      <div
        className="photo-tile h-36 sm:h-40 w-full"
        style={{ backgroundColor: dark ? product.bgDark : product.bg }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- supports local static images and farmer compressed data URLs */}
        <img src={product.img} alt={product.name} />
        <div
          className="absolute inset-0 z-[3]"
          style={{
            background:
              "linear-gradient(180deg, rgba(0,0,0,0) 50%, rgba(0,0,0,0.34) 100%)",
          }}
        />

        {save > 0 ? (
          <span
            className="absolute top-3 left-3 z-[4] px-2.5 py-1 rounded-full text-xs font-medium num"
            style={{
              backgroundColor: "var(--m3-surface)",
              color: "var(--m3-green-ink)",
            }}
          >
            Hemat {save}%
          </span>
        ) : null}

        {selected ? (
          <span
            className="absolute top-3 right-3 z-[4] w-8 h-8 rounded-full flex items-center justify-center"
            style={{
              backgroundColor: "var(--m3-primary)",
              color: "var(--m3-on-primary)",
            }}
          >
            <Check className="w-4 h-4" aria-hidden="true" />
          </span>
        ) : null}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="text-base font-medium leading-snug">{product.name}</div>
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0"
              style={{
                backgroundColor: "var(--m3-surface-low)",
                color: "var(--m3-ink-sub)",
              }}
            >
              {gradeLabel(product.qualityGrade)}
            </span>
          </div>
          <div className="text-xs font-medium truncate" style={{ color: "var(--m3-primary)" }}>
            {product.farmerName}
          </div>
          <div
            className="flex flex-wrap items-center justify-between gap-2 text-sm"
            style={{ color: "var(--m3-ink-sub)" }}
          >
            <span className="inline-flex items-center gap-1 min-w-0 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {product.origin} ({product.distKm} km)
              </span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{harvestShort}</span>
            </span>
          </div>
        </div>

        <div
          className="space-y-1 pt-2"
          style={{ borderTop: "1px solid var(--m3-divider)" }}
        >
          <div className="flex items-baseline gap-2">
            <span className="num text-xl font-semibold">
              {formatRupiah(product.price)}
            </span>
            <span className="text-sm" style={{ color: "var(--m3-ink-muted)" }}>
              per kg
            </span>
            {product.market > product.price ? (
              <span
                className="num text-sm line-through ml-auto"
                style={{ color: "var(--m3-ink-muted)" }}
              >
                {formatRupiah(product.market)}
              </span>
            ) : null}
          </div>
          <div
            className="flex items-center justify-between text-sm"
            style={{ color: "var(--m3-ink-sub)" }}
          >
            <span>Min. {product.minOrder} kg</span>
            <span className="num">Stok {product.stockKg} kg</span>
          </div>
        </div>
      </div>
    </article>
  );
}
