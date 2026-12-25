"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Layers, Search, Store } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useMarketplace } from "@/context/MarketplaceContext";
import { JABAR_CATEGORIES, type CategoryMeta } from "@/lib/marketplace";
import type { CommodityCategory } from "@/types/api";

type SubsectorFilter =
  | "ALL"
  | "PANGAN"
  | "SAYUR"
  | "REMPAH"
  | "BUAH"
  | "PERKEBUNAN";

const SUBSECTOR_CHIPS: Array<{ id: SubsectorFilter; label: string }> = [
  { id: "ALL", label: "Semua" },
  { id: "PANGAN", label: "Tanaman Pangan" },
  { id: "SAYUR", label: "Hortikultura Sayuran" },
  { id: "REMPAH", label: "Rempah & Biofarmaka" },
  { id: "BUAH", label: "Buah-buahan" },
  { id: "PERKEBUNAN", label: "Perkebunan" },
];

function resolveSubsectorGroup(meta: CategoryMeta): SubsectorFilter {
  const s = meta.subsector.toLowerCase();
  if (s.includes("pangan")) return "PANGAN";
  if (s.includes("sayur")) return "SAYUR";
  if (s.includes("rempah") || s.includes("biofarmaka")) return "REMPAH";
  if (s.includes("buah")) return "BUAH";
  return "PERKEBUNAN";
}

/**
 * Geometric 64x64 category emblem matching AgriLink BrandLogo's
 * 4-color flat Bauhaus/M3 visual language (#165B33, #E04832, #F5B335, #B4DF6A).
 */
function CategoryLogo({ code }: { code: CommodityCategory }) {
  const shapes: Record<CommodityCategory, React.ReactNode> = {
    PANGAN: (
      <>
        <path d="M12 52C12 36 22 26 36 26C36 40 26 52 12 52Z" fill="#165B33" />
        <rect x="28" y="10" width="12" height="18" rx="6" fill="#F5B335" />
        <rect x="42" y="18" width="12" height="18" rx="6" fill="#F5B335" />
        <rect x="34" y="38" width="20" height="16" rx="6" fill="#B4DF6A" />
        <circle cx="44" cy="46" r="3.5" fill="#141D17" />
      </>
    ),
    PALAWIJA: (
      <>
        <rect x="21" y="10" width="22" height="36" rx="11" fill="#F5B335" />
        <circle cx="28" cy="21" r="2.5" fill="#141D17" />
        <circle cx="36" cy="21" r="2.5" fill="#141D17" />
        <circle cx="28" cy="30" r="2.5" fill="#141D17" />
        <circle cx="36" cy="30" r="2.5" fill="#141D17" />
        <path d="M10 54C10 40 18 32 32 32C32 46 22 54 10 54Z" fill="#165B33" />
        <path d="M54 54C42 54 32 46 32 32C46 32 54 40 54 54Z" fill="#B4DF6A" />
      </>
    ),
    CABAI: (
      <>
        <path d="M40 16C40 10 45 7 51 7C50 13 46 16 40 16Z" fill="#165B33" />
        <path
          d="M44 18C44 37 31 53 12 53C15 39 24 27 36 18H44Z"
          fill="#E04832"
        />
        <rect x="36" y="38" width="18" height="18" rx="6" fill="#B4DF6A" />
        <circle cx="45" cy="47" r="4" fill="#F5B335" />
      </>
    ),
    SAYUR_DAUN: (
      <>
        <path d="M8 36C8 18 20 8 36 8C36 26 24 36 8 36Z" fill="#165B33" />
        <path d="M56 36C40 36 28 26 28 8C44 8 56 18 56 36Z" fill="#B4DF6A" />
        <path d="M14 54C14 43 22 36 32 36C42 36 50 43 50 54H14Z" fill="#F5B335" />
        <circle cx="32" cy="47" r="4" fill="#165B33" />
      </>
    ),
    SAYUR: (
      <>
        <circle cx="24" cy="38" r="15" fill="#E04832" />
        <path d="M24 23C24 18 28 15 33 15C32 20 29 23 24 23Z" fill="#165B33" />
        <path d="M42 20H54L46 54H40L42 20Z" fill="#F5B335" />
        <rect x="40" y="10" width="14" height="8" rx="4" fill="#B4DF6A" />
      </>
    ),
    UMBI: (
      <>
        <path d="M32 10C38 10 42 14 42 20H22C22 14 26 10 32 10Z" fill="#B4DF6A" />
        <path d="M16 38C16 26 24 20 32 20C40 20 48 26 48 38C48 48 41 55 32 55C23 55 16 48 16 38Z" fill="#E04832" />
        <path d="M24 40C24 32 28 27 32 27C36 27 40 32 40 40C40 46 36 50 32 50C28 50 24 46 24 40Z" fill="#F5B335" />
        <rect x="29" y="6" width="6" height="8" rx="3" fill="#165B33" />
      </>
    ),
    REMPAH: (
      <>
        <rect x="10" y="30" width="24" height="22" rx="11" fill="#F5B335" />
        <rect x="28" y="22" width="24" height="22" rx="11" fill="#E04832" />
        <path d="M18 28C18 18 25 11 35 11C35 21 28 28 18 28Z" fill="#165B33" />
        <circle cx="44" cy="50" r="7" fill="#B4DF6A" />
      </>
    ),
    BUAH: (
      <>
        <path d="M12 46C16 54 32 56 44 46C52 38 54 24 50 14C44 26 32 38 12 46Z" fill="#F5B335" />
        <circle cx="24" cy="24" r="12" fill="#E04832" />
        <path d="M24 12C24 8 28 6 33 6C32 10 29 12 24 12Z" fill="#165B33" />
        <rect x="38" y="10" width="10" height="10" rx="4" fill="#B4DF6A" />
      </>
    ),
    BUAH_MUSIM: (
      <>
        <rect x="14" y="16" width="28" height="36" rx="14" fill="#F5B335" />
        <circle cx="42" cy="40" r="13" fill="#E04832" />
        <path d="M28 16C28 10 34 6 42 6C41 12 36 16 28 16Z" fill="#165B33" />
        <circle cx="42" cy="40" r="4.5" fill="#B4DF6A" />
      </>
    ),
    KOPI_TEH: (
      <>
        <rect x="10" y="14" width="22" height="36" rx="11" fill="#E04832" />
        <path d="M21 18V46" stroke="#141D17" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M36 32C36 18 45 10 56 10C56 24 47 32 36 32Z" fill="#165B33" />
        <rect x="36" y="36" width="18" height="18" rx="6" fill="#B4DF6A" />
        <circle cx="45" cy="45" r="4" fill="#F5B335" />
      </>
    ),
    KELAPA_GULA: (
      <>
        <circle cx="24" cy="38" r="15" fill="#165B33" />
        <circle cx="24" cy="38" r="8" fill="#F5B335" />
        <rect x="42" y="10" width="12" height="13" rx="4" fill="#B4DF6A" />
        <rect x="42" y="26" width="12" height="13" rx="4" fill="#B4DF6A" />
        <rect x="42" y="42" width="12" height="13" rx="4" fill="#E04832" />
      </>
    ),
    PERKEBUNAN: (
      <>
        <path d="M10 44C10 22 24 10 44 10C44 32 30 44 10 44Z" fill="#165B33" />
        <path d="M14 40L38 16" stroke="#B4DF6A" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="47" cy="45" r="10" fill="#F5B335" />
        <rect x="10" y="48" width="22" height="8" rx="4" fill="#E04832" />
      </>
    ),
  };

  return (
    <svg
      viewBox="0 0 64 64"
      className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 overflow-visible"
      fill="none"
      aria-hidden="true"
    >
      {shapes[code]}
    </svg>
  );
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
      className="m3-prod-card group no-underline !p-4 flex flex-col items-center justify-center text-center gap-3 min-h-[132px]"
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
