"use client";

import React from "react";
import { ArrowLeftRight, Camera, Check, LogOut, RotateCcw, Trash2, Truck, User as UserIcon } from "lucide-react";
import { RegionSelector } from "@/components/RegionSelector";
import { IS_DEMO_AUTH_ENABLED } from "@/lib/demoAuth";
import type { User, UserRole } from "@/types/api";

interface ProfileIdentityCardProps {
  user: User;
  name: string;
  phone: string;
  regency: string;
  district: string;
  receivingWindow: string;
  receivingWindows: readonly string[];
  defaultAddress: string;
  defaultNote: string;
  displayAvatarUrl: string | null;
  pendingAvatarAction: "upload" | "delete" | null;
  hasProfileChanges: boolean;
  savingProfile: boolean;
  switchingRole: boolean;
  avatarInputRef: React.RefObject<HTMLInputElement | null>;
  onAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveAvatar: () => void;
  onClearPendingAvatar: () => void;
  onNameChange: (v: string) => void;
  onPhoneChange: (v: string) => void;
  onRegionChange: (next: { regency: string; district: string; lat: number; lng: number }) => void;
  onWindowChange: (v: string) => void;
  onAddressChange: (v: string) => void;
  onNoteChange: (v: string) => void;
  onReset: () => void;
  onSubmit: () => void;
  onSwitchRole: (role: UserRole) => void;
  onLogout: () => void;
}

export function ProfileIdentityCard({
  user,
  name,
  phone,
  regency,
  district,
  receivingWindow,
  receivingWindows,
  defaultAddress,
  defaultNote,
  displayAvatarUrl,
  pendingAvatarAction,
  hasProfileChanges,
  savingProfile,
  switchingRole,
  avatarInputRef,
  onAvatarChange,
  onRemoveAvatar,
  onClearPendingAvatar,
  onNameChange,
  onPhoneChange,
  onRegionChange,
  onWindowChange,
  onAddressChange,
  onNoteChange,
  onReset,
  onSubmit,
  onSwitchRole,
  onLogout,
}: ProfileIdentityCardProps) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!hasProfileChanges || savingProfile) return;
        onSubmit();
      }}
      className="tonal-card space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            <button
              type="button"
              disabled={savingProfile}
              onClick={() => avatarInputRef.current?.click()}
              aria-label="Ganti dan crop foto profil"
              className={`group relative w-16 h-16 rounded-[20px] overflow-hidden border-none p-0 cursor-pointer flex items-center justify-center font-display text-lg font-extrabold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] ${
                pendingAvatarAction ? "ring-2 ring-[var(--md-sys-color-primary)]" : ""
              }`}
            >
              {displayAvatarUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element -- user uploaded avatar */
                <img src={displayAvatarUrl} alt={name || user.name || "Foto profil"} className="w-full h-full object-cover" />
              ) : (
                <span>{(name || user.name || "AG").slice(0, 2).toUpperCase()}</span>
              )}
              <span
                className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/48 text-white"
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
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full border-none cursor-pointer flex items-center justify-center shadow-md bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={onAvatarChange}
              className="hidden"
              aria-label="Pilih file foto profil"
            />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="font-display text-lg font-extrabold truncate">{name || user.name}</div>
              <span className="px-2.5 py-0.5 rounded-full font-display text-[11px] font-bold m3-guard-green">
                {user.role === "FARMER" ? "Akun Petani" : "Pembeli UMKM"}
              </span>
            </div>
            <div className="text-xs sm:text-sm truncate text-[var(--md-sys-color-on-surface-variant)]">
              {regency}, Kec. {district}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              <button
                type="button"
                disabled={savingProfile}
                onClick={() => avatarInputRef.current?.click()}
                className="bg-transparent border-none p-0 font-display text-xs font-bold cursor-pointer text-[var(--md-sys-color-primary)]"
              >
                {displayAvatarUrl ? "Ganti Foto" : "Tambah Foto Profil"}
              </button>
              {displayAvatarUrl ? (
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={onRemoveAvatar}
                  className="inline-flex items-center gap-1 bg-transparent border-none p-0 font-display text-xs font-bold cursor-pointer text-[var(--md-sys-color-error)]"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Hapus</span>
                </button>
              ) : null}
              {pendingAvatarAction ? (
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={onClearPendingAvatar}
                  className="inline-flex items-center gap-1 bg-transparent border-none p-0 font-display text-xs font-semibold cursor-pointer text-[var(--md-sys-color-on-surface-variant)]"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>{pendingAvatarAction === "delete" ? "Pulihkan Foto" : "Batal Foto"}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {IS_DEMO_AUTH_ENABLED ? (
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => onSwitchRole(user.role === "FARMER" ? "BUYER" : "FARMER")}
              className="m3-btn m3-btn-tonal m3-btn-sm flex-1 sm:flex-none"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{switchingRole ? "Beralih..." : user.role === "FARMER" ? "Mode Pembeli" : "Mode Petani"}</span>
            </button>
          ) : null}
          <button type="button" onClick={onLogout} className="m3-btn m3-btn-danger-text m3-btn-sm">
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      <div className="pt-5 space-y-4 border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)]">
            <UserIcon className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold m-0">Identitas &amp; Lokasi</h2>
            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Data kontak dan lokasi kamu biar jarak panennya pas
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="accName" className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]">
              Nama Lengkap atau Usaha
            </label>
            <input id="accName" type="text" required value={name} onChange={(e) => onNameChange(e.target.value)} className="m3-input w-full" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="accPhone" className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]">
              Nomor WhatsApp
            </label>
            <input id="accPhone" type="tel" required value={phone} onChange={(e) => onPhoneChange(e.target.value)} className="m3-input num w-full" />
          </div>
        </div>

        <RegionSelector idPrefix="acc" regency={regency} district={district} onChange={onRegionChange} />
      </div>

      <div className="pt-5 space-y-4 border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)]">
            <Truck className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold m-0">Preferensi Pengiriman</h2>
            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Biar otomatis keisi tiap kali kamu pesan nanti
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="accSlot" className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]">
              Jam Terima Pengiriman
            </label>
            <select id="accSlot" value={receivingWindow} onChange={(e) => onWindowChange(e.target.value)} className="m3-input w-full">
              {receivingWindows.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {user.role === "BUYER" ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="accAddr" className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]">
                  Alamat Pengiriman Utama
                </label>
                <input
                  id="accAddr"
                  type="text"
                  value={defaultAddress}
                  onChange={(e) => onAddressChange(e.target.value)}
                  placeholder="Contoh: Dapur Utama, Jl. Tubagus Ismail No. 14"
                  className="m3-input w-full"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="accNote" className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]">
                  Catatan Armada Bawaan
                </label>
                <input
                  id="accNote"
                  type="text"
                  value={defaultNote}
                  onChange={(e) => onNoteChange(e.target.value)}
                  placeholder="Contoh: Kirim lewat pintu dapur belakang sebelum jam 06.00"
                  className="m3-input w-full"
                />
              </div>
            </>
          ) : null}
        </div>
      </div>

      <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]">
        <div className="flex flex-wrap items-center gap-2.5">
          {hasProfileChanges ? (
            <>
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--md-sys-color-on-surface)]">
                <span className="w-2 h-2 rounded-full shrink-0 bg-[var(--md-sys-color-primary)]" aria-hidden="true" />
                <span>Ada perubahan yang belum disimpan</span>
              </span>
              <button
                type="button"
                disabled={savingProfile}
                onClick={onReset}
                className="bg-transparent border-none p-0 font-display text-xs font-bold cursor-pointer text-[var(--md-sys-color-on-surface-variant)]"
              >
                Batalkan
              </button>
            </>
          ) : (
            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Perubahan profil berlaku untuk transaksi berikutnya
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={!hasProfileChanges || savingProfile}
          className={`m3-btn w-full sm:w-auto ${
            hasProfileChanges
              ? "m3-btn-filled"
              : "bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)] opacity-55 cursor-not-allowed"
          }`}
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>{savingProfile ? "Menyimpan..." : "Simpan Perubahan"}</span>
        </button>
      </div>
    </form>
  );
}
