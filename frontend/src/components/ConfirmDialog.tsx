"use client";

import React, { useEffect } from "react";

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
  tone?: "primary" | "warning" | "danger";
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
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        className="w-full max-w-[400px] p-6 space-y-4 rounded-[28px]"
        style={{
          backgroundColor: "var(--m3-surface-low)",
          color: "var(--m3-ink)",
          boxShadow: "var(--m3-elev-3)",
        }}
      >
        <h2 id="confirm-dialog-title" className="text-xl font-medium m-0">
          {title}
        </h2>
        <p
          className="text-base leading-relaxed m-0"
          style={{ color: "var(--m3-ink-sub)" }}
        >
          {description}
        </p>

        {items.length > 0 ? (
          <dl className="m3-group pt-1">
            {items.map((item) => (
              <div
                key={item.label}
                className="m3-group-item flex items-baseline justify-between gap-3 text-sm"
              >
                <dt style={{ color: "var(--m3-ink-sub)" }}>{item.label}</dt>
                <dd
                  className={`text-right num ${
                    item.highlight ? "text-base font-semibold" : "font-medium"
                  }`}
                  style={{
                    color: item.highlight ? "var(--m3-primary)" : "var(--m3-ink)",
                  }}
                >
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="m3-btn m3-btn-text"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            aria-busy={busy}
            onClick={onConfirm}
            className="m3-btn m3-btn-filled"
            style={
              tone === "danger"
                ? {
                    backgroundColor: "var(--m3-red-ink)",
                    color: "#FFFFFF",
                  }
                : tone === "warning"
                ? {
                    backgroundColor: "var(--m3-yellow-ink)",
                    color: "#FFFFFF",
                  }
                : undefined
            }
          >
            {busy ? "Memproses..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
