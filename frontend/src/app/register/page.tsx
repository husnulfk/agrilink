"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  LocateFixed,
  MapPin,
  Store,
  Tractor,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { BrandLogo } from "@/components/BrandLogo";
import type { UserRole } from "@/types/api";

const JABAR_LOCATIONS = [
  { label: "Lembang, Kab. Bandung Barat", district: "Lembang", regency: "Kab. Bandung Barat", lat: -6.8115, lng: 107.6175 },
  { label: "Parongpong, Kab. Bandung Barat", district: "Parongpong", regency: "Kab. Bandung Barat", lat: -6.8012, lng: 107.5754 },
  { label: "Cisarua, Kab. Bandung Barat", district: "Cisarua", regency: "Kab. Bandung Barat", lat: -6.7889, lng: 107.5472 },
  { label: "Kota Bandung (Coblong)", district: "Coblong", regency: "Kota Bandung", lat: -6.8915, lng: 107.6107 },
  { label: "Pacet, Kab. Cianjur", district: "Pacet", regency: "Kab. Cianjur", lat: -6.7322, lng: 107.0419 },
  { label: "Cisurupan, Kab. Garut", district: "Cisurupan", regency: "Kab. Garut", lat: -7.2742, lng: 107.7712 },
  { label: "Pangalengan, Kab. Bandung", district: "Pangalengan", regency: "Kab. Bandung", lat: -7.1778, lng: 107.5681 },
];

function findNearestLocationIndex(lat: number, lng: number): number {
  let bestIdx = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  JABAR_LOCATIONS.forEach((loc, idx) => {
    const dLat = loc.lat - lat;
    const dLng = loc.lng - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const [role, setRole] = useState<UserRole>("FARMER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("0812");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [locIdx, setLocIdx] = useState(0);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleDetectGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("Perangkat belum mendukung GPS otomatis. Pilih kecamatan dari daftar di bawah.");
      return;
    }
    setGpsLoading(true);
    setGpsStatus("Mendeteksi lokasi Anda...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        const nearestIdx = findNearestLocationIndex(lat, lng);
        setGpsCoords({ lat, lng });
        setLocIdx(nearestIdx);
        setGpsStatus(`Lokasi ditemukan: ${JABAR_LOCATIONS[nearestIdx].label}`);
        setGpsLoading(false);
      },
      () => {
        setGpsStatus("Izin lokasi tidak aktif. Pilih kecamatan dari daftar di bawah.");
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Kata sandi wajib minimal 8 karakter.");
      return;
    }
    setSubmitting(true);
    const loc = JABAR_LOCATIONS[locIdx] || JABAR_LOCATIONS[0];
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
        district: loc.district,
        regency: loc.regency,
        lat: gpsCoords ? gpsCoords.lat : loc.lat,
        lng: gpsCoords ? gpsCoords.lng : loc.lng,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Pendaftaran gagal. Periksa isian Anda atau koneksi internet."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F5F1] text-[#112416]">
      <header className="sticky top-0 z-30 border-b border-[#D8E0D4] bg-white">
        <div className="mx-auto max-w-[1060px] px-4 sm:px-6 py-3 lg:py-2.5 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3 min-h-12 lg:min-h-10 hover:opacity-90 transition">
            <BrandLogo variant="mark" sizeClass="h-10 w-10 lg:h-9 lg:w-9 shrink-0" />
            <div>
              <div className="text-lg lg:text-base font-extrabold tracking-tight text-[#112416] leading-tight">
                AgriLink Jabar
              </div>
              <div className="text-sm lg:text-xs text-[#4F6153] hidden sm:block">
                Pasar Panen &amp; Pasokan Jawa Barat
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="min-h-12 lg:min-h-10 inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#C9D4C4] px-4 lg:px-3.5 text-base lg:text-sm font-bold text-[#112416] hover:bg-[#F7F9F5] transition"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
            <Link
              href="/login"
              className="min-h-12 lg:min-h-10 inline-flex items-center gap-1.5 rounded-xl bg-[#0D2914] px-4 lg:px-3.5 text-base lg:text-sm font-bold text-white hover:bg-[#13351A] transition"
            >
              <span>Masuk</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-[1060px] p-4 sm:p-6">
        <div className="agri-shell p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center max-w-md mx-auto w-full py-1">
            <h1 className="text-3xl lg:text-2xl font-extrabold text-[#112416] tracking-tight">
              Daftar Akun Baru
            </h1>
            <p className="text-base lg:text-sm text-[#334738] mt-1">
              Pilih peran Anda sebagai Petani atau Buyer Bisnis.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={role === "FARMER"}
                onClick={() => {
                  setRole("FARMER");
                  setLocIdx(0);
                  setGpsCoords(null);
                }}
                className={`min-h-20 rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                  role === "FARMER"
                    ? "border-[#0D2914] bg-[#0D2914] text-white shadow-sm"
                    : "border-[#C9D4C4] bg-white text-[#112416] hover:border-[#164E1C]"
                }`}
              >
                <div className="text-base font-extrabold flex items-center gap-2">
                  <Tractor
                    className={`w-5 h-5 shrink-0 ${role === "FARMER" ? "text-[#86E076]" : "text-[#164E1C]"}`}
                    aria-hidden="true"
                  />
                  <span>Petani</span>
                </div>
                <div className={`text-sm mt-1 ${role === "FARMER" ? "text-[#C8F2C1]" : "text-[#4F6153]"}`}>
                  Jual hasil panen
                </div>
              </button>

              <button
                type="button"
                aria-pressed={role === "BUYER"}
                onClick={() => {
                  setRole("BUYER");
                  setLocIdx(3);
                  setGpsCoords(null);
                }}
                className={`min-h-20 rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                  role === "BUYER"
                    ? "border-[#0D2914] bg-[#0D2914] text-white shadow-sm"
                    : "border-[#C9D4C4] bg-white text-[#112416] hover:border-[#164E1C]"
                }`}
              >
                <div className="text-base font-extrabold flex items-center gap-2">
                  <Store
                    className={`w-5 h-5 shrink-0 ${role === "BUYER" ? "text-[#86E076]" : "text-[#164E1C]"}`}
                    aria-hidden="true"
                  />
                  <span>Buyer Bisnis</span>
                </div>
                <div className={`text-sm mt-1 ${role === "BUYER" ? "text-[#C8F2C1]" : "text-[#4F6153]"}`}>
                  Restoran &amp; UMKM
                </div>
              </button>
            </div>

            {error ? (
              <div
                role="alert"
                className="mt-4 rounded-2xl agri-guardrail-red px-4 py-3 text-base font-bold"
              >
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-base font-bold text-[#112416] mb-1.5"
                >
                  {role === "FARMER" ? "Nama Petani atau Kelompok Tani" : "Nama Usaha atau Restoran"}
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  placeholder={role === "FARMER" ? "Contoh: Pak Asep Lembang" : "Contoh: Katering Sunda Rasa"}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-medium text-[#112416] focus:border-[#0D2914]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-base font-bold text-[#112416] mb-1.5"
                >
                  Email Aktif
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-medium text-[#112416] focus:border-[#0D2914]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-phone"
                  className="block text-base font-bold text-[#112416] mb-1.5"
                >
                  Nomor WhatsApp Aktif
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="0812xxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-mono-code font-semibold text-[#112416] focus:border-[#0D2914]"
                />
              </div>

              <div className="rounded-2xl border-2 border-[#D8E0D4] bg-[#F7F9F5] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label
                    htmlFor="reg-location"
                    className="flex items-center gap-2 text-base font-bold text-[#112416]"
                  >
                    <MapPin className="w-5 h-5 text-[#164E1C] shrink-0" aria-hidden="true" />
                    <span>{role === "FARMER" ? "Lokasi Kebun" : "Lokasi Dapur Pengiriman"}</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleDetectGps}
                    disabled={gpsLoading}
                    className="min-h-12 px-4 rounded-xl bg-[#0D2914] hover:bg-[#13351A] text-[#86E076] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition disabled:opacity-60"
                  >
                    <LocateFixed className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{gpsLoading ? "Mendeteksi..." : "Deteksi GPS"}</span>
                  </button>
                </div>

                <select
                  id="reg-location"
                  value={locIdx}
                  onChange={(e) => {
                    setLocIdx(Number(e.target.value));
                    setGpsCoords(null);
                  }}
                  className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-bold text-[#112416] focus:border-[#0D2914]"
                >
                  {JABAR_LOCATIONS.map((loc, idx) => (
                    <option key={loc.label} value={idx}>
                      {loc.label}
                    </option>
                  ))}
                </select>

                {gpsStatus ? (
                  <p className="text-sm font-semibold text-[#164E1C]">{gpsStatus}</p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-base font-bold text-[#112416] mb-1.5"
                >
                  Kata Sandi (Minimal 8 Karakter)
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Minimal 8 huruf atau angka"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="agri-control w-full border-2 border-[#C9D4C4] bg-white pl-4 pr-14 font-medium text-[#112416] focus:border-[#0D2914]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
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
                <span>{submitting ? "Mendaftarkan..." : "Daftar & Masuk"}</span>
                <ArrowRight className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
              </button>
            </form>

            <p className="mt-5 text-center text-base text-[#334738]">
              Sudah punya akun?{" "}
              <Link href="/login" className="font-extrabold text-[#164E1C] underline">
                Masuk di sini
              </Link>
            </p>
          </div>

          <div className="hidden lg:block lg:col-span-6 relative lg:min-h-[540px] rounded-2xl overflow-hidden border border-[#D8E0D4]">
            <Image
              src="/images/hero-lembang.jpg"
              alt="Lahan sayuran Lembang Jawa Barat"
              fill
              priority
              sizes="50vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#08190C]/90 via-[#08190C]/25 to-transparent" />
            <div className="absolute bottom-5 inset-x-5 rounded-2xl bg-white p-4 text-[#112416] shadow-lg space-y-1">
              <div className="text-base font-extrabold">
                Jual Beli Panen Langsung Jawa Barat
              </div>
              <p className="text-sm text-[#334738] leading-relaxed">
                Radius pengiriman maksimal 30 km dengan acuan harga resmi Open Data Jabar.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
