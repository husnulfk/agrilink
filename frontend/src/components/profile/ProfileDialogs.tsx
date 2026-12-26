"use client";

import React from "react";
import { AvatarCropModal } from "@/components/AvatarCropModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { CompressedImageResult } from "@/lib/activity";

interface ProfileDialogsProps {
  cropFile: File | null;
  onCancelCrop: () => void;
  onConfirmCrop: (result: CompressedImageResult) => void;
  confirmProfileOpen: boolean;
  savingProfile: boolean;
  pendingAvatarAction: "upload" | "delete" | null;
  pendingAvatarSizeKb: number | null;
  name: string;
  phone: string;
  regency: string;
  district: string;
  receivingWindow: string;
  onConfirmProfile: () => void;
  onCancelProfile: () => void;
  confirmFarmOpen: boolean;
  savingFarm: boolean;
  farmWindow: string;
  farmFacility: string;
  onConfirmFarm: () => void;
  onCancelFarm: () => void;
  confirmLogoutOpen: boolean;
  onConfirmLogout: () => void;
  onCancelLogout: () => void;
}

export function ProfileDialogs({
  cropFile,
  onCancelCrop,
  onConfirmCrop,
  confirmProfileOpen,
  savingProfile,
  pendingAvatarAction,
  pendingAvatarSizeKb,
  name,
  phone,
  regency,
  district,
  receivingWindow,
  onConfirmProfile,
  onCancelProfile,
  confirmFarmOpen,
  savingFarm,
  farmWindow,
  farmFacility,
  onConfirmFarm,
  onCancelFarm,
  confirmLogoutOpen,
  onConfirmLogout,
  onCancelLogout,
}: ProfileDialogsProps) {
  return (
    <>
      <AvatarCropModal open={Boolean(cropFile)} file={cropFile} onCancel={onCancelCrop} onConfirm={onConfirmCrop} />

      <ConfirmDialog
        open={confirmProfileOpen}
        title="Simpan Perubahan Profil?"
        description="Data profil akun Anda akan langsung diperbarui di server AgriLink Jabar."
        items={[
          ...(pendingAvatarAction
            ? [
                {
                  label: "Foto Profil",
                  value: pendingAvatarAction === "upload" ? `Foto baru (${Math.max(1, pendingAvatarSizeKb || 1)} KB)` : "Foto profil dihapus",
                  highlight: true,
                },
              ]
            : []),
          { label: "Nama", value: name },
          { label: "WhatsApp", value: phone },
          { label: "Kabupaten / Kota", value: regency },
          { label: "Kecamatan", value: district },
          { label: "Jam Kirim", value: receivingWindow, highlight: !pendingAvatarAction },
        ]}
        confirmLabel="Simpan"
        busy={savingProfile}
        onConfirm={onConfirmProfile}
        onCancel={onCancelProfile}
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
        onConfirm={onConfirmFarm}
        onCancel={onCancelFarm}
      />

      <ConfirmDialog
        open={confirmLogoutOpen}
        title="Keluar dari Akun?"
        description="Sesi Anda di perangkat ini akan berakhir. Anda perlu masuk kembali untuk melanjutkan."
        confirmLabel="Keluar"
        tone="danger"
        onConfirm={onConfirmLogout}
        onCancel={onCancelLogout}
      />
    </>
  );
}
