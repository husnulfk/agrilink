"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  addDaysISO,
  commodityImage,
  formatDateIndo,
  storageLabel,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { farmerApi, formatRupiah, publicApi } from "@/lib/api";
import { addActivityLog, saveStockPhotoLocal } from "@/lib/activity";
import type { Commodity, QualityGrade, StorageMethod } from "@/types/api";

const FALLBACK_COMMODITIES: Commodity[] = [
  { commodity_id: "1", commodity_slug: "cabai_merah_keriting", display_name: "Cabai Merah Keriting", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 12 },
  { commodity_id: "2", commodity_slug: "cabai_rawit_merah", display_name: "Cabai Rawit Merah", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 12 },
  { commodity_id: "3", commodity_slug: "tomat_merah", display_name: "Tomat Merah", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 12 },
  { commodity_id: "4", commodity_slug: "bawang_merah", display_name: "Bawang Merah", shelf_life_room_temp_days: 10, shelf_life_ventilated_shade_days: 18, shelf_life_cold_storage_days: 30 },
  { commodity_id: "5", commodity_slug: "kentang", display_name: "Kentang", shelf_life_room_temp_days: 14, shelf_life_ventilated_shade_days: 21, shelf_life_cold_storage_days: 35 },
];

const REF_PRICES: Record<string, number> = {
  cabai_merah_keriting: 22500,
  cabai_rawit_merah: 34000,
  tomat_merah: 9500,
  bawang_merah: 27000,
  kentang: 13500,
};

type HarvestUnit = "KG" | "KARUNG" | "KUINTAL";

const UNIT_CONFIG: Record<
  HarvestUnit,
  { label: string; factorKg: number; presets: number[] }
> = {
  KG: { label: "Kg", factorKg: 1, presets: [50, 100, 150, 200] },
  KARUNG: { label: "Karung (50 kg)", factorKg: 50, presets: [1, 2, 3, 5] },
  KUINTAL: { label: "Kuintal (100 kg)", factorKg: 100, presets: [1, 2, 3, 5] },
};

async function compressImageFile(file: File): Promise<{ dataUrl: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca foto."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Format gambar tidak didukung."));
      img.onload = () => {
        const maxSide = 800;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Perangkat gagal memproses foto."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        resolve({ dataUrl, sizeKb: Math.max(1, Math.round(approxBytes / 1024)) });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const STEPS = ["Komoditas", "Jumlah & Satuan", "Jadwal & Foto"];

export default function NewFarmerStockPage() {
  const { user } = useAuth();
  const { showSnack } = useTheme();
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [commodities, setCommodities] = useState<Commodity[]>(FALLBACK_COMMODITIES);
  const [slug, setSlug] = useState("cabai_merah_keriting");
  const [unit, setUnit] = useState<HarvestUnit>("KG");
  const [unitValue, setUnitValue] = useState<number>(150);

  const [harvestPreset, setHarvestPreset] = useState<"TODAY" | "TOMORROW" | "3DAYS" | "CUSTOM">("TOMORROW");
  const [harvestDate, setHarvestDate] = useState<string>("");
  const [storageMethod, setStorageMethod] = useState<StorageMethod>("VENTILATED_SHADE");
  const [qualityGrade, setQualityGrade] = useState<QualityGrade>("GRADE_A");

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoSizeKb, setPhotoSizeKb] = useState<number | null>(null);
  const [compressing, setCompressing] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setHarvestDate(addDaysISO(1));
    });
    publicApi
      .commodities()
      .then((res) => {
        if (active && res.data?.length) setCommodities(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const current = commodities.find((c) => c.commodity_slug === slug) || commodities[0];
  const unitCfg = UNIT_CONFIG[unit];
  const totalVolumeKg = Math.max(10, Math.round(unitValue * unitCfg.factorKg));
  const estPrice = REF_PRICES[current.commodity_slug] || 20000;
  const estRevenue = totalVolumeKg * estPrice;

  const handleSelectUnit = (nextUnit: HarvestUnit) => {
    setUnit(nextUnit);
    if (nextUnit === "KG") setUnitValue(100);
    if (nextUnit === "KARUNG") setUnitValue(2);
    if (nextUnit === "KUINTAL") setUnitValue(2);
  };

  const handleSelectDatePreset = (preset: "TODAY" | "TOMORROW" | "3DAYS") => {
    setHarvestPreset(preset);
    if (preset === "TODAY") setHarvestDate(addDaysISO(0));
    if (preset === "TOMORROW") setHarvestDate(addDaysISO(1));
    if (preset === "3DAYS") setHarvestDate(addDaysISO(3));
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setPhotoPreview(compressed.dataUrl);
      setPhotoSizeKb(compressed.sizeKb);
      showSnack(`Foto berhasil dikompres menjadi ${compressed.sizeKb} KB`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto.");
    } finally {
      setCompressing(false);
    }
  };

  const executeSaveStock = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await farmerApi.createStock({
        commodity_slug: slug,
        title: current.display_name,
        price_per_kg: estPrice,
        image_url: photoPreview || undefined,
        estimated_volume_kg: totalVolumeKg,
        harvest_date: harvestDate,
        storage_method: storageMethod,
        quality_grade: qualityGrade,
        farm_location: {
          district: user?.district || "Lembang",
          regency: user?.regency || "Kab. Bandung Barat",
          lat: user?.lat || -6.8115,
          lng: user?.lng || 107.6175,
        },
      });
      if (photoPreview && res.data?.stock_id) {
        saveStockPhotoLocal(res.data.stock_id, photoPreview);
      }
      if (user) {
        addActivityLog(
          user.user_id,
          "STOK",
          `Jual Panen ${current.display_name} (${totalVolumeKg} kg)`,
          `Panen ${formatDateIndo(harvestDate)} • ${storageLabel(storageMethod, "hulu")}`
        );
      }
      sessionStorage.setItem(
        "agrilink_stock_created",
        `Stok ${totalVolumeKg} kg ${current.display_name} berhasil tersimpan`
      );
      setConfirmOpen(false);
      router.push("/farmer/stocks");
    } catch (err) {
      setConfirmOpen(false);
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan stok panen. Periksa sinyal internet Anda."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell requiredRole="FARMER" showTopBar={false}>
      <div className="space-y-3 max-w-2xl">
        <h1 className="text-2xl font-medium m-0">Jual Panen Baru</h1>
        <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
          Langkah {step} dari 3 ({STEPS[step - 1]})
        </div>

        {/* 3-Step M3 Progress Bar */}
        <div className="grid grid-cols-3 gap-2">
          {STEPS.map((label, idx) => {
            const n = (idx + 1) as 1 | 2 | 3;
            const active = step >= n;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(n)}
                className="bg-transparent border-none p-0 text-left cursor-pointer space-y-1.5"
              >
                <div
                  className="h-1.5 rounded-full"
                  style={{
                    backgroundColor: active
                      ? "var(--m3-primary)"
                      : "var(--m3-surface-high)",
                  }}
                />
                <div
                  className={`text-sm ${step === n ? "font-semibold" : ""}`}
                  style={{
                    color: active ? "var(--m3-ink)" : "var(--m3-ink-muted)",
                  }}
                >
                  {label}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <div role="alert" className="max-w-2xl p-4 rounded-2xl m3-guard-red text-sm font-medium">
          {error}
        </div>
      ) : null}

      <div className="max-w-2xl">
        {step === 1 ? (
          <div className="m3-group">
            {commodities.map((item) => {
              const active = item.commodity_slug === slug;
              const price = REF_PRICES[item.commodity_slug] || 20000;
              return (
                <button
                  key={item.commodity_slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSlug(item.commodity_slug)}
                  className="m3-group-item w-full text-left border-none cursor-pointer flex items-center gap-4"
                  style={{
                    backgroundColor: active
                      ? "var(--m3-primary-container)"
                      : "var(--m3-surface)",
                    color: active
                      ? "var(--m3-on-primary-container)"
                      : "var(--m3-ink)",
                  }}
                >
                  <div
                    className="photo-tile w-14 h-14 rounded-2xl shrink-0"
                    style={{ backgroundColor: "var(--m3-surface-low)" }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- commodity preview */}
                    <img
                      src={commodityImage(item.commodity_slug)}
                      alt={item.display_name}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-base font-medium truncate">
                      {item.display_name}
                    </div>
                    <div className="num text-sm opacity-85">
                      Acuan {formatRupiah(price)} per kg • Segar{" "}
                      {item.shelf_life_ventilated_shade_days} hari
                    </div>
                  </div>
                  {active ? <Check className="w-5 h-5 shrink-0" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="text-base font-medium">Pilih Satuan Panen</div>
              <div className="flex flex-wrap gap-2">
                {(Object.entries(UNIT_CONFIG) as [HarvestUnit, typeof unitCfg][]).map(
                  ([k, info]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={unit === k}
                      onClick={() => handleSelectUnit(k)}
                      className={`m3-chip ${unit === k ? "active" : ""}`}
                    >
                      {unit === k ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
                      <span>{info.label}</span>
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-base font-medium">
                Pilih Jumlah ({unitCfg.label})
              </div>
              <div className="flex flex-wrap gap-2">
                {unitCfg.presets.map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={unitValue === v}
                    onClick={() => setUnitValue(v)}
                    className={`m3-chip ${unitValue === v ? "active" : ""}`}
                  >
                    {v} {unit.toLowerCase()}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  value={unitValue}
                  onChange={(e) =>
                    setUnitValue(Math.max(1, Number(e.target.value) || 1))
                  }
                  aria-label="Jumlah panen"
                  className="m3-input num w-24 text-right"
                />
              </div>
            </div>

            <div
              className="p-5 rounded-[22px] flex items-center justify-between gap-3"
              style={{
                backgroundColor: "var(--m3-primary-container)",
                color: "var(--m3-on-primary-container)",
              }}
            >
              <div>
                <div className="text-sm opacity-85">Total Stok</div>
                <div className="num text-2xl font-semibold">{totalVolumeKg} kg</div>
              </div>
              <div className="text-right">
                <div className="text-sm opacity-85">Perkiraan Nilai</div>
                <div className="num text-2xl font-semibold">
                  {formatRupiah(estRevenue)}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="text-base font-medium">Estimasi Tanggal Panen</div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["TODAY", "Hari Ini"],
                    ["TOMORROW", "Besok"],
                    ["3DAYS", "3 Hari Lagi"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={harvestPreset === key}
                    onClick={() => handleSelectDatePreset(key)}
                    className={`m3-chip ${harvestPreset === key ? "active" : ""}`}
                  >
                    {harvestPreset === key ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : null}
                    <span>{label}</span>
                  </button>
                ))}
                <input
                  type="date"
                  value={harvestDate}
                  onChange={(e) => {
                    setHarvestPreset("CUSTOM");
                    setHarvestDate(e.target.value);
                  }}
                  aria-label="Pilih tanggal panen lain"
                  className="m3-input"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-base font-medium">Kelas Mutu Panen</div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["GRADE_A", "Mutu A (Restoran, ukuran seragam)"],
                    ["GRADE_B", "Mutu B (Katering & rumah makan)"],
                    ["GRADE_CURAH", "Curah (Olahan & sambal)"],
                  ] as [QualityGrade, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={qualityGrade === key}
                    onClick={() => setQualityGrade(key)}
                    className={`m3-chip ${qualityGrade === key ? "active" : ""}`}
                  >
                    {qualityGrade === key ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : null}
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-base font-medium">Metode Penyimpanan</div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["ROOM_TEMP", `Suhu Ruang (${current.shelf_life_room_temp_days} hari)`],
                    [
                      "VENTILATED_SHADE",
                      `Teduh Berventilasi (${current.shelf_life_ventilated_shade_days} hari)`,
                    ],
                    [
                      "COLD_STORAGE",
                      `Ruang Pendingin (${current.shelf_life_cold_storage_days} hari)`,
                    ],
                  ] as [StorageMethod, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={storageMethod === key}
                    onClick={() => setStorageMethod(key)}
                    className={`m3-chip ${storageMethod === key ? "active" : ""}`}
                  >
                    {storageMethod === key ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : null}
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Camera Photo Compression */}
            <div
              className="p-4 rounded-[20px] flex flex-wrap items-center justify-between gap-3"
              style={{ backgroundColor: "var(--m3-surface-low)" }}
            >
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
                    <span style={{ color: "var(--m3-yellow-ink)" }}>
                      Sedang mengompres foto untuk sinyal lemah...
                    </span>
                  ) : photoPreview ? (
                    <span style={{ color: "var(--m3-green-ink)" }}>
                      Foto siap ({photoSizeKb} KB) tersimpan ringan di perangkat
                    </span>
                  ) : (
                    <span style={{ color: "var(--m3-ink-sub)" }}>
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
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                </label>
                {photoPreview ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoPreview(null);
                      setPhotoSizeKb(null);
                    }}
                    aria-label="Hapus foto"
                    className="m3-btn m3-btn-outlined"
                    style={{ padding: "0 14px", color: "var(--m3-red-ink)" }}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>

            <div
              className="p-5 rounded-[22px] space-y-1 text-base"
              style={{
                backgroundColor: "var(--m3-surface)",
                border: "1px solid var(--m3-divider)",
              }}
            >
              <div className="font-medium">
                {totalVolumeKg} kg {current.display_name} untuk panen{" "}
                {formatDateIndo(harvestDate)}
              </div>
              <div
                className="num text-xl font-semibold"
                style={{ color: "var(--m3-primary)" }}
              >
                Perkiraan nilai {formatRupiah(estRevenue)}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="max-w-2xl flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() =>
            step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3) : router.push("/farmer")
          }
          className="m3-btn m3-btn-outlined"
        >
          {step > 1 ? "Sebelumnya" : "Batal"}
        </button>

        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
            className="m3-btn m3-btn-filled"
          >
            Lanjut
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={() => setConfirmOpen(true)}
            className="m3-btn m3-btn-filled"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? "Menyimpan..." : "Simpan Stok"}</span>
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Simpan Stok Barang?"
        description="Stok panen akan masuk ke daftar aktif agar bisa dipesan oleh restoran dan UMKM sekitar."
        items={[
          { label: "Komoditas", value: current.display_name },
          { label: "Jumlah", value: `${totalVolumeKg} kg` },
          { label: "Tanggal Panen", value: formatDateIndo(harvestDate) },
          {
            label: "Perkiraan Nilai",
            value: formatRupiah(estRevenue),
            highlight: true,
          },
        ]}
        confirmLabel="Simpan"
        busy={submitting}
        onConfirm={executeSaveStock}
        onCancel={() => setConfirmOpen(false)}
      />
    </AppShell>
  );
}
