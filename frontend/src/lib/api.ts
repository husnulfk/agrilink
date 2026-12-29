import type {
  AgentModelInfoAPI,
  AgentResponseAPI,
  AgentSessionAPI,
  ApiResponse,
  AuditLogItem,
  AuthResult,
  BuyerOrderDetail,
  BuyerOrderSummary,
  BuyerSourcingPayload,
  CartCheckoutResultAPI,
  CartSummaryAPI,
  BuyerAddressAPI,
  RegionCityAPI,
  ChatMessageAPI,
  ChatThreadAPI,
  CheckoutResult,
  Commodity,
  FAQItemAPI,
  FarmerAllocation,
  FarmerAssistantPayload,
  FarmerDashboardAPI,
  FarmerMarketingPayload,
  FarmerPayoutsAPI,
  FarmerProfileAPI,
  FarmerStock,
  HandoverResult,
  LatestBenchmarkSummary,
  MarketBenchmark,
  MarketplaceProductAPI,
  NotificationItem,
  NotificationListResult,
  ProductDetailAPI,
  QualityGrade,
  RespondAllocationResult,
  ReviewAPI,
  SaveAgentSessionPayload,
  SmartPoolSearchResult,
  StorageMethod,
  UpdateProfilePayload,
  UpdateStockPayload,
  User,
  UserRole,
  WhatsAppLogAPI,
} from "@/types/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

const ACCESS_KEY = "agrilink_access_token";
const REFRESH_KEY = "agrilink_refresh_token";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function saveTokens(access: string, refresh: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `Rp${new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(safe)}`;
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `checkout-${crypto.randomUUID()}`;
  }
  return `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

let refreshInFlight: Promise<boolean> | null = null;

function notifySessionExpired() {
  clearTokens();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("agrilink-session-expired"));
  }
}

function isJwtExpiredOrExpiringSoon(token: string, skewSec = 20): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof payload.exp !== "number") return false;
    return payload.exp * 1000 <= Date.now() + skewSec * 1000;
  } catch {
    return false;
  }
}

async function tryRefreshToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) return false;
      const json: ApiResponse<AuthResult> = await res.json();
      saveTokens(json.data.tokens.access_token, json.data.tokens.refresh_token);
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { auth?: boolean; retry?: boolean } = {}
): Promise<ApiResponse<T>> {
  const { auth = true, retry = true, headers, ...rest } = options;
  const token = auth ? getAccessToken() : null;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: {
        "Content-Type": "application/json",
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw err;
    }
    throw new Error(
      "Tidak dapat terhubung ke server AgriLink (pastikan Backend berjalan di port 8080)."
    );
  }

  if (res.status === 401 && auth && retry) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiFetch<T>(path, { ...options, retry: false });
    }
    notifySessionExpired();
  }

  let json: ApiResponse<T> | null = null;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const prefix = json?.error_code ? `[${json.error_code}] ` : "";
    throw new Error(
      `${prefix}${json?.message || `Permintaan gagal (${res.status}).`}`
    );
  }
  if (!json) {
    throw new Error("Respons server tidak valid.");
  }
  return json;
}

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("/uploads/")) {
    return `${API_BASE}${trimmed}`;
  }
  return trimmed;
}

async function apiUpload<T>(
  path: string,
  formData: FormData,
  retry = true
): Promise<ApiResponse<T>> {
  const headers = new Headers();
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers,
      body: formData,
    });
  } catch {
    throw new Error(
      "Tidak dapat terhubung ke server AgriLink saat mengunggah file."
    );
  }

  if (res.status === 401 && retry) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiUpload<T>(path, formData, false);
    }
    notifySessionExpired();
  }

  let json: ApiResponse<T> | null = null;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const prefix = json?.error_code ? `[${json.error_code}] ` : "";
    throw new Error(
      `${prefix}${json?.message || `Unggah gagal (${res.status}).`}`
    );
  }
  if (!json) {
    throw new Error("Respons server tidak valid.");
  }
  return json;
}

export const authApi = {
  signIn: (email: string, password: string) =>
    apiFetch<AuthResult>("/v1/auth/signin", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ email, password }),
    }),

  signUp: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: UserRole;
    district: string;
    regency: string;
    lat: number;
    lng: number;
  }) =>
    apiFetch<AuthResult>("/v1/auth/signup", {
      method: "POST",
      auth: false,
      body: JSON.stringify(payload),
    }),

  forgotPassword: (email: string) =>
    apiFetch<{ message: string }>("/v1/auth/forgot-password", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ email }),
    }),

  me: () => apiFetch<User>("/v1/auth/me"),

  updateMe: (payload: UpdateProfilePayload) =>
    apiFetch<User>("/v1/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  uploadAvatar: (blob: Blob, filename = "avatar.webp") => {
    const fd = new FormData();
    fd.append("file", blob, filename);
    return apiUpload<{ avatar_url: string; size_bytes: number; content_type: string }>(
      "/v1/auth/me/avatar",
      fd
    );
  },

  deleteAvatar: () =>
    apiFetch<{ deleted: boolean }>("/v1/auth/me/avatar", {
      method: "DELETE",
    }),
};

export const mediaApi = {
  uploadEvidence: (
    blob: Blob,
    category: "handover" | "complaint" | "stock" = "handover",
    filename = "evidence.webp"
  ) => {
    const fd = new FormData();
    fd.append("file", blob, filename);
    fd.append("category", category);
    return apiUpload<{ url: string; size_bytes: number; content_type: string }>(
      "/v1/media/evidence",
      fd
    );
  },
};

export const publicApi = {
  commodities: () => apiFetch<Commodity[]>("/v1/commodities", { auth: false }),

  benchmark: (commoditySlug: string, province = "jawa_barat") =>
    apiFetch<MarketBenchmark>(
      `/v1/market-prices/benchmark?commodity=${encodeURIComponent(commoditySlug)}&province=${encodeURIComponent(province)}`,
      { auth: false }
    ),

  benchmarks: (province = "jawa_barat") =>
    apiFetch<LatestBenchmarkSummary[]>(
      `/v1/market-prices/benchmarks?province=${encodeURIComponent(province)}`,
      { auth: false }
    ),

  products: (params: {
    q?: string;
    category?: string;
    grade?: string;
    harvest?: string;
    price_range?: string;
    max_dist_km?: number;
    lat?: number;
    lng?: number;
    sort?: string;
    farmer_id?: string;
    page?: number;
    limit?: number;
  } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<MarketplaceProductAPI[]>(`/v1/marketplace/products${suffix}`, {
      auth: false,
    });
  },

  productDetail: (stockIdOrSlug: string, lat?: number, lng?: number) => {
    const qs = new URLSearchParams();
    if (lat) qs.set("lat", String(lat));
    if (lng) qs.set("lng", String(lng));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<ProductDetailAPI>(
      `/v1/marketplace/products/${encodeURIComponent(stockIdOrSlug)}${suffix}`,
      { auth: false }
    );
  },

  farmerProfile: (farmerId: string, lat?: number, lng?: number) => {
    const qs = new URLSearchParams();
    if (lat) qs.set("lat", String(lat));
    if (lng) qs.set("lng", String(lng));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<FarmerProfileAPI>(
      `/v1/farmers/${encodeURIComponent(farmerId)}${suffix}`,
      { auth: false }
    );
  },

  faqs: () => apiFetch<FAQItemAPI[]>("/v1/faqs", { auth: false }),

  regions: () => apiFetch<RegionCityAPI[]>("/v1/regions", { auth: false }),
};

export const farmerApi = {
  dashboard: () => apiFetch<FarmerDashboardAPI>("/v1/farmer/dashboard"),

  payouts: () => apiFetch<FarmerPayoutsAPI>("/v1/farmer/payouts"),

  updateBankAccount: (bank_account: string) =>
    apiFetch<{ bank_account: string }>("/v1/farmer/bank-account", {
      method: "PATCH",
      body: JSON.stringify({ bank_account }),
    }),

  listStocks: (page = 1, limit = 20, status?: string) => {
    const st = status && status !== "ALL" ? `&status=${encodeURIComponent(status)}` : "";
    return apiFetch<FarmerStock[]>(`/v1/farmer/stocks?page=${page}&limit=${limit}${st}`);
  },

  createStock: (payload: {
    commodity_slug: string;
    title?: string;
    price_per_kg?: number;
    min_order_kg?: number;
    description?: string;
    image_url?: string;
    estimated_volume_kg?: number;
    quantity?: number;
    unit?: "KG" | "KARUNG" | "KUINTAL";
    harvest_date: string;
    storage_method: StorageMethod;
    quality_grade?: QualityGrade;
    farm_location: {
      district: string;
      regency: string;
      lat: number;
      lng: number;
    };
  }) =>
    apiFetch<FarmerStock>("/v1/farmer/stocks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateStock: (stockId: string, payload: UpdateStockPayload) =>
    apiFetch<FarmerStock>(`/v1/farmer/stocks/${encodeURIComponent(stockId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteStock: (stockId: string) =>
    apiFetch<{ deleted: boolean; stock_id: string }>(
      `/v1/farmer/stocks/${encodeURIComponent(stockId)}`,
      {
        method: "DELETE",
      }
    ),

  listAllocations: (page = 1, limit = 20, status?: string) => {
    const st = status && status !== "ALL" ? `&status=${encodeURIComponent(status)}` : "";
    return apiFetch<FarmerAllocation[]>(
      `/v1/farmer/allocations?page=${page}&limit=${limit}${st}`
    );
  },

  respondAllocation: (
    allocationId: string,
    payload: {
      action: "ACCEPT" | "PARTIAL_OR_REJECT";
      confirmed_volume_kg: number;
      reason?: string;
    }
  ) =>
    apiFetch<RespondAllocationResult>(`/v1/farmer/allocations/${allocationId}/respond`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  listWhatsAppLogs: () => apiFetch<WhatsAppLogAPI[]>("/v1/farmer/whatsapp-logs"),

  replyWhatsAppLog: (
    logId: string,
    payload: {
      action: "ACCEPT" | "PARTIAL_OR_REJECT";
      confirmed_volume_kg: number;
      reason?: string;
    }
  ) =>
    apiFetch<RespondAllocationResult>(
      `/v1/farmer/whatsapp-logs/${encodeURIComponent(logId)}/reply`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
};

export const buyerApi = {
  smartPoolSearch: (payload: {
    prompt_text: string;
    delivery_date: string;
    delivery_location: { city: string; lat: number; lng: number };
  }) =>
    apiFetch<SmartPoolSearchResult>("/v1/buyer/smart-pool-search", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  checkoutOrder: (
    payload: {
      package_id: string;
      delivery_date: string;
      delivery_slot?: string;
      delivery_address?: string;
      delivery_address_label?: string;
      delivery_address_text?: string;
      delivery_note?: string;
      payment_method?: string;
      dp_percent?: number;
    },
    idempotencyKey = generateIdempotencyKey()
  ) =>
    apiFetch<CheckoutResult>("/v1/buyer/orders", {
      method: "POST",
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(payload),
    }),

  directCheckout: (
    payload: {
      stock_id: string;
      quantity_kg: number;
      bid_price_per_kg?: number;
      delivery_date?: string;
      delivery_slot?: string;
      delivery_address?: string;
      delivery_address_label?: string;
      delivery_address_text?: string;
      delivery_note?: string;
      buyer_area?: string;
      buyer_lat?: number;
      buyer_lng?: number;
      payment_method?: string;
      dp_percent?: number;
    },
    idempotencyKey = generateIdempotencyKey()
  ) =>
    apiFetch<CheckoutResult>("/v1/buyer/orders/direct", {
      method: "POST",
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(payload),
    }),

  listOrders: (page = 1, limit = 20, status?: string) => {
    const st = status && status !== "ALL" ? `&status=${encodeURIComponent(status)}` : "";
    return apiFetch<BuyerOrderSummary[]>(`/v1/buyer/orders?page=${page}&limit=${limit}${st}`);
  },

  getOrder: (orderId: string) =>
    apiFetch<BuyerOrderDetail>(`/v1/buyer/orders/${orderId}`),

  downloadOrderCSV: async (orderId: string, filename = "nota.csv") => {
    const doFetch = () => {
      const token = getAccessToken();
      return fetch(
        `${API_BASE}/v1/buyer/orders/${encodeURIComponent(orderId)}/export.csv`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
    };
    let res = await doFetch();
    if (res.status === 401) {
      const refreshed = await tryRefreshToken();
      if (refreshed) {
        res = await doFetch();
      } else {
        notifySessionExpired();
      }
    }
    if (!res.ok) {
      throw new Error("Gagal mengunduh file CSV dari server.");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },

  completeHandover: (
    orderId: string,
    actualDeliveries: { allocation_id: string; actual_weight_kg: number }[],
    handoverPhotoUrl?: string,
    handoverOtp?: string
  ) =>
    apiFetch<HandoverResult>(`/v1/orders/${orderId}/handover`, {
      method: "POST",
      body: JSON.stringify({
        actual_deliveries: actualDeliveries,
        handover_photo_url: handoverPhotoUrl || undefined,
        handover_otp: handoverOtp || undefined,
      }),
    }),

  cancelOrder: (orderId: string, reason: string) =>
    apiFetch<{ order_id: string; order_status: string; escrow_status: string }>(
      `/v1/buyer/orders/${encodeURIComponent(orderId)}/cancel`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      }
    ),

  payEscrow: (orderId: string, payment_method: string, dp_percent: number) =>
    apiFetch<{
      order_id: string;
      escrow_status: string;
      escrow_payment_method: string;
      escrow_dp_percent: number;
      escrow_dp_amount: number;
      escrow_locked_amount: number;
      escrow_ref_code: string;
    }>(`/v1/buyer/orders/${encodeURIComponent(orderId)}/escrow/pay`, {
      method: "POST",
      body: JSON.stringify({ payment_method, dp_percent }),
    }),

  createComplaint: (
    orderId: string,
    payload: {
      category: "BUSUK" | "SUSUT_BERAT" | "MUTU_TIDAK_SESUAI";
      damaged_kg: number;
      description: string;
      photo_url?: string;
    }
  ) =>
    apiFetch(`/v1/buyer/orders/${encodeURIComponent(orderId)}/complaints`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getCart: () => apiFetch<CartSummaryAPI>("/v1/buyer/cart"),

  addCartItem: (payload: {
    stock_id: string;
    quantity_kg: number;
    bid_price_per_kg?: number;
    replace_qty?: boolean;
  }) =>
    apiFetch<{ item_id: string; stock_id: string; quantity_kg: number; bid_price_per_kg: number }>(
      "/v1/buyer/cart/items",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  updateCartItem: (
    itemId: string,
    payload: { quantity_kg?: number; bid_price_per_kg?: number; checked?: boolean }
  ) =>
    apiFetch(`/v1/buyer/cart/items/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  removeCartItem: (itemId: string) =>
    apiFetch<{ deleted: boolean }>(`/v1/buyer/cart/items/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    }),

  checkoutCart: (
    payload: {
      item_ids?: string[];
      delivery_date?: string;
      delivery_slot?: string;
      delivery_address?: string;
      delivery_address_label?: string;
      delivery_address_text?: string;
      delivery_note?: string;
      buyer_area?: string;
      buyer_lat?: number;
      buyer_lng?: number;
      payment_method?: string;
      dp_percent?: number;
    },
    idempotencyKey = generateIdempotencyKey()
  ) =>
    apiFetch<CartCheckoutResultAPI>("/v1/buyer/cart/checkout", {
      method: "POST",
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(payload),
    }),

  createReview: (payload: {
    stock_id?: string;
    order_id?: string;
    rating: number;
    comment: string;
  }) =>
    apiFetch<ReviewAPI>("/v1/buyer/reviews", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listAddresses: () => apiFetch<BuyerAddressAPI[]>("/v1/buyer/addresses"),

  createAddress: (payload: {
    label: string;
    recipient_name: string;
    phone: string;
    district_name: string;
    city_name: string;
    full_address: string;
    latitude?: number;
    longitude?: number;
    is_default?: boolean;
  }) =>
    apiFetch<BuyerAddressAPI>("/v1/buyer/addresses", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateAddress: (
    id: string,
    payload: {
      label?: string;
      recipient_name?: string;
      phone?: string;
      district_name?: string;
      city_name?: string;
      full_address?: string;
      latitude?: number;
      longitude?: number;
      is_default?: boolean;
    }
  ) =>
    apiFetch<BuyerAddressAPI>(`/v1/buyer/addresses/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteAddress: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/v1/buyer/addresses/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

export const chatApi = {
  listThreads: () => apiFetch<ChatThreadAPI[]>("/v1/chats"),

  openOrCreateThread: (payload: {
    stock_id?: string;
    order_id?: string;
    farmer_id?: string;
    buyer_id?: string;
    qty_kg?: number;
    initial_message?: string;
  }) =>
    apiFetch<ChatThreadAPI>("/v1/chats", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listMessages: (threadId: string) =>
    apiFetch<ChatThreadAPI>(`/v1/chats/${encodeURIComponent(threadId)}/messages`),

  sendMessage: (threadId: string, text: string) =>
    apiFetch<ChatMessageAPI>(`/v1/chats/${encodeURIComponent(threadId)}/messages`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
};

export const activityApi = {
  listAuditLogs: (page = 1, limit = 50, action?: string) => {
    const q = action ? `&action=${encodeURIComponent(action)}` : "";
    return apiFetch<AuditLogItem[]>(`/v1/audit-logs?page=${page}&limit=${limit}${q}`);
  },

  listNotifications: (page = 1, limit = 20, unreadOnly = false) =>
    apiFetch<NotificationListResult>(
      `/v1/notifications?page=${page}&limit=${limit}${unreadOnly ? "&unread_only=true" : ""}`
    ),

  unreadCount: () =>
    apiFetch<{ unread_count: number }>("/v1/notifications/unread-count"),

  markNotificationRead: (notificationId: string) =>
    apiFetch<NotificationItem>(`/v1/notifications/${notificationId}/read`, {
      method: "PATCH",
    }),

  markAllNotificationsRead: () =>
    apiFetch<{ updated_count: number }>("/v1/notifications/read-all", {
      method: "PATCH",
    }),
};

export const agentApi = {
  listModels: () =>
    apiFetch<AgentModelInfoAPI[]>("/v1/agent/models", { auth: false }),

  getSession: () => apiFetch<AgentSessionAPI>("/v1/agent/session"),

  saveSession: (payload: SaveAgentSessionPayload) =>
    apiFetch<AgentSessionAPI>("/v1/agent/session", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  resetSession: () =>
    apiFetch<{ deleted: boolean }>("/v1/agent/session", {
      method: "DELETE",
    }),

  farmerMarketing: (payload: FarmerMarketingPayload, signal?: AbortSignal) =>
    apiFetch<AgentResponseAPI>("/v1/agent/farmer-marketing", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),

  farmerAssistant: (payload: FarmerAssistantPayload, signal?: AbortSignal) =>
    apiFetch<AgentResponseAPI>("/v1/agent/farmer-assistant", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),

  farmerAssistantStream: async (
    payload: FarmerAssistantPayload,
    opts?: {
      onStep?: (step: string) => void;
      signal?: AbortSignal;
    }
  ): Promise<ApiResponse<AgentResponseAPI>> => {
    const doStreamFetch = () => {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      };
      const token = getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      return fetch(`${API_BASE}/v1/agent/farmer-assistant/stream`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: opts?.signal,
      });
    };

    let res = await doStreamFetch();
    if (res.status === 401) {
      const refreshed = await tryRefreshToken();
      if (refreshed) {
        res = await doStreamFetch();
      } else {
        notifySessionExpired();
      }
    }
    if (res.status === 404 || res.status === 405) {
      return agentApi.farmerAssistant(payload, opts?.signal);
    }
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      const msg =
        errBody?.error?.message ||
        errBody?.message ||
        `Gagal menghubungi Asisten Jualan AI (HTTP ${res.status})`;
      throw new Error(msg);
    }
    return consumeAgentSSE(res, opts?.onStep);
  },

  buyerSourcing: (payload: BuyerSourcingPayload, signal?: AbortSignal) =>
    apiFetch<AgentResponseAPI>("/v1/agent/buyer-sourcing", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),

  buyerSourcingStream: async (
    payload: BuyerSourcingPayload,
    opts?: {
      onStep?: (step: string) => void;
      signal?: AbortSignal;
    }
  ): Promise<ApiResponse<AgentResponseAPI>> => {
    // Proactively refresh an expired access token before calling OptionalAuth stream
    // so logged-in users are never silently downgraded to guest quota.
    const existingToken = getAccessToken();
    if (
      existingToken &&
      isJwtExpiredOrExpiringSoon(existingToken) &&
      getRefreshToken()
    ) {
      await tryRefreshToken();
    }

    const makeStreamRequest = async () => {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      };
      const token = getAccessToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      return fetch(`${API_BASE}/v1/agent/buyer-sourcing/stream`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: opts?.signal,
      });
    };

    let res = await makeStreamRequest();

    // Graceful fallback if an older backend binary without /stream is running
    if (res.status === 404 || res.status === 405) {
      return agentApi.buyerSourcing(payload, opts?.signal);
    }

    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      const errCode =
        errBody?.error_code || errBody?.error?.code || "";

      // If a logged-in user's short-lived access token expired, refresh once so OptionalAuth
      // never mistakes them for an unauthenticated guest hitting GUEST_AI_LIMIT_REACHED.
      if (
        (res.status === 401 ||
          (res.status === 403 && errCode === "GUEST_AI_LIMIT_REACHED")) &&
        getRefreshToken()
      ) {
        const refreshed = await tryRefreshToken();
        if (refreshed) {
          res = await makeStreamRequest();
        } else if (res.status === 401) {
          notifySessionExpired();
        }
      }

      if (!res.ok) {
        const finalErrBody = res.bodyUsed
          ? errBody
          : await res.json().catch(() => errBody);
        const finalCode =
          finalErrBody?.error_code || finalErrBody?.error?.code || errCode;
        const prefix = finalCode ? `[${finalCode}] ` : "";
        const msg =
          finalErrBody?.error?.message ||
          finalErrBody?.message ||
          `Gagal menghubungi Asisten AI (HTTP ${res.status})`;
        throw new Error(`${prefix}${msg}`);
      }
    }

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("text/event-stream") || !res.body) {
      return (await res.json()) as ApiResponse<AgentResponseAPI>;
    }
    return consumeAgentSSE(res, opts?.onStep);
  },
};

async function consumeAgentSSE(
  res: Response,
  onStep?: (step: string) => void
): Promise<ApiResponse<AgentResponseAPI>> {
  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("text/event-stream") || !res.body) {
    return (await res.json()) as ApiResponse<AgentResponseAPI>;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalResp: ApiResponse<AgentResponseAPI> | null = null;
  let streamErr: string | null = null;

  const processBlock = (rawBlock: string) => {
    const lines = rawBlock.split("\n");
    let eventName = "message";
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length === 0) return;
    try {
      const parsed = JSON.parse(dataLines.join("\n"));
      if (eventName === "step" && typeof parsed?.step === "string") {
        onStep?.(parsed.step);
      } else if (eventName === "done" && parsed?.data) {
        finalResp = parsed as ApiResponse<AgentResponseAPI>;
      } else if (eventName === "error" && typeof parsed?.message === "string") {
        streamErr = parsed.message;
      }
    } catch {
      // Ignore partial/malformed SSE comment frames
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      let sepIdx = buffer.indexOf("\n\n");
      while (sepIdx >= 0) {
        const block = buffer.slice(0, sepIdx).trim();
        buffer = buffer.slice(sepIdx + 2);
        if (block) processBlock(block);
        sepIdx = buffer.indexOf("\n\n");
      }
    }
    if (buffer.trim()) {
      processBlock(buffer.trim());
    }
  } finally {
    reader.releaseLock();
  }

  if (streamErr) {
    throw new Error(streamErr);
  }
  if (!finalResp) {
    throw new Error("Koneksi streaming AI terputus sebelum jawaban selesai.");
  }
  return finalResp;
}
