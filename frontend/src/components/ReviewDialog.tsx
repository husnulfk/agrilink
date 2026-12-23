"use client";

import React, { useEffect, useState } from "react";
import { Star } from "lucide-react";

const RATING_LABELS = [
  "",
  "Kurang Sesuai",
  "Perlu Perbaikan",
  "Cukup Baik",
  "Puas",
  "Sangat Puas",
];

const PRESET_CHIPS = [
  "Barang segar dan sesuai timbangan",
  "Pengiriman tepat waktu",
  "Kualitas rapi siap olah",
];

interface ReviewDialogProps {
  open: boolean;
  productName: string;
  farmerName: string;
  onSubmit: (rating: number, text: string) => void;
  onCancel: () => void;
}

export function ReviewDialog({
  open,
  productName,
  farmerName,
  onSubmit,
  onCancel,
}: ReviewDialogProps) {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const appendPreset = (chip: string) => {
    setText((prev) => (prev.trim() ? `${prev.trim()}. ${chip}` : chip));
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(rating, text);
          setRating(5);
          setText("");
        }}
        className="w-full max-w-[420px] p-6 rounded-[28px] space-y-4"
        style={{
          backgroundColor: "var(--m3-surface-low)",
          color: "var(--m3-ink)",
          boxShadow: "var(--m3-elev-3)",
        }}
      >
        <h2 id="review-dialog-title" className="text-xl font-medium m-0">
          Beri Ulasan Pembeli
        </h2>

        <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
          Ulasan untuk <strong>{productName}</strong> dari {farmerName}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-label={`Beri ${n} bintang`}
                className="w-12 h-12 rounded-full border-none cursor-pointer flex items-center justify-center bg-transparent"
                style={{
                  color: n <= rating ? "#E3A008" : "var(--m3-divider)",
                }}
              >
                <Star className="w-7 h-7 fill-current" aria-hidden="true" />
              </button>
            ))}
          </div>
          <div
            className="text-sm font-medium num"
            style={{ color: "var(--m3-primary)" }}
          >
            {rating} / 5 ({RATING_LABELS[rating]})
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESET_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => appendPreset(chip)}
              className="m3-chip"
              style={{ minHeight: 40, fontSize: 13 }}
            >
              + {chip}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ceritakan kualitas panen dan ketepatan pengiriman..."
          aria-label="Tulis ulasan pembeli"
          className="m3-input w-full py-2.5 [field-sizing:content]"
          style={{ minHeight: 88 }}
        />

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="m3-btn m3-btn-text"
          >
            Batal
          </button>
          <button type="submit" className="m3-btn m3-btn-filled">
            Kirim Ulasan
          </button>
        </div>
      </form>
    </div>
  );
}
