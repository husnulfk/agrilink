"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { authApi } from "@/lib/api";

export default function LoginPage() {
  const { user, login, logout } = useAuth();
  const { dark, toggleDark, showSnack } = useTheme();
  const [email, setEmail] = useState("asep@petani.agrilink.id");
  const [password, setPassword] = useState("password123");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [resetErr, setResetErr] = useState<string | null>(null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    if (!forgotOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setForgotOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [forgotOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      showSnack("Berhasil masuk ke AgriLink Jabar");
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

  const quickLogin = async (demoEmail: string, label: string) => {
    setEmail(demoEmail);
    setPassword("password123");
    setError(null);
    setSubmitting(true);
    try {
      await login(demoEmail, "password123");
      showSnack(`Berhasil masuk sebagai ${label}`);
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
    <div className="min-h-screen flex flex-col">
      {/* Standalone Clean Auth Top Bar (Zero Buyer/Farmer nav mixing) */}
      <header
        className="sticky top-0 z-30 px-4 sm:px-6 py-3"
        style={{
          backgroundColor: "var(--m3-surface-low)",
          borderBottom: "1px solid var(--m3-divider)",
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
              className="w-11 h-11 rounded-full border-none cursor-pointer flex items-center justify-center"
              style={{
                backgroundColor: "var(--m3-surface)",
                color: "var(--m3-ink)",
              }}
            >
              {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <Link href="/" className="m3-btn m3-btn-outlined" style={{ padding: "0 16px" }}>
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
            <Link href="/register" className="m3-btn m3-btn-primary-tonal">
              Daftar
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12"
      >
        <div
          className="w-full max-w-md p-6 sm:p-8 rounded-[28px] space-y-6"
          style={{
            backgroundColor: "var(--m3-surface)",
            boxShadow: "var(--m3-elev-1)",
          }}
        >
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-medium m-0">
              Masuk ke AgriLink Jabar
            </h1>
            <p className="text-base m-0" style={{ color: "var(--m3-ink-sub)" }}>
              Gunakan akun Petani atau Buyer Bisnis Anda.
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
              <label
                htmlFor="loginEmail"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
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
                <label
                  htmlFor="loginPw"
                  className="text-sm font-medium"
                  style={{ color: "var(--m3-ink-sub)" }}
                >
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
                  className="bg-transparent border-none text-sm font-medium cursor-pointer p-0"
                  style={{ color: "var(--m3-primary)" }}
                >
                  Lupa kata sandi?
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  id="loginPw"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="m3-input flex-1 min-w-0"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="m3-btn m3-btn-outlined shrink-0"
                  style={{ padding: "0 16px" }}
                >
                  {showPassword ? "Sembunyi" : "Lihat"}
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

          {/* Akun Uji Coba Cepat */}
          <div className="m3-section-rule space-y-3">
            <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
              Masuk Cepat Akun Demo
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  quickLogin("asep@petani.agrilink.id", "Petani Kang Asep")
                }
                className="m3-btn m3-btn-primary-tonal w-full"
              >
                Petani (Kang Asep)
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  quickLogin("sundarasa@buyer.agrilink.id", "Pembeli Sunda Rasa")
                }
                className="m3-btn m3-btn-tonal w-full"
              >
                Buyer (Sunda Rasa)
              </button>
            </div>
          </div>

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
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-title"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !resetBusy) setForgotOpen(false);
          }}
        >
          <form
            onSubmit={handleForgotSubmit}
            className="w-full max-w-[400px] p-6 rounded-[28px] space-y-4"
            style={{
              backgroundColor: "var(--m3-surface-low)",
              color: "var(--m3-ink)",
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
