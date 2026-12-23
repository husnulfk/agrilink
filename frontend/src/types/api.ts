export type UserRole = "FARMER" | "BUYER";
export type PriceStatus = "GREEN" | "YELLOW" | "RED";
export type StorageMethod = "ROOM_TEMP" | "VENTILATED_SHADE" | "COLD_STORAGE";

export interface ApiMeta {
  page: number;
  limit: number;
  total: number;
}

export interface ApiResponse<T> {
  status: "success" | "error";
  data: T;
  meta?: ApiMeta;
  error_code?: string;
  message?: string;
}

export interface User {
  user_id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  district?: string;
  regency?: string;
  lat?: number;
  lng?: number;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface AuthResult {
  user: User;
  tokens: TokenPair;
}

export interface Commodity {
  commodity_id: string;
  commodity_slug: string;
  display_name: string;
  shelf_life_room_temp_days: number;
  shelf_life_ventilated_shade_days: number;
  shelf_life_cold_storage_days: number;
}

export interface PriceTrendPoint {
  date: string;
  producer_price: number;
  consumer_price: number;
}

export interface MarketBenchmark {
  commodity: string;
  region: string;
  producer_price_per_kg: number;
  consumer_price_per_kg: number;
  anomaly_status: string;
  source: string;
  last_updated: string;
  price_trend_7d: PriceTrendPoint[];
}

export interface LatestBenchmarkSummary {
  commodity: string;
  commodity_slug: string;
  region: string;
  producer_price_per_kg: number;
  consumer_price_per_kg: number;
  anomaly_status: string;
  source: string;
  last_updated: string;
}

export interface FarmerStock {
  stock_id: string;
  commodity: string;
  commodity_slug: string;
  estimated_volume_kg: number;
  allocated_volume_kg: number;
  available_volume_kg: number;
  harvest_date: string;
  storage_method: StorageMethod;
  pool_status: string;
}

export interface FarmerAllocation {
  allocation_id: string;
  order_id: string;
  commodity: string;
  buyer_area: string;
  my_quota_kg: number;
  total_pool_kg: number;
  offered_price_per_kg: number;
  reference_price_per_kg: number;
  price_status: PriceStatus;
  estimated_gross_revenue: number;
  harvest_deadline: string;
  response_deadline?: string;
  allocation_status: string;
}

export interface RespondAllocationResult {
  allocation_id: string;
  status: string;
  shortfall_kg: number;
  repooling_triggered: boolean;
  repooling_status?: string;
  message: string;
}

export interface SmartPoolSearchResult {
  parsed_intent: {
    commodity: string;
    commodity_slug: string;
    requested_volume_kg: number;
    delivery_date: string;
    buyer_bid_price_per_kg: number;
  };
  price_benchmark: {
    reference_price_per_kg: number;
    source: string;
    updated_at: string;
    price_status: PriceStatus;
    warning_message: string;
  };
  pooling_package: {
    package_id: string;
    expires_at: string;
    total_volume_kg: number;
    buffer_stock_kg: number;
    farmer_count: number;
    origin_area: string;
    estimated_harvest_date: string;
    arrival_freshness_days: number;
    total_price: number;
    allocations: {
      allocation_id: string;
      farmer_alias: string;
      allocated_kg: number;
      share_percentage: number;
    }[];
  } | null;
}

export interface CheckoutResult {
  order_id: string;
  invoice_number: string;
  order_status: string;
  total_volume_kg: number;
  agreed_price_per_kg: number;
  total_amount: number;
}

export interface BuyerOrderSummary {
  order_id: string;
  invoice_number: string;
  commodity: string;
  origin_area: string;
  farmer_count: number;
  total_volume_kg: number;
  agreed_price_per_kg: number;
  total_amount: number;
  delivery_date: string;
  order_status: string;
  created_at: string;
}

export interface BuyerOrderDetail {
  order_id: string;
  invoice_number: string;
  order_status: string;
  commodity: string;
  total_volume_kg: number;
  agreed_price_per_kg: number;
  total_amount: number;
  price_adjustment: number;
  estimated_harvest_date: string;
  delivery_date: string;
  arrival_freshness_days: number;
  origin_area: string;
  farmer_count: number;
  allocations: {
    allocation_id: string;
    farmer_alias: string;
    allocated_kg: number;
    share_percentage: number;
    allocation_status: string;
  }[];
  repooling_history: {
    timestamp: string;
    note: string;
  }[];
}

export interface HandoverResult {
  order_id: string;
  order_status: string;
  total_actual_weight_kg: number;
  total_transaction_value: number;
  price_adjustment: number;
  revenue_distribution: {
    allocation_id: string;
    farmer_alias: string;
    actual_weight_kg: number;
    share_percentage: number;
    payout_amount: number;
  }[];
}

export interface AuditLogItem {
  audit_id: string;
  actor_id: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata?: Record<string, unknown>;
  ip_address?: string;
  request_id?: string;
  created_at: string;
}

export interface NotificationItem {
  notification_id: string;
  user_id: string;
  user_role: string;
  type: string;
  title: string;
  message: string;
  entity_type?: string;
  entity_id?: string;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

export interface NotificationListResult {
  unread_count: number;
  items: NotificationItem[];
}