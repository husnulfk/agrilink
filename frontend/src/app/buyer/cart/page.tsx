"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Minus, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { addDaysISO, formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { buyerApi, formatRupiah } from "@/lib/api";
import type { FarmerProfileInfo } from "@/lib/marketplace";

const DELIVERY_SLOTS = ["05.00 - 07.00 WIB", "08.00 - 10.00 WIB"];

export default function BuyerCartPage() {
  const { user, login } = useAuth();
  const { dark, showSnack } = useTheme();
  const {
    products,
    farmers,
    cart,
    deliveryAddress,
    deliveryNote,
    saveOrderMeta,
    refreshCart,
    toggleCartItem,
    toggleCartAll,
    toggleFarmerCart,
    removeSelectedCart,
    updateCartQty,
    removeCartItem,
  } = useMarketplace();
  const router = useRouter();

  const [datePreset, setDatePreset] = useState<"TOMORROW" | "2DAYS">("TOMORROW");
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [deliverySlot, setDeliverySlot] = useState<string>(DELIVERY_SLOTS[0]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingSelected, setDeletingSelected] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [switchingBuyer, setSwitchingBuyer] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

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

  useEffect(() => {
    Promise.resolve().then(() => {
      setDeliveryDate(datePreset === "TOMORROW" ? addDaysISO(1) : addDaysISO(2));
    });
  }, [datePreset]);

  const enrichedItems = useMemo(() => {
    return cart
      .map((ci) => {
        const prod = products.find((p) => p.slug === ci.slug);
        if (!prod) return null;
        return { ...ci, prod };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, products]);

  const selectedItems = useMemo(
    () => enrichedItems.filter((x) => x.checked),
    [enrichedItems]
  );
  const allChecked =
    enrichedItems.length > 0 && selectedItems.length === enrichedItems.length;

  const selKg = selectedItems.reduce((s, x) => s + x.kg, 0);
  const selVal = selectedItems.reduce((s, x) => s + x.kg * x.bid, 0);
  const selMarket = selectedItems.reduce((s, x) => s + x.kg * x.prod.market, 0);
  const selSave = Math.max(0, selMarket - selVal);

  // Group cart items by farmerId (matching mockup View 2B)
  const groups = useMemo(() => {
    const map = new Map<
      string,
      {
        farmer: Pick<FarmerProfileInfo, "id" | "name" | "area" | "distKm">;
        items: typeof enrichedItems;
      }
    >();
    enrichedItems.forEach((item) => {
      const fid = item.prod.farmerId;
      if (!map.has(fid)) {
        const known = farmers[fid];
        map.set(fid, {
          farmer: known || {
            id: fid,
            name: item.prod.farmerName,
            area: item.prod.origin,
            distKm: item.prod.distKm,
          },
          items: [],
        });
      }
      map.get(fid)?.items.push(item);
    });
    return Array.from(map.values());
  }, [enrichedItems, farmers]);

  const handleDeleteSelected = async () => {
    setDeletingSelected(true);
    try {
      const count = await removeSelectedCart();
      setConfirmDeleteOpen(false);
      showSnack(`${count} item terpilih dihapus dari Keranjang`);
    } catch (err) {
      setConfirmDeleteOpen(false);
      setCheckoutError(
        err instanceof Error ? err.message : "Gagal menghapus item terpilih."
      );
    } finally {
      setDeletingSelected(false);
    }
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
        failedNames.push(`Keranjang API (${msg})`);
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
            `${item.prod.short} (${searchRes.data?.price_benchmark?.warning_message || "stok/harga belum cocok"})`
          );
          continue;
        }
        const orderRes = await buyerApi.checkoutOrder({
          package_id: pkgId,
          delivery_date: targetDate,
          delivery_slot: deliverySlot,
          delivery_address: deliveryAddress,
          delivery_note: deliveryNote,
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
      showSnack(`Pesanan keranjang (${selKg} kg) berhasil dibuat`);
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
        `Pesanan keranjang belum bisa dibuat: ${failedNames.join("; ")}.`
      );
    }
  };

  return (
    <AppShell requiredRole="BUYER_OR_PUBLIC" showTopBar={false}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium m-0">Keranjang Belanja</h1>
          <div className="text-sm mt-0.5" style={{ color: "var(--m3-ink-sub)" }}>
            {enrichedItems.length} komoditas dari {groups.length} akun petani
          </div>
        </div>
        <Link href="/buyer" className="m3-btn m3-btn-tonal">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tambah Komoditas</span>
        </Link>
      </div>

      {!user || user.role !== "BUYER" ? (
        <div
          className="p-4 rounded-[22px] flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: "var(--m3-primary-container)",
            color: "var(--m3-on-primary-container)",
          }}
        >
          <div className="text-sm sm:text-base font-medium">
            {user?.role === "FARMER"
              ? `Saat ini masuk sebagai Petani (${user.name}). Beralih ke akun Pembeli untuk menyelesaikan pembayaran keranjang.`
              : "Masuk akun Pembeli (UMKM) untuk melanjutkan pembayaran keranjang."}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={switchingBuyer}
              onClick={handleQuickBuyerLogin}
              className="m3-btn m3-btn-filled"
              style={{ minHeight: 42, fontSize: 14 }}
            >
              {switchingBuyer ? "Memproses..." : "Masuk Pembeli (Demo)"}
            </button>
            <Link
              href="/login"
              className="m3-btn m3-btn-outlined"
              style={{ minHeight: 42, fontSize: 14 }}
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

      {enrichedItems.length === 0 ? (
        <div className="py-14 text-center space-y-4">
          <div className="text-lg font-medium">Keranjang belanja masih kosong</div>
          <Link href="/buyer" className="m3-btn m3-btn-filled">
            Lihat Katalog Panen
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Select All + Farmer Grouped Items */}
          <div className="lg:col-span-7 space-y-4">
            {/* Bar Pilih Semua */}
            <div
              className="px-3 py-1.5 rounded-[20px] flex items-center justify-between gap-2"
              style={{
                backgroundColor: "var(--m3-surface)",
                boxShadow: "var(--m3-elev-1)",
              }}
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleCartAll}
                  className="m3-check-hit"
                  aria-label="Pilih semua item keranjang"
                  aria-pressed={allChecked}
                >
                  <span className={`m3-check-box ${allChecked ? "checked" : ""}`}>
                    {allChecked ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : null}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleCartAll}
                  className="bg-transparent border-none text-base font-medium cursor-pointer p-0"
                  style={{ color: "var(--m3-ink)" }}
                >
                  Pilih Semua ({selectedItems.length}/{enrichedItems.length})
                </button>
              </div>
              {selectedItems.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="m3-btn m3-btn-text"
                  style={{ color: "var(--m3-red-ink)" }}
                >
                  Hapus Terpilih
                </button>
              ) : null}
            </div>

            {/* Daftar Item Dikelompokkan per Petani */}
            {groups.map((g) => {
              const groupAllChecked = g.items.every((x) => x.checked);
              return (
                <div key={g.farmer.id} className="space-y-1.5">
                  <div
                    className="px-3 py-2 rounded-t-[22px] rounded-b-[8px] flex items-center justify-between gap-3"
                    style={{ backgroundColor: "var(--m3-surface-low)" }}
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleFarmerCart(g.farmer.id)}
                        className="m3-check-hit"
                        aria-label={`Pilih semua dari ${g.farmer.name}`}
                        aria-pressed={groupAllChecked}
                      >
                        <span
                          className={`m3-check-box ${groupAllChecked ? "checked" : ""}`}
                        >
                          {groupAllChecked ? (
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : null}
                        </span>
                      </button>
                      <Link
                        href={`/buyer?view=farmerProfile&farmerId=${encodeURIComponent(g.farmer.id)}&from=cart`}
                        className="no-underline min-w-0"
                      >
                        <div
                          className="text-base font-medium truncate"
                          style={{ color: "var(--m3-ink)" }}
                        >
                          {g.farmer.name}
                        </div>
                        <div
                          className="text-xs truncate"
                          style={{ color: "var(--m3-ink-sub)" }}
                        >
                          {g.farmer.area} ({g.farmer.distKm} km)
                        </div>
                      </Link>
                    </div>
                    <Link
                      href={`/buyer?view=farmerProfile&farmerId=${encodeURIComponent(g.farmer.id)}&from=cart`}
                      className="m3-btn m3-btn-text shrink-0"
                      style={{ minHeight: 40, fontSize: 14 }}
                    >
                      Lihat Kebun
                    </Link>
                  </div>

                  <div className="m3-group">
                    {g.items.map((item) => (
                      <div
                        key={item.slug}
                        className="m3-group-item flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleCartItem(item.slug)}
                            className="m3-check-hit"
                            aria-label={`Pilih ${item.prod.name}`}
                            aria-pressed={item.checked}
                          >
                            <span
                              className={`m3-check-box ${item.checked ? "checked" : ""}`}
                            >
                              {item.checked ? (
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : null}
                            </span>
                          </button>

                          <Link
                            href={`/buyer?commodity=${encodeURIComponent(item.slug)}&view=detail`}
                            className="photo-tile w-16 h-16 rounded-2xl shrink-0"
                            style={{
                              backgroundColor: dark ? item.prod.bgDark : item.prod.bg,
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- product thumbnail */}
                            <img src={item.prod.img} alt={item.prod.name} />
                          </Link>

                          <Link
                            href={`/buyer?commodity=${encodeURIComponent(item.slug)}&view=detail`}
                            className="min-w-0 pl-1 no-underline"
                            style={{ color: "var(--m3-ink)" }}
                          >
                            <div className="text-base font-medium truncate">
                              {item.prod.name}
                            </div>
                            <div
                              className="text-sm"
                              style={{ color: "var(--m3-ink-sub)" }}
                            >
                              {item.prod.harvestLabel} (min. {item.prod.minOrder} kg)
                            </div>
                            <div
                              className="num text-base font-semibold mt-0.5"
                              style={{ color: "var(--m3-primary)" }}
                            >
                              {formatRupiah(item.bid)} per kg
                            </div>
                          </Link>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.slug, -10, item.prod.minOrder)
                              }
                              aria-label={`Kurangi 10 kg ${item.prod.short}`}
                              className="w-12 h-12 rounded-full border-none cursor-pointer flex items-center justify-center"
                              style={{
                                backgroundColor: "var(--m3-surface-low)",
                                color: "var(--m3-ink)",
                              }}
                            >
                              <Minus className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <span className="num text-base font-semibold w-16 text-center">
                              {item.kg} kg
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.slug, 10, item.prod.minOrder)
                              }
                              aria-label={`Tambah 10 kg ${item.prod.short}`}
                              className="w-12 h-12 rounded-full border-none cursor-pointer flex items-center justify-center"
                              style={{
                                backgroundColor: "var(--m3-surface-low)",
                                color: "var(--m3-ink)",
                              }}
                            >
                              <Plus className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="text-right min-w-[100px]">
                            <div className="num text-base font-semibold">
                              {formatRupiah(item.kg * item.bid)}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                removeCartItem(item.slug);
                                showSnack(`${item.prod.short} dihapus dari Keranjang`);
                              }}
                              className="bg-transparent border-none text-sm font-medium cursor-pointer p-0 mt-0.5"
                              style={{ color: "var(--m3-red-ink)" }}
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Ringkasan Biaya Terbuka Item Terpilih */}
          <aside
            className="lg:col-span-5 lg:sticky lg:top-6 p-6 rounded-[28px] space-y-5"
            style={{
              backgroundColor: "var(--m3-surface)",
              boxShadow: "var(--m3-elev-1)",
            }}
          >
            <div className="space-y-2.5">
              <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
                Jadwal Kirim Pasti
              </div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
                <button
                  type="button"
                  onClick={() => setDatePreset("TOMORROW")}
                  className={`m3-chip ${datePreset === "TOMORROW" ? "active" : ""}`}
                >
                  Besok
                </button>
                <button
                  type="button"
                  onClick={() => setDatePreset("2DAYS")}
                  className={`m3-chip ${datePreset === "2DAYS" ? "active" : ""}`}
                >
                  2 Hari Lagi
                </button>
                {DELIVERY_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setDeliverySlot(slot)}
                    className={`m3-chip ${deliverySlot === slot ? "active" : ""}`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="pt-4 space-y-2 text-base"
              style={{ borderTop: "1px solid var(--m3-divider)" }}
            >
              <div className="flex justify-between">
                <span style={{ color: "var(--m3-ink-sub)" }}>Item Terpilih</span>
                <span className="num font-medium">
                  {selectedItems.length} komoditas ({selKg} kg)
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: "var(--m3-ink-sub)" }}>Subtotal Komoditas</span>
                <span className="num font-medium">{formatRupiah(selVal)}</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: "var(--m3-ink-sub)" }}>Biaya Layanan</span>
                <span className="num font-medium" style={{ color: "var(--m3-green-ink)" }}>
                  Rp0
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: "var(--m3-ink-sub)" }}>Ongkos Kirim</span>
                <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                  Konfirmasi armada
                </span>
              </div>
              <div
                className="flex justify-between items-baseline pt-3"
                style={{ borderTop: "1px solid var(--m3-divider)" }}
              >
                <span className="font-medium">Total Pembayaran</span>
                <span
                  className="num text-2xl font-semibold"
                  style={{ color: "var(--m3-primary)" }}
                >
                  {formatRupiah(selVal)}
                </span>
              </div>
              {selSave > 0 ? (
                <div
                  className="text-sm font-medium"
                  style={{ color: "var(--m3-green-ink)" }}
                >
                  Hemat {formatRupiah(selSave)} dibanding pasar konsumen
                </div>
              ) : null}
            </div>

            <button
              type="button"
              disabled={selectedItems.length === 0 || submitting}
              onClick={() => {
                if (!user || user.role !== "BUYER") {
                  setCheckoutError(
                    "Silakan masuk sebagai Pembeli (UMKM) terlebih dahulu untuk membayar keranjang."
                  );
                  window.scrollTo({ top: 0, behavior: "smooth" });
                  return;
                }
                setConfirmOpen(true);
              }}
              className="m3-btn m3-btn-filled w-full"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>
                {submitting
                  ? "Memproses..."
                  : `Bayar Sekarang (${selectedItems.length})`}
              </span>
            </button>
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Bayar Keranjang"
        description="Pesanan resmi akan dibuat untuk semua komoditas terpilih."
        items={[
          { label: "Komoditas Terpilih", value: `${selectedItems.length} item` },
          { label: "Total Berat", value: `${selKg} kg` },
          {
            label: "Jadwal Kirim",
            value: `${formatDateIndo(deliveryDate)} (${deliverySlot})`,
          },
          { label: "Alamat Kirim", value: deliveryAddress },
          { label: "Biaya Layanan", value: "Rp0" },
          {
            label: "Total Pembayaran",
            value: formatRupiah(selVal),
            highlight: true,
          },
        ]}
        confirmLabel="Bayar Sekarang"
        busy={submitting}
        onConfirm={handleCheckoutSelected}
        onCancel={() => setConfirmOpen(false)}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Hapus Item Terpilih?"
        description="Komoditas yang dicentang akan dihapus permanen dari keranjang belanja Anda."
        items={[
          { label: "Jumlah Item", value: `${selectedItems.length} komoditas` },
          { label: "Total Berat", value: `${selKg} kg` },
        ]}
        confirmLabel="Hapus Terpilih"
        tone="danger"
        busy={deletingSelected}
        onConfirm={handleDeleteSelected}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </AppShell>
  );
}
