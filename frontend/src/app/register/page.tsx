"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, LocateFixed, Moon, Sun } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import type { UserRole } from "@/types/api";

const JABAR_LOCATIONS = [
  { label: "Lembang, Kab. Bandung Barat", district: "Lembang", regency: "Kab. Bandung Barat", lat: -6.8115, lng: 107.6175 },
  { label: "Parongpong, Kab. Bandung Barat", district: "Parongpong", regency: "Kab. Bandung Barat", lat: -6.8012, lng: 107.5754 },
  { label: "Kota Bandung (Coblong)", district: "Coblong", regency: "Kota Bandung", lat: -6.8915, lng: 107.6107 },
  { label: "Pangalengan, Kab. Bandung", district: "Pangalengan", regency: "Kab. Bandung", lat: -7.1778, lng: 107.5681 },
  { label: "Cisurupan, Kab. Garut", district: "Cisurupan", regency: "Kab. Garut", lat: -7.2742, lng: 107.7712 },
  { label: "Pacet, Kab. Cianjur", district: "Pacet", regency: "Kab. Cianjur", lat: -6.7322, lng: 107.0419 },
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
  const { dark, toggleDark, showSnack } = useTheme();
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
      setGpsStatus("Perangkat belum mendukung GPS otomatis. Pilih lokasi dari daftar.");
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
    if (name.trim().length < 2) {
      setError("Nama minimal 2 karakter.");
      return;
    }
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
      showSnack(`Akun ${name.trim()} berhasil dibuat`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Pendaftaran gagal. Periksa isian Anda atau koneksi server."
      );
    } finally {
      setSubmitting(false);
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
            <Link href="/login" className="m3-btn m3-btn-primary-tonal">
              Masuk
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="flex-1 flex items-center justify-center px-4 py-8 sm:py-10"
      >
        <div
          className="w-full max-w-lg p-6 sm:p-8 rounded-[28px] space-y-6"
          style={{
            backgroundColor: "var(--m3-surface)",
            boxShadow: "var(--m3-elev-1)",
          }}
        >
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-medium m-0">
              Daftar Akun Baru
            </h1>
            <p className="text-base m-0" style={{ color: "var(--m3-ink-sub)" }}>
              Pilih peran Anda lalu lengkapi lokasi kebun atau dapur usaha.
            </p>
          </div>

          {/* Role Segmented Choice */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-pressed={role === "FARMER"}
              onClick={() => {
                setRole("FARMER");
                setLocIdx(0);
                setGpsCoords(null);
              }}
              className={`m3-chip ${role === "FARMER" ? "active" : ""}`}
              style={{ minHeight: 54 }}
            >
              {role === "FARMER" ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>Petani / Poktan</span>
            </button>
            <button
              type="button"
              aria-pressed={role === "BUYER"}
              onClick={() => {
                setRole("BUYER");
                setLocIdx(2);
                setGpsCoords(null);
              }}
              className={`m3-chip ${role === "BUYER" ? "active" : ""}`}
              style={{ minHeight: 54 }}
            >
              {role === "BUYER" ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>Buyer Bisnis</span>
            </button>
          </div>

          {error ? (
            <div role="alert" className="p-4 rounded-2xl m3-guard-red text-sm font-medium">
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="regName"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                {role === "FARMER"
                  ? "Nama Petani atau Kelompok Tani"
                  : "Nama Restoran atau UMKM"}
              </label>
              <input
                id="regName"
                type="text"
                required
                minLength={2}
                autoComplete="name"
                placeholder={
                  role === "FARMER"
                    ? "Contoh: Kang Asep Lembang"
                    : "Contoh: Katering Sunda Rasa"
                }
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="m3-input w-full"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="regEmail"
                  className="text-sm font-medium block"
                  style={{ color: "var(--m3-ink-sub)" }}
                >
                  Email Aktif
                </label>
                <input
                  id="regEmail"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="m3-input w-full"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="regWa"
                  className="text-sm font-medium block"
                  style={{ color: "var(--m3-ink-sub)" }}
                >
                  Nomor WhatsApp
                </label>
                <input
                  id="regWa"
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="0812xxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="m3-input num w-full"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="regLoc"
                  className="text-sm font-medium"
                  style={{ color: "var(--m3-ink-sub)" }}
                >
                  {role === "FARMER" ? "Lokasi Kebun" : "Lokasi Pengiriman"}
                </label>
                <button
                  type="button"
                  disabled={gpsLoading}
                  onClick={handleDetectGps}
                  className="m3-btn m3-btn-tonal"
                  style={{ minHeight: 40, padding: "0 14px", fontSize: 14 }}
                >
                  <LocateFixed className="w-4 h-4" aria-hidden="true" />
                  <span>{gpsLoading ? "Mendeteksi..." : "Deteksi GPS"}</span>
                </button>
              </div>
              <select
                id="regLoc"
                value={locIdx}
                onChange={(e) => {
                  setLocIdx(Number(e.target.value));
                  setGpsCoords(null);
                }}
                className="m3-input w-full"
              >
                {JABAR_LOCATIONS.map((loc, idx) => (
                  <option key={loc.label} value={idx}>
                    {loc.label}
                  </option>
                ))}
              </select>
              {gpsStatus ? (
                <div className="text-sm" style={{ color: "var(--m3-green-ink)" }}>
                  {gpsStatus}
                </div>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="regPw"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Kata Sandi (minimal 8 karakter)
              </label>
              <div className="flex gap-2">
                <input
                  id="regPw"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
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
              {submitting ? "Mendaftarkan..." : "Buat Akun Sekarang"}
            </button>
          </form>

          <div className="text-center text-base" style={{ color: "var(--m3-ink-sub)" }}>
            Sudah punya akun?{" "}
            <Link
              href="/login"
              className="font-medium underline"
              style={{ color: "var(--m3-primary)" }}
            >
              Masuk di sini
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
