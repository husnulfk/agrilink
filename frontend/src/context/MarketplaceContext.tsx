"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/context/AuthContext";
import {
  authApi,
  buyerApi,
  chatApi,
  farmerApi,
  publicApi,
  resolveMediaUrl,
} from "@/lib/api";
import {
  DELIVERY_NOTE_PRESETS,
  SAVED_ADDRESSES,
  buildCatalogProducts,
  inferCommodityCategory,
  isValidCategory,
  normalizeSlug,
  type CartItem,
  type ChatThread,
  type FarmerProfileInfo,
  type MarketplaceProduct,
  type OrderLocalMeta,
  type ProductOverride,
  type ProductReview,
} from "@/lib/marketplace";
import type {
  CartSummaryAPI,
  ChatThreadAPI,
  Commodity,
  LatestBenchmarkSummary,
  MarketplaceProductAPI,
} from "@/types/api";

const CART_KEY = "agrilink_m3_cart_v2";
const CHATS_KEY = "agrilink_m3_chats_v1";
const OVERRIDES_KEY = "agrilink_m3_product_overrides_v1";
const REVIEWS_KEY = "agrilink_m3_reviews_v1";
const ORDER_META_KEY = "agrilink_m3_order_meta_v1";
const FARM_PROFILE_KEY = "agrilink_m3_farm_profile_v1";
const BANK_ACCOUNT_KEY = "agrilink_m3_bank_account_v1";

const LEGACY_UNSCOPED_KEYS = [
  CART_KEY,
  CHATS_KEY,
  OVERRIDES_KEY,
  REVIEWS_KEY,
  ORDER_META_KEY,
  FARM_PROFILE_KEY,
  BANK_ACCOUNT_KEY,
];

const DEFAULT_BANK = "";

function scopedKey(base: string, userId?: string | null): string {
  return userId ? `${base}_${userId}` : `${base}_guest`;
}

function isLocalOnlyChatId(chatId: string): boolean {
  return (
    chatId === "chat_1" ||
    chatId === "chat_2" ||
    chatId.startsWith("chat_local_")
  );
}

interface MarketplaceContextValue {
  commodities: Commodity[];
  products: MarketplaceProduct[];
  farmers: Record<string, FarmerProfileInfo>;
  benchmarks: LatestBenchmarkSummary[];
  loadingCatalog: boolean;
  isLiveApi: boolean;
  refreshCatalog: () => Promise<void>;
  searchQuery: string;
  setSearchQuery: (q: string) => void;

  // Delivery preferences
  deliveryAddress: string;
  setDeliveryAddress: (addr: string) => void;
  deliveryNote: string;
  setDeliveryNote: (note: string) => void;

  // Cart (grouped by farmer + checkbox selection)
  cart: CartItem[];
  refreshCart: () => Promise<void>;
  addToCart: (slug: string, kg: number, bid: number, stockId?: string) => void;
  addBatchToCart: (
    entries: { slug: string; kg: number; bid: number; stockId?: string; name?: string }[],
    options?: { uncheckOthers?: boolean; replaceExistingQty?: boolean }
  ) => Promise<{ addedCount: number; failedItems: { name: string; reason: string }[] }>;
  toggleCartItem: (slug: string, stockId?: string) => void;
  toggleCartAll: () => void;
  toggleFarmerCart: (farmerId: string) => void;
  removeSelectedCart: () => Promise<number>;
  updateCartQty: (slug: string, delta: number, minOrder: number, stockId?: string) => void;
  removeCartItem: (slug: string, stockId?: string) => void;
  clearCart: () => void;

  // Order metadata & Buyer reviews
  orderMeta: Record<string, OrderLocalMeta>;
  saveOrderMeta: (orderId: string, meta: OrderLocalMeta) => void;
  submitProductReview: (opts: {
    orderId: string;
    slug: string;
    stockId?: string;
    buyerName: string;
    rating: number;
    text: string;
  }) => Promise<void>;

  // Farmer overrides, profile & payout bank account
  productOverrides: Record<string, ProductOverride>;
  saveProductOverride: (slug: string, override: ProductOverride) => void;
  saveFarmProfileOverride: (
    farmerId: string,
    patch: Partial<Pick<FarmerProfileInfo, "bio" | "harvestWindow" | "facility">>
  ) => Promise<void>;
  bankAccount: string;
  saveBankAccount: (next: string) => Promise<void>;

  // Chat
  chats: ChatThread[];
  activeChatId: string;
  setActiveChatId: (id: string) => void;
  refreshChats: () => Promise<void>;
  loadThreadMessages: (chatId: string) => Promise<void>;
  openOrCreateChat: (opts: {
    slug: string;
    stockId?: string;
    orderId?: string;
    txId?: string;
    qtyKg?: number;
    buyerName?: string;
    buyerId?: string;
    buyerArea?: string;
    farmerId?: string;
    farmerName?: string;
    farmerArea?: string;
  }) => Promise<string>;
  sendChatMessage: (
    chatId: string,
    from: "BUYER" | "FARMER",
    text: string
  ) => Promise<void>;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function formatTimeHHMM(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return "Baru saja";
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

function mapApiThread(t: ChatThreadAPI): ChatThread {
  return {
    id: t.chat_id,
    txId: t.invoice_number || (t.order_id ? t.order_id.toUpperCase() : "DISKUSI"),
    orderId: t.order_id,
    stockId: t.stock_id,
    slug: normalizeSlug(t.commodity_slug || t.commodity_name),
    qtyKg: t.qty_kg || 0,
    buyerName: t.buyer_name || "Buyer AgriLink",
    buyerId: t.buyer_id,
    buyerArea: t.buyer_area || "Jawa Barat",
    farmerId: t.farmer_id,
    farmerName: t.farmer_name || "Mitra Petani",
    farmerArea: t.farmer_area || "Jawa Barat",
    messages: (t.messages || []).map((m) => ({
      from: m.sender_role === "FARMER" ? "FARMER" : "BUYER",
      time: formatTimeHHMM(m.created_at),
      text: m.text,
    })),
  };
}

function mapApiCart(summary: CartSummaryAPI): CartItem[] {
  return (summary.items || []).map((ci) => ({
    itemId: ci.item_id,
    stockId: ci.stock_id,
    slug: normalizeSlug(ci.commodity_slug),
    kg: ci.quantity_kg,
    bid: ci.bid_price_per_kg,
    checked: typeof ci.checked === "boolean" ? ci.checked : true,
  }));
}

function mergeMarketplaceProducts(
  commodities: Commodity[],
  benchmarks: LatestBenchmarkSummary[],
  liveProducts: MarketplaceProductAPI[],
  productOverrides: Record<string, ProductOverride>,
  extraReviews: Record<string, ProductReview[]>
): MarketplaceProduct[] {
  const baseList = buildCatalogProducts(commodities, benchmarks, productOverrides);
  const baseBySlug = new Map(baseList.map((p) => [p.slug, p]));

  // Map every live stock listing independently so multi-farmer offers never collide by slug.
  const mergedList =
    liveProducts.length > 0
      ? liveProducts.map((lp) => {
          const slug = normalizeSlug(lp.commodity_slug);
          const fallback = baseBySlug.get(slug) || baseList[0];
          const ov = productOverrides[slug];
          return {
            ...fallback,
            stockId: lp.stock_id,
            slug,
            name: lp.name || ov?.name || fallback?.name || lp.commodity,
            short: lp.short_name || fallback?.short || lp.commodity,
            promptName: lp.commodity || fallback?.promptName || lp.name,
            cat: isValidCategory(lp.category)
              ? lp.category
              : fallback?.cat || inferCommodityCategory(slug),
            harvestKey: (lp.harvest_key || fallback?.harvestKey || "TODAY") as
              | "TODAY"
              | "TOMORROW"
              | "NEXT3",
            harvestLabel:
              lp.harvest_label || fallback?.harvestLabel || "Panen Hari Ini",
            harvestDateText: lp.harvest_date || fallback?.harvestDateText || "",
            storage:
              lp.storage_method === "COLD_STORAGE"
                ? "Ruang Pendingin"
                : lp.storage_method === "VENTILATED_SHADE"
                ? "Teduh Berventilasi"
                : "Suhu Ruang",
            qualityGrade: lp.quality_grade || "GRADE_A",
            price: lp.price_per_kg || ov?.price || fallback?.price || 0,
            market: lp.market_price_per_kg || fallback?.market || 0,
            stockKg: lp.available_volume_kg,
            minOrder: lp.min_order_kg || fallback?.minOrder || 10,
            origin: lp.origin || fallback?.origin || "Jawa Barat",
            lat: typeof lp.lat === "number" && lp.lat !== 0 ? lp.lat : fallback?.lat,
            lng: typeof lp.lng === "number" && lp.lng !== 0 ? lp.lng : fallback?.lng,
            distKm:
              typeof lp.dist_km === "number" && lp.dist_km > 0 ? lp.dist_km : 0,
            description:
              lp.description || ov?.description || fallback?.description || "",
            img:
              resolveMediaUrl(lp.image_url) ||
              resolveMediaUrl(ov?.img) ||
              fallback?.img ||
              "/images/produce-crates.webp",
            farmerId: lp.farmer_id || fallback?.farmerId || "frm_kbb_014",
            farmerName: lp.farmer_name || fallback?.farmerName || "Petani Mitra",
            farmerRating: lp.farmer_rating || fallback?.farmerRating || 4.9,
            farmerDeals: lp.farmer_deals || fallback?.farmerDeals || 0,
            shelfLifeDays:
              lp.base_shelf_life_days || fallback?.shelfLifeDays || 7,
          };
        })
      : baseList;

  return mergedList.map((p) => {
    const added = extraReviews[p.slug] || [];
    if (added.length === 0) return p;
    const allReviews = [...added, ...p.reviews];
    const avg =
      allReviews.reduce((s, r) => s + r.rating, 0) /
      Math.max(1, allReviews.length);
    return {
      ...p,
      reviews: allReviews,
      farmerRating: Number(avg.toFixed(1)),
    };
  });
}

function useCatalogProducts(
  commodities: Commodity[],
  benchmarks: LatestBenchmarkSummary[],
  liveProducts: MarketplaceProductAPI[],
  productOverrides: Record<string, ProductOverride>,
  extraReviews: Record<string, ProductReview[]>
): MarketplaceProduct[] {
  return useMemo(
    () =>
      mergeMarketplaceProducts(
        commodities,
        benchmarks,
        liveProducts,
        productOverrides,
        extraReviews
      ),
    [commodities, benchmarks, liveProducts, productOverrides, extraReviews]
  );
}

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [benchmarks, setBenchmarks] = useState<LatestBenchmarkSummary[]>([]);
  const [liveProducts, setLiveProducts] = useState<MarketplaceProductAPI[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [isLiveApi, setIsLiveApi] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [deliveryAddress, setDeliveryAddress] = useState(SAVED_ADDRESSES[0]);
  const [deliveryNote, setDeliveryNote] = useState(DELIVERY_NOTE_PRESETS[0]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [activeChatId, setActiveChatId] = useState<string>("");
  const [productOverrides, setProductOverrides] = useState<Record<string, ProductOverride>>({});
  const [extraReviews, setExtraReviews] = useState<Record<string, ProductReview[]>>({});
  const [orderMeta, setOrderMeta] = useState<Record<string, OrderLocalMeta>>({});
  const [farmOverrides, setFarmOverrides] = useState<
    Record<string, Partial<FarmerProfileInfo>>
  >({});
  const [bankAccount, setBankAccount] = useState<string>(DEFAULT_BANK);

  const uid = user?.user_id || null;
  const userCartKey = scopedKey(CART_KEY, uid);
  const userChatsKey = scopedKey(CHATS_KEY, uid);
  const userOverridesKey = scopedKey(OVERRIDES_KEY, uid);
  const userReviewsKey = scopedKey(REVIEWS_KEY, uid);
  const userOrderMetaKey = scopedKey(ORDER_META_KEY, uid);
  const userFarmProfileKey = scopedKey(FARM_PROFILE_KEY, uid);
  const userBankKey = scopedKey(BANK_ACCOUNT_KEY, uid);

  // Hydrate strictly user-scoped caches and purge legacy unscoped keys so accounts never leak
  useEffect(() => {
    Promise.resolve().then(() => {
      if (typeof window !== "undefined") {
        try {
          LEGACY_UNSCOPED_KEYS.forEach((k) => localStorage.removeItem(k));
        } catch {
          // Ignore storage errors
        }
      }

      if (!user) {
        const guestCart = safeReadJson<CartItem[]>(scopedKey(CART_KEY, null), []).map(
          (c) => ({
            ...c,
            checked: typeof c.checked === "boolean" ? c.checked : true,
          })
        );
        setCart(guestCart);
        setChats([]);
        setActiveChatId("");
        setProductOverrides({});
        setExtraReviews({});
        setOrderMeta({});
        setFarmOverrides({});
        setBankAccount(DEFAULT_BANK);
        setDeliveryAddress(SAVED_ADDRESSES[0]);
        setDeliveryNote(DELIVERY_NOTE_PRESETS[0]);
        return;
      }

      const savedCart =
        user.role === "BUYER"
          ? safeReadJson<CartItem[]>(scopedKey(CART_KEY, user.user_id), []).map((c) => ({
              ...c,
              checked: typeof c.checked === "boolean" ? c.checked : true,
            }))
          : [];
      const savedChats = safeReadJson<ChatThread[]>(
        scopedKey(CHATS_KEY, user.user_id),
        []
      );
      const savedOv = safeReadJson<Record<string, ProductOverride>>(
        scopedKey(OVERRIDES_KEY, user.user_id),
        {}
      );
      const savedRev = safeReadJson<Record<string, ProductReview[]>>(
        scopedKey(REVIEWS_KEY, user.user_id),
        {}
      );
      const savedMeta = safeReadJson<Record<string, OrderLocalMeta>>(
        scopedKey(ORDER_META_KEY, user.user_id),
        {}
      );
      const savedFarm = safeReadJson<Record<string, Partial<FarmerProfileInfo>>>(
        scopedKey(FARM_PROFILE_KEY, user.user_id),
        {}
      );
      const savedBank =
        typeof window !== "undefined"
          ? localStorage.getItem(scopedKey(BANK_ACCOUNT_KEY, user.user_id))
          : null;

      setCart(savedCart);
      setChats(savedChats);
      setActiveChatId(savedChats.length > 0 ? savedChats[0].id : "");
      setProductOverrides(savedOv);
      setExtraReviews(savedRev);
      setOrderMeta(savedMeta);
      setFarmOverrides(savedFarm);
      setBankAccount(user.bank_account || savedBank || DEFAULT_BANK);
      setDeliveryAddress(user.default_delivery_address || SAVED_ADDRESSES[0]);
      setDeliveryNote(user.default_delivery_note || DELIVERY_NOTE_PRESETS[0]);
    });
  }, [user]);

  const userLat = user?.lat;
  const userLng = user?.lng;
  const userRole = user?.role;

  const refreshCatalog = useCallback(async () => {
    const productParams: Parameters<typeof publicApi.products>[0] = {
      limit: 250,
      max_dist_km: 9999,
    };
    if (userLat && userLng) {
      productParams.lat = userLat;
      productParams.lng = userLng;
    } else if (userRole === "BUYER" || !userRole) {
      // Default to Coblong, Kota Bandung when guest/unset
      productParams.lat = -6.8915;
      productParams.lng = 107.6107;
    }
    const [cRes, bRes, pRes] = await Promise.all([
      publicApi.commodities().catch(() => null),
      publicApi.benchmarks("jawa_barat").catch(() => null),
      publicApi.products(productParams).catch(() => null),
    ]);
    if (cRes?.data?.length) {
      setCommodities(cRes.data);
      setIsLiveApi(true);
    }
    if (bRes?.data?.length) {
      setBenchmarks(bRes.data);
      setIsLiveApi(true);
    }
    if (pRes?.data?.length) {
      setLiveProducts(pRes.data);
      setIsLiveApi(true);
    }
    setLoadingCatalog(false);
  }, [userLat, userLng, userRole]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void refreshCatalog();
    });
    return () => {
      active = false;
    };
  }, [refreshCatalog]);

  const refreshCart = useCallback(async () => {
    if (!user || user.role !== "BUYER") return;
    try {
      const res = await buyerApi.getCart();
      const mapped = mapApiCart(res.data);
      setCart(mapped);
      safeWriteJson(userCartKey, mapped);
    } catch {
      // Keep cached cart when offline
    }
  }, [user, userCartKey]);

  useEffect(() => {
    if (user?.role === "BUYER") {
      Promise.resolve().then(() => void refreshCart());
    }
  }, [user, refreshCart]);

  const refreshChats = useCallback(async () => {
    if (!user) return;
    try {
      const res = await chatApi.listThreads();
      const apiThreads = res.data || [];
      const mapped = apiThreads.map(mapApiThread);
      setChats(mapped);
      setActiveChatId((prev) =>
        mapped.length === 0
          ? ""
          : mapped.some((t) => t.id === prev)
          ? prev
          : mapped[0].id
      );
      safeWriteJson(userChatsKey, mapped);
    } catch {
      // Keep cached chats when offline
    }
  }, [user, userChatsKey]);

  useEffect(() => {
    if (user) {
      Promise.resolve().then(() => void refreshChats());
    }
  }, [user, refreshChats]);

  const loadThreadMessages = useCallback(
    async (chatId: string) => {
      if (!user || !chatId || isLocalOnlyChatId(chatId)) {
        return;
      }
      try {
        const res = await chatApi.listMessages(chatId);
        const mapped = mapApiThread(res.data);
        setChats((prev) => {
          const exists = prev.some((c) => c.id === mapped.id);
          const next = exists
            ? prev.map((c) => (c.id === mapped.id ? mapped : c))
            : [mapped, ...prev];
          safeWriteJson(userChatsKey, next);
          return next;
        });
      } catch {
        // Ignore when offline
      }
    },
    [user, userChatsKey]
  );

  const farmers = useMemo(() => {
    const merged: Record<string, FarmerProfileInfo> = {};
    liveProducts.forEach((lp) => {
      if (!lp.farmer_id) return;
      if (!merged[lp.farmer_id]) {
        merged[lp.farmer_id] = {
          id: lp.farmer_id,
          name: lp.farmer_name || "Kelompok Tani Mitra",
          area: lp.origin || "Jawa Barat",
          distKm: lp.dist_km || 0,
          rating: lp.farmer_rating || 4.9,
          deals: lp.farmer_deals || 0,
          joined: "Mitra Terverifikasi",
          responseTime: "Rata-rata balas 20 menit",
          harvestWindow: "Petik pagi jam 04.00 - 06.00 WIB",
          facility: "Sortir mutu kelompok tani",
          bio: `Pemasok langsung ${lp.commodity} dari ${lp.origin}.`,
          img: "/images/farmer-portrait.webp",
          ...farmOverrides[lp.farmer_id],
        };
      }
    });
    return merged;
  }, [farmOverrides, liveProducts]);

  const products = useCatalogProducts(
    commodities,
    benchmarks,
    liveProducts,
    productOverrides,
    extraReviews
  );

  const addToCart = useCallback(
    (rawSlug: string, kg: number, bid: number, stockId?: string) => {
      const slug = normalizeSlug(rawSlug);
      const resolvedStockId =
        stockId || products.find((p) => p.slug === slug)?.stockId;

      setCart((prev) => {
        const existing = prev.find((c) =>
          resolvedStockId && c.stockId
            ? c.stockId === resolvedStockId
            : c.slug === slug
        );
        const next = existing
          ? prev.map((c) =>
              c === existing
                ? { ...c, kg: c.kg + kg, bid, checked: true, stockId: resolvedStockId || c.stockId }
                : c
            )
          : [...prev, { slug, stockId: resolvedStockId, kg, bid, checked: true }];
        safeWriteJson(userCartKey, next);
        return next;
      });

      if (user?.role === "BUYER" && resolvedStockId) {
        buyerApi
          .addCartItem({
            stock_id: resolvedStockId,
            quantity_kg: kg,
            bid_price_per_kg: bid,
          })
          .then(() => void refreshCart())
          .catch(() => {});
      }
    },
    [products, user, refreshCart, userCartKey]
  );

  const addBatchToCart = useCallback(
    async (
      entries: { slug: string; kg: number; bid: number; stockId?: string; name?: string }[],
      options?: { uncheckOthers?: boolean; replaceExistingQty?: boolean }
    ): Promise<{ addedCount: number; failedItems: { name: string; reason: string }[] }> => {
      const uncheckOthers = Boolean(options?.uncheckOthers);
      const replaceExistingQty = Boolean(options?.replaceExistingQty);

      const normalized = entries
        .map((e) => {
          const slug = normalizeSlug(e.slug);
          const matchedProd =
            (e.stockId
              ? products.find((p) => p.stockId === e.stockId)
              : undefined) || products.find((p) => p.slug === slug);
          const resolvedStockId = e.stockId || matchedProd?.stockId;
          const minOrder = matchedProd?.minOrder || 1;
          let qty = Math.max(minOrder, Math.round(e.kg || minOrder));
          if (
            matchedProd?.stockKg &&
            matchedProd.stockKg > 0 &&
            qty > matchedProd.stockKg
          ) {
            qty = Math.max(minOrder, Math.floor(matchedProd.stockKg));
          }
          const bid =
            e.bid > 0
              ? e.bid
              : matchedProd?.price && matchedProd.price > 0
              ? matchedProd.price
              : 15000;
          return {
            slug,
            stockId: resolvedStockId,
            kg: qty,
            bid,
            name: e.name || matchedProd?.name || slug,
          };
        })
        .filter((e) => Boolean(e.slug) && e.kg > 0);

      if (normalized.length === 0) {
        return { addedCount: 0, failedItems: [] };
      }

      const incomingStockIds = new Set(
        normalized.map((item) => item.stockId).filter(Boolean) as string[]
      );
      const incomingSlugs = new Set(normalized.map((item) => item.slug));

      // Capture previously checked items to uncheck on backend when arranging a new AI package
      const itemsToUncheckOnServer = uncheckOthers
        ? cart.filter(
            (c) =>
              c.checked &&
              Boolean(c.itemId) &&
              !(c.stockId && incomingStockIds.has(c.stockId)) &&
              !( !c.stockId && incomingSlugs.has(c.slug) )
          )
        : [];

      setCart((prev) => {
        const next = prev.map((c) => {
          if (!uncheckOthers) return c;
          const isIncoming =
            (c.stockId && incomingStockIds.has(c.stockId)) ||
            (!c.stockId && incomingSlugs.has(c.slug));
          return isIncoming ? c : { ...c, checked: false };
        });
        for (const item of normalized) {
          const idx = next.findIndex((c) =>
            item.stockId && c.stockId
              ? c.stockId === item.stockId
              : c.slug === item.slug
          );
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              kg: replaceExistingQty ? item.kg : next[idx].kg + item.kg,
              bid: item.bid,
              checked: true,
              stockId: item.stockId || next[idx].stockId,
            };
          } else {
            next.push({
              slug: item.slug,
              stockId: item.stockId,
              kg: item.kg,
              bid: item.bid,
              checked: true,
            });
          }
        }
        safeWriteJson(userCartKey, next);
        return next;
      });

      const failedItems: { name: string; reason: string }[] = [];
      let addedCount = normalized.length;

      if (user?.role === "BUYER") {
        // 1. Uncheck unrelated previous cart items on server so DB subtotal matches AI package exactly
        if (itemsToUncheckOnServer.length > 0) {
          await Promise.allSettled(
            itemsToUncheckOnServer.map((c) =>
              buyerApi.updateCartItem(c.itemId!, { checked: false })
            )
          );
        }

        // 2. Sync new package items and track any rejected items explicitly (no silent vanish!)
        const syncable = normalized.filter((e) => Boolean(e.stockId));
        if (syncable.length > 0) {
          const results = await Promise.allSettled(
            syncable.map((e) =>
              buyerApi.addCartItem({
                stock_id: e.stockId!,
                quantity_kg: e.kg,
                bid_price_per_kg: e.bid,
                replace_qty: replaceExistingQty,
              })
            )
          );
          addedCount = 0;
          results.forEach((r, idx) => {
            if (r.status === "fulfilled") {
              addedCount += 1;
            } else {
              const reason =
                r.reason instanceof Error
                  ? r.reason.message.replace(/^\[[A-Z0-9_]+\]\s*/, "")
                  : "Gagal sinkron ke server";
              failedItems.push({ name: syncable[idx].name, reason });
            }
          });
          await refreshCart();
        }
      }

      return { addedCount, failedItems };
    },
    [cart, products, user, refreshCart, userCartKey]
  );

  const toggleCartItem = useCallback(
    (slug: string, stockId?: string) => {
      const matches = (c: CartItem) =>
        stockId && c.stockId ? c.stockId === stockId : c.slug === slug;
      const target = cart.find(matches);
      const nextChecked = target ? !target.checked : true;
      setCart((prev) => {
        const next = prev.map((c) =>
          matches(c) ? { ...c, checked: !c.checked } : c
        );
        safeWriteJson(userCartKey, next);
        return next;
      });
      if (user?.role === "BUYER" && target?.itemId) {
        buyerApi
          .updateCartItem(target.itemId, { checked: nextChecked })
          .catch(() => {});
      }
    },
    [cart, user, userCartKey]
  );

  const toggleCartAll = useCallback(() => {
    const all = cart.length > 0 && cart.every((c) => c.checked);
    const nextChecked = !all;
    setCart((prev) => {
      const next = prev.map((c) => ({ ...c, checked: nextChecked }));
      safeWriteJson(userCartKey, next);
      return next;
    });
    if (user?.role === "BUYER") {
      cart.forEach((c) => {
        if (c.itemId && c.checked !== nextChecked) {
          buyerApi
            .updateCartItem(c.itemId, { checked: nextChecked })
            .catch(() => {});
        }
      });
    }
  }, [cart, user, userCartKey]);

  const toggleFarmerCart = useCallback(
    (farmerId: string) => {
      const stockToFarmer = new Map(
        products.filter((p) => p.stockId).map((p) => [p.stockId!, p.farmerId])
      );
      const slugToFarmer = new Map(products.map((p) => [p.slug, p.farmerId]));
      const getFarmerId = (c: CartItem) =>
        (c.stockId ? stockToFarmer.get(c.stockId) : undefined) ||
        slugToFarmer.get(c.slug);
      const targets = cart.filter((c) => getFarmerId(c) === farmerId);
      const all = targets.length > 0 && targets.every((c) => c.checked);
      const nextChecked = !all;

      setCart((prev) => {
        const next = prev.map((c) =>
          getFarmerId(c) === farmerId ? { ...c, checked: nextChecked } : c
        );
        safeWriteJson(userCartKey, next);
        return next;
      });
      if (user?.role === "BUYER") {
        targets.forEach((c) => {
          if (c.itemId && c.checked !== nextChecked) {
            buyerApi
              .updateCartItem(c.itemId, { checked: nextChecked })
              .catch(() => {});
          }
        });
      }
    },
    [products, cart, user, userCartKey]
  );

  const removeSelectedCart = useCallback(async () => {
    const toRemove = cart.filter((c) => c.checked);
    setCart((prev) => {
      const next = prev.filter((c) => !c.checked);
      safeWriteJson(userCartKey, next);
      return next;
    });
    if (user?.role === "BUYER") {
      await Promise.all(
        toRemove
          .filter((c) => Boolean(c.itemId))
          .map((c) => buyerApi.removeCartItem(c.itemId!).catch(() => {}))
      );
    }
    return toRemove.length;
  }, [cart, user, userCartKey]);

  const updateCartQty = useCallback(
    (slug: string, delta: number, minOrder: number, stockId?: string) => {
      const matches = (c: CartItem) =>
        stockId && c.stockId ? c.stockId === stockId : c.slug === slug;
      const target = cart.find(matches);
      const nextKg = target ? Math.max(minOrder, target.kg + delta) : minOrder;
      setCart((prev) => {
        const next = prev.map((c) =>
          matches(c) ? { ...c, kg: Math.max(minOrder, c.kg + delta) } : c
        );
        safeWriteJson(userCartKey, next);
        return next;
      });
      if (user?.role === "BUYER" && target?.itemId) {
        buyerApi
          .updateCartItem(target.itemId, { quantity_kg: nextKg })
          .catch(() => {});
      }
    },
    [cart, user, userCartKey]
  );

  const removeCartItem = useCallback(
    (slug: string, stockId?: string) => {
      const matches = (c: CartItem) =>
        stockId && c.stockId ? c.stockId === stockId : c.slug === slug;
      const target = cart.find(matches);
      setCart((prev) => {
        const next = prev.filter((c) => !matches(c));
        safeWriteJson(userCartKey, next);
        return next;
      });
      if (user?.role === "BUYER" && target?.itemId) {
        buyerApi.removeCartItem(target.itemId).catch(() => {});
      }
    },
    [cart, user, userCartKey]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    safeWriteJson(userCartKey, []);
  }, [userCartKey]);

  const saveOrderMeta = useCallback(
    (orderId: string, meta: OrderLocalMeta) => {
      setOrderMeta((prev) => {
        const next = {
          ...prev,
          [orderId]: { ...prev[orderId], ...meta },
        };
        safeWriteJson(userOrderMetaKey, next);
        return next;
      });
    },
    [userOrderMetaKey]
  );

  const submitProductReview = useCallback(
    async (opts: {
      orderId: string;
      slug: string;
      stockId?: string;
      buyerName: string;
      rating: number;
      text: string;
    }) => {
      const slug = normalizeSlug(opts.slug);
      const comment =
        opts.text.trim() ||
        "Barang segar, berat timbangan akurat, dan pengiriman tepat waktu.";
      const rating = Math.max(1, Math.min(5, opts.rating));

      if (user?.role === "BUYER") {
        // When reviewing an order, omit stock_id unless explicitly given so backend resolves
        // the true farmer stock from order.Allocations instead of the first catalog match.
        const resolvedStockId =
          opts.stockId ||
          (!opts.orderId
            ? products.find((p) => p.slug === slug)?.stockId
            : undefined);
        await buyerApi.createReview({
          order_id: opts.orderId,
          stock_id: resolvedStockId,
          rating,
          comment,
        });
      }

      const newRev: ProductReview = {
        buyer: opts.buyerName,
        rating,
        date: "Baru saja",
        text: comment,
      };
      setExtraReviews((prev) => {
        const next = {
          ...prev,
          [slug]: [newRev, ...(prev[slug] || [])],
        };
        safeWriteJson(userReviewsKey, next);
        return next;
      });
      saveOrderMeta(opts.orderId, { reviewed: true });
    },
    [user, products, saveOrderMeta, userReviewsKey]
  );

  const saveProductOverride = useCallback(
    (rawSlug: string, override: ProductOverride) => {
      const slug = normalizeSlug(rawSlug);
      setProductOverrides((prev) => {
        const next = {
          ...prev,
          [slug]: { ...prev[slug], ...override },
        };
        safeWriteJson(userOverridesKey, next);
        return next;
      });
    },
    [userOverridesKey]
  );

  const saveFarmProfileOverride = useCallback(
    async (
      farmerId: string,
      patch: Partial<Pick<FarmerProfileInfo, "bio" | "harvestWindow" | "facility">>
    ) => {
      if (user?.role === "FARMER") {
        await authApi.updateMe({
          bio: patch.bio,
          harvest_window: patch.harvestWindow,
          facility: patch.facility,
        });
      }
      setFarmOverrides((prev) => {
        const next = {
          ...prev,
          [farmerId]: { ...prev[farmerId], ...patch },
        };
        safeWriteJson(userFarmProfileKey, next);
        return next;
      });
    },
    [user, userFarmProfileKey]
  );

  const saveBankAccount = useCallback(
    async (next: string) => {
      const clean = next.trim();
      if (!clean) return;
      if (user?.role === "FARMER") {
        await farmerApi.updateBankAccount(clean);
      }
      setBankAccount(clean);
      try {
        localStorage.setItem(userBankKey, clean);
      } catch {
        // Ignore
      }
    },
    [user, userBankKey]
  );

  const openOrCreateChat = useCallback(
    async (opts: {
      slug: string;
      stockId?: string;
      orderId?: string;
      txId?: string;
      qtyKg?: number;
      buyerName?: string;
      buyerId?: string;
      buyerArea?: string;
      farmerId?: string;
      farmerName?: string;
      farmerArea?: string;
    }) => {
      const slug = normalizeSlug(opts.slug);
      const prod = products.find((p) => p.slug === slug) || products[0];

      if (user) {
        try {
          const res = await chatApi.openOrCreateThread({
            stock_id: opts.stockId || prod?.stockId,
            order_id: opts.orderId,
            farmer_id: opts.farmerId || prod?.farmerId,
            buyer_id: user.role === "FARMER" ? opts.buyerId : user.user_id,
            qty_kg: opts.qtyKg || prod?.minOrder || 10,
          });
          const mapped = mapApiThread(res.data);
          setChats((prev) => {
            const exists = prev.some((c) => c.id === mapped.id);
            const next = exists
              ? prev.map((c) => (c.id === mapped.id ? mapped : c))
              : [mapped, ...prev];
            safeWriteJson(userChatsKey, next);
            return next;
          });
          setActiveChatId(mapped.id);
          return mapped.id;
        } catch {
          // Fall through to local thread creation if offline
        }
      }

      const foundByTx = opts.txId
        ? chats.find((c) => c.txId === opts.txId)
        : undefined;
      const foundBySlug = chats.find((c) => c.slug === slug);
      const existing = foundByTx || foundBySlug;
      if (existing) {
        setActiveChatId(existing.id);
        return existing.id;
      }

      const newId = `chat_local_${Date.now()}`;
      const newThread: ChatThread = {
        id: newId,
        txId: opts.txId || "DISKUSI",
        orderId: opts.orderId,
        stockId: opts.stockId || prod?.stockId,
        slug: prod?.slug || slug,
        qtyKg: opts.qtyKg || prod?.minOrder || 10,
        buyerName: opts.buyerName || user?.name || "Buyer AgriLink",
        buyerId: opts.buyerId || user?.user_id || "byr_jabar",
        buyerArea: opts.buyerArea || "Kota Bandung",
        farmerId: opts.farmerId || prod?.farmerId,
        farmerName: opts.farmerName || prod?.farmerName || "Mitra Petani AgriLink",
        farmerArea: opts.farmerArea || prod?.origin || "Jawa Barat",
        messages: [
          {
            from: "FARMER",
            time: "Baru saja",
            text: `Halo ${opts.buyerName || "Pembeli"}, silakan tanyakan ketersediaan ${prod?.name || "komoditas panen"} (${prod?.harvestLabel || "Panen Besok"}).`,
          },
        ],
      };

      setChats((prev) => {
        const next = [newThread, ...prev];
        safeWriteJson(userChatsKey, next);
        return next;
      });
      setActiveChatId(newId);
      return newId;
    },
    [chats, products, user, userChatsKey]
  );

  const sendChatMessage = useCallback(
    async (chatId: string, from: "BUYER" | "FARMER", text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;

      setChats((prev) => {
        const next = prev.map((c) =>
          c.id === chatId
            ? { ...c, messages: [...c.messages, { from, time, text: clean }] }
            : c
        );
        safeWriteJson(userChatsKey, next);
        return next;
      });

      if (user && !isLocalOnlyChatId(chatId)) {
        try {
          await chatApi.sendMessage(chatId, clean);
        } catch {
          // Keep optimistic message visible
        }
      }
    },
    [user, userChatsKey]
  );

  return (
    <MarketplaceContext.Provider
      value={{
        commodities,
        products,
        farmers,
        benchmarks,
        loadingCatalog,
        isLiveApi,
        refreshCatalog,
        searchQuery,
        setSearchQuery,
        deliveryAddress,
        setDeliveryAddress,
        deliveryNote,
        setDeliveryNote,
        cart,
        refreshCart,
        addToCart,
        addBatchToCart,
        toggleCartItem,
        toggleCartAll,
        toggleFarmerCart,
        removeSelectedCart,
        updateCartQty,
        removeCartItem,
        clearCart,
        orderMeta,
        saveOrderMeta,
        submitProductReview,
        productOverrides,
        saveProductOverride,
        saveFarmProfileOverride,
        bankAccount,
        saveBankAccount,
        chats,
        activeChatId,
        setActiveChatId,
        refreshChats,
        loadThreadMessages,
        openOrCreateChat,
        sendChatMessage,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error("useMarketplace harus dipakai di dalam MarketplaceProvider");
  }
  return ctx;
}
