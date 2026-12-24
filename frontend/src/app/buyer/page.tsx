"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  MessageCircle,
  RefreshCw,
  Search,
  ShoppingCart,
  Star,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FilterSheet } from "@/components/FilterSheet";
import { ProductCard } from "@/components/ProductCard";
import { PriceBarChart } from "@/components/PriceBarChart";
import { addDaysISO, fleetLabel, formatDateIndo, gradeLabel } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { buyerApi, formatRupiah, publicApi } from "@/lib/api";
import { getProfileOverride } from "@/lib/activity";
import {
  DEFAULT_FILTERS,
  DELIVERY_NOTE_PRESETS,
  SAVED_ADDRESSES,
  calcSavePct,
  filterProducts,
  normalizeSlug,
  type MarketplaceProduct,
  type ProductFilterState,
} from "@/lib/marketplace";
import type { MarketBenchmark, SmartPoolSearchResult } from "@/types/api";

type BuyerSubView = "shop" | "detail" | "farmerProfile" | "checkout";

const DELIVERY_SLOTS = [
  "05.00 - 07.00 WIB",
  "08.00 - 10.00 WIB",
  "14.00 - 16.00 WIB",
];

function formatCountdown(sec: number): string {
  const safe = Math.max(0, sec);
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function BuyerMarketplaceContent() {
  const { user, login } = useAuth();
  const { dark, showSnack } = useTheme();
  const {
    products,
    farmers,
    cart,
    addToCart,
    searchQuery,
    setSearchQuery,
    deliveryAddress,
    setDeliveryAddress,
    deliveryNote,
    setDeliveryNote,
    saveOrderMeta,
    openOrCreateChat,
  } = useMarketplace();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [subView, setSubView] = useState<BuyerSubView>("shop");
  const [selectedSlug, setSelectedSlug] = useState<string>("cabai_merah_keriting");
  const [selectedStockId, setSelectedStockId] = useState<string | null>(null);
  const [gradeFilter, setGradeFilter] = useState<string>("ALL");
  const [paymentMethod, setPaymentMethod] = useState<"QRIS" | "VA_BRI" | "VA_BCA">("QRIS");
  const [dpPercent, setDpPercent] = useState<number>(30);
  const [profileFarmerId, setProfileFarmerId] = useState<string>("frm_kbb_014");
  const [profileFrom, setProfileFrom] = useState<string>("detail");

  const [filters, setFilters] = useState<Omit<ProductFilterState, "query">>({
    fCat: DEFAULT_FILTERS.fCat,
    fHarvest: DEFAULT_FILTERS.fHarvest,
    fPrice: DEFAULT_FILTERS.fPrice,
    fDist: DEFAULT_FILTERS.fDist,
    fSort: DEFAULT_FILTERS.fSort,
  });

  const [volumeKg, setVolumeKg] = useState<number>(80);
  const [bidPrice, setBidPrice] = useState<number>(22500);
  const [datePreset, setDatePreset] = useState<"TOMORROW" | "2DAYS" | "3DAYS" | "CUSTOM">("TOMORROW");
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [deliverySlot, setDeliverySlot] = useState<string>(DELIVERY_SLOTS[0]);

  const [benchmark, setBenchmark] = useState<MarketBenchmark | null>(null);
  const [searchResult, setSearchResult] = useState<SmartPoolSearchResult | null>(null);
  const [searching, setSearching] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expiredError, setExpiredError] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(15 * 60);
  const [lockNonce, setLockNonce] = useState<number>(0);
  const [orderCount, setOrderCount] = useState<number>(0);
  const [handledParamKey, setHandledParamKey] = useState<string>("");
  const [switchingBuyer, setSwitchingBuyer] = useState(false);

  const handleQuickBuyerLogin = async () => {
    setSwitchingBuyer(true);
    setError(null);
    try {
      await login("sundarasa@buyer.agrilink.id", "password123", null);
      showSnack("Berhasil masuk sebagai Pembeli (Katering Sunda Rasa)");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal masuk akun Pembeli. Pastikan server backend aktif."
      );
    } finally {
      setSwitchingBuyer(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => setDeliveryDate(addDaysISO(1)));
  }, []);

  useEffect(() => {
    if (!user) return;
    const ov = getProfileOverride(user.user_id);
    if (ov?.receivingWindow && DELIVERY_SLOTS.includes(ov.receivingWindow)) {
      Promise.resolve().then(() => setDeliverySlot(ov.receivingWindow || DELIVERY_SLOTS[0]));
    }
  }, [user]);

  useEffect(() => {
    if (user?.role === "BUYER") {
      buyerApi
        .listOrders(1, 20)
        .then((res) => setOrderCount(res.data?.length || 0))
        .catch(() => {});
    }
  }, [user]);

  const selectedProduct: MarketplaceProduct = useMemo(
    () =>
      (selectedStockId ? products.find((p) => p.stockId === selectedStockId) : undefined) ||
      products.find((p) => p.slug === selectedSlug) ||
      products[0],
    [products, selectedSlug, selectedStockId]
  );

  const runSearch = useCallback(
    async (
      item: MarketplaceProduct,
      kgToSearch: number,
      priceToSearch: number,
      overrideDate?: string
    ): Promise<SmartPoolSearchResult | null> => {
      const promptText = `Butuh ${kgToSearch} kg ${item.promptName}, penawaran Rp${priceToSearch}/kg`;
      setSearching(true);
      setError(null);
      setExpiredError(false);
      try {
        const res = await buyerApi.smartPoolSearch({
          prompt_text: promptText,
          delivery_date: overrideDate || deliveryDate || addDaysISO(1),
          delivery_location: {
            city: user?.regency || "Kota Bandung",
            lat: user?.lat || -6.9175,
            lng: user?.lng || 107.6191,
          },
        });
        setSearchResult(res.data);
        if (res.data?.pooling_package?.package_id) {
          const key = `agrilink_pkg_exp_${res.data.pooling_package.package_id}`;
          sessionStorage.setItem(key, String(Date.now() + 15 * 60 * 1000));
          setLockNonce((n) => n + 1);
        }
        return res.data;
      } catch (err) {
        setSearchResult(null);
        const msg =
          err instanceof Error
            ? err.message
            : "Stok belum mencukupi untuk jumlah atau tanggal tersebut.";
        setError(msg.replace(/^\[[A-Z0-9_]+\]\s*/, ""));
        return null;
      } finally {
        setSearching(false);
      }
    },
    [deliveryDate, user]
  );

  // Sync URL params (?commodity=...&kg=...&price=...&view=detail|checkout|farmerProfile&farmerId=...)
  const paramKey = searchParams.toString();
  useEffect(() => {
    if (!paramKey || paramKey === handledParamKey || products.length === 0) return;

    const qView = searchParams.get("view");
    const qFarmerId = searchParams.get("farmerId");
    const qFrom = searchParams.get("from");

    if (qView === "farmerProfile" && qFarmerId) {
      Promise.resolve().then(() => {
        setProfileFarmerId(qFarmerId);
        setProfileFrom(qFrom || "shop");
        setSubView("farmerProfile");
        setHandledParamKey(paramKey);
      });
      return;
    }

    const rawCommodity = searchParams.get("commodity");
    if (!rawCommodity) return;

    const normSlug = normalizeSlug(rawCommodity);
    const found = products.find((p) => p.slug === normSlug);
    if (!found) return;

    const qKg = Number(searchParams.get("kg"));
    const qPrice = Number(searchParams.get("price"));
    const safeKg = Number.isFinite(qKg) && qKg >= found.minOrder ? qKg : 80;
    const safePrice = Number.isFinite(qPrice) && qPrice >= 1000 ? qPrice : found.price;

    Promise.resolve().then(() => {
      setSelectedSlug(found.slug);
      setVolumeKg(safeKg);
      setBidPrice(safePrice);
      setSearchResult(null);
      setError(null);
      setSubView(qView === "checkout" || searchParams.get("kg") ? "checkout" : "detail");
      setHandledParamKey(paramKey);
    });
  }, [paramKey, handledParamKey, products, searchParams]);

  useEffect(() => {
    if (subView === "shop" || !selectedProduct?.slug) return;
    let active = true;
    publicApi
      .benchmark(selectedProduct.slug)
      .then((res) => {
        if (active) setBenchmark(res.data || null);
      })
      .catch(() => {
        if (active) setBenchmark(null);
      });
    return () => {
      active = false;
    };
  }, [subView, selectedProduct?.slug]);

  const activePkgId = searchResult?.pooling_package?.package_id || null;
  const activePkgExpires = searchResult?.pooling_package?.expires_at || null;
  useEffect(() => {
    if (subView !== "checkout") return;

    let expMs = Date.now() + 15 * 60 * 1000;
    if (activePkgId) {
      const storageKey = `agrilink_pkg_exp_${activePkgId}`;
      const saved = sessionStorage.getItem(storageKey);
      const parsed = activePkgExpires ? Date.parse(activePkgExpires) : Number.NaN;
      if (saved && Number(saved) > Date.now()) {
        expMs = Number(saved);
      } else if (!Number.isNaN(parsed) && parsed > Date.now()) {
        expMs = parsed;
      }
    }

    const tick = () => {
      const diff = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
      setRemainingSec(diff);
      if (diff === 0 && activePkgId) setExpiredError(true);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [subView, activePkgId, activePkgExpires, lockNonce]);

  const combinedFilters: ProductFilterState = useMemo(
    () => ({ ...filters, query: searchQuery }),
    [filters, searchQuery]
  );
  const filteredProducts = useMemo(
    () => filterProducts(products, combinedFilters),
    [products, combinedFilters]
  );

  const handleFilterChange = (next: Partial<ProductFilterState>) => {
    if (next.query !== undefined) setSearchQuery(next.query);
    setFilters((prev) => ({
      fCat: next.fCat ?? prev.fCat,
      fHarvest: next.fHarvest ?? prev.fHarvest,
      fPrice: next.fPrice ?? prev.fPrice,
      fDist: next.fDist ?? prev.fDist,
      fSort: next.fSort ?? prev.fSort,
    }));
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setFilters({
      fCat: "ALL",
      fHarvest: "ALL",
      fPrice: "ALL",
      fDist: 30,
      fSort: "RELEVANCE",
    });
    showSnack("Semua filter dikembalikan ke awal");
  };

  const openDetail = (product: MarketplaceProduct) => {
    if (!user) {
      showSnack("Silakan masuk atau daftar akun untuk melanjutkan");
      router.push("/login");
      return;
    }
    setSelectedSlug(product.slug);
    setSelectedStockId(product.stockId || null);
    setBidPrice(product.price);
    setVolumeKg(Math.max(product.minOrder, 80));
    setSearchResult(null);
    setError(null);
    setExpiredError(false);
    setSubView("detail");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openFarmerProfile = (farmerId: string, from: string) => {
    setProfileFarmerId(farmerId);
    setProfileFrom(from);
    setSubView("farmerProfile");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenChat = async (product: MarketplaceProduct) => {
    try {
      await openOrCreateChat({
        slug: product.slug,
        stockId: product.stockId,
        farmerId: product.farmerId,
        qtyKg: volumeKg,
        buyerName: user?.name || "Buyer AgriLink",
        buyerId: user?.user_id?.slice(0, 12) || "byr_jabar",
        buyerArea: user?.regency || "Kota Bandung",
        farmerName: product.farmerName,
        farmerArea: product.origin,
      });
      router.push("/chat");
    } catch (err) {
      showSnack(
        err instanceof Error ? err.message : "Gagal membuka percakapan."
      );
    }
  };

  const handleAddToCart = () => {
    addToCart(selectedProduct.slug, volumeKg, bidPrice, selectedProduct.stockId);
    showSnack(`${volumeKg} kg ${selectedProduct.short} ditambahkan ke Keranjang`);
  };

  const handleSelectDatePreset = (preset: "TOMORROW" | "2DAYS" | "3DAYS") => {
    setDatePreset(preset);
    if (preset === "TOMORROW") setDeliveryDate(addDaysISO(1));
    if (preset === "2DAYS") setDeliveryDate(addDaysISO(2));
    if (preset === "3DAYS") setDeliveryDate(addDaysISO(3));
    setSearchResult(null);
  };

  const handleClickPay = async () => {
    if (liveGuardrail === "RED") return;
    if (!user || user.role !== "BUYER") {
      setError(
        "Silakan masuk menggunakan akun Pembeli (UMKM) terlebih dahulu untuk menyelesaikan checkout."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (searchResult?.pooling_package && !expiredError && remainingSec > 0) {
      setConfirmOpen(true);
      return;
    }
    const found = await runSearch(selectedProduct, volumeKg, bidPrice);
    if (found?.pooling_package) {
      setConfirmOpen(true);
    } else if (found && !found.pooling_package) {
      setError(
        found.price_benchmark?.warning_message ||
          "Harga penawaran belum memenuhi acuan wajar petani."
      );
    }
  };

  const executeCheckout = async () => {
    if (!searchResult?.pooling_package) return;
    setCheckingOut(true);
    setError(null);
    setExpiredError(false);
    try {
      const res = await buyerApi.checkoutOrder({
        package_id: searchResult.pooling_package.package_id,
        delivery_date: deliveryDate || addDaysISO(1),
        delivery_slot: deliverySlot,
        delivery_address: deliveryAddress,
        delivery_note: deliveryNote,
        payment_method: paymentMethod,
        dp_percent: dpPercent,
      });
      saveOrderMeta(res.data.order_id, {
        deliveryAddress,
        deliveryNote,
      });
      setConfirmOpen(false);
      showSnack(`Pesanan ${volumeKg} kg ${selectedProduct.short} berhasil dibuat`);
      router.push(`/buyer/orders/${res.data.order_id}`);
    } catch (err) {
      setConfirmOpen(false);
      const msg =
        err instanceof Error
          ? err.message
          : "Pesanan gagal diproses. Cek ulang stok lalu coba lagi.";
      if (
        msg.includes("PACKAGE_EXPIRED") ||
        msg.toLowerCase().includes("kedaluwarsa") ||
        msg.toLowerCase().includes("expired")
      ) {
        setExpiredError(true);
      } else {
        setError(msg.replace(/^\[[A-Z0-9_]+\]\s*/, ""));
      }
    } finally {
      setCheckingOut(false);
    }
  };

  const refPrice = benchmark?.producer_price_per_kg || selectedProduct.price;
  const consumerRef = benchmark?.consumer_price_per_kg || selectedProduct.market;
  const sliderMin = Math.max(1000, Math.round((refPrice * 0.7) / 200) * 200);
  const sliderMax = Math.round((refPrice * 1.15) / 200) * 200;
  const sliderVal = Math.min(sliderMax, Math.max(sliderMin, bidPrice));
  const fix95 = Math.round((refPrice * 0.95) / 200) * 200;
  const ratio = refPrice > 0 ? Math.round((bidPrice / refPrice) * 100) : 100;
  const liveGuardrail = ratio >= 95 ? "GREEN" : ratio >= 85 ? "YELLOW" : "RED";
  const guardText =
    liveGuardrail === "GREEN"
      ? `Sesuai acuan (${ratio}%)`
      : liveGuardrail === "YELLOW"
      ? `Wajar grosir (${ratio}%)`
      : `Terlalu rendah (${ratio}%)`;

  const pkg = searchResult?.pooling_package || null;
  const totalAmount = pkg ? pkg.total_price : volumeKg * bidPrice;
  const estWeightKg = pkg ? pkg.total_volume_kg : volumeKg;
  const estDistKm = Math.max(3, selectedProduct?.distKm || 12);
  const estFleet = estWeightKg < 50 ? "MOTOR_BAK" : estWeightKg > 800 ? "ENGKEL" : "PICKUP_L300";
  const estShipping =
    Math.round(
      ((estFleet === "MOTOR_BAK" ? 15000 + estDistKm * 2500 : estFleet === "ENGKEL" ? 120000 + estDistKm * 7500 : 45000 + estDistKm * 4500)) /
        1000
    ) * 1000;
  const estGrandTotal = totalAmount + estShipping;
  const estDpAmount = Math.round((estGrandTotal * dpPercent) / 100);
  const estDistrict = (selectedProduct?.origin || "Lembang").split(",")[0].trim();
  const totalSaving = Math.max(
    0,
    (consumerRef - bidPrice) * estWeightKg
  );
  const savePct = calcSavePct(selectedProduct);

  // VIEW: DETAIL PRODUK
  if (subView === "detail") {
    const mobileBar = (
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={handleAddToCart}
          className="m3-btn m3-btn-primary-tonal flex-1"
        >
          <ShoppingCart className="w-4 h-4" aria-hidden="true" />
          <span>Keranjang</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSubView("checkout");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="m3-btn m3-btn-filled flex-1"
        >
          Checkout
        </button>
      </div>
    );

    return (
      <AppShell
        requiredRole="BUYER_OR_PUBLIC"
        badgeCount={orderCount}
        showTopBar={false}
        mobileBottomBar={mobileBar}
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSubView("shop")}
            className="m3-btn m3-btn-outlined"
            style={{ padding: "0 18px" }}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Katalog</span>
          </button>
          <Link href="/buyer/cart" className="m3-btn m3-btn-primary-tonal">
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            <span>Keranjang ({cart.length})</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-16 lg:pb-0">
          <div className="lg:col-span-7 space-y-6">
            <div
              className="photo-tile rounded-[28px] h-64 sm:h-80 w-full"
              style={{
                backgroundColor: dark ? selectedProduct.bgDark : selectedProduct.bg,
                boxShadow: "var(--m3-elev-1)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- supports static and local compressed photo */}
              <img src={selectedProduct.img} alt={selectedProduct.name} />
              {savePct > 0 ? (
                <span
                  className="absolute top-4 left-4 z-[4] px-3 py-1.5 rounded-full text-sm font-medium num"
                  style={{
                    backgroundColor: "var(--m3-surface)",
                    color: "var(--m3-green-ink)",
                  }}
                >
                  Hemat {savePct}% dari pasar konsumen
                </span>
              ) : null}
            </div>

            <div className="space-y-3">
              <h1 className="text-2xl sm:text-3xl font-medium m-0">
                {selectedProduct.name}
              </h1>
              <div className="flex flex-wrap items-baseline gap-3">
                <span
                  className="num text-3xl font-semibold"
                  style={{ color: "var(--m3-primary)" }}
                >
                  {formatRupiah(refPrice)}
                </span>
                <span className="text-base" style={{ color: "var(--m3-ink-sub)" }}>
                  per kg
                </span>
                {consumerRef > refPrice ? (
                  <span
                    className="num text-base line-through"
                    style={{ color: "var(--m3-ink-muted)" }}
                  >
                    {formatRupiah(consumerRef)}
                  </span>
                ) : null}
              </div>

              <div className="m3-group pt-2">
                <div className="m3-group-item flex items-center justify-between gap-3">
                  <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    Lokasi Kebun
                  </span>
                  <span className="text-base font-medium text-right">
                    {selectedProduct.origin} ({selectedProduct.distKm} km)
                  </span>
                </div>
                <div className="m3-group-item flex items-center justify-between gap-3">
                  <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    Jadwal Panen
                  </span>
                  <span className="text-base font-medium text-right">
                    {selectedProduct.harvestLabel} ({selectedProduct.harvestDateText})
                  </span>
                </div>
                <div className="m3-group-item flex items-center justify-between gap-3">
                  <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    Penyimpanan
                  </span>
                  <span className="text-base font-medium text-right">
                    {selectedProduct.storage}
                  </span>
                </div>
                <div className="m3-group-item flex items-center justify-between gap-3">
                  <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    Standar Mutu
                  </span>
                  <span className="text-base font-medium text-right">
                    {gradeLabel(selectedProduct.qualityGrade)}
                  </span>
                </div>
                <div className="m3-group-item flex items-center justify-between gap-3">
                  <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    Stok dan Minimal Order
                  </span>
                  <span className="num text-base font-medium text-right">
                    Stok {selectedProduct.stockKg} kg (min. {selectedProduct.minOrder} kg)
                  </span>
                </div>
              </div>
            </div>

            <section className="m3-section-rule space-y-3">
              <h2 className="text-lg font-medium m-0">Akun Petani</h2>
              <div
                role="button"
                tabIndex={0}
                onClick={() => openFarmerProfile(selectedProduct.farmerId, "detail")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openFarmerProfile(selectedProduct.farmerId, "detail");
                  }
                }}
                className="p-4 rounded-[22px] flex flex-wrap items-center justify-between gap-4 cursor-pointer"
                style={{
                  backgroundColor: "var(--m3-surface)",
                  boxShadow: "var(--m3-elev-1)",
                }}
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center text-base font-semibold shrink-0"
                    style={{
                      backgroundColor: "var(--m3-primary-container)",
                      color: "var(--m3-on-primary-container)",
                    }}
                  >
                    {selectedProduct.farmerName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-base font-medium">
                      {selectedProduct.farmerName}
                    </div>
                    <div
                      className="flex items-center gap-1.5 text-sm mt-0.5"
                      style={{ color: "var(--m3-ink-sub)" }}
                    >
                      <Star
                        className="w-4 h-4 fill-current"
                        style={{ color: "#E3A008" }}
                        aria-hidden="true"
                      />
                      <span className="num font-medium">
                        {selectedProduct.farmerRating}
                      </span>
                      <span>({selectedProduct.farmerDeals} transaksi selesai)</span>
                    </div>
                    <div
                      className="text-xs mt-0.5 font-medium"
                      style={{ color: "var(--m3-primary)" }}
                    >
                      Ketuk untuk lihat profil dan semua produk petani
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenChat(selectedProduct);
                  }}
                  className="m3-btn m3-btn-tonal"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Tanya Petani</span>
                </button>
              </div>
            </section>

            <section className="m3-section-rule space-y-2.5">
              <h2 className="text-lg font-medium m-0">Tren Harga Pasar 7 Hari (Bapanas / SILINDA)</h2>
              <PriceBarChart benchmark={benchmark} bidPrice={bidPrice} />
            </section>

            <section className="m3-section-rule space-y-2.5">
              <h2 className="text-lg font-medium m-0">Deskripsi Produk</h2>
              <p
                className="text-base leading-relaxed m-0"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                {selectedProduct.description}
              </p>
            </section>

            <section className="m3-section-rule space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium m-0">
                  Ulasan Pembeli ({selectedProduct.reviews.length})
                </h2>
                <span className="inline-flex items-center gap-1 text-base font-medium num">
                  <Star
                    className="w-4 h-4 fill-current"
                    style={{ color: "#E3A008" }}
                    aria-hidden="true"
                  />
                  {selectedProduct.farmerRating} / 5.0
                </span>
              </div>

              <div className="m3-group">
                {selectedProduct.reviews.map((r, idx) => (
                  <div key={idx} className="m3-group-item space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-medium">{r.buyer}</span>
                      <span
                        className="text-xs"
                        style={{ color: "var(--m3-ink-muted)" }}
                      >
                        {r.date}
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-0.5"
                      style={{ color: "#E3A008" }}
                    >
                      {Array.from({ length: r.rating }).map((_, sIdx) => (
                        <Star
                          key={sIdx}
                          className="w-3.5 h-3.5 fill-current"
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <p
                      className="text-base m-0"
                      style={{ color: "var(--m3-ink-sub)" }}
                    >
                      {r.text}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside
            className="hidden lg:block lg:col-span-5 sticky top-6 p-6 rounded-[28px] space-y-5"
            style={{
              backgroundColor: "var(--m3-surface)",
              boxShadow: "var(--m3-elev-1)",
            }}
          >
            <div className="space-y-1">
              <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                Harga Petani
              </div>
              <div className="flex items-baseline gap-2">
                <span
                  className="num text-3xl font-semibold"
                  style={{ color: "var(--m3-primary)" }}
                >
                  {formatRupiah(refPrice)}
                </span>
                <span className="text-base" style={{ color: "var(--m3-ink-sub)" }}>
                  per kg
                </span>
              </div>
              <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                Stok tersedia {selectedProduct.stockKg} kg (minimal{" "}
                {selectedProduct.minOrder} kg)
              </div>
            </div>
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSubView("checkout");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="m3-btn m3-btn-filled w-full"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Lanjut ke Checkout</span>
              </button>
              <button
                type="button"
                onClick={handleAddToCart}
                className="m3-btn m3-btn-primary-tonal w-full"
              >
                <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                <span>Tambah ke Keranjang</span>
              </button>
            </div>
          </aside>
        </div>
      </AppShell>
    );
  }

  // VIEW: PROFIL AKUN PETANI
  if (subView === "farmerProfile") {
    const farmer = farmers[profileFarmerId] || farmers.frm_kbb_014;
    const farmerProducts = products.filter((p) => p.farmerId === farmer.id);
    const firstProd = farmerProducts[0] || selectedProduct;

    return (
      <AppShell requiredRole="BUYER_OR_PUBLIC" badgeCount={orderCount} showTopBar={false}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (profileFrom === "cart") {
                router.push("/buyer/cart");
              } else {
                setSubView(profileFrom === "detail" ? "detail" : "shop");
              }
            }}
            className="m3-btn m3-btn-outlined"
            style={{ padding: "0 18px" }}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenChat(firstProd)}
            className="m3-btn m3-btn-filled"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Chat Petani</span>
          </button>
        </div>

        <section
          className="rounded-[28px] overflow-hidden"
          style={{
            backgroundColor: "var(--m3-surface)",
            boxShadow: "var(--m3-elev-1)",
          }}
        >
          <div
            className="photo-tile h-44 sm:h-52 w-full"
            style={{
              background: "linear-gradient(135deg, #165227 0%, #2B733C 100%)",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- farmer profile banner */}
            <img src={farmer.img} alt={farmer.name} />
            <div
              className="absolute inset-0 z-[3]"
              style={{
                background:
                  "linear-gradient(180deg, rgba(10,28,15,0.1) 0%, rgba(10,28,15,0.72) 100%)",
              }}
            />
            <div className="relative z-[4] w-full self-end p-5 sm:p-6 flex flex-wrap items-end justify-between gap-3 text-white">
              <div className="flex items-center gap-3.5">
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-semibold shrink-0"
                  style={{ backgroundColor: "#C4EED0", color: "#04210D" }}
                >
                  {farmer.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-medium m-0 leading-tight">
                    {farmer.name}
                  </h1>
                  <div className="text-sm opacity-90 mt-0.5">
                    {farmer.area} ({farmer.distKm} km dari Anda)
                  </div>
                </div>
              </div>
              <div
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium"
                style={{ backgroundColor: "rgba(255,255,255,0.18)" }}
              >
                <Star
                  className="w-4 h-4 fill-current"
                  style={{ color: "#FDD663" }}
                  aria-hidden="true"
                />
                <span className="num">{farmer.rating}</span>
                <span>({farmer.deals} transaksi)</span>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <p
              className="text-base leading-relaxed m-0"
              style={{ color: "var(--m3-ink-sub)" }}
            >
              {farmer.bio}
            </p>

            <div className="m3-group">
              {[
                ["ID Akun Petani", `${farmer.id} (${farmer.joined})`],
                ["Kecepatan Respon", farmer.responseTime],
                ["Jadwal Petik Harian", farmer.harvestWindow],
                ["Fasilitas Pascapanen", farmer.facility],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="m3-group-item flex flex-wrap items-center justify-between gap-2"
                  style={{ backgroundColor: "var(--m3-surface-low)" }}
                >
                  <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    {label}
                  </span>
                  <span className="text-base font-medium text-right">{val}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="m3-section-rule space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-medium m-0">
              Produk yang Dijual {farmer.name}
            </h2>
            <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
              {farmerProducts.length} produk tersedia
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {farmerProducts.map((p) => (
              <ProductCard key={p.slug} product={p} onSelect={openDetail} />
            ))}
          </div>
        </section>
      </AppShell>
    );
  }

  // VIEW: CHECKOUT PESANAN (2-Column: Alamat & Catatan Armada + Ringkasan & Guardrail)
  if (subView === "checkout") {
    return (
      <AppShell requiredRole="BUYER_OR_PUBLIC" badgeCount={orderCount} showTopBar={false}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSubView("detail")}
            className="m3-btn m3-btn-outlined"
            style={{ padding: "0 18px" }}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Produk</span>
          </button>
          <Link href="/buyer/cart" className="m3-btn m3-btn-tonal">
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            <span>Keranjang ({cart.length})</span>
          </Link>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-medium m-0">Checkout Pesanan</h1>
          <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
            Pastikan alamat pengiriman, catatan armada, dan rincian biaya sudah benar
          </div>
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
                ? `Anda sedang masuk sebagai Petani (${user.name}). Masuk dengan akun Pembeli untuk menyelesaikan checkout.`
                : "Masuk dengan akun Pembeli (UMKM) untuk mengunci kuota Smart Pooling dan membuat nota."}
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Alamat Pengiriman Dapur & Catatan Armada */}
          <div className="lg:col-span-6 space-y-5">
            <section
              className="p-5 rounded-[24px] space-y-4"
              style={{
                backgroundColor: "var(--m3-surface)",
                boxShadow: "var(--m3-elev-1)",
              }}
            >
              <div className="text-lg font-medium">Alamat Pengiriman Dapur</div>
              <div className="space-y-1.5">
                <label
                  htmlFor="chkAddr"
                  className="text-sm font-medium block"
                  style={{ color: "var(--m3-ink-sub)" }}
                >
                  Pilih Lokasi Penerimaan ({user?.name || "Buyer Bisnis"})
                </label>
                <select
                  id="chkAddr"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="m3-input w-full"
                >
                  {SAVED_ADDRESSES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="chkNote"
                  className="text-sm font-medium block"
                  style={{ color: "var(--m3-ink-sub)" }}
                >
                  Catatan untuk Armada atau Petani
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DELIVERY_NOTE_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setDeliveryNote(n)}
                      className={`m3-chip ${deliveryNote === n ? "active" : ""}`}
                      style={{ minHeight: 40, fontSize: 13 }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <textarea
                  id="chkNote"
                  rows={2}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="Contoh: Masuk gerbang samping dapur"
                  className="m3-input w-full py-2.5 [field-sizing:content]"
                  style={{ minHeight: 76 }}
                />
              </div>
            </section>
          </div>

          {/* Right: Ringkasan & Pembayaran */}
          <div
            className="lg:col-span-6 p-5 sm:p-6 rounded-[28px] space-y-5"
            style={{
              backgroundColor: "var(--m3-surface)",
              boxShadow: "var(--m3-elev-1)",
            }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="photo-tile w-14 h-14 rounded-2xl shrink-0"
                style={{
                  backgroundColor: dark ? selectedProduct.bgDark : selectedProduct.bg,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- product thumbnail */}
                <img src={selectedProduct.img} alt={selectedProduct.name} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-lg font-medium truncate">
                  {selectedProduct.name}
                </div>
                <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                  {pkg
                    ? `${pkg.farmer_count} petani di ${pkg.origin_area}`
                    : `${selectedProduct.farmers} petani di ${selectedProduct.origin} (${selectedProduct.distKm} km)`}
                </div>
              </div>
              <span
                className="num text-sm font-medium px-3 py-1 rounded-full shrink-0"
                style={{
                  backgroundColor: "var(--m3-surface-low)",
                  color: "var(--m3-ink-sub)",
                }}
              >
                {formatCountdown(remainingSec)}
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
                Jumlah Pesanan (minimal {selectedProduct.minOrder} kg)
              </div>
              <div className="flex flex-wrap gap-2">
                {[50, 80, 150].map((kg) => (
                  <button
                    key={kg}
                    type="button"
                    onClick={() => {
                      setVolumeKg(kg);
                      setSearchResult(null);
                    }}
                    className={`m3-chip ${volumeKg === kg ? "active" : ""}`}
                  >
                    {kg} kg
                  </button>
                ))}
                <input
                  type="number"
                  min={selectedProduct.minOrder}
                  value={volumeKg}
                  onChange={(e) => {
                    setVolumeKg(
                      Math.max(
                        selectedProduct.minOrder,
                        Number(e.target.value) || selectedProduct.minOrder
                      )
                    );
                    setSearchResult(null);
                  }}
                  aria-label="Jumlah pesanan dalam kilogram"
                  className="m3-input num w-24 text-right"
                />
              </div>
            </div>

            <div
              className="p-4 rounded-2xl space-y-3"
              style={{ backgroundColor: "var(--m3-surface-low)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-medium">
                  Tawar{" "}
                  <strong className="num">{formatRupiah(bidPrice)}/kg</strong>
                </span>
                <span
                  className={`px-3 py-1 rounded-full text-sm font-medium num ${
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

              <input
                type="range"
                className="m3-slider"
                min={sliderMin}
                max={sliderMax}
                step={200}
                value={sliderVal}
                onChange={(e) => {
                  setBidPrice(Number(e.target.value));
                  setSearchResult(null);
                }}
                aria-label="Harga tawar per kilogram"
              />

              {liveGuardrail === "RED" ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span
                    className="text-sm font-medium"
                    style={{ color: "var(--m3-red-ink)" }}
                  >
                    Risiko ditolak petani
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setBidPrice(fix95);
                      setSearchResult(null);
                      showSnack(`Harga tawar baru ${formatRupiah(fix95)}/kg tersimpan`);
                    }}
                    className="m3-btn"
                    style={{
                      minHeight: 40,
                      padding: "0 16px",
                      fontSize: 14,
                      backgroundColor: "var(--m3-red-ink)",
                      color: "#FFFFFF",
                    }}
                  >
                    Sesuaikan {formatRupiah(fix95)}
                  </button>
                </div>
              ) : null}
            </div>

            <div className="space-y-2.5">
              <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
                Jadwal Kirim Pasti
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["TOMORROW", "Besok"],
                    ["2DAYS", "2 Hari Lagi"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectDatePreset(key)}
                    className={`m3-chip ${datePreset === key ? "active" : ""}`}
                  >
                    {label}
                  </button>
                ))}
                {DELIVERY_SLOTS.slice(0, 2).map((slot) => (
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

            <div className="space-y-3">
              <button
                type="button"
                disabled={searching || liveGuardrail === "RED"}
                onClick={() => runSearch(selectedProduct, volumeKg, bidPrice)}
                className="m3-btn m3-btn-tonal w-full"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>
                  {searching
                    ? "Mencari Stok Petani..."
                    : pkg
                    ? "Perbarui Paket Smart Pooling"
                    : "Cek Paket Smart Pooling"}
                </span>
              </button>

              {error ? (
                <div role="alert" className="p-4 rounded-2xl m3-guard-red text-sm font-medium">
                  {error}
                </div>
              ) : null}

              {expiredError && pkg ? (
                <div
                  role="alert"
                  className="p-4 rounded-2xl m3-guard-red flex flex-wrap items-center justify-between gap-2 text-sm font-medium"
                >
                  <span>Waktu kunci stok habis (15 menit).</span>
                  <button
                    type="button"
                    onClick={() => runSearch(selectedProduct, volumeKg, bidPrice)}
                    className="m3-btn"
                    style={{
                      minHeight: 40,
                      backgroundColor: "var(--m3-red-ink)",
                      color: "#FFFFFF",
                    }}
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Kunci Ulang</span>
                  </button>
                </div>
              ) : null}

              {pkg ? (
                <div
                  className="p-4 rounded-2xl space-y-2"
                  style={{
                    backgroundColor: "var(--m3-green-bg)",
                    color: "var(--m3-green-ink)",
                  }}
                >
                  <div className="text-sm font-semibold">
                    Paket Smart Pooling Siap: {pkg.total_volume_kg} kg dari{" "}
                    {pkg.farmer_count} petani ({pkg.origin_area})
                  </div>
                  <div className="text-xs opacity-90">
                    Cadangan stok +{pkg.buffer_stock_kg} kg • Segar saat tiba{" "}
                    {pkg.arrival_freshness_days} hari
                  </div>
                </div>
              ) : null}
            </div>

            <div className="space-y-2.5">
              <div className="text-sm font-medium" style={{ color: "var(--m3-ink-sub)" }}>
                Metode Escrow &amp; Uang Muka (DP Anti-Hit-and-Run)
              </div>
              <div className="flex flex-wrap gap-2">
                {([30, 50, 100] as const).map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    aria-pressed={dpPercent === pct}
                    onClick={() => setDpPercent(pct)}
                    className={`m3-chip ${dpPercent === pct ? "active" : ""}`}
                    style={{ minHeight: 40, fontSize: 13 }}
                  >
                    DP {pct}%
                  </button>
                ))}
                {(["QRIS", "VA_BRI", "VA_BCA"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={paymentMethod === m}
                    onClick={() => setPaymentMethod(m)}
                    className={`m3-chip ${paymentMethod === m ? "active" : ""}`}
                    style={{ minHeight: 40, fontSize: 13 }}
                  >
                    {m.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="pt-4 space-y-2 text-base"
              style={{ borderTop: "1px solid var(--m3-divider)" }}
            >
              <div className="flex justify-between">
                <span style={{ color: "var(--m3-ink-sub)" }}>
                  Subtotal ({estWeightKg} kg)
                </span>
                <span className="num font-medium">{formatRupiah(totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: "var(--m3-ink-sub)" }}>Biaya Layanan</span>
                <span className="num font-medium" style={{ color: "var(--m3-green-ink)" }}>
                  Rp0
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span style={{ color: "var(--m3-ink-sub)" }}>
                  Ongkir ({fleetLabel(estFleet)})
                </span>
                <span className="num font-medium">{formatRupiah(estShipping)}</span>
              </div>
              <div className="flex justify-between gap-2 text-xs" style={{ color: "var(--m3-ink-sub)" }}>
                <span>Titik Kumpul</span>
                <span>Titik Kumpul Poktan {estDistrict}</span>
              </div>
              <div
                className="flex justify-between items-baseline pt-2.5"
                style={{ borderTop: "1px solid var(--m3-divider)" }}
              >
                <span className="font-medium">Total + Ongkir</span>
                <span
                  className="num text-2xl font-semibold"
                  style={{ color: "var(--m3-primary)" }}
                >
                  {formatRupiah(estGrandTotal)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-medium" style={{ color: "var(--m3-green-ink)" }}>
                <span>DP Escrow dikunci ({dpPercent}% via {paymentMethod.replace("_", " ")})</span>
                <span className="num">{formatRupiah(estDpAmount)}</span>
              </div>
              <div
                className="text-sm font-medium"
                style={{ color: "var(--m3-green-ink)" }}
              >
                {totalSaving > 0
                  ? `Hemat ${formatRupiah(totalSaving)} dibanding pasar konsumen`
                  : "Harga langsung petani"}
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={liveGuardrail === "RED" || searching || checkingOut}
                onClick={handleClickPay}
                className="m3-btn m3-btn-filled w-full"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>
                  {searching
                    ? "Menyiapkan Paket..."
                    : checkingOut
                    ? "Memproses..."
                    : "Bayar Sekarang"}
                </span>
              </button>
              <button
                type="button"
                onClick={handleAddToCart}
                className="m3-btn m3-btn-primary-tonal w-full"
              >
                <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                <span>Tambah ke Keranjang</span>
              </button>
            </div>
          </div>
        </div>

        <ConfirmDialog
          open={confirmOpen}
          title="Konfirmasi Bayar Sekarang"
          description="Pesanan akan dikunci ke petani dalam paket Smart Pooling dan nota langsung diterbitkan."
          items={[
            { label: "Komoditas", value: selectedProduct.name },
            { label: "Jumlah", value: `${pkg ? pkg.total_volume_kg : volumeKg} kg` },
            {
              label: "Jadwal Kirim",
              value: `${formatDateIndo(deliveryDate)} (${deliverySlot})`,
            },
            { label: "Biaya Layanan", value: "Rp0" },
            {
              label: "Total Pembayaran",
              value: formatRupiah(totalAmount),
              highlight: true,
            },
          ]}
          confirmLabel="Bayar Sekarang"
          busy={checkingOut}
          onConfirm={executeCheckout}
          onCancel={() => setConfirmOpen(false)}
        />
      </AppShell>
    );
  }

  // VIEW: KATALOG BELANJA
  return (
    <AppShell requiredRole="BUYER_OR_PUBLIC" badgeCount={orderCount} showTopBar={true}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-medium m-0">Belanja Bahan Baku</h1>
      </div>

      <FilterSheet
        filters={combinedFilters}
        totalCount={products.length}
        filteredCount={filteredProducts.filter((p) => gradeFilter === "ALL" || (p.qualityGrade || "GRADE_A") === gradeFilter).length}
        onChange={handleFilterChange}
        onReset={() => {
          handleResetFilters();
          setGradeFilter("ALL");
        }}
      />

      <div className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
        {(
          [
            ["ALL", "Semua Mutu"],
            ["GRADE_A", "Grade A Resto"],
            ["GRADE_B", "Grade B Katering"],
            ["GRADE_CURAH", "Grade Curah"],
          ] as const
        ).map(([g, label]) => (
          <button
            key={g}
            type="button"
            aria-pressed={gradeFilter === g}
            onClick={() => setGradeFilter(g)}
            className={`m3-chip ${gradeFilter === g ? "active" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      {filteredProducts.filter((p) => gradeFilter === "ALL" || (p.qualityGrade || "GRADE_A") === gradeFilter).length === 0 ? (
        <div className="py-12 text-center space-y-3">
          <div className="text-lg font-medium">
            Tidak ada hasil untuk filter ini
          </div>
          <button
            type="button"
            onClick={() => {
              handleResetFilters();
              setGradeFilter("ALL");
            }}
            className="m3-btn m3-btn-tonal"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProducts
            .filter((p) => gradeFilter === "ALL" || (p.qualityGrade || "GRADE_A") === gradeFilter)
            .map((p) => (
              <ProductCard key={p.stockId || p.slug} product={p} onSelect={openDetail} />
            ))}
        </div>
      )}
    </AppShell>
  );
}

export default function BuyerDashboardPage() {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-screen flex items-center justify-center p-6 text-base font-medium"
          style={{ backgroundColor: "var(--m3-bg)", color: "var(--m3-ink)" }}
        >
          Memuat katalog panen...
        </div>
      }
    >
      <BuyerMarketplaceContent />
    </Suspense>
  );
}
