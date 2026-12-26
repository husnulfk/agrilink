"use client";

import React from "react";
import { Check, Download, MessageCircle, Printer, ShieldCheck, Star } from "lucide-react";
import { StatusBadge, fleetLabel } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import type { BuyerOrderDetail } from "@/types/api";

interface OrderReceiptAsideProps {
  order: BuyerOrderDetail;
  weights: Record<string, number>;
  shippingCost: number;
  grandTotal: number;
  dpPercent: number;
  dpAmount: number;
  remainingBalance: number;
  paymentMethodLabel: string;
  canPayFullEscrow: boolean;
  payingEscrow: boolean;
  reviewed: boolean;
  canCancelOrder: boolean;
  onPayFullEscrow: () => void;
  onOpenReview: () => void;
  onPrintPDF: () => void;
  onDownloadCSV: () => void;
  onOpenChat: () => void;
  onOpenCancel: () => void;
}

export function OrderReceiptAside({
  order,
  weights,
  shippingCost,
  grandTotal,
  dpPercent,
  dpAmount,
  remainingBalance,
  paymentMethodLabel,
  canPayFullEscrow,
  payingEscrow,
  reviewed,
  canCancelOrder,
  onPayFullEscrow,
  onOpenReview,
  onPrintPDF,
  onDownloadCSV,
  onOpenChat,
  onOpenCancel,
}: OrderReceiptAsideProps) {
  return (
    <aside className="lg:col-span-5 lg:sticky lg:top-4 tonal-card space-y-5">
      <h2 className="text-[17px] font-extrabold m-0">Rincian Biaya Nota</h2>

      <div className="space-y-2.5 text-sm num">
        {order.allocations.map((al) => {
          const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
          return (
            <div key={al.allocation_id} className="flex justify-between gap-3">
              <span className="text-[var(--md-sys-color-on-surface-variant)]">
                {al.farmer_alias} ({w} kg)
              </span>
              <strong className="text-[var(--md-sys-color-on-surface)]">
                {formatRupiah(w * order.agreed_price_per_kg)}
              </strong>
            </div>
          );
        })}
        <div className="flex justify-between gap-3">
          <span className="text-[var(--md-sys-color-on-surface-variant)]">Ongkir ({fleetLabel(order.fleet_type)})</span>
          <strong className="text-[var(--md-sys-color-on-surface)]">
            {shippingCost ? formatRupiah(shippingCost) : "Rp0"}
          </strong>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-[var(--md-sys-color-on-surface-variant)]">Biaya Layanan</span>
          <strong className="text-[var(--md-sys-color-primary)]">Rp0</strong>
        </div>
      </div>

      <div className="pt-4 flex justify-between items-baseline gap-2 num border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_50%,transparent)]">
        <span className="font-display text-sm font-bold">Total Tagihan</span>
        <strong className="font-display text-[22px] font-extrabold text-[var(--md-sys-color-primary)]">
          {formatRupiah(grandTotal)}
        </strong>
      </div>

      <div className="rounded-[20px] p-4 space-y-2.5 text-sm num bg-[var(--md-sys-color-surface-container)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
            <span>Rekening Bersama</span>
          </span>
          <StatusBadge status={order.escrow_status || "ESCROW_LOCKED"} mode="hilir" />
        </div>

        <div className="flex justify-between gap-2">
          <span className="text-[var(--md-sys-color-on-surface-variant)]">
            {dpPercent === 100
              ? `Dibayar Lunas (${paymentMethodLabel})`
              : `Uang Muka (${dpPercent}% via ${paymentMethodLabel})`}
          </span>
          <strong className="text-[var(--md-sys-color-on-surface)]">{formatRupiah(dpAmount)}</strong>
        </div>

        {dpPercent < 100 && order.order_status !== "CANCELLED" ? (
          <div className="flex justify-between gap-2">
            <span className="text-[var(--md-sys-color-on-surface-variant)]">Sisa Pelunasan</span>
            <strong className="text-[var(--md-sys-color-on-surface)]">{formatRupiah(remainingBalance)}</strong>
          </div>
        ) : null}

        {order.escrow_ref_code ? (
          <div className="font-mono-code text-xs pt-1 text-[var(--md-sys-color-on-surface-variant)]">
            Kode Bayar: {order.escrow_ref_code}
          </div>
        ) : null}
      </div>

      <div className="space-y-3 pt-1">
        {canPayFullEscrow ? (
          <button type="button" disabled={payingEscrow} onClick={onPayFullEscrow} className="m3-btn m3-btn-filled m3-btn-lg w-full">
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>{payingEscrow ? "Memproses..." : "Lunasi Pembayaran (100%)"}</span>
          </button>
        ) : order.order_status === "COMPLETED" && !reviewed ? (
          <button type="button" onClick={onOpenReview} className="m3-btn m3-btn-filled m3-btn-lg w-full">
            <Star className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>Beri Ulasan Petani</span>
          </button>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onPrintPDF} className="m3-btn m3-btn-tonal m3-btn-sm">
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Cetak PDF</span>
          </button>
          <button type="button" onClick={onDownloadCSV} className="m3-btn m3-btn-tonal m3-btn-sm">
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Unduh CSV</span>
          </button>
        </div>

        <button type="button" onClick={onOpenChat} className="m3-btn m3-btn-outlined w-full">
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          <span>Chat Petani</span>
        </button>

        {canCancelOrder ? (
          <div className="pt-2 border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_40%,transparent)]">
            <button type="button" onClick={onOpenCancel} className="m3-btn m3-btn-danger-text m3-btn-sm w-full">
              Batalkan Pesanan
            </button>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
