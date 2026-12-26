"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PriceCommodityCard } from "@/components/prices/PriceCommodityCard";
import { PriceDetailModal, PriceInfoModal } from "@/components/prices/PriceModals";
import { PriceOverviewHeader } from "@/components/prices/PriceOverviewHeader";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useCommodityPrices } from "@/hooks/useCommodityPrices";
import {
  CATEGORY_MAP,
  JABAR_CATEGORIES,
} from "@/lib/marketplace";
import {
  REGION_OPTIONS,
  type CommodityPriceRow,
  type SortMode,
} from "@/lib/priceHelpers";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import type { CommodityCategory } from "@/types/api";

export default function CommodityPricesPage() {
  const { commodities, benchmarks, products, loadingCatalog } = useMarketplace();

  const [region, setRegion] = useState<string>("jawa_barat");
  const { enrichedRows, categoryCounts, summaryStats, loadingTrends } =
    useCommodityPrices(region, commodities, benchmarks, products);

  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState<"ALL" | CommodityCategory>("ALL");
  const [scrollSpyCat, setScrollSpyCat] = useState<"ALL" | CommodityCategory>("ALL");
  const [sortBy, setSortBy] = useState<SortMode>("CATEGORY");
  const [detailRow, setDetailRow] = useState<CommodityPriceRow | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  const stickyBarRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Partial<Record<CommodityCategory, HTMLDivElement | null>>>({});
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const scrollLockedRef = useRef(false);
  const scrollLockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollLockTimerRef.current) window.clearTimeout(scrollLockTimerRef.current);
    };
  }, []);

  const detailDialogRef = useDialogFocusTrap(Boolean(detailRow), () =>
    setDetailRow(null)
  );
  const infoDialogRef = useDialogFocusTrap(infoOpen, () => setInfoOpen(false));

  // Filtered & sorted rows
  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = enrichedRows.filter((r) => {
      if (activeCat !== "ALL" && r.category !== activeCat) return false;
      if (!q) return true;
      const catMeta = CATEGORY_MAP[r.category];
      return `${r.displayName} ${r.shortName} ${catMeta.label} ${catMeta.subsector} ${catMeta.sentra}`
        .toLowerCase()
        .includes(q);
    });

    if (sortBy === "CATEGORY") return filtered;
    return [...filtered].sort((a, b) => {
      if (sortBy === "SAVE_DESC") return b.savePct - a.savePct;
      if (sortBy === "PRICE_ASC") return a.producerPrice - b.producerPrice;
      if (sortBy === "PRICE_DESC") return b.producerPrice - a.producerPrice;
      if (sortBy === "CHANGE_DESC") return b.deltaPct - a.deltaPct;
      return 0;
    });
  }, [enrichedRows, query, activeCat, sortBy]);

  const isGroupedByCategory =
    sortBy === "CATEGORY" && activeCat === "ALL" && !query.trim();

  const groupedSections = useMemo(() => {
    if (!isGroupedByCategory) return [];
    return JABAR_CATEGORIES.map((cat) => ({
      cat,
      rows: visibleRows.filter((r) => r.category === cat.code),
    })).filter((g) => g.rows.length > 0);
  }, [isGroupedByCategory, visibleRows]);

  const highlightedCat: "ALL" | CommodityCategory =
    activeCat !== "ALL" ? activeCat : isGroupedByCategory ? scrollSpyCat : "ALL";

  // Scroll-spy: update active category chip automatically while scrolling #main-content
  useEffect(() => {
    if (!isGroupedByCategory || groupedSections.length === 0) return;
    const mainEl = document.getElementById("main-content");
    if (!mainEl) return;

    let rafId = 0;
    const syncActiveCategory = () => {
      rafId = 0;
      if (scrollLockedRef.current) return;

      if (mainEl.scrollTop < 40) {
        setScrollSpyCat("ALL");
        return;
      }

      if (mainEl.scrollTop + mainEl.clientHeight >= mainEl.scrollHeight - 24) {
        setScrollSpyCat(groupedSections[groupedSections.length - 1].cat.code);
        return;
      }

      const mainTop = mainEl.getBoundingClientRect().top;
      const stickyBottom =
        stickyBarRef.current?.getBoundingClientRect().bottom ?? mainTop + 56;
      const triggerY = stickyBottom + 24;

      let current: "ALL" | CommodityCategory = "ALL";
      for (const group of groupedSections) {
        const el = sectionRefs.current[group.cat.code];
        if (!el) continue;
        if (el.getBoundingClientRect().top <= triggerY) {
          current = group.cat.code;
        } else {
          break;
        }
      }
      setScrollSpyCat(current);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncActiveCategory);
    };

    mainEl.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      mainEl.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isGroupedByCategory, groupedSections]);

  // Keep the highlighted chip visible inside the horizontal chip strip
  useEffect(() => {
    chipRefs.current[highlightedCat]?.scrollIntoView({
      behavior: "smooth",
      inline: "nearest",
      block: "nearest",
    });
  }, [highlightedCat]);

  const lockScrollSpy = (ms: number) => {
    scrollLockedRef.current = true;
    if (scrollLockTimerRef.current) window.clearTimeout(scrollLockTimerRef.current);
    scrollLockTimerRef.current = window.setTimeout(() => {
      scrollLockedRef.current = false;
    }, ms);
  };

  const handleSelectCategory = (cat: "ALL" | CommodityCategory) => {
    const mainEl = document.getElementById("main-content");
    if (cat === "ALL") {
      setActiveCat("ALL");
      setScrollSpyCat("ALL");
      if (mainEl) {
        lockScrollSpy(550);
        mainEl.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    if (isGroupedByCategory && mainEl) {
      const target = sectionRefs.current[cat];
      if (target) {
        setScrollSpyCat(cat);
        lockScrollSpy(650);
        const mainTop = mainEl.getBoundingClientRect().top;
        const stickyHeight = stickyBarRef.current?.offsetHeight ?? 56;
        const top =
          target.getBoundingClientRect().top -
          mainTop +
          mainEl.scrollTop -
          stickyHeight -
          12;
        mainEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        return;
      }
    }

    setActiveCat(cat);
  };

  const renderPriceCard = (item: (typeof visibleRows)[number]) => (
    <PriceCommodityCard
      key={item.slug}
      item={item}
      loadingTrends={loadingTrends}
      onOpenDetail={setDetailRow}
    />
  );

  const activeRegionLabel =
    REGION_OPTIONS.find((r) => r.slug === region)?.label || "Jawa Barat";

  const activeDetailEnriched = useMemo(() => {
    if (!detailRow) return null;
    return enrichedRows.find((r) => r.slug === detailRow.slug) || null;
  }, [detailRow, enrichedRows]);

  return (
    <AppShell
      requiredRole="PUBLIC"
      showTopBar={true}
      contextualSearch={{
        value: query,
        onChange: setQuery,
        placeholder: "Cari komoditas, kategori, atau sentra panen Jabar...",
        ariaLabel: "Cari acuan harga komoditas",
      }}
    >
      <PriceOverviewHeader
        region={region}
        activeRegionLabel={activeRegionLabel}
        categoryCount={categoryCounts.size}
        summaryStats={summaryStats}
        loadingTrends={loadingTrends}
        onRegionChange={setRegion}
        onOpenInfo={() => setInfoOpen(true)}
      />

      {/* Sticky Category Filter Chips */}
      <div
        ref={stickyBarRef}
        role="navigation"
        aria-label="Filter Kategori Komoditas"
        className="sticky top-0 z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 py-2.5"
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--md-sys-color-surface) 92%, transparent)",
          backdropFilter: "blur(10px)",
          borderBottom:
            "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
        }}
      >
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <button
            ref={(el) => {
              chipRefs.current["ALL"] = el;
            }}
            type="button"
            onClick={() => handleSelectCategory("ALL")}
            aria-pressed={highlightedCat === "ALL"}
            className={`m3-chip shrink-0 ${highlightedCat === "ALL" ? "active" : ""}`}
          >
            <span>Semua ({enrichedRows.length})</span>
          </button>
          {JABAR_CATEGORIES.map((cat) => {
            const count = categoryCounts.get(cat.code) || 0;
            if (count === 0) return null;
            const active = highlightedCat === cat.code;
            return (
              <button
                key={cat.code}
                ref={(el) => {
                  chipRefs.current[cat.code] = el;
                }}
                type="button"
                onClick={() => handleSelectCategory(cat.code)}
                aria-pressed={active}
                className={`m3-chip shrink-0 ${active ? "active" : ""}`}
              >
                <span>
                  {cat.shortLabel} ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sort + Chart Legend */}
      <section aria-label="Pengurutan dan Legenda Harga" className="space-y-3">

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span
              className="font-display font-bold"
              style={{ color: "var(--md-sys-color-on-surface)" }}
            >
              Menampilkan {visibleRows.length} komoditas
            </span>
            <div className="flex items-center gap-3.5">
              <span
                className="inline-flex items-center gap-1.5"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                <span
                  className="w-4 h-0.5 rounded-full"
                  style={{ backgroundColor: "var(--md-sys-color-primary)" }}
                  aria-hidden="true"
                />
                <span>Harga Petani</span>
              </span>
              <span
                className="inline-flex items-center gap-1.5"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                <span
                  className="w-4 h-0"
                  style={{
                    borderTop: "1.5px dashed var(--md-sys-color-outline)",
                  }}
                  aria-hidden="true"
                />
                <span>Harga Pasar Konsumen</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="priceSort"
              className="text-xs font-display font-bold"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Urutkan:
            </label>
            <select
              id="priceSort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="m3-input h-9 py-0 text-xs font-display font-bold w-auto"
            >
              <option value="CATEGORY">Kategori Komoditas</option>
              <option value="SAVE_DESC">Hemat Terbesar</option>
              <option value="PRICE_ASC">Harga Terendah</option>
              <option value="PRICE_DESC">Harga Tertinggi</option>
              <option value="CHANGE_DESC">Kenaikan 7 Hari</option>
            </select>
          </div>
        </div>
      </section>

      {/* All Commodities Price Charts Grid */}
      <section aria-label="Daftar Grafik Acuan Harga Komoditas">
        {loadingCatalog && visibleRows.length === 0 ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            aria-busy="true"
          >
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-[296px] rounded-[24px] animate-pulse"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container-low)",
                }}
              />
            ))}
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="tonal-card py-12 text-center space-y-3">
            <Search
              className="w-8 h-8 mx-auto opacity-50"
              aria-hidden="true"
            />
            <div className="font-display text-base font-extrabold">
              Komoditas tidak ditemukan
            </div>
            <p
              className="text-sm m-0"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Coba hapus kata kunci pencarian atau pilih kategori lain.
            </p>
            <div>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveCat("ALL");
                }}
                className="m3-btn m3-btn-tonal m3-btn-sm"
              >
                Tampilkan Semua Komoditas
              </button>
            </div>
          </div>
        ) : isGroupedByCategory ? (
          <div className="space-y-7">
            {groupedSections.map((group) => (
              <div
                key={group.cat.code}
                ref={(el) => {
                  sectionRefs.current[group.cat.code] = el;
                }}
                data-category={group.cat.code}
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2
                    className="font-display text-sm sm:text-[15px] font-extrabold m-0"
                    style={{ color: "var(--md-sys-color-on-surface)" }}
                  >
                    {group.cat.label}
                  </h2>
                  <span
                    className="text-xs font-display font-bold num"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    {group.rows.length} komoditas
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {group.rows.map(renderPriceCard)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleRows.map(renderPriceCard)}
          </div>
        )}
      </section>

      <PriceDetailModal
        item={activeDetailEnriched}
        regionLabel={activeRegionLabel}
        dialogRef={detailDialogRef}
        onClose={() => setDetailRow(null)}
      />

      <PriceInfoModal
        open={infoOpen}
        dialogRef={infoDialogRef}
        onClose={() => setInfoOpen(false)}
      />
    </AppShell>
  );
}
