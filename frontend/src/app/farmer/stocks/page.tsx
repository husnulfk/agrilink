"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Camera, Check, Edit3, Plus, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RegionSelector } from "@/components/RegionSelector";
import {
  StatusBadge,
  commodityImage,
  formatDateIndo,
  storageLabel,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { farmerApi, formatRupiah, publicApi } from "@/lib/api";
import { getStockPhotoLocal, saveStockPhotoLocal } from "@/lib/activity";
import { normalizeRegency } from "@/lib/regions";
import type { FarmerStock, LatestBenchmarkSummary, StorageMethod } from "@/types/api";

async function compressPhoto(file: File): Promise<{ dataUrl: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca foto."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Format gambar tidak didukung."));
      img.onload = () => {
        const maxSide = 800;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Perangkat gagal memproses foto."));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        resolve({ dataUrl, sizeKb: Math.max(1, Math.round(approxBytes / 1024)) });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function FarmerStocksPage() {
  const { user } = useAuth();
  const { products, saveProductOverride, refreshCatalog } = useMarketplace();
  const { showSnack } = useTheme();

  const [stocks, setStocks] = useState<FarmerStock[]>([]);
  const [priceMap, setPriceMap] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<"ALL" | "AVAILABLE" | "ALLOCATED">("ALL");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Opsi B: Atur Detail Produk (local override synced to buyer catalog)
  const [editingStock, setEditingStock] = useState<FarmerStock | null>(null);
  const [edName, setEdName] = useState("");
  const [edPrice, setEdPrice] = useState(22500);
  const [edStockKg, setEdStockKg] = useState(100);
  const [edMinOrder, setEdMinOrder] = useState(10);
  const [edRegency, setEdRegency] = useState("Kab. Bandung Barat");
  const [edDistrict, setEdDistrict] = useState("Lembang");
  const [edHarvestDate, setEdHarvestDate] = useState("");
  const [edStorageMethod, setEdStorageMethod] = useState<StorageMethod>("VENTILATED_SHADE");
  const [edDesc, setEdDesc] = useState("");
  const [edImg, setEdImg] = useState<string | undefined>(undefined);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    const savedMsg = sessionStorage.getItem("agrilink_stock_created");
    if (savedMsg) {
      sessionStorage.removeItem("agrilink_stock_created");
      showSnack(savedMsg);
    }
  }, [showSnack]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [sRes, bRes] = await Promise.all([
        farmerApi.listStocks(1, 50),
        publicApi.benchmarks("jawa_barat"),
      ]);
      setStocks(sRes.data || []);
      const map: Record<string, number> = {};
      (bRes.data || []).forEach((b: LatestBenchmarkSummary) => {
        map[b.commodity_slug] = b.producer_price_per_kg;
      });
      setPriceMap(map);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar stok. Periksa sinyal internet Anda."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "FARMER") {
      Promise.resolve().then(() => loadData());
    }
  }, [user, loadData]);

  const openEditor = (s: FarmerStock) => {
    const prod = products.find((p) => p.slug === s.commodity_slug);
    const localPhoto = getStockPhotoLocal(s.stock_id);
    setEditingStock(s);
    setEdName(s.title || prod?.name || s.commodity);
    setEdPrice(s.price_per_kg || priceMap[s.commodity_slug] || prod?.price || 20000);
    setEdStockKg(s.available_volume_kg);
    setEdMinOrder(s.min_order_kg || prod?.minOrder || 10);
    setEdRegency(normalizeRegency(s.regency || user?.regency || "Kab. Bandung Barat"));
    setEdDistrict(s.district || user?.district || "Lembang");
    setEdHarvestDate(s.harvest_date.slice(0, 10));
    setEdStorageMethod(s.storage_method || "VENTILATED_SHADE");
    setEdDesc(
      s.description ||
        prod?.description ||
        `Hasil panen segar ${s.commodity} dari kebun petani Jawa Barat.`
    );
    setEdImg(s.image_url || localPhoto || prod?.img || commodityImage(s.commodity_slug));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingStock) return;
    try {
      const res = await compressPhoto(file);
      setEdImg(res.dataUrl);
      saveStockPhotoLocal(editingStock.stock_id, res.dataUrl);
      showSnack(`Foto produk baru berhasil dikompres (${res.sizeKb} KB)`);
    } catch (err) {
      showSnack(err instanceof Error ? err.message : "Gagal memproses foto");
    }
  };

  const commitProductEdit = async () => {
    if (!editingStock) return;
    setSavingEdit(true);
    setLoadError(null);
    const originText = `${edDistrict}, ${edRegency}`;
    try {
      await farmerApi.updateStock(editingStock.stock_id, {
        title: edName.trim(),
        price_per_kg: Math.max(1000, edPrice),
        available_volume_kg: Math.max(0, edStockKg),
        min_order_kg: Math.max(1, edMinOrder),
        district: edDistrict,
        regency: edRegency,
        harvest_date: edHarvestDate,
        storage_method: edStorageMethod,
        description: edDesc.trim(),
        image_url: edImg,
      });
      saveProductOverride(editingStock.commodity_slug, {
        name: edName.trim(),
        price: Math.max(1000, edPrice),
        stockKg: Math.max(0, edStockKg),
        minOrder: Math.max(1, edMinOrder),
        origin: originText,
        harvestDateText: formatDateIndo(edHarvestDate),
        storage: storageLabel(edStorageMethod, "hulu"),
        description: edDesc.trim(),
        img: edImg,
      });
      setConfirmSaveOpen(false);
      setEditingStock(null);
      showSnack(`Perubahan ${edName.trim()} (${formatRupiah(edPrice)}/kg) tersimpan`);
      await Promise.all([loadData(), refreshCatalog()]);
    } catch (err) {
      setConfirmSaveOpen(false);
      setLoadError(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan produk."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const sorted = [...stocks].sort((a, b) => {
    const aAvail = a.available_volume_kg > 0 ? 1 : 0;
    const bAvail = b.available_volume_kg > 0 ? 1 : 0;
    if (aAvail !== bAvail) return bAvail - aAvail;
    return b.harvest_date.localeCompare(a.harvest_date);
  });

  const filtered = sorted.filter((s) => {
    if (filter === "AVAILABLE") return s.available_volume_kg > 0;
    if (filter === "ALLOCATED") return s.available_volume_kg <= 0;
    return true;
  });

  // VIEW 3D: ATUR DETAIL PRODUK (Opsi B local override)
  if (editingStock) {
    return (
      <AppShell requiredRole="FARMER" showTopBar={false}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setEditingStock(null)}
            className="m3-btn m3-btn-outlined"
            style={{ padding: "0 18px" }}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Stok</span>
          </button>
          <Link href="/farmer/stocks/new" className="m3-btn m3-btn-tonal">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Catat Panen Baru</span>
          </Link>
        </div>

        <div className="max-w-2xl space-y-1">
          <h1 className="text-2xl font-medium m-0">Atur Detail Produk</h1>
          <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
            Perubahan langsung disinkronkan ke katalog pembeli di seluruh perangkat.
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setConfirmSaveOpen(true);
          }}
          className="max-w-2xl space-y-5"
        >
          <div
            className="p-4 rounded-[22px] flex flex-wrap items-center justify-between gap-4"
            style={{ backgroundColor: "var(--m3-surface-low)" }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="photo-tile w-20 h-20 rounded-2xl shrink-0"
                style={{ backgroundColor: "var(--m3-surface-mid)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- product photo preview */}
                <img
                  src={edImg || commodityImage(editingStock.commodity_slug)}
                  alt={edName}
                />
              </div>
              <div>
                <div className="text-base font-medium">Foto Produk</div>
                <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                  Otomatis dikompres agar ringan di sinyal lemah
                </div>
              </div>
            </div>
            <label className="m3-btn m3-btn-outlined cursor-pointer">
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>Ganti Foto</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edName"
              className="text-sm font-medium block"
              style={{ color: "var(--m3-ink-sub)" }}
            >
              Nama Produk
            </label>
            <input
              id="edName"
              type="text"
              required
              value={edName}
              onChange={(e) => setEdName(e.target.value)}
              className="m3-input w-full"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="edPrice"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Harga per kg (Rp)
              </label>
              <input
                id="edPrice"
                type="number"
                step="500"
                min="1000"
                required
                value={edPrice}
                onChange={(e) => setEdPrice(Number(e.target.value))}
                className="m3-input num w-full"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="edStock"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Stok Tersedia (kg)
              </label>
              <input
                id="edStock"
                type="number"
                min="0"
                required
                value={edStockKg}
                onChange={(e) => setEdStockKg(Number(e.target.value))}
                className="m3-input num w-full"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="edMin"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Minimal Order (kg)
              </label>
              <input
                id="edMin"
                type="number"
                min="5"
                required
                value={edMinOrder}
                onChange={(e) => setEdMinOrder(Number(e.target.value))}
                className="m3-input num w-full"
              />
            </div>
          </div>

          <div className="space-y-3">
            <RegionSelector
              idPrefix="ed-stock"
              regency={edRegency}
              district={edDistrict}
              onChange={(next) => {
                setEdRegency(next.regency);
                setEdDistrict(next.district);
              }}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="edHarvestDate"
                  className="text-sm font-medium block"
                  style={{ color: "var(--m3-ink-sub)" }}
                >
                  Tanggal Panen
                </label>
                <input
                  id="edHarvestDate"
                  type="date"
                  required
                  value={edHarvestDate}
                  onChange={(e) => setEdHarvestDate(e.target.value)}
                  className="m3-input w-full"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edStorage"
                  className="text-sm font-medium block"
                  style={{ color: "var(--m3-ink-sub)" }}
                >
                  Metode Penyimpanan
                </label>
                <select
                  id="edStorage"
                  value={edStorageMethod}
                  onChange={(e) => setEdStorageMethod(e.target.value as StorageMethod)}
                  className="m3-input w-full"
                >
                  <option value="ROOM_TEMP">Suhu Ruang (segar 4 hari)</option>
                  <option value="VENTILATED_SHADE">Teduh Berventilasi (segar 7 hari)</option>
                  <option value="COLD_STORAGE">Ruang Pendingin (segar 10-12 hari)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edDesc"
              className="text-sm font-medium block"
              style={{ color: "var(--m3-ink-sub)" }}
            >
              Deskripsi Produk
            </label>
            <textarea
              id="edDesc"
              rows={4}
              required
              value={edDesc}
              onChange={(e) => setEdDesc(e.target.value)}
              className="m3-input w-full py-3 [field-sizing:content]"
              style={{ minHeight: 112, lineHeight: 1.5 }}
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" className="m3-btn m3-btn-filled">
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Simpan Perubahan</span>
            </button>
            <button
              type="button"
              onClick={() => setEditingStock(null)}
              className="m3-btn m3-btn-outlined"
            >
              Batal
            </button>
          </div>
        </form>

        <ConfirmDialog
          open={confirmSaveOpen}
          title="Simpan Perubahan Produk?"
          description="Detail produk akan langsung diperbarui di katalog pembeli."
          items={[
            { label: "Produk", value: edName },
            { label: "Lokasi", value: `${edDistrict}, ${edRegency}` },
            { label: "Harga", value: `${formatRupiah(edPrice)}/kg` },
            { label: "Stok Tersedia", value: `${edStockKg} kg`, highlight: true },
          ]}
          confirmLabel="Simpan"
          busy={savingEdit}
          onConfirm={commitProductEdit}
          onCancel={() => setConfirmSaveOpen(false)}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      requiredRole="FARMER"
      showTopBar={false}
      mobileFab={{ label: "Catat Panen", href: "/farmer/stocks/new" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium m-0">Stok Barang Anda</h1>
          <div className="text-sm mt-0.5" style={{ color: "var(--m3-ink-sub)" }}>
            Kelola foto, harga, lokasi, tanggal panen, dan deskripsi setiap produk
          </div>
        </div>
        <Link href="/farmer/stocks/new" className="hidden lg:inline-flex m3-btn m3-btn-filled">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Catat Panen</span>
        </Link>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
        {(
          [
            ["ALL", `Semua (${stocks.length})`],
            [
              "AVAILABLE",
              `Tersedia (${stocks.filter((s) => s.available_volume_kg > 0).length})`,
            ],
            [
              "ALLOCATED",
              `Habis (${stocks.filter((s) => s.available_volume_kg <= 0).length})`,
            ],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`m3-chip ${filter === key ? "active" : ""}`}
          >
            {filter === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {loadError ? (
        <div role="alert" className="p-5 rounded-[24px] m3-guard-red space-y-3">
          <div className="text-base font-medium">{loadError}</div>
          <button
            type="button"
            onClick={loadData}
            className="m3-btn"
            style={{ backgroundColor: "var(--m3-error-fill)", color: "var(--m3-on-error-fill)" }}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="m3-group" aria-busy="true">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="m3-group-item h-24 animate-pulse"
              style={{ backgroundColor: "var(--m3-surface-mid)" }}
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center space-y-4">
          <div className="text-lg font-medium">
            Belum ada stok pada kategori ini
          </div>
          <Link href="/farmer/stocks/new" className="m3-btn m3-btn-filled">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Catat Panen Pertama</span>
          </Link>
        </div>
      ) : (
        <div className="m3-group">
          {filtered.map((s) => {
            const refPrice = priceMap[s.commodity_slug] || 0;
            const localImg = getStockPhotoLocal(s.stock_id);
            const total = Math.max(
              1,
              s.estimated_volume_kg || s.available_volume_kg + s.allocated_volume_kg
            );
            const pct = Math.min(
              100,
              Math.round(((s.allocated_volume_kg || 0) / total) * 100)
            );

            return (
              <div
                key={s.stock_id}
                className="m3-group-item flex flex-col sm:flex-row sm:items-center gap-4"
              >
                <div
                  className="photo-tile w-20 h-20 rounded-2xl shrink-0"
                  style={{ backgroundColor: "var(--m3-surface-low)" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local or static image */}
                  <img
                    src={localImg || commodityImage(s.commodity_slug || s.commodity)}
                    alt={s.commodity}
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-medium">{s.commodity}</span>
                      {s.available_volume_kg > 0 ? (
                        <StatusBadge status="ACTIVE_IN_POOL" mode="hulu" />
                      ) : (
                        <span className="inline-flex items-center rounded-full px-3 py-1 text-sm font-medium m3-guard-red">
                          Habis
                        </span>
                      )}
                    </div>
                    {refPrice > 0 ? (
                      <span
                        className="num text-lg font-semibold"
                        style={{ color: "var(--m3-primary)" }}
                      >
                        {formatRupiah(refPrice)}/kg
                      </span>
                    ) : null}
                  </div>
                  <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    Panen {formatDateIndo(s.harvest_date)} •{" "}
                    {storageLabel(s.storage_method, "hulu")}
                  </div>
                  <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    Tersedia <strong className="num">{s.available_volume_kg} kg</strong>{" "}
                    (terpesan {s.allocated_volume_kg} dari {s.estimated_volume_kg} kg •{" "}
                    {pct}%)
                  </div>
                </div>

                <div className="flex sm:flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditor(s)}
                    className="m3-btn m3-btn-primary-tonal"
                  >
                    <Edit3 className="w-4 h-4" aria-hidden="true" />
                    <span>Atur Produk</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
