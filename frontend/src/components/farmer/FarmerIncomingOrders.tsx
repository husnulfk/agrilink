"use client";

import React from "react";
import { Check, MessageCircle } from "lucide-react";
import { PriceBadge, StatusBadge, commodityImage, formatDateIndo } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import type { FarmerAllocation } from "@/types/api";

interface FarmerIncomingCardProps {
  allocation: FarmerAllocation;
  busy: boolean;
  onAccept: (a: FarmerAllocation) => void;
  onShortfall: (a: FarmerAllocation) => void;
  onChat: (a: FarmerAllocation) => void;
}

export function FarmerIncomingCard({ allocation: a, busy, onAccept, onShortfall, onChat }: FarmerIncomingCardProps) {
  return (
    <section className="tonal-card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="photo-tile w-16 h-16 rounded-2xl shrink-0 bg-[var(--md-sys-color-surface-container)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- commodity thumbnail */}
            <img src={commodityImage(a.commodity)} alt={a.commodity} decoding="async" />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={a.allocation_status} mode="hulu" />
              <span className="font-display text-xs font-bold px-2.5 py-1 rounded-full leading-none bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]">
                Sisa waktu 18 jam
              </span>
              <PriceBadge status={a.price_status} />
            </div>
            <div className="font-display text-base font-extrabold">
              {a.my_quota_kg} kg {a.commodity}
            </div>
            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Pembeli {a.buyer_area}, panen {formatDateIndo(a.harvest_deadline)}
            </div>
          </div>
        </div>
        <div className="sm:text-right">
          <div className="font-display num text-xl font-extrabold text-[var(--md-sys-color-primary)]">
            {formatRupiah(a.estimated_gross_revenue)}
          </div>
          <div className="num text-xs text-[var(--md-sys-color-on-surface-variant)]">
            {formatRupiah(a.offered_price_per_kg)}/kg
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5">
        <button type="button" disabled={busy} onClick={() => onAccept(a)} className="m3-btn m3-btn-filled col-span-2 sm:col-span-1">
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>Terima Pesanan</span>
        </button>
        <button type="button" disabled={busy} onClick={() => onShortfall(a)} className="m3-btn m3-btn-outlined">
          Lapor Stok Turun
        </button>
        <button type="button" onClick={() => onChat(a)} className="m3-btn m3-btn-tonal">
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          <span>Chat Pembeli</span>
        </button>
      </div>
    </section>
  );
}

interface ShortfallModalProps {
  target: FarmerAllocation | null;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  busy: boolean;
  confirmedKg: number;
  reason: string;
  reasons: readonly string[];
  onConfirmedKgChange: (kg: number) => void;
  onReasonChange: (r: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function ShortfallModal({
  target,
  dialogRef,
  busy,
  confirmedKg,
  reason,
  reasons,
  onConfirmedKgChange,
  onReasonChange,
  onSubmit,
  onClose,
}: ShortfallModalProps) {
  if (!target) return null;
  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortfall-modal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <form
        onSubmit={onSubmit}
        className="w-full max-w-[420px] p-6 rounded-[28px] space-y-5 bg-[var(--m3-surface-low)] text-[var(--m3-ink)] shadow-[var(--m3-elev-3)]"
      >
        <div>
          <h3 id="shortfall-modal-title" className="text-xl font-medium m-0">Lapor Stok Turun?</h3>
          <p className="text-sm mt-1 m-0 text-[var(--m3-ink-sub)]">
            Kuota awal {target.my_quota_kg} kg. Sisa kuota dialihkan otomatis ke petani terdekat radius 30 km tanpa denda.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="shortfall-kg" className="block text-sm font-medium text-[var(--m3-ink-sub)]">
            Jumlah yang Sanggup Disetor (kg)
          </label>
          <input
            id="shortfall-kg"
            type="number"
            min={0}
            max={Math.max(0, target.my_quota_kg - 1)}
            required
            value={confirmedKg}
            onChange={(e) => onConfirmedKgChange(Number(e.target.value))}
            className="m3-input num w-full"
          />
        </div>

        <div className="space-y-2">
          <div className="text-sm font-medium text-[var(--m3-ink-sub)]">Alasan di Kebun</div>
          <div className="flex flex-wrap gap-2">
            {reasons.map((chip) => (
              <button
                key={chip}
                type="button"
                aria-pressed={reason === chip}
                onClick={() => onReasonChange(chip)}
                className={`m3-chip min-h-[42px] text-[14px] ${reason === chip ? "active" : ""}`}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="m3-btn m3-btn-text">Batal</button>
          <button type="submit" disabled={busy} className="m3-btn m3-btn-filled">
            {busy ? "Mengirim..." : "Kirim Laporan"}
          </button>
        </div>
      </form>
    </div>
  );
}
