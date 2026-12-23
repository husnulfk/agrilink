"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MessageCircle,
  Store,
  Tractor,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { buildAdminWhatsAppUrl } from "@/lib/api";
import { BrandLogo } from "@/components/BrandLogo";

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("asep@petani.agrilink.id");
  const [password, setPassword] = useState("password123");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);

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
      await login(email, password);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal masuk. Periksa email, kata sandi, atau koneksi internet Anda."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("password123");
    setError(null);
    setSubmitting(true);
    try {
      await login(demoEmail, "password123");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal masuk ke akun demo. Periksa koneksi internet Anda lalu coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setResetSent(true);
  };

  const waResetUrl = buildAdminWhatsAppUrl(
    `Halo Admin AgriLink Jabar, saya lupa kata sandi untuk akun email: ${resetEmail || email}. Mohon bantu reset kata sandi saya.`
  );

  return (
    <div className="min-h-screen bg-[#F3F5F1] text-[#112416]">
      <header className="sticky top-0 z-30 border-b border-[#D8E0D4] bg-white">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3 min-h-12 hover:opacity-90 transition">
            <BrandLogo variant="mark" sizeClass="h-10 w-10 shrink-0" />
            <div>
              <div className="text-lg font-extrabold tracking-tight text-[#112416] leading-tight">
                AgriLink Jabar
              </div>
              <div className="text-sm text-[#4F6153] hidden sm:block">
                Pasar Panen &amp; Pasokan Jawa Barat
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="min-h-12 inline-flex items-center gap-2 rounded-xl bg-white border border-[#C9D4C4] px-4 text-base font-bold text-[#112416] hover:bg-[#F7F9F5] transition"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
            <Link
              href="/register"
              className="min-h-12 inline-flex items-center gap-2 rounded-xl bg-[#0D2914] px-4 text-base font-bold text-white hover:bg-[#13351A] transition"
            >
              <span>Daftar Akun</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-[1280px] p-4 sm:p-6">
        <div className="agri-shell p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center max-w-md mx-auto w-full">
            <h1 className="text-3xl font-extrabold text-[#112416] tracking-tight">
              Masuk ke AgriLink Jabar
            </h1>
            <p className="text-base text-[#334738] mt-1.5">
              Akses akun Petani atau Buyer Bisnis Anda.
            </p>

            {error ? (
              <div
                role="alert"
                className="mt-5 rounded-2xl agri-guardrail-red px-4 py-3.5 text-base font-bold"
              >
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-base font-bold text-[#112416] mb-1.5"
                >
                  Email Terdaftar
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-medium text-[#112416] focus:border-[#0D2914]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-base font-bold text-[#112416]"
                  >
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setResetSent(false);
                      setForgotOpen(true);
                    }}
                    className="min-h-12 px-2 text-sm font-bold text-[#164E1C] underline cursor-pointer"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="agri-control w-full border-2 border-[#C9D4C4] bg-white pl-4 pr-14 text-[#112416] focus:border-[#0D2914]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-12 min-w-12 flex items-center justify-center rounded-xl text-[#334738] hover:bg-[#F7F9F5] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="agri-control w-full bg-[#0D2914] hover:bg-[#13351A] text-white text-base font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                <span>{submitting ? "Memverifikasi..." : "Masuk Sekarang"}</span>
                <ArrowRight className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#E6ECE3] space-y-3">
              <div className="text-sm font-bold text-[#4F6153]">
                Masuk Cepat Akun Uji Coba
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin("asep@petani.agrilink.id")}
                  className="agri-control agri-guardrail-green px-4 text-sm font-extrabold hover:opacity-90 transition cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Tractor className="w-5 h-5" aria-hidden="true" />
                  <span>Petani (Pak Asep)</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin("sundarasa@buyer.agrilink.id")}
                  className="agri-control bg-[#F7F9F5] border-2 border-[#C9D4C4] px-4 text-sm font-extrabold text-[#112416] hover:bg-[#EDF6E8] transition cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Store className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
                  <span>Buyer (Sunda Rasa)</span>
                </button>
              </div>
            </div>

            <p className="mt-6 text-center text-base text-[#334738]">
              Belum punya akun?{" "}
              <Link href="/register" className="font-extrabold text-[#164E1C] underline">
                Daftar Akun Baru
              </Link>
            </p>
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[540px] rounded-2xl overflow-hidden border border-[#D8E0D4]">
            <Image
              src="/images/hero-lembang.jpg"
              alt="Lahan pertanian hortikultura di Lembang Jawa Barat"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#08190C]/90 via-[#08190C]/25 to-transparent" />
            <div className="absolute bottom-5 inset-x-5 rounded-2xl bg-white p-5 text-[#112416] shadow-lg space-y-1">
              <div className="text-lg font-extrabold">
                Sentra Hortikultura Jawa Barat
              </div>
              <p className="text-sm text-[#334738] leading-relaxed">
                Menghubungkan petani langsung ke restoran dan katering dengan acuan harga Open Data Jabar.
              </p>
            </div>
          </div>
        </div>
      </main>

      {forgotOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-title"
          className="fixed inset-0 z-50 bg-[#08190C]/65 flex items-center justify-center p-4"
        >
          <div className="bg-white border-2 border-[#C9D4C4] rounded-[22px] w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#EDF6E8] text-[#164E1C] flex items-center justify-center shrink-0">
                  <KeyRound className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="forgot-title" className="text-lg font-extrabold text-[#112416]">
                    Bantuan Reset Kata Sandi
                  </h2>
                  <p className="text-sm text-[#4F6153]">
                    Hubungi Admin WhatsApp untuk pemulihan akses akun.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Tutup dialog"
                className="min-h-12 min-w-12 rounded-xl border border-[#D8E0D4] text-[#112416] hover:bg-[#F7F9F5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {resetSent ? (
              <div className="space-y-4">
                <div className="rounded-2xl agri-guardrail-green p-4 space-y-1.5 text-sm">
                  <div className="font-extrabold text-base flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span>Siap Diverifikasi Admin</span>
                  </div>
                  <p>
                    Lanjutkan pesan WhatsApp ke Admin AgriLink Jabar untuk verifikasi akun{" "}
                    <strong>{resetEmail}</strong>.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <a
                    href={waResetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="agri-control flex-1 bg-[#0D2914] hover:bg-[#13351A] text-white text-base font-extrabold inline-flex items-center justify-center gap-2 px-4"
                  >
                    <MessageCircle className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
                    <span>Hubungi WhatsApp Admin</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setForgotOpen(false)}
                    className="agri-control px-4 border-2 border-[#C9D4C4] text-base font-bold text-[#112416] cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRequestReset} className="space-y-4">
                <div>
                  <label
                    htmlFor="reset-email"
                    className="block text-base font-bold text-[#112416] mb-1.5"
                  >
                    Email Akun Terdaftar
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 text-base text-[#112416] focus:border-[#0D2914]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setForgotOpen(false)}
                    className="agri-control px-4 border-2 border-[#C9D4C4] text-base font-bold text-[#112416] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="agri-control px-5 bg-[#0D2914] hover:bg-[#13351A] text-white text-base font-extrabold cursor-pointer"
                  >
                    Lanjutkan
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
