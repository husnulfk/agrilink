"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Camera, Check, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FarmerMarketingAgentCard } from "@/components/farmer/FarmerMarketingAgentCard";
import { RegionSelector } from "@/components/RegionSelector";
import { categoryLabel, commodityImage } from "@/components/StatusBadges";
import { formatRupiah, resolveMediaUrl } from "@/lib/api";
import type { CommodityCategory, FarmerStock, StorageMethod } from "@/types/api";

interface FarmerStockEditViewProps {
  stock: FarmerStock;
  category: CommodityCategory;
  edName: string;
  edPrice: number;
  edStockKg: number;
  edMinOrder: number;
  edRegency: string;
  edDistrict: string;
  edHarvestDate: string;
  edStorageMethod: StorageMethod;
  edDesc: string;
  edImg: string;
  confirmSaveOpen: boolean;
  savingEdit: boolean;
  onBack: () => void;
  onPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onNameChange: (v: string) => void;
  onPriceChange: (v: number) => void;
  onStockKgChange: (v: number) => void;
  onMinOrderChange: (v: number) => void;
  onRegionChange: (next: { regency: string; district: string }) => void;
  onHarvestDateChange: (v: string) => void;
  onStorageChange: (v: StorageMethod) => void;
  onDescChange: (v: string) => void;
  onOpenSave: () => void;
  onConfirmSave: () => void;
  onCancelSave: () => void;
}

export function FarmerStockEditView({
  stock,
  category,
  edName,
  edPrice,
  edStockKg,
  edMinOrder,
  edRegency,
  edDistrict,
  edHarvestDate,
  edStorageMethod,
  edDesc,
  edImg,
  confirmSaveOpen,
  savingEdit,
  onBack,
  onPhotoUpload,
  onNameChange,
  onPriceChange,
  onStockKgChange,
  onMinOrderChange,
  onRegionChange,
  onHarvestDateChange,
  onStorageChange,
  onDescChange,
  onOpenSave,
  onConfirmSave,
  onCancelSave,
}: FarmerStockEditViewProps) {
  const editMobileDock = (
    <div className="flex items-center gap-3">
      <button type="button" onClick={onBack} className="m3-btn m3-btn-outlined">
        Batal
      </button>
      <button type="button" onClick={onOpenSave} className="m3-btn m3-btn-filled flex-1">
        <Check className="w-4 h-4" aria-hidden="true" />
        <span>Simpan Perubahan</span>
      </button>
    </div>
  );

  return (
    <AppShell requiredRole="FARMER" showTopBar={false} mobileBottomBar={editMobileDock}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="m3-btn m3-btn-tonal m3-btn-sm">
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
          <span className="font-display text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]">
            {categoryLabel(category)}
          </span>
        </div>
        <p className="m3-page-subtitle">Perubahan yang kamu simpan langsung tampil di katalog pembeli.</p>
      </div>

      <div className="max-w-2xl">
        <FarmerMarketingAgentCard
          commodity={stock.commodity}
          volumeKg={Math.max(10, edStockKg)}
          harvestDate={edHarvestDate}
          location={`${edDistrict}, ${edRegency}`}
          qualityGrade={stock.quality_grade}
          storageMethod={edStorageMethod}
          photoDataUrl={edImg}
          onApplyMarketing={(bundle) => {
            onNameChange(bundle.catalog_title);
            onPriceChange(bundle.recommended_price_per_kg);
            onDescChange(bundle.catalog_description);
          }}
        />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onOpenSave();
        }}
        className="m3-view-enter max-w-2xl tonal-card space-y-5 pb-6"
      >
        <div className="p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4 bg-[var(--md-sys-color-surface-container)]">
          <div className="flex items-center gap-4">
            <div className="photo-tile w-20 h-20 rounded-2xl shrink-0 bg-[var(--md-sys-color-surface-container-high)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- product photo preview */}
              <img src={resolveMediaUrl(edImg) || commodityImage(stock.commodity_slug)} alt={edName} />
            </div>
            <div>
              <div className="font-display text-sm font-bold">Foto Produk</div>
              <div className="text-xs mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">
                Otomatis dikompres WebP agar ringan di sinyal lemah
              </div>
            </div>
          </div>
          <label className="m3-btn m3-btn-tonal m3-btn-sm cursor-pointer">
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>Ganti Foto</span>
            <input type="file" accept="image/*" capture="environment" onChange={onPhotoUpload} className="sr-only" />
          </label>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="edName" className="m3-label">Nama Produk</label>
          <input id="edName" type="text" required value={edName} onChange={(e) => onNameChange(e.target.value)} className="m3-input w-full" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="edPrice" className="m3-label">Harga per kg (Rp)</label>
            <input id="edPrice" type="number" step="500" min="1000" required value={edPrice} onChange={(e) => onPriceChange(Number(e.target.value))} className="m3-input num w-full" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edStock" className="m3-label">Stok Tersedia (kg)</label>
            <input id="edStock" type="number" min="0" required value={edStockKg} onChange={(e) => onStockKgChange(Number(e.target.value))} className="m3-input num w-full" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edMin" className="m3-label">Minimal Order (kg)</label>
            <input id="edMin" type="number" min="5" required value={edMinOrder} onChange={(e) => onMinOrderChange(Number(e.target.value))} className="m3-input num w-full" />
          </div>
        </div>

        <div className="space-y-4">
          <RegionSelector idPrefix="ed-stock" regency={edRegency} district={edDistrict} onChange={onRegionChange} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="edHarvestDate" className="m3-label">Tanggal Panen</label>
              <input id="edHarvestDate" type="date" required value={edHarvestDate} onChange={(e) => onHarvestDateChange(e.target.value)} className="m3-input w-full" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edStorage" className="m3-label">Metode Penyimpanan</label>
              <select id="edStorage" value={edStorageMethod} onChange={(e) => onStorageChange(e.target.value as StorageMethod)} className="m3-input w-full">
                <option value="ROOM_TEMP">Suhu Ruang (segar 4 hari)</option>
                <option value="VENTILATED_SHADE">Teduh Berventilasi (segar 7 hari)</option>
                <option value="COLD_STORAGE">Ruang Pendingin (segar 10-12 hari)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="edDesc" className="text-sm font-medium block text-[var(--m3-ink-sub)]">Deskripsi Produk</label>
          <textarea
            id="edDesc"
            rows={4}
            required
            value={edDesc}
            onChange={(e) => onDescChange(e.target.value)}
            className="m3-input w-full py-3 min-h-[112px] leading-normal [field-sizing:content]"
          />
        </div>

        <div className="hidden lg:flex flex-wrap gap-3 pt-2">
          <button type="submit" className="m3-btn m3-btn-filled">
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Simpan Perubahan</span>
          </button>
          <button type="button" onClick={onBack} className="m3-btn m3-btn-outlined">Batal</button>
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
        onConfirm={onConfirmSave}
        onCancel={onCancelSave}
      />
    </AppShell>
  );
}
