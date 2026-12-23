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

// Order statuses (including H-3 re-pooling fallback states per audit 2.3).
const (
	OrderStatusWaitingFarmer   = "WAITING_FARMER_CONFIRMATION"
	OrderStatusConfirmed       = "CONFIRMED_FOR_HARVEST"
	OrderStatusPartialOffered  = "PARTIAL_FULFILLMENT_OFFERED"
	OrderStatusRepoolingFailed = "REPOOLING_FAILED"
	OrderStatusCompleted       = "COMPLETED"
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

// Commodity categories for marketplace filtering.
const (
	CategoryCabai = "CABAI"
	CategorySayur = "SAYUR"
	CategoryUmbi  = "UMBI"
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
	DeliveryNote         string            `gorm:"size:300;not null;default:''"`
	ArrivalFreshnessDays int               `gorm:"not null"`
	OrderStatus          string            `gorm:"size:40;index;not null"`
	Allocations          []OrderAllocation `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE"`
	RepoolingEvents      []RepoolingEvent  `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE"`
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
