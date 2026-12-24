"use client";

import React, { useState } from "react";
import { Check, SlidersHorizontal, X } from "lucide-react";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import {
  countActiveFilters,
  type CategoryFilter,
  type HarvestFilter,
  type PriceRangeFilter,
  type ProductFilterState,
  type SortOption,
} from "@/lib/marketplace";

interface FilterSheetProps {
  filters: ProductFilterState;
  totalCount: number;
  filteredCount: number;
  onChange: (next: Partial<ProductFilterState>) => void;
  onReset: () => void;
}

const CAT_OPTIONS: [CategoryFilter, string, string][] = [
  ["ALL", "Semua Jenis", "Jenis Komoditas"],
  ["CABAI", "Cabai", "Cabai"],
  ["SAYUR", "Sayur Buah & Daun", "Sayur"],
  ["UMBI", "Bawang & Umbi", "Bawang & Umbi"],
];

const HARVEST_OPTIONS: [HarvestFilter, string, string][] = [
  ["ALL", "Semua Waktu", "Waktu Panen"],
  ["TODAY", "Hari Ini", "Panen Hari Ini"],
  ["TOMORROW", "Besok", "Panen Besok"],
  ["NEXT3", "2 sampai 3 Hari Lagi", "2-3 Hari Lagi"],
];

const PRICE_OPTIONS: [PriceRangeFilter, string, string][] = [
  ["ALL", "Semua Harga", "Harga"],
  ["UNDER15", "Di bawah Rp15.000", "Di bawah Rp15 rb"],
  ["MID15_25", "Rp15.000 - Rp25.000", "Rp15 - 25 rb"],
  ["OVER25", "Di atas Rp25.000", "Di atas Rp25 rb"],
];

const DIST_OPTIONS: [number, string][] = [
  [15, "Maksimal 15 km"],
  [20, "Maksimal 20 km"],
  [25, "Maksimal 25 km"],
  [30, "Radius 30 km"],
];

const SORT_OPTIONS: [SortOption, string][] = [
  ["RELEVANCE", "Paling Sesuai"],
  ["CHEAPEST", "Harga Termurah"],
  ["NEAREST", "Jarak Terdekat"],
];

export function FilterSheet({
  filters,
  totalCount,
  filteredCount,
  onChange,
  onReset,
}: FilterSheetProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const sheetRef = useDialogFocusTrap(sheetOpen, () => setSheetOpen(false));

  const activeCount = countActiveFilters(filters);
  const catLabel = CAT_OPTIONS.find((o) => o[0] === filters.fCat)?.[2] || "Jenis Komoditas";
  const harvLabel = HARVEST_OPTIONS.find((o) => o[0] === filters.fHarvest)?.[2] || "Waktu Panen";
  const priceLabel = PRICE_OPTIONS.find((o) => o[0] === filters.fPrice)?.[2] || "Harga";
  const distLabel =
    filters.fDist === 30 ? "Jarak (30 km)" : `Maksimal ${filters.fDist} km`;

  const handleOpen = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSheetOpen(true);
    } else {
      setDrawerOpen((v) => !v);
    }
  };

  const renderControls = (inSheet: boolean) => (
    <div className="space-y-5">
      {inSheet ? (
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-medium m-0">Filter Stok Panen</h3>
          <button
            type="button"
            onClick={onReset}
            className="m3-btn m3-btn-text"
            style={{ minHeight: 40 }}
          >
            Reset Semua
          </button>
        </div>
      ) : null}

      <div className="space-y-2">
        <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
          Jenis Komoditas
        </div>
        <div className="flex flex-wrap gap-2">
          {CAT_OPTIONS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ fCat: key })}
              aria-pressed={filters.fCat === key}
              className={`m3-chip ${filters.fCat === key ? "active" : ""}`}
            >
              {filters.fCat === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
          Waktu Panen
        </div>
        <div className="flex flex-wrap gap-2">
          {HARVEST_OPTIONS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ fHarvest: key })}
              aria-pressed={filters.fHarvest === key}
              className={`m3-chip ${filters.fHarvest === key ? "active" : ""}`}
            >
              {filters.fHarvest === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
          Rentang Harga per kg
        </div>
        <div className="flex flex-wrap gap-2">
          {PRICE_OPTIONS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ fPrice: key })}
              aria-pressed={filters.fPrice === key}
              className={`m3-chip ${filters.fPrice === key ? "active" : ""}`}
            >
              {filters.fPrice === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
          Jarak dari Lokasi Anda
        </div>
        <div className="flex flex-wrap gap-2">
          {DIST_OPTIONS.map(([km, label]) => (
            <button
              key={km}
              type="button"
              onClick={() => onChange({ fDist: km })}
              aria-pressed={filters.fDist === km}
              className={`m3-chip ${filters.fDist === km ? "active" : ""}`}
            >
              {filters.fDist === km ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
          Urutkan Hasil
        </div>
        <div className="flex flex-wrap gap-2">
          {SORT_OPTIONS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ fSort: key })}
              aria-pressed={filters.fSort === key}
              className={`m3-chip ${filters.fSort === key ? "active" : ""}`}
            >
              {filters.fSort === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {inSheet ? (
        <button
          type="button"
          onClick={() => setSheetOpen(false)}
          className="m3-btn m3-btn-filled w-full"
        >
          Tampilkan {filteredCount} Komoditas
        </button>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={handleOpen}
          className={`m3-chip ${activeCount > 0 ? "active" : ""}`}
          aria-expanded={drawerOpen || sheetOpen}
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          <span>Filter{activeCount > 0 ? ` (${activeCount})` : ""}</span>
        </button>

        <button
          type="button"
          onClick={handleOpen}
          className={`m3-chip ${filters.fCat !== "ALL" ? "active" : ""}`}
        >
          {filters.fCat !== "ALL" ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
          <span>{catLabel}</span>
        </button>

        <button
          type="button"
          onClick={handleOpen}
          className={`m3-chip ${filters.fHarvest !== "ALL" ? "active" : ""}`}
        >
          {filters.fHarvest !== "ALL" ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
          <span>{harvLabel}</span>
        </button>

        <button
          type="button"
          onClick={handleOpen}
          className={`m3-chip ${filters.fPrice !== "ALL" ? "active" : ""}`}
        >
          {filters.fPrice !== "ALL" ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
          <span>{priceLabel}</span>
        </button>

        <button
          type="button"
          onClick={handleOpen}
          className={`m3-chip ${filters.fDist !== 30 ? "active" : ""}`}
        >
          {filters.fDist !== 30 ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
          <span>{distLabel}</span>
        </button>

        {activeCount > 0 || filters.query.trim() ? (
          <button
            type="button"
            onClick={onReset}
            className="m3-btn m3-btn-text"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        ) : null}
      </div>

      {/* Desktop Collapsible Filter Drawer */}
      {drawerOpen ? (
        <div
          className="hidden lg:block p-5 rounded-[24px] space-y-4"
          style={{
            backgroundColor: "var(--m3-surface)",
            border: "1px solid var(--m3-divider)",
          }}
        >
          {renderControls(false)}
          <div
            className="flex items-center justify-between pt-3"
            style={{ borderTop: "1px solid var(--m3-divider)" }}
          >
            <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
              Menampilkan {filteredCount} dari {totalCount} komoditas
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onReset}
                className="m3-btn m3-btn-text"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="m3-btn m3-btn-filled"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile M3 Modal Bottom Sheet */}
      {sheetOpen ? (
        <div
          ref={sheetRef}
          className="fixed inset-0 z-[60] flex items-end justify-center lg:hidden"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.48)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Filter Stok Panen"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSheetOpen(false);
          }}
        >
          <div
            className="w-full max-w-[480px] max-h-[86vh] overflow-y-auto p-5 pb-7 space-y-4 rounded-t-[28px]"
            style={{
              backgroundColor: "var(--m3-surface)",
              color: "var(--m3-ink)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <div
              className="w-9 h-1 rounded-full mx-auto"
              style={{ backgroundColor: "var(--m3-outline)" }}
            />
            {renderControls(true)}
          </div>
        </div>
      ) : null}
    </div>
  );
}
