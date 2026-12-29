"use client";

import React from "react";
import { AlertTriangle, Check, MapPin, MessageCircle, ShieldCheck, StickyNote, X } from "lucide-react";
import { StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import type { FarmerAllocation } from "@/types/api";

const FARMER_STEPS = [
  "Pesanan Masuk",
  "Dikonfirmasi Petani",
  "Siap Panen / Penjemputan",
  "Timbang Aktual & Dana Cair",
];

function getFarmerStep(status: string): number {
  if (status === "COMPLETED") return 4;
  if (
    status === "CONFIRMED" ||
    status === "CONFIRMED_FOR_HARVEST" ||
    status === "PARTIAL_CONFIRMED"
  ) {
    return 2;
  }
  return 1;
}

function formatGrade(raw?: string): string {
  if (raw === "GRADE_A") return "Grade A (Super)";
  if (raw === "GRADE_B") return "Grade B (Standar)";
  if (raw === "GRADE_CURAH") return "Curah";
  return raw || "Standar Kebun";
}

interface FarmerAllocationDetailModalProps {
  allocation: FarmerAllocation | null;
  onClose: () => void;
  onChat: (alloc: FarmerAllocation) => void;
  onReportShortfall: (alloc: FarmerAllocation) => void;
}

export function FarmerAllocationDetailModal({
  allocation,
  onClose,
  onChat,
  onReportShortfall,
}: FarmerAllocationDetailModalProps) {
  const dialogRef = useDialogFocusTrap(Boolean(allocation), onClose);

  if (!allocation) return null;

  const isCompleted = allocation.allocation_status === "COMPLETED";
  const isReady =
    allocation.allocation_status === "CONFIRMED" ||
    allocation.allocation_status === "CONFIRMED_FOR_HARVEST" ||
    allocation.allocation_status === "PARTIAL_CONFIRMED";
  const step = getFarmerStep(allocation.allocation_status);
  const escrowLocked =
    allocation.escrow_status === "ESCROW_LOCKED" || (!isCompleted && allocation.escrow_status !== "REFUNDED");

  return (
    <div
      ref={dialogRef}
      className="m3-scrim-enter fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: "var(--md-scrim)" }}
      role="dialog"
      aria-modal="true"
      aria-label="Rincian Pesanan Petani"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="m3-sheet-enter w-full max-w-[600px] max-h-[88vh] overflow-y-auto p-5 sm:p-6 space-y-5 rounded-t-[28px] sm:rounded-[28px]"
        style={{
          backgroundColor: "var(--md-sys-color-surface-container-high)",
          color: "var(--md-sys-color-on-surface)",
          boxShadow: "var(--m3-elev-3)",
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={allocation.allocation_status} mode="hulu" />
              {allocation.invoice_number ? (
                <span className="font-mono-code text-xs px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)]">
                  {allocation.invoice_number}
                </span>
              ) : null}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold m-0">
              {allocation.my_quota_kg} kg {allocation.commodity}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup rincian pesanan"
            onClick={onClose}
            className="m3-icon-btn shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* 1. 4-Step Progress Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {FARMER_STEPS.map((label, idx) => {
            const done = isCompleted ? true : idx < step;
            const active = !isCompleted && idx === step;
            return (
              <div key={label} className="space-y-1.5">
                <div
                  className={`h-2 rounded-full ${
                    done
                      ? "bg-[var(--md-sys-color-primary)]"
                      : active
                      ? "border border-[#D97706] bg-[color-mix(in_srgb,#F59E0B_24%,transparent)]"
                      : "bg-[var(--md-sys-color-surface-container-highest)]"
                  }`}
                />
                <div
                  className={`text-[11px] leading-tight font-display inline-flex items-center gap-1 ${
                    active
                      ? "text-[#B45309] dark:text-[#FBBF24] font-extrabold"
                      : done
                      ? "text-[var(--md-sys-color-on-surface)] font-bold"
                      : "text-[var(--md-sys-color-on-surface-variant)]"
                  }`}
                >
                  {done ? <Check className="w-3 h-3 shrink-0" aria-hidden="true" /> : null}
                  <span>{label}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* 2. Ringkasan Panen & Pengemasan */}
        <div
          className="rounded-2xl p-4 space-y-2.5 text-sm"
          style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
        >
          <div className="font-display text-xs font-bold uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">
            Ringkasan Panen &amp; Pengemasan
          </div>
          <dl className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs sm:text-sm m-0">
            <dt className="text-[var(--md-sys-color-on-surface-variant)]">Komoditas</dt>
            <dd className="text-right font-semibold">{allocation.commodity}</dd>
            <dt className="text-[var(--md-sys-color-on-surface-variant)]">Kelas Mutu</dt>
            <dd className="text-right font-semibold">{formatGrade(allocation.quality_grade)}</dd>
            <dt className="text-[var(--md-sys-color-on-surface-variant)]">Porsi Kuota Anda</dt>
            <dd className="text-right font-semibold num">
              {allocation.my_quota_kg} kg
              {allocation.total_pool_kg > allocation.my_quota_kg
                ? ` (pool ${allocation.total_pool_kg} kg)`
                : ""}
            </dd>
            <dt className="text-[var(--md-sys-color-on-surface-variant)]">Target Panen</dt>
            <dd className="text-right font-semibold">{formatDateIndo(allocation.harvest_deadline)}</dd>
            {allocation.delivery_slot ? (
              <>
                <dt className="text-[var(--md-sys-color-on-surface-variant)]">Jam Tiba Armada</dt>
                <dd className="text-right font-semibold num">{allocation.delivery_slot}</dd>
              </>
            ) : null}
          </dl>
          {allocation.delivery_note ? (
            <div
              className="flex items-start gap-2 rounded-xl p-2.5 text-xs mt-1"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container-high)",
                color: "var(--md-sys-color-on-surface-variant)",
              }}
            >
              <StickyNote className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-[var(--md-sys-color-on-surface)]">Catatan pembeli:</strong>{" "}
                {allocation.delivery_note}
              </span>
            </div>
          ) : null}
        </div>

        {/* 3. Info Pembeli & Tujuan */}
        <div
          className="rounded-2xl p-4 space-y-1.5 text-xs sm:text-sm"
          style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
        >
          <div className="font-display text-xs font-bold uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">
            Pembeli &amp; Tujuan Pengiriman
          </div>
          <div className="font-display font-extrabold text-sm">
            {allocation.buyer_name || `Pembeli ${allocation.buyer_area}`}
          </div>
          <div className="flex items-start gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">
            <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {allocation.delivery_address_text
                ? `${allocation.delivery_address_label ? `[${allocation.delivery_address_label}] ` : ""}${allocation.delivery_address_text}`
                : allocation.buyer_area}
            </span>
          </div>
        </div>

        {/* 4. Rincian Estimasi Dana */}
        <div
          className="rounded-2xl p-4 space-y-2.5"
          style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-display text-xs font-bold uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)]">
              Estimasi Dana Petani
            </span>
            {escrowLocked ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold m3-guard-green">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                <span>DP Escrow Terkunci</span>
              </span>
            ) : null}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] num">
              {allocation.my_quota_kg} kg × {formatRupiah(allocation.offered_price_per_kg)}/kg
            </span>
            <span
              className="font-display num text-xl font-extrabold"
              style={{ color: "var(--md-sys-color-primary)" }}
            >
              {formatRupiah(
                isCompleted && allocation.payout_amount
                  ? allocation.payout_amount
                  : allocation.estimated_gross_revenue
              )}
            </span>
          </div>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] m-0 leading-relaxed">
            Nominal akhir akan menyesuaikan berat timbangan aktual saat serah terima di lokasi pembeli.
          </p>
        </div>

        {/* 5. Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {isReady ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onReportShortfall(allocation);
              }}
              className="m3-btn m3-btn-outlined m3-btn-sm"
            >
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Laporkan Kendala Stok</span>
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => onChat(allocation)}
              className="m3-btn m3-btn-tonal m3-btn-sm"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>Chat Pembeli</span>
            </button>
            <button type="button" onClick={onClose} className="m3-btn m3-btn-text m3-btn-sm">
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
