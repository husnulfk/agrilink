"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Layers,
  MapPin,
  Search,
  Store,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useMarketplace } from "@/context/MarketplaceContext";
import { formatRupiah } from "@/lib/api";
import {
  JABAR_CATEGORIES,
  calcSavePct,
  type CategoryMeta,
} from "@/lib/marketplace";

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

export default function CategoriesPage() {
  const { products, commodities, loadingCatalog, setSearchQuery } =
    useMarketplace();

  const [query, setQuery] = useState("");
  const [subsector, setSubsector] = useState<SubsectorFilter>("ALL");

  const enrichedCategories = useMemo(() => {
    return JABAR_CATEGORIES.map((meta) => {
      const catProducts = products.filter((p) => p.cat === meta.code);
      const totalStockKg = catProducts.reduce((sum, p) => sum + p.stockKg, 0);
      const minPrice =
        catProducts.length > 0
          ? Math.min(...catProducts.map((p) => p.price))
          : 0;
      const maxSave =
        catProducts.length > 0
          ? Math.max(...catProducts.map((p) => calcSavePct(p)))
          : 0;

      // Collect distinct commodity short names (from products first, then master commodities)
      const commodityNames: string[] = [];
      const seen = new Set<string>();
      for (const p of catProducts) {
        const key = p.slug;
        if (!seen.has(key)) {
          seen.add(key);
          commodityNames.push(p.short || p.name);
        }
      }
      for (const c of commodities) {
        if (c.category === meta.code) {
          const key = c.commodity_slug;
          if (!seen.has(key)) {
            seen.add(key);
            commodityNames.push(c.short_name || c.display_name);
          }
        }
      }

      return {
        meta,
        subsectorGroup: resolveSubsectorGroup(meta),
        stockCount: catProducts.length,
        totalStockKg,
        minPrice,
        maxSave,
        commodityNames,
      };
    });
  }, [products, commodities]);

  const subsectorCounts = useMemo(() => {
    const map = new Map<SubsectorFilter, number>();
    map.set("ALL", enrichedCategories.length);
    for (const item of enrichedCategories) {
      map.set(
        item.subsectorGroup,
        (map.get(item.subsectorGroup) || 0) + 1
      );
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
      const haystack = [
        item.meta.label,
        item.meta.shortLabel,
        item.meta.subsector,
        item.meta.sentra,
        ...item.commodityNames,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [enrichedCategories, query, subsector]);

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
              Pilih kategori hasil panen Jawa Barat untuk langsung membuka katalog bahan baku dengan filter kategori aktif.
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
            <span>
              {JABAR_CATEGORIES.length} Kategori · {products.length} Stok Tersedia
            </span>
          </div>
        </div>

        {/* Subsector Filter Chips */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {SUBSECTOR_CHIPS.map((chip) => {
            const count = subsectorCounts.get(chip.id) || 0;
            const active = subsector === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setSubsector(chip.id)}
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
      </section>

      {/* Categories Grid */}
      <section aria-label="Daftar Semua Kategori Komoditas">
        {loadingCatalog && products.length === 0 && visibleCategories.length === 0 ? (
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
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
        ) : visibleCategories.length === 0 ? (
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
        ) : (
          <div className="m3-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleCategories.map((item) => {
              const { meta } = item;
              const previewChips = item.commodityNames.slice(0, 3);
              const extraCount = Math.max(
                0,
                item.commodityNames.length - previewChips.length
              );

              return (
                <Link
                  key={meta.code}
                  href={`/buyer?cat=${encodeURIComponent(meta.code)}`}
                  onClick={() => setSearchQuery("")}
                  className="m3-prod-card group no-underline text-left"
                  style={{ color: "var(--md-sys-color-on-surface)" }}
                >
                  {/* Visual Cover */}
                  <div
                    className="relative aspect-[16/10] rounded-[16px] overflow-hidden"
                    style={{
                      backgroundColor:
                        "var(--md-sys-color-surface-container-highest)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- static category cover image */}
                    <img
                      src={meta.img}
                      alt={`${meta.label} — ${meta.sentra}`}
                      loading="lazy"
                      className="w-full h-full object-cover block"
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(180deg, rgba(8, 22, 13, 0.34) 0%, rgba(8, 22, 13, 0.04) 44%, rgba(8, 22, 13, 0.78) 100%)",
                      }}
                    />

                    {/* Top Badges */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <span
                        className="px-2.5 py-1 rounded-full font-display text-[10.5px] font-bold text-white truncate"
                        style={{
                          backgroundColor: "rgba(12, 24, 16, 0.72)",
                          backdropFilter: "blur(6px)",
                        }}
                      >
                        {meta.subsector}
                      </span>
                      <span
                        className="px-2.5 py-1 rounded-full font-display text-[11px] font-extrabold num shrink-0"
                        style={{
                          backgroundColor: "var(--md-sys-color-primary-container)",
                          color: "var(--md-sys-color-on-primary-container)",
                        }}
                      >
                        {item.stockCount} stok
                      </span>
                    </div>

                    {/* Bottom Price & Savings Overlay */}
                    <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end justify-between gap-2">
                      {item.minPrice > 0 ? (
                        <div className="text-white num">
                          <div className="text-[10px] font-medium opacity-85 leading-none">
                            Mulai dari
                          </div>
                          <div className="font-display text-sm font-extrabold leading-tight mt-0.5">
                            {formatRupiah(item.minPrice)}
                            <span className="text-[11px] font-medium opacity-85">
                              /kg
                            </span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] font-display font-bold text-white/90">
                          Lihat katalog
                        </span>
                      )}

                      {item.maxSave > 0 ? (
                        <span className="pill-hemat shrink-0">
                          Hemat s.d. {item.maxSave}%
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="px-2 pt-1.5 pb-1.5 flex-1 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-[16px] font-extrabold leading-snug m-0 truncate">
                        {meta.label}
                      </h2>
                      <span
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                        style={{
                          backgroundColor:
                            "var(--md-sys-color-secondary-container)",
                          color: "var(--md-sys-color-on-secondary-container)",
                        }}
                        aria-hidden="true"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-1.5 text-xs truncate"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      <MapPin
                        className="w-3.5 h-3.5 shrink-0 opacity-80"
                        aria-hidden="true"
                      />
                      <span className="truncate">{meta.sentra}</span>
                    </div>

                    {previewChips.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 mt-auto">
                        {previewChips.map((name) => (
                          <span
                            key={name}
                            className="px-2 py-0.5 rounded-full font-display text-[11px] font-semibold"
                            style={{
                              backgroundColor:
                                "var(--md-sys-color-surface-container-highest)",
                              color: "var(--md-sys-color-on-surface-variant)",
                            }}
                          >
                            {name}
                          </span>
                        ))}
                        {extraCount > 0 ? (
                          <span
                            className="font-display text-[11px] font-bold px-1.5"
                            style={{ color: "var(--md-sys-color-primary)" }}
                          >
                            +{extraCount}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}
