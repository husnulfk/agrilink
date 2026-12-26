"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FilterSheet } from "@/components/FilterSheet";
import { ProductCard } from "@/components/ProductCard";
import type { MarketplaceProduct, ProductFilterState } from "@/lib/marketplace";

interface BuyerShopViewProps {
  orderCount: number;
  shopHeading: string;
  activeQuery: string;
  searchSuggestion: string | null;
  combinedFilters: ProductFilterState;
  totalCount: number;
  visibleProducts: MarketplaceProduct[];
  onFilterChange: (next: Partial<ProductFilterState>) => void;
  onResetFilters: () => void;
  onResetAll: () => void;
  onApplySuggestion: (term: string) => void;
  onSelectProduct: (p: MarketplaceProduct) => void;
}

export function BuyerShopView({
  orderCount,
  shopHeading,
  activeQuery,
  searchSuggestion,
  combinedFilters,
  totalCount,
  visibleProducts,
  onFilterChange,
  onResetFilters,
  onResetAll,
  onApplySuggestion,
  onSelectProduct,
}: BuyerShopViewProps) {
  return (
    <AppShell requiredRole="BUYER_OR_PUBLIC" badgeCount={orderCount} showTopBar={true}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="m3-btn m3-btn-tonal m3-btn-sm">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>
        <div className="flex items-center gap-1.5">
          {([["NEAREST", "Terdekat"], ["CHEAPEST", "Termurah"]] as const).map(([key, label]) => {
            const active = combinedFilters.fSort === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onFilterChange({ fSort: key })}
                aria-pressed={active}
                className={`m3-chip ${active ? "active" : ""}`}
              >
                {active ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : null}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h1 className="m3-page-title">{shopHeading}</h1>
        <p className="m3-page-subtitle">
          Ada {visibleProducts.length} dari {totalCount} hasil panen petani Jabar buat kamu
        </p>
        {activeQuery && searchSuggestion ? (
          <div className="mt-2 inline-flex flex-wrap items-center gap-1.5 text-sm">
            <span className="text-[var(--md-sys-color-on-surface-variant)]">Mungkin maksud Anda:</span>
            <button
              type="button"
              onClick={() => onApplySuggestion(searchSuggestion)}
              className="m3-chip active cursor-pointer font-display font-bold"
            >
              {searchSuggestion}
            </button>
          </div>
        ) : null}
      </div>

      <div className="rounded-3xl p-3.5 bg-[var(--md-sys-color-surface-container-low)]">
        <FilterSheet
          filters={combinedFilters}
          totalCount={totalCount}
          filteredCount={visibleProducts.length}
          onChange={onFilterChange}
          onReset={onResetFilters}
        />
      </div>

      {visibleProducts.length === 0 ? (
        <div className="tonal-card py-12 text-center space-y-3">
          <div className="font-display text-lg font-extrabold">
            {activeQuery ? `Tidak ada hasil untuk "${activeQuery}"` : "Komoditas tidak ditemukan"}
          </div>
          <p className="text-sm m-0 text-[var(--md-sys-color-on-surface-variant)]">
            {activeQuery && searchSuggestion ? (
              <>
                Mungkin maksud Anda:{" "}
                <button
                  type="button"
                  onClick={() => onApplySuggestion(searchSuggestion)}
                  className="bg-transparent border-none p-0 font-display font-extrabold underline underline-offset-2 cursor-pointer text-[var(--md-sys-color-primary)]"
                >
                  {searchSuggestion}
                </button>
                ?
              </>
            ) : (
              "Coba ubah filter kategori, standar mutu, atau kata pencarian Anda."
            )}
          </p>
          <button type="button" onClick={onResetAll} className="m3-btn m3-btn-filled">
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="m3-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleProducts.map((p) => (
            <ProductCard key={p.stockId || p.slug} product={p} onSelect={onSelectProduct} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
