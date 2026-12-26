"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Clock,
  RefreshCw,
  Search,
  ShoppingCart,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CheckoutDeliveryPayment } from "@/components/buyer/CheckoutDeliveryPayment";
import { CheckoutSummaryAside } from "@/components/buyer/CheckoutSummaryAside";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { formatDateIndo } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import { SAVED_ADDRESSES, type MarketplaceProduct } from "@/lib/marketplace";
import type { SmartPoolSearchResult, User } from "@/types/api";

interface BuyerCheckoutViewProps {
  user: User | null;
  product: MarketplaceProduct;
  orderCount: number;
  slots: readonly string[];
  volumeKg: number;
  bidPrice: number;
  refPrice: number;
  consumerRef: number;
  sliderMin: number;
  sliderMax: number;
  sliderVal: number;
  fix95: number;
  liveGuardrail: "GREEN" | "YELLOW" | "RED";
  guardText: string;
  datePreset: "TOMORROW" | "2DAYS";
  deliveryDate: string;
  deliverySlot: string;
  deliveryAddress: string;
  deliveryNote: string;
  dpPercent: 30 | 50 | 100;
  paymentMethod: "QRIS" | "VA_BRI" | "VA_BCA";
  searchResult: SmartPoolSearchResult | null;
  searching: boolean;
  checkingOut: boolean;
  switchingBuyer: boolean;
  cartJustAdded: boolean;
  confirmOpen: boolean;
  error: string | null;
  expiredError: boolean;
  remainingSec: number;
  estWeightKg: number;
  estFleet: string;
  estShipping: number;
  estDistrict: string;
  totalAmount: number;
  estGrandTotal: number;
  estDpAmount: number;
  totalSaving: number;
  formatCountdown: (sec: number) => string;
  onBack: () => void;
  onVolumeChange: (kg: number) => void;
  onBidPriceChange: (price: number) => void;
  onSelectDatePreset: (preset: "TOMORROW" | "2DAYS") => void;
  onSlotChange: (slot: string) => void;
  onAddressChange: (addr: string) => void;
  onNoteChange: (note: string) => void;
  onDpChange: (pct: 30 | 50 | 100) => void;
  onPaymentMethodChange: (method: "QRIS" | "VA_BRI" | "VA_BCA") => void;
  onRunSearch: () => void;
  onAddToCart: () => void;
  onClickPay: () => void;
  onConfirmCheckout: () => void;
  onCancelConfirm: () => void;
  onQuickBuyerLogin: () => void;
  onNotify: (msg: string) => void;
}

export function BuyerCheckoutView({
  user,
  product,
  orderCount,
  slots,
  volumeKg,
  bidPrice,
  refPrice,
  consumerRef,
  sliderMin,
  sliderMax,
  sliderVal,
  fix95,
  liveGuardrail,
  guardText,
  datePreset,
  deliveryDate,
  deliverySlot,
  deliveryAddress,
  deliveryNote,
  dpPercent,
  paymentMethod,
  searchResult,
  searching,
  checkingOut,
  switchingBuyer,
  cartJustAdded,
  confirmOpen,
  error,
  expiredError,
  remainingSec,
  estWeightKg,
  estFleet,
  estShipping,
  estDistrict,
  totalAmount,
  estGrandTotal,
  estDpAmount,
  totalSaving,
  formatCountdown,
  onBack,
  onVolumeChange,
  onBidPriceChange,
  onSelectDatePreset,
  onSlotChange,
  onAddressChange,
  onNoteChange,
  onDpChange,
  onPaymentMethodChange,
  onRunSearch,
  onAddToCart,
  onClickPay,
  onConfirmCheckout,
  onCancelConfirm,
  onQuickBuyerLogin,
  onNotify,
}: BuyerCheckoutViewProps) {
  const pkg = searchResult?.pooling_package || null;
  const sliderPct =
    sliderMax > sliderMin
      ? Math.min(100, Math.max(0, ((sliderVal - sliderMin) / (sliderMax - sliderMin)) * 100))
      : 100;
  const unitBidPrice = pkg ? Math.round(totalAmount / Math.max(1, estWeightKg)) : bidPrice;
  const payLabel = paymentMethod.replace("_", " ");
  const payDisabled = liveGuardrail === "RED" || searching || checkingOut;
  const payText = searching ? "Menyiapkan Paket..." : checkingOut ? "Memproses..." : "Bayar Sekarang";

  const mobileDock = (
    <div className="flex items-center gap-3">
      <div className="flex-1 num">
        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
          {dpPercent === 100 ? "Lunas 100%" : `DP ${dpPercent}%`} ({payLabel})
        </div>
        <div className="font-display text-[17px] font-extrabold text-[var(--md-sys-color-primary)]">
          {formatRupiah(estDpAmount)}
        </div>
      </div>
      <button type="button" disabled={payDisabled} onClick={onClickPay} className="m3-btn m3-btn-filled flex-[1.2]">
        {searching ? "Menyiapkan..." : checkingOut ? "Memproses..." : "Bayar Sekarang"}
      </button>
    </div>
  );

  return (
    <AppShell requiredRole="BUYER_OR_PUBLIC" badgeCount={orderCount} showTopBar={true} mobileBottomBar={mobileDock}>
      <div className="space-y-2.5">
        <button type="button" onClick={onBack} className="m3-btn m3-btn-tonal m3-btn-sm">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Produk</span>
        </button>
        <div>
          <h1 className="m3-page-title">Konfirmasi Pesanan</h1>
          <p className="m3-page-subtitle">Cek dulu ya jumlah, jadwal kirim, alamat, dan bayarnya!</p>
        </div>
      </div>

      {!user || user.role !== "BUYER" ? (
        <div className="p-4 rounded-[22px] flex flex-wrap items-center justify-between gap-3 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
          <div className="text-sm sm:text-base font-medium">
            {user?.role === "FARMER"
              ? `Anda masuk sebagai Petani (${user.name}). Masuk dengan akun Pembeli untuk membuat pesanan.`
              : "Masuk dengan akun Pembeli untuk memesan stok petani dan menerbitkan nota."}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={switchingBuyer} onClick={onQuickBuyerLogin} className="m3-btn m3-btn-filled m3-btn-sm">
              {switchingBuyer ? "Memproses..." : "Masuk Pembeli (Demo)"}
            </button>
            <Link href="/login" className="m3-btn m3-btn-outlined m3-btn-sm">
              Halaman Masuk
            </Link>
          </div>
        </div>
      ) : null}

      <div className="m3-view-enter grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Step 1: Barang, Jumlah, Harga Tawar & Jadwal */}
          <section className="tonal-card space-y-5">
            <div className="rounded-[20px] p-3.5 flex items-center gap-3.5 bg-[var(--md-sys-color-surface-container)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- product thumbnail */}
              <img src={product.img} alt={product.name} decoding="async" className="w-14 h-14 rounded-2xl object-cover shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="font-display text-base font-extrabold truncate">{product.name}</div>
                <div className="text-xs mt-0.5 truncate text-[var(--md-sys-color-on-surface-variant)]">
                  {pkg
                    ? `${pkg.farmer_count} petani di ${pkg.origin_area}`
                    : `${product.farmerName} — ${product.origin} (${product.distKm} km)`}
                </div>
              </div>
              <span
                className="inline-flex items-center gap-1.5 font-display num text-xs font-bold px-3 py-1.5 rounded-full shrink-0 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]"
                title="Batas waktu kunci stok"
              >
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{formatCountdown(remainingSec)}</span>
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-sm font-bold">Jumlah Pesanan</span>
                <span className="text-xs num text-[var(--md-sys-color-on-surface-variant)]">
                  Minimal {product.minOrder} kg
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[50, 80, 150].map((kg) => (
                  <button
                    key={kg}
                    type="button"
                    onClick={() => onVolumeChange(kg)}
                    className={`m3-chip ${volumeKg === kg ? "active" : ""}`}
                  >
                    {volumeKg === kg ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : null}
                    <span>{kg} kg</span>
                  </button>
                ))}
                <div className="inline-flex items-center gap-1.5 ml-auto sm:ml-0">
                  <input
                    type="number"
                    min={product.minOrder}
                    value={volumeKg}
                    onChange={(e) => onVolumeChange(Math.max(product.minOrder, Number(e.target.value) || product.minOrder))}
                    aria-label="Jumlah pesanan dalam kilogram"
                    className="m3-input num w-24 text-right min-h-[40px] py-1.5 px-3"
                  />
                  <span className="text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">kg</span>
                </div>
              </div>
            </div>

            <div className="rounded-[20px] p-4 space-y-3 bg-[var(--md-sys-color-surface-container)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">Harga Penawaran</div>
                  <strong className="font-display text-[17px] font-extrabold num">{formatRupiah(bidPrice)}/kg</strong>
                </div>
                <span
                  className={`px-3 py-1 rounded-full font-display text-xs font-bold num ${
                    liveGuardrail === "GREEN"
                      ? "m3-guard-green"
                      : liveGuardrail === "YELLOW"
                      ? "m3-guard-yellow"
                      : "m3-guard-red"
                  }`}
                >
                  {guardText}
                </span>
              </div>

              <div className="relative h-8.5 flex items-center">
                <div className="relative w-full h-4 rounded-full pointer-events-none bg-[var(--md-sys-color-surface-container-highest)]">
                  <div
                    className="absolute left-0 top-0 bottom-0 rounded-l-full rounded-r-sm bg-[var(--md-sys-color-primary)]"
                    style={{ width: `${sliderPct}%` }}
                  />
                  <div
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-8 rounded-full bg-[var(--md-sys-color-primary)]"
                    style={{
                      left: `${sliderPct}%`,
                      boxShadow: "0 0 0 5px var(--md-sys-color-surface-container)",
                    }}
                  />
                </div>
                <input
                  type="range"
                  min={sliderMin}
                  max={sliderMax}
                  step={200}
                  value={sliderVal}
                  onChange={(e) => onBidPriceChange(Number(e.target.value))}
                  aria-label="Harga tawar per kilogram"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-2"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs num text-[var(--md-sys-color-on-surface-variant)]">
                <span>Acuan petani {formatRupiah(refPrice)}/kg</span>
                <span>Pasar konsumen {formatRupiah(consumerRef)}/kg</span>
              </div>

              {liveGuardrail === "RED" ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-bold text-[var(--md-sys-color-error)]">Risiko ditolak petani</span>
                  <button
                    type="button"
                    onClick={() => {
                      onBidPriceChange(fix95);
                      onNotify(`Harga tawar baru ${formatRupiah(fix95)}/kg tersimpan`);
                    }}
                    className="m3-btn m3-btn-sm bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)]"
                  >
                    Sesuaikan {formatRupiah(fix95)}
                  </button>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="font-display text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                  Hari Pengiriman
                </div>
                <div className="flex flex-wrap gap-2">
                  {([["TOMORROW", "Besok"], ["2DAYS", "2 Hari Lagi"]] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onSelectDatePreset(key)}
                      className={`m3-chip ${datePreset === key ? "active" : ""}`}
                    >
                      {datePreset === key ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : null}
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-display text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                  Jam Tiba Armada
                </div>
                <div className="flex flex-wrap gap-2">
                  {slots.slice(0, 2).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => onSlotChange(slot)}
                      className={`m3-chip ${deliverySlot === slot ? "active" : ""}`}
                    >
                      {deliverySlot === slot ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : null}
                      <span>{slot}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 space-y-3 border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  {pkg
                    ? "Stok terkunci dan siap diteruskan ke petani"
                    : "Opsional: cek gabungan stok petani terdekat sebelum bayar"}
                </div>
                <button
                  type="button"
                  disabled={searching || liveGuardrail === "RED"}
                  onClick={onRunSearch}
                  className="m3-btn m3-btn-tonal m3-btn-sm shrink-0"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>{searching ? "Mencari Stok..." : pkg ? "Perbarui Stok" : "Cek Ketersediaan Stok"}</span>
                </button>
              </div>

              {error ? (
                <div role="alert" className="p-3.5 rounded-2xl m3-guard-red text-sm font-medium">{error}</div>
              ) : null}

              {expiredError && pkg ? (
                <div role="alert" className="p-3.5 rounded-2xl m3-guard-red flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
                  <span>Waktu kunci stok habis (15 menit).</span>
                  <button
                    type="button"
                    onClick={onRunSearch}
                    className="m3-btn m3-btn-sm bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)]"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Kunci Ulang</span>
                  </button>
                </div>
              ) : null}

              {pkg ? (
                <div className="p-3.5 rounded-2xl space-y-1 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                  <div className="text-sm font-bold">
                    Stok Tersedia: {pkg.total_volume_kg} kg dari {pkg.farmer_count} petani ({pkg.origin_area})
                  </div>
                  <div className="text-xs opacity-90">
                    Cadangan stok +{pkg.buffer_stock_kg} kg, daya segar saat tiba {pkg.arrival_freshness_days} hari
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          <CheckoutDeliveryPayment
            idPrefix="chk"
            userName={user?.name}
            addressOptions={SAVED_ADDRESSES}
            deliveryAddress={deliveryAddress}
            deliveryNote={deliveryNote}
            dpPercent={dpPercent}
            paymentMethod={paymentMethod}
            onAddressChange={onAddressChange}
            onNoteChange={onNoteChange}
            onDpChange={onDpChange}
            onPaymentMethodChange={onPaymentMethodChange}
          />
        </div>

        <CheckoutSummaryAside
          subtitle={`${product.name} (${estWeightKg} kg)`}
          subtotalLabel={`Subtotal (${estWeightKg} kg × ${formatRupiah(unitBidPrice)})`}
          subtotalValue={totalAmount}
          estFleet={estFleet}
          estShipping={estShipping}
          hubLabel={estDistrict}
          estGrandTotal={estGrandTotal}
          dpPercent={dpPercent}
          payLabel={payLabel}
          estDpAmount={estDpAmount}
          saving={totalSaving}
          payDisabled={payDisabled}
          payText={payText}
          onClickPay={onClickPay}
          secondaryAction={
            <button type="button" onClick={onAddToCart} className="m3-btn m3-btn-outlined w-full">
              {cartJustAdded ? (
                <Check className="w-4 h-4 al-icon-bloom" aria-hidden="true" />
              ) : (
                <ShoppingCart className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{cartJustAdded ? "Tersimpan di Keranjang!" : "Simpan ke Keranjang"}</span>
            </button>
          }
        />
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Bayar Sekarang"
        description="Kami meneruskan pesanan ke petani terdekat dan langsung menerbitkan nota."
        items={[
          { label: "Komoditas", value: product.name },
          { label: "Jumlah", value: `${estWeightKg} kg` },
          { label: "Jadwal Kirim", value: `${formatDateIndo(deliveryDate)} (${deliverySlot})` },
          { label: "Total + Ongkir", value: formatRupiah(estGrandTotal) },
          {
            label: `Tagihan Sekarang (${dpPercent === 100 ? "Lunas 100%" : `DP ${dpPercent}%`} via ${payLabel})`,
            value: formatRupiah(estDpAmount),
            highlight: true,
          },
        ]}
        confirmLabel="Bayar Sekarang"
        busy={checkingOut}
        onConfirm={onConfirmCheckout}
        onCancel={onCancelConfirm}
      />
    </AppShell>
  );
}
