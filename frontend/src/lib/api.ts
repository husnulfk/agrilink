import type {
  ApiResponse,
  AuditLogItem,
  AuthResult,
  BuyerOrderDetail,
  BuyerOrderSummary,
  CheckoutResult,
  Commodity,
  FarmerAllocation,
  FarmerStock,
  HandoverResult,
  LatestBenchmarkSummary,
  MarketBenchmark,
  NotificationItem,
  NotificationListResult,
  RespondAllocationResult,
  SmartPoolSearchResult,
  StorageMethod,
  User,
  UserRole,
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

const ADMIN_WHATSAPP_NUMBER =
  process.env.NEXT_PUBLIC_ADMIN_WA || "6281200000000";

export function buildAdminWhatsAppUrl(message: string): string {
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    message
  )}`;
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

async function tryRefreshToken(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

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
  }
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
  } catch {
    throw new Error(
      "Tidak dapat terhubung ke server AgriLink (pastikan Backend berjalan di port 8080)."
    );
  }

  if (res.status === 401 && auth && retry) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiFetch<T>(path, { ...options, retry: false });
    }
    clearTokens();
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

  me: () => apiFetch<User>("/v1/auth/me"),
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
};

export const farmerApi = {
  listStocks: (page = 1, limit = 20) =>
    apiFetch<FarmerStock[]>(`/v1/farmer/stocks?page=${page}&limit=${limit}`),

  createStock: (payload: {
    commodity_slug: string;
    estimated_volume_kg: number;
    harvest_date: string;
    storage_method: StorageMethod;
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

  listAllocations: (page = 1, limit = 20) =>
    apiFetch<FarmerAllocation[]>(`/v1/farmer/allocations?page=${page}&limit=${limit}`),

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
    payload: { package_id: string; delivery_date: string },
    idempotencyKey = generateIdempotencyKey()
  ) =>
    apiFetch<CheckoutResult>("/v1/buyer/orders", {
      method: "POST",
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(payload),
    }),

  listOrders: (page = 1, limit = 20) =>
    apiFetch<BuyerOrderSummary[]>(`/v1/buyer/orders?page=${page}&limit=${limit}`),

  getOrder: (orderId: string) =>
    apiFetch<BuyerOrderDetail>(`/v1/buyer/orders/${orderId}`),

  completeHandover: (
    orderId: string,
    actualDeliveries: { allocation_id: string; actual_weight_kg: number }[]
  ) =>
    apiFetch<HandoverResult>(`/v1/orders/${orderId}/handover`, {
      method: "POST",
      body: JSON.stringify({ actual_deliveries: actualDeliveries }),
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