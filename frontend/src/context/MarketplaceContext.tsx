"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { publicApi } from "@/lib/api";
import {
  DEFAULT_CHATS,
  DELIVERY_NOTE_PRESETS,
  FARMERS_MAP,
  SAVED_ADDRESSES,
  buildCatalogProducts,
  normalizeSlug,
  type CartItem,
  type ChatThread,
  type FarmerProfileInfo,
  type MarketplaceProduct,
  type OrderLocalMeta,
  type ProductOverride,
  type ProductReview,
} from "@/lib/marketplace";
import type { Commodity, LatestBenchmarkSummary } from "@/types/api";

const CART_KEY = "agrilink_m3_cart_v2";
const CHATS_KEY = "agrilink_m3_chats_v1";
const OVERRIDES_KEY = "agrilink_m3_product_overrides_v1";
const REVIEWS_KEY = "agrilink_m3_reviews_v1";
const ORDER_META_KEY = "agrilink_m3_order_meta_v1";
const FARM_PROFILE_KEY = "agrilink_m3_farm_profile_v1";
const BANK_ACCOUNT_KEY = "agrilink_m3_bank_account_v1";

const DEFAULT_BANK = "BRI 0412-01-009821-50-4 a.n. Asep Suryana";

interface MarketplaceContextValue {
  products: MarketplaceProduct[];
  farmers: Record<string, FarmerProfileInfo>;
  benchmarks: LatestBenchmarkSummary[];
  loadingCatalog: boolean;
  isLiveApi: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;

  // Delivery preferences
  deliveryAddress: string;
  setDeliveryAddress: (addr: string) => void;
  deliveryNote: string;
  setDeliveryNote: (note: string) => void;

  // Cart (grouped by farmer + checkbox selection)
  cart: CartItem[];
  addToCart: (slug: string, kg: number, bid: number) => void;
  toggleCartItem: (slug: string) => void;
  toggleCartAll: () => void;
  toggleFarmerCart: (farmerId: string) => void;
  removeSelectedCart: () => number;
  updateCartQty: (slug: string, delta: number, minOrder: number) => void;
  removeCartItem: (slug: string) => void;
  clearCart: () => void;

  // Order metadata & Buyer reviews
  orderMeta: Record<string, OrderLocalMeta>;
  saveOrderMeta: (orderId: string, meta: OrderLocalMeta) => void;
  submitProductReview: (opts: {
    orderId: string;
    slug: string;
    buyerName: string;
    rating: number;
    text: string;
  }) => void;

  // Farmer overrides, profile & payout bank account
  productOverrides: Record<string, ProductOverride>;
  saveProductOverride: (slug: string, override: ProductOverride) => void;
  saveFarmProfileOverride: (
    farmerId: string,
    patch: Partial<Pick<FarmerProfileInfo, "bio" | "harvestWindow" | "facility">>
  ) => void;
  bankAccount: string;
  saveBankAccount: (next: string) => void;

  // Chat
  chats: ChatThread[];
  activeChatId: string;
  setActiveChatId: (id: string) => void;
  openOrCreateChat: (opts: {
    slug: string;
    txId?: string;
    qtyKg?: number;
    buyerName?: string;
    buyerId?: string;
    buyerArea?: string;
    farmerName?: string;
    farmerArea?: string;
  }) => string;
  sendChatMessage: (chatId: string, from: "BUYER" | "FARMER", text: string) => void;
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

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [benchmarks, setBenchmarks] = useState<LatestBenchmarkSummary[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [isLiveApi, setIsLiveApi] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [deliveryAddress, setDeliveryAddress] = useState(SAVED_ADDRESSES[0]);
  const [deliveryNote, setDeliveryNote] = useState(DELIVERY_NOTE_PRESETS[0]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [chats, setChats] = useState<ChatThread[]>(DEFAULT_CHATS);
  const [activeChatId, setActiveChatId] = useState<string>(DEFAULT_CHATS[0].id);
  const [productOverrides, setProductOverrides] = useState<Record<string, ProductOverride>>({});
  const [extraReviews, setExtraReviews] = useState<Record<string, ProductReview[]>>({});
  const [orderMeta, setOrderMeta] = useState<Record<string, OrderLocalMeta>>({});
  const [farmOverrides, setFarmOverrides] = useState<
    Record<string, Partial<FarmerProfileInfo>>
  >({});
  const [bankAccount, setBankAccount] = useState<string>(DEFAULT_BANK);

  useEffect(() => {
    Promise.resolve().then(() => {
      const savedCart = safeReadJson<CartItem[]>(CART_KEY, []).map((c) => ({
        ...c,
        checked: typeof c.checked === "boolean" ? c.checked : true,
      }));
      const savedChats = safeReadJson<ChatThread[]>(CHATS_KEY, DEFAULT_CHATS);
      const savedOv = safeReadJson<Record<string, ProductOverride>>(OVERRIDES_KEY, {});
      const savedRev = safeReadJson<Record<string, ProductReview[]>>(REVIEWS_KEY, {});
      const savedMeta = safeReadJson<Record<string, OrderLocalMeta>>(ORDER_META_KEY, {});
      const savedFarm = safeReadJson<Record<string, Partial<FarmerProfileInfo>>>(
        FARM_PROFILE_KEY,
        {}
      );
      const savedBank =
        typeof window !== "undefined" ? localStorage.getItem(BANK_ACCOUNT_KEY) : null;

      setCart(savedCart);
      if (savedChats.length > 0) {
        setChats(savedChats);
        setActiveChatId(savedChats[0].id);
      }
      setProductOverrides(savedOv);
      setExtraReviews(savedRev);
      setOrderMeta(savedMeta);
      setFarmOverrides(savedFarm);
      if (savedBank) setBankAccount(savedBank);
    });
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      publicApi.commodities().catch(() => null),
      publicApi.benchmarks("jawa_barat").catch(() => null),
    ])
      .then(([cRes, bRes]) => {
        if (!active) return;
        if (cRes?.data?.length) {
          setCommodities(cRes.data);
          setIsLiveApi(true);
        }
        if (bRes?.data?.length) {
          setBenchmarks(bRes.data);
          setIsLiveApi(true);
        }
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const farmers = useMemo(() => {
    const merged: Record<string, FarmerProfileInfo> = {};
    Object.entries(FARMERS_MAP).forEach(([id, info]) => {
      merged[id] = { ...info, ...farmOverrides[id] };
    });
    return merged;
  }, [farmOverrides]);

  const products = useMemo(() => {
    const baseList = buildCatalogProducts(commodities, benchmarks, productOverrides);
    return baseList.map((p) => {
      const added = extraReviews[p.slug] || [];
      if (added.length === 0) return p;
      const allReviews = [...added, ...p.reviews];
      const avg =
        allReviews.reduce((s, r) => s + r.rating, 0) / Math.max(1, allReviews.length);
      return {
        ...p,
        reviews: allReviews,
        farmerRating: Number(avg.toFixed(1)),
      };
    });
  }, [commodities, benchmarks, productOverrides, extraReviews]);

  const addToCart = useCallback((rawSlug: string, kg: number, bid: number) => {
    const slug = normalizeSlug(rawSlug);
    setCart((prev) => {
      const existing = prev.find((c) => c.slug === slug);
      const next = existing
        ? prev.map((c) =>
            c.slug === slug ? { ...c, kg: c.kg + kg, bid, checked: true } : c
          )
        : [...prev, { slug, kg, bid, checked: true }];
      safeWriteJson(CART_KEY, next);
      return next;
    });
  }, []);

  const toggleCartItem = useCallback((slug: string) => {
    setCart((prev) => {
      const next = prev.map((c) =>
        c.slug === slug ? { ...c, checked: !c.checked } : c
      );
      safeWriteJson(CART_KEY, next);
      return next;
    });
  }, []);

  const toggleCartAll = useCallback(() => {
    setCart((prev) => {
      const all = prev.length > 0 && prev.every((c) => c.checked);
      const next = prev.map((c) => ({ ...c, checked: !all }));
      safeWriteJson(CART_KEY, next);
      return next;
    });
  }, []);

  const toggleFarmerCart = useCallback(
    (farmerId: string) => {
      const slugToFarmer = new Map(products.map((p) => [p.slug, p.farmerId]));
      setCart((prev) => {
        const targets = prev.filter((c) => slugToFarmer.get(c.slug) === farmerId);
        const all = targets.length > 0 && targets.every((c) => c.checked);
        const next = prev.map((c) =>
          slugToFarmer.get(c.slug) === farmerId ? { ...c, checked: !all } : c
        );
        safeWriteJson(CART_KEY, next);
        return next;
      });
    },
    [products]
  );

  const removeSelectedCart = useCallback(() => {
    let removed = 0;
    setCart((prev) => {
      removed = prev.filter((c) => c.checked).length;
      const next = prev.filter((c) => !c.checked);
      safeWriteJson(CART_KEY, next);
      return next;
    });
    return removed;
  }, []);

  const updateCartQty = useCallback(
    (slug: string, delta: number, minOrder: number) => {
      setCart((prev) => {
        const next = prev.map((c) =>
          c.slug === slug ? { ...c, kg: Math.max(minOrder, c.kg + delta) } : c
        );
        safeWriteJson(CART_KEY, next);
        return next;
      });
    },
    []
  );

  const removeCartItem = useCallback((slug: string) => {
    setCart((prev) => {
      const next = prev.filter((c) => c.slug !== slug);
      safeWriteJson(CART_KEY, next);
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    safeWriteJson(CART_KEY, []);
  }, []);

  const saveOrderMeta = useCallback((orderId: string, meta: OrderLocalMeta) => {
    setOrderMeta((prev) => {
      const next = {
        ...prev,
        [orderId]: { ...prev[orderId], ...meta },
      };
      safeWriteJson(ORDER_META_KEY, next);
      return next;
    });
  }, []);

  const submitProductReview = useCallback(
    (opts: {
      orderId: string;
      slug: string;
      buyerName: string;
      rating: number;
      text: string;
    }) => {
      const slug = normalizeSlug(opts.slug);
      const newRev: ProductReview = {
        buyer: opts.buyerName,
        rating: Math.max(1, Math.min(5, opts.rating)),
        date: "Baru saja",
        text:
          opts.text.trim() ||
          "Barang segar, berat timbangan akurat, dan pengiriman tepat waktu.",
      };
      setExtraReviews((prev) => {
        const next = {
          ...prev,
          [slug]: [newRev, ...(prev[slug] || [])],
        };
        safeWriteJson(REVIEWS_KEY, next);
        return next;
      });
      saveOrderMeta(opts.orderId, { reviewed: true });
    },
    [saveOrderMeta]
  );

  const saveProductOverride = useCallback(
    (rawSlug: string, override: ProductOverride) => {
      const slug = normalizeSlug(rawSlug);
      setProductOverrides((prev) => {
        const next = {
          ...prev,
          [slug]: { ...prev[slug], ...override },
        };
        safeWriteJson(OVERRIDES_KEY, next);
        return next;
      });
    },
    []
  );

  const saveFarmProfileOverride = useCallback(
    (
      farmerId: string,
      patch: Partial<Pick<FarmerProfileInfo, "bio" | "harvestWindow" | "facility">>
    ) => {
      setFarmOverrides((prev) => {
        const next = {
          ...prev,
          [farmerId]: { ...prev[farmerId], ...patch },
        };
        safeWriteJson(FARM_PROFILE_KEY, next);
        return next;
      });
    },
    []
  );

  const saveBankAccount = useCallback((next: string) => {
    const clean = next.trim();
    if (!clean) return;
    setBankAccount(clean);
    try {
      localStorage.setItem(BANK_ACCOUNT_KEY, clean);
    } catch {
      // Ignore
    }
  }, []);

  const openOrCreateChat = useCallback(
    (opts: {
      slug: string;
      txId?: string;
      qtyKg?: number;
      buyerName?: string;
      buyerId?: string;
      buyerArea?: string;
      farmerName?: string;
      farmerArea?: string;
    }) => {
      const slug = normalizeSlug(opts.slug);
      const foundByTx = opts.txId
        ? chats.find((c) => c.txId === opts.txId)
        : undefined;
      const foundBySlug = chats.find((c) => c.slug === slug);
      const existing = foundByTx || foundBySlug;
      if (existing) {
        setActiveChatId(existing.id);
        return existing.id;
      }

      const prod = products.find((p) => p.slug === slug) || products[0];
      const newId = `chat_${Date.now()}`;
      const newThread: ChatThread = {
        id: newId,
        txId: opts.txId || "INV/AGL/2026/BARU",
        slug: prod?.slug || slug,
        qtyKg: opts.qtyKg || prod?.minOrder || 10,
        buyerName: opts.buyerName || "Buyer AgriLink",
        buyerId: opts.buyerId || "byr_jabar",
        buyerArea: opts.buyerArea || "Kota Bandung",
        farmerName: opts.farmerName || prod?.farmerName || "Mitra Petani Jabar",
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
        safeWriteJson(CHATS_KEY, next);
        return next;
      });
      setActiveChatId(newId);
      return newId;
    },
    [chats, products]
  );

  const sendChatMessage = useCallback(
    (chatId: string, from: "BUYER" | "FARMER", text: string) => {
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
        safeWriteJson(CHATS_KEY, next);
        return next;
      });
    },
    []
  );

  return (
    <MarketplaceContext.Provider
      value={{
        products,
        farmers,
        benchmarks,
        loadingCatalog,
        isLiveApi,
        searchQuery,
        setSearchQuery,
        deliveryAddress,
        setDeliveryAddress,
        deliveryNote,
        setDeliveryNote,
        cart,
        addToCart,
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
