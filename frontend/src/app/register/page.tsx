"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { BrandLogo } from "@/components/BrandLogo";
import type { UserRole } from "@/types/api";

const JABAR_LOCATIONS = [
  { label: "Lembang, Kab. Bandung Barat", district: "Lembang", regency: "Kab. Bandung Barat", lat: -6.8115, lng: 107.6175 },
  { label: "Parongpong, Kab. Bandung Barat", district: "Parongpong", regency: "Kab. Bandung Barat", lat: -6.8012, lng: 107.5754 },
  { label: "Kota Bandung (Buyer UMKM)", district: "Coblong", regency: "Kota Bandung", lat: -6.8915, lng: 107.6107 },
  { label: "Cianjur (Pacet)", district: "Pacet", regency: "Kab. Cianjur", lat: -6.7322, lng: 107.0419 },
  { label: "Garut (Cisurupan)", district: "Cisurupan", regency: "Kab. Garut", lat: -7.2742, lng: 107.7712 },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const [role, setRole] = useState<UserRole>("FARMER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("0812");
  const [password, setPassword] = useState("");
  const [locIdx, setLocIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const loc = JABAR_LOCATIONS[locIdx] || JABAR_LOCATIONS[0];
    try {
      await register({
        name,
        email,
        phone,
        password,
        role,
        district: loc.district,
        regency: loc.regency,
        lat: loc.lat,
        lng: loc.lng,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pendaftaran gagal.");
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
              href="/login"
              className="min-h-10 inline-flex items-center gap-1.5 rounded-full bg-[#62A441] px-4 text-xs font-semibold text-white hover:bg-[#569438] shadow-sm transition"
            >
              <span>Masuk Akun</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        <div className="bg-white rounded-[28px] border border-[#E5EAE1] shell-shadow p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center p-2 sm:p-7 max-w-md mx-auto w-full">
            <h1 className="text-2xl font-bold text-[#14281D] tracking-[-0.025em]">
              Daftar Akun AgriLink Jabar
            </h1>
            <p className="text-xs text-[#5C6E63] mt-1">
              Tampilan aplikasi otomatis menyesuaikan peran Anda.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRole("FARMER");
                  setLocIdx(0);
                }}
                className={`min-h-16 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  role === "FARMER"
                    ? "border-[#4A8A35] bg-[#EDF5E8]"
                    : "border-[#E6EBE2] bg-[#F8FAF6]"
                }`}
              >
                <div className="text-sm font-bold text-[#14281D]">
                  Petani / Poktan
                </div>
                <div className="text-[11px] text-[#5C6E63]">
                  Jual &amp; gabung pool panen
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRole("BUYER");
                  setLocIdx(2);
                }}
                className={`min-h-16 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  role === "BUYER"
                    ? "border-[#4A8A35] bg-[#EDF5E8]"
                    : "border-[#E6EBE2] bg-[#F8FAF6]"
                }`}
              >
                <div className="text-sm font-bold text-[#14281D]">
                  Buyer Bisnis
                </div>
                <div className="text-[11px] text-[#5C6E63]">
                  Katering, restoran, UMKM
                </div>
              </button>
            </div>

            {error ? (
              <div className="mt-3 rounded-2xl border border-[#F6CCCC] bg-[#FDEEEE] px-4 py-2.5 text-xs font-medium text-[#A92D26]">
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-4 space-y-2.5">
              <input
                type="text"
                required
                placeholder={
                  role === "FARMER" ? "Nama Petani / Poktan" : "Nama Usaha / Katering"
                }
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-[#F8FAF6] px-5 text-sm font-medium focus:border-[#62A441] focus:bg-white focus:outline-none"
              />
              <input
                type="email"
                required
                placeholder="Email aktif"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-[#F8FAF6] px-5 text-sm font-medium focus:border-[#62A441] focus:bg-white focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="tel"
                  required
                  placeholder="No. WhatsApp"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-[#F8FAF6] px-4 text-sm focus:border-[#62A441] focus:bg-white focus:outline-none"
                />
                <select
                  value={locIdx}
                  onChange={(e) => setLocIdx(Number(e.target.value))}
                  className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-[#F8FAF6] px-4 text-xs font-semibold text-[#192E22] focus:border-[#62A441] focus:bg-white focus:outline-none"
                >
                  {JABAR_LOCATIONS.map((loc, idx) => (
                    <option key={loc.label} value={idx}>
                      {loc.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Kata sandi (minimal 6 karakter)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-[#F8FAF6] px-5 text-sm focus:border-[#62A441] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="min-h-12 w-full rounded-full bg-[#122B1D] py-3 text-sm font-semibold text-white hover:bg-[#193A27] cursor-pointer shadow-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                <span>
                  {submitting ? "Mendaftarkan..." : "Daftar & Masuk Dashboard"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <p className="mt-4 text-center text-sm text-[#5C6E63]">
              Sudah punya akun?{" "}
              <Link
                href="/login"
                className="font-semibold text-[#225C30] underline"
              >
                Masuk
              </Link>
            </p>
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[620px] rounded-[22px] overflow-hidden">
            <img
              src="/images/hero-lembang.jpg"
              alt="Lahan Lembang"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#102619]/90 via-[#102619]/35 to-[#102619]/40" />
            <div className="absolute inset-0 flex items-center justify-center">
              <BrandLogo variant="mark-white" sizeClass="w-20 h-20 lg:w-24 lg:h-24" />
            </div>
            <div className="absolute bottom-4 inset-x-4 rounded-2xl glass-dark p-4 text-white space-y-1">
              <div className="text-sm font-bold">
                Ekosistem Rantai Pasok Hortikultura Jawa Barat
              </div>
              <div className="text-xs text-white/80">
                Terhubung langsung dengan acuan harga Open Data Jabar (Bapanas
                &amp; SILINDA).
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}