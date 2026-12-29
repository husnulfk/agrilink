"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Plus, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FarmerStockCard } from "@/components/farmer/FarmerStockCard";
import { FarmerStockEditView } from "@/components/farmer/FarmerStockEditView";
import {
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
        `Hasil panen segar ${s.commodity} langsung dari kebun petani.`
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

  const ownedCategories = JABAR_CATEGORIES
    .map((cat) => ({
      ...cat,
      count: stocks.filter((s) => stockCategory(s) === cat.code).length,
    }))
    .filter((cat) => cat.count > 0);
  const activeCatFilter =
    catFilter !== "ALL" && ownedCategories.some((c) => c.code === catFilter)
      ? catFilter
      : "ALL";

  const filtered = sorted.filter((s) => {
    if (filter === "AVAILABLE" && s.available_volume_kg <= 0) return false;
    if (filter === "ALLOCATED" && s.available_volume_kg > 0) return false;
    if (activeCatFilter !== "ALL" && stockCategory(s) !== activeCatFilter) return false;
    return true;
  });

  // VIEW 3D: ATUR DETAIL PRODUK (Opsi B local override)
  if (editingStock) {
    return (
      <FarmerStockEditView
        stock={editingStock}
        category={stockCategory(editingStock)}
        edName={edName}
        edPrice={edPrice}
        edStockKg={edStockKg}
        edMinOrder={edMinOrder}
        edRegency={edRegency}
        edDistrict={edDistrict}
        edHarvestDate={edHarvestDate}
        edStorageMethod={edStorageMethod}
        edDesc={edDesc}
        edImg={edImg || commodityImage(editingStock.commodity_slug)}
        confirmSaveOpen={confirmSaveOpen}
        savingEdit={savingEdit}
        onBack={() => setEditingStock(null)}
        onPhotoUpload={handlePhotoUpload}
        onNameChange={setEdName}
        onPriceChange={setEdPrice}
        onStockKgChange={setEdStockKg}
        onMinOrderChange={setEdMinOrder}
        onRegionChange={(next) => {
          setEdRegency(next.regency);
          setEdDistrict(next.district);
        }}
        onHarvestDateChange={setEdHarvestDate}
        onStorageChange={setEdStorageMethod}
        onDescChange={setEdDesc}
        onOpenSave={() => setConfirmSaveOpen(true)}
        onConfirmSave={commitProductEdit}
        onCancelSave={() => setConfirmSaveOpen(false)}
      />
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

      <div className="flex flex-wrap items-center justify-between gap-2.5">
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
              className={`m3-chip num ${filter === key ? "active" : ""}`}
            >
              {filter === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>

        {ownedCategories.length > 1 ? (
          <select
            value={activeCatFilter}
            onChange={(e) => setCatFilter(e.target.value as CategoryFilter)}
            aria-label="Filter kategori produk"
            className="m3-input num w-auto max-w-full min-h-11 md:min-h-9 py-2 md:py-1.5 pl-4 pr-10 rounded-full font-display text-base md:text-sm font-bold cursor-pointer shrink-0"
          >
            <option value="ALL">Semua Kategori</option>
            {ownedCategories.map((cat) => (
              <option key={cat.code} value={cat.code}>
                {cat.label} ({cat.count})
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {loadError ? (
        <div role="alert" className="p-4 rounded-2xl m3-guard-red flex flex-wrap items-center justify-between gap-3">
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
        <div className="tonal-card py-10 px-5 text-center space-y-3">
          {stocks.length === 0 ? (
            <>
              <div className="font-display text-lg font-extrabold">
                Belum ada stok panen
              </div>
              <p
                className="text-sm m-0 max-w-sm mx-auto"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Mulai catat hasil panen pertama kamu agar bisa dipesan pembeli.
              </p>
              <div className="pt-1">
                <Link href="/farmer/stocks/new" className="m3-btn m3-btn-filled">
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Catat Panen Pertama</span>
                </Link>
              </div>
            </>
          ) : activeCatFilter !== "ALL" ? (
            <>
              <div className="font-display text-lg font-extrabold">
                Tidak ada stok di kategori ini
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setCatFilter("ALL")}
                  className="m3-btn m3-btn-outlined"
                >
                  Reset Filter
                </button>
              </div>
            </>
          ) : filter === "ALLOCATED" ? (
            <>
              <div className="font-display text-lg font-extrabold">
                Tidak ada stok yang habis
              </div>
              <p
                className="text-sm m-0 max-w-sm mx-auto"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Semua produk kamu masih tersedia untuk pembeli.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setFilter("AVAILABLE")}
                  className="m3-btn m3-btn-outlined"
                >
                  Lihat Stok Tersedia
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="font-display text-lg font-extrabold">
                Semua stok sedang habis
              </div>
              <p
                className="text-sm m-0 max-w-sm mx-auto"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Catat panen baru atau perbarui jumlah stok yang sudah habis.
              </p>
              <div className="pt-1">
                <Link href="/farmer/stocks/new" className="m3-btn m3-btn-filled">
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Catat Panen Baru</span>
                </Link>
              </div>
            </>
          )}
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
            return (
              <FarmerStockCard
                key={s.stock_id}
                stock={s}
                category={stockCategory(s)}
                displayImg={displayImg}
                displayPrice={displayPrice}
                onEdit={openEditor}
                onDelete={setDeletingStock}
              />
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
