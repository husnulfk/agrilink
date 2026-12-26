import type { CommodityCategory, MarketBenchmark, PriceTrendPoint } from "@/types/api";

export type SortMode = "CATEGORY" | "SAVE_DESC" | "PRICE_ASC" | "PRICE_DESC" | "CHANGE_DESC";

export const REGION_OPTIONS = [
  { slug: "jawa_barat", label: "Jawa Barat" },
  { slug: "kabupaten_bandung_barat", label: "Kab. Bandung Barat" },
  { slug: "kabupaten_bogor", label: "Kab. Bogor" },
  { slug: "kota_bogor", label: "Kota Bogor" },
];

export interface CommodityPriceRow {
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

export interface EnrichedPriceRow extends CommodityPriceRow {
  points: PriceTrendPoint[];
  savePct: number;
  deltaPct: number;
  hasLiveTrend: boolean;
  benchmark: MarketBenchmark;
}

export const PRERENDER_FALLBACK_DATES = [
  "2026-01-01",
  "2026-01-02",
  "2026-01-03",
  "2026-01-04",
  "2026-01-05",
  "2026-01-06",
  "2026-01-07",
];

export function buildFallbackTrend(
  slug: string,
  producerPrice: number,
  consumerPrice: number,
  clientDates: string[]
): PriceTrendPoint[] {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) hash = (hash * 31 + slug.charCodeAt(i)) % 997;
  const factors = [0.955, 0.968, 0.974, 0.97, 0.985, 0.992, 1.0];
  const shift = ((hash % 5) - 2) * 0.008;
  const dates = clientDates.length === 7 ? clientDates : PRERENDER_FALLBACK_DATES;
  return dates.map((date, i) => {
    const f = i === 6 ? 1 : Math.max(0.88, factors[i] + shift * (1 - i / 6));
    const pVal = Math.max(1000, Math.round((producerPrice * f) / 100) * 100);
    const cVal = consumerPrice > 0 ? Math.max(pVal, Math.round((consumerPrice * f) / 100) * 100) : Math.round((pVal * 1.32) / 100) * 100;
    return { date, producer_price: pVal, consumer_price: cVal };
  });
}

export function calcTrendDeltaPct(points: PriceTrendPoint[]): number {
  if (points.length < 2) return 0;
  const first = points[0].producer_price;
  const last = points[points.length - 1].producer_price;
  return first <= 0 ? 0 : Number((((last - first) / first) * 100).toFixed(1));
}

export function anomalyBadgeInfo(status: string): { label: string; className: string } | null {
  const s = (status || "").toUpperCase();
  if (s === "SPIKE") return { label: "Lonjakan", className: "m3-guard-red" };
  if (s === "WATCH") return { label: "Fluktuatif", className: "m3-guard-yellow" };
  if (s === "DROP") return { label: "Turun Tajam", className: "m3-guard-green" };
  return null;
}
