"use client";

import React from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { formatRupiah } from "@/lib/api";
import { calcLocalBackwardSchedule, formatWibTime } from "@/lib/backwardSchedule";
import type { MarketplaceProduct } from "@/lib/marketplace";

interface SelectedCartLine {
  itemId?: string;
  stockId?: string;
  slug: string;
  kg: number;
  bid: number;
  prod: MarketplaceProduct;
}

interface CheckoutStep1ItemsProps {
  items: SelectedCartLine[];
  selKg: number;
  dark: boolean;
  datePreset: "TOMORROW" | "2DAYS";
  deliverySlot: string;
  slots: readonly string[];
  onDatePresetChange: (preset: "TOMORROW" | "2DAYS") => void;
  onSlotChange: (slot: string) => void;
}

export function CheckoutStep1Items({
  items,
  selKg,
  dark,
  datePreset,
  deliverySlot,
  slots,
  onDatePresetChange,
  onSlotChange,
}: CheckoutStep1ItemsProps) {
  return (
    <section className="tonal-card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold m-0">Komoditas &amp; Jadwal Kirim</h2>
          <div className="text-xs mt-1 num text-[var(--md-sys-color-on-surface-variant)]">
            Ada {items.length} komoditas pilihan kamu, total {selKg} kg
          </div>
        </div>
        <Link href="/buyer/cart" className="m3-btn m3-btn-text m3-btn-sm">
          Ubah di Keranjang
        </Link>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <div
            key={item.itemId || item.stockId || item.slug}
            className="rounded-2xl p-4 flex items-center gap-4 bg-[var(--md-sys-color-surface-container)]"
          >
            <div
              className="photo-tile w-14 h-14 rounded-xl shrink-0"
              style={{ backgroundColor: dark ? item.prod.bgDark : item.prod.bg }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- product thumbnail */}
              <img src={item.prod.img} alt={item.prod.name} decoding="async" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-extrabold truncate">{item.prod.name}</div>
              <div className="text-xs truncate mt-0.5 num text-[var(--md-sys-color-on-surface-variant)]">
                {item.prod.farmerName}, {item.prod.origin} ({item.prod.distKm} km)
              </div>
              <div className="text-xs num mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">
                {item.kg} kg × {formatRupiah(item.bid)}/kg
              </div>
            </div>
            <div className="font-display num text-sm font-extrabold shrink-0 text-right">
              {formatRupiah(item.kg * item.bid)}
            </div>
          </div>
        ))}
      </div>

      <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]">
        <div className="space-y-2">
          <div className="font-display text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
            Hari Pengiriman
          </div>
          <div className="flex flex-wrap gap-2">
            {([["TOMORROW", "Besok"], ["2DAYS", "2 Hari Lagi"]] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onDatePresetChange(key)}
                className={`m3-chip ${datePreset === key ? "active" : ""}`}
              >
                {datePreset === key ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : null}
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="font-display text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
            Jam Tiba Armada
          </div>
          <div className="grid grid-cols-2 gap-2">
            {slots.map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => onSlotChange(slot)}
                className={`m3-chip justify-center px-2.5 text-xs whitespace-nowrap ${deliverySlot === slot ? "active" : ""}`}
              >
                {deliverySlot === slot ? <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : null}
                <span>{slot}</span>
              </button>
            ))}
          </div>
          {(() => {
            const maxDist = items.reduce((m, it) => Math.max(m, it.prod.distKm || 0), 0);
            const sched = calcLocalBackwardSchedule(
              deliverySlot,
              maxDist,
              datePreset === "2DAYS" ? 2 : 1
            );
            return (
              <p className="text-xs num m-0 text-[var(--md-sys-color-on-surface-variant)]">
                Jadwal hulu: petani mulai panen maks. pukul{" "}
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  {formatWibTime(sched.harvestDeadlineAt)} WIB
                </strong>{" "}
                agar tiba segar.
              </p>
            );
          })()}
        </div>
      </div>
    </section>
  );
}
