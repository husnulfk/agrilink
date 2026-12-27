"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CheckoutDeliveryPayment } from "@/components/buyer/CheckoutDeliveryPayment";
import { CheckoutStep1Items } from "@/components/buyer/CheckoutStep1Items";
import { CheckoutSummaryAside } from "@/components/buyer/CheckoutSummaryAside";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { addDaysISO, formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { buyerApi, formatRupiah } from "@/lib/api";
import { SAVED_ADDRESSES } from "@/lib/marketplace";

const DELIVERY_SLOTS = ["05.00 - 07.00 WIB", "08.00 - 10.00 WIB"];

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

export default function BuyerCheckoutPage() {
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

  useEffect(() => {
    Promise.resolve().then(() => {
      setDeliveryDate(datePreset === "TOMORROW" ? addDaysISO(1) : addDaysISO(2));
    });
  }, [datePreset]);

  const selectedItems = useMemo(() => {
    return cart
      .filter((ci) => ci.checked)
      .map((ci) => {
        const prod =
          (ci.stockId
            ? products.find((p) => p.stockId === ci.stockId)
            : undefined) || products.find((p) => p.slug === ci.slug);
        if (!prod) return null;
        return { ...ci, prod };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, products]);

  const selKg = selectedItems.reduce((s, x) => s + x.kg, 0);
  const selVal = selectedItems.reduce((s, x) => s + x.kg * x.bid, 0);
  const selMarket = selectedItems.reduce((s, x) => s + x.kg * x.prod.market, 0);
  const selSave = Math.max(0, selMarket - selVal);

  const estShippingTotal = selectedItems.reduce(
    (sum, item) => sum + estimateLineShipping(item.kg, item.prod.distKm).cost,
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

  const addressOptions = useMemo(() => {
    if (deliveryAddress && !SAVED_ADDRESSES.includes(deliveryAddress)) {
      return [deliveryAddress, ...SAVED_ADDRESSES];
    }
    return SAVED_ADDRESSES;
  }, [deliveryAddress]);

  const handleQuickBuyerLogin = async () => {
    setSwitchingBuyer(true);
    setCheckoutError(null);
    try {
      await login("sundarasa@buyer.agrilink.id", "password123", null);
      showSnack("Berhasil masuk sebagai Pembeli (Katering Sunda Rasa)");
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

  const handleCheckoutSelected = async () => {
    if (selectedItems.length === 0) return;
    setSubmitting(true);
    setCheckoutError(null);

    const createdOrderIds: string[] = [];
    const failedNames: string[] = [];
    const targetDate = deliveryDate || addDaysISO(1);

    const apiItems = selectedItems.filter((item) => Boolean(item.itemId));
    const localItems = selectedItems.filter((item) => !item.itemId);

    if (apiItems.length > 0) {
      try {
        const res = await buyerApi.checkoutCart({
          item_ids: apiItems.map((x) => x.itemId as string),
          delivery_date: targetDate,
          delivery_slot: deliverySlot,
          delivery_address: deliveryAddress,
          delivery_note: deliveryNote,
          buyer_area: user?.regency || "Kota Bandung",
          buyer_lat: user?.lat || -6.9175,
          buyer_lng: user?.lng || 107.6191,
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
        removeCartItem(item.slug);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message.replace(/^\[[A-Z0-9_]+\]\s*/, "")
            : "gagal diproses";
        failedNames.push(`${item.prod.short} (${msg})`);
      }
    }

    setSubmitting(false);
    setConfirmOpen(false);

    if (createdOrderIds.length > 0 && failedNames.length === 0) {
      showSnack(`Pesanan (${selKg} kg) berhasil dibuat`);
      if (createdOrderIds.length === 1) {
        router.push(`/buyer/orders/${createdOrderIds[0]}`);
      } else {
        router.push("/buyer/orders");
      }
    } else if (createdOrderIds.length > 0) {
      setCheckoutError(
        `${createdOrderIds.length} pesanan berhasil dibuat. Gagal diproses: ${failedNames.join("; ")}.`
      );
      showSnack(`${createdOrderIds.length} pesanan berhasil, sebagian perlu diperiksa`);
    } else {
      setCheckoutError(
        `Pesanan belum bisa dibuat: ${failedNames.join("; ")}.`
      );
    }
  };

  const checkoutMobileDock =
    selectedItems.length > 0 ? (
      <div className="flex items-center gap-3">
        <div className="flex-1 num">
          <div
            className="text-[11px]"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            {dpPercent === 100 ? "Lunas 100%" : `DP ${dpPercent}%`} ({payLabel})
          </div>
          <div
            className="font-display text-[17px] font-extrabold"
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
      mobileBottomBar={checkoutMobileDock}
    >
      <div className="space-y-2.5">
        <div>
          <Link href="/buyer/cart" className="m3-btn m3-btn-tonal m3-btn-sm">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Keranjang</span>
          </Link>
        </div>
        <div>
          <h1 className="m3-page-title">Konfirmasi Pesanan</h1>
          <p className="m3-page-subtitle">
            Cek dulu ya sebelum bayar!
          </p>
        </div>
      </div>

      {!user || user.role !== "BUYER" ? (
        <div
          className="p-4 rounded-[22px] flex flex-wrap items-center justify-between gap-3"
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
            <button
              type="button"
              disabled={switchingBuyer}
              onClick={handleQuickBuyerLogin}
              className="m3-btn m3-btn-filled m3-btn-sm"
            >
              {switchingBuyer ? "Memproses..." : "Masuk Pembeli (Demo)"}
            </button>
            <Link href="/login" className="m3-btn m3-btn-outlined m3-btn-sm">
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
              userName={user?.name}
              addressOptions={addressOptions}
              deliveryAddress={deliveryAddress}
              deliveryNote={deliveryNote}
              dpPercent={dpPercent}
              paymentMethod={paymentMethod}
              onAddressChange={setDeliveryAddress}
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

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Bayar Pesanan"
        description="Pesanan resmi akan dibuat untuk semua komoditas terpilih dan langsung menerbitkan nota."
        items={[
          { label: "Komoditas Terpilih", value: `${selectedItems.length} item (${selKg} kg)` },
          {
            label: "Jadwal Kirim",
            value: `${formatDateIndo(deliveryDate)} (${deliverySlot})`,
          },
          { label: "Alamat Kirim", value: deliveryAddress },
          { label: "Total + Ongkir", value: formatRupiah(estGrandTotal) },
          {
            label: `Tagihan Sekarang (${dpPercent === 100 ? "Lunas 100%" : `DP ${dpPercent}%`} via ${payLabel})`,
            value: formatRupiah(estDpAmount),
            highlight: true,
          },
        ]}
        confirmLabel="Bayar Sekarang"
        busy={submitting}
        onConfirm={handleCheckoutSelected}
        onCancel={() => setConfirmOpen(false)}
      />
    </AppShell>
  );
}
