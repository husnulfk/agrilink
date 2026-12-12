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

// Order statuses.
const (
	OrderStatusWaitingFarmer = "WAITING_FARMER_CONFIRMATION"
	OrderStatusConfirmed     = "CONFIRMED_FOR_HARVEST"
	OrderStatusCompleted     = "COMPLETED"
)

// Allocation statuses.
const (
	AllocStatusWaiting   = "WAITING_CONFIRMATION"
	AllocStatusConfirmed = "CONFIRMED"
	AllocStatusPartial   = "PARTIAL_CONFIRMED"
	AllocStatusRejected  = "REJECTED"
	AllocStatusCompleted = "COMPLETED"
)

// MarketPrice stores curated Bapanas / SILINDA Jabar daily snapshots (FR-2.1).
// Composite index (commodity_slug, region_slug, price_date) backs fast 7-day trend queries.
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
type FarmerStock struct {
	ID                string    `gorm:"primaryKey;size:64"`
	FarmerID          string    `gorm:"size:64;index;not null"`
	Commodity         string    `gorm:"size:120;index;not null"`
	EstimatedVolumeKg float64   `gorm:"not null"`
	AllocatedVolumeKg float64   `gorm:"not null;default:0"`
	AvailableVolumeKg float64   `gorm:"not null"`
	HarvestDate       time.Time `gorm:"type:date;not null;index"`
	StorageMethod     string    `gorm:"size:32;not null"`
	BaseShelfLifeDays int       `gorm:"not null"`
	District          string    `gorm:"size:100;not null"`
	Regency           string    `gorm:"size:120;not null"`
	Lat               float64   `gorm:"not null"`
	Lng               float64   `gorm:"not null"`
	PoolStatus        string    `gorm:"size:32;index;not null"`
	CreatedAt         time.Time
	UpdatedAt         time.Time
}

// PoolingPackage is a Smart Pooling proposal generated for a buyer before checkout.
type PoolingPackage struct {
	ID                   string               `gorm:"primaryKey;size:64"`
	BuyerID              string               `gorm:"size:64;index;not null"`
	BuyerCity            string               `gorm:"size:120;not null"`
	BuyerLat             float64              `gorm:"not null"`
	BuyerLng             float64              `gorm:"not null"`
	Commodity            string               `gorm:"size:120;not null"`
	RequestedVolumeKg    float64              `gorm:"not null"`
	BufferStockKg        float64              `gorm:"not null"`
	OfferedPricePerKg    int64                `gorm:"not null"`
	ReferencePricePerKg  int64                `gorm:"not null"`
	PriceStatus          string               `gorm:"size:16;not null"`
	OriginArea           string               `gorm:"size:255;not null"`
	EstimatedHarvestDate time.Time            `gorm:"type:date;not null"`
	DeliveryDate         time.Time            `gorm:"type:date;not null"`
	ArrivalFreshnessDays int                  `gorm:"not null"`
	Status               string               `gorm:"size:32;not null;default:DRAFT"`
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
type Order struct {
	ID                   string            `gorm:"primaryKey;size:64"`
	InvoiceNumber        string            `gorm:"size:64;uniqueIndex;not null"`
	PackageID            string            `gorm:"size:64;index;not null"`
	BuyerID              string            `gorm:"size:64;index;not null"`
	BuyerArea            string            `gorm:"size:120;not null"`
	BuyerLat             float64           `gorm:"not null"`
	BuyerLng             float64           `gorm:"not null"`
	Commodity            string            `gorm:"size:120;not null"`
	OriginArea           string            `gorm:"size:255;not null"`
	FarmerCount          int               `gorm:"not null"`
	TotalVolumeKg        float64           `gorm:"not null"`
	AgreedPricePerKg     int64             `gorm:"not null"`
	ReferencePricePerKg  int64             `gorm:"not null"`
	PriceStatus          string            `gorm:"size:16;not null"`
	TotalAmount          int64             `gorm:"not null"`
	TotalActualWeightKg  float64           `gorm:"not null;default:0"`
	EstimatedHarvestDate time.Time         `gorm:"type:date;not null"`
	DeliveryDate         time.Time         `gorm:"type:date;not null"`
	ArrivalFreshnessDays int               `gorm:"not null"`
	OrderStatus          string            `gorm:"size:40;index;not null"`
	Allocations          []OrderAllocation `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE"`
	RepoolingEvents      []RepoolingEvent  `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE"`
	CreatedAt            time.Time
	UpdatedAt            time.Time
}

// OrderAllocation tracks each individual farmer's quota, confirmation, and payout within an Order.
type OrderAllocation struct {
	ID                string    `gorm:"primaryKey;size:64"`
	OrderID           string    `gorm:"size:64;index;not null"`
	StockID           string    `gorm:"size:64;index;not null"`
	FarmerID          string    `gorm:"size:64;index;not null"`
	District          string    `gorm:"size:100;not null"`
	AllocatedKg       float64   `gorm:"not null"`
	ConfirmedVolumeKg float64   `gorm:"not null;default:0"`
	ActualWeightKg    float64   `gorm:"not null;default:0"`
	SharePercentage   float64   `gorm:"not null"`
	PayoutAmount      int64     `gorm:"not null;default:0"`
	AllocationStatus  string    `gorm:"size:32;index;not null"`
	Reason            string    `gorm:"size:255"`
	HarvestDeadline   time.Time `gorm:"type:date;not null"`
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
