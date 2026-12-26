import { calcSavePct, type CategoryMeta, type MarketplaceProduct } from "@/lib/marketplace";

export function pickRandomCategories(list: CategoryMeta[], count = 5): CategoryMeta[] {
  const pool = [...list];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/**
 * Picks diverse recommended listings prioritizing distinct commodities first,
 * ranked by savings vs market and distance.
 */
export function pickDiverseProducts(list: MarketplaceProduct[], limit = 6): MarketplaceProduct[] {
  if (list.length <= limit) return list;

  const scored = [...list].sort((a, b) => {
    const scoreA = calcSavePct(a) * 2 - a.distKm * 0.6 + (a.harvestKey === "TODAY" ? 8 : 0);
    const scoreB = calcSavePct(b) * 2 - b.distKm * 0.6 + (b.harvestKey === "TODAY" ? 8 : 0);
    return scoreB - scoreA;
  });

  const picked: MarketplaceProduct[] = [];
  const seenKeys = new Set<string>();
  const seenSlugs = new Set<string>();

  for (const item of scored) {
    if (picked.length >= limit) break;
    if (!seenSlugs.has(item.slug)) {
      seenSlugs.add(item.slug);
      seenKeys.add(item.stockId || item.slug);
      picked.push(item);
    }
  }

  for (const item of scored) {
    if (picked.length >= limit) break;
    const key = item.stockId || item.slug;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      picked.push(item);
    }
  }

  return picked;
}
