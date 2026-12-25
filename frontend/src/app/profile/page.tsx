"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowLeftRight,
  Camera,
  Check,
  ChevronDown,
  LogOut,
  Moon,
  RotateCcw,
  Sprout,
  Sun,
  Trash2,
  Truck,
  User as UserIcon,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AvatarCropModal } from "@/components/AvatarCropModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RegionSelector } from "@/components/RegionSelector";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { DYNAMIC_PALETTES, useTheme } from "@/context/ThemeContext";
import { authApi, publicApi, resolveMediaUrl } from "@/lib/api";
import {
  getUserAvatar,
  removeUserAvatar,
  saveProfileOverride,
  saveUserAvatar,
  type CompressedImageResult,
} from "@/lib/activity";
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

interface ProfileSnapshot {
  name: string;
  phone: string;
  regency: string;
  district: string;
  receivingWindow: string;
  defaultAddress: string;
  defaultNote: string;
}

interface FarmSnapshot {
  bio: string;
  harvestWindow: string;
  facility: string;
}

type PendingAvatarChange =
  | { action: "upload"; result: CompressedImageResult }
  | { action: "delete" }
  | null;

export default function ProfileSettingsPage() {
  const { user, login, logout, updateProfile, refreshUser } = useAuth();
  const { farmers, saveFarmProfileOverride } = useMarketplace();
  const { dark, toggleDark, palette, setPalette, showSnack } = useTheme();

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
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [pendingAvatar, setPendingAvatar] = useState<PendingAvatarChange>(null);
  const [savedProfile, setSavedProfile] = useState<ProfileSnapshot | null>(null);
  const [savedFarm, setSavedFarm] = useState<FarmSnapshot | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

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
      const initName = user.name || "";
      const initPhone = user.phone || "";
      const initSlot = user.preferred_delivery_slot || RECEIVING_WINDOWS[0];
      const initAddr = user.default_delivery_address || "";
      const initNote = user.default_delivery_note || "";
      const initBio = user.bio || myFarm.bio;
      const initWindow = user.harvest_window || myFarm.harvestWindow;
      const initFacility = user.facility || myFarm.facility;

      setName(initName);
      setPhone(initPhone);
      setRegency(normReg);
      setDistrict(dist);
      setCoords(
        user.lat && user.lng
          ? { lat: user.lat, lng: user.lng }
          : findDistrictCoords(normReg, dist)
      );
      setReceivingWindow(initSlot);
      setDefaultAddress(initAddr);
      setDefaultNote(initNote);
      setSavedProfile({
        name: initName.trim(),
        phone: initPhone.trim(),
        regency: normReg,
        district: dist,
        receivingWindow: initSlot,
        defaultAddress: initAddr.trim(),
        defaultNote: initNote.trim(),
      });

      setFarmBio(initBio);
      setFarmWindow(initWindow);
      setFarmFacility(initFacility);
      setSavedFarm({
        bio: initBio.trim(),
        harvestWindow: initWindow.trim(),
        facility: initFacility.trim(),
      });

      setPendingAvatar(null);
      setCropFile(null);
    });
  }, [user, myFarm]);

  const hasProfileFieldChanges = useMemo(() => {
    if (!user || !savedProfile) return false;
    if (name.trim() !== savedProfile.name) return true;
    if (phone.trim() !== savedProfile.phone) return true;
    if (regency !== savedProfile.regency) return true;
    if (district !== savedProfile.district) return true;
    if (receivingWindow !== savedProfile.receivingWindow) return true;
    if (user.role === "BUYER") {
      if (defaultAddress.trim() !== savedProfile.defaultAddress) return true;
      if (defaultNote.trim() !== savedProfile.defaultNote) return true;
    }
    return false;
  }, [
    user,
    savedProfile,
    name,
    phone,
    regency,
    district,
    receivingWindow,
    defaultAddress,
    defaultNote,
  ]);

  const hasProfileChanges = hasProfileFieldChanges || pendingAvatar !== null;

  const hasFarmChanges = useMemo(() => {
    if (!savedFarm) return false;
    return (
      farmBio.trim() !== savedFarm.bio ||
      farmWindow.trim() !== savedFarm.harvestWindow ||
      farmFacility.trim() !== savedFarm.facility
    );
  }, [savedFarm, farmBio, farmWindow, farmFacility]);

  const displayAvatarUrl =
    pendingAvatar?.action === "upload"
      ? pendingAvatar.result.dataUrl
      : pendingAvatar?.action === "delete"
      ? null
      : avatarUrl;

  const handleResetProfileChanges = () => {
    if (!savedProfile) return;
    setName(savedProfile.name);
    setPhone(savedProfile.phone);
    setRegency(savedProfile.regency);
    setDistrict(savedProfile.district);
    setCoords(findDistrictCoords(savedProfile.regency, savedProfile.district));
    setReceivingWindow(savedProfile.receivingWindow);
    setDefaultAddress(savedProfile.defaultAddress);
    setDefaultNote(savedProfile.defaultNote);
    setPendingAvatar(null);
    setSaveError(null);
  };

  const executeSaveProfile = async () => {
    if (!user || !hasProfileChanges) return;
    setSavingProfile(true);
    setSaveError(null);
    try {
      let avatarUpdated = false;

      if (pendingAvatar?.action === "upload") {
        const { blob, filename, dataUrl } = pendingAvatar.result;
        try {
          const res = await authApi.uploadAvatar(blob, filename);
          const serverUrl = resolveMediaUrl(res.data?.avatar_url);
          if (serverUrl) {
            saveUserAvatar(user.user_id, serverUrl);
            setAvatarUrl(serverUrl);
          } else {
            saveUserAvatar(user.user_id, dataUrl);
            setAvatarUrl(dataUrl);
          }
        } catch {
          saveUserAvatar(user.user_id, dataUrl);
          setAvatarUrl(dataUrl);
        }
        avatarUpdated = true;
      } else if (pendingAvatar?.action === "delete") {
        try {
          await authApi.deleteAvatar();
        } catch {
          // Clear local cache even if backend is offline
        }
        removeUserAvatar(user.user_id);
        setAvatarUrl(null);
        avatarUpdated = true;
      }

      if (hasProfileFieldChanges) {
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
      }

      if (avatarUpdated) {
        await refreshUser().catch(() => {});
      }

      setSavedProfile({
        name: name.trim(),
        phone: phone.trim(),
        regency,
        district,
        receivingWindow,
        defaultAddress: defaultAddress.trim(),
        defaultNote: defaultNote.trim(),
      });
      setPendingAvatar(null);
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
    if (!hasFarmChanges) return;
    setSavingFarm(true);
    setSaveError(null);
    try {
      await saveFarmProfileOverride(myFarmerId, {
        bio: farmBio.trim(),
        harvestWindow: farmWindow.trim(),
        facility: farmFacility.trim(),
      });
      setSavedFarm({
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

  const backHref = user?.role === "FARMER" ? "/farmer" : "/";

  useEffect(() => {
    const syncAvatar = () => {
      setAvatarUrl(
        resolveMediaUrl(user?.avatar_url) || getUserAvatar(user?.user_id)
      );
    };
    syncAvatar();
    window.addEventListener("agrilink-profile-updated", syncAvatar);
    return () => {
      window.removeEventListener("agrilink-profile-updated", syncAvatar);
    };
  }, [user?.user_id, user?.avatar_url]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user?.user_id) return;
    if (!file.type.startsWith("image/")) {
      setSaveError("Pilih file gambar berformat JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setSaveError("Ukuran file awal maksimal 10 MB.");
      return;
    }
    setSaveError(null);
    setCropFile(file);
  };

  const handleConfirmAvatarCrop = (result: CompressedImageResult) => {
    setCropFile(null);
    setPendingAvatar({ action: "upload", result });
    showSnack("Foto sudah di-crop — klik Simpan Perubahan untuk menerapkan");
  };

  const handleRemoveAvatar = () => {
    if (!user?.user_id) return;
    if (!avatarUrl) {
      // Only a newly staged (unsaved) avatar existed
      setPendingAvatar(null);
      return;
    }
    setPendingAvatar({ action: "delete" });
  };

  return (
    <AppShell requiredRole="PUBLIC" showTopBar={false} hideSidebar={true}>
      <div className="max-w-3xl mx-auto w-full space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2.5">
            <div>
              <Link href={backHref} className="m3-btn m3-btn-tonal m3-btn-sm">
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>
                  {user?.role === "FARMER" ? "Kembali ke Kebun" : "Kembali ke Beranda"}
                </span>
              </Link>
            </div>
            <div>
              <h1 className="m3-page-title">Pengaturan Akun</h1>
              <p className="m3-page-subtitle">
                Atur profil, alamat kirim, warna tampilan, dan bantuan di sini
              </p>
            </div>
          </div>
          {!user ? (
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <Link href="/login" className="m3-btn m3-btn-outlined m3-btn-sm flex-1 sm:flex-none">
                Masuk
              </Link>
              <Link href="/register" className="m3-btn m3-btn-filled m3-btn-sm flex-1 sm:flex-none">
                Daftar Baru
              </Link>
            </div>
          ) : null}
        </div>

        {saveError ? (
          <div role="alert" className="p-4 rounded-2xl m3-guard-red text-sm font-medium">
            {saveError}
          </div>
        ) : null}

        {!user ? (
          <section className="space-y-4">
            <div
              className="p-5 sm:p-6 rounded-[24px] space-y-4"
              style={{
                backgroundColor: "var(--md-sys-color-primary-container)",
                color: "var(--md-sys-color-on-primary-container)",
              }}
            >
              <div className="space-y-1">
                <div className="font-display text-lg font-extrabold">
                  Anda belum masuk akun
                </div>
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

            <div className="tonal-card space-y-3">
              <div className="font-display text-base font-extrabold">
                Coba Cepat Akun Demo
              </div>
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
          <section>
            {/* Unified Account Identity, Profile & Delivery Preferences Card */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!hasProfileChanges || savingProfile) return;
                setConfirmProfileOpen(true);
              }}
              className="tonal-card space-y-6"
            >
              {/* Header: Avatar, Identity Summary & Quick Account Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      disabled={savingProfile}
                      onClick={() => avatarInputRef.current?.click()}
                      aria-label="Ganti dan crop foto profil"
                      className="group relative w-16 h-16 rounded-[20px] overflow-hidden border-none p-0 cursor-pointer flex items-center justify-center font-display text-lg font-extrabold"
                      style={{
                        backgroundColor: "var(--md-sys-color-primary-container)",
                        color: "var(--md-sys-color-on-primary-container)",
                        boxShadow: pendingAvatar
                          ? "0 0 0 2px var(--md-sys-color-primary)"
                          : undefined,
                      }}
                    >
                      {displayAvatarUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element -- user uploaded avatar */
                        <img
                          src={displayAvatarUrl}
                          alt={name || user.name || "Foto profil"}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>
                          {(name || user.name || "AG").slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <span
                        className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        style={{
                          backgroundColor: "rgba(0,0,0,0.48)",
                          color: "#FFFFFF",
                        }}
                        aria-hidden="true"
                      >
                        <Camera className="w-5 h-5" />
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={savingProfile}
                      onClick={() => avatarInputRef.current?.click()}
                      aria-label="Unggah foto profil baru"
                      className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full border-none cursor-pointer flex items-center justify-center shadow-md"
                      style={{
                        backgroundColor: "var(--md-sys-color-primary)",
                        color: "var(--md-sys-color-on-primary)",
                      }}
                    >
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleAvatarChange}
                      className="hidden"
                      aria-label="Pilih file foto profil"
                    />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="font-display text-lg font-extrabold truncate">
                        {name || user.name}
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full font-display text-[11px] font-bold m3-guard-green">
                        {user.role === "FARMER" ? "Akun Petani" : "Pembeli UMKM"}
                      </span>
                    </div>
                    <div
                      className="text-xs sm:text-sm truncate"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      {regency}, Kec. {district}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-0.5">
                      <button
                        type="button"
                        disabled={savingProfile}
                        onClick={() => avatarInputRef.current?.click()}
                        className="bg-transparent border-none p-0 font-display text-xs font-bold cursor-pointer"
                        style={{ color: "var(--md-sys-color-primary)" }}
                      >
                        {displayAvatarUrl ? "Ganti Foto" : "Tambah Foto Profil"}
                      </button>
                      {displayAvatarUrl ? (
                        <button
                          type="button"
                          disabled={savingProfile}
                          onClick={handleRemoveAvatar}
                          className="inline-flex items-center gap-1 bg-transparent border-none p-0 font-display text-xs font-bold cursor-pointer"
                          style={{ color: "var(--md-sys-color-error)" }}
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      ) : null}
                      {pendingAvatar ? (
                        <button
                          type="button"
                          disabled={savingProfile}
                          onClick={() => setPendingAvatar(null)}
                          className="inline-flex items-center gap-1 bg-transparent border-none p-0 font-display text-xs font-semibold cursor-pointer"
                          style={{
                            color: "var(--md-sys-color-on-surface-variant)",
                          }}
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>
                            {pendingAvatar.action === "delete"
                              ? "Pulihkan Foto"
                              : "Batal Foto"}
                          </span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={switchingRole}
                    onClick={() =>
                      handleSwitchDemo(
                        user.role === "FARMER" ? "BUYER" : "FARMER"
                      )
                    }
                    className="m3-btn m3-btn-tonal m3-btn-sm flex-1 sm:flex-none"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {switchingRole
                        ? "Beralih..."
                        : user.role === "FARMER"
                        ? "Mode Pembeli"
                        : "Mode Petani"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmLogoutOpen(true)}
                    className="m3-btn m3-btn-danger-text m3-btn-sm"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Keluar</span>
                  </button>
                </div>
              </div>

              {/* Sub-section 1: Identitas & Lokasi */}
              <div
                className="pt-5 space-y-4"
                style={{
                  borderTop:
                    "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: "var(--md-sys-color-surface-container-high)",
                      color: "var(--md-sys-color-primary)",
                    }}
                  >
                    <UserIcon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold m-0">
                      Identitas &amp; Lokasi
                    </h2>
                    <div
                      className="text-xs"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      Data kontak dan lokasi kamu biar jarak panennya pas
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="accName"
                      className="font-display text-xs font-bold block"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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
                      className="font-display text-xs font-bold block"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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
              </div>

              {/* Sub-section 2: Preferensi Pengiriman */}
              <div
                className="pt-5 space-y-4"
                style={{
                  borderTop:
                    "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: "var(--md-sys-color-surface-container-high)",
                      color: "var(--md-sys-color-primary)",
                    }}
                  >
                    <Truck className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold m-0">
                      Preferensi Pengiriman
                    </h2>
                    <div
                      className="text-xs"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      Biar otomatis keisi tiap kali kamu pesan nanti
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="accSlot"
                      className="font-display text-xs font-bold block"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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
                    <>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="accAddr"
                          className="font-display text-xs font-bold block"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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
                          className="font-display text-xs font-bold block"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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
                    </>
                  ) : null}
                </div>
              </div>

              {/* Clean Card Footer */}
              <div
                className="pt-4 flex flex-wrap items-center justify-between gap-3"
                style={{
                  borderTop:
                    "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
                }}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  {hasProfileChanges ? (
                    <>
                      <span
                        className="inline-flex items-center gap-2 text-xs font-medium"
                        style={{ color: "var(--md-sys-color-on-surface)" }}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{
                            backgroundColor: "var(--md-sys-color-primary)",
                            boxShadow:
                              "0 0 8px color-mix(in srgb, var(--md-sys-color-primary) 70%, transparent)",
                          }}
                          aria-hidden="true"
                        />
                        <span>Ada perubahan yang belum disimpan</span>
                      </span>
                      <button
                        type="button"
                        disabled={savingProfile}
                        onClick={handleResetProfileChanges}
                        className="bg-transparent border-none p-0 font-display text-xs font-bold cursor-pointer"
                        style={{
                          color: "var(--md-sys-color-on-surface-variant)",
                        }}
                      >
                        Batalkan
                      </button>
                    </>
                  ) : (
                    <span
                      className="text-xs"
                      style={{
                        color: "var(--md-sys-color-on-surface-variant)",
                      }}
                    >
                      Perubahan profil berlaku untuk transaksi berikutnya
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!hasProfileChanges || savingProfile}
                  className={`m3-btn w-full sm:w-auto ${
                    hasProfileChanges ? "m3-btn-filled" : ""
                  }`}
                  style={
                    hasProfileChanges
                      ? {
                          boxShadow:
                            "0 8px 22px -8px color-mix(in srgb, var(--md-sys-color-primary) 65%, transparent)",
                        }
                      : {
                          backgroundColor:
                            "var(--md-sys-color-surface-container-highest)",
                          color: "var(--md-sys-color-on-surface-variant)",
                          opacity: 0.55,
                          cursor: "not-allowed",
                        }
                  }
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {savingProfile ? "Menyimpan..." : "Simpan Perubahan"}
                  </span>
                </button>
              </div>
            </form>
          </section>
        )}

        {user?.role === "FARMER" ? (
          <section className="tonal-card space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: "var(--md-sys-color-surface-container-high)",
                    color: "var(--md-sys-color-primary)",
                  }}
                >
                  <Sprout className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold m-0">
                    Profil Kebun dan Kelompok Tani
                  </h2>
                  <p
                    className="text-xs m-0 mt-0.5"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Tampil di halaman akun petani yang dilihat pembeli
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                <Link
                  href={`/buyer?view=farmerProfile&farmerId=${encodeURIComponent(
                    myFarmerId
                  )}`}
                  className="m3-btn m3-btn-tonal m3-btn-sm flex-1 sm:flex-none"
                >
                  Lihat Profil Kebun
                </Link>
                <Link
                  href="/farmer/payouts"
                  className="m3-btn m3-btn-outlined m3-btn-sm flex-1 sm:flex-none"
                >
                  Rekap Dana
                </Link>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!hasFarmChanges || savingFarm) return;
                setConfirmFarmOpen(true);
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="farmBio"
                  className="font-display text-xs font-bold block"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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
                    className="font-display text-xs font-bold block"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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
                    className="font-display text-xs font-bold block"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={!hasFarmChanges || savingFarm}
                  className={`m3-btn w-full sm:w-auto ${
                    hasFarmChanges ? "m3-btn-filled" : ""
                  }`}
                  style={
                    hasFarmChanges
                      ? {
                          boxShadow:
                            "0 8px 22px -8px color-mix(in srgb, var(--md-sys-color-primary) 65%, transparent)",
                        }
                      : {
                          backgroundColor:
                            "var(--md-sys-color-surface-container-highest)",
                          color: "var(--md-sys-color-on-surface-variant)",
                          opacity: 0.55,
                          cursor: "not-allowed",
                        }
                  }
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {savingFarm ? "Menyimpan..." : "Simpan Profil Kebun"}
                  </span>
                </button>
              </div>
            </form>
          </section>
        ) : null}

      <section className="m3-section-rule space-y-4">
        <div>
          <h2 className="m3-section-title">Tampilan dan Tema Warna</h2>
          <p className="m3-page-subtitle">
            Pilih mode gelap atau terang dan warna favorit kamu.
          </p>
        </div>

        <div className="tonal-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-display text-sm font-bold">Mode Tampilan</div>
              <div
                className="text-xs mt-0.5"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                {dark ? "Mode Gelap aktif" : "Mode Terang aktif"}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (dark) toggleDark();
                }}
                aria-pressed={!dark}
                className={`m3-chip ${!dark ? "active" : ""}`}
              >
                <Sun className="w-4 h-4" aria-hidden="true" />
                <span>Terang</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!dark) toggleDark();
                }}
                aria-pressed={dark}
                className={`m3-chip ${dark ? "active" : ""}`}
              >
                <Moon className="w-4 h-4" aria-hidden="true" />
                <span>Gelap</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="font-display text-sm font-bold">Ubah Warna</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {DYNAMIC_PALETTES.map((preset) => {
                const active = palette === preset.id;
                const p = dark ? preset.preview.dark : preset.preview.light;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setPalette(preset.id);
                      showSnack(`Tema ${preset.name} aktif`);
                    }}
                    aria-pressed={active}
                    className="group flex flex-col items-center gap-2 bg-transparent border-none p-0 cursor-pointer text-left"
                  >
                    <div
                      className="w-full rounded-[18px] p-3.5 flex flex-col justify-between gap-3 transition-all duration-300 group-hover:-translate-y-1 group-hover:scale-[1.03] group-hover:rounded-[22px] group-active:scale-[0.95] group-active:rounded-[14px]"
                      style={{
                        backgroundColor: p.bg,
                        border: active
                          ? `2px solid ${p.accent}`
                          : `1.5px solid ${p.border}`,
                        minHeight: 112,
                        transitionTimingFunction: "var(--md-spring-bouncy)",
                      }}
                    >
                      {/* Top accent bar + circular radio/check indicator */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="h-2 w-12 rounded-full"
                          style={{ backgroundColor: p.accent }}
                          aria-hidden="true"
                        />
                        <span
                          className="w-5 h-5 rounded-full shrink-0 inline-flex items-center justify-center transition-colors"
                          style={{
                            backgroundColor: active ? p.accent : "transparent",
                            color: p.onAccent,
                            border: active ? "none" : `1.5px solid ${p.line2}`,
                          }}
                          aria-hidden="true"
                        >
                          {active ? (
                            <Check className="w-3 h-3 stroke-[3]" />
                          ) : null}
                        </span>
                      </div>

                      {/* Middle text skeleton lines */}
                      <div className="space-y-1.5" aria-hidden="true">
                        <div
                          className="h-1.5 w-10 rounded-full"
                          style={{
                            backgroundColor: p.line1,
                            boxShadow: active
                              ? `0 0 0 1px ${p.accent}`
                              : undefined,
                          }}
                        />
                        <div
                          className="h-1.5 w-16 rounded-full"
                          style={{
                            backgroundColor: p.line2,
                            boxShadow: active
                              ? `0 0 0 1px ${p.accent}`
                              : undefined,
                          }}
                        />
                      </div>

                      {/* Bottom mini nested card preview */}
                      <div
                        className="rounded-[10px] px-2.5 py-2 w-[62%] space-y-1.5"
                        style={{
                          backgroundColor: p.card,
                          border: `1px solid ${p.border}`,
                        }}
                        aria-hidden="true"
                      >
                        <div
                          className="h-1 w-4/5 rounded-full opacity-75"
                          style={{ backgroundColor: p.line2 }}
                        />
                        <div
                          className="h-1 w-3/5 rounded-full opacity-55"
                          style={{ backgroundColor: p.line2 }}
                        />
                      </div>
                    </div>

                    <span
                      className="font-display text-xs sm:text-[13px] font-bold text-center leading-tight"
                      style={{
                        color: active
                          ? "var(--md-sys-color-on-surface)"
                          : "var(--md-sys-color-on-surface-variant)",
                      }}
                    >
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="m3-section-rule space-y-4">
        <div>
          <h2 className="m3-section-title">Pertanyaan Umum (FAQ)</h2>
          <p className="m3-page-subtitle">
            Jawaban singkat soal gabung stok, harga acuan, dan jaminan panen.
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
                <div className="m3-accordion" data-open={open}>
                  <div>
                    <p
                      className="text-sm leading-relaxed pt-2 pb-1 m-0"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      {f.a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      </div>

      <AvatarCropModal
        open={Boolean(cropFile)}
        file={cropFile}
        onCancel={() => setCropFile(null)}
        onConfirm={handleConfirmAvatarCrop}
      />

      <ConfirmDialog
        open={confirmProfileOpen}
        title="Simpan Perubahan Profil?"
        description="Data profil akun Anda akan langsung diperbarui di server AgriLink Jabar."
        items={[
          ...(pendingAvatar
            ? [
                {
                  label: "Foto Profil",
                  value:
                    pendingAvatar.action === "upload"
                      ? `Foto baru (${Math.max(
                          1,
                          Math.round(pendingAvatar.result.sizeBytes / 1024)
                        )} KB)`
                      : "Foto profil dihapus",
                  highlight: true,
                },
              ]
            : []),
          { label: "Nama", value: name },
          { label: "WhatsApp", value: phone },
          { label: "Kabupaten / Kota", value: regency },
          { label: "Kecamatan", value: district },
          { label: "Jam Kirim", value: receivingWindow, highlight: !pendingAvatar },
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
