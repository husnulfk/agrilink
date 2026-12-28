"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Moon, Sun } from "lucide-react";
import { AuthBackgroundCarousel } from "@/components/AuthBackgroundCarousel";
import { BrandLogo } from "@/components/BrandLogo";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { authApi } from "@/lib/api";
import { getDemoAccount, IS_DEMO_AUTH_ENABLED } from "@/lib/demoAuth";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";

export default function LoginPage() {
  const { user, login, logout } = useAuth();
  const { dark, toggleDark, showSnack } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [resetErr, setResetErr] = useState<string | null>(null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const forgotDlgRef = useDialogFocusTrap(forgotOpen, () => {
    if (!resetBusy) setForgotOpen(false);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      showSnack("Berhasil masuk ke AgriLink");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal masuk. Periksa email, kata sandi, atau koneksi server."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (role: "FARMER" | "BUYER") => {
    const demo = getDemoAccount(role);
    if (!demo) return;
    setEmail(demo.email);
    setPassword(demo.password);
    setError(null);
    setSubmitting(true);
    try {
      await login(demo.email, demo.password);
      showSnack(`Berhasil masuk sebagai ${demo.label}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal masuk ke akun demo. Pastikan Backend berjalan di port 8080."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    setResetMsg(null);
    setResetErr(null);
    try {
      const res = await authApi.forgotPassword(resetEmail.trim());
      setResetMsg(
        res.data?.message ||
          "Permintaan pemulihan kata sandi tercatat. Cek email terdaftar Anda."
      );
      showSnack("Permintaan reset kata sandi berhasil dikirim");
    } catch (err) {
      setResetErr(
        err instanceof Error
          ? err.message
          : "Gagal mengirim permintaan reset kata sandi."
      );
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col">
      <AuthBackgroundCarousel />

      {/* Standalone Clean Auth Top Bar (Zero Buyer/Farmer nav mixing) */}
      <header
        className="m3-header-enter sticky top-0 z-30 px-4 sm:px-6 py-3"
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--md-sys-color-surface) 82%, transparent)",
          backdropFilter: "blur(14px)",
          borderBottom:
            "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
        }}
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center no-underline">
            <BrandLogo variant="full" sizeClass="w-8 h-8" />
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDark}
              aria-label={dark ? "Mode terang" : "Mode gelap"}
              className="android-icon-btn"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container-low)",
                color: "var(--md-sys-color-on-surface)",
              }}
            >
              {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <Link href="/" className="m3-btn m3-btn-tonal m3-btn-sm">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="relative z-10 flex-1 flex items-center justify-center px-4 pt-8 pb-16 sm:py-12"
      >
        <div
          className="m3-sheet-enter m3-stagger w-full max-w-md tonal-card p-6 sm:p-8 space-y-6"
          style={{
            backgroundColor:
              "color-mix(in srgb, var(--md-sys-color-surface-container-low) 92%, transparent)",
            backdropFilter: "blur(18px)",
            boxShadow: "0 20px 50px rgba(0, 0, 0, 0.42)",
          }}
        >
          <div>
            <h1 className="m3-page-title">Masuk ke AgriLink</h1>
            <p className="m3-page-subtitle">
              Masuk pakai akun Petani atau Pembeli kamu ya.
            </p>
          </div>

          {user ? (
            <div
              className="p-4 rounded-2xl flex flex-wrap items-center justify-between gap-2.5 text-sm"
              style={{
                backgroundColor: "var(--m3-primary-container)",
                color: "var(--m3-on-primary-container)",
              }}
            >
              <div>
                Aktif sebagai <strong>{user.name}</strong> (
                {user.role === "FARMER" ? "Petani" : "Pembeli"})
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={user.role === "FARMER" ? "/farmer" : "/buyer"}
                  className="font-medium underline"
                  style={{ color: "inherit" }}
                >
                  Buka Ruang Kerja
                </Link>
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(true)}
                  className="bg-transparent border-none font-medium underline cursor-pointer p-0 text-sm"
                  style={{ color: "inherit" }}
                >
                  Keluar
                </button>
              </div>
            </div>
          ) : null}

          {error ? (
            <div role="alert" className="p-4 rounded-2xl m3-guard-red text-sm font-medium">
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="loginEmail" className="m3-label">
                Email Terdaftar
              </label>
              <input
                id="loginEmail"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="m3-input w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="loginPw" className="m3-label">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetMsg(null);
                    setResetErr(null);
                    setForgotOpen(true);
                  }}
                  className="bg-transparent border-none font-display text-xs font-bold cursor-pointer p-0"
                  style={{ color: "var(--md-sys-color-primary)" }}
                >
                  Lupa kata sandi?
                </button>
              </div>
              <div className="relative">
                <input
                  id="loginPw"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="m3-input w-full pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                  aria-pressed={showPassword}
                  title={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                  className="android-icon-btn absolute right-1 top-1/2 -translate-y-1/2"
                  style={{ width: 40, height: 40, minWidth: 40 }}
                >
                  {showPassword ? (
                    <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                  ) : (
                    <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="m3-btn m3-btn-filled w-full"
            >
              {submitting ? "Memverifikasi..." : "Masuk Sekarang"}
            </button>
          </form>

          {/* Akun Uji Coba Cepat (hanya aktif jika NEXT_PUBLIC_ENABLE_DEMO_AUTH=true) */}
          {IS_DEMO_AUTH_ENABLED ? (
            <div className="m3-section-rule space-y-3">
              <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
                Masuk Cepat Akun Demo
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin("FARMER")}
                  className="m3-btn m3-btn-primary-tonal w-full"
                >
                  Petani (Kang Asep)
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin("BUYER")}
                  className="m3-btn m3-btn-tonal w-full"
                >
                  Pembeli (Sunda Rasa)
                </button>
              </div>
            </div>
          ) : null}

          <div className="text-center text-base" style={{ color: "var(--m3-ink-sub)" }}>
            Belum punya akun?{" "}
            <Link
              href="/register"
              className="font-medium underline"
              style={{ color: "var(--m3-primary)" }}
            >
              Daftar Akun Baru
            </Link>
          </div>
        </div>
      </main>

      {forgotOpen ? (
        <div
          ref={forgotDlgRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-title"
          className="m3-scrim-enter fixed inset-0 z-[60] flex items-center justify-center p-4"
          style={{ backgroundColor: "var(--md-scrim)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !resetBusy) setForgotOpen(false);
          }}
        >
          <form
            onSubmit={handleForgotSubmit}
            className="m3-sheet-enter w-full max-w-[400px] p-6 rounded-[28px] space-y-4"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <h2 id="forgot-title" className="text-xl font-medium m-0">
              Reset Kata Sandi
            </h2>
            <p
              className="text-base leading-relaxed m-0"
              style={{ color: "var(--m3-ink-sub)" }}
            >
              Masukkan email terdaftar Anda untuk mencatat permintaan pemulihan kata sandi.
            </p>
            <input
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="nama@email.com"
              aria-label="Email akun terdaftar"
              className="m3-input w-full"
            />
            {resetErr ? (
              <div role="alert" className="p-3 rounded-2xl m3-guard-red text-sm font-medium">
                {resetErr}
              </div>
            ) : null}
            {resetMsg ? (
              <div role="status" className="p-3 rounded-2xl m3-guard-green text-sm font-medium">
                {resetMsg}
              </div>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => setForgotOpen(false)}
                className="m3-btn m3-btn-text"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={resetBusy}
                className="m3-btn m3-btn-filled"
              >
                {resetBusy ? "Mengirim..." : "Kirim Permintaan"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmDialog
        open={logoutConfirmOpen}
        title="Keluar dari Akun?"
        description="Sesi Anda di perangkat ini akan berakhir. Anda perlu masuk kembali untuk mengakses pesanan dan stok."
        confirmLabel="Keluar"
        tone="danger"
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          logout();
        }}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </div>
  );
}
