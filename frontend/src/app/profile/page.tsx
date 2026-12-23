"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, MessageCircle, Moon, Sun } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { buildAdminWhatsAppUrl } from "@/lib/api";
import { getProfileOverride, saveProfileOverride } from "@/lib/activity";
import { AGRILINK_FAQS } from "@/lib/marketplace";

const JABAR_AREAS = [
  { district: "Coblong", regency: "Kota Bandung" },
  { district: "Lembang", regency: "Kab. Bandung Barat" },
  { district: "Pangalengan", regency: "Kab. Bandung" },
  { district: "Cisurupan", regency: "Kab. Garut" },
  { district: "Pacet", regency: "Kab. Cianjur" },
];

const RECEIVING_WINDOWS = [
  "05.00 - 07.00 WIB",
  "08.00 - 10.00 WIB",
  "14.00 - 16.00 WIB",
];

export default function ProfileSettingsPage() {
  const { user, login, logout } = useAuth();
  const { farmers, saveFarmProfileOverride } = useMarketplace();
  const { dark, toggleDark, showSnack } = useTheme();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("Lembang");
  const [regency, setRegency] = useState("Kab. Bandung Barat");
  const [receivingWindow, setReceivingWindow] = useState(RECEIVING_WINDOWS[0]);
  const [faqOpen, setFaqOpen] = useState<number>(0);
  const [switchingRole, setSwitchingRole] = useState(false);

  // Farmer Kebun & Poktan profile fields
  const myFarmerId =
    user?.user_id && farmers[user.user_id] ? user.user_id : "frm_kbb_014";
  const myFarm = farmers[myFarmerId] || farmers.frm_kbb_014;
  const [farmBio, setFarmBio] = useState("");
  const [farmWindow, setFarmWindow] = useState("");
  const [farmFacility, setFarmFacility] = useState("");

  useEffect(() => {
    if (!user) return;
    Promise.resolve().then(() => {
      const ov = getProfileOverride(user.user_id);
      setName(ov?.name || user.name || "");
      setPhone(ov?.phone || user.phone || "");
      setDistrict(ov?.district || user.district || "Lembang");
      setRegency(ov?.regency || user.regency || "Kab. Bandung Barat");
      setReceivingWindow(ov?.receivingWindow || RECEIVING_WINDOWS[0]);
      setFarmBio(myFarm.bio);
      setFarmWindow(myFarm.harvestWindow);
      setFarmFacility(myFarm.facility);
    });
  }, [user, myFarm]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    saveProfileOverride(user.user_id, {
      name: name.trim(),
      phone: phone.trim(),
      district,
      regency,
      receivingWindow,
    });
    showSnack("Perubahan profil berhasil disimpan");
  };

  const handleSaveFarmProfile = (e: React.FormEvent) => {
    e.preventDefault();
    saveFarmProfileOverride(myFarmerId, {
      bio: farmBio.trim(),
      harvestWindow: farmWindow.trim(),
      facility: farmFacility.trim(),
    });
    showSnack("Profil kebun dan poktan berhasil diperbarui");
  };

  const handleSwitchDemo = async (role: "FARMER" | "BUYER") => {
    setSwitchingRole(true);
    try {
      await login(
        role === "FARMER"
          ? "asep@petani.agrilink.id"
          : "sundarasa@buyer.agrilink.id",
        "password123",
        role === "FARMER" ? "/farmer" : "/"
      );
      showSnack(
        role === "FARMER"
          ? "Berhasil beralih ke akun Petani (Kang Asep)"
          : "Berhasil beralih ke akun Pembeli (Katering Sunda Rasa)"
      );
    } catch (err) {
      showSnack(
        err instanceof Error
          ? err.message
          : "Gagal beralih akun. Pastikan server backend aktif."
      );
    } finally {
      setSwitchingRole(false);
    }
  };

  const areaOptions = JABAR_AREAS.some(
    (a) => a.district === district && a.regency === regency
  )
    ? JABAR_AREAS
    : [{ district, regency }, ...JABAR_AREAS];

  const waAdminUrl = buildAdminWhatsAppUrl(
    `Halo Admin AgriLink Jabar, saya ${name || user?.name || "Pengguna"} (${
      user?.email || "Tamu"
    }) butuh bantuan akun.`
  );

  return (
    <AppShell requiredRole="PUBLIC" showTopBar={false}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium m-0">Pengaturan Akun</h1>
          <div className="text-sm mt-0.5" style={{ color: "var(--m3-ink-sub)" }}>
            Kelola profil, jadwal kirim, akses akun, dan pertanyaan umum
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={toggleDark} className="m3-btn m3-btn-tonal">
            {dark ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{dark ? "Mode Terang" : "Mode Gelap"}</span>
          </button>
          <Link href="/login" className="m3-btn m3-btn-outlined">
            Ganti Akun
          </Link>
          <Link href="/register" className="m3-btn m3-btn-tonal">
            Daftar Baru
          </Link>
        </div>
      </div>

      {/* Profile Banner + Form (or Guest Login Banner) */}
      {!user ? (
        <section className="max-w-2xl space-y-4">
          <div
            className="p-5 sm:p-6 rounded-[24px] space-y-4"
            style={{
              backgroundColor: "var(--m3-primary-container)",
              color: "var(--m3-on-primary-container)",
            }}
          >
            <div className="space-y-1">
              <div className="text-lg font-medium">Anda belum masuk akun</div>
              <div className="text-sm opacity-90">
                Masuk sebagai Pembeli (UMKM) untuk berbelanja dan melihat nota, atau masuk sebagai Petani untuk mengelola stok kebun.
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/login" className="m3-btn m3-btn-filled">
                Masuk Akun
              </Link>
              <Link href="/register" className="m3-btn m3-btn-outlined">
                Daftar Akun Baru
              </Link>
            </div>
          </div>

          <div
            className="p-5 rounded-[24px] space-y-3"
            style={{
              backgroundColor: "var(--m3-surface)",
              boxShadow: "var(--m3-elev-1)",
            }}
          >
            <div className="text-base font-medium">Coba Cepat Akun Demo</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={switchingRole}
                onClick={() => handleSwitchDemo("BUYER")}
                className="m3-btn m3-btn-primary-tonal w-full"
              >
                Masuk Pembeli (Sunda Rasa)
              </button>
              <button
                type="button"
                disabled={switchingRole}
                onClick={() => handleSwitchDemo("FARMER")}
                className="m3-btn m3-btn-tonal w-full"
              >
                Masuk Petani (Kang Asep)
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="max-w-2xl space-y-4">
          <div
            className="p-5 rounded-[24px] flex flex-wrap items-center justify-between gap-4"
            style={{
              backgroundColor: "var(--m3-primary-container)",
              color: "var(--m3-on-primary-container)",
            }}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-base font-semibold shrink-0"
                style={{
                  backgroundColor: "var(--m3-primary)",
                  color: "var(--m3-on-primary)",
                }}
              >
                {(name || user.name || "AG").slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-lg font-medium truncate">
                  {name || user.name}
                </div>
                <div className="text-sm opacity-85 truncate">
                  {user.role === "FARMER" ? "Akun Petani" : "Akun Buyer Bisnis"} di{" "}
                  {district}, {regency}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="m3-btn"
              style={{ backgroundColor: "rgba(0,0,0,0.08)", color: "inherit" }}
            >
              Keluar
            </button>
          </div>

          {/* Quick Role Switcher for Demo Testing */}
          <div
            className="p-4 rounded-[20px] flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: "var(--m3-surface-low)" }}
          >
            <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
              Ingin membuka ruang kerja{" "}
              <strong style={{ color: "var(--m3-ink)" }}>
                {user.role === "FARMER" ? "Pembeli (UMKM)" : "Petani"}
              </strong>
              ?
            </div>
            <button
              type="button"
              disabled={switchingRole}
              onClick={() =>
                handleSwitchDemo(user.role === "FARMER" ? "BUYER" : "FARMER")
              }
              className="m3-btn m3-btn-primary-tonal"
              style={{ minHeight: 42, fontSize: 14 }}
            >
              {switchingRole
                ? "Beralih..."
                : user.role === "FARMER"
                ? "Beralih ke Akun Pembeli"
                : "Beralih ke Akun Petani"}
            </button>
          </div>

          <form
            onSubmit={handleSaveProfile}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="accName"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Nama Lengkap atau Usaha
              </label>
              <input
                id="accName"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="m3-input w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="accPhone"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Nomor WhatsApp
              </label>
              <input
                id="accPhone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="m3-input num w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="accArea"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Wilayah Jawa Barat
              </label>
              <select
                id="accArea"
                value={`${district}|${regency}`}
                onChange={(e) => {
                  const [d, r] = e.target.value.split("|");
                  setDistrict(d);
                  setRegency(r);
                }}
                className="m3-input w-full"
              >
                {areaOptions.map((a) => (
                  <option
                    key={`${a.district}|${a.regency}`}
                    value={`${a.district}|${a.regency}`}
                  >
                    {a.district}, {a.regency}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="accSlot"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Jam Terima Pengiriman
              </label>
              <select
                id="accSlot"
                value={receivingWindow}
                onChange={(e) => setReceivingWindow(e.target.value)}
                className="m3-input w-full"
              >
                {RECEIVING_WINDOWS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-3 pt-1">
              <button type="submit" className="m3-btn m3-btn-filled">
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Simpan Perubahan</span>
              </button>
              <a
                href={waAdminUrl}
                target="_blank"
                rel="noreferrer"
                className="m3-btn m3-btn-tonal"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Hubungi WhatsApp Admin</span>
              </a>
            </div>
          </form>
        </section>
      )}

      {/* Edit Profil Kebun & Poktan (KHUSUS PETANI) */}
      {user?.role === "FARMER" ? (
        <section className="m3-section-rule max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-medium m-0">
                Profil Kebun dan Kelompok Tani
              </h2>
              <p
                className="text-sm m-0 mt-0.5"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Informasi ini tampil di halaman akun petani yang dilihat pembeli
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/buyer?view=farmerProfile&farmerId=${encodeURIComponent(
                  myFarmerId
                )}`}
                className="m3-btn m3-btn-tonal"
              >
                Lihat Profil Kebun
              </Link>
              <Link href="/farmer/payouts" className="m3-btn m3-btn-outlined">
                Rekap Dana
              </Link>
            </div>
          </div>

          <form onSubmit={handleSaveFarmProfile} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="farmBio"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Tentang Kebun atau Poktan
              </label>
              <textarea
                id="farmBio"
                rows={3}
                value={farmBio}
                onChange={(e) => setFarmBio(e.target.value)}
                className="m3-input w-full py-2.5 [field-sizing:content]"
                style={{ minHeight: 92 }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="farmWindow"
                  className="text-sm font-medium block"
                  style={{ color: "var(--m3-ink-sub)" }}
                >
                  Jadwal Petik Harian
                </label>
                <input
                  id="farmWindow"
                  type="text"
                  value={farmWindow}
                  onChange={(e) => setFarmWindow(e.target.value)}
                  className="m3-input w-full"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="farmFacility"
                  className="text-sm font-medium block"
                  style={{ color: "var(--m3-ink-sub)" }}
                >
                  Fasilitas Pascapanen
                </label>
                <input
                  id="farmFacility"
                  type="text"
                  value={farmFacility}
                  onChange={(e) => setFarmFacility(e.target.value)}
                  className="m3-input w-full"
                />
              </div>
            </div>

            <button type="submit" className="m3-btn m3-btn-filled">
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Simpan Profil Kebun</span>
            </button>
          </form>
        </section>
      ) : null}

      {/* FAQ (Relocated from Landing Page into Account Settings) */}
      <section className="m3-section-rule max-w-2xl space-y-4">
        <div>
          <h2 className="text-xl font-medium m-0">Pertanyaan Umum (FAQ)</h2>
          <p className="text-sm m-0 mt-1" style={{ color: "var(--m3-ink-sub)" }}>
            Panduan singkat mengenai penggabungan stok, acuan harga, dan perlindungan panen.
          </p>
        </div>

        <div className="m3-group">
          {AGRILINK_FAQS.map((f, idx) => {
            const open = faqOpen === idx;
            return (
              <div key={f.q} className="m3-group-item">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setFaqOpen(open ? -1 : idx)}
                  className="w-full min-h-[48px] flex items-center justify-between gap-4 bg-transparent border-none text-left cursor-pointer p-0"
                  style={{ color: "var(--m3-ink)" }}
                >
                  <span className="text-base font-medium leading-snug">
                    {f.q}
                  </span>
                  <ChevronDown
                    className="w-5 h-5 shrink-0 transition-transform"
                    style={{
                      transform: open ? "rotate(180deg)" : "rotate(0deg)",
                      color: "var(--m3-ink-sub)",
                    }}
                    aria-hidden="true"
                  />
                </button>
                {open ? (
                  <p
                    className="text-base leading-relaxed mt-3 mb-1"
                    style={{ color: "var(--m3-ink-sub)" }}
                  >
                    {f.a}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
