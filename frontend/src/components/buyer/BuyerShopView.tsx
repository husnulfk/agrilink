"use client";

import React, { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Sparkles, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FilterSheet } from "@/components/FilterSheet";
import { ProductCard } from "@/components/ProductCard";
import { useAIAssistant } from "@/context/AIAssistantContext";
import type { MarketplaceProduct, ProductFilterState } from "@/lib/marketplace";

interface BuyerShopViewProps {
  orderCount: number;
  shopHeading: string;
  activeQuery: string;
  searchSuggestion: string | null;
  combinedFilters: ProductFilterState;
  totalCount: number;
  allProducts?: MarketplaceProduct[];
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
  allProducts,
  visibleProducts,
  onFilterChange,
  onResetFilters,
  onResetAll,
  onApplySuggestion,
  onSelectProduct,
}: BuyerShopViewProps) {
  const {
    recommendedPicks,
    aiShowcase,
    clearAIShowcase,
    dismissPicksHighlight,
    hoveredStockId,
    setHoveredStockId,
  } = useAIAssistant();

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const isShowcaseActive = Boolean(aiShowcase && aiShowcase.productIds.length > 0);

  // Build ordered product grid + rank badges (#1..#N) for either curated AI showcase or pinned catalog search
  const { orderedProducts, rankByKey, pinnedCount } = useMemo(() => {
    const rankMap = new Map<string, number>();

    if (aiShowcase && aiShowcase.productIds.length > 0) {
      const pool = allProducts && allProducts.length > 0 ? allProducts : visibleProducts;
      const curated: MarketplaceProduct[] = [];
      const seenKeys = new Set<string>();
      for (const rawId of aiShowcase.productIds) {
        const match =
          pool.find((p) => p.stockId === rawId) ||
          pool.find((p) => p.slug === rawId);
        if (!match) continue;
        const key = match.stockId || match.slug;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        const rank = curated.length + 1;
        rankMap.set(key, rank);
        curated.push(match);
      }
      return {
        orderedProducts: curated,
        rankByKey: rankMap,
        pinnedCount: curated.length,
      };
    }

    if (!recommendedPicks.length) {
      return { orderedProducts: visibleProducts, rankByKey: rankMap, pinnedCount: 0 };
    }

    const matchRank = (p: MarketplaceProduct): number | undefined => {
      for (let i = 0; i < recommendedPicks.length; i++) {
        const rec = recommendedPicks[i];
        if (rec.stock_id && p.stockId && rec.stock_id === p.stockId) {
          return i + 1;
        }
        if (
          rec.farmer_id &&
          p.farmerId === rec.farmer_id &&
          (!rec.commodity_slug || rec.commodity_slug === p.slug)
        ) {
          return i + 1;
        }
      }
      return undefined;
    };

    const pinned: { product: MarketplaceProduct; rank: number }[] = [];
    const rest: MarketplaceProduct[] = [];

    for (const p of visibleProducts) {
      const key = p.stockId || p.slug;
      const r = matchRank(p);
      if (r !== undefined) {
        rankMap.set(key, r);
        pinned.push({ product: p, rank: r });
      } else {
        rest.push(p);
      }
    }

    pinned.sort((a, b) => a.rank - b.rank);
    return {
      orderedProducts: [...pinned.map((x) => x.product), ...rest],
      rankByKey: rankMap,
      pinnedCount: pinned.length,
    };
  }, [aiShowcase, allProducts, visibleProducts, recommendedPicks]);

  const effectiveHeading = isShowcaseActive
    ? aiShowcase!.title
    : shopHeading;
  const effectiveSubtitle = isShowcaseActive
    ? `Menampilkan ${orderedProducts.length} produk rekomendasi AI sesuai kebutuhanmu`
    : `Ada ${visibleProducts.length} dari ${totalCount} hasil panen petani Jabar buat kamu`;

  // Smoothly scroll matching product card into view when user hovers a candidate in the right AI panel
  useEffect(() => {
    if (!hoveredStockId) return;
    const el = cardRefs.current[hoveredStockId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [hoveredStockId]);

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
        <h1 className="m3-page-title">{effectiveHeading}</h1>
        <p className="m3-page-subtitle">
          {effectiveSubtitle}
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

      {pinnedCount > 0 ? (
        <div
          className="rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 m3-view-enter"
          style={{
            backgroundColor: "var(--md-sys-color-secondary-container)",
            color: "var(--md-sys-color-on-secondary-container)",
          }}
        >
          <div className="flex items-center gap-2 min-w-0 text-xs sm:text-[13px] font-display font-bold">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isShowcaseActive
                ? `${pinnedCount} produk pilihan AI ditampilkan berurutan — klik kartu atau ketik "lihat #1..#${pinnedCount}" di chat`
                : `${pinnedCount} kandidat pilihan AI disematkan di atas — arahkan kursor atau ketik "bukain #1/#2/#3" di chat`}
            </span>
          </div>
          {isShowcaseActive ? (
            <button
              type="button"
              onClick={clearAIShowcase}
              className="m3-btn m3-btn-tonal m3-btn-sm shrink-0"
              style={{ minHeight: 28, padding: "0 10px", fontSize: 11 }}
            >
              <span>Lihat Semua Katalog</span>
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={dismissPicksHighlight}
              aria-label="Tutup sorotan pilihan AI"
              className="w-7 h-7 rounded-full border-none bg-transparent inline-flex items-center justify-center cursor-pointer shrink-0 text-current opacity-75 hover:opacity-100"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      ) : null}

      {orderedProducts.length === 0 ? (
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
          {orderedProducts.map((p) => {
            const key = p.stockId || p.slug;
            const rank = rankByKey.get(key);
            const isHighlighted = Boolean(
              hoveredStockId && (p.stockId === hoveredStockId || p.slug === hoveredStockId)
            );
            return (
              <div
                key={key}
                ref={(el) => {
                  if (p.stockId) cardRefs.current[p.stockId] = el;
                }}
                className="flex [&>*]:w-full"
              >
                <ProductCard
                  product={p}
                  aiRank={rank}
                  aiHighlighted={isHighlighted}
                  onHoverChange={(hovering) => {
                    if (!rank) return;
                    setHoveredStockId(hovering ? p.stockId || p.slug : null);
                  }}
                  onSelect={onSelectProduct}
                />
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
