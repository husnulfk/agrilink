"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Check,
  Clock,
  MapPin,
  MessageCircle,
  RefreshCw,
  Repeat,
  Search,
  ShoppingBag,
  Timer,
  TrendingDown,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  PriceBadge,
  addDaysISO,
  commodityImage,
  formatDateIndo,
  todayIndo,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import {
  buildAdminWhatsAppUrl,
  buyerApi,
  formatRupiah,
  publicApi,
} from "@/lib/api";
import { getProfileOverride } from "@/lib/activity";
import type {
  Commodity,
  LatestBenchmarkSummary,
  MarketBenchmark,
  SmartPoolSearchResult,
} from "@/types/api";

interface CatalogItem {
  slug: string;
  name: string;
  promptName: string;
  description: string;
  defaultPrice: number;
  minOrderKg: number;
  origin: string;
  shelfLifeDays: number;
}

const DEFAULT_CATALOG: CatalogItem[] = [
  {
    slug: "cabai_merah_keriting",
    name: "Cabai Merah Keriting",
    promptName: "cabai merah",
    description:
      "Petikan segar dari sentra Lembang dan Garut, cocok untuk sambal, bumbu dasar, dan stok dapur harian.",
    defaultPrice: 22500,
    minOrderKg: 10,
    origin: "Lembang & Garut",
    shelfLifeDays: 7,
  },
  {
    slug: "cabai_rawit_merah",
    name: "Cabai Rawit Merah",
    promptName: "cabai rawit merah",
    description:
      "Pedas merata dan padat, dipetik pagi hari agar tetap segar hingga beberapa hari di dapur.",
    defaultPrice: 35000,
    minOrderKg: 10,
    origin: "Garut & Cianjur",
    shelfLifeDays: 7,
  },
  {
    slug: "tomat_merah",
    name: "Tomat Merah",
    promptName: "tomat merah",
    description:
      "Daging buah tebal dan kulit mulus untuk kebutuhan saus, masakan kuah, dan katering rutin.",
    defaultPrice: 9500,
    minOrderKg: 10,
    origin: "Lembang & Pangalengan",
    shelfLifeDays: 7,
  },
  {
    slug: "bawang_merah",
    name: "Bawang Merah",
    promptName: "bawang merah",
    description:
      "Siung padat beraroma kuat, sudah kering angin sehingga lebih awet untuk penyimpanan grosir.",
    defaultPrice: 28000,
    minOrderKg: 10,
    origin: "Majalengka & Bandung",
    shelfLifeDays: 18,
  },
  {
    slug: "kentang",
    name: "Kentang",
    promptName: "kentang",
    description:
      "Ukuran seragam dan minim cacat kulit, ideal untuk olahan goreng, perkedel, dan menu katering.",
    defaultPrice: 13000,
    minOrderKg: 10,
    origin: "Pangalengan & Garut",
    shelfLifeDays: 21,
  },
];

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

function mergeCatalog(apiCommodities: Commodity[]): CatalogItem[] {
  if (!apiCommodities.length) return DEFAULT_CATALOG;
  const known = new Map(DEFAULT_CATALOG.map((c) => [c.slug, c]));
  return apiCommodities.map((c) => {
    const preset = known.get(c.commodity_slug);
    if (preset) {
      return {
        ...preset,
        name: c.display_name || preset.name,
        shelfLifeDays: c.shelf_life_ventilated_shade_days || preset.shelfLifeDays,
      };
    }
    return {
      slug: c.commodity_slug,
      name: c.display_name,
      promptName: c.display_name.toLowerCase(),
      description: `Hasil panen langsung dari petani Jawa Barat dengan ketahanan segar sekitar ${c.shelf_life_ventilated_shade_days || 7} hari.`,
      defaultPrice: 15000,
      minOrderKg: 10,
      origin: "Sentra Jawa Barat",
      shelfLifeDays: c.shelf_life_ventilated_shade_days || 7,
    };
  });
}

function BuyerDashboardContent() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [catalog, setCatalog] = useState<CatalogItem[]>(DEFAULT_CATALOG);
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [volumeKg, setVolumeKg] = useState<number>(80);
  const [bidPrice, setBidPrice] = useState<number>(22500);
  const [datePreset, setDatePreset] = useState<"TOMORROW" | "2DAYS" | "3DAYS" | "CUSTOM">("TOMORROW");
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [deliverySlot, setDeliverySlot] = useState<string>(DELIVERY_SLOTS[0]);
  const [todayLabel, setTodayLabel] = useState<string>("");

  const [benchmarksMap, setBenchmarksMap] = useState<Record<string, LatestBenchmarkSummary>>({});
  const [benchmark, setBenchmark] = useState<MarketBenchmark | null>(null);
  const [searchResult, setSearchResult] = useState<SmartPoolSearchResult | null>(null);
  const [searching, setSearching] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expiredError, setExpiredError] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [lockNonce, setLockNonce] = useState<number>(0);
  const [orderCount, setOrderCount] = useState<number>(0);
  const [queryHandled, setQueryHandled] = useState(false);

  useEffect(() => {
    setTodayLabel(todayIndo());
    setDeliveryDate(addDaysISO(1));
  }, []);

  useEffect(() => {
    if (!user) return;
    const ov = getProfileOverride(user.user_id);
    if (ov?.receivingWindow && DELIVERY_SLOTS.includes(ov.receivingWindow)) {
      setDeliverySlot(ov.receivingWindow);
    }
  }, [user]);

  useEffect(() => {
    Promise.all([
      publicApi.commodities().catch(() => null),
      publicApi.benchmarks("jawa_barat").catch(() => null),
    ]).then(([cRes, bRes]) => {
      if (cRes?.data?.length) {
        setCatalog(mergeCatalog(cRes.data));
      }
      if (bRes?.data?.length) {
        const next: Record<string, LatestBenchmarkSummary> = {};
        bRes.data.forEach((b) => {
          next[b.commodity_slug] = b;
        });
        setBenchmarksMap(next);
      }
    });
  }, []);

  const selectedItem =
    (activeSlug ? catalog.find((c) => c.slug === activeSlug) : null) || null;

  const runSearch = useCallback(
    async (
      item: CatalogItem,
      kgToSearch: number,
      priceToSearch: number,
      overrideDate?: string
    ): Promise<boolean> => {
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
          return true;
        }
        return false;
      } catch (err) {
        setSearchResult(null);
        const msg =
          err instanceof Error
            ? err.message
            : "Stok belum mencukupi untuk jumlah atau tanggal tersebut.";
        setError(msg.replace(/^\[[A-Z0-9_]+\]\s*/, ""));
        return false;
      } finally {
        setSearching(false);
      }
    },
    [deliveryDate, user]
  );

  // Jika masuk dari tombol "Pesan Lagi" atau "Pesan Komoditas" di /market-prices
  useEffect(() => {
    if (user?.role !== "BUYER" || !deliveryDate || queryHandled) return;
    const qCommodity = searchParams.get("commodity");
    if (!qCommodity) return;
    const found = catalog.find((c) => c.slug === qCommodity);
    if (!found) return;

    const qKg = Number(searchParams.get("kg"));
    const qPrice = Number(searchParams.get("price"));
    const liveRef = benchmarksMap[found.slug]?.producer_price_per_kg || found.defaultPrice;
    const safeKg = Number.isFinite(qKg) && qKg >= 10 ? qKg : 80;
    const safePrice = Number.isFinite(qPrice) && qPrice >= 1000 ? qPrice : liveRef;

    setActiveSlug(found.slug);
    setVolumeKg(safeKg);
    setBidPrice(safePrice);
    setQueryHandled(true);

    if (searchParams.get("kg")) {
      runSearch(found, safeKg, safePrice, deliveryDate);
    }
  }, [user, deliveryDate, searchParams, catalog, benchmarksMap, queryHandled, runSearch]);

  useEffect(() => {
    if (user?.role === "BUYER") {
      buyerApi
        .listOrders()
        .then((res) => setOrderCount(res.data?.length || 0))
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (!activeSlug) {
      setBenchmark(null);
      return;
    }
    let active = true;
    publicApi
      .benchmark(activeSlug)
      .then((res) => {
        if (active) setBenchmark(res.data || null);
      })
      .catch(() => {
        if (active) setBenchmark(null);
      });
    return () => {
      active = false;
    };
  }, [activeSlug]);

  const activePkgId = searchResult?.pooling_package?.package_id || null;
  const activePkgExpires = searchResult?.pooling_package?.expires_at || null;

  useEffect(() => {
    if (!activePkgId) {
      setRemainingSec(null);
      return;
    }
    const storageKey = `agrilink_pkg_exp_${activePkgId}`;
    let expMs = activePkgExpires ? Date.parse(activePkgExpires) : Number.NaN;
    const saved = sessionStorage.getItem(storageKey);
    if (saved && Number(saved) > Date.now()) {
      expMs = Number(saved);
    } else if (Number.isNaN(expMs) || expMs <= Date.now()) {
      expMs = Date.now() + 15 * 60 * 1000;
      sessionStorage.setItem(storageKey, String(expMs));
    }

    const tick = () => {
      const diff = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
      setRemainingSec(diff);
      if (diff === 0) setExpiredError(true);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activePkgId, activePkgExpires, lockNonce]);

  const handleChooseProduct = (item: CatalogItem) => {
    const liveRef = benchmarksMap[item.slug]?.producer_price_per_kg || item.defaultPrice;
    setActiveSlug(item.slug);
    setBidPrice(liveRef);
    setVolumeKg(80);
    setSearchResult(null);
    setError(null);
    setExpiredError(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBackToCatalog = () => {
    setActiveSlug(null);
    setSearchResult(null);
    setError(null);
    setExpiredError(false);
    setRemainingSec(null);
  };

  const handleSelectDatePreset = (preset: "TOMORROW" | "2DAYS" | "3DAYS") => {
    setDatePreset(preset);
    if (preset === "TOMORROW") setDeliveryDate(addDaysISO(1));
    if (preset === "2DAYS") setDeliveryDate(addDaysISO(2));
    if (preset === "3DAYS") setDeliveryDate(addDaysISO(3));
  };

  const executeCheckout = async () => {
    if (!searchResult?.pooling_package) return;
    setCheckingOut(true);
    setError(null);
    setExpiredError(false);
    try {
      const res = await buyerApi.checkoutOrder({
        package_id: searchResult.pooling_package.package_id,
        delivery_date: deliveryDate,
      });
      setConfirmOpen(false);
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

  const pkg = searchResult?.pooling_package || null;
  const intent = searchResult?.parsed_intent || null;
  const priceBench = searchResult?.price_benchmark || null;

  const refPrice =
    benchmark?.producer_price_per_kg ||
    (selectedItem ? benchmarksMap[selectedItem.slug]?.producer_price_per_kg : 0) ||
    selectedItem?.defaultPrice ||
    20000;
  const hasOfficialRef = Boolean(
    benchmark?.producer_price_per_kg ||
      (selectedItem && benchmarksMap[selectedItem.slug]?.producer_price_per_kg)
  );
  const sliderMin = Math.max(1000, Math.round((refPrice * 0.7) / 200) * 200);
  const sliderMax = Math.round((refPrice * 1.15) / 200) * 200;
  const sliderVal = Math.min(sliderMax, Math.max(sliderMin, bidPrice));
  const price95 = Math.round((refPrice * 0.95) / 200) * 200;
  const liveRatio = refPrice > 0 ? Math.round((bidPrice / refPrice) * 100) : 100;
  const liveGuardrail =
    liveRatio >= 95 ? "GREEN" : liveRatio >= 85 ? "YELLOW" : "RED";

  const consumerRef =
    benchmark?.consumer_price_per_kg ||
    (selectedItem ? benchmarksMap[selectedItem.slug]?.consumer_price_per_kg : 0) ||
    0;
  const unitBid = intent?.buyer_bid_price_per_kg || bidPrice;
  const savingPerKg = consumerRef > unitBid ? consumerRef - unitBid : 0;
  const totalSaving = pkg && savingPerKg > 0 ? savingPerKg * pkg.total_volume_kg : 0;
  const savingPct =
    consumerRef > 0 && savingPerKg > 0
      ? Math.round((savingPerKg / consumerRef) * 100)
      : 0;

  return (
    <AppShell requiredRole="BUYER" badgeCount={orderCount}>
      {/* TAMPILAN 1: KATALOG PRODUCT CARD */}
      {!selectedItem ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6ECE3]">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#112416]">
                Belanja Bahan Baku • {user?.name || "Buyer Bisnis"}
              </h1>
              <p className="text-base lg:text-sm text-[#4F6153] mt-0.5">
                {user?.regency || "Kota Bandung"} {todayLabel ? `• ${todayLabel}` : ""}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {catalog.map((item) => {
              const liveSummary = benchmarksMap[item.slug];
              const displayPrice =
                liveSummary?.producer_price_per_kg || item.defaultPrice;
              return (
                <article
                  key={item.slug}
                  className="rounded-[24px] bg-white border border-[#D8E0D4] shadow-sm hover:shadow-md hover:border-[#164E1C] transition p-3.5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    <div className="relative w-full aspect-[4/3] rounded-[18px] overflow-hidden bg-[#F7F9F5]">
                      <Image
                        src={commodityImage(item.slug)}
                        alt={item.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                    </div>

                    <div className="px-1 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-xl lg:text-lg font-extrabold text-[#112416] leading-snug">
                          {item.name}
                        </h2>
                        <span className="shrink-0 rounded-full bg-[#0D2914] px-3 py-1 font-mono-code text-sm font-extrabold text-[#86E076]">
                          {formatRupiah(displayPrice)}/kg
                        </span>
                      </div>

                      <p className="text-base lg:text-sm text-[#4F6153] leading-relaxed line-clamp-2">
                        {item.description}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <span className="inline-flex items-center rounded-full bg-[#EDF6E8] border border-[#A8D69E] px-3 py-1 text-xs font-bold text-[#164E1C]">
                          Min. {item.minOrderKg} kg
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F9F5] border border-[#D8E0D4] px-3 py-1 text-xs font-bold text-[#334738]">
                          <MapPin className="w-3.5 h-3.5 text-[#164E1C]" aria-hidden="true" />
                          {item.origin}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleChooseProduct(item)}
                    className="min-h-12 lg:min-h-11 w-full rounded-full bg-[#0D2914] hover:bg-[#13351A] text-white text-base font-extrabold transition cursor-pointer"
                  >
                    Pilih &amp; Pesan
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        /* TAMPILAN 2: FOKUS SEMANTIC PRICE GUARDRAIL & SMART POOLING */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6ECE3]">
            <button
              type="button"
              onClick={handleBackToCatalog}
              className="min-h-12 lg:min-h-10 px-4 lg:px-3.5 rounded-xl border-2 border-[#C9D4C4] bg-white hover:bg-[#F7F9F5] text-base lg:text-sm font-bold text-[#112416] inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#164E1C]" aria-hidden="true" />
              <span>Kembali ke Katalog</span>
            </button>
          </div>

          {/* Ringkasan Produk Terpilih */}
          <div className="agri-card p-4 flex flex-wrap items-center gap-4">
            <div className="relative w-24 h-20 rounded-2xl overflow-hidden border border-[#D8E0D4] shrink-0">
              <Image
                src={commodityImage(selectedItem.slug)}
                alt={selectedItem.name}
                fill
                sizes="96px"
                className="object-cover"
              />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <h1 className="text-2xl lg:text-xl font-extrabold text-[#112416]">
                {selectedItem.name}
              </h1>
              <p className="text-sm text-[#4F6153]">
                Asal: <strong>{selectedItem.origin}</strong> • Min. Order{" "}
                <strong>{selectedItem.minOrderKg} kg</strong> • Tahan segar sekitar{" "}
                <strong>{selectedItem.shelfLifeDays} hari</strong>
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-xs font-bold text-[#4F6153]">
                {hasOfficialRef ? "Acuan Petani Jabar" : "Estimasi Harga"}
              </div>
              <div className="font-mono-code text-xl font-extrabold text-[#164E1C]">
                {formatRupiah(refPrice)}/kg
              </div>
            </div>
          </div>

          {/* Form Semantic Price Guardrail + Smart Pooling */}
          <section className="agri-card p-5 lg:p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl lg:text-lg font-extrabold text-[#112416]">
                Atur Jumlah, Harga Tawar &amp; Jadwal Kirim
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[#4F6153] inline-flex items-center gap-1.5">
                  <Repeat className="w-4 h-4 text-[#164E1C]" aria-hidden="true" />
                  Pilih Cepat:
                </span>
                {[50, 80, 150].map((kgPreset) => (
                  <button
                    key={kgPreset}
                    type="button"
                    onClick={() => setVolumeKg(kgPreset)}
                    className={`min-h-12 lg:min-h-9 px-4 lg:px-3 rounded-xl text-sm font-bold border-2 cursor-pointer transition ${
                      volumeKg === kgPreset
                        ? "bg-[#0D2914] text-white border-[#0D2914]"
                        : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#EDF6E8]"
                    }`}
                  >
                    {kgPreset} kg
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSearch(selectedItem, volumeKg, bidPrice);
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="buyer-volume"
                    className="block text-base lg:text-sm font-bold text-[#112416]"
                  >
                    Jumlah Pesanan (kg)
                  </label>
                  <input
                    id="buyer-volume"
                    type="number"
                    min={selectedItem.minOrderKg}
                    required
                    value={volumeKg}
                    onChange={(e) =>
                      setVolumeKg(Math.max(selectedItem.minOrderKg, Number(e.target.value)))
                    }
                    className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-mono-code text-xl font-extrabold text-[#112416]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="buyer-bid"
                    className="block text-base lg:text-sm font-bold text-[#112416]"
                  >
                    Harga Tawar (Rp/kg)
                  </label>
                  <input
                    id="buyer-bid"
                    type="number"
                    min={1000}
                    step={200}
                    required
                    value={bidPrice}
                    onChange={(e) => setBidPrice(Number(e.target.value))}
                    className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-mono-code text-xl font-extrabold text-[#112416]"
                  />
                </div>
              </div>

              {/* Semantic Price Guardrail */}
              <div className="rounded-2xl bg-[#F7F9F5] border border-[#D8E0D4] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-base lg:text-sm">
                  <label htmlFor="buyer-price-slider" className="font-bold text-[#112416]">
                    Cek Kewajaran Harga ({hasOfficialRef ? "Acuan Bapanas" : "Estimasi"} {formatRupiah(refPrice)}/kg):
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code text-xl lg:text-lg font-extrabold text-[#112416]">
                      {formatRupiah(bidPrice)}/kg
                    </span>
                    <PriceBadge status={liveGuardrail} suffix={`(${liveRatio}%)`} />
                  </div>
                </div>

                <div className="py-1.5">
                  <input
                    id="buyer-price-slider"
                    type="range"
                    min={sliderMin}
                    max={sliderMax}
                    step={200}
                    value={sliderVal}
                    onChange={(e) => setBidPrice(Number(e.target.value))}
                    className="agri-slider w-full"
                  />
                </div>

                {liveGuardrail === "RED" ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl agri-guardrail-red p-3.5 text-sm font-bold">
                    <span>Tawaran di bawah 85% acuan berisiko ditolak petani.</span>
                    <button
                      type="button"
                      onClick={() => setBidPrice(price95)}
                      className="min-h-12 lg:min-h-10 px-4 rounded-xl bg-[#8F1717] text-white text-sm font-extrabold cursor-pointer"
                    >
                      Sesuaikan ke {formatRupiah(price95)}/kg
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Tanggal Kirim & Jam Kirim Pasti */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <span className="block text-base lg:text-sm font-bold text-[#112416]">
                    Tanggal Pengiriman
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["TOMORROW", "Besok", addDaysISO(1)],
                        ["2DAYS", "2 Hari Lagi", addDaysISO(2)],
                        ["3DAYS", "3 Hari Lagi", addDaysISO(3)],
                      ] as const
                    ).map(([key, label, iso]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={datePreset === key}
                        onClick={() => handleSelectDatePreset(key)}
                        className={`min-h-14 lg:min-h-12 rounded-xl border-2 px-3 py-1.5 text-left cursor-pointer transition ${
                          datePreset === key
                            ? "border-[#0D2914] bg-[#0D2914] text-white"
                            : "border-[#C9D4C4] bg-white text-[#112416] hover:bg-[#EDF6E8]"
                        }`}
                      >
                        <div className="text-sm font-extrabold">{label}</div>
                        <div
                          className={`text-xs ${
                            datePreset === key ? "text-[#C8F2C1]" : "text-[#4F6153]"
                          }`}
                        >
                          {formatDateIndo(iso)}
                        </div>
                      </button>
                    ))}
                  </div>
                  <input
                    type="date"
                    aria-label="Pilih tanggal kirim lain"
                    required
                    value={deliveryDate}
                    onChange={(e) => {
                      setDatePreset("CUSTOM");
                      setDeliveryDate(e.target.value);
                    }}
                    className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-bold text-[#112416]"
                  />
                </div>

                <div className="space-y-2.5">
                  <span className="flex items-center gap-2 text-base lg:text-sm font-bold text-[#112416]">
                    <Clock className="w-4 h-4 text-[#164E1C]" aria-hidden="true" />
                    <span>Jadwal Jam Kirim Pasti</span>
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {DELIVERY_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        aria-pressed={deliverySlot === slot}
                        onClick={() => setDeliverySlot(slot)}
                        className={`min-h-12 lg:min-h-10 px-4 rounded-xl border-2 text-left text-base lg:text-sm font-bold cursor-pointer transition ${
                          deliverySlot === slot
                            ? "border-[#0D2914] bg-[#EDF6E8] text-[#164E1C]"
                            : "border-[#C9D4C4] bg-white text-[#112416] hover:bg-[#F7F9F5]"
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={searching}
                className="min-h-14 lg:min-h-11 w-full rounded-2xl lg:rounded-xl bg-[#0D2914] hover:bg-[#13351A] text-white text-lg lg:text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Search className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
                <span>
                  {searching ? "Mencari Stok Petani..." : "Cari Paket Smart Pooling"}
                </span>
              </button>
            </form>
          </section>

          {error ? (
            <div role="alert" className="rounded-2xl agri-guardrail-red p-4 space-y-2">
              <div className="text-base font-extrabold">{error}</div>
              <button
                type="button"
                onClick={handleBackToCatalog}
                className="agri-control px-4 bg-white border-2 border-[#F2A7A7] text-sm font-bold text-[#112416] cursor-pointer"
              >
                Pilih Komoditas Lain
              </button>
            </div>
          ) : null}

          {/* Hasil Smart Pooling & Rincian Biaya Terbuka */}
          {searchResult ? (
            <section className="agri-card bg-white border-2 border-[#0D2914] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-extrabold text-[#112416]">
                    {pkg
                      ? `Ringkasan Paket: ${intent?.commodity} (${pkg.total_volume_kg} kg)`
                      : "Penawaran Belum Memenuhi Harga Wajar"}
                  </h2>
                  {intent && priceBench ? (
                    <PriceBadge status={priceBench.price_status} />
                  ) : null}
                </div>

                {pkg && remainingSec !== null ? (
                  <div className="rounded-xl bg-[#EDF6E8] border border-[#A8D69E] px-3.5 py-2 flex items-center gap-2">
                    <Timer className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
                    <div>
                      <div className="text-xs font-bold text-[#164E1C]">Stok Dikunci</div>
                      <div className="font-mono-code text-base font-extrabold text-[#112416]">
                        {formatCountdown(remainingSec)}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>

              {expiredError || remainingSec === 0 ? (
                <div role="alert" className="rounded-xl agri-guardrail-red p-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-base font-bold">Waktu kunci stok habis (15 menit).</span>
                  <button
                    type="button"
                    onClick={() => runSearch(selectedItem, volumeKg, bidPrice)}
                    className="agri-control px-4 bg-[#8F1717] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Cek Ulang Stok</span>
                  </button>
                </div>
              ) : null}

              {pkg ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-base lg:text-sm">
                    <div className="rounded-xl bg-[#F7F9F5] border border-[#D8E0D4] p-3.5">
                      <span className="text-xs text-[#4F6153] block">Asal Panen</span>
                      <strong className="font-extrabold text-[#112416]">
                        {pkg.origin_area} ({pkg.farmer_count} petani)
                      </strong>
                    </div>
                    <div className="rounded-xl bg-[#F7F9F5] border border-[#D8E0D4] p-3.5">
                      <span className="text-xs text-[#4F6153] block">Jadwal Kirim</span>
                      <strong className="font-extrabold text-[#112416]">
                        {formatDateIndo(deliveryDate)} • {deliverySlot}
                      </strong>
                    </div>
                    <div className="rounded-xl agri-guardrail-green p-3.5">
                      <span className="text-xs font-bold flex items-center gap-1">
                        <TrendingDown className="w-4 h-4" aria-hidden="true" />
                        Hemat vs Pasar Konsumen
                      </span>
                      <strong className="font-mono-code text-base font-extrabold">
                        {totalSaving > 0
                          ? `${formatRupiah(totalSaving)} (${savingPct}%)`
                          : "Harga Langsung Petani"}
                      </strong>
                    </div>
                  </div>

                  <dl className="rounded-2xl bg-[#F7F9F5] border-2 border-[#C9D4C4] p-4 space-y-2.5 text-base lg:text-sm">
                    <div className="text-base font-extrabold text-[#112416] pb-1.5 border-b border-[#D8E0D4]">
                      Rincian Biaya Terbuka
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#334738]">
                        Harga Satuan ({pkg.total_volume_kg} kg x {formatRupiah(unitBid)}/kg)
                      </dt>
                      <dd className="font-mono-code text-base font-bold text-[#112416]">
                        {formatRupiah(pkg.total_price)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#334738]">Biaya Layanan Platform</dt>
                      <dd className="font-mono-code text-base font-bold text-[#164E1C]">
                        Rp0 (Gratis)
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#334738]">Ongkos Kirim</dt>
                      <dd className="font-bold text-[#334738] text-right">
                        Dikonfirmasi bersama armada (Rp0 di nota)
                      </dd>
                    </div>
                    <div className="flex justify-between items-baseline gap-2 pt-2.5 border-t-2 border-[#D8E0D4]">
                      <dt className="text-base font-extrabold text-[#112416]">Total Pembayaran</dt>
                      <dd className="font-mono-code text-2xl font-extrabold text-[#164E1C]">
                        {formatRupiah(pkg.total_price)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <a
                      href={buildAdminWhatsAppUrl(
                        `Halo Admin AgriLink Jabar, saya ${user?.name || "Buyer"} ingin tanya soal pesanan ${intent?.commodity || selectedItem.name} ${pkg.total_volume_kg} kg untuk kirim ${formatDateIndo(deliveryDate)} (${deliverySlot}).`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="agri-control px-4 bg-white border-2 border-[#A8D69E] text-[#164E1C] hover:bg-[#EDF6E8] text-base lg:text-sm font-extrabold inline-flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
                      <span>Hubungi WhatsApp Admin</span>
                    </a>

                    <button
                      type="button"
                      disabled={checkingOut || expiredError || remainingSec === 0}
                      onClick={() => setConfirmOpen(true)}
                      className="min-h-14 lg:min-h-11 px-8 lg:px-6 rounded-2xl lg:rounded-xl bg-[#0D2914] hover:bg-[#13351A] text-white text-lg lg:text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
                      <span>Bayar Sekarang</span>
                    </button>
                  </div>
                </>
              ) : null}
            </section>
          ) : null}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Buat Pesanan"
        description="Periksa kembali rincian pesanan dan jadwal pengiriman sebelum mengunci stok petani."
        items={
          pkg && selectedItem
            ? [
                { label: "Komoditas", value: intent?.commodity || selectedItem.name },
                { label: "Jumlah", value: `${pkg.total_volume_kg} kg` },
                { label: "Harga Satuan", value: `${formatRupiah(unitBid)}/kg` },
                { label: "Biaya Layanan", value: "Rp0" },
                { label: "Ongkos Kirim", value: "Dikonfirmasi armada" },
                {
                  label: "Jadwal Kirim",
                  value: `${formatDateIndo(deliveryDate)} • ${deliverySlot}`,
                },
                {
                  label: "Total Pembayaran",
                  value: formatRupiah(pkg.total_price),
                  highlight: true,
                },
              ]
            : []
        }
        confirmLabel="Ya, Bayar Sekarang"
        busy={checkingOut}
        onConfirm={executeCheckout}
        onCancel={() => setConfirmOpen(false)}
      />
    </AppShell>
  );
}

export default function BuyerDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F3F5F1] flex items-center justify-center p-6 text-base font-bold text-[#112416]">
          Memuat halaman belanja...
        </div>
      }
    >
      <BuyerDashboardContent />
    </Suspense>
  );
}
