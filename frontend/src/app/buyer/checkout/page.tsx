"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CheckoutDeliveryPayment } from "@/components/buyer/CheckoutDeliveryPayment";
import { CheckoutStep1Items } from "@/components/buyer/CheckoutStep1Items";
import { CheckoutSummaryAside } from "@/components/buyer/CheckoutSummaryAside";
import { QrisPaymentModal } from "@/components/buyer/QrisPaymentModal";
import { addDaysISO } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { buyerApi, formatRupiah } from "@/lib/api";
import { getDemoAccount, IS_DEMO_AUTH_ENABLED } from "@/lib/demoAuth";
import type { BuyerAddressAPI } from "@/types/api";

const DELIVERY_SLOTS = ["05.00 - 07.00 WIB", "08.00 - 10.00 WIB"];

function haversineRoadKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371.0;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.25;
}

function estimateLineShipping(weightKg: number, distKm: number) {
  const safeDist = Math.max(3, distKm || 12);
  const fleet =
    weightKg < 50 ? "MOTOR_BAK" : weightKg > 800 ? "ENGKEL" : "PICKUP_L300";
  const raw =
    fleet === "MOTOR_BAK"
      ? 15000 + safeDist * 2500
      : fleet === "ENGKEL"
      ? 120000 + safeDist * 7500
      : 45000 + safeDist * 4500;
  return {
    fleet,
    cost: Math.round(raw / 1000) * 1000,
  };
}

function BuyerCheckoutContent() {
  const { user, login } = useAuth();
  const { dark, showSnack } = useTheme();
  const {
    products,
    cart,
    deliveryAddress,
    setDeliveryAddress,
    deliveryNote,
    setDeliveryNote,
    saveOrderMeta,
    refreshCart,
    removeCartItem,
  } = useMarketplace();
  const router = useRouter();
  const searchParams = useSearchParams();
  const directStockId = searchParams.get("stockId") || searchParams.get("stock_id") || "";
  const directSlug = searchParams.get("commodity") || "";
  const directQtyParam = Number(searchParams.get("kg") || searchParams.get("quantity_kg") || 0);
  const isDirectMode = Boolean(directStockId || directSlug);

  const [datePreset, setDatePreset] = useState<"TOMORROW" | "2DAYS">("TOMORROW");
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [deliverySlot, setDeliverySlot] = useState<string>(DELIVERY_SLOTS[0]);
  const [dpPercent, setDpPercent] = useState<30 | 50 | 100>(30);
  const [paymentMethod, setPaymentMethod] = useState<"QRIS" | "VA_BRI" | "VA_BCA">(
    "QRIS"
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [switchingBuyer, setSwitchingBuyer] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [selectedAddress, setSelectedAddress] = useState<BuyerAddressAPI | null>(null);

  const handleSelectAddress = (addr: BuyerAddressAPI | null) => {
    setSelectedAddress(addr);
    if (addr?.full_address) {
      setDeliveryAddress(addr.full_address);
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => {
      setDeliveryDate(datePreset === "TOMORROW" ? addDaysISO(1) : addDaysISO(2));
    });
  }, [datePreset]);

  const selectedItems = useMemo(() => {
    if (isDirectMode) {
      const prod =
        (directStockId ? products.find((p) => p.stockId === directStockId) : undefined) ||
        (directSlug ? products.find((p) => p.slug === directSlug) : undefined);
      if (!prod) return [];
      const minOrd = prod.minOrder || 10;
      const qty =
        Number.isFinite(directQtyParam) && directQtyParam > 0
          ? Math.max(minOrd, Math.round(directQtyParam))
          : Math.max(minOrd, 50);
      return [
        {
          itemId: undefined,
          stockId: prod.stockId,
          slug: prod.slug,
          kg: qty,
          bid: prod.price,
          checked: true,
          prod,
        },
      ];
    }

    return cart
      .filter((ci) => ci.checked)
      .map((ci) => {
        const prod =
          (ci.stockId
            ? products.find((p) => p.stockId === ci.stockId)
            : undefined) || products.find((p) => p.slug === ci.slug);
        if (!prod) return null;
        // Always display and calculate using the farmer's live stock price.
        const liveBid = prod.price > 0 ? prod.price : ci.bid;
        return { ...ci, bid: liveBid, prod };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [isDirectMode, directStockId, directSlug, directQtyParam, cart, products]);

  const selKg = selectedItems.reduce((s, x) => s + x.kg, 0);
  const selVal = selectedItems.reduce((s, x) => s + x.kg * x.bid, 0);
  const selMarket = selectedItems.reduce((s, x) => s + x.kg * x.prod.market, 0);
  const selSave = Math.max(0, selMarket - selVal);

  const activeLat = selectedAddress?.latitude || user?.lat || 0;
  const activeLng = selectedAddress?.longitude || user?.lng || 0;
  const activeArea = selectedAddress?.city_name || user?.regency || "Kota Bandung";
  const activeAddressText = selectedAddress
    ? `${selectedAddress.full_address} — ${selectedAddress.district_name}, ${selectedAddress.city_name}`
    : deliveryAddress;
  const activeAddressLabel = selectedAddress?.label || "Utama";

  const calcLineDistKm = (item: (typeof selectedItems)[number]) => {
    if (activeLat && activeLng && item.prod.lat && item.prod.lng) {
      return Math.round(haversineRoadKm(activeLat, activeLng, item.prod.lat, item.prod.lng));
    }
    return item.prod.distKm;
  };

  const estShippingTotal = selectedItems.reduce(
    (sum, item) => sum + estimateLineShipping(item.kg, calcLineDistKm(item)).cost,
    0
  );
  const estFleet =
    selKg < 50 ? "MOTOR_BAK" : selKg > 800 ? "ENGKEL" : "PICKUP_L300";
  const estDistricts = Array.from(
    new Set(
      selectedItems.map((x) => (x.prod.origin || "Lembang").split(",")[0].trim())
    )
  );
  const hubSummary =
    estDistricts.length > 0 ? estDistricts.join(", ") : "Lembang";

  const estGrandTotal = selVal + estShippingTotal;
  const estDpAmount = Math.round((estGrandTotal * dpPercent) / 100);
  const payLabel = paymentMethod.replace("_", " ");

  const handleQuickBuyerLogin = async () => {
    const demo = getDemoAccount("BUYER");
    if (!demo) return;
    setSwitchingBuyer(true);
    setCheckoutError(null);
    try {
      await login(demo.email, demo.password, null);
      showSnack(`Berhasil masuk sebagai ${demo.label}`);
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : "Gagal masuk akun Pembeli. Pastikan server backend aktif."
      );
    } finally {
      setSwitchingBuyer(false);
    }
  };

  const handleClickPay = () => {
    if (selectedItems.length === 0) return;
    if (!user || user.role !== "BUYER") {
      setCheckoutError(
        "Silakan masuk sebagai Pembeli (UMKM) terlebih dahulu sebelum membayar pesanan."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setCheckoutError(null);
    setConfirmOpen(true);
  };

  const handleCheckoutSelected = async (): Promise<{
    refCode: string;
    orderId?: string;
  }> => {
    if (selectedItems.length === 0) {
      throw new Error("Tidak ada komoditas yang dipilih untuk checkout.");
    }
    setSubmitting(true);
    setCheckoutError(null);

    const createdOrderIds: string[] = [];
    const failedNames: string[] = [];
    const targetDate = deliveryDate || addDaysISO(1);

    // Direct Checkout mode: call POST /v1/buyer/orders/direct without touching the cart.
    if (isDirectMode) {
      const line = selectedItems[0];
      if (!line.stockId) {
        setSubmitting(false);
        const msg = "Stok produk tidak ditemukan untuk pembayaran langsung.";
        setCheckoutError(msg);
        throw new Error(msg);
      }
      try {
        const orderRes = await buyerApi.directCheckout({
          stock_id: line.stockId,
          quantity_kg: line.kg,
          bid_price_per_kg: line.prod.price > 0 ? line.prod.price : line.bid,
          delivery_date: targetDate,
          delivery_slot: deliverySlot,
          delivery_address: activeAddressText,
          delivery_address_label: activeAddressLabel,
          delivery_address_text: activeAddressText,
          delivery_note: deliveryNote,
          buyer_area: activeArea,
          buyer_lat: activeLat || -6.8915,
          buyer_lng: activeLng || 107.6107,
          payment_method: paymentMethod,
          dp_percent: dpPercent,
        });
        saveOrderMeta(orderRes.data.order_id, { deliveryAddress, deliveryNote });
        showSnack(`Pesanan ${line.kg} kg ${line.prod.short} berhasil dibuat`);
        const suffix = orderRes.data.order_id.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase();
        return {
          refCode: `TRX-ESC-${suffix || Date.now().toString().slice(-6)}`,
          orderId: orderRes.data.order_id,
        };
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message.replace(/^\[[A-Z0-9_]+\]\s*/, "")
            : "gagal diproses";
        const errMsg = `Pesanan belum bisa dibuat: ${msg}.`;
        setCheckoutError(errMsg);
        throw new Error(errMsg);
      } finally {
        setSubmitting(false);
      }
    }

    const apiItems = selectedItems.filter((item) => Boolean(item.itemId));
    const localItems = selectedItems.filter((item) => !item.itemId);

    if (apiItems.length > 0) {
      try {
        const res = await buyerApi.checkoutCart({
          item_ids: apiItems.map((x) => x.itemId as string),
          delivery_date: targetDate,
          delivery_slot: deliverySlot,
          delivery_address: activeAddressText,
          delivery_address_label: activeAddressLabel,
          delivery_address_text: activeAddressText,
          delivery_note: deliveryNote,
          buyer_area: activeArea,
          buyer_lat: activeLat || -6.8915,
          buyer_lng: activeLng || 107.6107,
          payment_method: paymentMethod,
          dp_percent: dpPercent,
        });
        const orders = res.data?.orders || [];
        for (const ord of orders) {
          const oid = ord.ID || ord.order_id;
          if (oid) {
            saveOrderMeta(oid, { deliveryAddress, deliveryNote });
            createdOrderIds.push(oid);
          }
        }
        await refreshCart();
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message.replace(/^\[[A-Z0-9_]+\]\s*/, "")
            : "gagal diproses";
        failedNames.push(`Keranjang (${msg})`);
      }
    }

    for (const item of localItems) {
      try {
        const searchRes = await buyerApi.smartPoolSearch({
          prompt_text: `Butuh ${item.kg} kg ${item.prod.promptName}, penawaran Rp${item.bid}/kg`,
          delivery_date: targetDate,
          delivery_location: {
            city: user?.regency || "Kota Bandung",
            lat: user?.lat || -6.9175,
            lng: user?.lng || 107.6191,
          },
        });
        const pkgId = searchRes.data?.pooling_package?.package_id;
        if (!pkgId) {
          failedNames.push(
            `${item.prod.short} (${
              searchRes.data?.price_benchmark?.warning_message ||
              "stok/harga belum cocok"
            })`
          );
          continue;
        }
        const orderRes = await buyerApi.checkoutOrder({
          package_id: pkgId,
          delivery_date: targetDate,
          delivery_slot: deliverySlot,
          delivery_address: deliveryAddress,
          delivery_note: deliveryNote,
          payment_method: paymentMethod,
          dp_percent: dpPercent,
        });
        saveOrderMeta(orderRes.data.order_id, { deliveryAddress, deliveryNote });
        createdOrderIds.push(orderRes.data.order_id);
        removeCartItem(item.slug, item.stockId);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message.replace(/^\[[A-Z0-9_]+\]\s*/, "")
            : "gagal diproses";
        failedNames.push(`${item.prod.short} (${msg})`);
      }
    }

    setSubmitting(false);

    if (createdOrderIds.length > 0) {
      const firstId = createdOrderIds[0];
      const suffix = firstId.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase();
      if (failedNames.length > 0) {
        showSnack(
          `${createdOrderIds.length} pesanan berhasil, sebagian perlu diperiksa`
        );
      } else {
        showSnack(`Pesanan (${selKg} kg) berhasil dibuat`);
      }
      return {
        refCode: `TRX-ESC-${suffix || Date.now().toString().slice(-6)}`,
        orderId: firstId,
      };
    }

    const errMsg = `Pesanan belum bisa dibuat: ${failedNames.join("; ")}.`;
    setCheckoutError(errMsg);
    throw new Error(errMsg);
  };

  const checkoutMobileDock =
    selectedItems.length > 0 ? (
      <div className="flex items-center gap-3">
        <div className="flex-1 num">
          <div
            className="text-xs"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            {dpPercent === 100 ? "Lunas 100%" : `DP ${dpPercent}%`} ({payLabel})
          </div>
          <div
            className="font-display text-lg font-extrabold"
            style={{ color: "var(--md-sys-color-primary)" }}
          >
            {formatRupiah(estDpAmount)}
          </div>
        </div>
        <button
          type="button"
          disabled={submitting}
          onClick={handleClickPay}
          className="m3-btn m3-btn-filled flex-[1.2]"
        >
          {submitting ? "Memproses..." : "Bayar Sekarang"}
        </button>
      </div>
    ) : undefined;

  return (
    <AppShell
      requiredRole="BUYER_OR_PUBLIC"
      showTopBar={true}
      hideSearchBar={true}
      mobileBottomBar={checkoutMobileDock}
    >
      <div className="space-y-2.5">
        <div>
          <Link href="/buyer/cart" className="m3-btn m3-btn-tonal m3-btn-sm">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Keranjang</span>
          </Link>
        </div>
        <h1 className="m3-page-title">Konfirmasi Pesanan</h1>
      </div>

      {!user || user.role !== "BUYER" ? (
        <div
          className="p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: "var(--md-sys-color-primary-container)",
            color: "var(--md-sys-color-on-primary-container)",
          }}
        >
          <div className="text-sm sm:text-base font-medium">
            {user?.role === "FARMER"
              ? `Anda masuk sebagai Petani (${user.name}). Masuk dengan akun Pembeli untuk menyelesaikan pembayaran.`
              : "Masuk dengan akun Pembeli untuk memproses pesanan dan menerbitkan nota."}
          </div>
          <div className="flex flex-wrap gap-2">
            {IS_DEMO_AUTH_ENABLED ? (
              <button
                type="button"
                disabled={switchingBuyer}
                onClick={handleQuickBuyerLogin}
                className="m3-btn m3-btn-filled m3-btn-sm"
              >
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

      {checkoutError ? (
        <div role="alert" className="p-4 rounded-2xl m3-guard-red text-sm font-medium">
          {checkoutError}
        </div>
      ) : null}

      {selectedItems.length === 0 ? (
        <div className="tonal-card py-14 text-center space-y-4">
          <div className="font-display text-lg font-extrabold">
            Belum ada komoditas yang dipilih untuk checkout
          </div>
          <div
            className="text-sm"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Pilih minimal 1 komoditas di Keranjang Belanja untuk melanjutkan pembayaran.
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <Link href="/buyer/cart" className="m3-btn m3-btn-filled">
              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
              <span>Buka Keranjang</span>
            </Link>
            <Link href="/categories" className="m3-btn m3-btn-outlined">
              Lihat Katalog Panen
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (7 cols): 3 Calm Progressive Step Cards */}
          <div className="lg:col-span-7 space-y-5">
            <CheckoutStep1Items
              items={selectedItems}
              selKg={selKg}
              dark={dark}
              datePreset={datePreset}
              deliverySlot={deliverySlot}
              slots={DELIVERY_SLOTS}
              onDatePresetChange={setDatePreset}
              onSlotChange={setDeliverySlot}
            />

            <CheckoutDeliveryPayment
              idPrefix="cartChk"
              user={user}
              selectedAddress={selectedAddress}
              onSelectAddress={handleSelectAddress}
              deliveryNote={deliveryNote}
              dpPercent={dpPercent}
              paymentMethod={paymentMethod}
              onNoteChange={setDeliveryNote}
              onDpChange={setDpPercent}
              onPaymentMethodChange={setPaymentMethod}
            />
          </div>

          <CheckoutSummaryAside
            subtitle={`${selectedItems.length} komoditas pilihan kamu (${selKg} kg)`}
            subtotalLabel={`Subtotal Komoditas (${selKg} kg)`}
            subtotalValue={selVal}
            estFleet={estFleet}
            estShipping={estShippingTotal}
            hubLabel={hubSummary}
            estGrandTotal={estGrandTotal}
            dpPercent={dpPercent}
            payLabel={payLabel}
            estDpAmount={estDpAmount}
            saving={selSave}
            payDisabled={submitting}
            payText={submitting ? "Memproses..." : `Bayar Sekarang (${selectedItems.length})`}
            onClickPay={handleClickPay}
            secondaryAction={
              <Link href="/buyer/cart" className="m3-btn m3-btn-outlined w-full">
                Ubah Keranjang
              </Link>
            }
          />
        </div>
      )}

      <QrisPaymentModal
        open={confirmOpen}
        amount={estDpAmount}
        dpPercent={dpPercent}
        itemSummary={`${selectedItems.length} item ${selKg} kg`}
        onConfirmPayment={handleCheckoutSelected}
        onClose={() => setConfirmOpen(false)}
        onViewOrders={() => {
          setConfirmOpen(false);
          router.push("/buyer/orders");
        }}
      />
    </AppShell>
  );
}

export default function BuyerCheckoutPage() {
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          aria-label="Memuat halaman konfirmasi pesanan"
          className="min-h-screen p-4 sm:p-6 max-w-[1180px] mx-auto space-y-6"
          style={{ backgroundColor: "var(--m3-bg)", color: "var(--m3-ink)" }}
        >
          <div className="h-8 w-56 rounded-xl animate-pulse bg-[var(--md-sys-color-surface-container-high)]" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="tonal-card h-56 animate-pulse" />
              <div className="tonal-card h-48 animate-pulse" />
            </div>
            <div className="lg:col-span-5 tonal-card h-72 animate-pulse" />
          </div>
        </div>
      }
    >
      <BuyerCheckoutContent />
    </Suspense>
  );
}
