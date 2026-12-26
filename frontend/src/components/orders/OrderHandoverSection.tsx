"use client";

import React from "react";
import { Check, FileText, MapPin, Truck } from "lucide-react";
import { StatusBadge, fleetLabel, formatDateIndo } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import type { BuyerOrderDetail } from "@/types/api";

interface OrderHandoverSectionProps {
  order: BuyerOrderDetail;
  displayAddress: string;
  displayNote?: string;
  weights: Record<string, number>;
  liveTotalWeight: number;
  needsDualSignoff: boolean;
  shrinkagePct: number;
  handoverOtp: string;
  handoverPhoto: string | null;
  submitting: boolean;
  onWeightChange: (allocationId: string, weight: number) => void;
  onMatchAllQuota: () => void;
  onOtpChange: (otp: string) => void;
  onPhotoSelect: (file: File) => void;
  onSubmitHandover: () => void;
}

export function OrderHandoverSection({
  order,
  displayAddress,
  displayNote,
  weights,
  liveTotalWeight,
  needsDualSignoff,
  shrinkagePct,
  handoverOtp,
  handoverPhoto,
  submitting,
  onWeightChange,
  onMatchAllQuota,
  onOtpChange,
  onPhotoSelect,
  onSubmitHandover,
}: OrderHandoverSectionProps) {
  const canWeigh = order.order_status === "CONFIRMED_FOR_HARVEST";

  return (
    <>
      {order.repooling_history && order.repooling_history.length > 0 ? (
        <section className="tonal-card space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold m3-guard-yellow">
              Penyesuaian Otomatis
            </span>
            <h2 className="text-sm font-extrabold m-0">Catatan Penggantian Stok Petani</h2>
          </div>
          <div className="space-y-1.5">
            {order.repooling_history.map((h, i) => (
              <div key={i} className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
                <strong className="text-[var(--md-sys-color-on-surface)]">{formatDateIndo(h.timestamp)}:</strong>{" "}
                {h.note}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="tonal-card space-y-3.5">
        <h2 className="text-base font-extrabold m-0">Pengiriman &amp; Alamat Dapur</h2>
        <div className="rounded-[18px] p-4 space-y-3.5 bg-[var(--md-sys-color-surface-container)]">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)]">
              <MapPin className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">Alamat Tujuan</div>
              <div className="text-sm font-semibold mt-0.5">{displayAddress}</div>
            </div>
          </div>

          {order.collection_hub ? (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)]">
                <Truck className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">Armada &amp; Titik Kumpul</div>
                <div className="text-sm font-medium mt-0.5">
                  {fleetLabel(order.fleet_type)}, {order.collection_hub}
                </div>
              </div>
            </div>
          ) : null}

          {displayNote ? (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)]">
                <FileText className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">Catatan Pengantaran</div>
                <div className="text-sm mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">{displayNote}</div>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmitHandover();
        }}
        className="tonal-card space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold m-0">Timbang Aktual Barang Tiba</h2>
            <div className="text-xs mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">
              Tagihan akhir dihitung berdasarkan berat aktual saat diterima
            </div>
          </div>
          {canWeigh ? (
            <button type="button" onClick={onMatchAllQuota} className="m3-btn m3-btn-text m3-btn-sm">
              Sesuai Kuota
            </button>
          ) : null}
        </div>

        <div className="space-y-2.5">
          {order.allocations.map((al) => {
            const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
            const share = liveTotalWeight > 0 ? ((w / liveTotalWeight) * 100).toFixed(1) : "0";
            return (
              <div
                key={al.allocation_id}
                className="rounded-[18px] p-4 flex flex-wrap items-center justify-between gap-3 bg-[var(--md-sys-color-surface-container)]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold">{al.farmer_alias}</span>
                    <StatusBadge status={al.allocation_status} mode="hilir" />
                  </div>
                  <div className="text-xs num mt-1 text-[var(--md-sys-color-on-surface-variant)]">
                    Kuota {al.allocated_kg} kg ({share}%) senilai{" "}
                    <strong className="text-[var(--md-sys-color-on-surface)]">
                      {formatRupiah(w * order.agreed_price_per_kg)}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    disabled={!canWeigh}
                    value={w}
                    onChange={(e) => onWeightChange(al.allocation_id, Math.max(0, Number(e.target.value) || 0))}
                    aria-label={`Berat aktual ${al.farmer_alias}`}
                    className="m3-input num w-24 text-right disabled:opacity-65 min-h-[42px] py-1.5 px-3"
                  />
                  <span className="text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">kg</span>
                </div>
              </div>
            );
          })}
        </div>

        {canWeigh ? (
          <div className="space-y-3.5 pt-1">
            <div
              className={`p-4 rounded-[18px] space-y-3 ${
                needsDualSignoff
                  ? "bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)]"
                  : "bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-bold">Bukti Timbangan &amp; Kode Kurir</span>
                <span className="text-xs num font-semibold">
                  Selisih timbangan: {shrinkagePct.toFixed(1)}%
                  {needsDualSignoff ? " (Wajib foto & kode kurir)" : " (Batas normal ≤3%)"}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="otpIn" className="text-xs font-semibold block">
                    Kode Verifikasi Kurir (6 angka) {order.handover_otp ? `(Kode contoh: ${order.handover_otp})` : ""}
                  </label>
                  <input
                    id="otpIn"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Masukkan 6 angka"
                    value={handoverOtp}
                    onChange={(e) => onOtpChange(e.target.value)}
                    className="m3-input num w-full"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="scalePhoto" className="text-xs font-semibold block">
                    Foto Indikator Timbangan {needsDualSignoff ? "(Wajib)" : "(Opsional)"}
                  </label>
                  <input
                    id="scalePhoto"
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onPhotoSelect(f);
                    }}
                    className="block w-full text-xs pt-2"
                  />
                  {handoverPhoto ? (
                    <span className="text-xs font-semibold text-[var(--md-sys-color-primary)]">Foto bukti siap dikirim</span>
                  ) : null}
                </div>
              </div>
            </div>
            <button type="submit" disabled={submitting} className="m3-btn m3-btn-filled m3-btn-lg w-full">
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Selesaikan Pesanan &amp; Cairkan Dana Petani</span>
            </button>
          </div>
        ) : null}
      </form>
    </>
  );
}
