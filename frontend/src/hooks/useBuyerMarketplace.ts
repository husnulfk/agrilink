"use client";

import { useEffect, useState } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import { publicApi } from "@/lib/api";
import { isValidCategory, normalizeSlug, type MarketplaceProduct, type ProductFilterState } from "@/lib/marketplace";
import type { MarketBenchmark, SmartPoolSearchResult } from "@/types/api";

export type BuyerSubView = "shop" | "detail" | "farmerProfile" | "checkout";

export const BUYER_DELIVERY_SLOTS = [
  "05.00 - 07.00 WIB",
  "08.00 - 10.00 WIB",
  "14.00 - 16.00 WIB",
];

export function formatCountdown(sec: number): string {
  const safe = Math.max(0, sec);
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

export function calcBuyerCheckoutMetrics(
  product: MarketplaceProduct | undefined,
  benchmark: MarketBenchmark | null,
  searchResult: SmartPoolSearchResult | null,
  volumeKg: number,
  bidPrice: number,
  dpPercent: 30 | 50 | 100
) {
  const refPrice = benchmark?.producer_price_per_kg || product?.price || 0;
  const consumerRef = benchmark?.consumer_price_per_kg || product?.market || 0;
  const sliderMin = Math.max(1000, Math.round((refPrice * 0.7) / 200) * 200);
  const sliderMax = Math.round((refPrice * 1.15) / 200) * 200;
  const sliderVal = Math.min(sliderMax, Math.max(sliderMin, bidPrice));
  const fix95 = Math.round((refPrice * 0.95) / 200) * 200;
  const ratio = refPrice > 0 ? Math.round((bidPrice / refPrice) * 100) : 100;
  const liveGuardrail: "GREEN" | "YELLOW" | "RED" = ratio >= 95 ? "GREEN" : ratio >= 85 ? "YELLOW" : "RED";
  const guardText =
    liveGuardrail === "GREEN" ? `Sesuai acuan (${ratio}%)`
    : liveGuardrail === "YELLOW" ? `Wajar grosir (${ratio}%)`
    : `Terlalu rendah (${ratio}%)`;

  const pkg = searchResult?.pooling_package || null;
  const totalAmount = pkg ? pkg.total_price : volumeKg * bidPrice;
  const estWeightKg = pkg ? pkg.total_volume_kg : volumeKg;
  const estDistKm = Math.max(3, product?.distKm || 12);
  const estFleet: "MOTOR_BAK" | "ENGKEL" | "PICKUP_L300" =
    estWeightKg < 50 ? "MOTOR_BAK" : estWeightKg > 800 ? "ENGKEL" : "PICKUP_L300";
  const rawShip =
    estFleet === "MOTOR_BAK" ? 15000 + estDistKm * 2500
    : estFleet === "ENGKEL" ? 120000 + estDistKm * 7500
    : 45000 + estDistKm * 4500;
  const estShipping = Math.round(rawShip / 1000) * 1000;
  const estGrandTotal = totalAmount + estShipping;
  const estDpAmount = Math.round((estGrandTotal * dpPercent) / 100);
  const estDistrict = (product?.origin || "Lembang").split(",")[0].trim();
  const totalSaving = Math.max(0, (consumerRef - bidPrice) * estWeightKg);

  return {
    refPrice, consumerRef, sliderMin, sliderMax, sliderVal, fix95,
    liveGuardrail, guardText, totalAmount, estWeightKg, estFleet,
    estShipping, estGrandTotal, estDpAmount, estDistrict, totalSaving,
  };
}

interface UseBuyerUrlSyncOptions {
  searchParams: ReadonlyURLSearchParams;
  products: MarketplaceProduct[];
  subView: BuyerSubView;
  selectedSlug?: string;
  searchResult: SmartPoolSearchResult | null;
  setSearchQuery: (q: string) => void;
  setFilters: React.Dispatch<React.SetStateAction<Omit<ProductFilterState, "query">>>;
  setSubView: (v: BuyerSubView) => void;
  setProfileFarmerId: (id: string) => void;
  setProfileFrom: (from: string) => void;
  setSelectedSlug: (slug: string) => void;
  setSelectedStockId: (id: string | null) => void;
  setVolumeKg: (kg: number) => void;
  setBidPrice: (price: number) => void;
  setSearchResult: (r: SmartPoolSearchResult | null) => void;
  setError: (err: string | null) => void;
  setBenchmark: (b: MarketBenchmark | null) => void;
  setRemainingSec: (sec: number) => void;
  setExpiredError: (v: boolean) => void;
  lockNonce: number;
}

export function useBuyerUrlAndTimers({
  searchParams,
  products,
  subView,
  selectedSlug,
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
}: UseBuyerUrlSyncOptions) {
  const [handledParamKey, setHandledParamKey] = useState("");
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
      const minOrd = Math.max(1, found.minOrder || 10);
      const defaultKg =
        found.stockKg > 0 ? Math.min(Math.floor(found.stockKg), minOrd) : minOrd;
      const safeKg = Number.isFinite(qKg) && qKg >= minOrd ? qKg : defaultKg;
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
        if (qText !== null) setSearchQuery(qText);
        else if (qCat !== null) setSearchQuery("");
        setFilters({
          fCat: isValidCategory(qCat) ? qCat : "ALL",
          fGrade: qGrade === "GRADE_A" || qGrade === "GRADE_B" || qGrade === "GRADE_CURAH" ? qGrade : "ALL",
          fHarvest: qHarvest === "TODAY" || qHarvest === "TOMORROW" || qHarvest === "NEXT3" ? qHarvest : "ALL",
          fPrice: qPriceRange === "UNDER15" || qPriceRange === "MID15_25" || qPriceRange === "OVER25" ? qPriceRange : "ALL",
          fDist:
            Number.isFinite(qDist) && [15, 20, 25, 30, 50, 100, 500, 9999].includes(qDist)
              ? qDist
              : 500,
          fSort: qSort === "CHEAPEST" || qSort === "NEAREST" ? qSort : "RELEVANCE",
        });
        setSubView("shop");
        setHandledParamKey(paramKey);
      });
    }
  }, [
    paramKey,
    handledParamKey,
    products,
    searchParams,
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
  ]);

  useEffect(() => {
    if (subView === "shop" || !selectedSlug) return;
    let active = true;
    publicApi
      .benchmark(selectedSlug)
      .then((res) => {
        if (active) setBenchmark(res.data || null);
      })
      .catch(() => {
        if (active) setBenchmark(null);
      });
    return () => {
      active = false;
    };
  }, [subView, selectedSlug, setBenchmark]);

  const activePkgId = searchResult?.pooling_package?.package_id || null;
  const activePkgExpires = searchResult?.pooling_package?.expires_at || null;
  useEffect(() => {
    if (subView !== "checkout") return;
    let expMs = Date.now() + 15 * 60 * 1000;
    if (activePkgId) {
      const saved = sessionStorage.getItem(`agrilink_pkg_exp_${activePkgId}`);
      const parsed = activePkgExpires ? Date.parse(activePkgExpires) : Number.NaN;
      if (saved && Number(saved) > Date.now()) expMs = Number(saved);
      else if (!Number.isNaN(parsed) && parsed > Date.now()) expMs = parsed;
    }
    const tick = () => {
      const diff = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
      setRemainingSec(diff);
      if (diff === 0 && activePkgId) setExpiredError(true);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [subView, activePkgId, activePkgExpires, lockNonce, setRemainingSec, setExpiredError]);
}
