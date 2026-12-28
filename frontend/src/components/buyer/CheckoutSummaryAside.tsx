"use client";

import React from "react";
import { Check } from "lucide-react";
import { fleetLabel } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";

interface CheckoutSummaryAsideProps {
  subtitle: string;
  subtotalLabel: string;
  subtotalValue: number;
  estFleet: string;
  estShipping: number;
  hubLabel: string;
  estGrandTotal: number;
  dpPercent: 30 | 50 | 100;
  payLabel: string;
  estDpAmount: number;
  saving: number;
  serviceFee?: number;
  payDisabled: boolean;
  payText: string;
  onClickPay: () => void;
  secondaryAction: React.ReactNode;
}

export function CheckoutSummaryAside({
  subtitle,
  subtotalLabel,
  subtotalValue,
  estFleet,
  estShipping,
  hubLabel,
  estGrandTotal,
  dpPercent,
  payLabel,
  estDpAmount,
  saving,
  serviceFee = 0,
  payDisabled,
  payText,
  onClickPay,
  secondaryAction,
}: CheckoutSummaryAsideProps) {
  const estRemaining = Math.max(0, estGrandTotal - estDpAmount);

  return (
    <aside className="lg:col-span-5 lg:sticky lg:top-4 tonal-card space-y-5">
      <div>
        <h2 className="text-[17px] font-extrabold m-0">Ringkasan Pembayaran</h2>
        <div className="text-xs mt-0.5 truncate text-[var(--md-sys-color-on-surface-variant)]">{subtitle}</div>
      </div>

      <div className="space-y-3 text-sm num">
        <div className="flex justify-between gap-3">
          <span className="text-[var(--md-sys-color-on-surface-variant)]">{subtotalLabel}</span>
          <strong className="text-[var(--md-sys-color-on-surface)]">{formatRupiah(subtotalValue)}</strong>
        </div>

        <div className="space-y-0.5">
          <div className="flex justify-between gap-3">
            <span className="text-[var(--md-sys-color-on-surface-variant)]">Ongkir ({fleetLabel(estFleet)})</span>
            <strong className="text-[var(--md-sys-color-on-surface)]">{formatRupiah(estShipping)}</strong>
          </div>
          <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Titik Kumpul Poktan {hubLabel}</div>
        </div>

        {serviceFee > 0 ? (
          <div className="flex justify-between gap-3">
            <span className="text-[var(--md-sys-color-on-surface-variant)]">Biaya Layanan</span>
            <strong className="text-[var(--md-sys-color-on-surface)]">{formatRupiah(serviceFee)}</strong>
          </div>
        ) : null}
      </div>

      <div className="pt-4 flex justify-between items-baseline gap-2 num border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_50%,transparent)]">
        <span className="font-display text-sm font-bold text-[var(--md-sys-color-on-surface)]">Total + Ongkir</span>
        <strong className="font-display text-[22px] font-extrabold text-[var(--md-sys-color-on-surface)]">
          {formatRupiah(estGrandTotal)}
        </strong>
      </div>

      <div className="rounded-[20px] p-4 space-y-1.5 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-display text-xs font-bold opacity-90">Tagihan Sekarang</span>
          <span className="font-display text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--md-sys-color-on-primary-container)_14%,transparent)]">
            {dpPercent === 100 ? "Lunas 100%" : `DP ${dpPercent}%`} via {payLabel}
          </span>
        </div>
        <div className="font-display text-[26px] font-extrabold num leading-tight">{formatRupiah(estDpAmount)}</div>
        <div className="text-xs opacity-90">
          {dpPercent < 100
            ? `Sisa pelunasan ${formatRupiah(estRemaining)} sebelum atau saat serah terima`
            : "Pembayaran penuh diamankan di Rekening Bersama"}
        </div>
      </div>

      {saving > 0 ? (
        <div className="rounded-[14px] px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold num bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-primary)]">
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Hemat {formatRupiah(saving)} dibanding pasar konsumen</span>
        </div>
      ) : null}

      <div className="space-y-2.5 pt-1">
        <button type="button" disabled={payDisabled} onClick={onClickPay} className="m3-btn m3-btn-filled m3-btn-lg w-full">
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>{payText}</span>
        </button>
        {secondaryAction}
      </div>
    </aside>
  );
}
