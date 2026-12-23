"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  addDaysISO,
  formatDateIndo,
  storageLabel,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { farmerApi, formatRupiah, publicApi } from "@/lib/api";
import { addActivityLog, saveStockPhotoLocal } from "@/lib/activity";
import type { Commodity, StorageMethod } from "@/types/api";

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
  { label: string; factorKg: number; step: number; presets: number[]; hint: string }
> = {
  KG: {
    label: "Kg",
    factorKg: 1,
    step: 25,
    presets: [50, 100, 150, 200, 300],
    hint: "1 Kg = 1 kg",
  },
  KARUNG: {
    label: "Karung",
    factorKg: 50,
    step: 1,
    presets: [1, 2, 3, 5, 10],
    hint: "1 Karung = 50 kg",
  },
  KUINTAL: {
    label: "Kuintal",
    factorKg: 100,
    step: 1,
    presets: [1, 2, 3, 5],
    hint: "1 Kuintal = 100 kg",
  },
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

export default function NewFarmerStockPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [commodities, setCommodities] = useState<Commodity[]>(FALLBACK_COMMODITIES);
  const [slug, setSlug] = useState("cabai_merah_keriting");

  const [unit, setUnit] = useState<HarvestUnit>("KG");
  const [unitValue, setUnitValue] = useState<number>(150);

  const [harvestPreset, setHarvestPreset] = useState<"TODAY" | "TOMORROW" | "3DAYS" | "CUSTOM">("TOMORROW");
  const [harvestDate, setHarvestDate] = useState<string>("");
  const [storageMethod, setStorageMethod] = useState<StorageMethod>("VENTILATED_SHADE");

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoSizeKb, setPhotoSizeKb] = useState<number | null>(null);
  const [compressing, setCompressing] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHarvestDate(addDaysISO(1));
    publicApi
      .commodities()
      .then((res) => {
        if (res.data?.length) setCommodities(res.data);
      })
      .catch(() => {});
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
    if (nextUnit === "KUINTAL") setUnitValue(1);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto.");
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await farmerApi.createStock({
        commodity_slug: slug,
        estimated_volume_kg: totalVolumeKg,
        harvest_date: harvestDate,
        storage_method: storageMethod,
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
        `${current.display_name} sebanyak ${totalVolumeKg} kg (panen ${formatDateIndo(harvestDate)}) tersimpan di daftar stok.`
      );
      router.push("/farmer/stocks");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan stok panen. Periksa sinyal internet Anda."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const stepsMeta = [
    { num: 1, title: "Pilih Hasil Panen" },
    { num: 2, title: "Jumlah & Satuan" },
    { num: 3, title: "Jadwal & Simpan" },
  ] as const;

  return (
    <AppShell requiredRole="FARMER">
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#112416]">
          Jual Panen Baru
        </h1>
        <p className="text-base lg:text-sm text-[#334738]">
          Langkah {step} dari 3: {stepsMeta[step - 1].title}
        </p>
      </div>

      {/* Penanda Progres 3 Langkah */}
      <ol aria-label="Tahapan unggah panen" className="grid grid-cols-3 gap-2.5">
        {stepsMeta.map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          return (
            <li key={s.num}>
              <button
                type="button"
                onClick={() => setStep(s.num)}
                aria-current={active ? "step" : undefined}
                className={`w-full min-h-14 lg:min-h-11 rounded-xl border-2 p-3 lg:px-3.5 lg:py-2 text-left transition cursor-pointer ${
                  active
                    ? "border-[#0D2914] bg-[#EDF6E8] text-[#112416]"
                    : done
                    ? "border-[#A8D69E] bg-white text-[#164E1C]"
                    : "border-[#D8E0D4] bg-[#F7F9F5] text-[#4F6153]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`w-7 h-7 lg:w-6 lg:h-6 rounded-full font-mono-code text-sm lg:text-xs font-extrabold flex items-center justify-center shrink-0 ${
                      active || done
                        ? "bg-[#0D2914] text-[#86E076]"
                        : "bg-[#D8E0D4] text-[#112416]"
                    }`}
                  >
                    {done ? "✓" : s.num}
                  </span>
                  <span className="text-sm font-extrabold leading-tight">
                    {s.title}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ol>

      {error ? (
        <div role="alert" className="rounded-2xl agri-guardrail-red px-4 py-3.5 text-base font-bold">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        {step === 1 ? (
          <div className="space-y-6">
            <section className="agri-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-extrabold text-[#112416]">
                  1. Pilih Komoditas Panen
                </h2>
                <span className="font-mono-code text-base font-extrabold text-[#164E1C] bg-[#EDF6E8] px-3.5 py-1.5 rounded-full border border-[#A8D69E]">
                  Acuan {formatRupiah(estPrice)}/kg
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {commodities.map((c) => {
                  const active = slug === c.commodity_slug;
                  return (
                    <button
                      key={c.commodity_slug}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSlug(c.commodity_slug)}
                      className={`min-h-20 rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                        active
                          ? "border-[#0D2914] bg-[#0D2914] text-white shadow-sm"
                          : "border-[#C9D4C4] bg-white text-[#112416] hover:border-[#164E1C]"
                      }`}
                    >
                      <div className="text-lg font-extrabold leading-snug">
                        {c.display_name}
                      </div>
                      <div
                        className={`text-sm mt-1 ${
                          active ? "text-[#C8F2C1]" : "text-[#4F6153]"
                        }`}
                      >
                        Tahan segar sekitar {c.shelf_life_ventilated_shade_days} hari
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Foto Panen dari Kamera + Kompresi */}
            <section className="agri-card p-5 space-y-4">
              <div>
                <h2 className="text-xl font-extrabold text-[#112416]">
                  Foto Hasil Panen (Opsional)
                </h2>
                <p className="text-base text-[#4F6153] mt-0.5">
                  Ambil foto langsung dari kamera. Aplikasi otomatis memperkecil ukuran foto agar hemat sinyal.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="min-h-14 px-5 rounded-xl bg-[#EDF6E8] border-2 border-[#A8D69E] text-[#164E1C] hover:bg-[#E4F6E0] text-base font-extrabold inline-flex items-center gap-2.5 cursor-pointer">
                  <Camera className="w-6 h-6" aria-hidden="true" />
                  <span>{compressing ? "Memperkecil foto..." : "Ambil Foto dari Kamera"}</span>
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
                    className="min-h-12 px-4 rounded-xl border-2 border-[#F2A7A7] text-[#8F1717] text-base font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-5 h-5" aria-hidden="true" />
                    <span>Hapus Foto</span>
                  </button>
                ) : null}
              </div>

              {photoPreview ? (
                <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#F7F9F5] border border-[#D8E0D4] p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local compressed data URL from camera */}
                  <img
                    src={photoPreview}
                    alt="Pratinjau foto panen"
                    className="w-28 h-28 rounded-xl object-cover border border-[#C9D4C4]"
                  />
                  <div className="space-y-1">
                    <div className="text-base font-extrabold text-[#164E1C]">
                      Foto siap ({photoSizeKb} KB)
                    </div>
                    <p className="text-sm text-[#334738]">
                      Foto dikompresi ringan dan disimpan di perangkat ini sebagai catatan visual stok Anda.
                    </p>
                  </div>
                </div>
              ) : null}
            </section>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-14 lg:min-h-11 w-full sm:w-auto px-8 lg:px-6 rounded-2xl lg:rounded-xl bg-[#0D2914] hover:bg-[#13351A] text-white text-lg lg:text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Lanjut ke Jumlah Panen</span>
                <ArrowRight className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-6">
            <section className="agri-card p-5 space-y-5">
              <div>
                <h2 className="text-xl font-extrabold text-[#112416]">
                  2. Pilih Satuan &amp; Jumlah Panen
                </h2>
                <p className="text-base text-[#4F6153] mt-0.5">
                  Pilih satuan yang biasa dipakai di kebun. Sistem menghitung berat kilogram otomatis.
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-base font-bold text-[#112416]">
                  Satuan Berat
                </span>
                <div className="grid grid-cols-3 gap-3">
                  {(["KG", "KARUNG", "KUINTAL"] as HarvestUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      aria-pressed={unit === u}
                      onClick={() => handleSelectUnit(u)}
                      className={`min-h-14 rounded-xl border-2 px-3 py-2 text-center transition cursor-pointer ${
                        unit === u
                          ? "border-[#0D2914] bg-[#0D2914] text-white"
                          : "border-[#C9D4C4] bg-white text-[#112416] hover:bg-[#EDF6E8]"
                      }`}
                    >
                      <div className="text-lg font-extrabold">{UNIT_CONFIG[u].label}</div>
                      <div
                        className={`text-xs font-semibold ${
                          unit === u ? "text-[#C8F2C1]" : "text-[#4F6153]"
                        }`}
                      >
                        {UNIT_CONFIG[u].hint}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label
                  htmlFor="volume-input"
                  className="block text-base font-bold text-[#112416]"
                >
                  Jumlah ({unitCfg.label})
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setUnitValue((v) => Math.max(1, v - unitCfg.step))}
                    aria-label={`Kurangi ${unitCfg.step} ${unitCfg.label}`}
                    className="min-h-14 min-w-14 rounded-xl border-2 border-[#C9D4C4] bg-[#F7F9F5] hover:bg-[#EDF6E8] flex items-center justify-center text-[#112416] cursor-pointer shrink-0"
                  >
                    <Minus className="w-6 h-6" aria-hidden="true" />
                  </button>
                  <input
                    id="volume-input"
                    type="number"
                    min={1}
                    required
                    value={unitValue}
                    onChange={(e) => setUnitValue(Math.max(1, Number(e.target.value)))}
                    className="min-h-14 flex-1 text-center font-mono-code text-2xl font-extrabold rounded-xl border-2 border-[#C9D4C4] bg-white px-4 text-[#112416]"
                  />
                  <button
                    type="button"
                    onClick={() => setUnitValue((v) => v + unitCfg.step)}
                    aria-label={`Tambah ${unitCfg.step} ${unitCfg.label}`}
                    className="min-h-14 min-w-14 rounded-xl border-2 border-[#C9D4C4] bg-[#F7F9F5] hover:bg-[#EDF6E8] flex items-center justify-center text-[#112416] cursor-pointer shrink-0"
                  >
                    <Plus className="w-6 h-6" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  {unitCfg.presets.map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={unitValue === v}
                      onClick={() => setUnitValue(v)}
                      className={`min-h-12 px-4 rounded-xl text-base font-bold cursor-pointer border-2 transition ${
                        unitValue === v
                          ? "border-[#0D2914] bg-[#EDF6E8] text-[#164E1C]"
                          : "border-[#C9D4C4] bg-white text-[#112416] hover:bg-[#F7F9F5]"
                      }`}
                    >
                      {v} {unitCfg.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#EDF6E8] border-2 border-[#A8D69E] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#164E1C]">Total Berat Tercatat</div>
                  <div className="font-mono-code text-2xl font-extrabold text-[#112416]">
                    {totalVolumeKg} kg
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <div className="text-sm font-bold text-[#164E1C]">
                    Perkiraan Nilai (Acuan Jabar)
                  </div>
                  <div className="font-mono-code text-2xl font-extrabold text-[#164E1C]">
                    {formatRupiah(estRevenue)}
                  </div>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-14 px-6 rounded-2xl border-2 border-[#C9D4C4] bg-white text-[#112416] text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                <span>Kembali</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="min-h-14 px-6 rounded-2xl bg-[#0D2914] hover:bg-[#13351A] text-white text-lg font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Lanjut ke Jadwal Panen</span>
                <ArrowRight className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-6">
            <section className="agri-card p-5 space-y-5">
              <div>
                <h2 className="text-xl font-extrabold text-[#112416]">
                  3. Estimasi Panen &amp; Cara Simpan
                </h2>
                <p className="text-base text-[#4F6153] mt-0.5">
                  Pilih kapan hasil panen siap diambil pembeli.
                </p>
              </div>

              <div className="space-y-3">
                <span className="block text-base font-bold text-[#112416]">
                  Perkiraan Waktu Panen
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {(
                    [
                      ["TODAY", "Hari Ini", addDaysISO(0)],
                      ["TOMORROW", "Besok", addDaysISO(1)],
                      ["3DAYS", "3 Hari Lagi", addDaysISO(3)],
                    ] as const
                  ).map(([key, label, iso]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={harvestPreset === key}
                      onClick={() => handleSelectDatePreset(key)}
                      className={`min-h-14 rounded-xl border-2 px-4 py-2 text-left transition cursor-pointer ${
                        harvestPreset === key
                          ? "border-[#0D2914] bg-[#0D2914] text-white"
                          : "border-[#C9D4C4] bg-white text-[#112416] hover:bg-[#EDF6E8]"
                      }`}
                    >
                      <div className="text-base font-extrabold">{label}</div>
                      <div
                        className={`text-xs font-semibold ${
                          harvestPreset === key ? "text-[#C8F2C1]" : "text-[#4F6153]"
                        }`}
                      >
                        {formatDateIndo(iso)}
                      </div>
                    </button>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="custom-harvest-date"
                    className="block text-sm font-bold text-[#4F6153] mb-1.5"
                  >
                    Atau pilih tanggal lain:
                  </label>
                  <input
                    id="custom-harvest-date"
                    type="date"
                    required
                    value={harvestDate}
                    onChange={(e) => {
                      setHarvestPreset("CUSTOM");
                      setHarvestDate(e.target.value);
                    }}
                    className="agri-control w-full sm:w-72 border-2 border-[#C9D4C4] bg-white px-4 font-bold text-[#112416]"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#E6ECE3]">
                <span className="block text-base font-bold text-[#112416]">
                  Cara Penyimpanan Setelah Petik
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      ["ROOM_TEMP", "Suhu Ruang", current.shelf_life_room_temp_days],
                      ["VENTILATED_SHADE", "Teduh Berventilasi", current.shelf_life_ventilated_shade_days],
                      ["COLD_STORAGE", "Ruang Pendingin", current.shelf_life_cold_storage_days],
                    ] as [StorageMethod, string, number][]
                  ).map(([key, label, days]) => {
                    const active = storageMethod === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setStorageMethod(key)}
                        className={`min-h-16 rounded-xl border-2 p-4 text-left transition cursor-pointer ${
                          active
                            ? "border-[#0D2914] bg-[#0D2914] text-white"
                            : "border-[#C9D4C4] bg-white text-[#112416] hover:bg-[#EDF6E8]"
                        }`}
                      >
                        <div className="text-base font-extrabold">{label}</div>
                        <div
                          className={`text-sm mt-0.5 ${
                            active ? "text-[#C8F2C1]" : "text-[#4F6153]"
                          }`}
                        >
                          Segar sekitar {days} hari
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ringkasan sebelum Simpan */}
              <dl className="rounded-2xl bg-[#F7F9F5] border-2 border-[#D8E0D4] p-4 space-y-2.5 text-base">
                <div className="font-extrabold text-lg text-[#112416] pb-1 border-b border-[#E6ECE3]">
                  Ringkasan Panen Anda
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#4F6153]">Komoditas</dt>
                  <dd className="font-extrabold text-[#112416]">{current.display_name}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#4F6153]">Jumlah</dt>
                  <dd className="font-mono-code font-extrabold text-[#112416]">
                    {totalVolumeKg} kg
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#4F6153]">Tanggal Panen</dt>
                  <dd className="font-bold text-[#112416]">{formatDateIndo(harvestDate)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#4F6153]">Perkiraan Nilai</dt>
                  <dd className="font-mono-code text-xl font-extrabold text-[#164E1C]">
                    {formatRupiah(estRevenue)}
                  </dd>
                </div>
              </dl>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-14 px-6 rounded-2xl border-2 border-[#C9D4C4] bg-white text-[#112416] text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                <span>Kembali</span>
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-14 px-6 rounded-2xl bg-[#0D2914] hover:bg-[#13351A] text-white text-lg font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Check className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
                <span>{submitting ? "Menyimpan..." : "Simpan & Jual Panen"}</span>
              </button>
            </div>
          </div>
        ) : null}
      </form>
    </AppShell>
  );
}
