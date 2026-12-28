"use client";

import React from "react";
import Link from "next/link";
import { IS_DEMO_AUTH_ENABLED } from "@/lib/demoAuth";

interface ProfileGuestBannerProps {
  switchingRole: boolean;
  onSwitchDemo: (role: "FARMER" | "BUYER") => void;
}

export function ProfileGuestBanner({ switchingRole, onSwitchDemo }: ProfileGuestBannerProps) {
  return (
    <section className="space-y-4">
      <div className="p-5 sm:p-6 rounded-[24px] space-y-4 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
        <div className="space-y-1">
          <div className="font-display text-lg font-extrabold">Anda belum masuk akun</div>
          <div className="text-sm opacity-90">
            Masuk sebagai Pembeli (UMKM) untuk berbelanja dan melihat nota, atau masuk sebagai Petani untuk mengelola stok kebun.
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/login" className="m3-btn m3-btn-filled flex-1 sm:flex-none">
            Masuk Akun
          </Link>
          <Link href="/register" className="m3-btn m3-btn-outlined flex-1 sm:flex-none">
            Daftar Akun Baru
          </Link>
        </div>
      </div>

      {IS_DEMO_AUTH_ENABLED ? (
        <div className="tonal-card space-y-3">
          <div className="font-display text-base font-extrabold">Coba Cepat Akun Demo</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => onSwitchDemo("BUYER")}
              className="m3-btn m3-btn-primary-tonal w-full"
            >
              Masuk Pembeli (Sunda Rasa)
            </button>
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => onSwitchDemo("FARMER")}
              className="m3-btn m3-btn-tonal w-full"
            >
              Masuk Petani (Kang Asep)
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
