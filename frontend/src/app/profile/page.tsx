"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Moon, Sun } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RegionSelector } from "@/components/RegionSelector";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { publicApi } from "@/lib/api";
import { saveProfileOverride } from "@/lib/activity";
import { AGRILINK_FAQS } from "@/lib/marketplace";
import { findDistrictCoords, normalizeRegency } from "@/lib/regions";

const RECEIVING_WINDOWS = [
  "05.00 - 07.00 WIB",
  "08.00 - 10.00 WIB",
  "14.00 - 16.00 WIB",
];

interface FAQDisplay {
  q: string;
  a: string;
}

export default function ProfileSettingsPage() {
  const { user, login, logout, updateProfile } = useAuth();
  const { farmers, saveFarmProfileOverride } = useMarketplace();
  const { dark, toggleDark, showSnack } = useTheme();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("Lembang");
  const [regency, setRegency] = useState("Kab. Bandung Barat");
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: -6.8115,
    lng: 107.6175,
  });
  const [receivingWindow, setReceivingWindow] = useState(RECEIVING_WINDOWS[0]);
  const [defaultAddress, setDefaultAddress] = useState("");
  const [defaultNote, setDefaultNote] = useState("");
  const [faqs, setFaqs] = useState<FAQDisplay[]>(AGRILINK_FAQS);
  const [faqOpen, setFaqOpen] = useState<number>(0);
  const [switchingRole, setSwitchingRole] = useState(false);

  const [confirmProfileOpen, setConfirmProfileOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [confirmFarmOpen, setConfirmFarmOpen] = useState(false);
  const [savingFarm, setSavingFarm] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const myFarmerId =
    user?.user_id && farmers[user.user_id] ? user.user_id : "frm_kbb_014";
  const myFarm = farmers[myFarmerId] || farmers.frm_kbb_014;
  const [farmBio, setFarmBio] = useState("");
  const [farmWindow, setFarmWindow] = useState("");
  const [farmFacility, setFarmFacility] = useState("");

  useEffect(() => {
    let active = true;
    publicApi
      .faqs()
      .then((res) => {
        if (active && res.data?.length) {
          setFaqs(res.data.map((f) => ({ q: f.question, a: f.answer })));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    Promise.resolve().then(() => {
      const normReg = normalizeRegency(user.regency || "Kab. Bandung Barat");
      const dist = user.district || "Lembang";
      setName(user.name || "");
      setPhone(user.phone || "");
      setRegency(normReg);
      setDistrict(dist);
      setCoords(
        user.lat && user.lng
          ? { lat: user.lat, lng: user.lng }
          : findDistrictCoords(normReg, dist)
      );
      setReceivingWindow(user.preferred_delivery_slot || RECEIVING_WINDOWS[0]);
      setDefaultAddress(user.default_delivery_address || "");
      setDefaultNote(user.default_delivery_note || "");
      setFarmBio(user.bio || myFarm.bio);
      setFarmWindow(user.harvest_window || myFarm.harvestWindow);
      setFarmFacility(user.facility || myFarm.facility);
    });
  }, [user, myFarm]);

  const executeSaveProfile = async () => {
    if (!user) return;
    setSavingProfile(true);
    setSaveError(null);
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        district,
        regency,
        lat: coords.lat,
        lng: coords.lng,
        preferred_delivery_slot: receivingWindow,
        default_delivery_address:
          user.role === "BUYER" ? defaultAddress.trim() : undefined,
        default_delivery_note:
          user.role === "BUYER" ? defaultNote.trim() : undefined,
      });
      saveProfileOverride(user.user_id, {
        name: name.trim(),
        phone: phone.trim(),
        district,
        regency,
        receivingWindow,
      });
      setConfirmProfileOpen(false);
      showSnack("Perubahan profil berhasil disimpan");
    } catch (err) {
      setConfirmProfileOpen(false);
      setSaveError(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan profil."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const executeSaveFarmProfile = async () => {
    setSavingFarm(true);
    setSaveError(null);
    try {
      await saveFarmProfileOverride(myFarmerId, {
        bio: farmBio.trim(),
        harvestWindow: farmWindow.trim(),
        facility: farmFacility.trim(),
      });
      setConfirmFarmOpen(false);
      showSnack("Profil kebun dan poktan berhasil diperbarui");
    } catch (err) {
      setConfirmFarmOpen(false);
      setSaveError(
        err instanceof Error ? err.message : "Gagal memperbarui profil kebun."
      );
    } finally {
      setSavingFarm(false);
    }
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

  return (
    <AppShell requiredRole="PUBLIC" showTopBar={false}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium m-0">Pengaturan Akun</h1>
          <div className="text-sm mt-0.5" style={{ color: "var(--m3-ink-sub)" }}>
            Kelola profil, jadwal kirim, akses akun, dan pertanyaan umum
          </div>
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={toggleDark}
            className="m3-btn m3-btn-tonal flex-1 sm:flex-none lg:hidden"
          >
            {dark ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{dark ? "Terang" : "Gelap"}</span>
          </button>
          {!user ? (
            <>
              <Link href="/login" className="m3-btn m3-btn-outlined flex-1 sm:flex-none">
                Masuk
              </Link>
              <Link href="/register" className="m3-btn m3-btn-filled w-full sm:w-auto">
                Daftar Baru
              </Link>
            </>
          ) : null}
        </div>
      </div>

      {saveError ? (
        <div role="alert" className="max-w-2xl p-4 rounded-2xl m3-guard-red text-sm font-medium">
          {saveError}
        </div>
      ) : null}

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
              <Link href="/login" className="m3-btn m3-btn-filled flex-1 sm:flex-none">
                Masuk Akun
              </Link>
              <Link href="/register" className="m3-btn m3-btn-outlined flex-1 sm:flex-none">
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
            className="p-4 sm:p-5 rounded-[24px] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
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
                  {regency}, Kec. {district}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmLogoutOpen(true)}
              className="m3-btn w-full sm:w-auto"
              style={{ backgroundColor: "rgba(0,0,0,0.08)", color: "inherit" }}
            >
              Keluar
            </button>
          </div>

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
              className="m3-btn m3-btn-primary-tonal w-full sm:w-auto"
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
            onSubmit={(e) => {
              e.preventDefault();
              setConfirmProfileOpen(true);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            </div>

            <RegionSelector
              idPrefix="acc"
              regency={regency}
              district={district}
              onChange={(next) => {
                setRegency(next.regency);
                setDistrict(next.district);
                setCoords({ lat: next.lat, lng: next.lng });
              }}
            />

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

            {user.role === "BUYER" ? (
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="accAddr"
                    className="text-sm font-medium block"
                    style={{ color: "var(--m3-ink-sub)" }}
                  >
                    Alamat Pengiriman Utama
                  </label>
                  <input
                    id="accAddr"
                    type="text"
                    value={defaultAddress}
                    onChange={(e) => setDefaultAddress(e.target.value)}
                    placeholder="Contoh: Dapur Utama, Jl. Tubagus Ismail No. 14"
                    className="m3-input w-full"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="accNote"
                    className="text-sm font-medium block"
                    style={{ color: "var(--m3-ink-sub)" }}
                  >
                    Catatan Armada Bawaan
                  </label>
                  <input
                    id="accNote"
                    type="text"
                    value={defaultNote}
                    onChange={(e) => setDefaultNote(e.target.value)}
                    placeholder="Contoh: Kirim lewat pintu dapur belakang sebelum jam 06.00"
                    className="m3-input w-full"
                  />
                </div>
              </div>
            ) : null}

            <button type="submit" className="m3-btn m3-btn-filled w-full sm:w-auto">
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Simpan Perubahan</span>
            </button>
          </form>
        </section>
      )}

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
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <Link
                href={`/buyer?view=farmerProfile&farmerId=${encodeURIComponent(
                  myFarmerId
                )}`}
                className="m3-btn m3-btn-tonal flex-1 sm:flex-none"
              >
                Lihat Profil Kebun
              </Link>
              <Link href="/farmer/payouts" className="m3-btn m3-btn-outlined flex-1 sm:flex-none">
                Rekap Dana
              </Link>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setConfirmFarmOpen(true);
            }}
            className="space-y-4"
          >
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

            <button type="submit" className="m3-btn m3-btn-filled w-full sm:w-auto">
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Simpan Profil Kebun</span>
            </button>
          </form>
        </section>
      ) : null}

      <section className="m3-section-rule max-w-2xl space-y-4">
        <div>
          <h2 className="text-xl font-medium m-0">Pertanyaan Umum (FAQ)</h2>
          <p className="text-sm m-0 mt-1" style={{ color: "var(--m3-ink-sub)" }}>
            Panduan singkat mengenai penggabungan stok, acuan harga, dan perlindungan panen.
          </p>
        </div>

        <div className="m3-group">
          {faqs.map((f, idx) => {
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

      <ConfirmDialog
        open={confirmProfileOpen}
        title="Simpan Perubahan Profil?"
        description="Data profil akun Anda akan langsung diperbarui di server AgriLink Jabar."
        items={[
          { label: "Nama", value: name },
          { label: "WhatsApp", value: phone },
          { label: "Kabupaten / Kota", value: regency },
          { label: "Kecamatan", value: district },
          { label: "Jam Kirim", value: receivingWindow, highlight: true },
        ]}
        confirmLabel="Simpan"
        busy={savingProfile}
        onConfirm={executeSaveProfile}
        onCancel={() => setConfirmProfileOpen(false)}
      />

      <ConfirmDialog
        open={confirmFarmOpen}
        title="Simpan Profil Kebun?"
        description="Informasi kebun dan poktan akan tampil pada halaman profil petani untuk semua pembeli."
        items={[
          { label: "Jadwal Petik", value: farmWindow || "-" },
          { label: "Fasilitas", value: farmFacility || "-" },
        ]}
        confirmLabel="Simpan"
        busy={savingFarm}
        onConfirm={executeSaveFarmProfile}
        onCancel={() => setConfirmFarmOpen(false)}
      />

      <ConfirmDialog
        open={confirmLogoutOpen}
        title="Keluar dari Akun?"
        description="Sesi Anda di perangkat ini akan berakhir. Anda perlu masuk kembali untuk melanjutkan."
        confirmLabel="Keluar"
        tone="danger"
        onConfirm={() => {
          setConfirmLogoutOpen(false);
          logout();
        }}
        onCancel={() => setConfirmLogoutOpen(false)}
      />
    </AppShell>
  );
}
