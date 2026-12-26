"use client";

import React from "react";
import { Camera, Check, Trash2 } from "lucide-react";
import { formatDateIndo } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import type { Commodity, QualityGrade, StorageMethod } from "@/types/api";

interface NewStockStep3PhotoProps {
  current: Commodity;
  totalVolumeKg: number;
  estRevenue: number;
  harvestPreset: "TODAY" | "TOMORROW" | "3DAYS" | "CUSTOM";
  harvestDate: string;
  qualityGrade: QualityGrade;
  storageMethod: StorageMethod;
  photoPreview: string | null;
  photoSizeKb: number | null;
  compressing: boolean;
  onSelectDatePreset: (preset: "TODAY" | "TOMORROW" | "3DAYS") => void;
  onCustomDateChange: (date: string) => void;
  onQualityGradeChange: (grade: QualityGrade) => void;
  onStorageMethodChange: (method: StorageMethod) => void;
  onPhotoChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearPhoto: () => void;
}

const DATE_PRESETS = [
  ["TODAY", "Hari Ini"],
  ["TOMORROW", "Besok"],
  ["3DAYS", "3 Hari Lagi"],
] as const;

const QUALITY_OPTIONS: [QualityGrade, string][] = [
  ["GRADE_A", "Mutu A (Restoran, ukuran seragam)"],
  ["GRADE_B", "Mutu B (Katering & rumah makan)"],
  ["GRADE_CURAH", "Curah (Olahan & sambal)"],
];

export function NewStockStep3Photo({
  current,
  totalVolumeKg,
  estRevenue,
  harvestPreset,
  harvestDate,
  qualityGrade,
  storageMethod,
  photoPreview,
  photoSizeKb,
  compressing,
  onSelectDatePreset,
  onCustomDateChange,
  onQualityGradeChange,
  onStorageMethodChange,
  onPhotoChange,
  onClearPhoto,
}: NewStockStep3PhotoProps) {
  const storageOptions: [StorageMethod, string][] = [
    ["ROOM_TEMP", `Suhu Ruang (${current.shelf_life_room_temp_days} hari)`],
    ["VENTILATED_SHADE", `Teduh Berventilasi (${current.shelf_life_ventilated_shade_days} hari)`],
    ["COLD_STORAGE", `Ruang Pendingin (${current.shelf_life_cold_storage_days} hari)`],
  ];

  return (
    <div className="tonal-card space-y-5">
      <div className="space-y-2.5">
        <div className="m3-label">Estimasi Tanggal Panen</div>
        <div className="flex flex-wrap gap-2">
          {DATE_PRESETS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={harvestPreset === key}
              onClick={() => onSelectDatePreset(key)}
              className={`m3-chip ${harvestPreset === key ? "active" : ""}`}
            >
              {harvestPreset === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
          <input
            type="date"
            value={harvestDate}
            onChange={(e) => onCustomDateChange(e.target.value)}
            aria-label="Pilih tanggal panen lain"
            className="m3-input"
          />
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="text-base font-medium">Kelas Mutu Panen</div>
        <div className="flex flex-wrap gap-2">
          {QUALITY_OPTIONS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={qualityGrade === key}
              onClick={() => onQualityGradeChange(key)}
              className={`m3-chip ${qualityGrade === key ? "active" : ""}`}
            >
              {qualityGrade === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="text-base font-medium">Metode Penyimpanan</div>
        <div className="flex flex-wrap gap-2">
          {storageOptions.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={storageMethod === key}
              onClick={() => onStorageMethodChange(key)}
              className={`m3-chip ${storageMethod === key ? "active" : ""}`}
            >
              {storageMethod === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 rounded-[20px] flex flex-wrap items-center justify-between gap-3 bg-[var(--m3-surface-low)]">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {photoPreview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local compressed data URL
            <img
              src={photoPreview}
              alt="Pratinjau foto panen"
              className="w-14 h-14 rounded-xl object-cover shrink-0"
            />
          ) : null}
          <div className="text-sm">
            {compressing ? (
              <span className="text-[var(--m3-yellow-ink)]">
                Sedang mengompres foto untuk sinyal lemah...
              </span>
            ) : photoPreview ? (
              <span className="text-[var(--m3-green-ink)]">
                Foto siap ({photoSizeKb} KB) tersimpan ringan di perangkat
              </span>
            ) : (
              <span className="text-[var(--m3-ink-sub)]">
                Ambil foto hasil panen langsung dari kamera (opsional)
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="m3-btn m3-btn-tonal cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--m3-primary)]">
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>{photoPreview ? "Ambil Ulang" : "Ambil Foto"}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={onPhotoChange}
              className="sr-only"
            />
          </label>
          {photoPreview ? (
            <button
              type="button"
              onClick={onClearPhoto}
              aria-label="Hapus foto"
              className="m3-btn m3-btn-outlined px-3.5 text-[var(--m3-red-ink)]"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="p-5 rounded-[22px] space-y-1 text-base bg-[var(--m3-surface)] border border-[var(--m3-divider)]">
        <div className="font-medium">
          {totalVolumeKg} kg {current.display_name} untuk panen {formatDateIndo(harvestDate)}
        </div>
        <div className="num text-xl font-semibold text-[var(--m3-primary)]">
          Perkiraan nilai {formatRupiah(estRevenue)}
        </div>
      </div>
    </div>
  );
}
