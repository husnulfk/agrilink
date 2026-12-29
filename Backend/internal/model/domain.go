package model

import "time"

// StorageMethod values matching API contract v1.1.
const (
	StorageRoomTemp        = "ROOM_TEMP"
	StorageVentilatedShade = "VENTILATED_SHADE"
	StorageColdStorage     = "COLD_STORAGE"
)

// Stock pool statuses.
const (
	PoolStatusActive    = "ACTIVE_IN_POOL"
	PoolStatusPartial   = "PARTIALLY_ALLOCATED"
	PoolStatusAllocated = "FULLY_ALLOCATED"
)

// Price benchmark statuses (FR-1.2 & FR-2.2).
const (
	PriceStatusGreen  = "GREEN"
	PriceStatusYellow = "YELLOW"
	PriceStatusRed    = "RED"
)

// Quality grade standards (Feature #7).
const (
	GradeA     = "GRADE_A"
	GradeB     = "GRADE_B"
	GradeCurah = "GRADE_CURAH"
)

// Order statuses (including H-3 re-pooling fallback states per audit 2.3 and buyer cancel cutoff).
const (
	OrderStatusWaitingFarmer   = "WAITING_FARMER_CONFIRMATION"
	OrderStatusConfirmed       = "CONFIRMED_FOR_HARVEST"
	OrderStatusPartialOffered  = "PARTIAL_FULFILLMENT_OFFERED"
	OrderStatusRepoolingFailed = "REPOOLING_FAILED"
	OrderStatusCompleted       = "COMPLETED"
	OrderStatusCancelled       = "CANCELLED"
)

// Escrow payment statuses (simulated local ledger for demo).
const (
	EscrowPendingDP     = "PENDING_DP"
	EscrowLocked        = "ESCROW_LOCKED"
	EscrowReleased      = "RELEASED"
	EscrowPartialRefund = "PARTIAL_REFUNDED"
	EscrowRefunded      = "REFUNDED"
)

// Allocation statuses.
const (
	AllocStatusWaiting   = "WAITING_CONFIRMATION"
	AllocStatusConfirmed = "CONFIRMED"
	AllocStatusPartial   = "PARTIAL_CONFIRMED"
	AllocStatusRejected  = "REJECTED"
	AllocStatusExpired   = "EXPIRED_NO_RESPONSE"
	AllocStatusCompleted = "COMPLETED"
)

// Commodity categories for marketplace filtering (20 kitchen-supply categories in 5 sectors across West Java).
const (
	CategoryPangan       = "PANGAN"
	CategoryPalawija     = "PALAWIJA"
	CategoryKacangBiji   = "KACANG_BIJI"
	CategoryCabai        = "CABAI"
	CategorySayurDaun    = "SAYUR_DAUN"
	CategorySayur        = "SAYUR"
	CategoryUmbi         = "UMBI"
	CategoryRempah       = "REMPAH"
	CategoryBumbuDaun    = "BUMBU_DAUN"
	CategoryJamur        = "JAMUR"
	CategoryBuah         = "BUAH"
	CategoryBuahMusim    = "BUAH_MUSIM"
	CategoryDagingUnggas = "DAGING_UNGGAS"
	CategoryTelurSusu    = "TELUR_SUSU"
	CategoryIkanTawar    = "IKAN_TAWAR"
	CategoryHasilLaut    = "HASIL_LAUT"
	CategoryTahuTempe    = "TAHU_TEMPE"
	CategoryOlahanDapur  = "OLAHAN_DAPUR"
	CategoryKelapaGula   = "KELAPA_GULA"
	CategoryKopiTeh      = "KOPI_TEH"
	// Legacy alias retained for backward compatibility with older records.
	CategoryPerkebunan = "PERKEBUNAN"
)

// Commodity is the master catalog preventing free-text typos across Smart Pooling & Benchmarks (Audit 3.2).
type Commodity struct {
	ID                       string    `gorm:"primaryKey;size:64" json:"commodity_id"`
	Slug                     string    `gorm:"size:120;uniqueIndex;not null" json:"commodity_slug"`
	DisplayName              string    `gorm:"size:120;not null" json:"display_name"`
	ShortName                string    `gorm:"size:64;not null;default:''" json:"short_name"`
	Category                 string    `gorm:"size:24;index;not null;default:'SAYUR'" json:"category"`
	ImageURL                 string    `gorm:"size:255;not null;default:''" json:"image_url,omitempty"`
	ShelfLifeRoomTemp        int       `gorm:"not null;default:4" json:"shelf_life_room_temp_days"`
	ShelfLifeVentilatedShade int       `gorm:"not null;default:7" json:"shelf_life_ventilated_shade_days"`
	ShelfLifeColdStorage     int       `gorm:"not null;default:10" json:"shelf_life_cold_storage_days"`
	CreatedAt                time.Time `json:"-"`
	UpdatedAt                time.Time `json:"-"`
}

// MarketPrice stores curated Bapanas / SILINDA Jabar daily snapshots (FR-2.1).
// Composite index (commodity_slug, region_slug, price_date DESC) backs fast 7-day trend queries.
type MarketPrice struct {
	ID                 string    `gorm:"primaryKey;size:80"`
	Commodity          string    `gorm:"size:120;index;not null"`
	CommoditySlug      string    `gorm:"size:120;index:idx_mp_lookup,priority:1;not null"`
	Region             string    `gorm:"size:120;not null"`
	RegionSlug         string    `gorm:"size:120;index:idx_mp_lookup,priority:2;not null;default:'jawa_barat'"`
	ProducerPricePerKg int64     `gorm:"not null"`
	ConsumerPricePerKg int64     `gorm:"not null"`
	AnomalyStatus      string    `gorm:"size:24;not null;default:'NORMAL'"`
	AnomalyIndex       float64   `gorm:"not null;default:0"`
	Source             string    `gorm:"size:200;not null"`
	PriceDate          time.Time `gorm:"type:date;index:idx_mp_lookup,priority:3,sort:desc;not null"`
	CreatedAt          time.Time
	UpdatedAt          time.Time
}

// FarmerStock represents a farmer's registered harvest stock in the regional pool.
// Composite index (commodity_slug, pool_status, harvest_date) prevents full-table scans during Smart Pooling (Audit 4.3).
type FarmerStock struct {
	ID                string    `gorm:"primaryKey;size:64"`
	FarmerID          string    `gorm:"size:64;index;not null"`
	Commodity         string    `gorm:"size:120;not null"`
	CommoditySlug     string    `gorm:"size:120;index:idx_fs_pool_lookup,priority:1;not null;default:''"`
	Title             string    `gorm:"size:160;not null;default:''"`
	PricePerKg        int64     `gorm:"not null;default:0"`
	MinOrderKg        float64   `gorm:"not null;default:10"`
	Description       string    `gorm:"type:text;not null;default:''"`
	ImageURL          string    `gorm:"type:text;not null;default:''"`
	EstimatedVolumeKg float64   `gorm:"not null"`
	AllocatedVolumeKg float64   `gorm:"not null;default:0"`
	AvailableVolumeKg float64   `gorm:"not null"`
	HarvestDate       time.Time `gorm:"type:date;index:idx_fs_pool_lookup,priority:3;not null"`
	StorageMethod     string    `gorm:"size:32;not null"`
	QualityGrade      string    `gorm:"size:24;index;not null;default:'GRADE_A'"`
	BaseShelfLifeDays int       `gorm:"not null"`
	District          string    `gorm:"size:100;index:idx_fs_location,priority:2;not null"`
	Regency           string    `gorm:"size:120;index:idx_fs_location,priority:1;not null"`
	Lat               float64   `gorm:"not null"`
	Lng               float64   `gorm:"not null"`
	PoolStatus        string    `gorm:"size:32;index:idx_fs_pool_lookup,priority:2;not null"`
	CreatedAt         time.Time
	UpdatedAt         time.Time
}

// PoolingPackage is a Smart Pooling proposal with a 15-minute TTL before checkout (Audit 2.1).
type PoolingPackage struct {
	ID                   string               `gorm:"primaryKey;size:64"`
	BuyerID              string               `gorm:"size:64;index;not null"`
	BuyerCity            string               `gorm:"size:120;not null"`
	BuyerLat             float64              `gorm:"not null"`
	BuyerLng             float64              `gorm:"not null"`
	Commodity            string               `gorm:"size:120;not null"`
	CommoditySlug        string               `gorm:"size:120;not null;default:''"`
	RequestedVolumeKg    float64              `gorm:"not null"`
	BufferStockKg        float64              `gorm:"not null"` // standby capacity in 30km radius (not billed to buyer)
	OfferedPricePerKg    int64                `gorm:"not null"`
	ReferencePricePerKg  int64                `gorm:"not null"`
	PriceStatus          string               `gorm:"size:16;not null"`
	OriginArea           string               `gorm:"size:255;not null"`
	EstimatedHarvestDate time.Time            `gorm:"type:date;not null"`
	DeliveryDate         time.Time            `gorm:"type:date;not null"`
	ArrivalFreshnessDays int                  `gorm:"not null"`
	Status               string               `gorm:"size:32;not null;default:DRAFT"`
	ExpiresAt            time.Time            `gorm:"index;not null;default:CURRENT_TIMESTAMP"`
	Items                []PoolingPackageItem `gorm:"foreignKey:PackageID;constraint:OnDelete:CASCADE"`
	CreatedAt            time.Time
	UpdatedAt            time.Time
}

type PoolingPackageItem struct {
	ID              string  `gorm:"primaryKey;size:64"`
	PackageID       string  `gorm:"size:64;index;not null"`
	StockID         string  `gorm:"size:64;index;not null"`
	FarmerID        string  `gorm:"size:64;index;not null"`
	FarmerAlias     string  `gorm:"size:120;not null"`
	District        string  `gorm:"size:100;not null"`
	AllocatedKg     float64 `gorm:"not null"`
	SharePercentage float64 `gorm:"not null"`
}

// Order represents a locked B2B pre-order created from a PoolingPackage.
// UNIQUE(package_id) and nullable UNIQUE(idempotency_key) enforce checkout idempotency (Runtime Audit 1).
type Order struct {
	ID                   string            `gorm:"primaryKey;size:64"`
	InvoiceNumber        string            `gorm:"size:64;uniqueIndex;not null"`
	PackageID            string            `gorm:"size:64;uniqueIndex;not null"`
	IdempotencyKey       *string           `gorm:"size:128;uniqueIndex"`
	BuyerID              string            `gorm:"size:64;index;not null"`
	BuyerArea            string            `gorm:"size:120;not null"`
	BuyerLat             float64           `gorm:"not null"`
	BuyerLng             float64           `gorm:"not null"`
	Commodity            string            `gorm:"size:120;not null"`
	CommoditySlug        string            `gorm:"size:120;not null;default:''"`
	OriginArea           string            `gorm:"size:255;not null"`
	FarmerCount          int               `gorm:"not null"`
	TotalVolumeKg        float64           `gorm:"not null"`
	AgreedPricePerKg     int64             `gorm:"not null"`
	ReferencePricePerKg  int64             `gorm:"not null"`
	PriceStatus          string            `gorm:"size:16;not null"`
	TotalAmount          int64             `gorm:"not null"`
	PriceAdjustment      int64             `gorm:"not null;default:0"` // actual - initial pre-order value
	TotalActualWeightKg  float64           `gorm:"not null;default:0"`
	EstimatedHarvestDate time.Time         `gorm:"type:date;not null"`
	DeliveryDate         time.Time         `gorm:"type:date;not null"`
	DeliverySlot         string            `gorm:"size:40;not null;default:'05.00 - 07.00 WIB'"`
	DeliveryAddress      string            `gorm:"size:300;not null;default:''"`
	DeliveryAddressLabel string            `gorm:"size:80;not null;default:''"`
	DeliveryAddressText  string            `gorm:"type:text;not null;default:''"`
	DeliveryLat          float64           `gorm:"not null;default:0"`
	DeliveryLng          float64           `gorm:"not null;default:0"`
	DeliveryNote         string            `gorm:"size:300;not null;default:''"`
	ArrivalFreshnessDays int               `gorm:"not null"`
	OrderStatus          string            `gorm:"size:40;index;not null"`
	EscrowStatus         string            `gorm:"size:32;not null;default:'ESCROW_LOCKED'"`
	EscrowPaymentMethod  string            `gorm:"size:24;not null;default:'QRIS'"`
	EscrowDPPercent      int               `gorm:"not null;default:30"`
	EscrowDPAmount       int64             `gorm:"not null;default:0"`
	EscrowLockedAmount   int64             `gorm:"not null;default:0"`
	EscrowRefCode        string            `gorm:"size:64;not null;default:''"`
	DistanceKm           float64           `gorm:"not null;default:0"`
	FleetType            string            `gorm:"size:24;not null;default:''"`
	ShippingCost         int64             `gorm:"not null;default:0"`
	CollectionHub        string            `gorm:"size:160;not null;default:''"`
	HandoverOTP          string            `gorm:"size:12;not null;default:''"`
	HandoverPhotoURL     string            `gorm:"type:text;not null;default:''"`
	HandoverVerifiedAt   *time.Time
	CancelReason         string            `gorm:"size:300;not null;default:''"`
	CancelledAt          *time.Time
	Allocations          []OrderAllocation `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE"`
	RepoolingEvents      []RepoolingEvent  `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE"`
	Complaints           []OrderComplaint  `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE"`
	CreatedAt            time.Time
	UpdatedAt            time.Time
}

// OrderAllocation tracks each individual farmer's quota, confirmation SLA, and payout within an Order.
type OrderAllocation struct {
	ID                string    `gorm:"primaryKey;size:64"`
	OrderID           string    `gorm:"size:64;index;not null"`
	StockID           string    `gorm:"size:64;index;not null"`
	FarmerID          string    `gorm:"size:64;index;not null"`
	FarmerAlias       string    `gorm:"size:120;not null;default:''"`
	District          string    `gorm:"size:100;not null"`
	AllocatedKg       float64   `gorm:"not null"`
	ConfirmedVolumeKg float64   `gorm:"not null;default:0"`
	ActualWeightKg    float64   `gorm:"not null;default:0"`
	SharePercentage   float64   `gorm:"not null"`
	PayoutAmount      int64     `gorm:"not null;default:0"`
	AllocationStatus  string    `gorm:"size:32;index;not null"`
	Reason            string    `gorm:"size:255"`
	HarvestDeadline   time.Time `gorm:"type:date;not null"`
	ResponseDeadline  time.Time `gorm:"index"`
	CreatedAt         time.Time
	UpdatedAt         time.Time
}

// RepoolingEvent logs automatic H-3 replacement allocations for buyer transparency.
type RepoolingEvent struct {
	ID                      string    `gorm:"primaryKey;size:64"`
	OrderID                 string    `gorm:"size:64;index;not null"`
	OriginalAllocationID    string    `gorm:"size:64;not null"`
	ReplacementAllocationID string    `gorm:"size:64"`
	ShortfallKg             float64   `gorm:"not null"`
	FilledKg                float64   `gorm:"not null"`
	Note                    string    `gorm:"size:500;not null"`
	CreatedAt               time.Time
}

// OrderComplaint records freshness/shrinkage disputes with a 12-hour resolution SLA.
type OrderComplaint struct {
	ID          string    `gorm:"primaryKey;size:64" json:"complaint_id"`
	OrderID     string    `gorm:"size:64;index;not null" json:"order_id"`
	BuyerID     string    `gorm:"size:64;index;not null" json:"buyer_id"`
	Category    string    `gorm:"size:32;not null" json:"category"`
	DamagedKg   float64   `gorm:"not null" json:"damaged_kg"`
	ClaimAmount int64     `gorm:"not null" json:"claim_amount"`
	Description string    `gorm:"size:500;not null" json:"description"`
	PhotoURL    string    `gorm:"type:text;not null;default:''" json:"photo_url,omitempty"`
	Status      string    `gorm:"size:24;not null;default:'OPEN'" json:"status"`
	SLADeadline time.Time `json:"sla_deadline"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// WhatsAppLog stores simulated WhatsApp SLA 24h bot notifications and farmer quick replies.
type WhatsAppLog struct {
	ID           string    `gorm:"primaryKey;size:64" json:"log_id"`
	FarmerID     string    `gorm:"size:64;index;not null" json:"farmer_id"`
	OrderID      string    `gorm:"size:64;index;not null" json:"order_id"`
	AllocationID string    `gorm:"size:64;index;not null" json:"allocation_id"`
	Phone        string    `gorm:"size:32;not null" json:"phone"`
	Direction    string    `gorm:"size:16;not null" json:"direction"` // OUTBOUND | INBOUND
	Message      string    `gorm:"size:600;not null" json:"message"`
	Status       string    `gorm:"size:24;not null" json:"status"` // SENT | REPLIED
	ActionTaken  string    `gorm:"size:32;not null;default:''" json:"action_taken,omitempty"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

// AIChatSession stores the single active AI assistant conversation per user account.
// Strictly one row per user_id (uniqueIndex); resetting or expiration deletes the row (ON DELETE CASCADE messages).
type AIChatSession struct {
	ID             string          `gorm:"primaryKey;size:64" json:"session_id"`
	UserID         string          `gorm:"uniqueIndex;size:64;not null" json:"user_id"`
	Role           string          `gorm:"size:24;not null;default:'BUYER'" json:"role"` // "BUYER" | "FARMER" | "GUEST"
	Provider       string          `gorm:"size:32;not null;default:'nvidia'" json:"provider"`
	ThinkingMode   string          `gorm:"size:32;not null;default:'fast'" json:"thinking_mode"`
	ContextSummary string          `gorm:"type:text;not null;default:''" json:"context_summary"`
	MessagesJSON   string          `gorm:"type:text;not null;default:'[]'" json:"-"`
	LastActiveAt   time.Time       `gorm:"index" json:"last_active_at"`
	ExpiresAt      time.Time       `gorm:"index" json:"expires_at"`
	Messages       []AIChatMessage `gorm:"foreignKey:SessionID;constraint:OnDelete:CASCADE;" json:"-"`
	CreatedAt      time.Time       `json:"created_at"`
	UpdatedAt      time.Time       `json:"updated_at"`
}

// BuyerAddress stores saved delivery addresses for a buyer account.
type BuyerAddress struct {
	ID            string    `gorm:"primaryKey;size:64" json:"id"`
	UserID        string    `gorm:"size:64;index;not null" json:"user_id"`
	Label         string    `gorm:"size:80;not null" json:"label"`
	RecipientName string    `gorm:"size:120;not null" json:"recipient_name"`
	Phone         string    `gorm:"size:32;not null" json:"phone"`
	DistrictName  string    `gorm:"size:100;not null" json:"district_name"`
	CityName      string    `gorm:"size:120;not null" json:"city_name"`
	FullAddress   string    `gorm:"type:text;not null" json:"full_address"`
	Latitude      float64   `gorm:"not null" json:"latitude"`
	Longitude     float64   `gorm:"not null" json:"longitude"`
	IsDefault     bool      `gorm:"not null;default:false" json:"is_default"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// AIChatMessage stores provider-neutral canonical conversation turns for seamless mid-chat failover.
type AIChatMessage struct {
	ID                string    `gorm:"primaryKey;size:64" json:"id"`
	SessionID         string    `gorm:"size:64;index:idx_ai_msg_session_created,priority:1;not null" json:"session_id"`
	Role              string    `gorm:"size:24;not null" json:"role"` // "user" | "assistant" | "system"
	Content           string    `gorm:"type:text;not null" json:"content"`
	ToolName          string    `gorm:"size:64;not null;default:''" json:"tool_name,omitempty"`
	ToolResultSummary string    `gorm:"type:text;not null;default:''" json:"tool_result_summary,omitempty"`
	Provider          string    `gorm:"size:32;not null;default:''" json:"provider,omitempty"`
	CreatedAt         time.Time `gorm:"index:idx_ai_msg_session_created,priority:2;not null" json:"created_at"`
}
