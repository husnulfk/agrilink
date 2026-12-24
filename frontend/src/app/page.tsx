"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { FilterSheet } from "@/components/FilterSheet";
import { ProductCard } from "@/components/ProductCard";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import {
  DEFAULT_FILTERS,
  filterProducts,
  type MarketplaceProduct,
  type ProductFilterState,
} from "@/lib/marketplace";

export default function LandingPage() {
  const { user } = useAuth();
  const { products, cart, loadingCatalog, searchQuery, setSearchQuery } =
    useMarketplace();
  const { showSnack } = useTheme();
  const router = useRouter();

  const [filters, setFilters] = useState<Omit<ProductFilterState, "query">>({
    fCat: DEFAULT_FILTERS.fCat,
    fHarvest: DEFAULT_FILTERS.fHarvest,
    fPrice: DEFAULT_FILTERS.fPrice,
    fDist: DEFAULT_FILTERS.fDist,
    fSort: DEFAULT_FILTERS.fSort,
  });

  const combinedFilters: ProductFilterState = useMemo(
    () => ({ ...filters, query: searchQuery }),
    [filters, searchQuery]
  );

  const filteredProducts = useMemo(
    () => filterProducts(products, combinedFilters),
    [products, combinedFilters]
  );

  const handleFilterChange = (next: Partial<ProductFilterState>) => {
    if (next.query !== undefined) {
      setSearchQuery(next.query);
    }
    setFilters((prev) => ({
      fCat: next.fCat ?? prev.fCat,
      fHarvest: next.fHarvest ?? prev.fHarvest,
      fPrice: next.fPrice ?? prev.fPrice,
      fDist: next.fDist ?? prev.fDist,
      fSort: next.fSort ?? prev.fSort,
    }));
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setFilters({
      fCat: "ALL",
      fHarvest: "ALL",
      fPrice: "ALL",
      fDist: 30,
      fSort: "RELEVANCE",
    });
    showSnack("Semua filter dikembalikan ke awal");
  };

  const handleSelectProduct = (product: MarketplaceProduct) => {
    if (!user) {
      showSnack("Silakan masuk atau daftar akun untuk melanjutkan");
      router.push("/login");
      return;
    }
    router.push(
      `/buyer?commodity=${encodeURIComponent(product.slug)}&view=detail`
    );
  };

  return (
    <AppShell requiredRole="PUBLIC" showTopBar={true}>
      {/* Full-Bleed Featured Hero Banner (Exact match to mockup) */}
      <section
        className="photo-tile rounded-[24px] min-h-[248px] lg:min-h-[300px] w-full items-end justify-start"
        style={{
          background: "linear-gradient(135deg, #165227 0%, #2B733C 100%)",
          boxShadow: "var(--m3-elev-1)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- full-bleed hero tile */}
        <img
          src="/images/hero-lembang.jpg"
          alt="Lahan panen hortikultura Lembang Jawa Barat"
        />
        <div
          className="absolute inset-0 z-[3]"
          style={{
            background:
              "linear-gradient(180deg, rgba(10,28,15,0.10) 0%, rgba(10,28,15,0.42) 48%, rgba(10,28,15,0.84) 100%)",
          }}
        />

        <div className="relative z-[4] p-5 sm:p-8 w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-5 text-white">
          <div className="space-y-1.5 max-w-xl">
            <h1 className="text-[22px] sm:text-4xl font-medium tracking-tight leading-snug sm:leading-tight m-0">
              Belanja hasil panen langsung dari petani Jawa Barat
            </h1>
            <p className="text-sm sm:text-base opacity-90 m-0 leading-relaxed">
              Harga transparan sesuai acuan Bapanas dan SILINDA Jabar. Kami menggabungkan stok dari petani terdekat dan menghitung tagihan sesuai timbangan barang tiba.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0 w-full sm:w-auto">
            <Link
              href="/buyer"
              className="m3-btn flex-1 sm:flex-none"
              style={{ backgroundColor: "#C4EED0", color: "#04210D" }}
            >
              Belanja Bahan Baku
            </Link>
            <Link
              href="/buyer/cart"
              className="m3-btn"
              style={{
                backgroundColor: "rgba(255,255,255,0.22)",
                color: "#FFFFFF",
              }}
            >
              Keranjang ({cart.length})
            </Link>
          </div>
        </div>
      </section>

      {/* Clean Source & Auth Strip (Exact match to mockup) */}
      <section className="flex flex-wrap items-center justify-between gap-2.5">
        <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
          Harga acuan resmi Bapanas &amp; SILINDA Jawa Barat
        </span>
        {!user ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/login" className="m3-btn m3-btn-outlined">
              Masuk
            </Link>
            <Link href="/register" className="m3-btn m3-btn-primary-tonal">
              Daftar Akun Baru
            </Link>
          </div>
        ) : user.role === "FARMER" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/farmer" className="m3-btn m3-btn-primary-tonal">
              Buka Beranda Kebun
            </Link>
            <Link href="/login" className="m3-btn m3-btn-outlined">
              Ganti Akun
            </Link>
          </div>
        ) : null}
      </section>

      {/* Marketplace Catalog with Multi-Filter Bar */}
      <section className="m3-section-rule space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl font-medium m-0">Stok Panen Hari Ini</h2>
          <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
            {filteredProducts.length} komoditas tersedia
          </span>
        </div>

        <FilterSheet
          filters={combinedFilters}
          totalCount={products.length}
          filteredCount={filteredProducts.length}
          onChange={handleFilterChange}
          onReset={handleResetFilters}
        />

        {loadingCatalog && products.length === 0 ? (
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
            aria-busy="true"
          >
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-72 rounded-[22px] animate-pulse"
                style={{ backgroundColor: "var(--m3-surface-mid)" }}
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="text-lg font-medium">
              Tidak ada komoditas yang cocok dengan filter
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="m3-btn m3-btn-tonal"
            >
              Reset Semua Filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProducts.map((p) => (
              <ProductCard
                key={p.stockId || p.slug}
                product={p}
                onSelect={handleSelectProduct}
              />
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
