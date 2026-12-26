"use client";

import React from "react";
import Link from "next/link";
import { CheckCheck } from "lucide-react";
import { formatDateIndo } from "@/components/StatusBadges";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import type { NotificationItem, User, UserRole } from "@/types/api";

interface NotificationSheetProps {
  open: boolean;
  user: User | null;
  notifs: NotificationItem[];
  unreadCount: number;
  effectiveRole: UserRole;
  resolveHref: (n: NotificationItem, role: UserRole) => string;
  onMarkAllRead: () => void;
  onClickNotif: (n: NotificationItem) => void;
  onClose: () => void;
}

export function NotificationSheet({
  open,
  user,
  notifs,
  unreadCount,
  effectiveRole,
  resolveHref,
  onMarkAllRead,
  onClickNotif,
  onClose,
}: NotificationSheetProps) {
  const dlgRef = useDialogFocusTrap(open, onClose);
  if (!open) return null;

  return (
    <div
      className="m3-scrim-enter fixed inset-0 z-[60] flex items-end lg:items-center justify-center p-0 lg:p-4 bg-[var(--md-scrim)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dlgRef}
        role="dialog"
        aria-modal="true"
        aria-label="Notifikasi"
        className="m3-sheet-enter w-full max-w-[520px] max-h-[84vh] overflow-y-auto rounded-t-[28px] lg:rounded-[28px] p-6 space-y-4 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] shadow-[var(--m3-elev-3)]"
      >
        <div className="w-8 h-1 rounded-full mx-auto opacity-55 lg:hidden bg-[var(--md-sys-color-outline)]" />
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold m-0">Notifikasi</h2>
            <div className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
              {!user
                ? "Masuk untuk melihat notifikasi akun"
                : unreadCount > 0
                ? `${unreadCount} belum dibaca`
                : "Semua sudah dibaca"}
            </div>
          </div>
          {user && unreadCount > 0 ? (
            <button type="button" onClick={onMarkAllRead} className="m3-btn m3-btn-text m3-btn-sm">
              <CheckCheck className="w-4 h-4" aria-hidden="true" />
              <span>Tandai dibaca</span>
            </button>
          ) : null}
        </div>

        {!user ? (
          <div className="py-6 text-center space-y-3">
            <div className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Masuk akun untuk memantau status pesanan, panen, dan pencairan dana.
            </div>
            <Link href="/login" onClick={onClose} className="m3-btn m3-btn-filled">
              Masuk Akun
            </Link>
          </div>
        ) : (
          <div className="m3-group">
            {notifs.length === 0 ? (
              <div className="m3-group-item py-8 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
                Belum ada notifikasi baru.
              </div>
            ) : (
              notifs.map((n) => (
                <Link
                  key={n.notification_id}
                  href={resolveHref(n, effectiveRole)}
                  onClick={() => onClickNotif(n)}
                  className={`m3-group-item block no-underline space-y-1 ${
                    !n.is_read
                      ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]"
                      : "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold">{n.title}</span>
                    <span className="text-xs opacity-75 shrink-0 num">{formatDateIndo(n.created_at)}</span>
                  </div>
                  <div className="text-sm opacity-90 leading-relaxed">{n.message}</div>
                </Link>
              ))
            )}
          </div>
        )}

        <button type="button" onClick={onClose} className="m3-btn m3-btn-filled w-full">
          Tutup
        </button>
      </div>
    </div>
  );
}
