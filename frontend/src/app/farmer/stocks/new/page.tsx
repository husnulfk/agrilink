"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FarmerMarketingAgentCard } from "@/components/farmer/FarmerMarketingAgentCard";
import { NewStockStep1Commodity } from "@/components/farmer/NewStockStep1Commodity";
import { NewStockStep3Photo } from "@/components/farmer/NewStockStep3Photo";
import {
  addDaysISO,
  categoryLabel,
  formatDateIndo,
  storageLabel,
} from "@/components/StatusBadges";
import { useAIAssistant } from "@/context/AIAssistantContext";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { farmerApi, formatRupiah, publicApi } from "@/lib/api";
import { addActivityLog, saveStockPhotoLocal } from "@/lib/activity";
import {
  FALLBACK_COMMODITIES,
  REF_PRICES,
  UNIT_CONFIG,
  compressImageFile,
  type HarvestUnit,
} from "@/lib/newStockHelpers";
import {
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

const STEPS = ["Komoditas", "Jumlah & Satuan", "Jadwal & Foto"];

export default function NewFarmerStockPage() {
  const { user } = useAuth();
  const { farmerAutofill, clearFarmerAutofill } = useAIAssistant();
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

  const [aiTitle, setAiTitle] = useState<string | null>(null);
  const [aiPrice, setAiPrice] = useState<number | null>(null);
  const [aiDescription, setAiDescription] = useState<string | null>(null);
  const [aiPromoLabel, setAiPromoLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!farmerAutofill) return;
    const matched =
      commodities.find((c) => c.commodity_slug === farmerAutofill.commodity_slug) ||
      commodities.find((c) =>
        farmerAutofill.name.toLowerCase().includes(c.display_name.toLowerCase())
      );
    Promise.resolve().then(() => {
      if (matched) {
        setCatFilter("ALL");
        setSlug(matched.commodity_slug);
      }
      setUnit("KG");
      setUnitValue(Math.max(10, Math.round(farmerAutofill.stock_kg || 50)));
      setAiTitle(farmerAutofill.name);
      setAiPrice(farmerAutofill.price_per_kg > 0 ? farmerAutofill.price_per_kg : null);
      setAiDescription(farmerAutofill.description || null);
      setAiPromoLabel(farmerAutofill.promo_label || null);
      setStep(3);
      clearFarmerAutofill();
    });
  }, [farmerAutofill, commodities, clearFarmerAutofill]);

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
        title: aiTitle || current.display_name,
        price_per_kg: aiPrice || estPrice,
        description: aiDescription || undefined,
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

  const newStockMobileDock = (
    <div className="flex items-center justify-between gap-3">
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
          className="m3-btn m3-btn-filled flex-1"
        >
          Lanjut
        </button>
      ) : (
        <button
          type="button"
          disabled={submitting}
          onClick={() => setConfirmOpen(true)}
          className="m3-btn m3-btn-filled flex-1"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>{submitting ? "Menyimpan..." : "Simpan Stok"}</span>
        </button>
      )}
    </div>
  );

  return (
    <AppShell requiredRole="FARMER" showTopBar={false} mobileBottomBar={newStockMobileDock}>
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
          <NewStockStep1Commodity
            commodities={commodities}
            visibleCommodities={visibleCommodities}
            catFilter={catFilter}
            selectedSlug={slug}
            livePrices={livePrices}
            refPrices={REF_PRICES}
            getCommodityCat={getCommodityCat}
            onCatFilterChange={setCatFilter}
            onSelectSlug={setSlug}
          />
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
                    className={`m3-chip num ${unitValue === v ? "active" : ""}`}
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
              className="p-5 rounded-2xl flex items-center justify-between gap-3"
              style={{
                backgroundColor: "var(--md-sys-color-primary-container)",
                color: "var(--md-sys-color-on-primary-container)",
              }}
            >
              <div>
                <div className="text-xs font-semibold">Total Stok</div>
                <div className="font-display num text-2xl font-extrabold">{totalVolumeKg} kg</div>
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold">Perkiraan Nilai</div>
                <div className="font-display num text-2xl font-extrabold">
                  {formatRupiah(estRevenue)}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            {aiTitle || aiPrice || aiDescription ? (
              <div
                className="rounded-2xl p-4 space-y-3"
                style={{
                  backgroundColor: "var(--md-sys-color-primary-container)",
                  color: "var(--md-sys-color-on-primary-container)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-display text-sm font-extrabold">
                    Terisi Otomatis oleh Asisten Jualan AI
                  </div>
                  {aiPromoLabel ? (
                    <span
                      className="px-2.5 py-0.5 rounded-full font-display text-xs font-bold"
                      style={{
                        backgroundColor: "var(--md-sys-color-surface)",
                        color: "var(--md-sys-color-primary)",
                      }}
                    >
                      {aiPromoLabel}
                    </span>
                  ) : null}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={aiTitle ?? ""}
                    onChange={(e) => setAiTitle(e.target.value)}
                    placeholder="Nama produk"
                    aria-label="Nama produk dari AI"
                    className="m3-input"
                    style={{ backgroundColor: "var(--md-sys-color-surface)" }}
                  />
                  <input
                    type="number"
                    min={1000}
                    value={aiPrice ?? estPrice}
                    onChange={(e) =>
                      setAiPrice(Math.max(1000, Number(e.target.value) || estPrice))
                    }
                    placeholder="Harga per kg"
                    aria-label="Harga jual per kg dari AI"
                    className="m3-input num"
                    style={{ backgroundColor: "var(--md-sys-color-surface)" }}
                  />
                </div>
                <textarea
                  rows={3}
                  value={aiDescription ?? ""}
                  onChange={(e) => setAiDescription(e.target.value)}
                  placeholder="Deskripsi B2B produk"
                  aria-label="Deskripsi produk dari AI"
                  className="m3-input w-full"
                  style={{ backgroundColor: "var(--md-sys-color-surface)" }}
                />
              </div>
            ) : null}

            <NewStockStep3Photo
              current={current}
              totalVolumeKg={totalVolumeKg}
              estRevenue={totalVolumeKg * (aiPrice || estPrice)}
              harvestPreset={harvestPreset}
              harvestDate={harvestDate}
              qualityGrade={qualityGrade}
              storageMethod={storageMethod}
              photoPreview={photoPreview}
              photoSizeKb={photoSizeKb}
              compressing={compressing}
              onSelectDatePreset={handleSelectDatePreset}
              onCustomDateChange={(date) => {
                setHarvestPreset("CUSTOM");
                setHarvestDate(date);
              }}
              onQualityGradeChange={setQualityGrade}
              onStorageMethodChange={setStorageMethod}
              onPhotoChange={handlePhotoChange}
              onClearPhoto={() => {
                setPhotoPreview(null);
                setPhotoSizeKb(null);
              }}
            />

            <FarmerMarketingAgentCard
              commodity={current.display_name}
              volumeKg={totalVolumeKg}
              harvestDate={harvestDate}
              location={`${user?.district || "Lembang"}, ${user?.regency || "Kab. Bandung Barat"}`}
              qualityGrade={qualityGrade}
              storageMethod={storageMethod}
              farmerName={user?.name}
              photoDataUrl={photoPreview}
              onApplyMarketing={(bundle) => {
                setAiTitle(bundle.catalog_title);
                setAiPrice(bundle.recommended_price_per_kg);
                setAiDescription(bundle.catalog_description);
              }}
            />
          </div>
        ) : null}
      </div>

      <div className="hidden lg:flex max-w-2xl items-center justify-between gap-3">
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
