"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import {
  countActiveFilters,
  type CategoryFilter,
  type GradeFilter,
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

type PopoverKey = "cat" | "grade" | "harvest" | "price" | "dist";

interface PopoverPos {
  top: number;
  left: number;
  width: number;
}

const CAT_OPTIONS: [CategoryFilter, string, string][] = [
  ["ALL", "Semua Jenis", "Jenis"],
  ["PANGAN", "Beras & Gabah", "Beras"],
  ["PALAWIJA", "Palawija & Kacang", "Palawija"],
  ["CABAI", "Cabai & Pedas", "Cabai"],
  ["SAYUR_DAUN", "Sayur Daun", "Sayur Daun"],
  ["SAYUR", "Sayur Buah & Akar", "Sayur Buah"],
  ["UMBI", "Bawang & Umbi", "Umbi"],
  ["REMPAH", "Rempah & Bumbu", "Rempah"],
  ["BUAH", "Buah Harian", "Buah Harian"],
  ["BUAH_MUSIM", "Buah Unggulan", "Buah Unggulan"],
  ["KOPI_TEH", "Kopi & Teh", "Kopi & Teh"],
  ["KELAPA_GULA", "Kelapa & Tebu", "Kelapa & Tebu"],
  ["PERKEBUNAN", "Perkebunan Industri", "Perkebunan"],
];

const GRADE_OPTIONS: [GradeFilter, string, string][] = [
  ["ALL", "Semua Mutu", "Mutu"],
  ["GRADE_A", "Mutu A (Restoran)", "Mutu A"],
  ["GRADE_B", "Mutu B (Katering)", "Mutu B"],
  ["GRADE_CURAH", "Curah (Sambal)", "Curah"],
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

const POPOVER_TITLES: Record<PopoverKey, string> = {
  cat: "Jenis Komoditas",
  grade: "Standar Mutu",
  harvest: "Waktu Panen",
  price: "Rentang Harga per kg",
  dist: "Jarak dari Lokasi Anda",
};

export function FilterSheet({
  filters,
  totalCount,
  filteredCount,
  onChange,
  onReset,
}: FilterSheetProps) {
  const [allFiltersOpen, setAllFiltersOpen] = useState(false);
  const [activePopover, setActivePopover] = useState<PopoverKey | null>(null);
  const [popoverPos, setPopoverPos] = useState<PopoverPos | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const modalRef = useDialogFocusTrap(allFiltersOpen, () => setAllFiltersOpen(false));

  const closePopover = useCallback((restoreFocus = true) => {
    setActivePopover(null);
    setPopoverPos(null);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!activePopover) return;
    popoverRef.current?.querySelector<HTMLButtonElement>("button")?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closePopover(true);
      }
    };
    const onResize = () => closePopover(false);
    const onScroll = () => closePopover(false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
    };
  }, [activePopover, closePopover]);

  const activeCount = countActiveFilters(filters);
  const catLabel = CAT_OPTIONS.find((o) => o[0] === filters.fCat)?.[2] || "Jenis";
  const gradeLabel = GRADE_OPTIONS.find((o) => o[0] === filters.fGrade)?.[2] || "Mutu";
  const harvLabel = HARVEST_OPTIONS.find((o) => o[0] === filters.fHarvest)?.[2] || "Waktu Panen";
  const priceLabel = PRICE_OPTIONS.find((o) => o[0] === filters.fPrice)?.[2] || "Harga";
  const distLabel =
    filters.fDist === 30 ? "Jarak" : `Maks. ${filters.fDist} km`;

  const handleOpenAll = () => {
    closePopover(false);
    setAllFiltersOpen(true);
  };

  const handleTogglePopover = (
    key: PopoverKey,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (activePopover === key) {
      closePopover(true);
      return;
    }
    setAllFiltersOpen(false);
    const btn = e.currentTarget;
    triggerRef.current = btn;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(key === "cat" ? 440 : 340, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    setPopoverPos({ top: rect.bottom + 8, left, width });
    setActivePopover(key);
  };

  const renderCategoryChips = (key: PopoverKey, closeOnPick: boolean) => {
    const pick = (patch: Partial<ProductFilterState>) => {
      onChange(patch);
      if (closeOnPick) closePopover(true);
    };

    if (key === "cat") {
      return (
        <div className="flex flex-wrap gap-2">
          {CAT_OPTIONS.map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => pick({ fCat: val })}
              aria-pressed={filters.fCat === val}
              className={`m3-chip ${filters.fCat === val ? "active" : ""}`}
            >
              {filters.fCat === val ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      );
    }

    if (key === "grade") {
      return (
        <div className="flex flex-wrap gap-2">
          {GRADE_OPTIONS.map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => pick({ fGrade: val })}
              aria-pressed={filters.fGrade === val}
              className={`m3-chip ${filters.fGrade === val ? "active" : ""}`}
            >
              {filters.fGrade === val ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      );
    }

    if (key === "harvest") {
      return (
        <div className="flex flex-wrap gap-2">
          {HARVEST_OPTIONS.map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => pick({ fHarvest: val })}
              aria-pressed={filters.fHarvest === val}
              className={`m3-chip ${filters.fHarvest === val ? "active" : ""}`}
            >
              {filters.fHarvest === val ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      );
    }

    if (key === "price") {
      return (
        <div className="flex flex-wrap gap-2">
          {PRICE_OPTIONS.map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => pick({ fPrice: val })}
              aria-pressed={filters.fPrice === val}
              className={`m3-chip ${filters.fPrice === val ? "active" : ""}`}
            >
              {filters.fPrice === val ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{label}</span>
            </button>
          ))}
        </div>
      );
    }

    return (
      <div className="flex flex-wrap gap-2">
        {DIST_OPTIONS.map(([km, label]) => (
          <button
            key={km}
            type="button"
            onClick={() => pick({ fDist: km })}
            aria-pressed={filters.fDist === km}
            className={`m3-chip ${filters.fDist === km ? "active" : ""}`}
          >
            {filters.fDist === km ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
            <span>{label}</span>
          </button>
        ))}
      </div>
    );
  };

  const pillItems: { key: PopoverKey; label: string; isActive: boolean }[] = [
    { key: "cat", label: catLabel, isActive: filters.fCat !== "ALL" },
    { key: "grade", label: gradeLabel, isActive: filters.fGrade !== "ALL" },
    { key: "harvest", label: harvLabel, isActive: filters.fHarvest !== "ALL" },
    { key: "price", label: priceLabel, isActive: filters.fPrice !== "ALL" },
    { key: "dist", label: distLabel, isActive: filters.fDist !== 30 },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={handleOpenAll}
          className={`m3-chip ${activeCount > 0 ? "active" : ""}`}
          aria-haspopup="dialog"
          aria-expanded={allFiltersOpen}
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          <span>Filter{activeCount > 0 ? ` (${activeCount})` : ""}</span>
        </button>

        {pillItems.map((pill) => {
          const isOpen = activePopover === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={(e) => handleTogglePopover(pill.key, e)}
              className={`m3-chip ${pill.isActive ? "active" : ""}`}
              aria-haspopup="dialog"
              aria-expanded={isOpen}
            >
              {pill.isActive ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
              <span>{pill.label}</span>
              <ChevronDown
                className="w-4 h-4 shrink-0 transition-transform"
                style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
                aria-hidden="true"
              />
            </button>
          );
        })}

        {activeCount > 0 ? (
          <button
            type="button"
            onClick={() => {
              closePopover(false);
              onReset();
            }}
            className="m3-btn m3-btn-text"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        ) : null}
      </div>

      {/* Single-Category Floating Popover anchored below clicked pill */}
      {activePopover && popoverPos ? (
        <>
          <div
            className="fixed inset-0 z-[54]"
            aria-hidden="true"
            onClick={() => closePopover(true)}
          />
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={POPOVER_TITLES[activePopover]}
            className="m3-popover-enter fixed z-[55] p-4 rounded-[22px] space-y-3 max-h-[70vh] overflow-y-auto"
            style={{
              top: popoverPos.top,
              left: popoverPos.left,
              width: popoverPos.width,
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold">{POPOVER_TITLES[activePopover]}</div>
              <button
                type="button"
                onClick={() => closePopover(true)}
                aria-label={`Tutup filter ${POPOVER_TITLES[activePopover]}`}
                className="android-icon-btn shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {renderCategoryChips(activePopover, true)}
          </div>
        </>
      ) : null}

      {/* Unified Floating Filter Panel + Dark Backdrop (Desktop & Mobile) */}
      {allFiltersOpen ? (
        <div
          ref={modalRef}
          className="m3-scrim-enter fixed inset-0 z-[60] flex items-end lg:items-center justify-center p-0 lg:p-4"
          style={{ backgroundColor: "var(--md-scrim)" }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="filter-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAllFiltersOpen(false);
          }}
        >
          <div
            className="m3-sheet-enter w-full max-w-[540px] max-h-[86vh] overflow-y-auto rounded-t-[28px] lg:rounded-[28px] p-5 sm:p-6 space-y-5"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <div
              className="w-9 h-1 rounded-full mx-auto lg:hidden"
              style={{ backgroundColor: "var(--m3-outline)" }}
            />

            <div className="flex items-center justify-between gap-3">
              <h2 id="filter-modal-title" className="text-xl font-medium m-0">
                Filter Stok Panen
              </h2>
              <button
                type="button"
                onClick={() => setAllFiltersOpen(false)}
                aria-label="Tutup panel filter"
                className="android-icon-btn shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-5">
              {(["cat", "grade", "harvest", "price", "dist"] as PopoverKey[]).map((key) => (
                <div key={key} className="space-y-2">
                  <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
                    {POPOVER_TITLES[key]}
                  </div>
                  {renderCategoryChips(key, false)}
                </div>
              ))}

              <div className="space-y-2">
                <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
                  Urutkan Hasil
                </div>
                <div className="flex flex-wrap gap-2">
                  {SORT_OPTIONS.map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChange({ fSort: val })}
                      aria-pressed={filters.fSort === val}
                      className={`m3-chip ${filters.fSort === val ? "active" : ""}`}
                    >
                      {filters.fSort === val ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-3 pt-4"
              style={{ borderTop: "1px solid var(--m3-divider)" }}
            >
              <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                Menampilkan {filteredCount} dari {totalCount} komoditas
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onReset}
                  className="m3-btn m3-btn-text"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setAllFiltersOpen(false)}
                  className="m3-btn m3-btn-filled"
                >
                  Terapkan
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
