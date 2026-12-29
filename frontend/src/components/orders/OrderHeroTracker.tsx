"use client";

import React from "react";
import { AlertCircle, Check, Clock, Truck } from "lucide-react";
import { StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import type { BuyerOrderDetail } from "@/types/api";

const ORDER_STEPS = ["Pesanan Dibuat", "Konfirmasi Petani", "Siap Panen", "Nota Terbit"];

interface OrderHeroTrackerProps {
  order: BuyerOrderDetail;
  currentStep: number;
  liveTotalWeight: number;
  shippingCost: number;
  grandTotal: number;
  reviewed: boolean;
}

export function OrderHeroTracker({
  order,
  currentStep,
  liveTotalWeight,
  shippingCost,
  grandTotal,
  reviewed,
}: OrderHeroTrackerProps) {
  const statusNote =
    order.order_status === "CANCELLED"
      ? {
          Icon: AlertCircle,
          cls: "bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]",
          title: "Pesanan dibatalkan.",
          body: `${order.cancel_reason || "Dibatalkan sebelum konfirmasi panen"}. Dana pembayaran Anda dikembalikan penuh.`,
        }
      : order.order_status === "COMPLETED"
      ? {
          Icon: Check,
          cls: "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]",
          title: "Serah terima selesai.",
          body: "Dana telah diteruskan ke petani sesuai hasil timbangan aktual.",
        }
      : order.order_status === "CONFIRMED_FOR_HARVEST"
      ? {
          Icon: Truck,
          cls: "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]",
          title: "Petani siap panen & kirim.",
          body: "Masukkan berat aktual di bawah saat armada tiba untuk mengunci nota resmi.",
        }
      : {
          Icon: Clock,
          cls: "bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)]",
          title: "Menunggu konfirmasi petani.",
          body: "Input timbangan aktual otomatis aktif setelah petani menyetujui kuota panen.",
        };

  const StatusIcon = statusNote.Icon;

  return (
    <section className="tonal-card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={order.order_status} mode="hilir" />
          <span className="font-mono-code text-xs px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]">
            {order.invoice_number}
          </span>
          <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
            Kirim {formatDateIndo(order.delivery_date)}
          </span>
        </div>

        {order.order_status === "COMPLETED" && reviewed ? (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold m3-guard-green">
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ulasan Sudah Dikirim</span>
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold m-0 leading-tight tracking-tight">
            Nota Pesanan {order.commodity}
          </h1>
          <div className="text-sm num text-[var(--md-sys-color-on-surface-variant)]">
            {liveTotalWeight} kg dari {order.origin_area} ({formatRupiah(order.agreed_price_per_kg)}/kg)
          </div>
        </div>

        <div className="sm:text-right">
          <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            Total Tagihan {shippingCost > 0 ? "(termasuk ongkir)" : ""}
          </div>
          <div className="font-display num text-2xl sm:text-3xl font-extrabold leading-tight mt-0.5 text-[var(--md-sys-color-primary)]">
            {formatRupiah(grandTotal)}
          </div>
        </div>
      </div>

      {order.order_status !== "CANCELLED" ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {ORDER_STEPS.map((label, idx) => {
            const isCompletedOrder = order.order_status === "COMPLETED";
            const done = isCompletedOrder ? true : idx < currentStep;
            const active = !isCompletedOrder && idx === currentStep;
            return (
              <div key={label} className="space-y-2">
                <div
                  className={`h-2 rounded-full transition-colors ${
                    done
                      ? "bg-[var(--md-sys-color-primary)]"
                      : active
                      ? "border border-[var(--m3-warning-border)] bg-[var(--m3-warning-surface)]"
                      : "bg-[var(--md-sys-color-surface-container-highest)]"
                  }`}
                />
                <div
                  className={`font-display text-xs leading-tight inline-flex items-center gap-1 ${
                    active
                      ? "text-[var(--m3-warning-accent)] font-extrabold"
                      : done
                      ? "text-[var(--md-sys-color-on-surface)] font-bold"
                      : "text-[var(--md-sys-color-on-surface-variant)] font-medium"
                  }`}
                >
                  {done ? (
                    <Check className="w-3 h-3 shrink-0 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
                  ) : active ? (
                    <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : null}
                  <span>{label}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="rounded-2xl p-4 flex items-center gap-3 bg-[var(--md-sys-color-surface-container)]">
        <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${statusNote.cls}`}>
          <StatusIcon className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="text-sm">
          <strong className="font-display">{statusNote.title}</strong>{" "}
          <span className="text-[var(--md-sys-color-on-surface-variant)]">{statusNote.body}</span>
        </div>
      </div>
    </section>
  );
}
