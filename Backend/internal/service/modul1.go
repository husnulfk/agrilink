package service

import (
	"context"
	"errors"
	"fmt"
	"math"
	"sort"
	"strings"
	"time"

	"agrilink/internal/model"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Modul1Service implements AgriLink Modul 1: Farmer Stock Pool, Agent AI Buyer Smart Pooling,
// Pre-Order Checkout, H-3 Auto Re-Pooling, and Proportional Handover Split.
type Modul1Service struct {
	db *gorm.DB
}

func NewModul1Service(db *gorm.DB) *Modul1Service {
	return &Modul1Service{db: db}
}

type CreateStockInput struct {
	FarmerID          string
	Commodity         string
	EstimatedVolumeKg float64
	HarvestDate       time.Time
	StorageMethod     string
	District          string
	Regency           string
	Lat               float64
	Lng               float64
}

func (s *Modul1Service) CreateFarmerStock(ctx context.Context, in CreateStockInput) (*model.FarmerStock, error) {
	stock := &model.FarmerStock{
		ID:                "stk_" + shortID(),
		FarmerID:          in.FarmerID,
		Commodity:         in.Commodity,
		EstimatedVolumeKg: in.EstimatedVolumeKg,
		AllocatedVolumeKg: 0,
		AvailableVolumeKg: in.EstimatedVolumeKg,
		HarvestDate:       in.HarvestDate,
		StorageMethod:     in.StorageMethod,
		BaseShelfLifeDays: CalculateBaseShelfLife(in.Commodity, in.StorageMethod),
		District:          in.District,
		Regency:           in.Regency,
		Lat:               in.Lat,
		Lng:               in.Lng,
		PoolStatus:        model.PoolStatusActive,
	}
	if err := s.db.WithContext(ctx).Create(stock).Error; err != nil {
		return nil, err
	}
	return stock, nil
}

func (s *Modul1Service) ListFarmerStocks(ctx context.Context, farmerID string) ([]model.FarmerStock, error) {
	q := s.db.WithContext(ctx).Order("harvest_date ASC, created_at DESC")
	if farmerID != "" {
		q = q.Where("farmer_id = ?", farmerID)
	}
	var stocks []model.FarmerStock
	if err := q.Find(&stocks).Error; err != nil {
		return nil, err
	}
	return stocks, nil
}

type FarmerAllocationView struct {
	AllocationID          string  `json:"allocation_id"`
	OrderID               string  `json:"order_id"`
	Commodity             string  `json:"commodity"`
	BuyerArea             string  `json:"buyer_area"`
	MyQuotaKg             float64 `json:"my_quota_kg"`
	TotalPoolKg           float64 `json:"total_pool_kg"`
	OfferedPricePerKg     int64   `json:"offered_price_per_kg"`
	ReferencePricePerKg   int64   `json:"reference_price_per_kg"`
	PriceStatus           string  `json:"price_status"`
	EstimatedGrossRevenue int64   `json:"estimated_gross_revenue"`
	HarvestDeadline       string  `json:"harvest_deadline"`
	AllocationStatus      string  `json:"allocation_status"`
}

// ListFarmerAllocations enforces inter-farmer privacy: only returns allocations for the requesting farmerID.
func (s *Modul1Service) ListFarmerAllocations(ctx context.Context, farmerID string) ([]FarmerAllocationView, error) {
	if farmerID == "" {
		return nil, ErrInvalidInput
	}

	var rows []struct {
		model.OrderAllocation
		Commodity           string
		BuyerArea           string
		TotalVolumeKg       float64
		AgreedPricePerKg    int64
		ReferencePricePerKg int64
		PriceStatus         string
	}

	err := s.db.WithContext(ctx).
		Table("order_allocations").
		Select("order_allocations.*, orders.commodity, orders.buyer_area, orders.total_volume_kg, orders.agreed_price_per_kg, orders.reference_price_per_kg, orders.price_status").
		Joins("JOIN orders ON orders.id = order_allocations.order_id").
		Where("order_allocations.farmer_id = ?", farmerID).
		Order("order_allocations.created_at DESC").
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}

	out := make([]FarmerAllocationView, 0, len(rows))
	for _, r := range rows {
		out = append(out, FarmerAllocationView{
			AllocationID:          r.ID,
			OrderID:               r.OrderID,
			Commodity:             r.Commodity,
			BuyerArea:             r.BuyerArea,
			MyQuotaKg:             r.AllocatedKg,
			TotalPoolKg:           r.TotalVolumeKg,
			OfferedPricePerKg:     r.AgreedPricePerKg,
			ReferencePricePerKg:   r.ReferencePricePerKg,
			PriceStatus:           r.PriceStatus,
			EstimatedGrossRevenue: int64(math.Round(r.AllocatedKg * float64(r.AgreedPricePerKg))),
			HarvestDeadline:       r.HarvestDeadline.Format("2006-01-02"),
			AllocationStatus:      r.AllocationStatus,
		})
	}
	return out, nil
}

type SmartPoolSearchInput struct {
	BuyerID      string
	PromptText   string
	DeliveryDate string
	City         string
	Lat          float64
	Lng          float64
}

type SmartPoolSearchOutput struct {
	ParsedIntent   ParsedIntent         `json:"parsed_intent"`
	PriceBenchmark PriceBenchmarkResult `json:"price_benchmark"`
	PoolingPackage *PoolingPackageView  `json:"pooling_package"`
}

type PoolingPackageView struct {
	PackageID            string               `json:"package_id"`
	TotalVolumeKg        float64              `json:"total_volume_kg"`
	BufferStockKg        float64              `json:"buffer_stock_kg"`
	FarmerCount          int                  `json:"farmer_count"`
	OriginArea           string               `json:"origin_area"`
	EstimatedHarvestDate string               `json:"estimated_harvest_date"`
	ArrivalFreshnessDays int                  `json:"arrival_freshness_days"`
	TotalPrice           int64                `json:"total_price"`
	Allocations          []PackageAllocOutput `json:"allocations"`
}

type PackageAllocOutput struct {
	AllocationID    string  `json:"allocation_id"`
	FarmerAlias     string  `json:"farmer_alias"`
	AllocatedKg     float64 `json:"allocated_kg"`
	SharePercentage float64 `json:"share_percentage"`
}

// SmartPoolSearch parses buyer prompt, checks price benchmark, and builds a 30km Smart Pooling package.
func (s *Modul1Service) SmartPoolSearch(ctx context.Context, in SmartPoolSearchInput) (*SmartPoolSearchOutput, error) {
	intent, err := ParseBuyerPrompt(in.PromptText, in.DeliveryDate, time.Now())
	if err != nil {
		return nil, err
	}
	deliveryDate, _ := time.Parse("2006-01-02", intent.DeliveryDate)

	// FR-1.2: Look up curated reference price from local market_prices table.
	var ref model.MarketPrice
	err = s.db.WithContext(ctx).
		Where("LOWER(commodity) = LOWER(?)", intent.Commodity).
		Order("price_date DESC").
		First(&ref).Error
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}
	if intent.BuyerBidPricePerKg == 0 && ref.ProducerPricePerKg > 0 {
		intent.BuyerBidPricePerKg = ref.ProducerPricePerKg
	}
	benchmark := EvaluatePriceBenchmark(intent.BuyerBidPricePerKg, ref)

	// FR-1.3: Find active stocks within 30 km whose harvest date fits the delivery schedule.
	var candidates []model.FarmerStock
	err = s.db.WithContext(ctx).
		Where("LOWER(commodity) = LOWER(?) AND available_volume_kg > 0 AND harvest_date <= ?", intent.Commodity, deliveryDate).
		Find(&candidates).Error
	if err != nil {
		return nil, err
	}

	type scoredStock struct {
		stock model.FarmerStock
		dist  float64
	}
	var nearby []scoredStock
	for _, st := range candidates {
		dist := HaversineKm(in.Lat, in.Lng, st.Lat, st.Lng)
		if dist > MaxPoolingRadiusKm {
			continue
		}
		elapsed := int(deliveryDate.Sub(st.HarvestDate).Hours() / 24)
		if elapsed >= st.BaseShelfLifeDays {
			continue // would expire before arrival
		}
		nearby = append(nearby, scoredStock{stock: st, dist: dist})
	}
	sort.Slice(nearby, func(i, j int) bool {
		if math.Abs(nearby[i].dist-nearby[j].dist) > 0.5 {
			return nearby[i].dist < nearby[j].dist
		}
		return nearby[i].stock.BaseShelfLifeDays > nearby[j].stock.BaseShelfLifeDays
	})

	// Greedily allocate requested volume across nearest farmers.
	remaining := intent.RequestedVolumeKg
	var items []model.PoolingPackageItem
	var usedStocks []model.FarmerStock
	var maxDist float64
	var totalSpareInRadius float64
	var earliestHarvest time.Time

	for _, sc := range nearby {
		if remaining <= 0 {
			totalSpareInRadius += sc.stock.AvailableVolumeKg
			continue
		}
		take := math.Min(remaining, sc.stock.AvailableVolumeKg)
		remaining -= take
		totalSpareInRadius += sc.stock.AvailableVolumeKg - take

		if sc.dist > maxDist {
			maxDist = sc.dist
		}
		if earliestHarvest.IsZero() || sc.stock.HarvestDate.Before(earliestHarvest) {
			earliestHarvest = sc.stock.HarvestDate
		}

		idx := len(items) + 1
		items = append(items, model.PoolingPackageItem{
			ID:              "alc_" + shortID(),
			StockID:         sc.stock.ID,
			FarmerID:        sc.stock.FarmerID,
			FarmerAlias:     fmt.Sprintf("Petani #%d (%s)", idx, sc.stock.District),
			District:        sc.stock.District,
			AllocatedKg:     take,
			SharePercentage: math.Round((take/intent.RequestedVolumeKg)*1000) / 10,
		})
		usedStocks = append(usedStocks, sc.stock)
	}

	if remaining > 0 {
		return nil, ErrInsufficientStock
	}

	// PRD FR-1.3: 5-10% buffer stock from remaining capacity in the same radius.
	targetBuffer := math.Ceil(intent.RequestedVolumeKg * BufferStockRatio)
	bufferKg := math.Min(targetBuffer, totalSpareInRadius)

	freshness := CalculateArrivalFreshnessDays(usedStocks, deliveryDate, maxDist)
	originArea := formatOriginArea(usedStocks)

	pkg := &model.PoolingPackage{
		ID:                   "pool_jbr_" + shortID(),
		BuyerID:              in.BuyerID,
		BuyerCity:            in.City,
		BuyerLat:             in.Lat,
		BuyerLng:             in.Lng,
		Commodity:            intent.Commodity,
		RequestedVolumeKg:    intent.RequestedVolumeKg,
		BufferStockKg:        bufferKg,
		OfferedPricePerKg:    intent.BuyerBidPricePerKg,
		ReferencePricePerKg:  benchmark.ReferencePricePerKg,
		PriceStatus:          benchmark.PriceStatus,
		OriginArea:           originArea,
		EstimatedHarvestDate: earliestHarvest,
		DeliveryDate:         deliveryDate,
		ArrivalFreshnessDays: freshness,
		Status:               "DRAFT",
		Items:                items,
	}
	if err := s.db.WithContext(ctx).Create(pkg).Error; err != nil {
		return nil, err
	}

	allocViews := make([]PackageAllocOutput, 0, len(pkg.Items))
	for _, it := range pkg.Items {
		allocViews = append(allocViews, PackageAllocOutput{
			AllocationID:    it.ID,
			FarmerAlias:     it.FarmerAlias,
			AllocatedKg:     it.AllocatedKg,
			SharePercentage: it.SharePercentage,
		})
	}

	return &SmartPoolSearchOutput{
		ParsedIntent:   intent,
		PriceBenchmark: benchmark,
		PoolingPackage: &PoolingPackageView{
			PackageID:            pkg.ID,
			TotalVolumeKg:        pkg.RequestedVolumeKg,
			BufferStockKg:        pkg.BufferStockKg,
			FarmerCount:          len(pkg.Items),
			OriginArea:           pkg.OriginArea,
			EstimatedHarvestDate: pkg.EstimatedHarvestDate.Format("2006-01-02"),
			ArrivalFreshnessDays: pkg.ArrivalFreshnessDays,
			TotalPrice:           int64(math.Round(pkg.RequestedVolumeKg * float64(pkg.OfferedPricePerKg))),
			Allocations:          allocViews,
		},
	}, nil
}

type CheckoutOrderInput struct {
	BuyerID          string
	PackageID        string
	AgreedPricePerKg int64
	DeliveryDate     time.Time
}

// CheckoutOrder locks a PoolingPackage into a pre-order and reserves each farmer's stock atomically.
func (s *Modul1Service) CheckoutOrder(ctx context.Context, in CheckoutOrderInput) (*model.Order, error) {
	var createdOrder *model.Order

	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var pkg model.PoolingPackage
		if err := tx.Preload("Items").Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&pkg, "id = ?", in.PackageID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if pkg.Status != "DRAFT" {
			return ErrConflict
		}

		// Reserve each farmer's stock row atomically.
		for _, item := range pkg.Items {
			var st model.FarmerStock
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&st, "id = ?", item.StockID).Error; err != nil {
				return err
			}
			if st.AvailableVolumeKg < item.AllocatedKg {
				return ErrInsufficientStock
			}
			st.AllocatedVolumeKg += item.AllocatedKg
			st.AvailableVolumeKg -= item.AllocatedKg
			st.PoolStatus = stockStatusFromVolumes(st.AllocatedVolumeKg, st.AvailableVolumeKg)
			if err := tx.Save(&st).Error; err != nil {
				return err
			}
		}

		price := in.AgreedPricePerKg
		if price <= 0 {
			price = pkg.OfferedPricePerKg
		}
		delivery := in.DeliveryDate
		if delivery.IsZero() {
			delivery = pkg.DeliveryDate
		}

		now := time.Now()
		seq := shortID()
		orderID := fmt.Sprintf("ord_%s_%s", now.Format("20060102"), seq)
		invoiceNo := fmt.Sprintf("INV/AGR/%s/%s", now.Format("20060102"), strings.ToUpper(seq))

		allocs := make([]model.OrderAllocation, 0, len(pkg.Items))
		for _, item := range pkg.Items {
			allocs = append(allocs, model.OrderAllocation{
				ID:               item.ID,
				OrderID:          orderID,
				StockID:          item.StockID,
				FarmerID:         item.FarmerID,
				District:         item.District,
				AllocatedKg:      item.AllocatedKg,
				SharePercentage:  item.SharePercentage,
				AllocationStatus: model.AllocStatusWaiting,
				HarvestDeadline:  pkg.EstimatedHarvestDate,
			})
		}

		order := &model.Order{
			ID:                   orderID,
			InvoiceNumber:        invoiceNo,
			PackageID:            pkg.ID,
			BuyerID:              in.BuyerID,
			BuyerArea:            pkg.BuyerCity,
			BuyerLat:             pkg.BuyerLat,
			BuyerLng:             pkg.BuyerLng,
			Commodity:            pkg.Commodity,
			OriginArea:           pkg.OriginArea,
			FarmerCount:          len(allocs),
			TotalVolumeKg:        pkg.RequestedVolumeKg,
			AgreedPricePerKg:     price,
			ReferencePricePerKg:  pkg.ReferencePricePerKg,
			PriceStatus:          pkg.PriceStatus,
			TotalAmount:          int64(math.Round(pkg.RequestedVolumeKg * float64(price))),
			EstimatedHarvestDate: pkg.EstimatedHarvestDate,
			DeliveryDate:         delivery,
			ArrivalFreshnessDays: pkg.ArrivalFreshnessDays,
			OrderStatus:          model.OrderStatusWaitingFarmer,
			Allocations:          allocs,
		}
		if err := tx.Create(order).Error; err != nil {
			return err
		}

		if err := tx.Model(&pkg).Update("status", "CHECKED_OUT").Error; err != nil {
			return err
		}
		createdOrder = order
		return nil
	})
	return createdOrder, err
}

func (s *Modul1Service) ListBuyerOrders(ctx context.Context, buyerID string) ([]model.Order, error) {
	q := s.db.WithContext(ctx).Order("created_at DESC")
	if buyerID != "" {
		q = q.Where("buyer_id = ?", buyerID)
	}
	var orders []model.Order
	if err := q.Find(&orders).Error; err != nil {
		return nil, err
	}
	return orders, nil
}

func (s *Modul1Service) GetBuyerOrder(ctx context.Context, orderID string) (*model.Order, error) {
	var order model.Order
	err := s.db.WithContext(ctx).
		Preload("RepoolingEvents", func(db *gorm.DB) *gorm.DB { return db.Order("created_at ASC") }).
		First(&order, "id = ?", orderID).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrNotFound
	}
	return &order, err
}

type RespondAllocationInput struct {
	AllocationID      string
	Action            string // ACCEPT | PARTIAL_OR_REJECT
	ConfirmedVolumeKg float64
	Reason            string
}

type RespondAllocationOutput struct {
	AllocationID       string  `json:"allocation_id"`
	Status             string  `json:"status"`
	ShortfallKg        float64 `json:"shortfall_kg"`
	RepoolingTriggered bool    `json:"repooling_triggered"`
	Message            string  `json:"message"`
}

// RespondAllocation handles farmer quota confirmation or H-3 shortfall/rejection with automatic Re-Pooling.
func (s *Modul1Service) RespondAllocation(ctx context.Context, in RespondAllocationInput) (*RespondAllocationOutput, error) {
	var out *RespondAllocationOutput

	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var alloc model.OrderAllocation
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&alloc, "id = ?", in.AllocationID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if alloc.AllocationStatus != model.AllocStatusWaiting {
			return ErrConflict
		}

		var order model.Order
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&order, "id = ?", alloc.OrderID).Error; err != nil {
			return err
		}

		if in.Action == "ACCEPT" {
			confirmed := in.ConfirmedVolumeKg
			if confirmed <= 0 {
				confirmed = alloc.AllocatedKg
			}
			alloc.ConfirmedVolumeKg = confirmed
			alloc.AllocationStatus = model.AllocStatusConfirmed
			if err := tx.Save(&alloc).Error; err != nil {
				return err
			}

			// Promote order to CONFIRMED_FOR_HARVEST if no WAITING_CONFIRMATION allocations remain.
			var waitingCount int64
			if err := tx.Model(&model.OrderAllocation{}).
				Where("order_id = ? AND allocation_status = ?", order.ID, model.AllocStatusWaiting).
				Count(&waitingCount).Error; err != nil {
				return err
			}
			if waitingCount == 0 {
				if err := tx.Model(&order).Update("order_status", model.OrderStatusConfirmed).Error; err != nil {
					return err
				}
			}

			out = &RespondAllocationOutput{
				AllocationID:       alloc.ID,
				Status:             alloc.AllocationStatus,
				ShortfallKg:        0,
				RepoolingTriggered: false,
				Message:            "Kuota panen berhasil dikonfirmasi.",
			}
			return nil
		}

		if in.Action != "PARTIAL_OR_REJECT" {
			return ErrInvalidInput
		}
		if in.ConfirmedVolumeKg < 0 || in.ConfirmedVolumeKg >= alloc.AllocatedKg {
			return ErrInvalidInput
		}

		shortfall := alloc.AllocatedKg - in.ConfirmedVolumeKg
		alloc.AllocatedKg = in.ConfirmedVolumeKg
		alloc.ConfirmedVolumeKg = in.ConfirmedVolumeKg
		alloc.Reason = in.Reason
		if in.ConfirmedVolumeKg > 0 {
			alloc.AllocationStatus = model.AllocStatusPartial
		} else {
			alloc.AllocationStatus = model.AllocStatusRejected
		}
		if err := tx.Save(&alloc).Error; err != nil {
			return err
		}

		// Reduce farmer's failing stock so it is not re-picked by auto re-pooling.
		var origStock model.FarmerStock
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&origStock, "id = ?", alloc.StockID).Error; err == nil {
			origStock.EstimatedVolumeKg = math.Max(0, origStock.EstimatedVolumeKg-shortfall)
			origStock.AllocatedVolumeKg = math.Max(0, origStock.AllocatedVolumeKg-shortfall)
			origStock.PoolStatus = stockStatusFromVolumes(origStock.AllocatedVolumeKg, origStock.AvailableVolumeKg)
			_ = tx.Save(&origStock).Error
		}

		// Automatic Re-Pooling from backup farmers within 30 km.
		var backups []model.FarmerStock
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("LOWER(commodity) = LOWER(?) AND available_volume_kg > 0 AND farmer_id <> ? AND harvest_date <= ?",
				order.Commodity, alloc.FarmerID, order.DeliveryDate).
			Find(&backups).Error; err != nil {
			return err
		}

		sort.Slice(backups, func(i, j int) bool {
			di := HaversineKm(order.BuyerLat, order.BuyerLng, backups[i].Lat, backups[i].Lng)
			dj := HaversineKm(order.BuyerLat, order.BuyerLng, backups[j].Lat, backups[j].Lng)
			return di < dj
		})

		need := shortfall
		var filled float64
		var replacementDistricts []string
		var lastReplacementID string

		for i := range backups {
			if need <= 0 {
				break
			}
			b := &backups[i]
			if HaversineKm(order.BuyerLat, order.BuyerLng, b.Lat, b.Lng) > MaxPoolingRadiusKm {
				continue
			}
			take := math.Min(need, b.AvailableVolumeKg)
			b.AllocatedVolumeKg += take
			b.AvailableVolumeKg -= take
			b.PoolStatus = stockStatusFromVolumes(b.AllocatedVolumeKg, b.AvailableVolumeKg)
			if err := tx.Save(b).Error; err != nil {
				return err
			}

			repAlloc := model.OrderAllocation{
				ID:               "alc_" + shortID(),
				OrderID:          order.ID,
				StockID:          b.ID,
				FarmerID:         b.FarmerID,
				District:         b.District,
				AllocatedKg:      take,
				SharePercentage:  math.Round((take/order.TotalVolumeKg)*1000) / 10,
				AllocationStatus: model.AllocStatusWaiting,
				HarvestDeadline:  order.EstimatedHarvestDate,
			}
			if err := tx.Create(&repAlloc).Error; err != nil {
				return err
			}
			lastReplacementID = repAlloc.ID
			replacementDistricts = append(replacementDistricts, b.District)
			need -= take
			filled += take
		}

		note := fmt.Sprintf("%.0f kg stok dialihkan otomatis ke petani cadangan di Kec. %s", filled, strings.Join(uniqueStrings(replacementDistricts), " & "))
		if filled == 0 {
			note = fmt.Sprintf("Kekurangan %.0f kg belum mendapat stok cadangan di radius 30 km.", shortfall)
		} else if in.Reason != "" {
			note += " (" + in.Reason + ")."
		}

		event := model.RepoolingEvent{
			ID:                      "rpl_" + shortID(),
			OrderID:                 order.ID,
			OriginalAllocationID:    alloc.ID,
			ReplacementAllocationID: lastReplacementID,
			ShortfallKg:             shortfall,
			FilledKg:                filled,
			Note:                    note,
		}
		if err := tx.Create(&event).Error; err != nil {
			return err
		}

		// Update active farmer count on order.
		var activeFarmers int64
		_ = tx.Model(&model.OrderAllocation{}).
			Where("order_id = ? AND allocated_kg > 0", order.ID).
			Distinct("farmer_id").Count(&activeFarmers).Error
		if activeFarmers > 0 {
			_ = tx.Model(&order).Update("farmer_count", int(activeFarmers)).Error
		}

		out = &RespondAllocationOutput{
			AllocationID:       alloc.ID,
			Status:             alloc.AllocationStatus,
			ShortfallKg:        shortfall,
			RepoolingTriggered: true,
			Message:            fmt.Sprintf("Sistem otomatis mencari %.0f kg pengganti dari petani cadangan di radius terdekat (terpenuhi %.0f kg).", shortfall, filled),
		}
		return nil
	})
	return out, err
}

type ActualDeliveryInput struct {
	FarmerID       string  `json:"farmer_id" binding:"required"`
	ActualWeightKg float64 `json:"actual_weight_kg" binding:"required,gt=0"`
}

type HandoverOutput struct {
	OrderID               string         `json:"order_id"`
	OrderStatus           string         `json:"order_status"`
	TotalActualWeightKg   float64        `json:"total_actual_weight_kg"`
	TotalTransactionValue int64          `json:"total_transaction_value"`
	RevenueDistribution   []RevenueShare `json:"revenue_distribution"`
}

// CompleteHandover records actual weighed deliveries and splits revenue proportionally among farmers.
func (s *Modul1Service) CompleteHandover(ctx context.Context, orderID string, deliveries []ActualDeliveryInput) (*HandoverOutput, error) {
	if len(deliveries) == 0 {
		return nil, ErrInvalidInput
	}

	var out *HandoverOutput
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var order model.Order
		if err := tx.Preload("Allocations").Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&order, "id = ?", orderID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if order.OrderStatus == model.OrderStatusCompleted {
			return ErrConflict
		}

		calcInput := make([]struct {
			FarmerID       string
			ActualWeightKg float64
		}, len(deliveries))
		for i, d := range deliveries {
			calcInput[i].FarmerID = d.FarmerID
			calcInput[i].ActualWeightKg = d.ActualWeightKg
		}

		totalWeight, totalValue, shares := CalculateProportionalSplit(calcInput, order.AgreedPricePerKg)
		shareByFarmer := make(map[string]RevenueShare, len(shares))
		for _, sh := range shares {
			shareByFarmer[sh.FarmerID] = sh
		}

		for i := range order.Allocations {
			a := &order.Allocations[i]
			if sh, ok := shareByFarmer[a.FarmerID]; ok {
				a.ActualWeightKg = sh.ActualWeightKg
				a.SharePercentage = sh.SharePercentage
				a.PayoutAmount = sh.PayoutAmount
				a.AllocationStatus = model.AllocStatusCompleted
				if err := tx.Save(a).Error; err != nil {
					return err
				}
			}
		}

		order.OrderStatus = model.OrderStatusCompleted
		order.TotalActualWeightKg = totalWeight
		order.TotalAmount = totalValue
		if err := tx.Save(&order).Error; err != nil {
			return err
		}

		out = &HandoverOutput{
			OrderID:               order.ID,
			OrderStatus:           order.OrderStatus,
			TotalActualWeightKg:   totalWeight,
			TotalTransactionValue: totalValue,
			RevenueDistribution:   shares,
		}
		return nil
	})
	return out, err
}

func stockStatusFromVolumes(allocated, available float64) string {
	if available <= 0 {
		return model.PoolStatusAllocated
	}
	if allocated > 0 {
		return model.PoolStatusPartial
	}
	return model.PoolStatusActive
}

func formatOriginArea(stocks []model.FarmerStock) string {
	var districts, regencies []string
	for _, st := range stocks {
		districts = append(districts, st.District)
		regencies = append(regencies, st.Regency)
	}
	d := strings.Join(uniqueStrings(districts), " & ")
	r := strings.Join(uniqueStrings(regencies), ", ")
	if r == "" {
		return "Kec. " + d
	}
	return fmt.Sprintf("Kec. %s, %s", d, r)
}

func uniqueStrings(in []string) []string {
	seen := make(map[string]struct{}, len(in))
	out := make([]string, 0, len(in))
	for _, s := range in {
		if s == "" {
			continue
		}
		if _, ok := seen[s]; !ok {
			seen[s] = struct{}{}
			out = append(out, s)
		}
	}
	return out
}

func shortID() string {
	return uuid.NewString()[:8]
}
