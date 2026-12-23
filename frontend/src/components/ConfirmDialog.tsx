"use client";

import React, { useEffect } from "react";
import { AlertTriangle, Check, X } from "lucide-react";

export interface ConfirmSummaryItem {
  label: string;
  value: string;
  highlight?: boolean;
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  items?: ConfirmSummaryItem[];
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "warning";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  items = [],
  confirmLabel,
  cancelLabel = "Batal",
  tone = "primary",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#08190C]/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="bg-white border-2 border-[#C9D4C4] rounded-[22px] w-full max-w-md p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                tone === "warning"
                  ? "bg-[#FFF3C4] text-[#6E4B00]"
                  : "bg-[#E4F6E0] text-[#164E1C]"
              }`}
            >
              {tone === "warning" ? (
                <AlertTriangle className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Check className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="confirm-dialog-title"
                className="text-xl font-extrabold text-[#112416] leading-snug"
              >
                {title}
              </h2>
              <p className="text-base text-[#334738] mt-1 leading-relaxed">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Tutup dialog konfirmasi"
            className="min-h-12 min-w-12 rounded-xl border border-[#D8E0D4] bg-white text-[#112416] hover:bg-[#F7F9F5] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {items.length > 0 ? (
          <dl className="rounded-2xl bg-[#F7F9F5] border border-[#D8E0D4] p-4 space-y-2.5">
            {items.map((item) => (
              <div
                key={item.label}
                className="flex items-baseline justify-between gap-3 text-base"
              >
                <dt className="text-[#4F6153] font-medium">{item.label}</dt>
                <dd
                  className={`text-right font-bold tabular-nums ${
                    item.highlight
                      ? "text-lg font-extrabold text-[#164E1C]"
                      : "text-[#112416]"
                  }`}
                >
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="agri-control px-5 border-2 border-[#C9D4C4] bg-white text-[#112416] text-base font-bold hover:bg-[#F7F9F5] cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            aria-busy={busy}
            onClick={onConfirm}
            className={`agri-control px-5 text-base font-extrabold cursor-pointer disabled:opacity-60 ${
              tone === "warning"
                ? "bg-[#6E4B00] hover:bg-[#5A3D00] text-white"
                : "bg-[#0D2914] hover:bg-[#13351A] text-white"
            }`}
          >
            {busy ? "Memproses..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
