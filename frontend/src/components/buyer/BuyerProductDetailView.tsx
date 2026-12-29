"use client";

import React, { useMemo } from "react";
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Thermometer,
  TrendingDown,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PriceBarChart } from "@/components/PriceBarChart";
import { ProductCard } from "@/components/ProductCard";
import { categoryLabel, gradeLabel } from "@/components/StatusBadges";
import { getUserAvatar } from "@/lib/activity";
import { formatRupiah } from "@/lib/api";
import type { MarketplaceProduct } from "@/lib/marketplace";
import type { MarketBenchmark } from "@/types/api";

interface BuyerProductDetailViewProps {
  product: MarketplaceProduct;
  allProducts: MarketplaceProduct[];
  loadingCatalog: boolean;
  orderCount: number;
  volumeKg: number;
  refPrice: number;
  consumerRef: number;
  savePct: number;
  bidPrice: number;
  benchmark: MarketBenchmark | null;
  cartJustAdded: boolean;
  onBack: () => void;
  onVolumeChange: (kg: number) => void;
  onAddToCart: (e?: React.MouseEvent<HTMLButtonElement>, qtyOverride?: number) => void;
  onProceedCheckout: () => void;
  onOpenFarmerProfile: (farmerId: string, from: "detail") => void;
  onOpenChat: (product: MarketplaceProduct) => void;
  onSelectProduct: (product: MarketplaceProduct) => void;
}

function normalizePlace(raw?: string): string {
  return (raw || "").trim().toLowerCase();
}

function parseOriginParts(origin?: string): { district: string; regency: string } {
  const parts = (origin || "").split(",").map((p) => p.trim());
  return {
    district: parts[0] || "",
    regency: parts[1] || "",
  };
}

export function BuyerProductDetailView({
  product,
  allProducts,
  loadingCatalog,
  orderCount,
  volumeKg,
  refPrice,
  consumerRef,
  savePct,
  bidPrice,
  benchmark,
  cartJustAdded,
  onBack,
  onVolumeChange,
  onAddToCart,
  onProceedCheckout,
  onOpenFarmerProfile,
  onOpenChat,
  onSelectProduct,
}: BuyerProductDetailViewProps) {
  const avatar = getUserAvatar(product.farmerId);
  const unitPrice = product.price > 0 ? product.price : refPrice;
  const minOrder = Math.max(1, product.minOrder || 10);
  const maxStock = product.stockKg > 0 ? Math.max(minOrder, Math.floor(product.stockKg)) : 10000;
  const safeQty = Math.min(maxStock, Math.max(minOrder, Math.round(volumeKg || minOrder)));
  const estSubtotal = safeQty * unitPrice;
  const stepSize = minOrder >= 20 ? 5 : 1;

  const { district: shortDistrict, regency: shortRegency } = parseOriginParts(product.origin);
  const hasPriceRef = refPrice > 0 || consumerRef > 0;
  const savingPerKg = consumerRef > unitPrice ? consumerRef - unitPrice : 0;

  const clampQty = (next: number) => {
    const rounded = Math.round(Number.isFinite(next) ? next : minOrder);
    return Math.min(maxStock, Math.max(minOrder, rounded));
  };

  const specItems = [
    { Icon: MapPin, label: "Lokasi Kebun", value: `${product.origin} (${product.distKm} km)` },
    { Icon: Calendar, label: "Jadwal Panen", value: `${product.harvestLabel} (${product.harvestDateText})` },
    { Icon: Thermometer, label: "Penyimpanan", value: product.storage },
    { Icon: Award, label: "Standar Mutu", value: gradeLabel(product.qualityGrade) },
    {
      Icon: Package,
      label: "Stok & Minimal Order",
      value: `Stok ${product.stockKg} kg (min. ${minOrder} kg)`,
    },
  ];

  // B2B Recommendation Priority:
  // 1) Same farmer or same district/regency (combine shipping / hemat ongkir)
  // 2) Fallback: same category sorted by nearest distance, capped at 4 items
  const { recommendations, recTitle } = useMemo(() => {
    const isCurrent = (p: MarketplaceProduct) =>
      product.stockId && p.stockId
        ? p.stockId === product.stockId
        : p.slug === product.slug && p.farmerId === product.farmerId;

    const candidates = allProducts.filter((p) => !isCurrent(p) && p.stockKg > 0);
    const curDistrict = normalizePlace(shortDistrict);
    const curRegency = normalizePlace(shortRegency);

    const priority1 = candidates
      .filter((p) => {
        if (product.farmerId && p.farmerId === product.farmerId) return true;
        const o = parseOriginParts(p.origin);
        if (curDistrict && normalizePlace(o.district) === curDistrict) return true;
        if (curRegency && normalizePlace(o.regency) === curRegency) return true;
        return false;
      })
      .sort((a, b) => {
        const aSameFarmer = product.farmerId && a.farmerId === product.farmerId ? 0 : 1;
        const bSameFarmer = product.farmerId && b.farmerId === product.farmerId ? 0 : 1;
        if (aSameFarmer !== bSameFarmer) return aSameFarmer - bSameFarmer;
        return (a.distKm || 999) - (b.distKm || 999);
      });

    const picked: MarketplaceProduct[] = priority1.slice(0, 4);
    const pickedKeys = new Set(picked.map((p) => p.stockId || `${p.slug}-${p.farmerId}`));

    if (picked.length < 4) {
      const fallback = candidates
        .filter((p) => p.cat === product.cat && !pickedKeys.has(p.stockId || `${p.slug}-${p.farmerId}`))
        .sort((a, b) => (a.distKm || 999) - (b.distKm || 999));
      for (const item of fallback) {
        if (picked.length >= 4) break;
        picked.push(item);
      }
    }

    const title =
      priority1.length > 0
        ? `Panen Lain dari Petani & Sekitar ${shortDistrict || shortRegency || "Wilayah Ini"}`
        : "Komoditas Serupa Terdekat";

    return { recommendations: picked, recTitle: title };
  }, [allProducts, product, shortDistrict, shortRegency]);

  const qtyStepperControl = (inputId: string) => (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="m3-label">
          Jumlah Pesanan (kg)
        </label>
        <span className="text-xs num text-[var(--md-sys-color-on-surface-variant)]">
          Min. {minOrder} kg • Maks. {maxStock} kg
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={safeQty <= minOrder}
          onClick={() => onVolumeChange(clampQty(safeQty - stepSize))}
          aria-label="Kurangi jumlah kilogram"
          className="m3-icon-btn bg-[var(--md-sys-color-surface-container-high)]"
        >
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="relative flex-1">
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            min={minOrder}
            max={maxStock}
            value={safeQty}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (Number.isFinite(val)) onVolumeChange(val);
            }}
            onBlur={() => onVolumeChange(clampQty(volumeKg))}
            aria-label="Jumlah pesanan dalam kilogram"
            className="m3-input num text-base text-center w-full pr-10"
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
            kg
          </span>
        </div>

        <button
          type="button"
          disabled={safeQty >= maxStock}
          onClick={() => onVolumeChange(clampQty(safeQty + stepSize))}
          aria-label="Tambah jumlah kilogram"
          className="m3-icon-btn bg-[var(--md-sys-color-surface-container-high)]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div
        className="rounded-xl px-4 py-3 flex items-baseline justify-between gap-3 num"
        style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
      >
        <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
          Estimasi Subtotal ({safeQty} kg)
        </span>
        <strong className="font-display text-lg font-extrabold text-[var(--md-sys-color-on-surface)]">
          {formatRupiah(estSubtotal)}
        </strong>
      </div>
    </div>
  );

  const mobileBar = (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 num">
        <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
          Estimasi Subtotal ({safeQty} kg)
        </span>
        <strong className="font-display text-base font-extrabold text-[var(--md-sys-color-primary)]">
          {formatRupiah(estSubtotal)}
        </strong>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            onVolumeChange(safeQty);
            onAddToCart(e, safeQty);
          }}
          className="m3-btn m3-btn-tonal flex-1"
        >
          {cartJustAdded ? (
            <Check className="w-4 h-4 al-icon-bloom" aria-hidden="true" />
          ) : (
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{cartJustAdded ? "Masuk!" : "Keranjang"}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onVolumeChange(safeQty);
            onProceedCheckout();
          }}
          className="m3-btn m3-btn-filled flex-[1.3]"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>Lanjut Pesan</span>
        </button>
      </div>
    </div>
  );

  return (
    <AppShell
      requiredRole="BUYER_OR_PUBLIC"
      badgeCount={orderCount}
      showTopBar={true}
      mobileBottomBar={mobileBar}
    >
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="m3-btn m3-btn-tonal m3-btn-sm">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Katalog</span>
        </button>
        <span className="font-display text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
          Detail Produk
        </span>
      </div>

      <div className="m3-view-enter space-y-8 pb-4 lg:pb-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Image, Title, Specs, Chart, Description, Reviews */}
          <div className="lg:col-span-7 space-y-6 min-w-0">
            <div className="space-y-4">
              <div className="relative aspect-[16/10] max-h-[380px] rounded-2xl overflow-hidden w-full bg-[var(--md-sys-color-surface-container-high)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- supports static and local compressed photo */}
                <img
                  src={product.img}
                  alt={product.name}
                  decoding="async"
                  className="w-full h-full object-cover block"
                />
                {savePct > 0 ? (
                  <span className="pill-hemat num absolute top-3 left-3 px-3 py-1 text-xs">
                    Hemat {savePct}% dari pasar konsumen
                  </span>
                ) : null}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  <span className="font-display font-bold text-[var(--md-sys-color-on-surface)]">
                    {categoryLabel(product.cat)}
                  </span>
                  <span aria-hidden="true">•</span>
                  <span className="pill-mutu">{gradeLabel(product.qualityGrade)}</span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight m-0">
                  {product.name}
                </h1>

                {/* Mobile-only price block (hidden on lg+ to avoid duplication with right Order Box) */}
                <div className="lg:hidden flex flex-wrap items-baseline gap-2 pt-1 num">
                  <span className="font-display text-2xl font-extrabold text-[var(--md-sys-color-primary)]">
                    {formatRupiah(unitPrice)}
                  </span>
                  <span className="text-sm text-[var(--md-sys-color-on-surface-variant)]">/kg</span>
                  {consumerRef > unitPrice ? (
                    <span className="text-sm line-through text-[var(--md-sys-color-on-surface-variant)]">
                      {formatRupiah(consumerRef)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Mobile-only Quantity Stepper so mobile users can pick kg before sticky bar */}
            <section className="lg:hidden tonal-card space-y-3">
              {qtyStepperControl("detail-qty-mobile")}
              <div className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
                <span>Dana aman di Escrow hingga timbang aktual</span>
              </div>
            </section>

            {/* Specifications */}
            <div className="m3-group">
              {specItems.map(({ Icon, label, value }) => (
                <div key={label} className="m3-group-item flex items-center justify-between gap-3 py-4 px-4">
                  <div className="flex items-center gap-3 text-sm min-w-0 text-[var(--md-sys-color-on-surface-variant)]">
                    <span className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)]">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="truncate">{label}</span>
                  </div>
                  <span className="font-display text-sm font-bold text-right num">{value}</span>
                </div>
              ))}
            </div>

            {/* Mobile-only Farmer Card (shown in right sticky column on lg+) */}
            <div className="lg:hidden tonal-card flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onOpenFarmerProfile(product.farmerId, "detail")}
                className="flex items-center gap-3 bg-transparent border-none p-1 text-left cursor-pointer min-w-0 flex-1 rounded-2xl text-[var(--md-sys-color-on-surface)]"
              >
                <div className="w-12 h-12 rounded-2xl overflow-hidden flex items-center justify-center font-display text-base font-extrabold shrink-0 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                  {avatar ? (
                    /* eslint-disable-next-line @next/next/no-img-element -- farmer avatar */
                    <img src={avatar} alt={product.farmerName} className="w-full h-full object-cover" />
                  ) : (
                    product.farmerName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base font-extrabold truncate">{product.farmerName}</div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold mt-0.5 text-[var(--md-sys-color-on-surface-variant)] num">
                    <Star className="w-3.5 h-3.5 fill-current shrink-0 text-[var(--m3-warning-accent)]" aria-hidden="true" />
                    <span className="text-[var(--md-sys-color-on-surface)] font-bold">{product.farmerRating}</span>
                    <span>• {shortDistrict || product.origin} ({product.distKm} km)</span>
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onOpenChat(product)}
                className="m3-btn m3-btn-outlined m3-btn-sm shrink-0"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Chat Petani</span>
              </button>
            </div>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold m-0">Tren Harga Pasar 7 Hari (Bapanas / SILINDA)</h2>
              <PriceBarChart benchmark={benchmark} bidPrice={bidPrice} />
            </section>

            <section className="tonal-card space-y-2">
              <h2 className="text-lg font-semibold m-0">Deskripsi Produk</h2>
              <p className="text-sm leading-relaxed m-0 text-[var(--md-sys-color-on-surface-variant)]">
                {product.description}
              </p>
            </section>

            <section className="tonal-card space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold m-0 num">
                  Ulasan Pembeli ({product.reviews.length})
                </h2>
                <span className="inline-flex items-center gap-1 text-sm font-bold num text-[var(--md-sys-color-primary)]">
                  <Star className="w-4 h-4 fill-current text-[var(--m3-warning-accent)]" aria-hidden="true" />
                  <span>{product.farmerRating} / 5.0</span>
                </span>
              </div>

              {product.reviews.length === 0 ? (
                <p className="text-sm m-0 text-[var(--md-sys-color-on-surface-variant)]">
                  Belum ada ulasan untuk produk ini.
                </p>
              ) : (
                <div className="space-y-3">
                  {product.reviews.map((r, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl p-4 space-y-2 bg-[var(--md-sys-color-surface-container)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold">{r.buyer}</span>
                        <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{r.date}</span>
                      </div>
                      <div className="flex items-center gap-0.5 text-[var(--m3-warning-accent)]">
                        {Array.from({ length: r.rating }).map((_, sIdx) => (
                          <Star key={sIdx} className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        ))}
                      </div>
                      <p className="text-sm m-0 text-[var(--md-sys-color-on-surface-variant)]">{r.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN (Desktop Sticky Order & Decision Support Stack) */}
          <aside className="hidden lg:flex lg:col-span-5 lg:sticky lg:top-20 self-start flex-col space-y-4">
            {/* 1. Order Box */}
            <section className="tonal-card space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                    Harga Petani
                  </span>
                  {savePct > 0 ? (
                    <span className="pill-hemat num">Hemat {savePct}%</span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-baseline gap-2 num">
                  <span className="font-display text-3xl font-extrabold text-[var(--md-sys-color-primary)] leading-none">
                    {formatRupiah(unitPrice)}
                  </span>
                  <span className="text-sm text-[var(--md-sys-color-on-surface-variant)]">/kg</span>
                  {consumerRef > unitPrice ? (
                    <span className="text-sm line-through text-[var(--md-sys-color-on-surface-variant)]">
                      {formatRupiah(consumerRef)}
                    </span>
                  ) : null}
                </div>

                <div className="text-xs num text-[var(--md-sys-color-on-surface-variant)]">
                  Stok tersedia <strong className="text-[var(--md-sys-color-on-surface)]">{product.stockKg} kg</strong> • Minimal order {minOrder} kg
                </div>
              </div>

              <div className="pt-3 border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]">
                {qtyStepperControl("detail-qty-desktop")}
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onVolumeChange(safeQty);
                    onProceedCheckout();
                  }}
                  className="m3-btn m3-btn-filled m3-btn-lg w-full"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Lanjut Pesan</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    onVolumeChange(safeQty);
                    onAddToCart(e);
                  }}
                  className="m3-btn m3-btn-tonal w-full"
                >
                  {cartJustAdded ? (
                    <Check className="w-4 h-4 al-icon-bloom" aria-hidden="true" />
                  ) : (
                    <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{cartJustAdded ? "Masuk Keranjang!" : "Tambah ke Keranjang"}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] pt-1">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
                <span>Dana aman di Escrow hingga timbang aktual</span>
              </div>
            </section>

            {/* 2. Compact Farmer / Poktan Card */}
            <section className="tonal-card space-y-3">
              <button
                type="button"
                onClick={() => onOpenFarmerProfile(product.farmerId, "detail")}
                className="flex items-center gap-3 w-full bg-transparent border-none p-0 text-left cursor-pointer text-[var(--md-sys-color-on-surface)]"
              >
                <div className="w-12 h-12 rounded-2xl overflow-hidden flex items-center justify-center font-display text-base font-extrabold shrink-0 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                  {avatar ? (
                    /* eslint-disable-next-line @next/next/no-img-element -- farmer avatar */
                    <img src={avatar} alt={product.farmerName} className="w-full h-full object-cover" />
                  ) : (
                    product.farmerName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-display text-base font-extrabold truncate">
                    {product.farmerName}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs num text-[var(--md-sys-color-on-surface-variant)]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {shortDistrict || product.origin} ({product.distKm} km)
                      </span>
                    </span>
                    <span aria-hidden="true">•</span>
                    <span className="inline-flex items-center gap-1 font-bold text-[var(--md-sys-color-on-surface)]">
                      <Star className="w-3.5 h-3.5 fill-current text-[var(--m3-warning-accent)]" aria-hidden="true" />
                      <span>{product.farmerRating}</span>
                    </span>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenChat(product)}
                className="m3-btn m3-btn-outlined m3-btn-sm w-full"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Chat Petani</span>
              </button>
            </section>

            {/* 3. Compact Price Reference Card (only when reference data is available) */}
            {hasPriceRef ? (
              <section className="tonal-card space-y-3">
                <div className="flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" aria-hidden="true" />
                  <h2 className="text-sm font-bold m-0">Perbandingan Acuan Harga</h2>
                </div>

                <dl className="space-y-2 text-xs sm:text-sm num m-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="text-[var(--md-sys-color-on-surface-variant)]">Harga Petani Ini</dt>
                    <dd className="font-display font-extrabold text-[var(--md-sys-color-primary)]">
                      {formatRupiah(unitPrice)}/kg
                    </dd>
                  </div>
                  {refPrice > 0 ? (
                    <div className="flex items-baseline justify-between gap-2">
                      <dt className="text-[var(--md-sys-color-on-surface-variant)]">Acuan Produsen Bapanas</dt>
                      <dd className="font-semibold text-[var(--md-sys-color-on-surface)]">
                        {formatRupiah(refPrice)}/kg
                      </dd>
                    </div>
                  ) : null}
                  {consumerRef > 0 ? (
                    <div className="flex items-baseline justify-between gap-2">
                      <dt className="text-[var(--md-sys-color-on-surface-variant)]">Rata-rata Pasar Konsumen</dt>
                      <dd className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        {formatRupiah(consumerRef)}/kg
                      </dd>
                    </div>
                  ) : null}
                </dl>

                {savingPerKg > 0 ? (
                  <div className="rounded-xl px-3 py-2 text-xs font-bold num m3-guard-green">
                    Lebih hemat {formatRupiah(savingPerKg)}/kg dibanding pasar konsumen
                  </div>
                ) : null}
              </section>
            ) : null}
          </aside>
        </div>

        {/* FULL-WIDTH BOTTOM RECOMMENDATIONS SECTION */}
        {loadingCatalog && recommendations.length === 0 ? (
          <section className="space-y-4 pt-2" aria-busy="true" aria-label="Memuat rekomendasi produk">
            <div className="h-6 w-72 max-w-full rounded-lg animate-pulse bg-[var(--md-sys-color-surface-container-high)]" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-72 rounded-3xl animate-pulse bg-[var(--md-sys-color-surface-container-low)]"
                />
              ))}
            </div>
          </section>
        ) : recommendations.length > 0 ? (
          <section className="space-y-4 pt-2" aria-label={recTitle}>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold m-0">{recTitle}</h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] m-0">
                Gabungkan belanja dari kebun atau area searah untuk menghemat ongkir armada
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recommendations.map((rec) => (
                <ProductCard
                  key={`rec-detail-${rec.stockId || rec.slug}`}
                  product={rec}
                  onSelect={onSelectProduct}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
