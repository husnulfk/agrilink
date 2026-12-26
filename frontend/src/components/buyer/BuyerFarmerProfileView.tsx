"use client";

import React from "react";
import { ArrowLeft, MessageCircle, Star } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProductCard } from "@/components/ProductCard";
import { getUserAvatar } from "@/lib/activity";
import type { FarmerProfileInfo, MarketplaceProduct } from "@/lib/marketplace";

interface BuyerFarmerProfileViewProps {
  farmer: FarmerProfileInfo;
  farmerProducts: MarketplaceProduct[];
  fallbackProduct: MarketplaceProduct;
  orderCount: number;
  onBack: () => void;
  onOpenChat: (product: MarketplaceProduct) => void;
  onSelectProduct: (product: MarketplaceProduct) => void;
}

export function BuyerFarmerProfileView({
  farmer,
  farmerProducts,
  fallbackProduct,
  orderCount,
  onBack,
  onOpenChat,
  onSelectProduct,
}: BuyerFarmerProfileViewProps) {
  const avatar = getUserAvatar(farmer.id);
  const firstProd = farmerProducts[0] || fallbackProduct;
  const infoRows: Array<[string, string]> = [
    ["ID Akun Petani", `${farmer.id} (${farmer.joined})`],
    ["Kecepatan Respon", farmer.responseTime],
    ["Jadwal Petik Harian", farmer.harvestWindow],
    ["Fasilitas Pascapanen", farmer.facility],
  ];

  return (
    <AppShell requiredRole="BUYER_OR_PUBLIC" badgeCount={orderCount} showTopBar={false}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="m3-btn m3-btn-tonal m3-btn-sm">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali</span>
        </button>
        <button type="button" onClick={() => onOpenChat(firstProd)} className="m3-btn m3-btn-filled m3-btn-sm">
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          <span>Chat Petani</span>
        </button>
      </div>

      <section className="tonal-card p-0 overflow-hidden">
        <div className="photo-tile h-44 sm:h-52 w-full bg-[linear-gradient(135deg,#165227_0%,#2B733C_100%)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- farmer profile banner */}
          <img src={farmer.img} alt={farmer.name} decoding="async" />
          <div className="absolute inset-0 z-3 bg-[linear-gradient(180deg,rgba(10,28,15,0.1)_0%,rgba(10,28,15,0.72)_100%)]" />
          <div className="relative z-4 w-full self-end p-5 sm:p-6 flex flex-wrap items-end justify-between gap-3 text-white">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-full overflow-hidden flex items-center justify-center text-lg font-semibold shrink-0 bg-[#C4EED0] text-[#04210D]">
                {avatar ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- farmer avatar */
                  <img src={avatar} alt={farmer.name} className="w-full h-full object-cover" />
                ) : (
                  farmer.name.slice(0, 2).toUpperCase()
                )}
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold m-0 leading-tight">{farmer.name}</h1>
                <div className="text-sm opacity-90 mt-0.5">
                  {farmer.area} ({farmer.distKm} km dari Anda)
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-white/18">
              <Star className="w-4 h-4 fill-current text-[#FDD663]" aria-hidden="true" />
              <span className="num">{farmer.rating}</span>
              <span>({farmer.deals} transaksi)</span>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <p className="text-sm leading-relaxed m-0 text-[var(--md-sys-color-on-surface-variant)]">
            {farmer.bio}
          </p>

          <div className="m3-group">
            {infoRows.map(([label, val]) => (
              <div
                key={label}
                className="m3-group-item flex flex-wrap items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container)]"
              >
                <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">{label}</span>
                <span className="font-display text-sm font-bold text-right">{val}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="m3-section-rule space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m3-section-title">Produk yang Dijual {farmer.name}</h2>
          <span className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
            {farmerProducts.length} produk tersedia
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {farmerProducts.map((p) => (
            <ProductCard key={p.stockId || p.slug} product={p} onSelect={onSelectProduct} />
          ))}
        </div>
      </section>
    </AppShell>
  );
}
