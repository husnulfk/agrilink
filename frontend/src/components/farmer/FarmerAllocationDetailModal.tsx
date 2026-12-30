"use client";

import React from "react";
import { AlertTriangle, Check, Clock, MapPin, MessageCircle, ShieldCheck, StickyNote, X } from "lucide-react";
import { StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import { formatWibDayPrefix, formatWibTime } from "@/lib/backwardSchedule";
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
        className="m3-sheet-enter w-full max-w-[600px] max-h-[88vh] overflow-y-auto p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6 space-y-5 rounded-t-3xl sm:rounded-3xl"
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
                <span className="font-mono-code text-xs num text-[var(--md-sys-color-on-surface-variant)]">
                  {allocation.invoice_number}
                </span>
              ) : null}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold m-0 num">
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {FARMER_STEPS.map((label, idx) => {
            const done = isCompleted ? true : idx < step;
            const active = !isCompleted && idx === step;
            return (
              <div key={label} className="space-y-2">
                <div
                  className={`h-2 rounded-full ${
                    done
                      ? "bg-[var(--md-sys-color-primary)]"
                      : active
                      ? "border border-[var(--m3-warning-border)] bg-[var(--m3-warning-surface)]"
                      : "bg-[var(--md-sys-color-surface-container-highest)]"
                  }`}
                />
                <div
                  className={`text-xs leading-tight font-display inline-flex items-center gap-1 ${
                    active
                      ? "text-[var(--m3-warning-accent)] font-extrabold"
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
        {allocation.backward_schedule ? (
          <div
            className="rounded-2xl p-4 space-y-2.5 text-xs sm:text-sm"
            style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-xs font-bold uppercase tracking-wide text-[var(--md-sys-color-on-surface-variant)] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hitung Mundur Jadwal (WIB)</span>
              </span>
              {allocation.backward_schedule.is_urgent && !isCompleted ? (
                <span
                  className="text-xs font-bold"
                  style={{ color: "var(--m3-warning-accent)" }}
                >
                  Segera mulai panen
                </span>
              ) : null}
            </div>
            <ol className="space-y-1.5 m-0 pl-4 list-decimal num text-xs">
              <li
                style={
                  allocation.backward_schedule.is_urgent && !isCompleted
                    ? { color: "var(--m3-warning-accent)", fontWeight: 700 }
                    : undefined
                }
              >
                <strong>Mulai Panen &amp; Packing</strong> (maks.{" "}
                {formatWibDayPrefix(allocation.backward_schedule.harvest_deadline_at)}
                {formatWibTime(allocation.backward_schedule.harvest_deadline_at)} WIB)
              </li>
              <li>
                <strong>Siap Angkut Armada</strong> (
                {formatWibDayPrefix(allocation.backward_schedule.pickup_ready_at)}
                {formatWibTime(allocation.backward_schedule.pickup_ready_at)} WIB)
              </li>
              <li className="text-[var(--md-sys-color-on-surface-variant)]">
                Estimasi Perjalanan (~{allocation.backward_schedule.transit_minutes} menit, jarak{" "}
                {allocation.backward_schedule.distance_km} km)
              </li>
              <li>
                <strong>Target Tiba di Pembeli</strong> (
                {allocation.delivery_slot ||
                  `${formatWibTime(allocation.backward_schedule.arrival_at)} WIB`}
                )
              </li>
            </ol>
          </div>
        ) : null}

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
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold leading-none m3-guard-green">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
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
