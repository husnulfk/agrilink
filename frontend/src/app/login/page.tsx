"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { BrandLogo } from "@/components/BrandLogo";

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("asep@petani.agrilink.id");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
          : "Login gagal. Pastikan backend Go berjalan di localhost:8080."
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
          : "Login gagal. Pastikan backend Docker sedang menyala."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F4EF] p-4 sm:p-5">
      <div className="mx-auto max-w-[1280px] space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="rounded-full bg-white/95 border border-[#E5EAE1] px-3.5 py-2 botanical-shadow"
          >
            <BrandLogo variant="full" sizeClass="h-7" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="min-h-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-[#E5EAE1] px-4 text-xs font-medium text-[#192E22] hover:bg-white botanical-shadow transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Beranda</span>
            </Link>
            <Link
              href="/register"
              className="min-h-10 inline-flex items-center gap-1.5 rounded-full bg-[#62A441] px-4 text-xs font-semibold text-white hover:bg-[#569438] shadow-sm transition"
            >
              <span>Daftar Akun</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        <div className="bg-white rounded-[28px] border border-[#E5EAE1] shell-shadow p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center p-2 sm:p-8 max-w-md mx-auto w-full">
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#3C7B30]">
              Masuk Akun Terverifikasi JWT
            </span>
            <h1 className="text-3xl font-bold text-[#14281D] mt-1 tracking-[-0.025em]">
              Selamat Datang Kembali
            </h1>
            <p className="text-sm text-[#5C6E63] mt-1">
              Akses Dashboard Petani atau Buyer Bisnis AgriLink Jabar Anda.
            </p>

            {error ? (
              <div className="mt-4 rounded-2xl border border-[#F6CCCC] bg-[#FDEEEE] px-4 py-3 text-xs font-medium text-[#A92D26]">
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#192E22] mb-1.5 ml-1">
                  Email Terdaftar
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-[#F8FAF6] px-5 text-sm font-medium focus:border-[#62A441] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#192E22] mb-1.5 ml-1">
                  Kata Sandi
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-[#F8FAF6] px-5 text-sm focus:border-[#62A441] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-12 w-full rounded-full bg-[#122B1D] py-3 text-sm font-semibold text-white hover:bg-[#193A27] cursor-pointer shadow-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                <span>{submitting ? "Memverifikasi..." : "Masuk Sekarang"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#EBEEE8] space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5C6E63]">
                Masuk Cepat Akun Seed Demo (password123)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin("asep@petani.agrilink.id")}
                  className="min-h-11 rounded-full bg-[#EDF5E8] border border-[#CDE6C2] px-4 py-2 text-xs font-semibold text-[#192E22] hover:bg-[#DFF0D6] transition cursor-pointer"
                >
                  Petani (Pak Asep)
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin("sundarasa@buyer.agrilink.id")}
                  className="min-h-11 rounded-full bg-[#F6F8F4] border border-[#DCE3D7] px-4 py-2 text-xs font-semibold text-[#192E22] hover:bg-[#E9EFE5] transition cursor-pointer"
                >
                  Buyer (Sunda Rasa)
                </button>
              </div>
            </div>

            <p className="mt-6 text-center text-sm text-[#5C6E63]">
              Belum punya akun?{" "}
              <Link
                href="/register"
                className="font-semibold text-[#225C30] underline"
              >
                Daftar Sekarang
              </Link>
            </p>
          </div>

          <div className="lg:col-span-6 relative min-h-[300px] lg:min-h-[620px] rounded-[22px] overflow-hidden">
            <img
              src="/images/hero-lembang.jpg"
              alt="Sentra Hortikultura Lembang"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#102619]/90 via-[#102619]/35 to-[#102619]/40" />
            <div className="absolute top-4 left-4 glass-dark rounded-full px-3.5 py-1.5 text-xs font-medium text-[#9CE07D]">
              Open Data Jabar • Smart Pooling
            </div>
            <div className="absolute inset-0 flex items-center justify-center">
              <BrandLogo variant="mark-white" sizeClass="w-20 h-20 lg:w-24 lg:h-24" />
            </div>
            <div className="absolute bottom-4 inset-x-4 rounded-2xl glass-dark p-4 text-white space-y-1">
              <div className="text-sm font-bold">
                Sentra Hortikultura Lembang, Jawa Barat
              </div>
              <div className="text-xs text-white/80 leading-relaxed">
                Menghubungkan petani kecil (&lt;150 kg) langsung ke UMKM kuliner
                &amp; katering dengan harga transparan.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}