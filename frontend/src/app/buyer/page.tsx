"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { BuyerCheckoutView } from "@/components/buyer/BuyerCheckoutView";
import { BuyerFarmerProfileView } from "@/components/buyer/BuyerFarmerProfileView";
import { BuyerProductDetailView } from "@/components/buyer/BuyerProductDetailView";
import { BuyerShopView } from "@/components/buyer/BuyerShopView";
import { addDaysISO } from "@/components/StatusBadges";
import { useAIAssistant } from "@/context/AIAssistantContext";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { buyerApi } from "@/lib/api";
import { getDemoAccount } from "@/lib/demoAuth";
import { getProfileOverride } from "@/lib/activity";
import { launchCartBallisticPill } from "@/lib/cartFlyAnimation";
import {
  BUYER_DELIVERY_SLOTS,
  calcBuyerCheckoutMetrics,
  useBuyerUrlAndTimers,
  type BuyerSubView,
} from "@/hooks/useBuyerMarketplace";
import {
  CATEGORY_MAP,
  DEFAULT_FILTERS,
  calcSavePct,
  searchProducts,
  type MarketplaceProduct,
  type ProductFilterState,
} from "@/lib/marketplace";
import type { MarketBenchmark, SmartPoolSearchResult } from "@/types/api";

const DELIVERY_SLOTS = BUYER_DELIVERY_SLOTS;

function BuyerMarketplaceContent() {
  const { user, login } = useAuth();
  const { clearAIShowcase } = useAIAssistant();
  const { showSnack } = useTheme();
  const {
    products,
    loadingCatalog,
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
  const [dpPercent, setDpPercent] = useState<30 | 50 | 100>(30);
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
  const [switchingBuyer, setSwitchingBuyer] = useState(false);

  const handleQuickBuyerLogin = async () => {
    const demo = getDemoAccount("BUYER");
    if (!demo) return;
    setSwitchingBuyer(true);
    setError(null);
    try {
      await login(demo.email, demo.password, null);
      showSnack(`Berhasil masuk sebagai ${demo.label}`);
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

  const selectedProduct: MarketplaceProduct | undefined = useMemo(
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

  useBuyerUrlAndTimers({
    searchParams,
    products,
    subView,
    selectedSlug: selectedProduct?.slug,
    searchResult,
    setSearchQuery,
    setFilters,
    setSubView,
    setProfileFarmerId,
    setProfileFrom,
    setSelectedSlug,
    setSelectedStockId,
    setVolumeKg,
    setBidPrice,
    setSearchResult,
    setError,
    setBenchmark,
    setRemainingSec,
    setExpiredError,
    lockNonce,
  });

  const combinedFilters: ProductFilterState = useMemo(
    () => ({ ...filters, query: searchQuery }),
    [filters, searchQuery]
  );
  const { items: visibleProducts, suggestion: searchSuggestion } = useMemo(
    () => searchProducts(products, combinedFilters),
    [products, combinedFilters]
  );

  const applySuggestedQuery = (term: string) => {
    clearAIShowcase();
    setSearchQuery(term);
    router.replace(`/buyer?q=${encodeURIComponent(term)}`, { scroll: false });
  };

  const handleFilterChange = (next: Partial<ProductFilterState>) => {
    clearAIShowcase();
    if (next.query !== undefined) setSearchQuery(next.query);
    setFilters((prev) => ({
      fCat: next.fCat ?? prev.fCat, fGrade: next.fGrade ?? prev.fGrade,
      fHarvest: next.fHarvest ?? prev.fHarvest, fPrice: next.fPrice ?? prev.fPrice,
      fDist: next.fDist ?? prev.fDist, fSort: next.fSort ?? prev.fSort,
    }));
  };

  const handleResetFilters = () => {
    setFilters({ fCat: "ALL", fGrade: "ALL", fHarvest: "ALL", fPrice: "ALL", fDist: 500, fSort: "RELEVANCE" });
    showSnack("Filter dikembalikan ke awal");
  };

  const scrollToTopInstant = useCallback(() => {
    if (typeof document !== "undefined") {
      document
        .getElementById("main-content")
        ?.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, []);

  const urlView = searchParams.get("view");
  const urlStockId = searchParams.get("stockId");
  const urlCommodity = searchParams.get("commodity");

  useEffect(() => {
    if (subView === "detail" || urlView === "detail") {
      scrollToTopInstant();
    }
  }, [subView, urlView, urlStockId, urlCommodity, selectedStockId, selectedSlug, scrollToTopInstant]);

  const openDetail = (product: MarketplaceProduct) => {
    if (!user) {
      showSnack("Silakan masuk atau daftar akun untuk melanjutkan");
      router.push("/login");
      return;
    }
    if (product.slug !== selectedSlug) {
      setBenchmark(null);
    }
    setSelectedSlug(product.slug);
    setSelectedStockId(product.stockId || null);
    setBidPrice(product.price);
    const minOrd = Math.max(1, product.minOrder || 10);
    setVolumeKg(product.stockKg > 0 ? Math.min(Math.floor(product.stockKg), minOrd) : minOrd);
    setSearchResult(null);
    setError(null);
    setExpiredError(false);
    setSubView("detail");

    const qs = new URLSearchParams({ commodity: product.slug, view: "detail" });
    if (product.stockId) qs.set("stockId", product.stockId);
    router.replace(`/buyer?${qs.toString()}`, { scroll: false });
    scrollToTopInstant();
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
        slug: product.slug, stockId: product.stockId, farmerId: product.farmerId, qtyKg: volumeKg,
        buyerName: user?.name || "Buyer AgriLink", buyerId: user?.user_id?.slice(0, 12) || "byr_jabar",
        buyerArea: user?.regency || "Kota Bandung", farmerName: product.farmerName, farmerArea: product.origin,
      });
      router.push("/chat");
    } catch (err) {
      showSnack(err instanceof Error ? err.message : "Gagal membuka percakapan.");
    }
  };

  const handleAddToCart = (
    e?: React.MouseEvent<HTMLButtonElement>,
    qtyOverride?: number
  ) => {
    const addedKg = qtyOverride ?? volumeKg;
    const addedShort = selectedProduct.short;
    addToCart(selectedProduct.slug, addedKg, bidPrice, selectedProduct.stockId);
    setCartJustAdded(true);
    if (cartAddedTimerRef.current) window.clearTimeout(cartAddedTimerRef.current);
    cartAddedTimerRef.current = window.setTimeout(() => setCartJustAdded(false), 1150);
    launchCartBallisticPill({
      sourceEl: e?.currentTarget ?? null, imageSrc: selectedProduct.img,
      label: `+${addedKg} kg`, subLabel: addedShort,
      onLand: () => showSnack(`${addedKg} kg ${addedShort} ditambahkan ke Keranjang`, "Lihat", () => router.push("/buyer/cart")),
    });
  };

  const handleSelectDatePreset = (preset: "TOMORROW" | "2DAYS" | "3DAYS") => {
    setDatePreset(preset);
    setDeliveryDate(addDaysISO(preset === "TOMORROW" ? 1 : preset === "2DAYS" ? 2 : 3));
    setSearchResult(null);
  };

  const handleClickPay = async () => {
    if (!user || user.role !== "BUYER") {
      setError("Silakan masuk dengan akun Pembeli untuk menyelesaikan pesanan.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (selectedProduct.stockId) {
      setConfirmOpen(true);
      return;
    }
    if (liveGuardrail === "RED") return;
    if (searchResult?.pooling_package && !expiredError && remainingSec > 0) {
      setConfirmOpen(true);
      return;
    }
    const found = await runSearch(selectedProduct, volumeKg, bidPrice);
    if (found?.pooling_package) setConfirmOpen(true);
    else if (found) setError(found.price_benchmark?.warning_message || "Harga penawaran belum memenuhi acuan wajar petani.");
  };

  const executeCheckout = async (): Promise<{ refCode: string; orderId?: string }> => {
    // Direct single-product checkout (never requires cart or smart-pool-search when stockId exists).
    if (selectedProduct.stockId) {
      setCheckingOut(true);
      setError(null);
      setExpiredError(false);
      try {
        const res = await buyerApi.directCheckout({
          stock_id: selectedProduct.stockId,
          quantity_kg: volumeKg,
          bid_price_per_kg: selectedProduct.price > 0 ? selectedProduct.price : bidPrice,
          delivery_date: deliveryDate || addDaysISO(1),
          delivery_slot: deliverySlot,
          delivery_address: deliveryAddress,
          delivery_note: deliveryNote,
          buyer_area: user?.regency || "Kota Bandung",
          buyer_lat: user?.lat || -6.8915,
          buyer_lng: user?.lng || 107.6107,
          payment_method: paymentMethod,
          dp_percent: dpPercent,
        });
        saveOrderMeta(res.data.order_id, { deliveryAddress, deliveryNote });
        showSnack(`Pesanan ${volumeKg} kg ${selectedProduct.short} berhasil dibuat`);
        const suffix = res.data.order_id.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase();
        return {
          refCode: `TRX-ESC-${suffix || Date.now().toString().slice(-6)}`,
          orderId: res.data.order_id,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Pesanan gagal diproses. Cek ulang stok lalu coba lagi.";
        const clean = msg.replace(/^\[[A-Z0-9_]+\]\s*/, "");
        setError(clean);
        throw new Error(clean);
      } finally {
        setCheckingOut(false);
      }
    }

    if (!searchResult?.pooling_package) {
      const found = await runSearch(selectedProduct, volumeKg, bidPrice);
      if (!found?.pooling_package) {
        throw new Error(
          found?.price_benchmark?.warning_message ||
            "Stok atau harga penawaran belum mencukupi."
        );
      }
      setCheckingOut(true);
      setError(null);
      setExpiredError(false);
      try {
        const res = await buyerApi.checkoutOrder({
          package_id: found.pooling_package.package_id,
          delivery_date: deliveryDate || addDaysISO(1),
          delivery_slot: deliverySlot,
          delivery_address: deliveryAddress,
          delivery_note: deliveryNote,
          payment_method: paymentMethod,
          dp_percent: dpPercent,
        });
        saveOrderMeta(res.data.order_id, { deliveryAddress, deliveryNote });
        showSnack(`Pesanan ${volumeKg} kg ${selectedProduct.short} berhasil dibuat`);
        const suffix = res.data.order_id.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase();
        return {
          refCode: `TRX-ESC-${suffix || Date.now().toString().slice(-6)}`,
          orderId: res.data.order_id,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Pesanan gagal diproses. Cek ulang stok lalu coba lagi.";
        if (msg.includes("PACKAGE_EXPIRED") || /kedaluwarsa|expired/i.test(msg)) setExpiredError(true);
        const clean = msg.replace(/^\[[A-Z0-9_]+\]\s*/, "");
        setError(clean);
        throw new Error(clean);
      } finally {
        setCheckingOut(false);
      }
    }

    setCheckingOut(true);
    setError(null);
    setExpiredError(false);
    try {
      const res = await buyerApi.checkoutOrder({
        package_id: searchResult.pooling_package.package_id, delivery_date: deliveryDate || addDaysISO(1),
        delivery_slot: deliverySlot, delivery_address: deliveryAddress, delivery_note: deliveryNote,
        payment_method: paymentMethod, dp_percent: dpPercent,
      });
      saveOrderMeta(res.data.order_id, { deliveryAddress, deliveryNote });
      showSnack(`Pesanan ${volumeKg} kg ${selectedProduct.short} berhasil dibuat`);
      const suffix = res.data.order_id.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase();
      return {
        refCode: `TRX-ESC-${suffix || Date.now().toString().slice(-6)}`,
        orderId: res.data.order_id,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Pesanan gagal diproses. Cek ulang stok lalu coba lagi.";
      if (msg.includes("PACKAGE_EXPIRED") || /kedaluwarsa|expired/i.test(msg)) setExpiredError(true);
      const clean = msg.replace(/^\[[A-Z0-9_]+\]\s*/, "");
      setError(clean);
      throw new Error(clean);
    } finally {
      setCheckingOut(false);
    }
  };

  // Automatically validate stock/smart pooling in background only for non-direct checkout.
  useEffect(() => {
    if (subView !== "checkout" || !selectedProduct || selectedProduct.stockId) return;
    if (searchResult?.pooling_package || confirmOpen) return;
    const t = window.setTimeout(() => {
      void runSearch(selectedProduct, volumeKg, bidPrice);
    }, 450);
    return () => window.clearTimeout(t);
  }, [subView, selectedProduct, volumeKg, bidPrice, deliveryDate, searchResult, confirmOpen, runSearch]);

  const livePrice =
    selectedProduct && selectedProduct.price > 0 ? selectedProduct.price : bidPrice;
  const {
    refPrice, consumerRef,
    liveGuardrail, totalAmount, estWeightKg, estFleet,
    estShipping, estGrandTotal, estDpAmount, estDistrict, totalSaving,
  } = calcBuyerCheckoutMetrics(selectedProduct, benchmark, searchResult, volumeKg, livePrice, dpPercent);
  const savePct = selectedProduct ? calcSavePct(selectedProduct) : 0;

  if (subView !== "shop" && !selectedProduct) {
    return (
      <AppShell requiredRole="BUYER_OR_PUBLIC" badgeCount={orderCount} showTopBar={true}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" aria-busy="true" aria-label="Memuat detail produk">
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-[16/10] max-h-[380px] rounded-2xl animate-pulse bg-[var(--md-sys-color-surface-container-high)]" />
            <div className="h-8 w-64 rounded-xl animate-pulse bg-[var(--md-sys-color-surface-container-high)]" />
            <div className="tonal-card h-44 animate-pulse" />
          </div>
          <div className="hidden lg:block lg:col-span-5 tonal-card h-80 animate-pulse" />
        </div>
      </AppShell>
    );
  }

  if (subView === "detail" && selectedProduct) {
    return (
      <BuyerProductDetailView
        key={selectedProduct.stockId || selectedProduct.slug}
        product={selectedProduct}
        allProducts={products}
        loadingCatalog={loadingCatalog}
        orderCount={orderCount}
        volumeKg={volumeKg}
        refPrice={refPrice}
        consumerRef={consumerRef}
        savePct={savePct}
        bidPrice={bidPrice}
        benchmark={benchmark}
        cartJustAdded={cartJustAdded}
        onBack={() => setSubView("shop")}
        onVolumeChange={(kg) => {
          setVolumeKg(kg);
          setSearchResult(null);
        }}
        onAddToCart={handleAddToCart}
        onProceedCheckout={() => {
          setSubView("checkout");
          scrollToTopInstant();
        }}
        onOpenFarmerProfile={openFarmerProfile}
        onOpenChat={handleOpenChat}
        onSelectProduct={openDetail}
      />
    );
  }

  if (subView === "farmerProfile" && selectedProduct) {
    const farmer = farmers[profileFarmerId] || Object.values(farmers)[0];
    if (!farmer) {
      return (
        <AppShell requiredRole="BUYER_OR_PUBLIC" badgeCount={orderCount} showTopBar={false}>
          <div className="tonal-card py-12 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Profil petani belum tersedia.
          </div>
        </AppShell>
      );
    }
    const farmerProducts = products.filter((p) => p.farmerId === farmer.id);
    return (
      <BuyerFarmerProfileView
        farmer={farmer}
        farmerProducts={farmerProducts}
        fallbackProduct={selectedProduct}
        orderCount={orderCount}
        onBack={() => {
          if (profileFrom === "cart") router.push("/buyer/cart");
          else if (profileFrom === "home") router.push("/");
          else setSubView(profileFrom === "detail" ? "detail" : "shop");
        }}
        onOpenChat={handleOpenChat}
        onSelectProduct={openDetail}
      />
    );
  }

  if (subView === "checkout" && selectedProduct) {
    return (
      <BuyerCheckoutView
        user={user} product={selectedProduct} orderCount={orderCount} slots={DELIVERY_SLOTS}
        volumeKg={volumeKg} bidPrice={livePrice} liveGuardrail={selectedProduct.stockId ? "GREEN" : liveGuardrail}
        datePreset={datePreset === "2DAYS" ? "2DAYS" : "TOMORROW"}
        deliverySlot={deliverySlot} deliveryAddress={deliveryAddress}
        deliveryNote={deliveryNote} dpPercent={dpPercent} paymentMethod={paymentMethod}
        searchResult={searchResult} searching={searching} checkingOut={checkingOut}
        switchingBuyer={switchingBuyer} cartJustAdded={cartJustAdded} confirmOpen={confirmOpen}
        error={error}
        estWeightKg={estWeightKg} estFleet={estFleet} estShipping={estShipping}
        estDistrict={estDistrict} totalAmount={totalAmount} estGrandTotal={estGrandTotal}
        estDpAmount={estDpAmount} totalSaving={totalSaving}
        onBack={() => setSubView("detail")}
        onVolumeChange={(kg) => { setVolumeKg(kg); setSearchResult(null); }}
        onSelectDatePreset={handleSelectDatePreset} onSlotChange={setDeliverySlot}
        onAddressChange={setDeliveryAddress} onNoteChange={setDeliveryNote}
        onDpChange={setDpPercent} onPaymentMethodChange={setPaymentMethod}
        onAddToCart={handleAddToCart} onClickPay={handleClickPay}
        onConfirmCheckout={executeCheckout} onCancelConfirm={() => setConfirmOpen(false)}
        onViewOrders={() => {
          setConfirmOpen(false);
          router.push("/buyer/orders");
        }}
        onQuickBuyerLogin={handleQuickBuyerLogin}
      />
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
    clearAIShowcase();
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
    <BuyerShopView
      orderCount={orderCount}
      shopHeading={shopHeading}
      activeQuery={activeQuery}
      searchSuggestion={searchSuggestion}
      combinedFilters={combinedFilters}
      totalCount={products.length}
      allProducts={products}
      visibleProducts={visibleProducts}
      onFilterChange={handleFilterChange}
      onResetFilters={handleResetAllShopFilters}
      onResetAll={handleResetEverything}
      onApplySuggestion={applySuggestedQuery}
      onSelectProduct={openDetail}
    />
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
