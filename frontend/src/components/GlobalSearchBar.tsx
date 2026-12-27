"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAIAssistant } from "@/context/AIAssistantContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { formatRupiah } from "@/lib/api";
import { searchProducts, type MarketplaceProduct } from "@/lib/marketplace";

export function GlobalSearchBar({ homeHref }: { homeHref: string }) {
  const { products, searchQuery, setSearchQuery } = useMarketplace();
  const { searchPulse } = useAIAssistant();
  const router = useRouter();
  const [focused, setFocused] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const { items: instantHits, suggestion } = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return { items: [] as MarketplaceProduct[], suggestion: null };
    const res = searchProducts(products, {
      query: q,
      fCat: "ALL",
      fGrade: "ALL",
      fHarvest: "ALL",
      fPrice: "ALL",
      fDist: 9999,
      fSort: "RELEVANCE",
    });
    return { items: res.items.slice(0, 5), suggestion: res.suggestion };
  }, [products, searchQuery]);

  const navigateToSearch = (term: string) => {
    const clean = term.trim();
    setSearchQuery(clean);
    setFocused(false);
    router.push(clean ? `/buyer?q=${encodeURIComponent(clean)}` : "/buyer");
  };

  const showDropdown = focused && searchQuery.trim().length > 0;

  return (
    <div ref={wrapRef} className="flex-1 md:w-full max-w-[540px] md:justify-self-center relative min-w-0">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigateToSearch(searchQuery);
        }}
        role="search"
        className="m3-search-bar h-[46px] sm:h-[52px] transition-shadow duration-300"
        style={
          searchPulse
            ? {
                boxShadow:
                  "0 0 0 2.5px var(--md-sys-color-primary), 0 8px 24px -6px color-mix(in srgb, var(--md-sys-color-primary) 45%, transparent)",
              }
            : undefined
        }
      >
        <Link href={homeHref} className="lg:hidden flex items-center shrink-0" aria-label="Beranda AgriLink">
          <BrandLogo variant="mark" sizeClass="w-7 h-7" />
        </Link>
        <Search className="hidden lg:block w-5 h-5 shrink-0" aria-hidden="true" />
        <input
          type="search"
          value={searchQuery}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setFocused(true);
          }}
          placeholder="Cari beras, daging, ikan, tahu, cabai, bumbu, atau daerah..."
          aria-label="Cari komoditas panen"
          className="bg-transparent border-none text-sm sm:text-[14.5px] flex-1 min-w-0 outline-none text-[var(--md-sys-color-on-surface)]"
        />
        {searchQuery.trim() ? (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setFocused(false);
            }}
            aria-label="Hapus pencarian"
            className="w-8 h-8 rounded-full border-none bg-transparent inline-flex items-center justify-center cursor-pointer shrink-0 text-[var(--md-sys-color-on-surface-variant)]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : null}
      </form>

      {showDropdown ? (
        <div
          role="listbox"
          aria-label="Hasil pencarian cepat"
          className="m3-popover-enter absolute left-0 right-0 top-[calc(100%+8px)] rounded-[24px] p-2 z-50 flex flex-col gap-1 max-h-[360px] overflow-y-auto bg-[var(--md-sys-color-surface-container-high)] shadow-[var(--m3-elev-3)]"
        >
          {suggestion ? (
            <button
              type="button"
              onClick={() => navigateToSearch(suggestion)}
              className="w-full py-2 px-3 rounded-[14px] text-left text-xs border-none cursor-pointer transition-colors bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] hover:bg-[var(--md-sys-color-surface-container-lowest)]"
            >
              Mungkin maksud Anda:{" "}
              <strong className="font-display font-extrabold underline underline-offset-2">{suggestion}</strong>?
            </button>
          ) : null}
          {instantHits.length > 0 ? (
            <>
              {instantHits.map((p) => (
                <button
                  key={p.stockId || p.slug}
                  type="button"
                  onClick={() => navigateToSearch(p.name)}
                  className="flex items-center gap-3 p-2.5 rounded-[16px] text-left w-full border-none bg-transparent cursor-pointer transition-colors hover:bg-[var(--md-sys-color-surface-container-lowest)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- live search preview */}
                  <img src={p.img} alt={p.name} decoding="async" className="w-11 h-11 rounded-[12px] object-cover shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-display font-bold text-sm truncate">{p.name}</div>
                    <div className="text-xs truncate text-[var(--md-sys-color-on-surface-variant)]">
                      {p.farmerName} — {p.origin}
                    </div>
                  </div>
                  <strong className="num font-display text-sm shrink-0 text-[var(--md-sys-color-primary)]">
                    {formatRupiah(p.price)}/kg
                  </strong>
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigateToSearch(searchQuery)}
                className="w-full py-2.5 px-3 rounded-[14px] text-center font-display text-xs font-bold border-none cursor-pointer bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              >
                Lihat semua hasil untuk &ldquo;{searchQuery.trim()}&rdquo;
              </button>
            </>
          ) : (
            <div className="py-4 px-3 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Tidak ditemukan untuk &ldquo;{searchQuery.trim()}&rdquo;
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
