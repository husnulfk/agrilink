"use client";

import React, { useState } from "react";
import { Check, MapPin, Plus, QrCode, ShieldCheck } from "lucide-react";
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
  addressOptions,
  deliveryAddress,
  deliveryNote,
  dpPercent,
  onAddressChange,
  onNoteChange,
  onDpChange,
  onPaymentMethodChange,
}: CheckoutDeliveryPaymentProps) {
  const [noteOpen, setNoteOpen] = useState(
    Boolean(deliveryNote && !DELIVERY_NOTE_PRESETS.includes(deliveryNote))
  );

  return (
    <>
      <section className="tonal-card space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
            <MapPin className="w-4 h-4" aria-hidden="true" />
          </div>
          <h2 className="text-base font-extrabold m-0">
            Alamat &amp; Catatan Pengantaran
          </h2>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}Addr`}
            className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]"
          >
            Alamat Dapur Tujuan
          </label>
          <select
            id={`${idPrefix}Addr`}
            value={deliveryAddress}
            onChange={(e) => onAddressChange(e.target.value)}
            className="m3-input w-full"
          >
            {addressOptions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {DELIVERY_NOTE_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onNoteChange(deliveryNote === n ? "" : n)}
                className={`m3-chip ${deliveryNote === n ? "active" : ""}`}
              >
                {deliveryNote === n ? (
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : null}
                <span>{n}</span>
              </button>
            ))}

            {!noteOpen && !deliveryNote ? (
              <button
                type="button"
                onClick={() => setNoteOpen(true)}
                className="m3-btn m3-btn-text m3-btn-sm px-2"
                style={{ minHeight: 34, fontSize: 12 }}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah catatan</span>
              </button>
            ) : null}
          </div>

          {noteOpen || (deliveryNote && !DELIVERY_NOTE_PRESETS.includes(deliveryNote)) ? (
            <textarea
              id={`${idPrefix}Note`}
              rows={2}
              value={deliveryNote}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="Contoh: Masuk gerbang samping dapur"
              aria-label="Catatan untuk armada atau petani"
              className="m3-input w-full py-2 min-h-[60px]"
            />
          ) : null}
        </div>
      </section>

      <section className="tonal-card space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold m-0">
              Uang Muka &amp; Pembayaran
            </h2>
            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Dana aman di Escrow AgriLink sampai barang ditimbang
            </div>
          </div>
        </div>

        <div className="space-y-3">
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
                  {dpPercent === pct ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : null}
                  <span>{pct === 100 ? "Lunas 100%" : `DP ${pct}%`}</span>
                </button>
              ))}
            </div>
          </div>

          <div
            onClick={() => onPaymentMethodChange("QRIS")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onPaymentMethodChange("QRIS");
              }
            }}
            className="rounded-[18px] p-3.5 flex items-center justify-between gap-3 cursor-pointer"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container)",
              border:
                "1.5px solid color-mix(in srgb, var(--md-sys-color-primary) 55%, transparent)",
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: "var(--md-sys-color-primary-container)",
                  color: "var(--md-sys-color-on-primary-container)",
                }}
              >
                <QrCode className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="font-display text-sm font-extrabold">
                  QRIS Instan
                </div>
                <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                  Otomatis terverifikasi ke Escrow AgriLink
                </div>
              </div>
            </div>
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-display text-[11px] font-bold shrink-0"
              style={{
                backgroundColor: "var(--md-sys-color-primary)",
                color: "var(--md-sys-color-on-primary)",
              }}
            >
              <Check className="w-3 h-3" aria-hidden="true" />
              <span>Aktif</span>
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
