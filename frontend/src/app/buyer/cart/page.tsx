"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Minus, Plus, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CartSummaryAside } from "@/components/buyer/CartSummaryAside";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useAIAssistant } from "@/context/AIAssistantContext";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { formatRupiah } from "@/lib/api";
import { getDemoAccount, IS_DEMO_AUTH_ENABLED } from "@/lib/demoAuth";
import type { FarmerProfileInfo } from "@/lib/marketplace";

export default function BuyerCartPage() {
  const { user, login } = useAuth();
  const { dark, showSnack } = useTheme();
  const { recentAICartKeys, aiCartBatchSeq } = useAIAssistant();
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
    const demo = getDemoAccount("BUYER");
    if (!demo) return;
    setSwitchingBuyer(true);
    setCartError(null);
    try {
      await login(demo.email, demo.password, null);
      showSnack(`Berhasil masuk sebagai ${demo.label}`);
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
        const prod =
          (ci.stockId
            ? products.find((p) => p.stockId === ci.stockId)
            : undefined) || products.find((p) => p.slug === ci.slug);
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

  const recentAIKeySet = useMemo(
    () => new Set(recentAICartKeys),
    [recentAICartKeys]
  );

  // Group cart items by farmerId; float newly AI-added & active groups to the top so pop-in cards appear immediately in view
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
    const list = Array.from(map.values());
    const hasAIItem = (g: (typeof list)[number]) =>
      g.items.some(
        (it) =>
          (it.stockId && recentAIKeySet.has(it.stockId)) ||
          recentAIKeySet.has(it.slug)
      );
    const hasCheckedItem = (g: (typeof list)[number]) =>
      g.items.some((it) => it.checked);

    return list.sort((a, b) => {
      const aAI = hasAIItem(a) ? 1 : 0;
      const bAI = hasAIItem(b) ? 1 : 0;
      if (aAI !== bAI) return bAI - aAI;
      const aChk = hasCheckedItem(a) ? 1 : 0;
      const bChk = hasCheckedItem(b) ? 1 : 0;
      return bChk - aChk;
    });
  }, [enrichedItems, farmers, recentAIKeySet]);

  // Assign deterministic stagger indices (0, 1, 2...) across newly AI-added cards for smooth cascade entrance
  const aiStaggerByKey = useMemo(() => {
    const map = new Map<string, number>();
    if (recentAIKeySet.size === 0) return map;
    let idx = 0;
    for (const g of groups) {
      for (const it of g.items) {
        const isAI =
          (it.stockId && recentAIKeySet.has(it.stockId)) ||
          recentAIKeySet.has(it.slug);
        if (isAI) {
          map.set(it.itemId || it.stockId || it.slug, idx);
          idx += 1;
        }
      }
    }
    return map;
  }, [groups, recentAIKeySet]);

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
            Tambahkan bahan baku segar dari petani terdekat untuk mulai memesan.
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
            {groups.map((g, gIdx) => {
              const groupAllChecked = g.items.every((x) => x.checked);
              const groupHasAI = g.items.some((x) =>
                aiStaggerByKey.has(x.itemId || x.stockId || x.slug)
              );
              const groupDelayMs = Math.min(gIdx * 55, 330);
              return (
                <div
                  key={g.farmer.id}
                  className={`space-y-1${groupHasAI ? " ai-cart-group-enter" : ""}`}
                  style={
                    groupHasAI
                      ? ({
                          "--ai-group-delay": `${groupDelayMs}ms`,
                        } as React.CSSProperties)
                      : undefined
                  }
                >
                  <div
                    className="px-3 py-2.5 rounded-t-3xl rounded-b-lg flex items-center justify-between gap-3"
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
                    {g.items.map((item) => {
                      const itemKey = item.itemId || item.stockId || item.slug;
                      const aiRank = aiStaggerByKey.get(itemKey);
                      const isAIAdded = aiRank !== undefined;
                      const cardDelayMs = isAIAdded
                        ? Math.min(aiRank * 60, 720)
                        : 0;
                      return (
                      <div
                        key={itemKey}
                        data-ai-batch={isAIAdded ? aiCartBatchSeq : undefined}
                        className={`m3-group-item flex flex-col sm:flex-row sm:items-center justify-between gap-4${
                          isAIAdded ? " ai-cart-card-enter" : ""
                        }`}
                        style={
                          isAIAdded
                            ? ({
                                "--ai-card-delay": `${cardDelayMs}ms`,
                              } as React.CSSProperties)
                            : undefined
                        }
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleCartItem(item.slug, item.stockId)}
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
                            )}&view=detail${
                              item.stockId
                                ? `&stockId=${encodeURIComponent(item.stockId)}`
                                : ""
                            }`}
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
                            )}&view=detail${
                              item.stockId
                                ? `&stockId=${encodeURIComponent(item.stockId)}`
                                : ""
                            }`}
                            className="min-w-0 pl-1 no-underline"
                            style={{ color: "var(--md-sys-color-on-surface)" }}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-display text-[15px] font-bold truncate">
                                {item.prod.name}
                              </span>
                              {isAIAdded ? (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-display font-extrabold shrink-0"
                                  style={{
                                    backgroundColor:
                                      "var(--md-sys-color-primary-container)",
                                    color:
                                      "var(--md-sys-color-on-primary-container)",
                                  }}
                                >
                                  <Sparkles
                                    className="w-2.5 h-2.5"
                                    aria-hidden="true"
                                  />
                                  <span>Dari AI</span>
                                </span>
                              ) : null}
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

                        {(() => {
                          const stepKg =
                            item.prod.minOrder < 5
                              ? 1
                              : item.prod.minOrder < 10
                              ? 5
                              : 10;
                          return (
                            <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0">
                              <div className="m3-pill-stepper">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartQty(
                                      item.slug,
                                      -stepKg,
                                      item.prod.minOrder,
                                      item.stockId
                                    )
                                  }
                                  aria-label={`Kurangi ${stepKg} kg ${item.prod.short}`}
                                  className="m3-pill-step-btn"
                                >
                                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <span className="font-display num text-xs font-extrabold min-w-11.5 text-center">
                                  {item.kg}kg
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartQty(
                                      item.slug,
                                      stepKg,
                                      item.prod.minOrder,
                                      item.stockId
                                    )
                                  }
                                  aria-label={`Tambah ${stepKg} kg ${item.prod.short}`}
                                  className="m3-pill-step-btn"
                                >
                                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                              <div className="text-right min-w-25">
                                <div className="font-display num text-base font-extrabold">
                                  {formatRupiah(item.kg * item.bid)}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    removeCartItem(item.slug, item.stockId);
                                    showSnack(`${item.prod.short} dihapus dari Keranjang`);
                                  }}
                                  className="bg-transparent border-none text-xs font-bold cursor-pointer p-0 mt-0.5"
                                  style={{ color: "var(--md-sys-color-error)" }}
                                >
                                  Hapus
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <CartSummaryAside
            selectedCount={selectedItems.length}
            selKg={selKg}
            selVal={selVal}
            selSave={selSave}
            highlightPop={recentAIKeySet.size > 0}
            onProceed={handleProceedToCheckout}
          />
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
