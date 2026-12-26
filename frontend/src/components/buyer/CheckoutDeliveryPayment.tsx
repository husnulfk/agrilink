"use client";

import React from "react";
import { Check, MapPin, ShieldCheck } from "lucide-react";
import { DELIVERY_NOTE_PRESETS } from "@/lib/marketplace";

interface CheckoutDeliveryPaymentProps {
  idPrefix: string;
  userName?: string;
  addressOptions: string[];
  deliveryAddress: string;
  deliveryNote: string;
  dpPercent: 30 | 50 | 100;
  paymentMethod: "QRIS" | "VA_BRI" | "VA_BCA";
  onAddressChange: (addr: string) => void;
  onNoteChange: (note: string) => void;
  onDpChange: (pct: 30 | 50 | 100) => void;
  onPaymentMethodChange: (method: "QRIS" | "VA_BRI" | "VA_BCA") => void;
}

export function CheckoutDeliveryPayment({
  idPrefix,
  userName,
  addressOptions,
  deliveryAddress,
  deliveryNote,
  dpPercent,
  paymentMethod,
  onAddressChange,
  onNoteChange,
  onDpChange,
  onPaymentMethodChange,
}: CheckoutDeliveryPaymentProps) {
  return (
    <>
      <section className="tonal-card space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
            <MapPin className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold m-0">Alamat &amp; Catatan Pengantaran</h2>
            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Alamat pengiriman buat {userName || "dapur kamu"}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}Addr`} className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]">
            Alamat Dapur Tujuan
          </label>
          <select id={`${idPrefix}Addr`} value={deliveryAddress} onChange={(e) => onAddressChange(e.target.value)} className="m3-input w-full">
            {addressOptions.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2.5">
          <label htmlFor={`${idPrefix}Note`} className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]">
            Catatan untuk Armada atau Petani
          </label>
          <div className="flex flex-wrap gap-2">
            {DELIVERY_NOTE_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onNoteChange(n)}
                className={`m3-chip m3-chip-wrap ${deliveryNote === n ? "active" : ""}`}
              >
                {deliveryNote === n ? <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : null}
                <span>{n}</span>
              </button>
            ))}
          </div>
          <textarea
            id={`${idPrefix}Note`}
            rows={2}
            value={deliveryNote}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder="Contoh: Masuk gerbang samping dapur"
            className="m3-input w-full py-2.5 min-h-[72px] field-sizing-content"
          />
        </div>
      </section>

      <section className="tonal-card space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold m-0">Uang Muka &amp; Metode Pembayaran</h2>
            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Uangmu aman di Rekber sampai barang kita timbang bareng
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="font-display text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              Skema Uang Muka
            </div>
            <div className="flex flex-wrap gap-2">
              {([30, 50, 100] as const).map((pct) => (
                <button
                  key={pct}
                  type="button"
                  aria-pressed={dpPercent === pct}
                  onClick={() => onDpChange(pct)}
                  className={`m3-chip ${dpPercent === pct ? "active" : ""}`}
                >
                  {dpPercent === pct ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : null}
                  <span>{pct === 100 ? "Lunas 100%" : `DP ${pct}%`}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-display text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              Metode Pembayaran
            </div>
            <div className="flex flex-wrap gap-2">
              {(["QRIS", "VA_BRI", "VA_BCA"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={paymentMethod === m}
                  onClick={() => onPaymentMethodChange(m)}
                  className={`m3-chip ${paymentMethod === m ? "active" : ""}`}
                >
                  {paymentMethod === m ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : null}
                  <span>{m.replace("_", " ")}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
