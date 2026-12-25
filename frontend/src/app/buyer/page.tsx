"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  Clock,
  MapPin,
  MessageCircle,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Star,
  Thermometer,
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
import { getProfileOverride, getUserAvatar } from "@/lib/activity";
import { launchCartBallisticPill } from "@/lib/cartFlyAnimation";
import {
  CATEGORY_MAP,
  DEFAULT_FILTERS,
  DELIVERY_NOTE_PRESETS,
  SAVED_ADDRESSES,
  calcSavePct,
  isValidCategory,
  normalizeSlug,
  searchProducts,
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
  const { showSnack } = useTheme();
  const {
    products,
    farmers,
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
  const [paymentMethod, setPaymentMethod] = useState<"QRIS" | "VA_BRI" | "VA_BCA">("QRIS");
  const [dpPercent, setDpPercent] = useState<number>(30);
  const [profileFarmerId, setProfileFarmerId] = useState<string>("frm_kbb_014");
  const [profileFrom, setProfileFrom] = useState<string>("detail");
  const [cartJustAdded, setCartJustAdded] = useState(false);
  const cartAddedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (cartAddedTimerRef.current) {
        window.clearTimeout(cartAddedTimerRef.current);
      }
    };
  }, []);

  const [filters, setFilters] = useState<Omit<ProductFilterState, "query">>({
    fCat: DEFAULT_FILTERS.fCat,
    fGrade: DEFAULT_FILTERS.fGrade,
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

  // Sync URL params (?q=...&cat=...&harvest=...&price=...&dist=...&sort=...&grade=...&commodity=...&stockId=...&view=...)
  const paramKey = searchParams.toString();
  useEffect(() => {
    if (!paramKey) {
      if (handledParamKey) {
        Promise.resolve().then(() => {
          setSubView("shop");
          setHandledParamKey("");
        });
      }
      return;
    }
    if (paramKey === handledParamKey || products.length === 0) return;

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
    if (rawCommodity) {
      const qStockId = searchParams.get("stockId");
      const normSlug = normalizeSlug(rawCommodity);
      const found =
        (qStockId ? products.find((p) => p.stockId === qStockId) : undefined) ||
        products.find((p) => p.slug === normSlug);
      if (!found) return;

      const qKg = Number(searchParams.get("kg"));
      const qPrice = Number(searchParams.get("price"));
      const safeKg = Number.isFinite(qKg) && qKg >= found.minOrder ? qKg : 80;
      const safePrice = Number.isFinite(qPrice) && qPrice >= 1000 ? qPrice : found.price;

      Promise.resolve().then(() => {
        setSelectedSlug(found.slug);
        setSelectedStockId(found.stockId || null);
        setVolumeKg(safeKg);
        setBidPrice(safePrice);
        setSearchResult(null);
        setError(null);
        setSubView(qView === "checkout" || searchParams.get("kg") ? "checkout" : "detail");
        setHandledParamKey(paramKey);
      });
      return;
    }

    // Apply search / filter shortcut query params from Beranda or Search Box
    const qText = searchParams.get("q");
    const qCat = searchParams.get("cat");
    const qHarvest = searchParams.get("harvest");
    const qPriceRange = searchParams.get("price");
    const qDist = Number(searchParams.get("dist"));
    const qSort = searchParams.get("sort");
    const qGrade = searchParams.get("grade");

    if (
      qText !== null ||
      qCat !== null ||
      qHarvest !== null ||
      qPriceRange !== null ||
      searchParams.get("dist") !== null ||
      qSort !== null ||
      qGrade !== null
    ) {
      Promise.resolve().then(() => {
        if (qText !== null) {
          setSearchQuery(qText);
        } else if (qCat !== null) {
          setSearchQuery("");
        }
        setFilters({
          fCat: isValidCategory(qCat) ? qCat : "ALL",
          fGrade:
            qGrade === "GRADE_A" || qGrade === "GRADE_B" || qGrade === "GRADE_CURAH"
              ? qGrade
              : "ALL",
          fHarvest:
            qHarvest === "TODAY" || qHarvest === "TOMORROW" || qHarvest === "NEXT3"
              ? qHarvest
              : "ALL",
          fPrice:
            qPriceRange === "UNDER15" ||
            qPriceRange === "MID15_25" ||
            qPriceRange === "OVER25"
              ? qPriceRange
              : "ALL",
          fDist:
            Number.isFinite(qDist) && [15, 20, 25, 30].includes(qDist)
              ? qDist
              : 30,
          fSort:
            qSort === "CHEAPEST" || qSort === "NEAREST" ? qSort : "RELEVANCE",
        });
        setSubView("shop");
        setHandledParamKey(paramKey);
      });
    }
  }, [paramKey, handledParamKey, products, searchParams, setSearchQuery]);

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
  const { items: visibleProducts, suggestion: searchSuggestion } = useMemo(
    () => searchProducts(products, combinedFilters),
    [products, combinedFilters]
  );

  const applySuggestedQuery = (term: string) => {
    setSearchQuery(term);
    router.replace(`/buyer?q=${encodeURIComponent(term)}`, { scroll: false });
  };

  const handleFilterChange = (next: Partial<ProductFilterState>) => {
    if (next.query !== undefined) setSearchQuery(next.query);
    setFilters((prev) => ({
      fCat: next.fCat ?? prev.fCat,
      fGrade: next.fGrade ?? prev.fGrade,
      fHarvest: next.fHarvest ?? prev.fHarvest,
      fPrice: next.fPrice ?? prev.fPrice,
      fDist: next.fDist ?? prev.fDist,
      fSort: next.fSort ?? prev.fSort,
    }));
  };

  const handleResetFilters = () => {
    setFilters({
      fCat: "ALL",
      fGrade: "ALL",
      fHarvest: "ALL",
      fPrice: "ALL",
      fDist: 30,
      fSort: "RELEVANCE",
    });
    showSnack("Filter dikembalikan ke awal");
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

  const handleAddToCart = (e?: React.MouseEvent<HTMLButtonElement>) => {
    const sourceEl = e?.currentTarget ?? null;
    const addedKg = volumeKg;
    const addedShort = selectedProduct.short;
    const addedImg = selectedProduct.img;

    addToCart(selectedProduct.slug, addedKg, bidPrice, selectedProduct.stockId);

    setCartJustAdded(true);
    if (cartAddedTimerRef.current) {
      window.clearTimeout(cartAddedTimerRef.current);
    }
    cartAddedTimerRef.current = window.setTimeout(() => {
      setCartJustAdded(false);
    }, 1150);

    launchCartBallisticPill({
      sourceEl,
      imageSrc: addedImg,
      label: `+${addedKg} kg`,
      subLabel: addedShort,
      onLand: () => {
        showSnack(
          `${addedKg} kg ${addedShort} ditambahkan ke Keranjang`,
          "Lihat",
          () => router.push("/buyer/cart")
        );
      },
    });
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
        "Silakan masuk dengan akun Pembeli untuk menyelesaikan pesanan."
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
          className="m3-btn m3-btn-tonal flex-1"
        >
          {cartJustAdded ? (
            <Check className="w-4 h-4 al-icon-bloom" aria-hidden="true" />
          ) : (
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{cartJustAdded ? "Masuk!" : "Keranjang"}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSubView("checkout");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="m3-btn m3-btn-filled flex-[1.3]"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>Lanjut Pesan</span>
        </button>
      </div>
    );

    const specItems = [
      {
        Icon: MapPin,
        label: "Lokasi Kebun",
        value: `${selectedProduct.origin} (${selectedProduct.distKm} km)`,
      },
      {
        Icon: Calendar,
        label: "Jadwal Panen",
        value: `${selectedProduct.harvestLabel} (${selectedProduct.harvestDateText})`,
      },
      {
        Icon: Thermometer,
        label: "Penyimpanan",
        value: selectedProduct.storage,
      },
      {
        Icon: Award,
        label: "Standar Mutu",
        value: gradeLabel(selectedProduct.qualityGrade),
      },
      {
        Icon: Package,
        label: "Stok dan Minimal Order",
        value: `Stok ${selectedProduct.stockKg} kg (min. ${selectedProduct.minOrder} kg)`,
      },
    ];

    return (
      <AppShell
        requiredRole="BUYER_OR_PUBLIC"
        badgeCount={orderCount}
        showTopBar={true}
        mobileBottomBar={mobileBar}
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSubView("shop")}
            className="m3-btn m3-btn-tonal m3-btn-sm"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Katalog</span>
          </button>
          <span
            className="font-display text-xs font-bold"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Detail Produk
          </span>
        </div>

        <div className="m3-view-enter grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-3">
              <div
                className="relative aspect-[16/10] rounded-[28px] overflow-hidden w-full"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container-high)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- supports static and local compressed photo */}
                <img
                  src={selectedProduct.img}
                  alt={selectedProduct.name}
                  className="w-full h-full object-cover block"
                />
                {savePct > 0 ? (
                  <span className="pill-hemat absolute top-3.5 left-3.5 px-3.5 py-1.5 text-xs">
                    Hemat {savePct}% dari pasar konsumen
                  </span>
                ) : null}
              </div>

              <h1 className="text-2xl sm:text-[28px] font-extrabold m-0">
                {selectedProduct.name}
              </h1>
              <div className="flex flex-wrap items-baseline gap-2.5 num">
                <span
                  className="font-display text-[26px] font-extrabold"
                  style={{ color: "var(--md-sys-color-primary)" }}
                >
                  {formatRupiah(refPrice)}
                </span>
                <span
                  className="text-sm"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  per kg
                </span>
                {consumerRef > refPrice ? (
                  <span
                    className="text-sm line-through"
                    style={{ color: "var(--md-sys-color-outline)" }}
                  >
                    {formatRupiah(consumerRef)}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="m3-group">
              {specItems.map(({ Icon, label, value }) => (
                <div
                  key={label}
                  className="m3-group-item flex items-center justify-between gap-3 py-3.5 px-4"
                >
                  <div
                    className="flex items-center gap-3 text-sm min-w-0"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    <span
                      className="w-9 h-9 rounded-[12px] inline-flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor:
                          "var(--md-sys-color-surface-container-high)",
                        color: "var(--md-sys-color-primary)",
                      }}
                    >
                      <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                    </span>
                    <span className="truncate">{label}</span>
                  </div>
                  <span className="font-display text-sm font-bold text-right num">
                    {value}
                  </span>
                </div>
              ))}
            </div>

            <div className="tonal-card flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => openFarmerProfile(selectedProduct.farmerId, "detail")}
                className="flex items-center gap-3 bg-transparent border-none p-1 text-left cursor-pointer min-w-0 flex-1 rounded-2xl"
                style={{ color: "var(--md-sys-color-on-surface)" }}
              >
                <div
                  className="w-12 h-12 rounded-[16px] overflow-hidden flex items-center justify-center font-display text-[15px] font-extrabold shrink-0"
                  style={{
                    backgroundColor: "var(--md-sys-color-primary-container)",
                    color: "var(--md-sys-color-on-primary-container)",
                  }}
                >
                  {getUserAvatar(selectedProduct.farmerId) ? (
                    /* eslint-disable-next-line @next/next/no-img-element -- farmer avatar */
                    <img
                      src={getUserAvatar(selectedProduct.farmerId) || ""}
                      alt={selectedProduct.farmerName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    selectedProduct.farmerName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-[15.5px] font-extrabold truncate">
                    {selectedProduct.farmerName}
                  </div>
                  <div
                    className="flex items-center gap-1.5 text-xs font-bold mt-0.5"
                    style={{ color: "var(--md-sys-color-primary)" }}
                  >
                    <Star
                      className="w-3.5 h-3.5 fill-current shrink-0"
                      aria-hidden="true"
                    />
                    <span className="num">{selectedProduct.farmerRating}</span>
                    <span>({selectedProduct.farmerDeals} transaksi selesai)</span>
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleOpenChat(selectedProduct)}
                className="m3-btn m3-btn-tonal m3-btn-sm shrink-0"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Tanya Petani</span>
              </button>
            </div>

            <section className="space-y-2.5">
              <h2 className="text-[15px] font-extrabold m-0">
                Tren Harga Pasar 7 Hari (Bapanas / SILINDA)
              </h2>
              <PriceBarChart benchmark={benchmark} bidPrice={bidPrice} />
            </section>

            <section className="tonal-card space-y-2">
              <h2 className="text-[15px] font-extrabold m-0">Deskripsi Produk</h2>
              <p
                className="text-sm leading-relaxed m-0"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                {selectedProduct.description}
              </p>
            </section>

            <section className="tonal-card space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-extrabold m-0">
                  Ulasan Pembeli ({selectedProduct.reviews.length})
                </h2>
                <span
                  className="inline-flex items-center gap-1 text-sm font-bold num"
                  style={{ color: "var(--md-sys-color-primary)" }}
                >
                  <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                  {selectedProduct.farmerRating} / 5.0
                </span>
              </div>

              <div className="space-y-2">
                {selectedProduct.reviews.map((r, idx) => (
                  <div
                    key={idx}
                    className="rounded-[18px] p-3.5 space-y-1.5"
                    style={{
                      backgroundColor: "var(--md-sys-color-surface-container)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold">
                        {r.buyer}
                      </span>
                      <span
                        className="text-xs"
                        style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                      >
                        {r.date}
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-0.5"
                      style={{ color: "var(--md-sys-color-tertiary)" }}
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
                      className="text-sm m-0"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      {r.text}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="hidden lg:flex lg:col-span-5 sticky top-4 tonal-card flex-col gap-3">
            <div
              className="text-xs font-semibold"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Harga Petani
            </div>
            <div className="flex items-baseline gap-2 num">
              <span
                className="font-display text-[26px] font-extrabold"
                style={{ color: "var(--md-sys-color-primary)" }}
              >
                {formatRupiah(refPrice)}
              </span>
              <span
                className="text-sm"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                /kg
              </span>
            </div>
            <div
              className="text-sm num"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Stok tersedia {selectedProduct.stockKg} kg (minimal{" "}
              {selectedProduct.minOrder} kg)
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
                <span>Lanjut Pesan</span>
              </button>
              <button
                type="button"
                onClick={handleAddToCart}
                className="m3-btn m3-btn-tonal w-full"
              >
                {cartJustAdded ? (
                  <Check className="w-4 h-4 al-icon-bloom" aria-hidden="true" />
                ) : (
                  <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {cartJustAdded ? "Masuk Keranjang!" : "Tambah ke Keranjang"}
                </span>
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
              } else if (profileFrom === "home") {
                router.push("/");
              } else {
                setSubView(profileFrom === "detail" ? "detail" : "shop");
              }
            }}
            className="m3-btn m3-btn-tonal m3-btn-sm"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenChat(firstProd)}
            className="m3-btn m3-btn-filled m3-btn-sm"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Chat Petani</span>
          </button>
        </div>

        <section className="tonal-card p-0 overflow-hidden">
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
                  className="w-14 h-14 rounded-full overflow-hidden flex items-center justify-center text-lg font-semibold shrink-0"
                  style={{ backgroundColor: "#C4EED0", color: "#04210D" }}
                >
                  {getUserAvatar(farmer.id) ? (
                    /* eslint-disable-next-line @next/next/no-img-element -- farmer avatar */
                    <img
                      src={getUserAvatar(farmer.id) || ""}
                      alt={farmer.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    farmer.name.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold m-0 leading-tight">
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
              className="text-sm leading-relaxed m-0"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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
                  style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
                >
                  <span
                    className="text-xs font-medium"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    {label}
                  </span>
                  <span className="font-display text-sm font-bold text-right">{val}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="m3-section-rule space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="m3-section-title">
              Produk yang Dijual {farmer.name}
            </h2>
            <span
              className="text-sm"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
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

  // VIEW: CHECKOUT PESANAN (Balanced 2-Column Android 16 Expressive Layout)
  if (subView === "checkout") {
    const sliderPct =
      sliderMax > sliderMin
        ? Math.min(100, Math.max(0, ((sliderVal - sliderMin) / (sliderMax - sliderMin)) * 100))
        : 100;
    const unitBidPrice = pkg
      ? Math.round(totalAmount / Math.max(1, estWeightKg))
      : bidPrice;
    const estRemaining = Math.max(0, estGrandTotal - estDpAmount);
    const payLabel = paymentMethod.replace("_", " ");

    const checkoutMobileDock = (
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
          disabled={liveGuardrail === "RED" || searching || checkingOut}
          onClick={handleClickPay}
          className="m3-btn m3-btn-filled flex-[1.2]"
        >
          {searching ? "Menyiapkan..." : checkingOut ? "Memproses..." : "Bayar Sekarang"}
        </button>
      </div>
    );

    return (
      <AppShell
        requiredRole="BUYER_OR_PUBLIC"
        badgeCount={orderCount}
        showTopBar={true}
        mobileBottomBar={checkoutMobileDock}
      >
        <div className="space-y-2.5">
          <div>
            <button
              type="button"
              onClick={() => setSubView("detail")}
              className="m3-btn m3-btn-tonal m3-btn-sm"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke Produk</span>
            </button>
          </div>
          <div>
            <h1 className="m3-page-title">Konfirmasi Pesanan</h1>
            <p className="m3-page-subtitle">
              Cek dulu ya jumlah, jadwal kirim, alamat, dan bayarnya!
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
                ? `Anda masuk sebagai Petani (${user.name}). Masuk dengan akun Pembeli untuk membuat pesanan.`
                : "Masuk dengan akun Pembeli untuk memesan stok petani dan menerbitkan nota."}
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

        <div className="m3-view-enter grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (7 cols): 3 Calm Progressive Step Cards */}
          <div className="lg:col-span-7 space-y-5">
            {/* Step 1: Barang, Jumlah, Harga Tawar & Jadwal */}
            <section className="tonal-card space-y-5">
              <div
                className="rounded-[20px] p-3.5 flex items-center gap-3.5"
                style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- product thumbnail */}
                <img
                  src={selectedProduct.img}
                  alt={selectedProduct.name}
                  className="w-14 h-14 rounded-[16px] object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-base font-extrabold truncate">
                    {selectedProduct.name}
                  </div>
                  <div
                    className="text-xs mt-0.5 truncate"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    {pkg
                      ? `${pkg.farmer_count} petani di ${pkg.origin_area}`
                      : `${selectedProduct.farmerName} — ${selectedProduct.origin} (${selectedProduct.distKm} km)`}
                  </div>
                </div>
                <span
                  className="inline-flex items-center gap-1.5 font-display num text-xs font-bold px-3 py-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: "var(--md-sys-color-surface-container-high)",
                    color: "var(--md-sys-color-on-surface)",
                  }}
                  title="Batas waktu kunci stok"
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{formatCountdown(remainingSec)}</span>
                </span>
              </div>

              {/* Jumlah Pesanan */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-sm font-bold">
                    Jumlah Pesanan
                  </span>
                  <span
                    className="text-xs num"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Minimal {selectedProduct.minOrder} kg
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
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
                      {volumeKg === kg ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : null}
                      <span>{kg} kg</span>
                    </button>
                  ))}
                  <div className="inline-flex items-center gap-1.5 ml-auto sm:ml-0">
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
                      style={{ minHeight: 40, padding: "6px 12px" }}
                    />
                    <span
                      className="text-sm font-medium"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      kg
                    </span>
                  </div>
                </div>
              </div>

              {/* Penawaran Harga (Android 16 Expressive Slider) */}
              <div
                className="rounded-[20px] p-4 space-y-3"
                style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div
                      className="text-xs font-medium"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      Harga Penawaran
                    </div>
                    <strong className="font-display text-[17px] font-extrabold num">
                      {formatRupiah(bidPrice)}/kg
                    </strong>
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

                <div className="relative h-[34px] flex items-center">
                  <div
                    className="relative w-full h-4 rounded-full pointer-events-none"
                    style={{
                      backgroundColor:
                        "var(--md-sys-color-surface-container-highest)",
                    }}
                  >
                    <div
                      className="absolute left-0 top-0 bottom-0 rounded-l-full rounded-r-[4px]"
                      style={{
                        width: `${sliderPct}%`,
                        backgroundColor: "var(--md-sys-color-primary)",
                      }}
                    />
                    <div
                      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-8 rounded-full"
                      style={{
                        left: `${sliderPct}%`,
                        backgroundColor: "var(--md-sys-color-primary)",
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
                    onChange={(e) => {
                      setBidPrice(Number(e.target.value));
                      setSearchResult(null);
                    }}
                    aria-label="Harga tawar per kilogram"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-[2]"
                  />
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 text-xs num"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  <span>Acuan petani {formatRupiah(refPrice)}/kg</span>
                  <span>Pasar konsumen {formatRupiah(consumerRef)}/kg</span>
                </div>

                {liveGuardrail === "RED" ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span
                      className="text-xs font-bold"
                      style={{ color: "var(--md-sys-color-error)" }}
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
                      className="m3-btn m3-btn-sm"
                      style={{
                        backgroundColor: "var(--md-sys-color-error)",
                        color: "var(--md-sys-color-on-error)",
                      }}
                    >
                      Sesuaikan {formatRupiah(fix95)}
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Jadwal Pengiriman — Cleanly Split Into Day & Arrival Slot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div
                    className="font-display text-xs font-bold"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Hari Pengiriman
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
                        {datePreset === key ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : null}
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div
                    className="font-display text-xs font-bold"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Jam Tiba Armada
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {DELIVERY_SLOTS.slice(0, 2).map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setDeliverySlot(slot)}
                        className={`m3-chip ${deliverySlot === slot ? "active" : ""}`}
                      >
                        {deliverySlot === slot ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : null}
                        <span>{slot}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Ketersediaan Stok */}
              <div
                className="pt-4 space-y-3"
                style={{
                  borderTop:
                    "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs" style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                    {pkg
                      ? "Stok terkunci dan siap diteruskan ke petani"
                      : "Opsional: cek gabungan stok petani terdekat sebelum bayar"}
                  </div>
                  <button
                    type="button"
                    disabled={searching || liveGuardrail === "RED"}
                    onClick={() => runSearch(selectedProduct, volumeKg, bidPrice)}
                    className="m3-btn m3-btn-tonal m3-btn-sm shrink-0"
                  >
                    <Search className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {searching
                        ? "Mencari Stok..."
                        : pkg
                        ? "Perbarui Stok"
                        : "Cek Ketersediaan Stok"}
                    </span>
                  </button>
                </div>

                {error ? (
                  <div role="alert" className="p-3.5 rounded-2xl m3-guard-red text-sm font-medium">
                    {error}
                  </div>
                ) : null}

                {expiredError && pkg ? (
                  <div
                    role="alert"
                    className="p-3.5 rounded-2xl m3-guard-red flex flex-wrap items-center justify-between gap-2 text-sm font-medium"
                  >
                    <span>Waktu kunci stok habis (15 menit).</span>
                    <button
                      type="button"
                      onClick={() => runSearch(selectedProduct, volumeKg, bidPrice)}
                      className="m3-btn m3-btn-sm"
                      style={{
                        backgroundColor: "var(--md-sys-color-error)",
                        color: "var(--md-sys-color-on-error)",
                      }}
                    >
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      <span>Kunci Ulang</span>
                    </button>
                  </div>
                ) : null}

                {pkg ? (
                  <div
                    className="p-3.5 rounded-2xl space-y-1"
                    style={{
                      backgroundColor: "var(--md-sys-color-primary-container)",
                      color: "var(--md-sys-color-on-primary-container)",
                    }}
                  >
                    <div className="text-sm font-bold">
                      Stok Tersedia: {pkg.total_volume_kg} kg dari{" "}
                      {pkg.farmer_count} petani ({pkg.origin_area})
                    </div>
                    <div className="text-xs opacity-90">
                      Cadangan stok +{pkg.buffer_stock_kg} kg, daya segar saat tiba{" "}
                      {pkg.arrival_freshness_days} hari
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            {/* Step 2: Alamat & Catatan Pengantaran */}
            <section className="tonal-card space-y-4">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: "var(--md-sys-color-primary-container)",
                    color: "var(--md-sys-color-on-primary-container)",
                  }}
                >
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold m-0">
                    Alamat &amp; Catatan Pengantaran
                  </h2>
                  <div
                    className="text-xs"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Alamat pengiriman buat {user?.name || "dapur kamu"}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="chkAddr"
                  className="font-display text-xs font-bold block"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Alamat Dapur Tujuan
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

              <div className="space-y-2.5">
                <label
                  htmlFor="chkNote"
                  className="font-display text-xs font-bold block"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Catatan untuk Armada atau Petani
                </label>
                <div className="flex flex-wrap gap-2">
                  {DELIVERY_NOTE_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setDeliveryNote(n)}
                      className={`m3-chip m3-chip-wrap ${deliveryNote === n ? "active" : ""}`}
                    >
                      {deliveryNote === n ? (
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : null}
                      <span>{n}</span>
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
                  style={{ minHeight: 72 }}
                />
              </div>
            </section>

            {/* Step 3: Skema Uang Muka & Metode Pembayaran */}
            <section className="tonal-card space-y-4">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: "var(--md-sys-color-primary-container)",
                    color: "var(--md-sys-color-on-primary-container)",
                  }}
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold m-0">
                    Uang Muka &amp; Metode Pembayaran
                  </h2>
                  <div
                    className="text-xs"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Uangmu aman di Rekber sampai barang kita timbang bareng
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div
                    className="font-display text-xs font-bold"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Skema Uang Muka
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {([30, 50, 100] as const).map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        aria-pressed={dpPercent === pct}
                        onClick={() => setDpPercent(pct)}
                        className={`m3-chip ${dpPercent === pct ? "active" : ""}`}
                      >
                        {dpPercent === pct ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : null}
                        <span>{pct === 100 ? "Lunas 100%" : `DP ${pct}%`}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div
                    className="font-display text-xs font-bold"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Metode Pembayaran
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["QRIS", "VA_BRI", "VA_BCA"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={paymentMethod === m}
                        onClick={() => setPaymentMethod(m)}
                        className={`m3-chip ${paymentMethod === m ? "active" : ""}`}
                      >
                        {paymentMethod === m ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : null}
                        <span>{m.replace("_", " ")}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN (5 cols): Sticky Calm Payment Summary */}
          <aside className="lg:col-span-5 lg:sticky lg:top-4 tonal-card space-y-5">
            <div>
              <h2 className="text-[17px] font-extrabold m-0">
                Ringkasan Pembayaran
              </h2>
              <div
                className="text-xs mt-0.5 truncate"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                {selectedProduct.name} ({estWeightKg} kg)
              </div>
            </div>

            <div className="space-y-3 text-sm num">
              <div className="flex justify-between gap-3">
                <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                  Subtotal ({estWeightKg} kg × {formatRupiah(unitBidPrice)})
                </span>
                <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
                  {formatRupiah(totalAmount)}
                </strong>
              </div>

              <div className="space-y-0.5">
                <div className="flex justify-between gap-3">
                  <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                    Ongkir ({fleetLabel(estFleet)})
                  </span>
                  <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
                    {formatRupiah(estShipping)}
                  </strong>
                </div>
                <div
                  className="text-xs"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Titik Kumpul Poktan {estDistrict}
                </div>
              </div>

              <div className="flex justify-between gap-3">
                <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                  Biaya Layanan
                </span>
                <strong style={{ color: "var(--md-sys-color-primary)" }}>
                  Rp0
                </strong>
              </div>
            </div>

            <div
              className="pt-4 flex justify-between items-baseline gap-2 num"
              style={{
                borderTop:
                  "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 50%, transparent)",
              }}
            >
              <span
                className="font-display text-sm font-bold"
                style={{ color: "var(--md-sys-color-on-surface)" }}
              >
                Total + Ongkir
              </span>
              <strong
                className="font-display text-[22px] font-extrabold"
                style={{ color: "var(--md-sys-color-on-surface)" }}
              >
                {formatRupiah(estGrandTotal)}
              </strong>
            </div>

            {/* Single Visual Focal Point: Tagihan Sekarang */}
            <div
              className="rounded-[20px] p-4 space-y-1.5"
              style={{
                backgroundColor: "var(--md-sys-color-primary-container)",
                color: "var(--md-sys-color-on-primary-container)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-xs font-bold opacity-90">
                  Tagihan Sekarang
                </span>
                <span
                  className="font-display text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor:
                      "color-mix(in srgb, var(--md-sys-color-on-primary-container) 14%, transparent)",
                  }}
                >
                  {dpPercent === 100 ? "Lunas 100%" : `DP ${dpPercent}%`} via {payLabel}
                </span>
              </div>
              <div className="font-display text-[26px] font-extrabold num leading-tight">
                {formatRupiah(estDpAmount)}
              </div>
              <div className="text-xs opacity-90">
                {dpPercent < 100
                  ? `Sisa pelunasan ${formatRupiah(estRemaining)} sebelum atau saat serah terima`
                  : "Pembayaran penuh diamankan di Rekening Bersama"}
              </div>
            </div>

            {totalSaving > 0 ? (
              <div
                className="rounded-[14px] px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold num"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container)",
                  color: "var(--md-sys-color-primary)",
                }}
              >
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Hemat {formatRupiah(totalSaving)} dibanding pasar konsumen
                </span>
              </div>
            ) : null}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={liveGuardrail === "RED" || searching || checkingOut}
                onClick={handleClickPay}
                className="m3-btn m3-btn-filled m3-btn-lg w-full"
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
                className="m3-btn m3-btn-outlined w-full"
              >
                {cartJustAdded ? (
                  <Check className="w-4 h-4 al-icon-bloom" aria-hidden="true" />
                ) : (
                  <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {cartJustAdded ? "Tersimpan di Keranjang!" : "Simpan ke Keranjang"}
                </span>
              </button>
            </div>
          </aside>
        </div>

        <ConfirmDialog
          open={confirmOpen}
          title="Konfirmasi Bayar Sekarang"
          description="Kami meneruskan pesanan ke petani terdekat dan langsung menerbitkan nota."
          items={[
            { label: "Komoditas", value: selectedProduct.name },
            { label: "Jumlah", value: `${estWeightKg} kg` },
            {
              label: "Jadwal Kirim",
              value: `${formatDateIndo(deliveryDate)} (${deliverySlot})`,
            },
            { label: "Total + Ongkir", value: formatRupiah(estGrandTotal) },
            {
              label: `Tagihan Sekarang (${dpPercent === 100 ? "Lunas 100%" : `DP ${dpPercent}%`} via ${payLabel})`,
              value: formatRupiah(estDpAmount),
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

  // VIEW: KATALOG BELANJA & HASIL PENCARIAN
  const activeQuery = searchQuery.trim();
  const handleResetAllShopFilters = () => {
    handleResetFilters();
    if (searchParams.toString()) {
      router.replace(activeQuery ? `/buyer?q=${encodeURIComponent(activeQuery)}` : "/buyer", {
        scroll: false,
      });
    }
  };
  const handleResetEverything = () => {
    setSearchQuery("");
    handleResetFilters();
    if (searchParams.toString()) {
      router.replace("/buyer", { scroll: false });
    }
  };

  const shopHeading = activeQuery
    ? `Hasil untuk "${activeQuery}"`
    : filters.fCat !== "ALL"
    ? CATEGORY_MAP[filters.fCat]?.label || "Katalog Bahan Baku"
    : filters.fHarvest === "TODAY"
    ? "Panen Segar Hari Ini"
    : filters.fGrade === "GRADE_A"
    ? "Bahan Baku Mutu A"
    : "Katalog Bahan Baku";

  return (
    <AppShell requiredRole="BUYER_OR_PUBLIC" badgeCount={orderCount} showTopBar={true}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="m3-btn m3-btn-tonal m3-btn-sm">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleFilterChange({ fSort: "NEAREST" })}
            aria-pressed={filters.fSort === "NEAREST"}
            className={`m3-chip ${filters.fSort === "NEAREST" ? "active" : ""}`}
          >
            {filters.fSort === "NEAREST" ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : null}
            <span>Terdekat</span>
          </button>
          <button
            type="button"
            onClick={() => handleFilterChange({ fSort: "CHEAPEST" })}
            aria-pressed={filters.fSort === "CHEAPEST"}
            className={`m3-chip ${filters.fSort === "CHEAPEST" ? "active" : ""}`}
          >
            {filters.fSort === "CHEAPEST" ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : null}
            <span>Termurah</span>
          </button>
        </div>
      </div>

      <div>
        <h1 className="m3-page-title">{shopHeading}</h1>
        <p className="m3-page-subtitle">
          Ada {visibleProducts.length} dari {products.length} hasil panen petani Jabar buat kamu
        </p>
        {activeQuery && searchSuggestion ? (
          <div className="mt-2 inline-flex flex-wrap items-center gap-1.5 text-sm">
            <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
              Mungkin maksud Anda:
            </span>
            <button
              type="button"
              onClick={() => applySuggestedQuery(searchSuggestion)}
              className="m3-chip active cursor-pointer font-display font-bold"
            >
              {searchSuggestion}
            </button>
          </div>
        ) : null}
      </div>

      <div
        className="rounded-[24px] p-3.5"
        style={{ backgroundColor: "var(--md-sys-color-surface-container-low)" }}
      >
        <FilterSheet
          filters={combinedFilters}
          totalCount={products.length}
          filteredCount={visibleProducts.length}
          onChange={handleFilterChange}
          onReset={handleResetAllShopFilters}
        />
      </div>

      {visibleProducts.length === 0 ? (
        <div className="tonal-card py-12 text-center space-y-3">
          <div className="font-display text-lg font-extrabold">
            {activeQuery
              ? `Tidak ada hasil untuk "${activeQuery}"`
              : "Komoditas tidak ditemukan"}
          </div>
          <p
            className="text-sm m-0"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            {activeQuery && searchSuggestion ? (
              <>
                Mungkin maksud Anda:{" "}
                <button
                  type="button"
                  onClick={() => applySuggestedQuery(searchSuggestion)}
                  className="bg-transparent border-none p-0 font-display font-extrabold underline underline-offset-2 cursor-pointer"
                  style={{ color: "var(--md-sys-color-primary)" }}
                >
                  {searchSuggestion}
                </button>
                ?
              </>
            ) : (
              "Coba ubah filter kategori, standar mutu, atau kata pencarian Anda."
            )}
          </p>
          <button
            type="button"
            onClick={handleResetEverything}
            className="m3-btn m3-btn-filled"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="m3-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleProducts.map((p) => (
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
