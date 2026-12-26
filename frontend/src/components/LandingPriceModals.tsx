"use client";

import React from "react";
import { X } from "lucide-react";
import { formatRupiah } from "@/lib/api";
import type { MarketplaceProduct } from "@/lib/marketplace";

interface LandingTickerModalProps {
  activeTicker: MarketplaceProduct | null;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onViewStock: (p: MarketplaceProduct) => void;
}

export function LandingTickerModal({ activeTicker, dialogRef, onClose, onViewStock }: LandingTickerModalProps) {
  if (!activeTicker) return null;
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
        aria-label={`Acuan Harga ${activeTicker.short}`}
        className="m3-sheet-enter w-full max-w-[520px] rounded-t-[28px] lg:rounded-[28px] p-6 space-y-4 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] shadow-[var(--m3-elev-3)]"
      >
        <div className="w-8 h-1 rounded-full mx-auto opacity-55 lg:hidden bg-[var(--md-sys-color-outline)]" />
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-extrabold m-0">Acuan Harga: {activeTicker.short}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="android-icon-btn">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 num">
          <div className="rounded-[18px] p-3.5 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
            <div className="text-xs font-bold">Harga Petani Hari Ini</div>
            <div className="font-display text-xl sm:text-[22px] font-extrabold mt-0.5">{formatRupiah(activeTicker.price)}/kg</div>
          </div>
          <div className="rounded-[18px] p-3.5 bg-[var(--md-sys-color-surface-container-low)]">
            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Harga Pasar Konsumen</div>
            <div className="font-display text-xl sm:text-[22px] font-extrabold line-through opacity-70 mt-0.5">{formatRupiah(activeTicker.market)}/kg</div>
          </div>
        </div>

        <div className="rounded-[20px] p-3.5 space-y-2 bg-[var(--md-sys-color-surface-container-low)]">
          <div className="font-display text-xs font-bold">Grafik Mini 7 Hari (Bapanas &amp; SILINDA Jabar)</div>
          <div className="grid grid-cols-7 gap-1.5 items-end h-[72px]">
            {[88, 91, 90, 94, 96, 98, 100].map((h, i) => (
              <div
                key={i}
                className={`m3-bar-grow rounded-t-[8px] rounded-b-[4px] ${
                  i === 6 ? "bg-[var(--md-sys-color-primary)]" : "bg-[var(--md-sys-color-surface-container-highest)]"
                }`}
                style={{ height: `${h}%`, animationDelay: `${i * 55}ms` }}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onViewStock(activeTicker);
          }}
          className="m3-btn m3-btn-filled w-full"
        >
          Lihat Stok Tersedia
        </button>
      </div>
    </div>
  );
}

interface LandingPriceInfoModalProps {
  open: boolean;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

export function LandingPriceInfoModal({ open, dialogRef, onClose }: LandingPriceInfoModalProps) {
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
        className="m3-sheet-enter w-full max-w-[520px] rounded-t-[28px] lg:rounded-[28px] p-6 space-y-4 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] shadow-[var(--m3-elev-3)]"
      >
        <div className="w-8 h-1 rounded-full mx-auto opacity-55 lg:hidden bg-[var(--md-sys-color-outline)]" />
        <h2 className="font-display text-xl font-extrabold m-0">Sumber Acuan Harga Resmi</h2>
        <p className="text-sm leading-relaxed m-0 text-[var(--md-sys-color-on-surface-variant)]">
          Harga acuan harian AgriLink JABAR disinkronkan dari Open Data Jabar (Bapanas &amp; SILINDA) untuk menjaga transparansi antara petani Jawa Barat dan dapur usaha.
        </p>
        <button type="button" onClick={onClose} className="m3-btn m3-btn-filled w-full">
          Mengerti
        </button>
      </div>
    </div>
  );
}
