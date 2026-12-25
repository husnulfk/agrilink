"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  addDaysISO,
  categoryLabel,
  commodityImage,
  formatDateIndo,
  storageLabel,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { farmerApi, formatRupiah, publicApi } from "@/lib/api";
import { addActivityLog, saveStockPhotoLocal } from "@/lib/activity";
import {
  JABAR_CATEGORIES,
  inferCommodityCategory,
  isValidCategory,
  type CategoryFilter,
} from "@/lib/marketplace";
import type {
  Commodity,
  LatestBenchmarkSummary,
  QualityGrade,
  StorageMethod,
} from "@/types/api";

const FALLBACK_COMMODITIES: Commodity[] = [
  { commodity_id: "cmd_07", commodity_slug: "beras_medium_jabar", display_name: "Beras Medium Jabar", category: "PANGAN", shelf_life_room_temp_days: 60, shelf_life_ventilated_shade_days: 90, shelf_life_cold_storage_days: 120 },
  { commodity_id: "cmd_08", commodity_slug: "gabah_kering_giling", display_name: "Padi Gabah Kering Giling", category: "PANGAN", shelf_life_room_temp_days: 90, shelf_life_ventilated_shade_days: 120, shelf_life_cold_storage_days: 180 },
  { commodity_id: "cmd_18", commodity_slug: "jagung_manis", display_name: "Jagung Manis Jabar", category: "PALAWIJA", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 12 },
  { commodity_id: "cmd_19", commodity_slug: "ubi_cilembu", display_name: "Ubi Cilembu Sumedang", category: "PALAWIJA", shelf_life_room_temp_days: 14, shelf_life_ventilated_shade_days: 25, shelf_life_cold_storage_days: 35 },
  { commodity_id: "cmd_01", commodity_slug: "cabai_merah_keriting", display_name: "Cabai Merah Keriting", category: "CABAI", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_09", commodity_slug: "cabai_merah_besar", display_name: "Cabai Merah Besar", category: "CABAI", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_02", commodity_slug: "cabai_rawit_merah", display_name: "Cabai Rawit Merah", category: "CABAI", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_06", commodity_slug: "kubis_hijau", display_name: "Kubis Hijau Segar", category: "SAYUR_DAUN", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 8, shelf_life_cold_storage_days: 12 },
  { commodity_id: "cmd_10", commodity_slug: "bawang_daun", display_name: "Bawang Daun Segar", category: "SAYUR_DAUN", shelf_life_room_temp_days: 3, shelf_life_ventilated_shade_days: 6, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_20", commodity_slug: "sawi_petsai", display_name: "Petsai / Sawi Putih", category: "SAYUR_DAUN", shelf_life_room_temp_days: 3, shelf_life_ventilated_shade_days: 6, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_03", commodity_slug: "tomat_merah", display_name: "Tomat Merah", category: "SAYUR", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 8, shelf_life_cold_storage_days: 12 },
  { commodity_id: "cmd_11", commodity_slug: "wortel_lembang", display_name: "Wortel Lembang", category: "SAYUR", shelf_life_room_temp_days: 7, shelf_life_ventilated_shade_days: 14, shelf_life_cold_storage_days: 21 },
  { commodity_id: "cmd_21", commodity_slug: "ketimun_segar", display_name: "Ketimun Segar", category: "SAYUR", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 9, shelf_life_cold_storage_days: 14 },
  { commodity_id: "cmd_04", commodity_slug: "bawang_merah", display_name: "Bawang Merah", category: "UMBI", shelf_life_room_temp_days: 14, shelf_life_ventilated_shade_days: 21, shelf_life_cold_storage_days: 30 },
  { commodity_id: "cmd_05", commodity_slug: "kentang", display_name: "Kentang", category: "UMBI", shelf_life_room_temp_days: 14, shelf_life_ventilated_shade_days: 21, shelf_life_cold_storage_days: 30 },
  { commodity_id: "cmd_22", commodity_slug: "jahe_merah", display_name: "Jahe Merah Jabar", category: "REMPAH", shelf_life_room_temp_days: 21, shelf_life_ventilated_shade_days: 35, shelf_life_cold_storage_days: 60 },
  { commodity_id: "cmd_23", commodity_slug: "kunyit_segar", display_name: "Kunyit Segar", category: "REMPAH", shelf_life_room_temp_days: 21, shelf_life_ventilated_shade_days: 35, shelf_life_cold_storage_days: 60 },
  { commodity_id: "cmd_12", commodity_slug: "pisang_ambon", display_name: "Pisang Ambon Jabar", category: "BUAH", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 8, shelf_life_cold_storage_days: 12 },
  { commodity_id: "cmd_24", commodity_slug: "jeruk_siam_garut", display_name: "Jeruk Siam Garut", category: "BUAH", shelf_life_room_temp_days: 7, shelf_life_ventilated_shade_days: 14, shelf_life_cold_storage_days: 21 },
  { commodity_id: "cmd_25", commodity_slug: "pepaya_california", display_name: "Pepaya California", category: "BUAH", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 12 },
  { commodity_id: "cmd_13", commodity_slug: "mangga_gedong_gincu", display_name: "Mangga Gedong Gincu", category: "BUAH_MUSIM", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 9, shelf_life_cold_storage_days: 14 },
  { commodity_id: "cmd_14", commodity_slug: "alpukat_mentega", display_name: "Alpukat Mentega Garut", category: "BUAH_MUSIM", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 8, shelf_life_cold_storage_days: 14 },
  { commodity_id: "cmd_26", commodity_slug: "manggis_tasik", display_name: "Manggis Tasikmalaya", category: "BUAH_MUSIM", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 9, shelf_life_cold_storage_days: 14 },
  { commodity_id: "cmd_15", commodity_slug: "kopi_arabika_jabar", display_name: "Kopi Arabika Java Preanger", category: "KOPI_TEH", shelf_life_room_temp_days: 90, shelf_life_ventilated_shade_days: 180, shelf_life_cold_storage_days: 270 },
  { commodity_id: "cmd_16", commodity_slug: "teh_hijau_preanger", display_name: "Teh Hijau Preanger", category: "KOPI_TEH", shelf_life_room_temp_days: 90, shelf_life_ventilated_shade_days: 180, shelf_life_cold_storage_days: 270 },
  { commodity_id: "cmd_17", commodity_slug: "kelapa_tua_jabar", display_name: "Kelapa Tua Segar", category: "KELAPA_GULA", shelf_life_room_temp_days: 21, shelf_life_ventilated_shade_days: 35, shelf_life_cold_storage_days: 60 },
  { commodity_id: "cmd_27", commodity_slug: "tebu_cirebon", display_name: "Tebu Segar Cirebon", category: "KELAPA_GULA", shelf_life_room_temp_days: 7, shelf_life_ventilated_shade_days: 14, shelf_life_cold_storage_days: 21 },
  { commodity_id: "cmd_28", commodity_slug: "tembakau_garut", display_name: "Tembakau Rajangan Garut", category: "PERKEBUNAN", shelf_life_room_temp_days: 120, shelf_life_ventilated_shade_days: 180, shelf_life_cold_storage_days: 365 },
];

const REF_PRICES: Record<string, number> = {
  beras_medium_jabar: 12200,
  gabah_kering_giling: 6800,
  jagung_manis: 7500,
  ubi_cilembu: 11500,
  cabai_merah_keriting: 22500,
  cabai_merah_besar: 25000,
  cabai_rawit_merah: 35000,
  kubis_hijau: 6500,
  bawang_daun: 11000,
  sawi_petsai: 6000,
  tomat_merah: 9500,
  wortel_lembang: 8500,
  ketimun_segar: 6500,
  bawang_merah: 28000,
  kentang: 13000,
  jahe_merah: 26000,
  kunyit_segar: 13000,
  pisang_ambon: 9000,
  jeruk_siam_garut: 16000,
  pepaya_california: 8000,
  mangga_gedong_gincu: 24000,
  alpukat_mentega: 22000,
  manggis_tasik: 28000,
  kopi_arabika_jabar: 78000,
  teh_hijau_preanger: 42000,
  kelapa_tua_jabar: 5500,
  tebu_cirebon: 4500,
  tembakau_garut: 68000,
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
  const [livePrices, setLivePrices] = useState<Record<string, number>>(REF_PRICES);
  const [catFilter, setCatFilter] = useState<CategoryFilter>("ALL");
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
    Promise.all([
      publicApi.commodities().catch(() => null),
      publicApi.benchmarks("jawa_barat").catch(() => null),
    ]).then(([cRes, bRes]) => {
      if (!active) return;
      if (cRes?.data?.length) setCommodities(cRes.data);
      if (bRes?.data?.length) {
        const next: Record<string, number> = { ...REF_PRICES };
        bRes.data.forEach((b: LatestBenchmarkSummary) => {
          next[b.commodity_slug] = b.producer_price_per_kg;
        });
        setLivePrices(next);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const getCommodityCat = (c: Commodity) =>
    isValidCategory(c.category) ? c.category : inferCommodityCategory(c.commodity_slug);

  const visibleCommodities =
    catFilter === "ALL"
      ? commodities
      : commodities.filter((c) => getCommodityCat(c) === catFilter);

  const current = commodities.find((c) => c.commodity_slug === slug) || commodities[0];
  const currentCat = getCommodityCat(current);
  const unitCfg = UNIT_CONFIG[unit];
  const totalVolumeKg = Math.max(10, Math.round(unitValue * unitCfg.factorKg));
  const estPrice = livePrices[current.commodity_slug] || REF_PRICES[current.commodity_slug] || 20000;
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
        <div>
          <h1 className="m3-page-title">Catat Panen Baru</h1>
          <p className="m3-page-subtitle">
            Langkah {step} dari 3 ({STEPS[step - 1]})
          </p>
        </div>

        {/* 3-Step M3 Progress Bar */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          {STEPS.map((label, idx) => {
            const n = (idx + 1) as 1 | 2 | 3;
            const active = step >= n;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(n)}
                className="bg-transparent border-none p-0 text-left cursor-pointer space-y-2"
              >
                <div
                  className="h-2 rounded-full"
                  style={{
                    backgroundColor: active
                      ? "var(--md-sys-color-primary)"
                      : "var(--md-sys-color-surface-container-highest)",
                  }}
                />
                <div
                  className="font-display text-xs"
                  style={{
                    color:
                      step === n
                        ? "var(--md-sys-color-primary)"
                        : active
                        ? "var(--md-sys-color-on-surface)"
                        : "var(--md-sys-color-on-surface-variant)",
                    fontWeight: step === n ? 800 : 600,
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

      <div key={step} className="m3-view-enter max-w-2xl">
        {step === 1 ? (
          <div className="space-y-3.5">
            {/* Filter Kategori BPS Jabar */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
              <button
                type="button"
                aria-pressed={catFilter === "ALL"}
                onClick={() => setCatFilter("ALL")}
                className={`m3-chip ${catFilter === "ALL" ? "active" : ""}`}
              >
                {catFilter === "ALL" ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
                <span>Semua ({commodities.length})</span>
              </button>
              {JABAR_CATEGORIES.map((cat) => {
                const count = commodities.filter((c) => getCommodityCat(c) === cat.code).length;
                if (count === 0) return null;
                const active = catFilter === cat.code;
                return (
                  <button
                    key={cat.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCatFilter(cat.code)}
                    className={`m3-chip ${active ? "active" : ""}`}
                  >
                    {active ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
                    <span>
                      {cat.label} ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="m3-group">
              {visibleCommodities.map((item) => {
                const active = item.commodity_slug === slug;
                const price =
                  livePrices[item.commodity_slug] ||
                  REF_PRICES[item.commodity_slug] ||
                  20000;
                const itemCat = getCommodityCat(item);
                return (
                  <button
                    key={item.commodity_slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSlug(item.commodity_slug)}
                    className="m3-group-item w-full text-left border-none cursor-pointer flex items-center gap-3.5 sm:gap-4"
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
                        src={item.image_url || commodityImage(item.commodity_slug)}
                        alt={item.display_name}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display text-sm font-bold truncate">
                          {item.display_name}
                        </span>
                        <span
                          className="font-display text-[10.5px] font-bold px-2 py-0.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: active
                              ? "color-mix(in srgb, var(--m3-on-primary-container) 14%, transparent)"
                              : "var(--md-sys-color-surface-container-high)",
                            color: active
                              ? "var(--m3-on-primary-container)"
                              : "var(--md-sys-color-on-surface-variant)",
                          }}
                        >
                          {categoryLabel(itemCat)}
                        </span>
                      </div>
                      <div className="num text-xs opacity-85 mt-0.5">
                        Acuan {formatRupiah(price)}/kg · tahan{" "}
                        {item.shelf_life_ventilated_shade_days} hari
                      </div>
                    </div>
                    {active ? <Check className="w-5 h-5 shrink-0" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="tonal-card space-y-5">
            <div className="space-y-2.5">
              <div className="m3-label">Pilih Satuan Panen</div>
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
              <div className="m3-label">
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
              className="p-5 rounded-[20px] flex items-center justify-between gap-3"
              style={{
                backgroundColor: "var(--md-sys-color-primary-container)",
                color: "var(--md-sys-color-on-primary-container)",
              }}
            >
              <div>
                <div className="text-xs font-semibold opacity-85">Total Stok</div>
                <div className="font-display num text-2xl font-extrabold">{totalVolumeKg} kg</div>
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold opacity-85">Perkiraan Nilai</div>
                <div className="font-display num text-2xl font-extrabold">
                  {formatRupiah(estRevenue)}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="tonal-card space-y-5">
            <div className="space-y-2.5">
              <div className="m3-label">Estimasi Tanggal Panen</div>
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
          { label: "Kategori", value: categoryLabel(currentCat) },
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
