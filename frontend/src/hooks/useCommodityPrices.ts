"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { publicApi, resolveMediaUrl } from "@/lib/api";
import {
  CATEGORY_MAP,
  JABAR_CATEGORIES,
  inferCommodityCategory,
  isValidCategory,
  normalizeSlug,
  type MarketplaceProduct,
} from "@/lib/marketplace";
import {
  PRERENDER_FALLBACK_DATES,
  REGION_OPTIONS,
  buildFallbackTrend,
  calcTrendDeltaPct,
  type CommodityPriceRow,
  type EnrichedPriceRow,
} from "@/lib/priceHelpers";
import type {
  Commodity,
  CommodityCategory,
  LatestBenchmarkSummary,
  MarketBenchmark,
} from "@/types/api";

export function useCommodityPrices(
  region: string,
  commodities: Commodity[],
  benchmarks: LatestBenchmarkSummary[],
  products: MarketplaceProduct[]
) {
  const [regionBenchmarks, setRegionBenchmarks] = useState<Record<string, LatestBenchmarkSummary[]>>({});
  const [trendMap, setTrendMap] = useState<Record<string, MarketBenchmark>>({});
  const [loadingTrends, setLoadingTrends] = useState(false);
  const [todayIso, setTodayIso] = useState("");
  const [clientDates, setClientDates] = useState<string[]>(PRERENDER_FALLBACK_DATES);

  const regionBenchmarksRef = useRef<Record<string, LatestBenchmarkSummary[]>>({});
  const trendMapRef = useRef<Record<string, MarketBenchmark>>({});

  useEffect(() => {
    Promise.resolve().then(() => {
      const now = new Date();
      const dates = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now);
        d.setDate(now.getDate() - (6 - i));
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      });
      setTodayIso(now.toISOString());
      setClientDates(dates);
    });
  }, []);

  useEffect(() => {
    if ((region === "jawa_barat" && benchmarks.length > 0) || regionBenchmarksRef.current[region]) return;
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

  const activeBenchmarks = useMemo(
    () => (region !== "jawa_barat" && regionBenchmarks[region]?.length ? regionBenchmarks[region] : benchmarks),
    [region, regionBenchmarks, benchmarks]
  );

  const allRows = useMemo<CommodityPriceRow[]>(() => {
    const rowMap = new Map<string, CommodityPriceRow>();
    const stockStats = new Map<
      string,
      { count: number; totalKg: number; minPrice: number; marketPrice: number; img: string; name: string; short: string; cat: CommodityCategory; firstStockId?: string }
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
        if (p.market > ex.marketPrice) ex.marketPrice = p.market;
      }
    }

    const benchBySlug = new Map<string, LatestBenchmarkSummary>();
    for (const b of activeBenchmarks) benchBySlug.set(normalizeSlug(b.commodity_slug || b.commodity), b);

    for (const c of commodities) {
      const slug = normalizeSlug(c.commodity_slug || c.display_name);
      const st = stockStats.get(slug);
      const bm = benchBySlug.get(slug);
      const cat: CommodityCategory = isValidCategory(c.category) ? c.category : st?.cat || inferCommodityCategory(slug);
      const prodPrice = bm?.producer_price_per_kg || st?.minPrice || 0;
      const consPrice = bm?.consumer_price_per_kg || st?.marketPrice || Math.round((prodPrice * 1.3) / 100) * 100;
      rowMap.set(slug, {
        slug,
        displayName: c.display_name || st?.name || slug,
        shortName: c.short_name || st?.short || c.display_name || slug,
        category: cat,
        imageUrl: resolveMediaUrl(c.image_url) || st?.img || CATEGORY_MAP[cat].img,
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

    const catOrder = new Map<CommodityCategory, number>(JABAR_CATEGORIES.map((c, idx) => [c.code, idx]));
    return Array.from(rowMap.values())
      .filter((r) => r.producerPrice > 0)
      .sort((a, b) => {
        const ca = catOrder.get(a.category) ?? 99;
        const cb = catOrder.get(b.category) ?? 99;
        return ca !== cb ? ca - cb : a.displayName.localeCompare(b.displayName, "id");
      });
  }, [commodities, activeBenchmarks, products, todayIso]);

  useEffect(() => {
    if (allRows.length === 0) return;
    const missing = allRows.filter((r) => !trendMapRef.current[`${region}:${r.slug}`]);
    if (missing.length === 0) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingTrends(true);
    });
    (async () => {
      for (let i = 0; i < missing.length; i += 6) {
        if (!active) break;
        const results = await Promise.all(
          missing.slice(i, i + 6).map((row) =>
            publicApi.benchmark(row.slug, region).then((res) => ({ slug: row.slug, data: res.data })).catch(() => null)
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
        if (Object.keys(updates).length > 0) setTrendMap((prev) => ({ ...prev, ...updates }));
      }
      if (active) setLoadingTrends(false);
    })();
    return () => {
      active = false;
    };
  }, [allRows, region]);

  const enrichedRows = useMemo<EnrichedPriceRow[]>(() => {
    const regionLabel = REGION_OPTIONS.find((r) => r.slug === region)?.label || "Jawa Barat";
    return allRows.map((row) => {
      const liveBm = trendMap[`${region}:${row.slug}`] || null;
      const producerPrice = liveBm?.producer_price_per_kg || row.producerPrice;
      const consumerPrice = liveBm?.consumer_price_per_kg || row.consumerPrice;
      const points = liveBm?.price_trend_7d?.length
        ? liveBm.price_trend_7d.slice(-7)
        : buildFallbackTrend(row.slug, producerPrice, consumerPrice, clientDates);
      const savePct = consumerPrice > producerPrice && consumerPrice > 0 ? Math.round(((consumerPrice - producerPrice) / consumerPrice) * 100) : 0;
      return {
        ...row,
        producerPrice,
        consumerPrice,
        anomalyStatus: liveBm?.anomaly_status || row.anomalyStatus,
        lastUpdated: liveBm?.last_updated || row.lastUpdated,
        points,
        savePct,
        deltaPct: calcTrendDeltaPct(points),
        hasLiveTrend: Boolean(liveBm?.price_trend_7d?.length),
        benchmark: liveBm || {
          commodity: row.displayName,
          region: regionLabel,
          producer_price_per_kg: producerPrice,
          consumer_price_per_kg: consumerPrice,
          anomaly_status: row.anomalyStatus,
          source: row.source,
          last_updated: row.lastUpdated,
          price_trend_7d: points,
        },
      };
    });
  }, [allRows, trendMap, region, clientDates]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<CommodityCategory, number>();
    for (const r of enrichedRows) counts.set(r.category, (counts.get(r.category) || 0) + 1);
    return counts;
  }, [enrichedRows]);

  const summaryStats = useMemo(() => {
    const total = enrichedRows.length;
    const avgSave = total > 0 ? Math.round(enrichedRows.reduce((acc, r) => acc + r.savePct, 0) / total) : 0;
    let rising = 0;
    let falling = 0;
    for (const r of enrichedRows) {
      if (r.deltaPct >= 1) rising += 1;
      else if (r.deltaPct <= -1) falling += 1;
    }
    return { total, avgSave, rising, falling, stable: Math.max(0, total - rising - falling) };
  }, [enrichedRows]);

  return { enrichedRows, categoryCounts, summaryStats, loadingTrends };
}
