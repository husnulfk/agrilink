"use client";

import React from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ReviewDialog } from "@/components/ReviewDialog";
import { formatRupiah } from "@/lib/api";
import type { BuyerOrderDetail } from "@/types/api";

interface OrderDialogsProps {
  order: BuyerOrderDetail | null;
  productName: string;
  farmerName: string;
  liveTotalWeight: number;
  liveTotalValue: number;
  cancelOpen: boolean;
  cancelReason: string;
  cancelling: boolean;
  onConfirmCancel: () => void;
  onCloseCancel: () => void;
  confirmHandoverOpen: boolean;
  submitting: boolean;
  onConfirmHandover: () => void;
  onCloseHandover: () => void;
  reviewOpen: boolean;
  onSubmitReview: (rating: number, text: string) => Promise<void>;
  onCloseReview: () => void;
}

export function OrderDialogs({
  order,
  productName,
  farmerName,
  liveTotalWeight,
  liveTotalValue,
  cancelOpen,
  cancelReason,
  cancelling,
  onConfirmCancel,
  onCloseCancel,
  confirmHandoverOpen,
  submitting,
  onConfirmHandover,
  onCloseHandover,
  reviewOpen,
  onSubmitReview,
  onCloseReview,
}: OrderDialogsProps) {
  return (
    <>
      <ConfirmDialog
        open={cancelOpen}
        title="Batalkan Pesanan?"
        description="Kuota stok kembali ke petani dan dana pembayaran Anda dikembalikan penuh."
        items={[
          { label: "Alasan", value: cancelReason || "-" },
          {
            label: "Dana Dikembalikan",
            value: formatRupiah(order?.escrow_locked_amount || order?.escrow_dp_amount || 0),
            highlight: true,
          },
        ]}
        confirmLabel="Ya, Batalkan"
        tone="danger"
        busy={cancelling}
        onConfirm={onConfirmCancel}
        onCancel={onCloseCancel}
      />

      <ConfirmDialog
        open={confirmHandoverOpen}
        title="Kunci Serah Terima?"
        description="Total berat aktual akan dipakai untuk menerbitkan nota resmi dan membagi dana ke tiap petani."
        items={
          order
            ? [
                { label: "No. Nota", value: order.invoice_number },
                { label: "Total Berat Aktual", value: `${liveTotalWeight} kg` },
                { label: "Total Pembayaran", value: formatRupiah(liveTotalValue), highlight: true },
              ]
            : []
        }
        confirmLabel="Kunci"
        busy={submitting}
        onConfirm={onConfirmHandover}
        onCancel={onCloseHandover}
      />

      <ReviewDialog
        open={Boolean(reviewOpen && order)}
        productName={productName}
        farmerName={farmerName}
        onSubmit={onSubmitReview}
        onCancel={onCloseReview}
      />
    </>
  );
}
