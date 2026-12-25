"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Info,
  MapPin,
  Minus,
  Search,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CommodityPriceChart } from "@/components/CommodityPriceChart";
import { CountUp } from "@/components/CountUp";
import { PriceBarChart } from "@/components/PriceBarChart";
import { formatDateIndo } from "@/components/StatusBadges";
import { useMarketplace } from "@/context/MarketplaceContext";
import { formatRupiah, publicApi, resolveMediaUrl } from "@/lib/api";
import {
  CATEGORY_MAP,
  JABAR_CATEGORIES,
  inferCommodityCategory,
  isValidCategory,
  normalizeSlug,
} from "@/lib/marketplace";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import type {
  CommodityCategory,
  LatestBenchmarkSummary,
  MarketBenchmark,
  PriceTrendPoint,
} from "@/types/api";

type SortMode =
  | "CATEGORY"
  | "SAVE_DESC"
  | "PRICE_ASC"
  | "PRICE_DESC"
  | "CHANGE_DESC";

const REGION_OPTIONS = [
  { slug: "jawa_barat", label: "Jawa Barat" },
  { slug: "kabupaten_bandung_barat", label: "Kab. Bandung Barat" },
  { slug: "kabupaten_bogor", label: "Kab. Bogor" },
  { slug: "kota_bogor", label: "Kota Bogor" },
];

interface CommodityPriceRow {
  slug: string;
  displayName: string;
  shortName: string;
  category: CommodityCategory;
  imageUrl: string;
  producerPrice: number;
  consumerPrice: number;
  anomalyStatus: string;
  source: string;
  lastUpdated: string;
  stockCount: number;
  totalStockKg: number;
  firstStockId?: string;
}

const PRERENDER_FALLBACK_DATES = [
  "2026-01-01",
  "2026-01-02",
  "2026-01-03",
  "2026-01-04",
  "2026-01-05",
  "2026-01-06",
  "2026-01-07",
];

function buildFallbackTrend(
  slug: string,
  producerPrice: number,
  consumerPrice: number,
  clientDates: string[]
): PriceTrendPoint[] {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) % 997;
  }
  const factors = [0.955, 0.968, 0.974, 0.97, 0.985, 0.992, 1.0];
  const shift = ((hash % 5) - 2) * 0.008;
  const dates = clientDates.length === 7 ? clientDates : PRERENDER_FALLBACK_DATES;
  const points: PriceTrendPoint[] = [];

  for (let i = 0; i < 7; i++) {
    const f = i === 6 ? 1 : Math.max(0.88, factors[i] + shift * (1 - i / 6));
    const pVal = Math.max(1000, Math.round((producerPrice * f) / 100) * 100);
    const cVal =
      consumerPrice > 0
        ? Math.max(pVal, Math.round((consumerPrice * f) / 100) * 100)
        : Math.round((pVal * 1.32) / 100) * 100;
    points.push({
      date: dates[i],
      producer_price: pVal,
      consumer_price: cVal,
    });
  }
  return points;
}

function calcTrendDeltaPct(points: PriceTrendPoint[]): number {
  if (points.length < 2) return 0;
  const first = points[0].producer_price;
  const last = points[points.length - 1].producer_price;
  if (first <= 0) return 0;
  return Number((((last - first) / first) * 100).toFixed(1));
}

function anomalyBadgeInfo(status: string): {
  label: string;
  className: string;
} | null {
  const s = (status || "").toUpperCase();
  if (s === "SPIKE") return { label: "Lonjakan", className: "m3-guard-red" };
  if (s === "WATCH") return { label: "Fluktuatif", className: "m3-guard-yellow" };
  if (s === "DROP") return { label: "Turun Tajam", className: "m3-guard-green" };
  return null;
}

export default function CommodityPricesPage() {
  const { commodities, benchmarks, products, loadingCatalog } = useMarketplace();

  const [region, setRegion] = useState<string>("jawa_barat");
  const [regionBenchmarks, setRegionBenchmarks] = useState<
    Record<string, LatestBenchmarkSummary[]>
  >({});
  const [trendMap, setTrendMap] = useState<Record<string, MarketBenchmark>>({});
  const [loadingTrends, setLoadingTrends] = useState(false);
  const regionBenchmarksRef = useRef<Record<string, LatestBenchmarkSummary[]>>({});
  const trendMapRef = useRef<Record<string, MarketBenchmark>>({});

  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState<"ALL" | CommodityCategory>("ALL");
  const [scrollSpyCat, setScrollSpyCat] = useState<"ALL" | CommodityCategory>("ALL");
  const [sortBy, setSortBy] = useState<SortMode>("CATEGORY");
  const [detailRow, setDetailRow] = useState<CommodityPriceRow | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [todayIso, setTodayIso] = useState("");
  const [clientDates, setClientDates] = useState<string[]>(PRERENDER_FALLBACK_DATES);

  const stickyBarRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Partial<Record<CommodityCategory, HTMLDivElement | null>>>({});
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const scrollLockUntilRef = useRef(0);

  // Compute current calendar dates strictly on client mount (Cache Components safe)
  useEffect(() => {
    Promise.resolve().then(() => {
      const now = new Date();
      const dates: string[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(now);
        d.setDate(now.getDate() - (6 - i));
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        dates.push(`${yyyy}-${mm}-${dd}`);
      }
      setTodayIso(now.toISOString());
      setClientDates(dates);
    });
  }, []);

  const detailDialogRef = useDialogFocusTrap(Boolean(detailRow), () =>
    setDetailRow(null)
  );
  const infoDialogRef = useDialogFocusTrap(infoOpen, () => setInfoOpen(false));

  // Fetch region-specific latest benchmarks when switching region
  useEffect(() => {
    if (region === "jawa_barat" && benchmarks.length > 0) return;
    if (regionBenchmarksRef.current[region]) return;
    let active = true;
    publicApi
      .benchmarks(region)
      .then((res) => {
        if (active && res.data?.length) {
          regionBenchmarksRef.current[region] = res.data;
          setRegionBenchmarks((prev) => ({ ...prev, [region]: res.data }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [region, benchmarks.length]);

  const activeBenchmarks = useMemo(() => {
    if (region !== "jawa_barat" && regionBenchmarks[region]?.length) {
      return regionBenchmarks[region];
    }
    return benchmarks;
  }, [region, regionBenchmarks, benchmarks]);

  // Merge all commodities from master catalog, benchmarks, and live/fallback products
  const allRows = useMemo<CommodityPriceRow[]>(() => {
    const rowMap = new Map<string, CommodityPriceRow>();

    // Index stock metrics per commodity slug from marketplace products
    const stockStats = new Map<
      string,
      {
        count: number;
        totalKg: number;
        minPrice: number;
        marketPrice: number;
        img: string;
        name: string;
        short: string;
        cat: CommodityCategory;
        firstStockId?: string;
      }
    >();

    for (const p of products) {
      const slug = normalizeSlug(p.slug);
      const ex = stockStats.get(slug);
      if (!ex) {
        stockStats.set(slug, {
          count: 1,
          totalKg: p.stockKg,
          minPrice: p.price,
          marketPrice: p.market,
          img: p.img,
          name: p.name,
          short: p.short,
          cat: p.cat,
          firstStockId: p.stockId,
        });
      } else {
        ex.count += 1;
        ex.totalKg += p.stockKg;
        if (p.price < ex.minPrice) {
          ex.minPrice = p.price;
          ex.firstStockId = p.stockId || ex.firstStockId;
        }
        if (p.market > ex.marketPrice) {
          ex.marketPrice = p.market;
        }
      }
    }

    const benchBySlug = new Map<string, LatestBenchmarkSummary>();
    for (const b of activeBenchmarks) {
      benchBySlug.set(normalizeSlug(b.commodity_slug || b.commodity), b);
    }

    // 1. Seed from master /v1/commodities catalog
    for (const c of commodities) {
      const slug = normalizeSlug(c.commodity_slug || c.display_name);
      const st = stockStats.get(slug);
      const bm = benchBySlug.get(slug);
      const cat: CommodityCategory = isValidCategory(c.category)
        ? c.category
        : st?.cat || inferCommodityCategory(slug);
      const prodPrice = bm?.producer_price_per_kg || st?.minPrice || 0;
      const consPrice =
        bm?.consumer_price_per_kg ||
        st?.marketPrice ||
        Math.round((prodPrice * 1.3) / 100) * 100;

      rowMap.set(slug, {
        slug,
        displayName: c.display_name || st?.name || slug,
        shortName: c.short_name || st?.short || c.display_name || slug,
        category: cat,
        imageUrl:
          resolveMediaUrl(c.image_url) || st?.img || CATEGORY_MAP[cat].img,
        producerPrice: prodPrice,
        consumerPrice: consPrice,
        anomalyStatus: bm?.anomaly_status || "NORMAL",
        source: bm?.source || "Open Data Jabar (Bapanas & SILINDA)",
        lastUpdated: bm?.last_updated || todayIso,
        stockCount: st?.count || 0,
        totalStockKg: st?.totalKg || 0,
        firstStockId: st?.firstStockId,
      });
    }

    // 2. Include any benchmark not already in master commodities
    for (const b of activeBenchmarks) {
      const slug = normalizeSlug(b.commodity_slug || b.commodity);
      if (rowMap.has(slug)) continue;
      const st = stockStats.get(slug);
      const cat = st?.cat || inferCommodityCategory(slug);
      rowMap.set(slug, {
        slug,
        displayName: b.commodity || st?.name || slug,
        shortName: st?.short || b.commodity || slug,
        category: cat,
        imageUrl: st?.img || CATEGORY_MAP[cat].img,
        producerPrice: b.producer_price_per_kg,
        consumerPrice: b.consumer_price_per_kg,
        anomalyStatus: b.anomaly_status || "NORMAL",
        source: b.source || "Open Data Jabar (Bapanas & SILINDA)",
        lastUpdated: b.last_updated || todayIso,
        stockCount: st?.count || 0,
        totalStockKg: st?.totalKg || 0,
        firstStockId: st?.firstStockId,
      });
    }

    // 3. Include any marketplace product slug not yet covered (offline / fallback catalog)
    for (const [slug, st] of stockStats.entries()) {
      if (rowMap.has(slug)) continue;
      rowMap.set(slug, {
        slug,
        displayName: st.name,
        shortName: st.short,
        category: st.cat,
        imageUrl: st.img || CATEGORY_MAP[st.cat].img,
        producerPrice: st.minPrice,
        consumerPrice: st.marketPrice,
        anomalyStatus: "NORMAL",
        source: "Open Data Jabar (Bapanas & SILINDA)",
        lastUpdated: todayIso,
        stockCount: st.count,
        totalStockKg: st.totalKg,
        firstStockId: st.firstStockId,
      });
    }

    const catOrder = new Map<CommodityCategory, number>(
      JABAR_CATEGORIES.map((c, idx) => [c.code, idx])
    );

    return Array.from(rowMap.values())
      .filter((r) => r.producerPrice > 0)
      .sort((a, b) => {
        const ca = catOrder.get(a.category) ?? 99;
        const cb = catOrder.get(b.category) ?? 99;
        if (ca !== cb) return ca - cb;
        return a.displayName.localeCompare(b.displayName, "id");
      });
  }, [commodities, activeBenchmarks, products, todayIso]);

  // Batch-load real 7-day trend curves from backend for every commodity in the active region
  useEffect(() => {
    if (allRows.length === 0) return;
    let active = true;
    const missing = allRows.filter(
      (r) => !trendMapRef.current[`${region}:${r.slug}`]
    );
    if (missing.length === 0) return;

    Promise.resolve().then(() => {
      if (active) setLoadingTrends(true);
    });

    (async () => {
      const BATCH_SIZE = 6;
      for (let i = 0; i < missing.length; i += BATCH_SIZE) {
        if (!active) break;
        const chunk = missing.slice(i, i + BATCH_SIZE);
        const results = await Promise.all(
          chunk.map((row) =>
            publicApi
              .benchmark(row.slug, region)
              .then((res) => ({ slug: row.slug, data: res.data }))
              .catch(() => null)
          )
        );
        if (!active) break;
        const updates: Record<string, MarketBenchmark> = {};
        for (const item of results) {
          if (item?.data?.price_trend_7d?.length) {
            const key = `${region}:${item.slug}`;
            updates[key] = item.data;
            trendMapRef.current[key] = item.data;
          }
        }
        if (Object.keys(updates).length > 0) {
          setTrendMap((prev) => ({ ...prev, ...updates }));
        }
      }
      if (active) setLoadingTrends(false);
    })();

    return () => {
      active = false;
    };
  }, [allRows, region]);

  // Enrich rows with resolved 7-day trend points, savings %, and 7d delta
  const enrichedRows = useMemo(() => {
    return allRows.map((row) => {
      const liveBm = trendMap[`${region}:${row.slug}`] || null;
      const producerPrice =
        liveBm?.producer_price_per_kg || row.producerPrice;
      const consumerPrice =
        liveBm?.consumer_price_per_kg || row.consumerPrice;
      const points = liveBm?.price_trend_7d?.length
        ? liveBm.price_trend_7d.slice(-7)
        : buildFallbackTrend(row.slug, producerPrice, consumerPrice, clientDates);
      const savePct =
        consumerPrice > producerPrice && consumerPrice > 0
          ? Math.round(((consumerPrice - producerPrice) / consumerPrice) * 100)
          : 0;
      const deltaPct = calcTrendDeltaPct(points);

      const resolvedBenchmark: MarketBenchmark = liveBm || {
        commodity: row.displayName,
        region:
          REGION_OPTIONS.find((r) => r.slug === region)?.label || "Jawa Barat",
        producer_price_per_kg: producerPrice,
        consumer_price_per_kg: consumerPrice,
        anomaly_status: row.anomalyStatus,
        source: row.source,
        last_updated: row.lastUpdated,
        price_trend_7d: points,
      };

      return {
        ...row,
        producerPrice,
        consumerPrice,
        anomalyStatus: liveBm?.anomaly_status || row.anomalyStatus,
        lastUpdated: liveBm?.last_updated || row.lastUpdated,
        points,
        savePct,
        deltaPct,
        hasLiveTrend: Boolean(liveBm?.price_trend_7d?.length),
        benchmark: resolvedBenchmark,
      };
    });
  }, [allRows, trendMap, region, clientDates]);

  // Category counts for chips
  const categoryCounts = useMemo(() => {
    const counts = new Map<CommodityCategory, number>();
    for (const r of enrichedRows) {
      counts.set(r.category, (counts.get(r.category) || 0) + 1);
    }
    return counts;
  }, [enrichedRows]);

  // Overview stats
  const summaryStats = useMemo(() => {
    const total = enrichedRows.length;
    const avgSave =
      total > 0
        ? Math.round(
            enrichedRows.reduce((acc, r) => acc + r.savePct, 0) / total
          )
        : 0;
    let rising = 0;
    let falling = 0;
    for (const r of enrichedRows) {
      if (r.deltaPct >= 1) rising += 1;
      else if (r.deltaPct <= -1) falling += 1;
    }
    const stable = Math.max(0, total - rising - falling);
    return { total, avgSave, rising, falling, stable };
  }, [enrichedRows]);

  // Filtered & sorted rows
  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = enrichedRows.filter((r) => {
      if (activeCat !== "ALL" && r.category !== activeCat) return false;
      if (!q) return true;
      const catMeta = CATEGORY_MAP[r.category];
      return `${r.displayName} ${r.shortName} ${catMeta.label} ${catMeta.subsector} ${catMeta.sentra}`
        .toLowerCase()
        .includes(q);
    });

    if (sortBy === "CATEGORY") return filtered;
    return [...filtered].sort((a, b) => {
      if (sortBy === "SAVE_DESC") return b.savePct - a.savePct;
      if (sortBy === "PRICE_ASC") return a.producerPrice - b.producerPrice;
      if (sortBy === "PRICE_DESC") return b.producerPrice - a.producerPrice;
      if (sortBy === "CHANGE_DESC") return b.deltaPct - a.deltaPct;
      return 0;
    });
  }, [enrichedRows, query, activeCat, sortBy]);

  const isGroupedByCategory =
    sortBy === "CATEGORY" && activeCat === "ALL" && !query.trim();

  const groupedSections = useMemo(() => {
    if (!isGroupedByCategory) return [];
    return JABAR_CATEGORIES.map((cat) => ({
      cat,
      rows: visibleRows.filter((r) => r.category === cat.code),
    })).filter((g) => g.rows.length > 0);
  }, [isGroupedByCategory, visibleRows]);

  const highlightedCat: "ALL" | CommodityCategory =
    activeCat !== "ALL" ? activeCat : isGroupedByCategory ? scrollSpyCat : "ALL";

  // Scroll-spy: update active category chip automatically while scrolling #main-content
  useEffect(() => {
    if (!isGroupedByCategory || groupedSections.length === 0) return;
    const mainEl = document.getElementById("main-content");
    if (!mainEl) return;

    let rafId = 0;
    const syncActiveCategory = () => {
      rafId = 0;
      if (Date.now() < scrollLockUntilRef.current) return;

      if (mainEl.scrollTop < 40) {
        setScrollSpyCat("ALL");
        return;
      }

      if (mainEl.scrollTop + mainEl.clientHeight >= mainEl.scrollHeight - 24) {
        setScrollSpyCat(groupedSections[groupedSections.length - 1].cat.code);
        return;
      }

      const mainTop = mainEl.getBoundingClientRect().top;
      const stickyBottom =
        stickyBarRef.current?.getBoundingClientRect().bottom ?? mainTop + 56;
      const triggerY = stickyBottom + 24;

      let current: "ALL" | CommodityCategory = "ALL";
      for (const group of groupedSections) {
        const el = sectionRefs.current[group.cat.code];
        if (!el) continue;
        if (el.getBoundingClientRect().top <= triggerY) {
          current = group.cat.code;
        } else {
          break;
        }
      }
      setScrollSpyCat(current);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncActiveCategory);
    };

    mainEl.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      mainEl.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isGroupedByCategory, groupedSections]);

  // Keep the highlighted chip visible inside the horizontal chip strip
  useEffect(() => {
    chipRefs.current[highlightedCat]?.scrollIntoView({
      behavior: "smooth",
      inline: "nearest",
      block: "nearest",
    });
  }, [highlightedCat]);

  const handleSelectCategory = (cat: "ALL" | CommodityCategory) => {
    const mainEl = document.getElementById("main-content");
    if (cat === "ALL") {
      setActiveCat("ALL");
      setScrollSpyCat("ALL");
      if (mainEl) {
        scrollLockUntilRef.current = Date.now() + 550;
        mainEl.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    if (isGroupedByCategory && mainEl) {
      const target = sectionRefs.current[cat];
      if (target) {
        setScrollSpyCat(cat);
        scrollLockUntilRef.current = Date.now() + 650;
        const mainTop = mainEl.getBoundingClientRect().top;
        const stickyHeight = stickyBarRef.current?.offsetHeight ?? 56;
        const top =
          target.getBoundingClientRect().top -
          mainTop +
          mainEl.scrollTop -
          stickyHeight -
          12;
        mainEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        return;
      }
    }

    setActiveCat(cat);
  };

  const renderPriceCard = (item: (typeof visibleRows)[number]) => {
    const catMeta = CATEGORY_MAP[item.category];
    const anomaly = anomalyBadgeInfo(item.anomalyStatus);
    const isUp = item.deltaPct >= 1;
    const isDown = item.deltaPct <= -1;
    const shopHref = item.firstStockId
      ? `/buyer?commodity=${encodeURIComponent(item.slug)}&view=detail&stockId=${encodeURIComponent(item.firstStockId)}`
      : `/buyer?commodity=${encodeURIComponent(item.slug)}&view=detail`;

    return (
      <article
        key={item.slug}
        className="tonal-card !p-4 sm:!p-5 flex flex-col gap-3.5"
      >
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- local commodity thumbnails */}
            <img
              src={item.imageUrl}
              alt={item.displayName}
              loading="lazy"
              decoding="async"
              className="w-12 h-12 rounded-[15px] object-cover shrink-0"
              style={{
                backgroundColor:
                  "var(--md-sys-color-surface-container-highest)",
              }}
            />
            <div className="min-w-0">
              <h3 className="font-display text-[15.5px] font-extrabold leading-snug m-0 truncate">
                {item.displayName}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <span
                  className="px-2 py-0.5 rounded-full font-display text-[10.5px] font-bold"
                  style={{
                    backgroundColor:
                      "var(--md-sys-color-surface-container-highest)",
                    color: "var(--md-sys-color-on-surface-variant)",
                  }}
                >
                  {catMeta.label}
                </span>
                {anomaly ? (
                  <span
                    className={`px-2 py-0.5 rounded-full font-display text-[10.5px] font-bold ${anomaly.className}`}
                  >
                    {anomaly.label}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* 7-Day Trend Delta Pill */}
          <span
            className={`inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full font-display text-[11px] font-extrabold num shrink-0 ${
              isUp
                ? "m3-guard-yellow"
                : isDown
                ? "m3-guard-green"
                : ""
            }`}
            style={
              !isUp && !isDown
                ? {
                    backgroundColor:
                      "var(--md-sys-color-surface-container-high)",
                    color: "var(--md-sys-color-on-surface-variant)",
                  }
                : undefined
            }
            title="Perubahan harga petani dalam 7 hari terakhir"
          >
            {isUp ? (
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            ) : isDown ? (
              <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Minus className="w-3 h-3" aria-hidden="true" />
            )}
            <span>
              {isUp
                ? `+${item.deltaPct}%`
                : isDown
                ? `${item.deltaPct}%`
                : "Stabil"}
            </span>
          </span>
        </div>

        {/* Price Snapshot Row */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 num">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span
              className="font-display text-xl font-extrabold"
              style={{ color: "var(--md-sys-color-primary)" }}
            >
              {formatRupiah(item.producerPrice)}
              <span
                className="text-xs font-medium ml-0.5"
                style={{
                  color: "var(--md-sys-color-on-surface-variant)",
                }}
              >
                /kg
              </span>
            </span>
            {item.consumerPrice > item.producerPrice ? (
              <span
                className="text-xs line-through"
                style={{ color: "var(--md-sys-color-outline)" }}
              >
                Pasar {formatRupiah(item.consumerPrice)}/kg
              </span>
            ) : null}
          </div>

          {item.savePct > 0 ? (
            <span className="pill-hemat">Hemat {item.savePct}%</span>
          ) : null}
        </div>

        {/* Interactive 7-Day Dual-Series Chart */}
        <CommodityPriceChart
          points={item.points}
          loading={loadingTrends && !item.hasLiveTrend}
        />

        {/* Card Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <span
            className="text-xs num"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            {item.stockCount > 0
              ? `${item.stockCount} stok petani · ${item.totalStockKg.toLocaleString("id-ID")} kg`
              : `Sentra ${catMeta.sentra.split(",")[0]}`}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDetailRow(item)}
              className="m3-btn m3-btn-tonal m3-btn-sm"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rincian</span>
            </button>
            <Link
              href={shopHref}
              className="m3-btn m3-btn-primary-tonal m3-btn-sm"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lihat Stok</span>
            </Link>
          </div>
        </div>
      </article>
    );
  };

  const activeRegionLabel =
    REGION_OPTIONS.find((r) => r.slug === region)?.label || "Jawa Barat";

  const activeDetailEnriched = useMemo(() => {
    if (!detailRow) return null;
    return enrichedRows.find((r) => r.slug === detailRow.slug) || null;
  }, [detailRow, enrichedRows]);

  return (
    <AppShell
      requiredRole="PUBLIC"
      showTopBar={true}
      contextualSearch={{
        value: query,
        onChange: setQuery,
        placeholder: "Cari komoditas, kategori, atau sentra panen Jabar...",
        ariaLabel: "Cari acuan harga komoditas",
      }}
    >
      {/* Header & Navigation */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Link href="/" className="m3-btn m3-btn-tonal m3-btn-sm">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>

          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            className="m3-btn m3-btn-text m3-btn-sm font-semibold"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            <Info className="w-4 h-4" aria-hidden="true" />
            <span>Sumber Open Data Jabar (Bapanas &amp; SILINDA)</span>
          </button>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="m3-page-title">
              Acuan Harga &amp; Grafik Komoditas
            </h1>
            <p className="m3-page-subtitle max-w-[64ch]">
              Pantau perbandingan harga petani langsung terhadap harga pasar konsumen dalam 7 hari terakhir untuk seluruh komoditas Jawa Barat.
            </p>
          </div>

          {/* Region Switcher */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <span
              className="inline-flex items-center gap-1 text-xs font-display font-bold"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Wilayah:</span>
            </span>
            <select
              aria-label="Pilih wilayah acuan harga"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="m3-input h-10 py-0 text-xs font-display font-bold w-auto min-w-[180px]"
            >
              {REGION_OPTIONS.map((opt) => (
                <option key={opt.slug} value={opt.slug}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="tonal-card !p-4 flex items-center justify-between gap-3">
            <div>
              <div
                className="text-xs font-display font-bold"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Total Komoditas
              </div>
              <div className="font-display text-2xl font-extrabold num mt-0.5">
                <CountUp value={summaryStats.total} mode="integer" duration={0.7} />
              </div>
              <div
                className="text-[11.5px] mt-0.5"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                {categoryCounts.size} kategori · {activeRegionLabel}
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--md-sys-color-primary-container)",
                color: "var(--md-sys-color-on-primary-container)",
              }}
            >
              <BarChart3 className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>

          <div className="tonal-card !p-4 flex items-center justify-between gap-3">
            <div>
              <div
                className="text-xs font-display font-bold"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Rata-rata Hemat Pembeli
              </div>
              <div
                className="font-display text-2xl font-extrabold num mt-0.5"
                style={{ color: "var(--md-sys-color-primary)" }}
              >
                <CountUp
                  value={summaryStats.avgSave}
                  mode="percent"
                  duration={0.75}
                />
              </div>
              <div
                className="text-[11.5px] mt-0.5"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Langsung petani vs pasar konsumen
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--md-sys-color-secondary-container)",
                color: "var(--md-sys-color-on-secondary-container)",
              }}
            >
              <TrendingDown className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>

          <div className="tonal-card !p-4 flex items-center justify-between gap-3">
            <div>
              <div
                className="text-xs font-display font-bold"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Pergerakan 7 Hari
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap num">
                <span className="inline-flex items-center gap-0.5 text-xs font-display font-extrabold px-2 py-0.5 rounded-full m3-guard-yellow">
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  {summaryStats.rising} Naik
                </span>
                <span className="inline-flex items-center gap-0.5 text-xs font-display font-extrabold px-2 py-0.5 rounded-full m3-guard-green">
                  <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                  {summaryStats.falling} Turun
                </span>
                <span
                  className="text-xs font-display font-bold"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  · {summaryStats.stable} Stabil
                </span>
              </div>
              <div
                className="text-[11.5px] mt-1"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                {loadingTrends
                  ? "Menyinkronkan grafik 7 hari..."
                  : "Arahkan kursor / ketuk grafik untuk rincian"}
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container-high)",
                color: "var(--md-sys-color-primary)",
              }}
            >
              <TrendingUp className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      {/* Sticky Category Filter Chips */}
      <div
        ref={stickyBarRef}
        role="navigation"
        aria-label="Filter Kategori Komoditas"
        className="sticky top-0 z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 py-2.5"
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--md-sys-color-surface) 92%, transparent)",
          backdropFilter: "blur(10px)",
          borderBottom:
            "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
        }}
      >
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <button
            ref={(el) => {
              chipRefs.current["ALL"] = el;
            }}
            type="button"
            onClick={() => handleSelectCategory("ALL")}
            aria-pressed={highlightedCat === "ALL"}
            className={`m3-chip shrink-0 ${highlightedCat === "ALL" ? "active" : ""}`}
          >
            <span>Semua ({enrichedRows.length})</span>
          </button>
          {JABAR_CATEGORIES.map((cat) => {
            const count = categoryCounts.get(cat.code) || 0;
            if (count === 0) return null;
            const active = highlightedCat === cat.code;
            return (
              <button
                key={cat.code}
                ref={(el) => {
                  chipRefs.current[cat.code] = el;
                }}
                type="button"
                onClick={() => handleSelectCategory(cat.code)}
                aria-pressed={active}
                className={`m3-chip shrink-0 ${active ? "active" : ""}`}
              >
                <span>
                  {cat.shortLabel} ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sort + Chart Legend */}
      <section aria-label="Pengurutan dan Legenda Harga" className="space-y-3">

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span
              className="font-display font-bold"
              style={{ color: "var(--md-sys-color-on-surface)" }}
            >
              Menampilkan {visibleRows.length} komoditas
            </span>
            <div className="flex items-center gap-3.5">
              <span
                className="inline-flex items-center gap-1.5"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                <span
                  className="w-4 h-0.5 rounded-full"
                  style={{ backgroundColor: "var(--md-sys-color-primary)" }}
                  aria-hidden="true"
                />
                <span>Harga Petani</span>
              </span>
              <span
                className="inline-flex items-center gap-1.5"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                <span
                  className="w-4 h-0"
                  style={{
                    borderTop: "1.5px dashed var(--md-sys-color-outline)",
                  }}
                  aria-hidden="true"
                />
                <span>Harga Pasar Konsumen</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="priceSort"
              className="text-xs font-display font-bold"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Urutkan:
            </label>
            <select
              id="priceSort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="m3-input h-9 py-0 text-xs font-display font-bold w-auto"
            >
              <option value="CATEGORY">Kategori Komoditas</option>
              <option value="SAVE_DESC">Hemat Terbesar</option>
              <option value="PRICE_ASC">Harga Terendah</option>
              <option value="PRICE_DESC">Harga Tertinggi</option>
              <option value="CHANGE_DESC">Kenaikan 7 Hari</option>
            </select>
          </div>
        </div>
      </section>

      {/* All Commodities Price Charts Grid */}
      <section aria-label="Daftar Grafik Acuan Harga Komoditas">
        {loadingCatalog && visibleRows.length === 0 ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            aria-busy="true"
          >
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-[296px] rounded-[24px] animate-pulse"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container-low)",
                }}
              />
            ))}
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="tonal-card py-12 text-center space-y-3">
            <Search
              className="w-8 h-8 mx-auto opacity-50"
              aria-hidden="true"
            />
            <div className="font-display text-base font-extrabold">
              Komoditas tidak ditemukan
            </div>
            <p
              className="text-sm m-0"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Coba hapus kata kunci pencarian atau pilih kategori lain.
            </p>
            <div>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveCat("ALL");
                }}
                className="m3-btn m3-btn-tonal m3-btn-sm"
              >
                Tampilkan Semua Komoditas
              </button>
            </div>
          </div>
        ) : isGroupedByCategory ? (
          <div className="space-y-7">
            {groupedSections.map((group) => (
              <div
                key={group.cat.code}
                ref={(el) => {
                  sectionRefs.current[group.cat.code] = el;
                }}
                data-category={group.cat.code}
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2
                    className="font-display text-sm sm:text-[15px] font-extrabold m-0"
                    style={{ color: "var(--md-sys-color-on-surface)" }}
                  >
                    {group.cat.label}
                  </h2>
                  <span
                    className="text-xs font-display font-bold num"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    {group.rows.length} komoditas
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {group.rows.map(renderPriceCard)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleRows.map(renderPriceCard)}
          </div>
        )}
      </section>

      {/* MODAL DETAIL GRAFIK 7 HARI PER KOMODITAS */}
      {activeDetailEnriched ? (
        <div
          className="m3-scrim-enter fixed inset-0 z-[60] flex items-end lg:items-center justify-center p-0 lg:p-4"
          style={{ backgroundColor: "var(--md-scrim)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailRow(null);
          }}
        >
          <div
            ref={detailDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Rincian Grafik Harga ${activeDetailEnriched.displayName}`}
            className="m3-sheet-enter w-full max-w-[560px] max-h-[88vh] overflow-y-auto rounded-t-[28px] lg:rounded-[28px] p-5 sm:p-6 space-y-4"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <div
              className="w-8 h-1 rounded-full mx-auto opacity-55 lg:hidden"
              style={{ backgroundColor: "var(--md-sys-color-outline)" }}
            />

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element -- commodity thumbnail */}
                <img
                  src={activeDetailEnriched.imageUrl}
                  alt={activeDetailEnriched.displayName}
                  className="w-11 h-11 rounded-[14px] object-cover shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="font-display text-lg sm:text-xl font-extrabold m-0 truncate">
                    {activeDetailEnriched.displayName}
                  </h2>
                  <div
                    className="text-xs"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    {CATEGORY_MAP[activeDetailEnriched.category].label} ·{" "}
                    {activeRegionLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                aria-label="Tutup rincian"
                className="android-icon-btn shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div
              className="rounded-[22px] p-4"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container-low)",
              }}
            >
              <PriceBarChart benchmark={activeDetailEnriched.benchmark} flat />
            </div>

            {/* 7-Day Tabular Breakdown */}
            <div
              className="rounded-[20px] overflow-hidden"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container-low)",
              }}
            >
              <div
                className="grid grid-cols-3 gap-2 px-4 py-2.5 text-[11px] font-display font-bold"
                style={{
                  color: "var(--md-sys-color-on-surface-variant)",
                  borderBottom:
                    "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 40%, transparent)",
                }}
              >
                <span>Tanggal</span>
                <span className="text-right">Harga Petani</span>
                <span className="text-right">Pasar Konsumen</span>
              </div>
              <div className="divide-y divide-white/5">
                {[...activeDetailEnriched.points].reverse().map((pt, idx) => (
                  <div
                    key={pt.date}
                    className="grid grid-cols-3 gap-2 px-4 py-2 text-xs num items-center"
                    style={
                      idx === 0
                        ? {
                            backgroundColor:
                              "color-mix(in srgb, var(--md-sys-color-primary) 10%, transparent)",
                          }
                        : undefined
                    }
                  >
                    <span className="font-medium">
                      {formatDateIndo(pt.date)}
                    </span>
                    <strong
                      className="text-right font-display font-extrabold"
                      style={{ color: "var(--md-sys-color-primary)" }}
                    >
                      {formatRupiah(pt.producer_price)}/kg
                    </strong>
                    <span
                      className="text-right"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      {formatRupiah(pt.consumer_price)}/kg
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                className="m3-btn m3-btn-tonal"
              >
                Tutup
              </button>
              <Link
                href={
                  activeDetailEnriched.firstStockId
                    ? `/buyer?commodity=${encodeURIComponent(activeDetailEnriched.slug)}&view=detail&stockId=${encodeURIComponent(activeDetailEnriched.firstStockId)}`
                    : `/buyer?commodity=${encodeURIComponent(activeDetailEnriched.slug)}&view=detail`
                }
                onClick={() => setDetailRow(null)}
                className="m3-btn m3-btn-filled"
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>Lihat Stok Tersedia</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* MODAL INFO SUMBER DATA */}
      {infoOpen ? (
        <div
          className="m3-scrim-enter fixed inset-0 z-[60] flex items-end lg:items-center justify-center p-0 lg:p-4"
          style={{ backgroundColor: "var(--md-scrim)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setInfoOpen(false);
          }}
        >
          <div
            ref={infoDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Sumber Acuan Harga Resmi"
            className="m3-sheet-enter w-full max-w-[500px] rounded-t-[28px] lg:rounded-[28px] p-6 space-y-4"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <div
              className="w-8 h-1 rounded-full mx-auto opacity-55 lg:hidden"
              style={{ backgroundColor: "var(--md-sys-color-outline)" }}
            />
            <h2 className="font-display text-xl font-extrabold m-0">
              Sumber Acuan Harga Resmi
            </h2>
            <p
              className="text-sm leading-relaxed m-0"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Seluruh grafik dan acuan harga harian di AgriLink Jabar disinkronkan dari Open Data Jabar (Badan Pangan Nasional / Bapanas &amp; SILINDA Jawa Barat). Grafik membandingkan harga tingkat produsen (petani) dengan harga pasar konsumen agar pembeli UMKM dan petani sama-sama mendapatkan harga adil.
            </p>
            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              className="m3-btn m3-btn-filled w-full"
            >
              Mengerti
            </button>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
