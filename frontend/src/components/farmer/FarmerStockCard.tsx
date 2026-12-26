"use client";

import React from "react";
import { Calendar, Edit3, Trash2 } from "lucide-react";
import { StatusBadge, categoryLabel, formatDateIndo, storageLabel } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import type { CommodityCategory, FarmerStock } from "@/types/api";

interface FarmerStockCardProps {
  stock: FarmerStock;
  category: CommodityCategory;
  displayImg: string;
  displayPrice: number;
  onEdit: (s: FarmerStock) => void;
  onDelete: (s: FarmerStock) => void;
}

export function FarmerStockCard({ stock: s, category, displayImg, displayPrice, onEdit, onDelete }: FarmerStockCardProps) {
  const total = Math.max(1, s.estimated_volume_kg || s.available_volume_kg + s.allocated_volume_kg);
  const pct = Math.min(100, Math.round(((s.allocated_volume_kg || 0) / total) * 100));
  const isAvailable = s.available_volume_kg > 0;

  return (
    <article className="tonal-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-start gap-4 min-w-0 flex-1">
        <div className="photo-tile w-20 h-20 rounded-[18px] shrink-0 bg-[var(--md-sys-color-surface-container)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- product photo */}
          <img src={displayImg} alt={s.title || s.commodity} decoding="async" />
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-extrabold m-0 truncate">{s.title || s.commodity}</h2>
            <span className="font-display text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]">
              {categoryLabel(category)}
            </span>
            {isAvailable ? (
              <StatusBadge status="ACTIVE_IN_POOL" mode="hulu" />
            ) : (
              <span className="inline-flex items-center rounded-full px-3 py-0.5 font-display text-xs font-bold m3-guard-red">Habis</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Panen {formatDateIndo(s.harvest_date)}</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full font-medium bg-[var(--md-sys-color-surface-container-high)]">
              {storageLabel(s.storage_method, "hulu")}
            </span>
          </div>

          <div className="max-w-md space-y-1 pt-0.5">
            <div className="flex items-center justify-between gap-2 text-xs num">
              <span className="text-[var(--md-sys-color-on-surface)]">
                Tersedia <strong>{s.available_volume_kg} kg</strong>
              </span>
              <span className="text-[var(--md-sys-color-on-surface-variant)]">
                Terpesan {s.allocated_volume_kg} / {total} kg ({pct}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full overflow-hidden bg-[var(--md-sys-color-surface-container-highest)]">
              <div
                className={`h-full rounded-full transition-all ${isAvailable ? "bg-[var(--md-sys-color-primary)]" : "bg-[var(--md-sys-color-error)]"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-3 pt-3 md:pt-0 shrink-0 border-t md:border-t-0 border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_40%,transparent)]">
        {displayPrice > 0 ? (
          <div className="md:text-right num">
            <span className="font-display text-lg font-extrabold text-[var(--md-sys-color-primary)]">{formatRupiah(displayPrice)}</span>
            <span className="text-xs font-medium ml-0.5 text-[var(--md-sys-color-on-surface-variant)]">/kg</span>
          </div>
        ) : null}

        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => onEdit(s)} className="m3-btn m3-btn-tonal m3-btn-sm">
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Atur Produk</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(s)}
            aria-label={`Hapus ${s.title || s.commodity}`}
            className="m3-btn m3-btn-danger-text m3-btn-sm px-3"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Hapus</span>
          </button>
        </div>
      </div>
    </article>
  );
}
