"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, LocateFixed, Moon, Sun } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { RegionSelector } from "@/components/RegionSelector";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import {
  findDistrictCoords,
  findNearestJabarRegion,
} from "@/lib/regions";
import type { UserRole } from "@/types/api";

export default function RegisterPage() {
  const { register } = useAuth();
  const { dark, toggleDark, showSnack } = useTheme();
  const [role, setRole] = useState<UserRole>("FARMER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("0812");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [regency, setRegency] = useState("Kab. Bandung Barat");
  const [district, setDistrict] = useState("Lembang");
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(() =>
    findDistrictCoords("Kab. Bandung Barat", "Lembang")
  );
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
        const nearest = findNearestJabarRegion(lat, lng);
        setRegency(nearest.regency);
        setDistrict(nearest.district);
        setCoords({ lat, lng });
        setGpsStatus(`Lokasi ditemukan: ${nearest.regency}, Kec. ${nearest.district}`);
        setGpsLoading(false);
      },
      () => {
        setGpsStatus("Izin lokasi tidak aktif. Pilih kabupaten dan kecamatan secara manual.");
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
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
        district,
        regency,
        lat: coords.lat,
        lng: coords.lng,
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
      <header
        className="sticky top-0 z-30 px-4 sm:px-6 py-3"
        style={{
          backgroundColor: "var(--m3-surface-low)",
          borderBottom: "1px solid var(--m3-divider)",
        }}
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <Link href="/" className="inline-flex items-center no-underline shrink-0">
            <BrandLogo variant="full" sizeClass="w-8 h-8" />
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDark}
              aria-label={dark ? "Mode terang" : "Mode gelap"}
              className="w-11 h-11 rounded-full border-none cursor-pointer flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--m3-surface)",
                color: "var(--m3-ink)",
              }}
            >
              {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <Link
              href="/"
              className="hidden sm:inline-flex m3-btn m3-btn-outlined"
              style={{ padding: "0 16px" }}
            >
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
        className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10"
      >
        <div
          className="w-full max-w-lg p-5 sm:p-8 rounded-[28px] space-y-6"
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

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-pressed={role === "FARMER"}
              onClick={() => {
                setRole("FARMER");
                setRegency("Kab. Bandung Barat");
                setDistrict("Lembang");
                setCoords(findDistrictCoords("Kab. Bandung Barat", "Lembang"));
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
                setRegency("Kota Bandung");
                setDistrict("Coblong");
                setCoords(findDistrictCoords("Kota Bandung", "Coblong"));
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

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
                  {role === "FARMER" ? "Lokasi Kebun (A-Z)" : "Lokasi Pengiriman (A-Z)"}
                </span>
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
              <RegionSelector
                idPrefix="reg"
                regency={regency}
                district={district}
                onChange={(next) => {
                  setRegency(next.regency);
                  setDistrict(next.district);
                  setCoords({ lat: next.lat, lng: next.lng });
                }}
              />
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
