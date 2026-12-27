"use client";

import React from "react";
import { ArrowRight, Check } from "lucide-react";
import { formatRupiah } from "@/lib/api";

interface CartSummaryAsideProps {
  selectedCount: number;
  selKg: number;
  selVal: number;
  selSave: number;
  highlightPop?: boolean;
  onProceed: () => void;
}

export function CartSummaryAside({ selectedCount, selKg, selVal, selSave, highlightPop, onProceed }: CartSummaryAsideProps) {
  return (
    <aside className={`lg:col-span-5 lg:sticky lg:top-4 tonal-card space-y-5${highlightPop ? " ai-cart-summary-pop" : ""}`}>
      <div>
        <h2 className="m3-card-title">Ringkasan Keranjang</h2>
        <div className="text-xs mt-1 text-[var(--md-sys-color-on-surface-variant)]">
          Atur jadwal kirim, alamat, dan bayarnya di halaman checkout ya
        </div>
      </div>

      <div className="space-y-3 text-sm num">
        <div className="flex justify-between gap-3">
          <span className="text-[var(--md-sys-color-on-surface-variant)]">Item Terpilih</span>
          <strong className="text-[var(--md-sys-color-on-surface)]">{selectedCount} komoditas ({selKg} kg)</strong>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-[var(--md-sys-color-on-surface-variant)]">Subtotal Komoditas</span>
          <strong className="text-[var(--md-sys-color-on-surface)]">{formatRupiah(selVal)}</strong>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-[var(--md-sys-color-on-surface-variant)]">Biaya Layanan</span>
          <strong className="text-[var(--md-sys-color-primary)]">Rp0</strong>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-[var(--md-sys-color-on-surface-variant)]">Ongkos Kirim</span>
          <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">Dihitung di checkout</span>
        </div>
      </div>

      <div className="pt-4 flex justify-between items-baseline gap-2 num border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_50%,transparent)]">
        <span className="font-display text-sm font-bold">Estimasi Subtotal</span>
        <strong className="font-display text-[24px] font-extrabold text-[var(--md-sys-color-primary)]">
          {formatRupiah(selVal)}
        </strong>
      </div>

      {selSave > 0 ? (
        <div className="rounded-[14px] px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold num bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-primary)]">
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Hemat {formatRupiah(selSave)} dibanding pasar konsumen</span>
        </div>
      ) : null}

      <button type="button" disabled={selectedCount === 0} onClick={onProceed} className="m3-btn m3-btn-filled m3-btn-lg w-full">
        <span>Lanjut ke Checkout ({selectedCount})</span>
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </button>
    </aside>
  );
}
