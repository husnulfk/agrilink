export type UserRole = "FARMER" | "BUYER";
export type PriceStatus = "GREEN" | "YELLOW" | "RED";
export type StorageMethod = "ROOM_TEMP" | "VENTILATED_SHADE" | "COLD_STORAGE";
export type QualityGrade = "GRADE_A" | "GRADE_B" | "GRADE_CURAH";
export type CommodityCategory =
  | "PANGAN"
  | "PALAWIJA"
  | "KACANG_BIJI"
  | "CABAI"
  | "SAYUR_DAUN"
  | "SAYUR"
  | "UMBI"
  | "REMPAH"
  | "BUMBU_DAUN"
  | "JAMUR"
  | "BUAH"
  | "BUAH_MUSIM"
  | "DAGING_UNGGAS"
  | "TELUR_SUSU"
  | "IKAN_TAWAR"
  | "HASIL_LAUT"
  | "TAHU_TEMPE"
  | "OLAHAN_DAPUR"
  | "KELAPA_GULA"
  | "KOPI_TEH";

export interface ApiMeta {
  page: number;
  limit: number;
  total?: number;
  total_items?: number;
  total_pages?: number;
  suggestion?: string;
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
  preferred_delivery_slot?: string;
  default_delivery_address?: string;
  default_delivery_note?: string;
  bank_account?: string;
  bio?: string;
  response_time?: string;
  harvest_window?: string;
  facility?: string;
  avatar_url?: string;
}

export interface UpdateProfilePayload {
  name?: string;
  phone?: string;
  district?: string;
  regency?: string;
  lat?: number;
  lng?: number;
  preferred_delivery_slot?: string;
  default_delivery_address?: string;
  default_delivery_note?: string;
  bank_account?: string;
  bio?: string;
  response_time?: string;
  harvest_window?: string;
  facility?: string;
  avatar_url?: string;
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
  short_name?: string;
  category?: string;
  image_url?: string;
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
  title?: string;
  commodity: string;
  commodity_slug: string;
  price_per_kg?: number;
  min_order_kg?: number;
  description?: string;
  image_url?: string;
  district?: string;
  regency?: string;
  estimated_volume_kg: number;
  allocated_volume_kg: number;
  available_volume_kg: number;
  harvest_date: string;
  storage_method: StorageMethod;
  quality_grade?: QualityGrade;
  pool_status: string;
}

export interface UpdateStockPayload {
  title?: string;
  price_per_kg?: number;
  available_volume_kg?: number;
  min_order_kg?: number;
  district?: string;
  regency?: string;
  harvest_date?: string;
  storage_method?: StorageMethod;
  quality_grade?: QualityGrade;
  description?: string;
  image_url?: string;
}

export interface FarmerDashboardAPI {
  disbursed_revenue: number;
  total_available_kg: number;
  pending_orders_count: number;
  active_stocks_count: number;
}

export interface FarmerPayoutItemAPI {
  allocation_id: string;
  order_id: string;
  invoice_number: string;
  commodity: string;
  buyer_name: string;
  buyer_area: string;
  actual_kg: number;
  unit_price: number;
  amount: number;
  status: "PAID" | "PENDING";
  date: string;
}

export interface FarmerPayoutsAPI {
  total_paid: number;
  paid_count: number;
  total_pending: number;
  pending_count: number;
  bank_account: string;
  items: FarmerPayoutItemAPI[];
}

export interface BackwardScheduleAPI {
  harvest_deadline_at: string;
  pickup_ready_at: string;
  arrival_at: string;
  transit_minutes: number;
  distance_km: number;
  is_urgent: boolean;
}

export interface FarmerAllocation {
  allocation_id: string;
  order_id: string;
  invoice_number?: string;
  commodity: string;
  quality_grade?: string;
  buyer_name?: string;
  buyer_area: string;
  delivery_slot?: string;
  delivery_note?: string;
  delivery_address_label?: string;
  delivery_address_text?: string;
  escrow_status?: string;
  order_status?: string;
  my_quota_kg: number;
  total_pool_kg: number;
  offered_price_per_kg: number;
  reference_price_per_kg: number;
  price_status: PriceStatus;
  estimated_gross_revenue: number;
  actual_weight_kg?: number;
  payout_amount?: number;
  harvest_deadline: string;
  response_deadline?: string;
  allocation_status: string;
  backward_schedule?: BackwardScheduleAPI;
}

export interface RespondAllocationResult {
  allocation_id: string;
  status: string;
  shortfall_kg: number;
  repooling_triggered: boolean;
  repooling_status?: string;
  message: string;
}

export interface ReviewAPI {
  review_id: string;
  stock_id: string;
  order_id?: string;
  farmer_id: string;
  buyer_id: string;
  buyer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface MarketplaceProductAPI {
  stock_id: string;
  commodity_slug: string;
  commodity: string;
  name: string;
  short_name: string;
  category: CommodityCategory | string;
  price_per_kg: number;
  market_price_per_kg: number;
  save_percent: number;
  min_order_kg: number;
  available_volume_kg: number;
  estimated_volume_kg: number;
  harvest_date: string;
  harvest_key: "TODAY" | "TOMORROW" | "NEXT3" | string;
  harvest_label: string;
  storage_method: StorageMethod;
  quality_grade?: QualityGrade;
  base_shelf_life_days: number;
  origin: string;
  district: string;
  regency: string;
  lat?: number;
  lng?: number;
  dist_km: number;
  farmer_id: string;
  farmer_name: string;
  farmer_rating: number;
  farmer_deals: number;
  description: string;
  image_url: string;
  pool_status: string;
}

export interface ProductDetailAPI extends MarketplaceProductAPI {
  reviews: ReviewAPI[];
  price_trend: PriceTrendPoint[];
}

export interface FarmerProfileAPI {
  farmer_id: string;
  name: string;
  district: string;
  regency: string;
  origin: string;
  dist_km: number;
  rating: number;
  completed_deals: number;
  joined_at: string;
  response_time: string;
  harvest_window: string;
  facility: string;
  bio: string;
  avatar_url: string;
  products: MarketplaceProductAPI[];
}

export interface FAQItemAPI {
  id: string;
  question: string;
  answer: string;
}

export interface CartItemAPI {
  item_id: string;
  stock_id: string;
  commodity_slug: string;
  name: string;
  origin: string;
  image_url: string;
  min_order_kg: number;
  available_volume_kg: number;
  quantity_kg: number;
  bid_price_per_kg: number;
  market_price_per_kg: number;
  subtotal: number;
  checked: boolean;
}

export interface CartSummaryAPI {
  items: CartItemAPI[];
  item_count: number;
  selected_count: number;
  total_kg: number;
  total_amount: number;
  total_market_value: number;
  total_savings: number;
  service_fee: number;
}

export interface CartCheckoutResultAPI {
  orders: {
    ID?: string;
    order_id?: string;
    InvoiceNumber?: string;
    invoice_number?: string;
  }[];
  total_kg: number;
  total_amount: number;
}

export interface ChatMessageAPI {
  message_id: string;
  thread_id: string;
  sender_id: string;
  sender_role: UserRole;
  text: string;
  created_at: string;
}

export interface ChatThreadAPI {
  chat_id: string;
  order_id?: string;
  invoice_number?: string;
  stock_id?: string;
  commodity_slug: string;
  commodity_name: string;
  qty_kg: number;
  buyer_id: string;
  buyer_name: string;
  buyer_area: string;
  farmer_id: string;
  farmer_name: string;
  farmer_area: string;
  last_message?: string;
  last_message_at: string;
  messages?: ChatMessageAPI[];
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
  delivery_slot?: string;
  delivery_address?: string;
  delivery_note?: string;
}

export interface BuyerOrderSummary {
  order_id: string;
  invoice_number: string;
  commodity: string;
  commodity_slug?: string;
  origin_area: string;
  farmer_count: number;
  total_volume_kg: number;
  agreed_price_per_kg: number;
  total_amount: number;
  delivery_date: string;
  delivery_slot?: string;
  delivery_address?: string;
  delivery_note?: string;
  order_status: string;
  escrow_status?: string;
  escrow_dp_amount?: number;
  shipping_cost?: number;
  fleet_type?: string;
  collection_hub?: string;
  reviewed?: boolean;
  created_at: string;
}

export interface OrderComplaintAPI {
  complaint_id: string;
  category: string;
  damaged_kg: number;
  claim_amount: number;
  description: string;
  photo_url?: string;
  status: string;
  sla_deadline: string;
  created_at: string;
}

export interface WhatsAppLogAPI {
  log_id: string;
  farmer_id: string;
  order_id: string;
  allocation_id: string;
  phone: string;
  direction: "OUTBOUND" | "INBOUND";
  message: string;
  status: string;
  action_taken?: string;
  created_at: string;
}

export interface BuyerOrderDetail {
  order_id: string;
  invoice_number: string;
  order_status: string;
  escrow_status?: string;
  escrow_payment_method?: string;
  escrow_dp_percent?: number;
  escrow_dp_amount?: number;
  escrow_locked_amount?: number;
  escrow_ref_code?: string;
  distance_km?: number;
  fleet_type?: string;
  shipping_cost?: number;
  collection_hub?: string;
  handover_otp?: string;
  handover_photo_url?: string;
  handover_verified_at?: string | null;
  cancel_reason?: string;
  cancelled_at?: string | null;
  commodity: string;
  commodity_slug?: string;
  total_volume_kg: number;
  total_actual_weight_kg?: number;
  agreed_price_per_kg: number;
  market_price_per_kg?: number;
  total_amount: number;
  price_adjustment: number;
  estimated_harvest_date: string;
  delivery_date: string;
  delivery_slot?: string;
  delivery_address?: string;
  delivery_address_label?: string;
  delivery_address_text?: string;
  delivery_lat?: number;
  delivery_lng?: number;
  buyer_lat?: number;
  buyer_lng?: number;
  delivery_note?: string;
  reviewed?: boolean;
  arrival_freshness_days: number;
  origin_area: string;
  farmer_count: number;
  allocations: {
    allocation_id: string;
    farmer_alias: string;
    district?: string;
    lat?: number;
    lng?: number;
    allocated_kg: number;
    actual_weight_kg?: number;
    share_percentage: number;
    payout_amount?: number;
    allocation_status: string;
  }[];
  repooling_history: {
    timestamp: string;
    note: string;
  }[];
  complaints?: OrderComplaintAPI[];
}

export interface RegionDistrictAPI {
  name: string;
  lat: number;
  lng: number;
}

export interface RegionCityAPI {
  regency: string;
  districts: RegionDistrictAPI[];
}

export interface BuyerAddressAPI {
  id: string;
  user_id: string;
  label: string;
  recipient_name: string;
  phone: string;
  district_name: string;
  city_name: string;
  full_address: string;
  latitude: number;
  longitude: number;
  is_default: boolean;
  created_at: string;
  updated_at: string;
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

// ============================================================================
// AGENTIC AI & DIGITAL MARKETING CONTRACTS (PRD SECTION 4)
// ============================================================================

export type AgentProvider = "gemini" | "nvidia";
export type AgentThinkingMode = "fast" | "balanced" | "deep";

export interface AgentThinkingModeOptionAPI {
  id: AgentThinkingMode;
  label: string;
  description: string;
}

export interface AgentModelInfoAPI {
  provider: AgentProvider;
  label: string;
  model: string;
  description: string;
  configured: boolean;
  supports_vision: boolean;
  supports_thinking: boolean;
  thinking_modes?: AgentThinkingModeOptionAPI[];
}

export interface AgentRecommendationAPI {
  stock_id?: string;
  farmer_id: string;
  farmer_name: string;
  commodity?: string;
  commodity_slug?: string;
  origin?: string;
  price_per_kg: number;
  available_stock_kg: number;
  min_order_kg?: number;
  quality_grade?: string;
  rating?: number;
  reasoning: string;
}

export interface AgentMarketingBundleAPI {
  recommended_price_per_kg: number;
  market_producer_price: number;
  market_consumer_price: number;
  pricing_rationale: string;
  catalog_title: string;
  catalog_description: string;
  target_segments: string[];
  whatsapp_pitch: string;
}

export type AgentUIActionType =
  | "DISPLAY_RECOMMENDED_PRODUCTS"
  | "AUTOFILL_PRODUCT_FORM"
  | "OPEN_SEARCH"
  | "OPEN_PRODUCT"
  | "OPEN_FARMER"
  | "OPEN_PRICES"
  | "OPEN_CATEGORIES"
  | "OPEN_CART"
  | "OPEN_HOME"
  | "ADD_TO_CART"
  | "CONFIRM_ORDER"
  | "NONE";

export interface AgentChatTurnAPI {
  role: "user" | "assistant";
  text: string;
}

export interface AgentOrderConfirmationItemAPI {
  stock_id: string;
  commodity_slug: string;
  commodity: string;
  farmer_id: string;
  farmer_name: string;
  origin?: string;
  price_per_kg: number;
  quantity_kg: number;
  subtotal_rp: number;
}

export interface AgentOrderConfirmationAPI {
  items: AgentOrderConfirmationItemAPI[];
  total_kg: number;
  subtotal_rp: number;
  shipping_included: boolean;
  note: string;
  confirm_button_label: string;
}

export interface AgentClarificationOptionAPI {
  label: string;
  value?: string;
  description?: string;
}

export interface AgentClarificationQuestionAPI {
  id: string;
  question: string;
  allow_multi?: boolean;
  manual_placeholder?: string;
  options: AgentClarificationOptionAPI[];
}

export interface AgentCartItemActionAPI {
  stock_id?: string;
  commodity_slug?: string;
  commodity?: string;
  farmer_id?: string;
  farmer_name?: string;
  price_per_kg?: number;
  quantity_kg: number;
}

export interface AgentUIActionAPI {
  type: AgentUIActionType | string;
  label?: string;
  title?: string;
  product_ids?: string[];
  query?: string;
  category?: string;
  grade?: string;
  harvest?: string;
  price_range?: string;
  sort?: string;
  stock_id?: string;
  commodity_slug?: string;
  farmer_id?: string;
  quantity_kg?: number;
  replace_selection?: boolean;
  items?: AgentCartItemActionAPI[];
}

export interface AgentCurrentCartItemAPI {
  stock_id?: string;
  commodity_slug?: string;
  commodity: string;
  farmer_name?: string;
  quantity_kg: number;
  price_per_kg?: number;
  checked: boolean;
}

export interface FarmerProductAutofillAPI {
  name: string;
  commodity_slug: string;
  category: string;
  stock_kg: number;
  price_per_kg: number;
  description: string;
  promo_label?: string;
}

export interface FarmerMarketingCampaignAPI {
  product_id: string;
  product_name: string;
  goal: "clearance" | "b2b_pitch" | string;
  discount_percent: number;
  promo_price_per_kg: number;
  strategy: string;
  promo_copy: string;
  target_segments?: string[];
}

export interface FarmerAssistantPayload {
  provider?: AgentProvider;
  thinking_mode?: AgentThinkingMode;
  prompt: string;
  location?: string;
  farmer_name?: string;
  photo_data_url?: string;
  history?: AgentChatTurnAPI[];
}

export interface AgentResponseAPI {
  provider?: AgentProvider | string;
  model?: string;
  thinking_mode?: AgentThinkingMode | string;
  agent_steps: string[];
  thinking?: string;
  reply?: string;
  summary?: string;
  recommendations: AgentRecommendationAPI[];
  ui_action?: AgentUIActionAPI;
  confirmation?: AgentOrderConfirmationAPI;
  clarifications?: AgentClarificationQuestionAPI[];
  marketing_copy?: string;
  marketing?: AgentMarketingBundleAPI;
  autofill_form?: FarmerProductAutofillAPI;
  campaign?: FarmerMarketingCampaignAPI;
  tools_used?: string[];
  is_fallback: boolean;
  cached?: boolean;
}

export interface FarmerMarketingPayload {
  provider?: AgentProvider;
  thinking_mode?: AgentThinkingMode;
  commodity: string;
  volume_kg: number;
  harvest_date?: string;
  location?: string;
  quality_grade?: string;
  storage_method?: string;
  notes?: string;
  farmer_name?: string;
  photo_data_url?: string;
}

export interface BuyerSourcingPayload {
  provider?: AgentProvider;
  thinking_mode?: AgentThinkingMode;
  prompt: string;
  commodity?: string;
  min_stock_kg?: number;
  max_price_per_kg?: number;
  quality_grade?: string;
  deadline?: string;
  buyer_city?: string;
  buyer_lat?: number;
  buyer_lng?: number;
  history?: AgentChatTurnAPI[];
  current_cart?: AgentCurrentCartItemAPI[];
}

export interface AgentSessionAPI {
  session_id: string;
  provider: AgentProvider | string;
  thinking_mode: AgentThinkingMode | string;
  messages: unknown[];
  updated_at?: string;
}

export interface SaveAgentSessionPayload {
  provider: AgentProvider;
  thinking_mode: AgentThinkingMode;
  messages: unknown[];
}
