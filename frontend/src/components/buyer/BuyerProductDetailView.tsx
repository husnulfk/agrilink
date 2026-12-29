"use client";

import React from "react";
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  MapPin,
  MessageCircle,
  Package,
  ShoppingCart,
  Star,
  Thermometer,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PriceBarChart } from "@/components/PriceBarChart";
import { gradeLabel } from "@/components/StatusBadges";
import { getUserAvatar } from "@/lib/activity";
import { formatRupiah } from "@/lib/api";
import type { MarketplaceProduct } from "@/lib/marketplace";
import type { MarketBenchmark } from "@/types/api";

interface BuyerProductDetailViewProps {
  product: MarketplaceProduct;
  orderCount: number;
  refPrice: number;
  consumerRef: number;
  savePct: number;
  bidPrice: number;
  benchmark: MarketBenchmark | null;
  cartJustAdded: boolean;
  onBack: () => void;
  onAddToCart: () => void;
  onProceedCheckout: () => void;
  onOpenFarmerProfile: (farmerId: string, from: "detail") => void;
  onOpenChat: (product: MarketplaceProduct) => void;
}

export function BuyerProductDetailView({
  product,
  orderCount,
  refPrice,
  consumerRef,
  savePct,
  bidPrice,
  benchmark,
  cartJustAdded,
  onBack,
  onAddToCart,
  onProceedCheckout,
  onOpenFarmerProfile,
  onOpenChat,
}: BuyerProductDetailViewProps) {
  const avatar = getUserAvatar(product.farmerId);
  const specItems = [
    { Icon: MapPin, label: "Lokasi Kebun", value: `${product.origin} (${product.distKm} km)` },
    { Icon: Calendar, label: "Jadwal Panen", value: `${product.harvestLabel} (${product.harvestDateText})` },
    { Icon: Thermometer, label: "Penyimpanan", value: product.storage },
    { Icon: Award, label: "Standar Mutu", value: gradeLabel(product.qualityGrade) },
    { Icon: Package, label: "Stok dan Minimal Order", value: `Stok ${product.stockKg} kg (min. ${product.minOrder} kg)` },
  ];

  const mobileBar = (
    <div className="flex items-center gap-2.5">
      <button type="button" onClick={onAddToCart} className="m3-btn m3-btn-tonal flex-1">
        {cartJustAdded ? (
          <Check className="w-4 h-4 al-icon-bloom" aria-hidden="true" />
        ) : (
          <ShoppingCart className="w-4 h-4" aria-hidden="true" />
        )}
        <span>{cartJustAdded ? "Masuk!" : "Keranjang"}</span>
      </button>
      <button type="button" onClick={onProceedCheckout} className="m3-btn m3-btn-filled flex-[1.3]">
        <Check className="w-4 h-4" aria-hidden="true" />
        <span>Lanjut Pesan</span>
      </button>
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

      <div className="m3-view-enter grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-3">
            <div className="relative aspect-16/10 rounded-[28px] overflow-hidden w-full bg-[var(--md-sys-color-surface-container-high)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- supports static and local compressed photo */}
              <img
                src={product.img}
                alt={product.name}
                decoding="async"
                className="w-full h-full object-cover block"
              />
              {savePct > 0 ? (
                <span className="pill-hemat absolute top-3.5 left-3.5 px-3.5 py-1.5 text-xs">
                  Hemat {savePct}% dari pasar konsumen
                </span>
              ) : null}
            </div>

            <h1 className="text-2xl sm:text-[28px] font-extrabold m-0">{product.name}</h1>
            <div className="flex flex-wrap items-baseline gap-2.5 num">
              <span className="font-display text-[26px] font-extrabold text-[var(--md-sys-color-primary)]">
                {formatRupiah(product.price > 0 ? product.price : refPrice)}
              </span>
              <span className="text-sm text-[var(--md-sys-color-on-surface-variant)]">per kg</span>
              {consumerRef > (product.price > 0 ? product.price : refPrice) ? (
                <span className="text-sm line-through text-[var(--md-sys-color-outline)]">
                  {formatRupiah(consumerRef)}
                </span>
              ) : null}
            </div>
          </div>

          <div className="m3-group">
            {specItems.map(({ Icon, label, value }) => (
              <div key={label} className="m3-group-item flex items-center justify-between gap-3 py-3.5 px-4">
                <div className="flex items-center gap-3 text-sm min-w-0 text-[var(--md-sys-color-on-surface-variant)]">
                  <span className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)]">
                    <Icon className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                  <span className="truncate">{label}</span>
                </div>
                <span className="font-display text-sm font-bold text-right num">{value}</span>
              </div>
            ))}
          </div>

          <div className="tonal-card flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onOpenFarmerProfile(product.farmerId, "detail")}
              className="flex items-center gap-3 bg-transparent border-none p-1 text-left cursor-pointer min-w-0 flex-1 rounded-2xl text-[var(--md-sys-color-on-surface)]"
            >
              <div className="w-12 h-12 rounded-2xl overflow-hidden flex items-center justify-center font-display text-[15px] font-extrabold shrink-0 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                {avatar ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- farmer avatar */
                  <img src={avatar} alt={product.farmerName} className="w-full h-full object-cover" />
                ) : (
                  product.farmerName.slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="font-display text-[15.5px] font-extrabold truncate">{product.farmerName}</div>
                <div className="flex items-center gap-1.5 text-xs font-bold mt-0.5 text-[var(--md-sys-color-primary)]">
                  <Star className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                  <span className="num">{product.farmerRating}</span>
                  <span>({product.farmerDeals} transaksi selesai)</span>
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onOpenChat(product)}
              className="m3-btn m3-btn-tonal m3-btn-sm shrink-0"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>Tanya Petani</span>
            </button>
          </div>

          <section className="space-y-2.5">
            <h2 className="text-[15px] font-extrabold m-0">Tren Harga Pasar 7 Hari (Bapanas / SILINDA)</h2>
            <PriceBarChart benchmark={benchmark} bidPrice={bidPrice} />
          </section>

          <section className="tonal-card space-y-2">
            <h2 className="text-[15px] font-extrabold m-0">Deskripsi Produk</h2>
            <p className="text-sm leading-relaxed m-0 text-[var(--md-sys-color-on-surface-variant)]">
              {product.description}
            </p>
          </section>

          <section className="tonal-card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-extrabold m-0">Ulasan Pembeli ({product.reviews.length})</h2>
              <span className="inline-flex items-center gap-1 text-sm font-bold num text-[var(--md-sys-color-primary)]">
                <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                {product.farmerRating} / 5.0
              </span>
            </div>

            {product.reviews.length === 0 ? (
              <p className="text-sm m-0 text-[var(--md-sys-color-on-surface-variant)]">
                Belum ada ulasan untuk produk ini.
              </p>
            ) : (
              <div className="space-y-2">
                {product.reviews.map((r, idx) => (
                  <div
                    key={idx}
                    className="rounded-[18px] p-3.5 space-y-1.5 bg-[var(--md-sys-color-surface-container)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold">{r.buyer}</span>
                      <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{r.date}</span>
                    </div>
                    <div className="flex items-center gap-0.5 text-[var(--md-sys-color-tertiary)]">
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

        <aside className="hidden lg:flex lg:col-span-5 sticky top-4 tonal-card flex-col gap-3">
          <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">Harga Petani</div>
          <div className="flex items-baseline gap-2 num">
            <span className="font-display text-[26px] font-extrabold text-[var(--md-sys-color-primary)]">
              {formatRupiah(product.price > 0 ? product.price : refPrice)}
            </span>
            <span className="text-sm text-[var(--md-sys-color-on-surface-variant)]">/kg</span>
          </div>
          <div className="text-sm num text-[var(--md-sys-color-on-surface-variant)]">
            Stok tersedia {product.stockKg} kg (minimal {product.minOrder} kg)
          </div>
          <div className="space-y-2.5 pt-2">
            <button type="button" onClick={onProceedCheckout} className="m3-btn m3-btn-filled w-full">
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Lanjut Pesan</span>
            </button>
            <button type="button" onClick={onAddToCart} className="m3-btn m3-btn-tonal w-full">
              {cartJustAdded ? (
                <Check className="w-4 h-4 al-icon-bloom" aria-hidden="true" />
              ) : (
                <ShoppingCart className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{cartJustAdded ? "Masuk Keranjang!" : "Tambah ke Keranjang"}</span>
            </button>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
