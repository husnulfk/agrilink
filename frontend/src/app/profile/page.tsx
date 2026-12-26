"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProfileDialogs } from "@/components/profile/ProfileDialogs";
import { ProfileFarmAndAppearance } from "@/components/profile/ProfileFarmAndAppearance";
import { ProfileGuestBanner } from "@/components/profile/ProfileGuestBanner";
import { ProfileIdentityCard } from "@/components/profile/ProfileIdentityCard";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { authApi, publicApi, resolveMediaUrl } from "@/lib/api";
import {
  getUserAvatar,
  removeUserAvatar,
  saveProfileOverride,
  saveUserAvatar,
  type CompressedImageResult,
} from "@/lib/activity";
import {
  RECEIVING_WINDOWS,
  hasFarmDiff,
  hasProfileFieldDiff,
  type FAQDisplay,
  type FarmSnapshot,
  type PendingAvatarChange,
  type ProfileSnapshot,
} from "@/lib/profileHelpers";
import { findDistrictCoords, normalizeRegency } from "@/lib/regions";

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
  const [faqs, setFaqs] = useState<FAQDisplay[]>([]);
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
  const myFarm = farmers[myFarmerId] || Object.values(farmers)[0];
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
      const initBio = user.bio || myFarm?.bio || "";
      const initWindow = user.harvest_window || myFarm?.harvestWindow || "";
      const initFacility = user.facility || myFarm?.facility || "";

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

  const hasProfileFieldChanges = useMemo(
    () =>
      Boolean(
        user &&
          hasProfileFieldDiff(
            savedProfile,
            { name, phone, regency, district, receivingWindow, defaultAddress, defaultNote },
            user.role === "BUYER"
          )
      ),
    [user, savedProfile, name, phone, regency, district, receivingWindow, defaultAddress, defaultNote]
  );

  const hasProfileChanges = hasProfileFieldChanges || pendingAvatar !== null;

  const hasFarmChanges = useMemo(
    () => hasFarmDiff(savedFarm, { bio: farmBio, harvestWindow: farmWindow, facility: farmFacility }),
    [savedFarm, farmBio, farmWindow, farmFacility]
  );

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
          <ProfileGuestBanner switchingRole={switchingRole} onSwitchDemo={handleSwitchDemo} />
        ) : (
          <section>
            <ProfileIdentityCard
              user={user}
              name={name}
              phone={phone}
              regency={regency}
              district={district}
              receivingWindow={receivingWindow}
              receivingWindows={RECEIVING_WINDOWS}
              defaultAddress={defaultAddress}
              defaultNote={defaultNote}
              displayAvatarUrl={displayAvatarUrl}
              pendingAvatarAction={pendingAvatar?.action ?? null}
              hasProfileChanges={hasProfileChanges}
              savingProfile={savingProfile}
              switchingRole={switchingRole}
              avatarInputRef={avatarInputRef}
              onAvatarChange={handleAvatarChange}
              onRemoveAvatar={handleRemoveAvatar}
              onClearPendingAvatar={() => setPendingAvatar(null)}
              onNameChange={setName}
              onPhoneChange={setPhone}
              onRegionChange={(next) => {
                setRegency(next.regency);
                setDistrict(next.district);
                setCoords({ lat: next.lat, lng: next.lng });
              }}
              onWindowChange={setReceivingWindow}
              onAddressChange={setDefaultAddress}
              onNoteChange={setDefaultNote}
              onReset={handleResetProfileChanges}
              onSubmit={() => setConfirmProfileOpen(true)}
              onSwitchRole={handleSwitchDemo}
              onLogout={() => setConfirmLogoutOpen(true)}
            />
          </section>
        )}

      <ProfileFarmAndAppearance
        isFarmer={user?.role === "FARMER"}
        myFarmerId={myFarmerId}
        farmBio={farmBio}
        farmWindow={farmWindow}
        farmFacility={farmFacility}
        hasFarmChanges={hasFarmChanges}
        savingFarm={savingFarm}
        onFarmBioChange={setFarmBio}
        onFarmWindowChange={setFarmWindow}
        onFarmFacilityChange={setFarmFacility}
        onSubmitFarm={() => setConfirmFarmOpen(true)}
        dark={dark}
        toggleDark={toggleDark}
        palette={palette}
        setPalette={setPalette}
        onNotify={showSnack}
        faqs={faqs}
        faqOpen={faqOpen}
        setFaqOpen={setFaqOpen}
      />

      </div>

      <ProfileDialogs
        cropFile={cropFile}
        onCancelCrop={() => setCropFile(null)}
        onConfirmCrop={handleConfirmAvatarCrop}
        confirmProfileOpen={confirmProfileOpen}
        savingProfile={savingProfile}
        pendingAvatarAction={pendingAvatar?.action ?? null}
        pendingAvatarSizeKb={
          pendingAvatar?.action === "upload"
            ? Math.round(pendingAvatar.result.sizeBytes / 1024)
            : null
        }
        name={name}
        phone={phone}
        regency={regency}
        district={district}
        receivingWindow={receivingWindow}
        onConfirmProfile={executeSaveProfile}
        onCancelProfile={() => setConfirmProfileOpen(false)}
        confirmFarmOpen={confirmFarmOpen}
        savingFarm={savingFarm}
        farmWindow={farmWindow}
        farmFacility={farmFacility}
        onConfirmFarm={executeSaveFarmProfile}
        onCancelFarm={() => setConfirmFarmOpen(false)}
        confirmLogoutOpen={confirmLogoutOpen}
        onConfirmLogout={() => {
          setConfirmLogoutOpen(false);
          logout();
        }}
        onCancelLogout={() => setConfirmLogoutOpen(false)}
      />
    </AppShell>
  );
}
