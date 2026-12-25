"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  Edit3,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RegionSelector } from "@/components/RegionSelector";
import {
  StatusBadge,
  categoryLabel,
  commodityImage,
  formatDateIndo,
  storageLabel,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import {
  farmerApi,
  formatRupiah,
  mediaApi,
  publicApi,
  resolveMediaUrl,
} from "@/lib/api";
import {
  compressEvidenceBlob,
  getStockPhotoLocal,
  saveStockPhotoLocal,
} from "@/lib/activity";
import {
  JABAR_CATEGORIES,
  inferCommodityCategory,
  isValidCategory,
  type CategoryFilter,
} from "@/lib/marketplace";
import { normalizeRegency } from "@/lib/regions";
import type {
  Commodity,
  CommodityCategory,
  FarmerStock,
  LatestBenchmarkSummary,
  StorageMethod,
} from "@/types/api";

export default function FarmerStocksPage() {
  const { user } = useAuth();
  const { products, saveProductOverride, refreshCatalog } = useMarketplace();
  const { showSnack } = useTheme();

  const [stocks, setStocks] = useState<FarmerStock[]>([]);
  const [priceMap, setPriceMap] = useState<Record<string, number>>({});
  const [catMap, setCatMap] = useState<Record<string, CommodityCategory>>({});
  const [filter, setFilter] = useState<"ALL" | "AVAILABLE" | "ALLOCATED">("ALL");
  const [catFilter, setCatFilter] = useState<CategoryFilter>("ALL");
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
  const [deletingStock, setDeletingStock] = useState<FarmerStock | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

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
      const [sRes, bRes, cRes] = await Promise.all([
        farmerApi.listStocks(1, 50),
        publicApi.benchmarks("jawa_barat"),
        publicApi.commodities().catch(() => null),
      ]);
      setStocks(sRes.data || []);
      const map: Record<string, number> = {};
      (bRes.data || []).forEach((b: LatestBenchmarkSummary) => {
        map[b.commodity_slug] = b.producer_price_per_kg;
      });
      setPriceMap(map);
      if (cRes?.data?.length) {
        const cMap: Record<string, CommodityCategory> = {};
        cRes.data.forEach((c: Commodity) => {
          cMap[c.commodity_slug] = isValidCategory(c.category)
            ? c.category
            : inferCommodityCategory(c.commodity_slug);
        });
        setCatMap(cMap);
      }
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
      const compressed = await compressEvidenceBlob(file);
      let finalUrl = compressed.dataUrl;
      try {
        const uploaded = await mediaApi.uploadEvidence(
          compressed.blob,
          "stock",
          compressed.filename
        );
        if (uploaded.data?.url) {
          finalUrl = uploaded.data.url;
        }
      } catch {
        // Fallback to compressed WebP dataURL if offline
      }
      setEdImg(finalUrl);
      saveStockPhotoLocal(editingStock.stock_id, resolveMediaUrl(finalUrl) || finalUrl);
      showSnack(
        `Foto produk baru berhasil dikompres (${Math.max(1, Math.round(compressed.sizeBytes / 1024))} KB)`
      );
    } catch (err) {
      showSnack(err instanceof Error ? err.message : "Gagal memproses foto");
    }
  };

  const executeDeleteStock = async () => {
    if (!deletingStock) return;
    setDeletingBusy(true);
    setLoadError(null);
    try {
      await farmerApi.deleteStock(deletingStock.stock_id);
      const deletedName = deletingStock.title || deletingStock.commodity;
      setDeletingStock(null);
      showSnack(`Produk "${deletedName}" berhasil dihapus`);
      await Promise.all([loadData(), refreshCatalog()]);
    } catch (err) {
      setDeletingStock(null);
      setLoadError(
        err instanceof Error
          ? err.message.replace(/^\[[A-Z0-9_]+\]\s*/, "")
          : "Gagal menghapus produk."
      );
    } finally {
      setDeletingBusy(false);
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

  const stockCategory = (s: FarmerStock): CommodityCategory =>
    catMap[s.commodity_slug] || inferCommodityCategory(s.commodity_slug || s.commodity);

  const sorted = [...stocks].sort((a, b) => {
    const aAvail = a.available_volume_kg > 0 ? 1 : 0;
    const bAvail = b.available_volume_kg > 0 ? 1 : 0;
    if (aAvail !== bAvail) return bAvail - aAvail;
    return b.harvest_date.localeCompare(a.harvest_date);
  });

  const filtered = sorted.filter((s) => {
    if (filter === "AVAILABLE" && s.available_volume_kg <= 0) return false;
    if (filter === "ALLOCATED" && s.available_volume_kg > 0) return false;
    if (catFilter !== "ALL" && stockCategory(s) !== catFilter) return false;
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
            className="m3-btn m3-btn-tonal m3-btn-sm"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Stok</span>
          </button>
          <Link href="/farmer/stocks/new" className="m3-btn m3-btn-tonal m3-btn-sm">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Catat Panen Baru</span>
          </Link>
        </div>

        <div className="max-w-2xl space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="m3-page-title">Atur Detail Produk</h1>
            <span
              className="font-display text-xs font-bold px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: "var(--md-sys-color-secondary-container)",
                color: "var(--md-sys-color-on-secondary-container)",
              }}
            >
              {categoryLabel(stockCategory(editingStock))}
            </span>
          </div>
          <p className="m3-page-subtitle">
            Perubahan yang kamu simpan langsung tampil di katalog pembeli.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setConfirmSaveOpen(true);
          }}
          className="m3-view-enter max-w-2xl tonal-card space-y-5"
        >
          <div
            className="p-4 rounded-[18px] flex flex-wrap items-center justify-between gap-4"
            style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="photo-tile w-20 h-20 rounded-2xl shrink-0"
                style={{ backgroundColor: "var(--md-sys-color-surface-container-high)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- product photo preview */}
                <img
                  src={
                    resolveMediaUrl(edImg) ||
                    commodityImage(editingStock.commodity_slug)
                  }
                  alt={edName}
                />
              </div>
              <div>
                <div className="font-display text-sm font-bold">Foto Produk</div>
                <div
                  className="text-xs mt-0.5"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Otomatis dikompres WebP agar ringan di sinyal lemah
                </div>
              </div>
            </div>
            <label className="m3-btn m3-btn-tonal m3-btn-sm cursor-pointer">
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
            <label htmlFor="edName" className="m3-label">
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
              <label htmlFor="edPrice" className="m3-label">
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
              <label htmlFor="edStock" className="m3-label">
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
              <label htmlFor="edMin" className="m3-label">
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

          <div className="space-y-4">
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
                <label htmlFor="edHarvestDate" className="m3-label">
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
                <label htmlFor="edStorage" className="m3-label">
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
          <h1 className="m3-page-title">Stok Barang Kamu</h1>
          <p className="m3-page-subtitle">
            Atur foto, harga, lokasi, jadwal panen, dan stok jualan kamu
          </p>
        </div>
        <Link href="/farmer/stocks/new" className="hidden lg:inline-flex m3-btn m3-btn-filled">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Catat Panen</span>
        </Link>
      </div>

      <div className="space-y-2">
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

        {/* Filter Kategori BPS Jabar */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
          <button
            type="button"
            aria-pressed={catFilter === "ALL"}
            onClick={() => setCatFilter("ALL")}
            className={`m3-chip ${catFilter === "ALL" ? "active" : ""}`}
          >
            {catFilter === "ALL" ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
            <span>Semua Kategori</span>
          </button>
          {JABAR_CATEGORIES.map((cat) => {
            const count = stocks.filter((s) => stockCategory(s) === cat.code).length;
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
                  {cat.label}
                  {count > 0 ? ` (${count})` : ""}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {loadError ? (
        <div role="alert" className="p-4 rounded-[22px] m3-guard-red flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-medium">{loadError}</div>
          <button
            type="button"
            onClick={loadData}
            className="m3-btn m3-btn-sm"
            style={{
              backgroundColor: "var(--md-sys-color-error)",
              color: "var(--md-sys-color-on-error)",
            }}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="tonal-card h-28 animate-pulse"
              style={{ backgroundColor: "var(--md-sys-color-surface-container-low)" }}
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="tonal-card py-14 text-center space-y-4">
          <div className="font-display text-lg font-extrabold">
            Belum ada stok pada kategori ini
          </div>
          <Link href="/farmer/stocks/new" className="m3-btn m3-btn-filled">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Catat Panen Pertama</span>
          </Link>
        </div>
      ) : (
        <div className="m3-stagger space-y-3">
          {filtered.map((s) => {
            const displayPrice = s.price_per_kg || priceMap[s.commodity_slug] || 0;
            const localImg = getStockPhotoLocal(s.stock_id);
            const displayImg =
              resolveMediaUrl(s.image_url) ||
              localImg ||
              commodityImage(s.commodity_slug || s.commodity);
            const total = Math.max(
              1,
              s.estimated_volume_kg || s.available_volume_kg + s.allocated_volume_kg
            );
            const pct = Math.min(
              100,
              Math.round(((s.allocated_volume_kg || 0) / total) * 100)
            );
            const isAvailable = s.available_volume_kg > 0;

            return (
              <article
                key={s.stock_id}
                className="tonal-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Left: Photo + Structured Metadata + Visual Stock Bar */}
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div
                    className="photo-tile w-20 h-20 rounded-[18px] shrink-0"
                    style={{
                      backgroundColor: "var(--md-sys-color-surface-container)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- product photo */}
                    <img src={displayImg} alt={s.title || s.commodity} />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[17px] font-extrabold m-0 truncate">
                        {s.title || s.commodity}
                      </h2>
                      <span
                        className="font-display text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: "var(--md-sys-color-secondary-container)",
                          color: "var(--md-sys-color-on-secondary-container)",
                        }}
                      >
                        {categoryLabel(stockCategory(s))}
                      </span>
                      {isAvailable ? (
                        <StatusBadge status="ACTIVE_IN_POOL" mode="hulu" />
                      ) : (
                        <span className="inline-flex items-center rounded-full px-3 py-0.5 font-display text-xs font-bold m3-guard-red">
                          Habis
                        </span>
                      )}
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Panen {formatDateIndo(s.harvest_date)}</span>
                      </span>
                      <span
                        className="px-2.5 py-0.5 rounded-full font-medium"
                        style={{
                          backgroundColor: "var(--md-sys-color-surface-container-high)",
                        }}
                      >
                        {storageLabel(s.storage_method, "hulu")}
                      </span>
                    </div>

                    {/* Visual Stock Progress Bar */}
                    <div className="max-w-md space-y-1 pt-0.5">
                      <div className="flex items-center justify-between gap-2 text-xs num">
                        <span style={{ color: "var(--md-sys-color-on-surface)" }}>
                          Tersedia <strong>{s.available_volume_kg} kg</strong>
                        </span>
                        <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                          Terpesan {s.allocated_volume_kg} / {total} kg ({pct}%)
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full rounded-full overflow-hidden"
                        style={{
                          backgroundColor:
                            "var(--md-sys-color-surface-container-highest)",
                        }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: isAvailable
                              ? "var(--md-sys-color-primary)"
                              : "var(--md-sys-color-error)",
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Aligned Price + Action Pair (Atur Produk & Hapus) */}
                <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-3 pt-3 md:pt-0 shrink-0 border-t md:border-t-0" style={{ borderColor: "color-mix(in srgb, var(--md-sys-color-outline-variant) 40%, transparent)" }}>
                  {displayPrice > 0 ? (
                    <div className="md:text-right num">
                      <span
                        className="font-display text-lg font-extrabold"
                        style={{ color: "var(--md-sys-color-primary)" }}
                      >
                        {formatRupiah(displayPrice)}
                      </span>
                      <span
                        className="text-xs font-medium ml-0.5"
                        style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                      >
                        /kg
                      </span>
                    </div>
                  ) : null}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditor(s)}
                      className="m3-btn m3-btn-tonal m3-btn-sm"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Atur Produk</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingStock(s)}
                      aria-label={`Hapus ${s.title || s.commodity}`}
                      className="m3-btn m3-btn-danger-text m3-btn-sm"
                      style={{ padding: "0 12px" }}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span className="hidden sm:inline">Hapus</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingStock)}
        title="Hapus Produk dari Stok?"
        description="Produk akan dihapus dari katalog pembeli. Produk dengan pesanan aktif tidak dapat dihapus."
        items={
          deletingStock
            ? [
                {
                  label: "Produk",
                  value: deletingStock.title || deletingStock.commodity,
                },
                {
                  label: "Tanggal Panen",
                  value: formatDateIndo(deletingStock.harvest_date),
                },
                {
                  label: "Sisa Stok",
                  value: `${deletingStock.available_volume_kg} kg`,
                  highlight: true,
                },
              ]
            : []
        }
        confirmLabel="Ya, Hapus Produk"
        tone="danger"
        busy={deletingBusy}
        onConfirm={executeDeleteStock}
        onCancel={() => setDeletingStock(null)}
      />
    </AppShell>
  );
}
