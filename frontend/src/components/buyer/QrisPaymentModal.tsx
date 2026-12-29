"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Clock, Loader2, QrCode, ShieldCheck, X } from "lucide-react";
import { formatRupiah } from "@/lib/api";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";

interface QrisPaymentModalProps {
  open: boolean;
  amount: number;
  dpPercent: 30 | 50 | 100;
  itemSummary: string;
  onConfirmPayment: () => Promise<{ refCode: string; orderId?: string }>;
  onClose: () => void;
  onViewOrders: () => void;
}

const QR_SIZE = 21;

function isFinderCell(r: number, c: number): boolean | null {
  const check = (tr: number, tc: number): boolean | null => {
    const dr = r - tr;
    const dc = c - tc;
    if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return null;
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
    if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
    return false;
  };
  return (
    check(0, 0) ??
    check(0, QR_SIZE - 7) ??
    check(QR_SIZE - 7, 0)
  );
}

function DummyQrisSvg({ seedText }: { seedText: string }) {
  const cells = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const out: { r: number; c: number }[] = [];
    for (let r = 0; r < QR_SIZE; r++) {
      for (let c = 0; c < QR_SIZE; c++) {
        // Reserve clean quiet zone around the centered QRIS badge
        if (r >= 8 && r <= 12 && c >= 7 && c <= 13) continue;

        const finder = isFinderCell(r, c);
        if (finder !== null) {
          if (finder) out.push({ r, c });
          continue;
        }
        // Keep 1px separator around finder patterns
        if (
          (r === 7 && c <= 7) ||
          (c === 7 && r <= 7) ||
          (r === 7 && c >= QR_SIZE - 8) ||
          (c === QR_SIZE - 8 && r <= 7) ||
          (r === QR_SIZE - 8 && c <= 7) ||
          (c === 7 && r >= QR_SIZE - 8)
        ) {
          continue;
        }

        const n = Math.imul(hash ^ (r * 31 + c * 17), 2246822519) >>> 0;
        if ((n & 3) !== 0 && (n % 11 !== 0)) {
          out.push({ r, c });
        }
      }
    }
    return out;
  }, [seedText]);

  return (
    <div
      className="mx-auto w-fit rounded-[20px] p-4 shadow-sm"
      style={{
        backgroundColor: "#FFFFFF",
        border: "1px solid rgba(15, 23, 42, 0.12)",
      }}
    >
      <svg
        width="184"
        height="184"
        viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`}
        role="img"
        aria-label="Kode QRIS simulasi pembayaran Escrow AgriLink"
        className="block"
      >
        <rect x="0" y="0" width={QR_SIZE} height={QR_SIZE} fill="#FFFFFF" />
        {cells.map((cell) => (
          <rect
            key={`${cell.r}-${cell.c}`}
            x={cell.c}
            y={cell.r}
            width={0.92}
            height={0.92}
            rx={0.14}
            fill="#111827"
          />
        ))}
        <rect x="7.4" y="8.4" width="6.2" height="4.2" rx="0.8" fill="#FFFFFF" stroke="#16A34A" strokeWidth="0.28" />
        <text
          x="10.5"
          y="11.05"
          textAnchor="middle"
          fontSize="1.85"
          fontWeight="800"
          fill="#15803D"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          QRIS
        </text>
      </svg>
    </div>
  );
}

function formatTimer(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function QrisPaymentModal({
  open,
  amount,
  dpPercent,
  itemSummary,
  onConfirmPayment,
  onClose,
  onViewOrders,
}: QrisPaymentModalProps) {
  const [phase, setPhase] = useState<"qris" | "verifying" | "success">("qris");
  const [countdownSec, setCountdownSec] = useState(14 * 60 + 59);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paidRef, setPaidRef] = useState("");

  useEffect(() => {
    if (!open) return;
    Promise.resolve().then(() => {
      setPhase("qris");
      setCountdownSec(14 * 60 + 59);
      setErrorMsg(null);
      setPaidRef("");
    });
  }, [open]);

  useEffect(() => {
    if (!open || phase !== "qris") return;
    const id = window.setInterval(() => {
      setCountdownSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, phase]);

  const dialogRef = useDialogFocusTrap(open, () => {
    if (phase === "qris") onClose();
  });

  if (!open) return null;

  const handleSimulatePay = async () => {
    setPhase("verifying");
    setErrorMsg(null);
    try {
      const [res] = await Promise.all([
        onConfirmPayment(),
        new Promise((resolve) => window.setTimeout(resolve, 1250)),
      ]);
      setPaidRef(res.refCode);
      setPhase("success");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Pembayaran gagal diverifikasi. Silakan coba lagi."
      );
      setPhase("qris");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{
        backgroundColor: "rgba(0, 0, 0, 0.56)",
        backdropFilter: "blur(6px)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && phase === "qris") {
          onClose();
        }
      }}
    >
      <style>{`
        @keyframes qrisCircleIn {
          0% { transform: scale(0.7); opacity: 0; }
          65% { transform: scale(1.06); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes qrisCheckDraw {
          from { stroke-dashoffset: 34; }
          to { stroke-dashoffset: 0; }
        }
        .qris-success-circle {
          animation: qrisCircleIn 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .qris-success-check {
          stroke-dasharray: 34;
          stroke-dashoffset: 34;
          animation: qrisCheckDraw 420ms 180ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .qris-success-circle,
          .qris-success-check {
            animation: none !important;
            stroke-dashoffset: 0;
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Pembayaran QRIS Escrow AgriLink"
        className="m3-sheet-enter w-full max-w-[420px] max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6 space-y-5 shadow-2xl"
        style={{
          backgroundColor: "var(--md-sys-color-surface)",
          color: "var(--md-sys-color-on-surface)",
        }}
      >
        {phase === "qris" ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-display text-xs font-extrabold"
                  style={{
                    backgroundColor: "var(--md-sys-color-primary-container)",
                    color: "var(--md-sys-color-on-primary-container)",
                  }}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Escrow AgriLink</span>
                </span>
                <p
                  className="text-xs m-0"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Dana aman di Rekber sampai barang ditimbang
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup modal pembayaran"
                className="m3-icon-btn shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div
              className="rounded-2xl p-4 flex items-center justify-between gap-3"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container)",
              }}
            >
              <div>
                <div
                  className="text-xs font-semibold"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Tagihan Sekarang
                </div>
                <div
                  className="font-display text-2xl font-extrabold num leading-tight"
                  style={{ color: "var(--md-sys-color-primary)" }}
                >
                  {formatRupiah(amount)}
                </div>
              </div>
              <span
                className="font-display text-xs font-bold px-2.5 py-1 rounded-full shrink-0 num"
                style={{
                  backgroundColor: "var(--md-sys-color-secondary-container)",
                  color: "var(--md-sys-color-on-secondary-container)",
                }}
              >
                {dpPercent === 100 ? "Lunas 100%" : `DP ${dpPercent}%`}
              </span>
            </div>

            <div className="space-y-3 text-center">
              <DummyQrisSvg seedText={`${amount}-${dpPercent}-${itemSummary}`} />

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-display font-bold num bg-[var(--md-sys-color-surface-container-high)]">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Batas bayar {formatTimer(countdownSec)}</span>
              </div>

              <p
                className="text-xs m-0 leading-relaxed"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Scan QR di atas atau klik tombol di bawah untuk simulasi bayar
              </p>
            </div>

            {errorMsg ? (
              <div
                role="alert"
                className="p-3 rounded-2xl m3-guard-red text-xs font-medium leading-relaxed"
              >
                {errorMsg}
              </div>
            ) : null}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => void handleSimulatePay()}
                className="m3-btn m3-btn-filled m3-btn-lg w-full"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>Simulasi Bayar QRIS</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="m3-btn m3-btn-text w-full"
              >
                Batalkan
              </button>
            </div>
          </>
        ) : phase === "verifying" ? (
          <div className="py-10 flex flex-col items-center text-center space-y-4">
            <div
              className="w-16 h-16 rounded-full inline-flex items-center justify-center"
              style={{
                backgroundColor: "var(--md-sys-color-primary-container)",
                color: "var(--md-sys-color-on-primary-container)",
              }}
            >
              <Loader2 className="w-8 h-8 animate-spin" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-lg font-extrabold m-0">
                Memverifikasi pembayaran ke Escrow...
              </h3>
              <p
                className="text-xs m-0"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Mohon tunggu sebentar, jangan tutup halaman ini.
              </p>
            </div>
          </div>
        ) : (
          <div className="py-3 flex flex-col items-center text-center space-y-5">
            <div
              className="qris-success-circle w-20 h-20 rounded-full inline-flex items-center justify-center"
              style={{
                backgroundColor: "var(--md-sys-color-primary)",
                color: "var(--md-sys-color-on-primary)",
              }}
            >
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                <path
                  d="M11 21L17.2 27.2L29.5 14"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="qris-success-check"
                />
              </svg>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-display text-2xl font-extrabold m-0">
                Pembayaran Berhasil!
              </h3>
              <p
                className="text-xs sm:text-sm m-0 leading-relaxed max-w-[330px]"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                {dpPercent < 100
                  ? "Dana DP sudah diamankan di Escrow AgriLink. Petani segera menerima notifikasi pesanan."
                  : "Dana pesanan sudah diamankan di Escrow AgriLink. Petani segera menerima notifikasi pesanan."}
              </p>
            </div>

            <div
              className="w-full rounded-2xl p-4 space-y-3 text-sm num text-left"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                  Nomor Referensi
                </span>
                <strong className="font-mono text-xs sm:text-sm">
                  {paidRef}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                  Nominal Terbayar
                </span>
                <strong style={{ color: "var(--md-sys-color-primary)" }}>
                  {formatRupiah(amount)}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                  Metode
                </span>
                <strong className="inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" style={{ color: "var(--md-sys-color-primary)" }} aria-hidden="true" />
                  QRIS
                </strong>
              </div>
            </div>

            <button
              type="button"
              onClick={onViewOrders}
              className="m3-btn m3-btn-filled m3-btn-lg w-full"
            >
              Lihat Pesanan Saya
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
