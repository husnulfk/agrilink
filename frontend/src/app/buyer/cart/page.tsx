"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Minus, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { formatRupiah } from "@/lib/api";
import type { FarmerProfileInfo } from "@/lib/marketplace";

export default function BuyerCartPage() {
  const { user, login } = useAuth();
  const { dark, showSnack } = useTheme();
  const {
    products,
    farmers,
    cart,
    toggleCartItem,
    toggleCartAll,
    toggleFarmerCart,
    removeSelectedCart,
    updateCartQty,
    removeCartItem,
  } = useMarketplace();
  const router = useRouter();

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingSelected, setDeletingSelected] = useState(false);
  const [switchingBuyer, setSwitchingBuyer] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  const handleQuickBuyerLogin = async () => {
    setSwitchingBuyer(true);
    setCartError(null);
    try {
      await login("sundarasa@buyer.agrilink.id", "password123", null);
      showSnack("Berhasil masuk sebagai Pembeli (Katering Sunda Rasa)");
    } catch (err) {
      setCartError(
        err instanceof Error
          ? err.message
          : "Gagal masuk akun Pembeli. Pastikan server backend aktif."
      );
    } finally {
      setSwitchingBuyer(false);
    }
  };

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

  // Group cart items by farmerId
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
      setCartError(
        err instanceof Error ? err.message : "Gagal menghapus item terpilih."
      );
    } finally {
      setDeletingSelected(false);
    }
  };

  const handleProceedToCheckout = () => {
    if (selectedItems.length === 0) return;
    router.push("/buyer/checkout");
  };

  const mobileDock =
    enrichedItems.length > 0 ? (
      <div className="flex items-center gap-3">
        <div className="flex-1 num">
          <div
            className="text-[11px]"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Subtotal ({selectedItems.length} item)
          </div>
          <div
            className="font-display text-[17px] font-extrabold"
            style={{ color: "var(--md-sys-color-primary)" }}
          >
            {formatRupiah(selVal)}
          </div>
        </div>
        <button
          type="button"
          disabled={selectedItems.length === 0}
          onClick={handleProceedToCheckout}
          className="m3-btn m3-btn-filled flex-[1.2]"
        >
          <span>Checkout ({selectedItems.length})</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    ) : undefined;

  return (
    <AppShell
      requiredRole="BUYER_OR_PUBLIC"
      showTopBar={true}
      mobileBottomBar={mobileDock}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m3-page-title">Keranjang Belanja</h1>
          <p className="m3-page-subtitle">
            {enrichedItems.length} komoditas dari {groups.length} petani
          </p>
        </div>
        <Link href="/buyer" className="m3-btn m3-btn-tonal m3-btn-sm">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tambah Komoditas</span>
        </Link>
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
              ? `Saat ini masuk sebagai Petani (${user.name}). Beralih ke akun Pembeli untuk melanjutkan checkout.`
              : "Masuk akun Pembeli (UMKM) untuk melanjutkan checkout keranjang."}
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

      {cartError ? (
        <div role="alert" className="p-4 rounded-2xl m3-guard-red text-sm font-medium">
          {cartError}
        </div>
      ) : null}

      {enrichedItems.length === 0 ? (
        <div className="tonal-card py-14 text-center space-y-4">
          <div className="font-display text-lg font-extrabold">
            Keranjang belanja masih kosong
          </div>
          <div
            className="text-sm"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Tambahkan bahan baku segar dari petani Jawa Barat untuk mulai memesan.
          </div>
          <div>
            <Link href="/categories" className="m3-btn m3-btn-filled">
              Lihat Katalog Panen
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Select All + Farmer Grouped Items */}
          <div className="lg:col-span-7 space-y-4">
            {/* Bar Pilih Semua */}
            <div
              className="px-3 py-1.5 rounded-[20px] flex items-center justify-between gap-2"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container-low)",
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
                    {allChecked ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : null}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleCartAll}
                  className="bg-transparent border-none font-display text-sm font-bold cursor-pointer p-0"
                  style={{ color: "var(--md-sys-color-on-surface)" }}
                >
                  Pilih Semua ({selectedItems.length}/{enrichedItems.length})
                </button>
              </div>
              {selectedItems.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="m3-btn m3-btn-danger-text m3-btn-sm"
                >
                  Hapus Terpilih
                </button>
              ) : null}
            </div>

            {/* Daftar Item Dikelompokkan per Petani */}
            {groups.map((g) => {
              const groupAllChecked = g.items.every((x) => x.checked);
              return (
                <div key={g.farmer.id} className="space-y-1">
                  <div
                    className="px-3 py-2.5 rounded-t-[24px] rounded-b-[8px] flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: "var(--md-sys-color-surface-container-low)",
                    }}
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
                        href={`/buyer?view=farmerProfile&farmerId=${encodeURIComponent(
                          g.farmer.id
                        )}&from=cart`}
                        className="no-underline min-w-0"
                      >
                        <div
                          className="font-display text-sm font-extrabold truncate"
                          style={{ color: "var(--md-sys-color-on-surface)" }}
                        >
                          {g.farmer.name}
                        </div>
                        <div
                          className="text-xs truncate"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                        >
                          {g.farmer.area} ({g.farmer.distKm} km)
                        </div>
                      </Link>
                    </div>
                    <Link
                      href={`/buyer?view=farmerProfile&farmerId=${encodeURIComponent(
                        g.farmer.id
                      )}&from=cart`}
                      className="m3-btn m3-btn-text m3-btn-sm shrink-0"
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
                            href={`/buyer?commodity=${encodeURIComponent(
                              item.slug
                            )}&view=detail`}
                            className="photo-tile w-16 h-16 rounded-2xl shrink-0"
                            style={{
                              backgroundColor: dark ? item.prod.bgDark : item.prod.bg,
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- product thumbnail */}
                            <img src={item.prod.img} alt={item.prod.name} />
                          </Link>

                          <Link
                            href={`/buyer?commodity=${encodeURIComponent(
                              item.slug
                            )}&view=detail`}
                            className="min-w-0 pl-1 no-underline"
                            style={{ color: "var(--md-sys-color-on-surface)" }}
                          >
                            <div className="font-display text-[15px] font-bold truncate">
                              {item.prod.name}
                            </div>
                            <div
                              className="text-xs mt-0.5"
                              style={{
                                color: "var(--md-sys-color-on-surface-variant)",
                              }}
                            >
                              {item.prod.harvestLabel} (min. {item.prod.minOrder} kg)
                            </div>
                            <div
                              className="font-display num text-sm font-extrabold mt-0.5"
                              style={{ color: "var(--md-sys-color-primary)" }}
                            >
                              {formatRupiah(item.bid)} per kg
                            </div>
                          </Link>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0">
                          <div className="m3-pill-stepper">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.slug, -10, item.prod.minOrder)
                              }
                              aria-label={`Kurangi 10 kg ${item.prod.short}`}
                              className="m3-pill-step-btn"
                            >
                              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <span className="font-display num text-xs font-extrabold min-w-[46px] text-center">
                              {item.kg}kg
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQty(item.slug, 10, item.prod.minOrder)
                              }
                              aria-label={`Tambah 10 kg ${item.prod.short}`}
                              className="m3-pill-step-btn"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="text-right min-w-[100px]">
                            <div className="font-display num text-base font-extrabold">
                              {formatRupiah(item.kg * item.bid)}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                removeCartItem(item.slug);
                                showSnack(`${item.prod.short} dihapus dari Keranjang`);
                              }}
                              className="bg-transparent border-none text-xs font-bold cursor-pointer p-0 mt-0.5"
                              style={{ color: "var(--md-sys-color-error)" }}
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

          {/* Right: Ringkasan Keranjang -> Lanjut ke Checkout */}
          <aside className="lg:col-span-5 lg:sticky lg:top-4 tonal-card space-y-5">
            <div>
              <h2 className="m3-card-title">Ringkasan Keranjang</h2>
              <div
                className="text-xs mt-1"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Atur jadwal kirim, alamat, dan bayarnya di halaman checkout ya
              </div>
            </div>

            <div className="space-y-3 text-sm num">
              <div className="flex justify-between gap-3">
                <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                  Item Terpilih
                </span>
                <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
                  {selectedItems.length} komoditas ({selKg} kg)
                </strong>
              </div>
              <div className="flex justify-between gap-3">
                <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                  Subtotal Komoditas
                </span>
                <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
                  {formatRupiah(selVal)}
                </strong>
              </div>
              <div className="flex justify-between gap-3">
                <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                  Biaya Layanan
                </span>
                <strong style={{ color: "var(--md-sys-color-primary)" }}>Rp0</strong>
              </div>
              <div className="flex justify-between gap-3">
                <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                  Ongkos Kirim
                </span>
                <span
                  className="text-xs font-medium"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Dihitung di checkout
                </span>
              </div>
            </div>

            <div
              className="pt-4 flex justify-between items-baseline gap-2 num"
              style={{
                borderTop:
                  "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 50%, transparent)",
              }}
            >
              <span className="font-display text-sm font-bold">Estimasi Subtotal</span>
              <strong
                className="font-display text-[24px] font-extrabold"
                style={{ color: "var(--md-sys-color-primary)" }}
              >
                {formatRupiah(selVal)}
              </strong>
            </div>

            {selSave > 0 ? (
              <div
                className="rounded-[14px] px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold num"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container)",
                  color: "var(--md-sys-color-primary)",
                }}
              >
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Hemat {formatRupiah(selSave)} dibanding pasar konsumen</span>
              </div>
            ) : null}

            <button
              type="button"
              disabled={selectedItems.length === 0}
              onClick={handleProceedToCheckout}
              className="m3-btn m3-btn-filled m3-btn-lg w-full"
            >
              <span>Lanjut ke Checkout ({selectedItems.length})</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </aside>
        </div>
      )}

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
