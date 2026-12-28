"use client";

import React from "react";
import Link from "next/link";
import { IS_DEMO_AUTH_ENABLED } from "@/lib/demoAuth";
import type { User, UserRole } from "@/types/api";

interface AppShellRoleGateProps {
  requiredRole: UserRole | "ANY" | "BUYER_OR_PUBLIC" | "PUBLIC";
  user: User | null;
  switchingRole: boolean;
  switchError: string | null;
  onQuickSwitch: (role: UserRole) => void;
}

export function AppShellRoleGate({
  requiredRole,
  user,
  switchingRole,
  switchError,
  onQuickSwitch,
}: AppShellRoleGateProps) {
  const targetIsFarmer = requiredRole === "FARMER";
  const targetIsBuyer = requiredRole === "BUYER";
  const title = targetIsFarmer
    ? "Halaman Khusus Akun Petani"
    : targetIsBuyer
    ? "Halaman Khusus Akun Pembeli (UMKM)"
    : "Masuk untuk Melanjutkan";

  const desc = user
    ? `Saat ini Anda sedang masuk sebagai ${
        user.role === "FARMER" ? "Petani" : "Pembeli"
      } (${user.name}). Untuk membuka halaman ini, silakan beralih ke akun ${
        targetIsFarmer ? "Petani" : "Pembeli"
      }.`
    : IS_DEMO_AUTH_ENABLED
    ? "Masuk dengan akun Anda atau gunakan akun demo di bawah ini untuk langsung mencoba halaman ini."
    : "Silakan masuk dengan akun Anda untuk membuka halaman ini.";

  return (
    <section className="tonal-card max-w-lg mx-auto my-8 p-6 sm:p-8 space-y-5">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-extrabold m-0">{title}</h1>
        <p className="text-base m-0 text-[var(--m3-ink-sub)]">{desc}</p>
      </div>

      {switchError ? (
        <div role="alert" className="p-3.5 rounded-2xl m3-guard-red text-sm font-medium">
          {switchError}
        </div>
      ) : null}

      <div className="space-y-2.5">
        {IS_DEMO_AUTH_ENABLED && (targetIsFarmer || requiredRole === "ANY") ? (
          <button
            type="button"
            disabled={switchingRole}
            onClick={() => onQuickSwitch("FARMER")}
            className="m3-btn m3-btn-filled w-full"
          >
            {switchingRole ? "Memproses..." : "Masuk Cepat Petani (Kang Asep)"}
          </button>
        ) : null}

        {IS_DEMO_AUTH_ENABLED && (targetIsBuyer || requiredRole === "ANY") ? (
          <button
            type="button"
            disabled={switchingRole}
            onClick={() => onQuickSwitch("BUYER")}
            className={`m3-btn ${targetIsBuyer ? "m3-btn-filled" : "m3-btn-primary-tonal"} w-full`}
          >
            {switchingRole ? "Memproses..." : "Masuk Cepat Pembeli (Sunda Rasa)"}
          </button>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Link
            href="/login"
            className={`m3-btn ${IS_DEMO_AUTH_ENABLED ? "m3-btn-outlined" : "m3-btn-filled"} w-full`}
          >
            Halaman Masuk
          </Link>
          <Link href={user?.role === "FARMER" ? "/farmer" : "/"} className="m3-btn m3-btn-tonal w-full">
            {user?.role === "FARMER" ? "Ke Kebun Saya" : "Ke Beranda"}
          </Link>
        </div>
      </div>
    </section>
  );
}
