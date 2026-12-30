"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  PackageCheck,
  X,
} from "lucide-react";
import type { NotificationItem, User, UserRole } from "@/types/api";

interface NotificationSheetProps {
  open: boolean;
  user: User | null;
  notifs: NotificationItem[];
  unreadCount: number;
  effectiveRole: UserRole;
  anchorRef?: React.RefObject<HTMLElement | null>;
  resolveHref: (n: NotificationItem, role: UserRole) => string;
  onMarkAllRead: () => void;
  onClickNotif: (n: NotificationItem) => void;
  onClose: () => void;
}

const wibDateKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const wibShortDateFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
});

function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24 && wibDateKeyFmt.format(d) === wibDateKeyFmt.format(now)) {
    return `${diffHr} jam lalu`;
  }
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (wibDateKeyFmt.format(d) === wibDateKeyFmt.format(yesterday)) {
    return "Kemarin";
  }
  return wibShortDateFmt.format(d);
}

const INVOICE_RE = /INV\/AGR\/\d{8}\/[A-Z0-9]+/i;

function formatNotificationContent(raw: string): { text: string; invoice: string | null } {
  const invMatch = INVOICE_RE.exec(raw);
  const invoice = invMatch ? invMatch[0].toUpperCase() : null;

  let text = raw
    // Format Rp 432000 or Rp432000. -> Rp432.000
    .replace(/Rp\s?(\d{4,})(?:\.(\d+))?/g, (_, intPart: string) => {
      const formatted = Number(intPart).toLocaleString("id-ID");
      return `Rp${formatted}`;
    })
    // Clean trailing ".0" / ".00" on weights like "80.0 kg" -> "80 kg"
    .replace(/(\d+)\.0+\s*kg\b/gi, "$1 kg")
    // Avoid double spaces around invoice if stripped
    .replace(/\s{2,}/g, " ")
    .trim();

  if (invoice) {
    text = text.replace(new RegExp(`\\s*\\(?${invoice.replace(/\//g, "\\/")}\\)?\\s*`, "i"), " ").replace(/\s{2,}/g, " ").trim();
  }
  return { text, invoice };
}

function getNotifVisual(n: NotificationItem): {
  Icon: typeof Bell;
  bg: string;
  fg: string;
} {
  const key = `${n.type || ""} ${n.title || ""}`.toLowerCase();
  if (/(selesai|cair|released|completed|approved|disetujui)/.test(key)) {
    return {
      Icon: CheckCircle2,
      bg: "var(--md-sys-color-primary-container)",
      fg: "var(--md-sys-color-on-primary-container)",
    };
  }
  if (/(batal|cancel|tolak|reject|gagal|fail|expired|habis|kurang)/.test(key)) {
    return {
      Icon: AlertTriangle,
      bg: "var(--md-sys-color-error-container)",
      fg: "var(--md-sys-color-on-error-container)",
    };
  }
  if (/(siap panen|dikonfirmasi|confirmed|ready|terima)/.test(key)) {
    return {
      Icon: PackageCheck,
      bg: "var(--md-sys-color-primary-container)",
      fg: "var(--md-sys-color-on-primary-container)",
    };
  }
  return {
    Icon: Clock,
    bg: "var(--m3-warning-surface)",
    fg: "var(--m3-warning-accent)",
  };
}

export function NotificationSheet({
  open,
  user,
  notifs,
  unreadCount,
  effectiveRole,
  anchorRef,
  resolveHref,
  onMarkAllRead,
  onClickNotif,
  onClose,
}: NotificationSheetProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef?.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  const content = (
    <>
      <div className="w-8 h-1 rounded-full mx-auto opacity-55 md:hidden bg-[var(--md-sys-color-outline)] shrink-0" />

      <div className="flex items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-base md:text-lg font-extrabold m-0 leading-tight">
            Notifikasi
          </h2>
          <div className="text-xs num mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">
            {!user
              ? "Masuk untuk melihat notifikasi akun"
              : unreadCount > 0
              ? `${unreadCount} belum dibaca`
              : "Semua sudah dibaca"}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {user && unreadCount > 0 ? (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="m3-btn m3-btn-text m3-btn-sm px-2.5 text-xs"
            >
              <CheckCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tandai semua dibaca</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup notifikasi"
            className="m3-icon-btn shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {!user ? (
        <div className="py-8 text-center space-y-3">
          <div className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Masuk akun untuk memantau status pesanan, panen, dan pencairan dana.
          </div>
          <Link href="/login" onClick={onClose} className="m3-btn m3-btn-filled m3-btn-sm">
            Masuk Akun
          </Link>
        </div>
      ) : notifs.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <div
            className="w-10 h-10 rounded-full mx-auto inline-flex items-center justify-center"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container)",
              color: "var(--md-sys-color-on-surface-variant)",
            }}
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
            Belum ada notifikasi baru.
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 overflow-y-auto min-h-0 pr-0.5">
          {notifs.map((n) => {
            const { Icon, bg, fg } = getNotifVisual(n);
            const { text, invoice } = formatNotificationContent(n.message);
            const unread = !n.is_read;

            return (
              <Link
                key={n.notification_id}
                href={resolveHref(n, effectiveRole)}
                onClick={() => onClickNotif(n)}
                className="flex items-start gap-3 p-3 rounded-2xl no-underline transition-colors duration-150 hover:bg-[var(--md-sys-color-surface-container-highest)]"
                style={{
                  backgroundColor: unread
                    ? "color-mix(in srgb, var(--md-sys-color-primary-container) 28%, var(--md-sys-color-surface-container))"
                    : "var(--md-sys-color-surface-container-low)",
                  color: "var(--md-sys-color-on-surface)",
                }}
              >
                <span
                  className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: bg, color: fg }}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {unread ? (
                        <span
                          aria-label="Belum dibaca"
                          className="w-2 h-2 rounded-full shrink-0 bg-[var(--md-sys-color-primary)]"
                        />
                      ) : null}
                      <span className="font-display text-xs font-bold leading-snug truncate">
                        {n.title}
                      </span>
                    </div>
                    <span className="text-xs num shrink-0 text-[var(--md-sys-color-on-surface-variant)]">
                      {formatRelativeTime(n.created_at)}
                    </span>
                  </div>

                  <p className="text-xs num m-0 leading-relaxed line-clamp-2 text-[var(--md-sys-color-on-surface-variant)]">
                    {text}
                  </p>

                  {invoice ? (
                    <div className="font-mono-code text-xs num truncate text-[var(--md-sys-color-on-surface-variant)] opacity-85">
                      {invoice}
                    </div>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );

  return (
    <>
      {/* Mobile Bottom Sheet (< 768px) */}
      <div
        className="m3-scrim-enter fixed inset-0 z-[60] flex items-end justify-center md:hidden bg-[var(--md-scrim)]"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Notifikasi"
          className="m3-sheet-enter w-full max-h-[82dvh] flex flex-col gap-3 rounded-t-3xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] shadow-[var(--m3-elev-3)]"
        >
          {content}
        </div>
      </div>

      {/* Desktop Popover (>= 768px) */}
      <div
        ref={panelRef}
        role="dialog"
        aria-label="Notifikasi"
        className="hidden md:flex flex-col gap-3 absolute right-0 top-[calc(100%+8px)] w-[380px] max-w-[calc(100vw-24px)] max-h-[480px] rounded-2xl p-4 z-50 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] shadow-[var(--m3-elev-3)]"
        style={{
          border:
            "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 60%, transparent)",
        }}
      >
        {content}
      </div>
    </>
  );
}
