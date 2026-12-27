"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Layers, Search, Store } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CategoryLogo } from "@/components/CategoryLogo";
import { useMarketplace } from "@/context/MarketplaceContext";
import { JABAR_CATEGORIES, type CategoryMeta } from "@/lib/marketplace";

type SubsectorFilter =
  | "ALL"
  | "PANGAN"
  | "SAYUR"
  | "BUAH"
  | "PROTEIN"
  | "OLAHAN";

const SUBSECTOR_CHIPS: Array<{ id: SubsectorFilter; label: string }> = [
  { id: "ALL", label: "Semua" },
  { id: "PANGAN", label: "Pangan & Kacang" },
  { id: "SAYUR", label: "Sayur, Jamur & Bumbu" },
  { id: "BUAH", label: "Buah Segar" },
  { id: "PROTEIN", label: "Protein & Hasil Air" },
  { id: "OLAHAN", label: "Olahan Hulu & Minuman" },
];

function resolveSubsectorGroup(meta: CategoryMeta): SubsectorFilter {
  const s = meta.subsector.toLowerCase();
  if (s.includes("pangan") || s.includes("kacang")) return "PANGAN";
  if (s.includes("sayur") || s.includes("jamur") || s.includes("bumbu")) return "SAYUR";
  if (s.includes("buah")) return "BUAH";
  if (s.includes("protein") || s.includes("air")) return "PROTEIN";
  return "OLAHAN";
}

export default function CategoriesPage() {
  const { products, commodities, setSearchQuery } = useMarketplace();

  const [query, setQuery] = useState("");
  const [subsector, setSubsector] = useState<SubsectorFilter>("ALL");
  const [scrollSpySubsector, setScrollSpySubsector] =
    useState<SubsectorFilter>("ALL");

  const stickyBarRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Partial<Record<SubsectorFilter, HTMLDivElement | null>>>({});
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const scrollLockedRef = useRef(false);
  const scrollLockTimerRef = useRef<number | null>(null);

  const lockScrollSpy = (ms: number) => {
    scrollLockedRef.current = true;
    if (scrollLockTimerRef.current !== null) {
      window.clearTimeout(scrollLockTimerRef.current);
    }
    scrollLockTimerRef.current = window.setTimeout(() => {
      scrollLockedRef.current = false;
      scrollLockTimerRef.current = null;
    }, ms);
  };

  useEffect(() => {
    return () => {
      if (scrollLockTimerRef.current !== null) {
        window.clearTimeout(scrollLockTimerRef.current);
      }
    };
  }, []);

  const enrichedCategories = useMemo(() => {
    return JABAR_CATEGORIES.map((meta) => {
      const commodityNames: string[] = [];
      const seen = new Set<string>();
      for (const p of products) {
        if (p.cat === meta.code && !seen.has(p.slug)) {
          seen.add(p.slug);
          commodityNames.push(p.short || p.name);
        }
      }
      for (const c of commodities) {
        if (c.category === meta.code && !seen.has(c.commodity_slug)) {
          seen.add(c.commodity_slug);
          commodityNames.push(c.short_name || c.display_name);
        }
      }
      return {
        meta,
        subsectorGroup: resolveSubsectorGroup(meta),
        commodityNames,
      };
    });
  }, [products, commodities]);

  const subsectorCounts = useMemo(() => {
    const map = new Map<SubsectorFilter, number>();
    map.set("ALL", enrichedCategories.length);
    for (const item of enrichedCategories) {
      map.set(item.subsectorGroup, (map.get(item.subsectorGroup) || 0) + 1);
    }
    return map;
  }, [enrichedCategories]);

  const visibleCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedCategories.filter((item) => {
      if (subsector !== "ALL" && item.subsectorGroup !== subsector) {
        return false;
      }
      if (!q) return true;
      return [
        item.meta.label,
        item.meta.shortLabel,
        item.meta.subsector,
        item.meta.sentra,
        ...item.commodityNames,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [enrichedCategories, query, subsector]);

  const isGroupedBySubsector = subsector === "ALL" && !query.trim();

  const groupedSections = useMemo(() => {
    if (!isGroupedBySubsector) return [];
    return SUBSECTOR_CHIPS.filter((c) => c.id !== "ALL")
      .map((chip) => ({
        chip,
        items: visibleCategories.filter((i) => i.subsectorGroup === chip.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [isGroupedBySubsector, visibleCategories]);

  const highlightedSubsector: SubsectorFilter =
    subsector !== "ALL"
      ? subsector
      : isGroupedBySubsector
      ? scrollSpySubsector
      : "ALL";

  // Scroll-spy on #main-content: switch active subsector chip as user scrolls
  useEffect(() => {
    if (!isGroupedBySubsector || groupedSections.length === 0) return;
    const mainEl = document.getElementById("main-content");
    if (!mainEl) return;

    let rafId = 0;
    const syncActiveSubsector = () => {
      rafId = 0;
      if (scrollLockedRef.current) return;

      if (mainEl.scrollTop < 40) {
        setScrollSpySubsector("ALL");
        return;
      }
      if (mainEl.scrollTop + mainEl.clientHeight >= mainEl.scrollHeight - 24) {
        setScrollSpySubsector(
          groupedSections[groupedSections.length - 1].chip.id
        );
        return;
      }

      const mainTop = mainEl.getBoundingClientRect().top;
      const stickyBottom =
        stickyBarRef.current?.getBoundingClientRect().bottom ?? mainTop + 56;
      const triggerY = stickyBottom + 24;

      let current: SubsectorFilter = "ALL";
      for (const group of groupedSections) {
        const el = sectionRefs.current[group.chip.id];
        if (!el) continue;
        if (el.getBoundingClientRect().top <= triggerY) {
          current = group.chip.id;
        } else {
          break;
        }
      }
      setScrollSpySubsector(current);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncActiveSubsector);
    };

    mainEl.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      mainEl.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isGroupedBySubsector, groupedSections]);

  useEffect(() => {
    chipRefs.current[highlightedSubsector]?.scrollIntoView({
      behavior: "smooth",
      inline: "nearest",
      block: "nearest",
    });
  }, [highlightedSubsector]);

  const handleSelectSubsector = (next: SubsectorFilter) => {
    const mainEl = document.getElementById("main-content");
    if (next === "ALL") {
      setSubsector("ALL");
      setScrollSpySubsector("ALL");
      if (mainEl) {
        lockScrollSpy(550);
        mainEl.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    if (isGroupedBySubsector && mainEl) {
      const target = sectionRefs.current[next];
      if (target) {
        setScrollSpySubsector(next);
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

    setSubsector(next);
  };

  const renderCategoryCard = (meta: CategoryMeta) => (
    <Link
      key={meta.code}
      href={`/buyer?cat=${encodeURIComponent(meta.code)}`}
      onClick={() => setSearchQuery("")}
      className="m3-prod-card group no-underline p-4! flex flex-col items-center justify-center text-center gap-3 min-h-33"
      style={{ color: "var(--md-sys-color-on-surface)" }}
    >
      <div
        className="w-16 h-16 rounded-[18px] flex items-center justify-center transition-transform duration-200 group-hover:scale-105"
        style={{
          backgroundColor: "var(--md-sys-color-surface-container-highest)",
        }}
      >
        <CategoryLogo code={meta.code} />
      </div>
      <h3 className="font-display text-sm font-extrabold leading-snug m-0 line-clamp-2">
        {meta.label}
      </h3>
    </Link>
  );

  return (
    <AppShell
      requiredRole="PUBLIC"
      showTopBar={true}
      contextualSearch={{
        value: query,
        onChange: setQuery,
        placeholder: "Cari kategori, komoditas, subsektor, atau sentra panen...",
        ariaLabel: "Cari kategori bahan baku",
      }}
    >
      {/* Header */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Link href="/" className="m3-btn m3-btn-tonal m3-btn-sm">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>

          <Link
            href="/buyer"
            onClick={() => setSearchQuery("")}
            className="m3-btn m3-btn-primary-tonal m3-btn-sm"
          >
            <Store className="w-4 h-4" aria-hidden="true" />
            <span>Lihat Semua Bahan Baku</span>
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="m3-page-title">Semua Kategori Bahan Baku</h1>
            <p className="m3-page-subtitle max-w-[60ch]">
              Pilih kategori hasil panen Jawa Barat untuk langsung membuka katalog bahan baku.
            </p>
          </div>

          <div
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-display font-bold shrink-0 self-start sm:self-auto num"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-low)",
              color: "var(--md-sys-color-on-surface-variant)",
            }}
          >
            <Layers
              className="w-4 h-4"
              style={{ color: "var(--md-sys-color-primary)" }}
              aria-hidden="true"
            />
            <span>{JABAR_CATEGORIES.length} Kategori</span>
          </div>
        </div>
      </section>

      {/* Sticky Subsector Filter Chips */}
      <div
        ref={stickyBarRef}
        role="navigation"
        aria-label="Filter Subsektor Kategori"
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
          {SUBSECTOR_CHIPS.map((chip) => {
            const count = subsectorCounts.get(chip.id) || 0;
            const active = highlightedSubsector === chip.id;
            return (
              <button
                key={chip.id}
                ref={(el) => {
                  chipRefs.current[chip.id] = el;
                }}
                type="button"
                onClick={() => handleSelectSubsector(chip.id)}
                aria-pressed={active}
                className={`m3-chip shrink-0 ${active ? "active" : ""}`}
              >
                <span>
                  {chip.label} ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Categories Grid */}
      <section aria-label="Daftar Semua Kategori Komoditas">
        {visibleCategories.length === 0 ? (
          <div className="tonal-card py-12 text-center space-y-3">
            <Search
              className="w-8 h-8 mx-auto opacity-50"
              aria-hidden="true"
            />
            <div className="font-display text-base font-extrabold">
              Kategori tidak ditemukan
            </div>
            <p
              className="text-sm m-0"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Coba ubah kata kunci pencarian atau pilih subsektor lain.
            </p>
            <div>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSubsector("ALL");
                }}
                className="m3-btn m3-btn-tonal m3-btn-sm"
              >
                Tampilkan Semua Kategori
              </button>
            </div>
          </div>
        ) : isGroupedBySubsector ? (
          <div className="space-y-7">
            {groupedSections.map((group) => (
              <div
                key={group.chip.id}
                ref={(el) => {
                  sectionRefs.current[group.chip.id] = el;
                }}
                data-subsector={group.chip.id}
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2
                    className="font-display text-sm sm:text-[15px] font-extrabold m-0"
                    style={{ color: "var(--md-sys-color-on-surface)" }}
                  >
                    {group.chip.label}
                  </h2>
                  <span
                    className="text-xs font-display font-bold num"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    {group.items.length} kategori
                  </span>
                </div>
                <div className="m3-stagger grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {group.items.map((item) => renderCategoryCard(item.meta))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="m3-stagger grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {visibleCategories.map((item) => renderCategoryCard(item.meta))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
