"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, X } from "lucide-react";
import { PriceBarChart } from "@/components/PriceBarChart";
import { formatDateIndo } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import { CATEGORY_MAP } from "@/lib/marketplace";
import type { EnrichedPriceRow } from "@/lib/priceHelpers";

interface PriceDetailModalProps {
  item: EnrichedPriceRow | null;
  regionLabel: string;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

export function PriceDetailModal({ item, regionLabel, dialogRef, onClose }: PriceDetailModalProps) {
  if (!item) return null;
  const shopHref = item.firstStockId
    ? `/buyer?commodity=${encodeURIComponent(item.slug)}&view=detail&stockId=${encodeURIComponent(item.firstStockId)}`
    : `/buyer?commodity=${encodeURIComponent(item.slug)}&view=detail`;

  return (
    <div
      className="m3-scrim-enter fixed inset-0 z-[60] flex items-end lg:items-center justify-center p-0 lg:p-4 bg-[var(--md-scrim)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Rincian Grafik Harga ${item.displayName}`}
        className="m3-sheet-enter w-full max-w-[560px] max-h-[88vh] overflow-y-auto rounded-t-[28px] lg:rounded-[28px] p-5 sm:p-6 space-y-4 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] shadow-[var(--m3-elev-3)]"
      >
        <div className="w-8 h-1 rounded-full mx-auto opacity-55 lg:hidden bg-[var(--md-sys-color-outline)]" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- commodity thumbnail */}
            <img src={item.imageUrl} alt={item.displayName} className="w-11 h-11 rounded-[14px] object-cover shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-extrabold m-0 truncate">{item.displayName}</h2>
              <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                {CATEGORY_MAP[item.category].label} · {regionLabel}
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup rincian" className="android-icon-btn shrink-0">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-[22px] p-4 bg-[var(--md-sys-color-surface-container-low)]">
          <PriceBarChart benchmark={item.benchmark} flat />
        </div>

        <div className="rounded-[20px] overflow-hidden bg-[var(--md-sys-color-surface-container-low)]">
          <div className="grid grid-cols-3 gap-2 px-4 py-2.5 text-[11px] font-display font-bold text-[var(--md-sys-color-on-surface-variant)] border-b border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_40%,transparent)]">
            <span>Tanggal</span>
            <span className="text-right">Harga Petani</span>
            <span className="text-right">Pasar Konsumen</span>
          </div>
          <div className="divide-y divide-white/5">
            {[...item.points].reverse().map((pt, idx) => (
              <div
                key={pt.date}
                className={`grid grid-cols-3 gap-2 px-4 py-2 text-xs num items-center ${
                  idx === 0 ? "bg-[color-mix(in_srgb,var(--md-sys-color-primary)_10%,transparent)]" : ""
                }`}
              >
                <span className="font-medium">{formatDateIndo(pt.date)}</span>
                <strong className="text-right font-display font-extrabold text-[var(--md-sys-color-primary)]">
                  {formatRupiah(pt.producer_price)}/kg
                </strong>
                <span className="text-right text-[var(--md-sys-color-on-surface-variant)]">
                  {formatRupiah(pt.consumer_price)}/kg
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button type="button" onClick={onClose} className="m3-btn m3-btn-tonal">
            Tutup
          </button>
          <Link href={shopHref} onClick={onClose} className="m3-btn m3-btn-filled">
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>Lihat Stok Tersedia</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

interface PriceInfoModalProps {
  open: boolean;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

export function PriceInfoModal({ open, dialogRef, onClose }: PriceInfoModalProps) {
  if (!open) return null;
  return (
    <div
      className="m3-scrim-enter fixed inset-0 z-[60] flex items-end lg:items-center justify-center p-0 lg:p-4 bg-[var(--md-scrim)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Sumber Acuan Harga Resmi"
        className="m3-sheet-enter w-full max-w-[500px] rounded-t-[28px] lg:rounded-[28px] p-6 space-y-4 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] shadow-[var(--m3-elev-3)]"
      >
        <div className="w-8 h-1 rounded-full mx-auto opacity-55 lg:hidden bg-[var(--md-sys-color-outline)]" />
        <h2 className="font-display text-xl font-extrabold m-0">Sumber Acuan Harga Resmi</h2>
        <p className="text-sm leading-relaxed m-0 text-[var(--md-sys-color-on-surface-variant)]">
          Seluruh grafik dan acuan harga harian di AgriLink Jabar disinkronkan dari Open Data Jabar (Badan Pangan Nasional / Bapanas &amp; SILINDA Jawa Barat). Grafik membandingkan harga tingkat produsen (petani) dengan harga pasar konsumen agar pembeli UMKM dan petani sama-sama mendapatkan harga adil.
        </p>
        <button type="button" onClick={onClose} className="m3-btn m3-btn-filled w-full">
          Mengerti
        </button>
      </div>
    </div>
  );
}
