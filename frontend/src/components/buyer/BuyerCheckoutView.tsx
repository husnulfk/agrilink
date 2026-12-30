"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Check, ShoppingCart } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CheckoutDeliveryPayment } from "@/components/buyer/CheckoutDeliveryPayment";
import { CheckoutSummaryAside } from "@/components/buyer/CheckoutSummaryAside";
import { QrisPaymentModal } from "@/components/buyer/QrisPaymentModal";
import { formatRupiah } from "@/lib/api";
import { calcLocalBackwardSchedule, formatWibTime } from "@/lib/backwardSchedule";
import { IS_DEMO_AUTH_ENABLED } from "@/lib/demoAuth";
import type { MarketplaceProduct } from "@/lib/marketplace";
import type { BuyerAddressAPI, SmartPoolSearchResult, User } from "@/types/api";

interface BuyerCheckoutViewProps {
  user: User | null;
  product: MarketplaceProduct;
  orderCount: number;
  slots: readonly string[];
  volumeKg: number;
  bidPrice: number;
  liveGuardrail: "GREEN" | "YELLOW" | "RED";
  datePreset: "TOMORROW" | "2DAYS";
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
  estWeightKg: number;
  estFleet: string;
  estShipping: number;
  estDistrict: string;
  totalAmount: number;
  estGrandTotal: number;
  estDpAmount: number;
  totalSaving: number;
  onBack: () => void;
  onVolumeChange: (kg: number) => void;
  onSelectDatePreset: (preset: "TOMORROW" | "2DAYS") => void;
  onSlotChange: (slot: string) => void;
  onAddressChange: (addr: string) => void;
  onNoteChange: (note: string) => void;
  onDpChange: (pct: 30 | 50 | 100) => void;
  onPaymentMethodChange: (method: "QRIS" | "VA_BRI" | "VA_BCA") => void;
  onAddToCart: () => void;
  onClickPay: () => void;
  onConfirmCheckout: () => Promise<{ refCode: string; orderId?: string }>;
  onCancelConfirm: () => void;
  onViewOrders: () => void;
  onQuickBuyerLogin: () => void;
}

export function BuyerCheckoutView({
  user,
  product,
  orderCount,
  slots,
  volumeKg,
  bidPrice,
  liveGuardrail,
  datePreset,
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
  estWeightKg,
  estFleet,
  estShipping,
  estDistrict,
  totalAmount,
  estGrandTotal,
  estDpAmount,
  totalSaving,
  onBack,
  onVolumeChange,
  onSelectDatePreset,
  onSlotChange,
  onAddressChange,
  onNoteChange,
  onDpChange,
  onPaymentMethodChange,
  onAddToCart,
  onClickPay,
  onConfirmCheckout,
  onCancelConfirm,
  onViewOrders,
  onQuickBuyerLogin,
}: BuyerCheckoutViewProps) {
  const pkg = searchResult?.pooling_package || null;
  const unitBidPrice = pkg ? Math.round(totalAmount / Math.max(1, estWeightKg)) : bidPrice;
  const [selectedAddress, setSelectedAddress] = React.useState<BuyerAddressAPI | null>(null);
  const handleSelectAddress = (addr: BuyerAddressAPI | null) => {
    setSelectedAddress(addr);
    if (addr?.full_address) {
      onAddressChange(addr.full_address);
    }
  };

  const payLabel = paymentMethod.replace("_", " ");
  const payDisabled = liveGuardrail === "RED" || searching || checkingOut;
  const payText = searching ? "Memvalidasi Stok..." : checkingOut ? "Memproses..." : "Bayar Sekarang";

  const mobileDock = (
    <div className="flex items-center gap-3">
      <div className="flex-1 num">
        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
          {dpPercent === 100 ? "Lunas 100%" : `DP ${dpPercent}%`} ({payLabel})
        </div>
        <div className="font-display text-lg font-extrabold text-[var(--md-sys-color-primary)]">
          {formatRupiah(estDpAmount)}
        </div>
      </div>
      <button type="button" disabled={payDisabled} onClick={onClickPay} className="m3-btn m3-btn-filled flex-[1.2]">
        {searching ? "Menyiapkan..." : checkingOut ? "Memproses..." : "Bayar Sekarang"}
      </button>
    </div>
  );

  return (
    <AppShell
      requiredRole="BUYER_OR_PUBLIC"
      badgeCount={orderCount}
      showTopBar={true}
      hideSearchBar={true}
      mobileBottomBar={mobileDock}
    >
      <div className="space-y-2.5">
        <button type="button" onClick={onBack} className="m3-btn m3-btn-tonal m3-btn-sm">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Produk</span>
        </button>
        <h1 className="m3-page-title">Konfirmasi Pesanan</h1>
      </div>

      {!user || user.role !== "BUYER" ? (
        <div className="p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
          <div className="text-sm sm:text-base font-medium">
            {user?.role === "FARMER"
              ? `Anda masuk sebagai Petani (${user.name}). Masuk dengan akun Pembeli untuk membuat pesanan.`
              : "Masuk dengan akun Pembeli untuk memesan stok petani dan menerbitkan nota."}
          </div>
          <div className="flex flex-wrap gap-2">
            {IS_DEMO_AUTH_ENABLED ? (
              <button type="button" disabled={switchingBuyer} onClick={onQuickBuyerLogin} className="m3-btn m3-btn-filled m3-btn-sm">
                {switchingBuyer ? "Memproses..." : "Masuk Pembeli (Demo)"}
              </button>
            ) : null}
            <Link
              href="/login"
              className={`m3-btn ${IS_DEMO_AUTH_ENABLED ? "m3-btn-outlined" : "m3-btn-filled"} m3-btn-sm`}
            >
              Halaman Masuk
            </Link>
          </div>
        </div>
      ) : null}

      <div className="m3-view-enter grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Step 1: Barang, Jumlah & Jadwal */}
          <section className="tonal-card space-y-5">
            <div className="rounded-2xl p-4 flex items-center gap-4 bg-[var(--md-sys-color-surface-container)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- product thumbnail */}
              <img src={product.img} alt={product.name} decoding="async" className="w-14 h-14 rounded-xl object-cover shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="font-display text-base font-extrabold truncate">{product.name}</div>
                <div className="text-xs font-bold num mt-0.5 text-[var(--md-sys-color-primary)]">
                  {formatRupiah(unitBidPrice)}/kg
                </div>
                <div className="text-xs mt-0.5 truncate num text-[var(--md-sys-color-on-surface-variant)]">
                  {pkg
                    ? `${pkg.farmer_count} petani di ${pkg.origin_area}`
                    : `${product.farmerName} — ${product.origin} (${product.distKm} km)`}
                </div>
              </div>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_40%,transparent)]">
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
                <div className="grid grid-cols-2 gap-2">
                  {slots.slice(0, 2).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => onSlotChange(slot)}
                      className={`m3-chip justify-center px-2.5 text-xs whitespace-nowrap ${deliverySlot === slot ? "active" : ""}`}
                    >
                      {deliverySlot === slot ? <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : null}
                      <span>{slot}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs num m-0 text-[var(--md-sys-color-on-surface-variant)]">
                  Jadwal hulu: petani mulai panen maks. pukul{" "}
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    {formatWibTime(
                      calcLocalBackwardSchedule(
                        deliverySlot,
                        product.distKm || 0,
                        datePreset === "2DAYS" ? 2 : 1
                      ).harvestDeadlineAt
                    )}{" "}
                    WIB
                  </strong>{" "}
                  agar tiba segar.
                </p>
              </div>
            </div>

            {error ? (
              <div role="alert" className="p-3.5 rounded-2xl m3-guard-red text-sm font-medium">{error}</div>
            ) : null}
          </section>

          <CheckoutDeliveryPayment
            idPrefix="chk"
            user={user}
            selectedAddress={selectedAddress}
            onSelectAddress={handleSelectAddress}
            deliveryNote={deliveryNote}
            dpPercent={dpPercent}
            paymentMethod={paymentMethod}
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

      <QrisPaymentModal
        open={confirmOpen}
        amount={estDpAmount}
        dpPercent={dpPercent}
        itemSummary={`${product.name} ${estWeightKg} kg`}
        onConfirmPayment={onConfirmCheckout}
        onClose={onCancelConfirm}
        onViewOrders={onViewOrders}
      />
    </AppShell>
  );
}
