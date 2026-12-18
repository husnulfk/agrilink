"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FarmerAiPanel } from "@/components/FarmerAiPanel";
import {
  addDaysISO,
  commodityImage,
  formatDateIndo,
  storageLabel,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { farmerApi, formatRupiah, publicApi } from "@/lib/api";
import type { Commodity, StorageMethod } from "@/types/api";

const FALLBACK_COMMODITIES: Commodity[] = [
  { commodity_id: "1", commodity_slug: "cabai_merah_keriting", display_name: "Cabai Merah Keriting", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 10 },
  { commodity_id: "2", commodity_slug: "cabai_rawit_merah", display_name: "Cabai Rawit Merah", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 10 },
  { commodity_id: "3", commodity_slug: "tomat_merah", display_name: "Tomat Merah", shelf_life_room_temp_days: 3, shelf_life_ventilated_shade_days: 6, shelf_life_cold_storage_days: 9 },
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

export default function NewFarmerStockPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<"chips" | "ai">("chips");
  const [commodities, setCommodities] = useState<Commodity[]>(FALLBACK_COMMODITIES);
  const [slug, setSlug] = useState("cabai_merah_keriting");
  const [volumeKg, setVolumeKg] = useState<number>(150);
  const [harvestDate, setHarvestDate] = useState<string>("");
  const [storageMethod, setStorageMethod] = useState<StorageMethod>("VENTILATED_SHADE");
  const [freeText, setFreeText] = useState("Hari ini tanam 2.000 bibit tomat di lahan atas");
  const [parsed, setParsed] = useState<{ slug: string; name: string; kg: number; date: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHarvestDate(addDaysISO(3));
    publicApi
      .commodities()
      .then((res) => {
        if (res.data?.length) setCommodities(res.data);
      })
      .catch(() => {});
  }, []);

  const current = commodities.find((c) => c.commodity_slug === slug) || commodities[0];
  const shelfDays =
    storageMethod === "ROOM_TEMP"
      ? current.shelf_life_room_temp_days
      : storageMethod === "COLD_STORAGE"
      ? current.shelf_life_cold_storage_days
      : current.shelf_life_ventilated_shade_days;

  const estPrice = REF_PRICES[current.commodity_slug] || 20000;
  const estRevenue = volumeKg * estPrice;

  const handleParseText = () => {
    const low = freeText.toLowerCase();
    const detectedSlug = low.includes("tomat")
      ? "tomat_merah"
      : low.includes("bawang")
      ? "bawang_merah"
      : low.includes("kentang")
      ? "kentang"
      : low.includes("rawit")
      ? "cabai_rawit_merah"
      : "cabai_merah_keriting";
    const found = commodities.find((c) => c.commodity_slug === detectedSlug) || commodities[0];
    setParsed({
      slug: found.commodity_slug,
      name: found.display_name,
      kg: low.includes("2.000") || low.includes("2000") ? 420 : 180,
      date: addDaysISO(75),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await farmerApi.createStock({
        commodity_slug: slug,
        estimated_volume_kg: Number(volumeKg),
        harvest_date: harvestDate,
        storage_method: storageMethod,
        farm_location: {
          district: user?.district || "Lembang",
          regency: user?.regency || "Kab. Bandung Barat",
          lat: user?.lat || -6.8115,
          lng: user?.lng || 107.6175,
        },
      });
      router.push("/farmer/stocks");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan stok panen.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      requiredRole="FARMER"
      rightPanel={
        <FarmerAiPanel
          referencePrice={estPrice}
          onQuickCreateFromAi={(s, kg) => {
            setSlug(s);
            setVolumeKg(kg);
            setTab("chips");
          }}
        />
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-[#14281D]">
            Catat Hasil Panen Anda
          </h1>
          <p className="text-xs text-[#637469]">
            Isi 4 langkah singkat agar hasil panen langsung ditawarkan ke pembeli terdekat.
          </p>
        </div>

        <div className="inline-flex rounded-full bg-[#F2F4EF] p-1 border border-[#E6EBE2]">
          <button
            type="button"
            onClick={() => setTab("chips")}
            className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition ${
              tab === "chips" ? "bg-[#122B1D] text-white shadow-sm" : "text-[#4D6055] hover:text-[#14281D]"
            }`}
          >
            Pilih Cepat
          </button>
          <button
            type="button"
            onClick={() => setTab("ai")}
            className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition ${
              tab === "ai" ? "bg-[#122B1D] text-white shadow-sm" : "text-[#4D6055] hover:text-[#14281D]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tulis Cerita ke AI</span>
          </button>
        </div>
      </div>

      <div className="crop-card rounded-[24px] p-5 min-h-[150px] flex flex-wrap items-end justify-between gap-4 text-white shadow-sm">
        <img
          src={commodityImage(current.commodity_slug)}
          alt={current.display_name}
          className="crop-card-bg"
        />
        <div className="crop-scrim-side" />
        <div className="relative z-10 space-y-1">
          <span className="px-3 py-1 rounded-full bg-[#62A441] text-white text-xs font-semibold">
            Ringkasan Panen Anda
          </span>
          <h2 className="text-2xl font-bold mt-1">
            {current.display_name} • {volumeKg} kg
          </h2>
          <p className="text-xs text-white/90">
            Panen {formatDateIndo(harvestDate)} • {storageLabel(storageMethod)} • Tahan Segar{" "}
            <strong>±{shelfDays} Hari</strong>
          </p>
        </div>
        <div className="relative z-10 rounded-2xl glass-dark px-4 py-2.5 text-right">
          <div className="text-[11px] text-white/75 font-medium">
            Perkiraan Hasil (Acuan Jabar)
          </div>
          <div className="text-xl font-bold text-[#9CE07D] tabular-nums">
            {formatRupiah(estRevenue)}
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-[#F6CCCC] bg-[#FDEEEE] px-4 py-3 text-xs font-medium text-[#A92D26]">
          {error}
        </div>
      ) : null}

      {tab === "chips" ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-4 space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-sm font-bold text-[#14281D]">
                1. Pilih Komoditas
              </span>
              <span className="text-xs text-[#225C30] font-semibold">
                Acuan {formatRupiah(estPrice)}/kg
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {commodities.map((c) => {
                const active = slug === c.commodity_slug;
                return (
                  <button
                    key={c.commodity_slug}
                    type="button"
                    onClick={() => setSlug(c.commodity_slug)}
                    className={`rounded-2xl border p-3 text-left transition cursor-pointer ${
                      active
                        ? "border-[#122B1D] bg-[#122B1D] text-white shadow-sm"
                        : "border-[#E6EBE2] bg-white text-[#192E22] hover:border-[#62A441]"
                    }`}
                  >
                    <div className="text-xs font-bold leading-snug">
                      {c.display_name}
                    </div>
                    <div
                      className={`text-[11px] mt-1 ${
                        active ? "text-[#9CE07D]" : "text-[#5C6E63]"
                      }`}
                    >
                      Segar {c.shelf_life_ventilated_shade_days} hr
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-4 space-y-2.5">
              <label className="block text-sm font-bold text-[#14281D]">
                2. Perkiraan Hasil Panen (kg)
              </label>
              <input
                type="number"
                min={10}
                required
                value={volumeKg}
                onChange={(e) => setVolumeKg(Number(e.target.value))}
                className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-white px-5 text-base font-bold text-[#14281D] tabular-nums"
              />
              <div className="flex flex-wrap gap-1.5">
                {[50, 100, 150, 200, 300].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVolumeKg(v)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
                      volumeKg === v
                        ? "bg-[#62A441] text-white"
                        : "bg-[#EDF5E8] text-[#225C30] hover:bg-[#DFF0D6]"
                    }`}
                  >
                    {v} kg
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-4 space-y-2.5">
              <label className="block text-sm font-bold text-[#14281D]">
                3. Tanggal Perkiraan Panen
              </label>
              <input
                type="date"
                required
                value={harvestDate}
                onChange={(e) => setHarvestDate(e.target.value)}
                className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-white px-5 text-sm font-semibold text-[#14281D]"
              />
              <p className="text-xs text-[#5C6E63]">
                Catat minimal 3 hari sebelum panen agar mudah dipesan katering &amp; restoran.
              </p>
            </div>
          </div>

          <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-4 space-y-2.5">
            <span className="block text-sm font-bold text-[#14281D]">
              4. Cara Penyimpanan Setelah Dipetik
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  ["ROOM_TEMP", "Suhu Ruang", current.shelf_life_room_temp_days],
                  ["VENTILATED_SHADE", "Teduh Berventilasi", current.shelf_life_ventilated_shade_days],
                  ["COLD_STORAGE", "Pendingin", current.shelf_life_cold_storage_days],
                ] as [StorageMethod, string, number][]
              ).map(([key, label, days]) => {
                const active = storageMethod === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStorageMethod(key)}
                    className={`min-h-14 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                      active
                        ? "border-[#122B1D] bg-[#122B1D] text-white shadow-sm"
                        : "border-[#E6EBE2] bg-white text-[#192E22] hover:border-[#62A441]"
                    }`}
                  >
                    <div className="text-xs font-bold">{label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        active ? "text-[#9CE07D]" : "text-[#5C6E63]"
                      }`}
                    >
                      Tahan segar ±{days} hari
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-12 w-full rounded-full bg-[#122B1D] hover:bg-[#193A27] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            <span>
              {submitting ? "Menyimpan..." : "Simpan & Tawarkan Hasil Panen"}
            </span>
          </button>
        </form>
      ) : (
        <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#14281D]">
              Tulis Catatan Kebun dengan Bahasa Sehari-hari
            </h3>
            <p className="text-xs text-[#5C6E63] mt-1">
              Cukup ceritakan aktivitas tanam atau panen Anda, AI akan otomatis mengisi perkiraan panennya.
            </p>
          </div>
          <textarea
            rows={3}
            value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
            className="w-full rounded-2xl border border-[#DCE3D7] bg-white p-4 text-sm focus:border-[#62A441] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleParseText}
            className="min-h-11 px-5 rounded-full bg-[#62A441] hover:bg-[#569438] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition"
          >
            <Sparkles className="w-4 h-4" />
            <span>Bantu Isi Otomatis</span>
          </button>

          {parsed ? (
            <div className="rounded-2xl bg-[#EDF5E8] border border-[#CDE6C2] p-4 space-y-3">
              <div className="text-sm font-bold text-[#14281D]">
                Apakah data ini sudah sesuai?
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[#5C6E63] block">Komoditas</span>
                  <strong className="font-bold text-[#14281D]">{parsed.name}</strong>
                </div>
                <div>
                  <span className="text-[#5C6E63] block">Perkiraan Panen</span>
                  <strong className="font-bold text-[#14281D]">{parsed.kg} kg</strong>
                </div>
                <div>
                  <span className="text-[#5C6E63] block">Tanggal Panen</span>
                  <strong className="font-bold text-[#14281D]">{formatDateIndo(parsed.date)}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSlug(parsed.slug);
                  setVolumeKg(parsed.kg);
                  setHarvestDate(parsed.date);
                  setTab("chips");
                }}
                className="min-h-10 px-5 rounded-full bg-[#122B1D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Ya, Lanjut Simpan</span>
              </button>
            </div>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}