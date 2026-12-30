package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"slices"
	"sort"
	"strings"
	"time"

	"agrilink/internal/model"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Modul1Service implements AgriLink Modul 1 with transactional integrity, deadlock-free locking,
// idempotency, RBAC ownership enforcement, and automatic H-3 re-pooling.
type Modul1Service struct {
	db       *gorm.DB
	activity *ActivityService
	ai       AIClient
	logger   *slog.Logger
}

func NewModul1Service(db *gorm.DB) *Modul1Service {
	return &Modul1Service{db: db, activity: NewActivityService(db)}
}

// WithAIClient attaches an optional external AI Service bridge; when nil, deterministic fallbacks are used.
func (s *Modul1Service) WithAIClient(client AIClient, logger *slog.Logger) *Modul1Service {
	s.ai = client
	s.logger = logger
	return s
}

// PaginationParams bounds all list endpoints (Runtime Audit 4.2).
type PaginationParams struct {
	Page  int
	Limit int
}

func NormalizePagination(page, limit int) PaginationParams {
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 20
	}
	if limit > 300 {
		limit = 300
	}
	return PaginationParams{Page: page, Limit: limit}
}

func (p PaginationParams) Offset() int {
	return (p.Page - 1) * p.Limit
}

// ListCommodities returns the master commodity catalog for frontend dropdowns (Audit 3.2).
func (s *Modul1Service) ListCommodities(ctx context.Context) ([]model.Commodity, error) {
	var items []model.Commodity
	if err := s.db.WithContext(ctx).Order("display_name ASC").Find(&items).Error; err != nil {
		return nil, err
	}
	return items, nil
}

func (s *Modul1Service) resolveCommodity(ctx context.Context, rawSlugOrName string) (*model.Commodity, error) {
	slug := NormalizeSlug(rawSlugOrName)
	if slug == "" {
		return nil, ErrInvalidInput
	}
	var c model.Commodity
	err := s.db.WithContext(ctx).Where("slug = ? OR LOWER(display_name) = LOWER(?)", slug, strings.TrimSpace(rawSlugOrName)).First(&c).Error
	if err == nil {
		return &c, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}
	// Fallback to canonical alias table if farmer typed a common variant like "cabai merah".
	for _, a := range commodityAliases {
		if strings.Contains(strings.ToLower(rawSlugOrName), a.keyword) {
			if err2 := s.db.WithContext(ctx).Where("slug = ?", a.slug).First(&c).Error; err2 == nil {
				return &c, nil
			}
		}
	}
	return nil, ErrInvalidInput
}

type CreateStockInput struct {
	FarmerID          string
	Commodity         string // accepts commodity_slug or display_name
	Title             string
	PricePerKg        int64
	MinOrderKg        float64
	Description       string
	ImageURL          string
	EstimatedVolumeKg float64
	HarvestDate       time.Time
	StorageMethod     string
	QualityGrade      string
	District          string
	Regency           string
	Lat               float64
	Lng               float64
}

func (s *Modul1Service) CreateFarmerStock(ctx context.Context, in CreateStockInput) (*model.FarmerStock, error) {
	cat, err := s.resolveCommodity(ctx, in.Commodity)
	if err != nil {
		return nil, fmt.Errorf("%w: komoditas tidak terdaftar di katalog master", ErrInvalidInput)
	}

	// Fallback to farmer's registered profile location so 4-input mobile form works without re-entering coordinates.
	if in.District == "" || in.Regency == "" || (in.Lat == 0 && in.Lng == 0) {
		var farmer model.User
		if err := s.db.WithContext(ctx).First(&farmer, "id = ?", in.FarmerID).Error; err == nil {
			if in.District == "" {
				in.District = farmer.District
			}
			if in.Regency == "" {
				in.Regency = farmer.Regency
			}
			if in.Lat == 0 && in.Lng == 0 {
				in.Lat = farmer.Lat
				in.Lng = farmer.Lng
			}
		}
	}
	if in.District == "" || in.Regency == "" || (in.Lat == 0 && in.Lng == 0) {
		return nil, fmt.Errorf("%w: lokasi kebun wajib diisi atau dilengkapi pada profil petani", ErrInvalidInput)
	}

	title := strings.TrimSpace(in.Title)
	if title == "" {
		title = cat.DisplayName
	}
	minOrder := in.MinOrderKg
	if minOrder <= 0 {
		minOrder = 10
	}
	imgURL := strings.TrimSpace(in.ImageURL)
	if len(imgURL) > 250000 {
		return nil, fmt.Errorf("%w: ukuran foto terlalu besar (maksimal 250 KB)", ErrInvalidInput)
	}
	if imgURL == "" {
		imgURL = cat.ImageURL
	}

	stock := &model.FarmerStock{
		ID:                "stk_" + shortID(),
		FarmerID:          in.FarmerID,
		Commodity:         cat.DisplayName,
		CommoditySlug:     cat.Slug,
		Title:             title,
		PricePerKg:        in.PricePerKg,
		MinOrderKg:        minOrder,
		Description:       strings.TrimSpace(in.Description),
		ImageURL:          imgURL,
		EstimatedVolumeKg: in.EstimatedVolumeKg,
		AllocatedVolumeKg: 0,
		AvailableVolumeKg: in.EstimatedVolumeKg,
		HarvestDate:       in.HarvestDate,
		StorageMethod:     in.StorageMethod,
		QualityGrade:      NormalizeQualityGrade(in.QualityGrade),
		BaseShelfLifeDays: shelfLifeFromCatalog(*cat, in.StorageMethod),
		District:          in.District,
		Regency:           in.Regency,
		Lat:               in.Lat,
		Lng:               in.Lng,
		PoolStatus:        model.PoolStatusActive,
	}
	if err := s.db.WithContext(ctx).Create(stock).Error; err != nil {
		return nil, err
	}
	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    stock.FarmerID,
		ActorRole:  model.RoleFarmer,
		Action:     model.AuditActionStockCreated,
		EntityType: model.EntityFarmerStock,
		EntityID:   stock.ID,
		Metadata: map[string]any{
			"commodity_slug":      stock.CommoditySlug,
			"estimated_volume_kg": stock.EstimatedVolumeKg,
			"harvest_date":        stock.HarvestDate.Format("2006-01-02"),
			"storage_method":      stock.StorageMethod,
		},
	})
	return stock, nil
}

type UpdateStockInput struct {
	Title             *string
	PricePerKg        *int64
	AvailableVolumeKg *float64
	MinOrderKg        *float64
	District          *string
	Regency           *string
	HarvestDate       *time.Time
	StorageMethod     *string
	QualityGrade      *string
	Description       *string
	ImageURL          *string
}

// UpdateFarmerStock allows the owning farmer to live-edit listing details synced directly to buyer catalog.
func (s *Modul1Service) UpdateFarmerStock(ctx context.Context, farmerID, stockID string, in UpdateStockInput) (*model.FarmerStock, error) {
	var stock model.FarmerStock
	if err := s.db.WithContext(ctx).First(&stock, "id = ?", stockID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if stock.FarmerID != farmerID {
		return nil, ErrForbidden
	}

	if in.Title != nil && strings.TrimSpace(*in.Title) != "" {
		stock.Title = strings.TrimSpace(*in.Title)
	}
	if in.PricePerKg != nil {
		if *in.PricePerKg < 1000 {
			return nil, fmt.Errorf("%w: harga minimal Rp1.000/kg", ErrInvalidInput)
		}
		stock.PricePerKg = *in.PricePerKg
	}
	if in.AvailableVolumeKg != nil {
		if *in.AvailableVolumeKg < 0 {
			return nil, ErrInvalidInput
		}
		stock.AvailableVolumeKg = *in.AvailableVolumeKg
		stock.EstimatedVolumeKg = stock.AllocatedVolumeKg + stock.AvailableVolumeKg
		stock.PoolStatus = stockStatusFromVolumes(stock.AllocatedVolumeKg, stock.AvailableVolumeKg)
	}
	if in.MinOrderKg != nil {
		if *in.MinOrderKg < 1 {
			return nil, ErrInvalidInput
		}
		stock.MinOrderKg = *in.MinOrderKg
	}
	if in.District != nil && strings.TrimSpace(*in.District) != "" {
		stock.District = strings.TrimSpace(*in.District)
	}
	if in.Regency != nil && strings.TrimSpace(*in.Regency) != "" {
		stock.Regency = strings.TrimSpace(*in.Regency)
	}
	if in.HarvestDate != nil && !in.HarvestDate.IsZero() {
		stock.HarvestDate = *in.HarvestDate
	}
	if in.StorageMethod != nil {
		switch *in.StorageMethod {
		case model.StorageRoomTemp, model.StorageVentilatedShade, model.StorageColdStorage:
			stock.StorageMethod = *in.StorageMethod
			stock.BaseShelfLifeDays = CalculateBaseShelfLife(stock.Commodity, stock.StorageMethod)
		default:
			return nil, ErrInvalidInput
		}
	}
	if in.QualityGrade != nil && strings.TrimSpace(*in.QualityGrade) != "" {
		stock.QualityGrade = NormalizeQualityGrade(*in.QualityGrade)
	}
	if in.Description != nil {
		stock.Description = strings.TrimSpace(*in.Description)
	}
	if in.ImageURL != nil {
		img := strings.TrimSpace(*in.ImageURL)
		if len(img) > 250000 {
			return nil, fmt.Errorf("%w: ukuran foto terlalu besar (maksimal 250 KB)", ErrInvalidInput)
		}
		stock.ImageURL = img
	}

	if err := s.db.WithContext(ctx).Save(&stock).Error; err != nil {
		return nil, err
	}
	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    farmerID,
		ActorRole:  model.RoleFarmer,
		Action:     model.AuditActionStockUpdated,
		EntityType: model.EntityFarmerStock,
		EntityID:   stock.ID,
		Metadata:   map[string]any{"price_per_kg": stock.PricePerKg, "available_volume_kg": stock.AvailableVolumeKg},
	})
	return &stock, nil
}

// DeleteFarmerStock removes a farmer's stock listing if it has no active pending or confirmed orders.
func (s *Modul1Service) DeleteFarmerStock(ctx context.Context, farmerID, stockID string) error {
	var stock model.FarmerStock
	if err := s.db.WithContext(ctx).First(&stock, "id = ?", stockID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrNotFound
		}
		return err
	}
	if stock.FarmerID != farmerID {
		return ErrForbidden
	}

	var activeCount int64
	if err := s.db.WithContext(ctx).
		Model(&model.OrderAllocation{}).
		Where("stock_id = ? AND allocation_status IN ?", stockID, []string{
			model.AllocStatusWaiting,
			model.AllocStatusConfirmed,
			model.AllocStatusPartial,
		}).
		Count(&activeCount).Error; err != nil {
		return err
	}
	if activeCount > 0 {
		return fmt.Errorf("%w: produk tidak bisa dihapus karena masih memiliki %d pesanan aktif", ErrConflict, activeCount)
	}

	if err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("stock_id = ?", stockID).Delete(&model.CartItem{}).Error; err != nil {
			return err
		}
		if err := tx.Delete(&stock).Error; err != nil {
			return err
		}
		return nil
	}); err != nil {
		return err
	}

	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    farmerID,
		ActorRole:  model.RoleFarmer,
		Action:     "STOCK_DELETED",
		EntityType: model.EntityFarmerStock,
		EntityID:   stock.ID,
		Metadata:   map[string]any{"commodity": stock.Commodity, "title": stock.Title},
	})
	return nil
}

type FarmerDashboardSummary struct {
	DisbursedRevenue   int64   `json:"disbursed_revenue"`
	TotalAvailableKg   float64 `json:"total_available_kg"`
	PendingOrdersCount int64   `json:"pending_orders_count"`
	ActiveStocksCount  int64   `json:"active_stocks_count"`
}

// GetFarmerDashboard aggregates disbursed revenue, available stock kg, and pending order count for the farmer home screen.
func (s *Modul1Service) GetFarmerDashboard(ctx context.Context, farmerID string) (*FarmerDashboardSummary, error) {
	if farmerID == "" {
		return nil, ErrForbidden
	}
	var out FarmerDashboardSummary

	var stockAgg struct {
		TotalAvail float64
		ActiveCnt  int64
	}
	if err := s.db.WithContext(ctx).Model(&model.FarmerStock{}).
		Select("COALESCE(SUM(available_volume_kg), 0) as total_avail, COUNT(*) FILTER (WHERE available_volume_kg > 0) as active_cnt").
		Where("farmer_id = ?", farmerID).
		Scan(&stockAgg).Error; err != nil {
		// Fallback for SQLite/non-FILTER dialects in tests
		var stocks []model.FarmerStock
		if err2 := s.db.WithContext(ctx).Where("farmer_id = ?", farmerID).Find(&stocks).Error; err2 != nil {
			return nil, err2
		}
		for _, st := range stocks {
			out.TotalAvailableKg += st.AvailableVolumeKg
			if st.AvailableVolumeKg > 0 {
				out.ActiveStocksCount++
			}
		}
	} else {
		out.TotalAvailableKg = stockAgg.TotalAvail
		out.ActiveStocksCount = stockAgg.ActiveCnt
	}

	var allocs []model.OrderAllocation
	if err := s.db.WithContext(ctx).Where("farmer_id = ?", farmerID).Find(&allocs).Error; err != nil {
		return nil, err
	}
	for _, a := range allocs {
		switch a.AllocationStatus {
		case model.AllocStatusWaiting:
			out.PendingOrdersCount++
		case model.AllocStatusCompleted:
			out.DisbursedRevenue += a.PayoutAmount
		}
	}
	return &out, nil
}

type FarmerPayoutItem struct {
	AllocationID  string  `json:"allocation_id"`
	OrderID       string  `json:"order_id"`
	InvoiceNumber string  `json:"invoice_number"`
	Commodity     string  `json:"commodity"`
	BuyerName     string  `json:"buyer_name"`
	BuyerArea     string  `json:"buyer_area"`
	ActualKg      float64 `json:"actual_kg"`
	UnitPrice     int64   `json:"unit_price"`
	Amount        int64   `json:"amount"`
	Status        string  `json:"status"` // PAID | PENDING
	Date          string  `json:"date"`
}

type FarmerPayoutsView struct {
	TotalPaid    int64              `json:"total_paid"`
	PaidCount    int                `json:"paid_count"`
	TotalPending int64              `json:"total_pending"`
	PendingCount int                `json:"pending_count"`
	BankAccount  string             `json:"bank_account"`
	Items        []FarmerPayoutItem `json:"items"`
}

type farmerPayoutRow struct {
	model.OrderAllocation
	InvoiceNumber    string
	Commodity        string
	BuyerID          string
	BuyerArea        string
	AgreedPricePerKg int64
	DeliveryDate     time.Time
}

// GetFarmerPayouts builds the farmer payout ledger grouped per nota (paid vs pending transfers + verified bank account).
func (s *Modul1Service) GetFarmerPayouts(ctx context.Context, farmerID string) (*FarmerPayoutsView, error) {
	if farmerID == "" {
		return nil, ErrForbidden
	}

	var farmer model.User
	if err := s.db.WithContext(ctx).First(&farmer, "id = ?", farmerID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	var rows []farmerPayoutRow
	err := s.db.WithContext(ctx).
		Table("order_allocations").
		Select("order_allocations.*, orders.invoice_number, orders.commodity, orders.buyer_id, orders.buyer_area, orders.agreed_price_per_kg, orders.delivery_date").
		Joins("JOIN orders ON orders.id = order_allocations.order_id").
		Where("order_allocations.farmer_id = ? AND order_allocations.allocation_status NOT IN ?",
			farmerID, []string{model.AllocStatusRejected, model.AllocStatusExpired}).
		Order("order_allocations.created_at DESC").
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}

	buyerIDs := make([]string, 0, len(rows))
	for _, r := range rows {
		buyerIDs = append(buyerIDs, r.BuyerID)
	}
	buyerNames := make(map[string]string, len(buyerIDs))
	if len(buyerIDs) > 0 {
		var buyers []model.User
		_ = s.db.WithContext(ctx).Select("id, name").Where("id IN ?", buyerIDs).Find(&buyers).Error
		for _, b := range buyers {
			buyerNames[b.ID] = b.Name
		}
	}

	return aggregateFarmerPayoutItems(rows, buyerNames, farmer.BankAccount), nil
}

// aggregateFarmerPayoutItems collapses multiple allocations from the same order and payout status into one nota row.
func aggregateFarmerPayoutItems(rows []farmerPayoutRow, buyerNames map[string]string, bankAccount string) *FarmerPayoutsView {
	out := &FarmerPayoutsView{
		BankAccount: bankAccount,
		Items:       make([]FarmerPayoutItem, 0, len(rows)),
	}
	idxByKey := make(map[string]int, len(rows))

	for _, r := range rows {
		status := "PENDING"
		kg := r.AllocatedKg
		amount := int64(math.Round(kg * float64(r.AgreedPricePerKg)))
		dateStr := r.DeliveryDate.Format("2006-01-02")

		if r.AllocationStatus == model.AllocStatusCompleted {
			status = "PAID"
			if r.ActualWeightKg > 0 {
				kg = r.ActualWeightKg
			}
			if r.PayoutAmount > 0 {
				amount = r.PayoutAmount
			}
			dateStr = r.UpdatedAt.Format("2006-01-02")
		}

		key := r.OrderID + "|" + status
		if idx, exists := idxByKey[key]; exists {
			out.Items[idx].ActualKg += kg
			out.Items[idx].Amount += amount
			if dateStr > out.Items[idx].Date {
				out.Items[idx].Date = dateStr
			}
			continue
		}

		buyerName := buyerNames[r.BuyerID]
		if buyerName == "" {
			buyerName = r.BuyerArea
		}
		idxByKey[key] = len(out.Items)
		out.Items = append(out.Items, FarmerPayoutItem{
			AllocationID:  r.ID,
			OrderID:       r.OrderID,
			InvoiceNumber: r.InvoiceNumber,
			Commodity:     r.Commodity,
			BuyerName:     buyerName,
			BuyerArea:     r.BuyerArea,
			ActualKg:      kg,
			UnitPrice:     r.AgreedPricePerKg,
			Amount:        amount,
			Status:        status,
			Date:          dateStr,
		})
	}

	for _, item := range out.Items {
		if item.Status == "PAID" {
			out.TotalPaid += item.Amount
			out.PaidCount++
		} else {
			out.TotalPending += item.Amount
			out.PendingCount++
		}
	}
	return out
}

// UpdateFarmerBankAccount updates the farmer's payout destination bank account.
func (s *Modul1Service) UpdateFarmerBankAccount(ctx context.Context, farmerID, bankAccount string) (string, error) {
	clean := strings.TrimSpace(bankAccount)
	if len(clean) < 5 {
		return "", fmt.Errorf("%w: informasi rekening minimal 5 karakter", ErrInvalidInput)
	}
	res := s.db.WithContext(ctx).Model(&model.User{}).
		Where("id = ? AND role = ?", farmerID, model.RoleFarmer).
		Update("bank_account", clean)
	if res.Error != nil {
		return "", res.Error
	}
	if res.RowsAffected == 0 {
		return "", ErrNotFound
	}
	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    farmerID,
		ActorRole:  model.RoleFarmer,
		Action:     model.AuditActionProfileUpdated,
		EntityType: model.EntityUser,
		EntityID:   farmerID,
		Metadata:   map[string]any{"field": "bank_account"},
	})
	return clean, nil
}

func (s *Modul1Service) ListFarmerStocks(ctx context.Context, farmerID string, p PaginationParams, statusFilter ...string) ([]model.FarmerStock, int64, error) {
	if farmerID == "" {
		return nil, 0, ErrForbidden
	}
	base := s.db.WithContext(ctx).Model(&model.FarmerStock{}).Where("farmer_id = ?", farmerID)
	if len(statusFilter) > 0 {
		switch strings.ToUpper(strings.TrimSpace(statusFilter[0])) {
		case "AVAIL":
			base = base.Where("available_volume_kg > 0")
		case "FULL":
			base = base.Where("available_volume_kg <= 0")
		}
	}

	var total int64
	if err := base.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var stocks []model.FarmerStock
	err := base.Order("harvest_date ASC, created_at DESC").
		Limit(p.Limit).Offset(p.Offset()).
		Find(&stocks).Error
	return stocks, total, err
}

type FarmerAllocationView struct {
	AllocationID          string  `json:"allocation_id"`
	OrderID               string  `json:"order_id"`
	InvoiceNumber         string  `json:"invoice_number"`
	Commodity             string  `json:"commodity"`
	QualityGrade          string  `json:"quality_grade,omitempty"`
	BuyerName             string  `json:"buyer_name,omitempty"`
	BuyerArea             string  `json:"buyer_area"`
	DeliverySlot          string  `json:"delivery_slot,omitempty"`
	DeliveryNote          string  `json:"delivery_note,omitempty"`
	DeliveryAddressLabel  string  `json:"delivery_address_label,omitempty"`
	DeliveryAddressText   string  `json:"delivery_address_text,omitempty"`
	EscrowStatus          string  `json:"escrow_status,omitempty"`
	OrderStatus           string  `json:"order_status,omitempty"`
	MyQuotaKg             float64 `json:"my_quota_kg"`
	TotalPoolKg           float64 `json:"total_pool_kg"`
	OfferedPricePerKg     int64   `json:"offered_price_per_kg"`
	ReferencePricePerKg   int64   `json:"reference_price_per_kg"`
	PriceStatus           string  `json:"price_status"`
	EstimatedGrossRevenue int64   `json:"estimated_gross_revenue"`
	ActualWeightKg        float64 `json:"actual_weight_kg"`
	PayoutAmount          int64   `json:"payout_amount"`
	HarvestDeadline       string            `json:"harvest_deadline"`
	ResponseDeadline      string            `json:"response_deadline,omitempty"`
	AllocationStatus      string            `json:"allocation_status"`
	BackwardSchedule      *BackwardSchedule `json:"backward_schedule,omitempty"`
}

// ListFarmerAllocations enforces strict inter-farmer privacy (WHERE farmer_id = jwt.user_id) with single JOIN query (zero N+1).
func (s *Modul1Service) ListFarmerAllocations(ctx context.Context, farmerID string, p PaginationParams, statusFilter ...string) ([]FarmerAllocationView, int64, error) {
	if farmerID == "" {
		return nil, 0, ErrForbidden
	}

	var statusClause []string
	if len(statusFilter) > 0 {
		switch strings.ToUpper(strings.TrimSpace(statusFilter[0])) {
		case "WAITING":
			statusClause = []string{model.AllocStatusWaiting}
		case "ACCEPTED":
			statusClause = []string{model.AllocStatusConfirmed, model.AllocStatusPartial}
		case "COMPLETED":
			statusClause = []string{model.AllocStatusCompleted}
		}
	}

	countQ := s.db.WithContext(ctx).Model(&model.OrderAllocation{}).Where("farmer_id = ?", farmerID)
	if len(statusClause) > 0 {
		countQ = countQ.Where("allocation_status IN ?", statusClause)
	}
	var total int64
	if err := countQ.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var rows []struct {
		model.OrderAllocation
		InvoiceNumber        string
		Commodity            string
		QualityGrade         string
		BuyerName            string
		BuyerArea            string
		DeliverySlot         string
		DeliveryNote         string
		DeliveryAddressLabel string
		DeliveryAddressText  string
		EscrowStatus         string
		OrderStatus          string
		DeliveryDate         time.Time
		DistanceKm           float64
		BuyerLat             float64
		BuyerLng             float64
		StockLat             float64
		StockLng             float64
		TotalVolumeKg        float64
		AgreedPricePerKg     int64
		ReferencePricePerKg  int64
		PriceStatus          string
	}

	query := s.db.WithContext(ctx).
		Table("order_allocations").
		Select("order_allocations.*, orders.invoice_number, orders.commodity, orders.buyer_area, orders.delivery_slot, orders.delivery_date, orders.distance_km, orders.buyer_lat, orders.buyer_lng, orders.delivery_note, orders.delivery_address_label, COALESCE(NULLIF(orders.delivery_address_text, ''), orders.delivery_address) AS delivery_address_text, orders.escrow_status, orders.order_status, orders.total_volume_kg, orders.agreed_price_per_kg, orders.reference_price_per_kg, orders.price_status, COALESCE(users.name, '') AS buyer_name, COALESCE(farmer_stocks.quality_grade, '') AS quality_grade, COALESCE(farmer_stocks.lat, 0) AS stock_lat, COALESCE(farmer_stocks.lng, 0) AS stock_lng").
		Joins("JOIN orders ON orders.id = order_allocations.order_id").
		Joins("LEFT JOIN users ON users.id = orders.buyer_id").
		Joins("LEFT JOIN farmer_stocks ON farmer_stocks.id = order_allocations.stock_id").
		Where("order_allocations.farmer_id = ?", farmerID)
	if len(statusClause) > 0 {
		query = query.Where("order_allocations.allocation_status IN ?", statusClause)
	}
	err := query.
		Order("order_allocations.created_at DESC").
		Limit(p.Limit).Offset(p.Offset()).
		Scan(&rows).Error
	if err != nil {
		return nil, 0, err
	}

	out := make([]FarmerAllocationView, 0, len(rows))
	for _, r := range rows {
		var respDeadline string
		if !r.ResponseDeadline.IsZero() {
			respDeadline = r.ResponseDeadline.UTC().Format(time.RFC3339)
		}
		var bSched *BackwardSchedule
		if !r.DeliveryDate.IsZero() {
			dist := r.DistanceKm
			if dist <= 0 && (r.BuyerLat != 0 || r.BuyerLng != 0) && (r.StockLat != 0 || r.StockLng != 0) {
				dist = HaversineKm(r.BuyerLat, r.BuyerLng, r.StockLat, r.StockLng)
			}
			arrival := ParseDeliveryArrivalWIB(r.DeliveryDate, r.DeliverySlot)
			sched := CalculateBackwardSchedule(arrival, dist)
			bSched = &sched
		}
		out = append(out, FarmerAllocationView{
			AllocationID:          r.ID,
			OrderID:               r.OrderID,
			InvoiceNumber:         r.InvoiceNumber,
			Commodity:             r.Commodity,
			QualityGrade:          r.QualityGrade,
			BuyerName:             r.BuyerName,
			BuyerArea:             r.BuyerArea,
			DeliverySlot:          r.DeliverySlot,
			DeliveryNote:          r.DeliveryNote,
			DeliveryAddressLabel:  r.DeliveryAddressLabel,
			DeliveryAddressText:   r.DeliveryAddressText,
			EscrowStatus:          r.EscrowStatus,
			OrderStatus:           r.OrderStatus,
			MyQuotaKg:             r.AllocatedKg,
			TotalPoolKg:           r.TotalVolumeKg,
			OfferedPricePerKg:     r.AgreedPricePerKg,
			ReferencePricePerKg:   r.ReferencePricePerKg,
			PriceStatus:           r.PriceStatus,
			EstimatedGrossRevenue: int64(math.Round(r.AllocatedKg * float64(r.AgreedPricePerKg))),
			ActualWeightKg:        r.ActualWeightKg,
			PayoutAmount:          r.PayoutAmount,
			HarvestDeadline:       r.HarvestDeadline.Format("2006-01-02"),
			ResponseDeadline:      respDeadline,
			AllocationStatus:      r.AllocationStatus,
			BackwardSchedule:      bSched,
		})
	}
	return out, total, nil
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
	PackageID             string               `json:"package_id"`
	ExpiresAt             string               `json:"expires_at"`
	TotalVolumeKg         float64              `json:"total_volume_kg"`
	BufferStockKg         float64              `json:"buffer_stock_kg"`
	FarmerCount           int                  `json:"farmer_count"`
	OriginArea            string               `json:"origin_area"`
	EstimatedHarvestDate  string               `json:"estimated_harvest_date"`
	ArrivalFreshnessDays  int                  `json:"arrival_freshness_days"`
	TotalPrice            int64                `json:"total_price"`
	EstimatedTotalSavings int64                `json:"estimated_total_savings"`
	Allocations           []PackageAllocOutput `json:"allocations"`
}

type PackageAllocOutput struct {
	AllocationID    string  `json:"allocation_id"`
	FarmerAlias     string  `json:"farmer_alias"`
	AllocatedKg     float64 `json:"allocated_kg"`
	SharePercentage float64 `json:"share_percentage"`
}

// SmartPoolSearch parses buyer prompt in WIB timezone (via AI bridge with deterministic fallback),
// validates price vs curated DB benchmark, and constructs a 15-minute TTL Smart Pooling package.
func (s *Modul1Service) SmartPoolSearch(ctx context.Context, in SmartPoolSearchInput) (*SmartPoolSearchOutput, error) {
	intent, err := s.parseIntentWithAIOrFallback(ctx, in.PromptText, in.DeliveryDate, time.Now())
	if err != nil {
		return nil, err
	}
	deliveryDate, _ := time.Parse("2006-01-02", intent.DeliveryDate)

	// FR-1.2 & FR-2.2: Deterministic lookup from curated market_prices table (city/regency first, fallback to Jawa Barat).
	ref, err := s.lookupLatestMarketPrice(ctx, intent.CommoditySlug, NormalizeSlug(in.City))
	if err != nil {
		return nil, err
	}
	if intent.BuyerBidPricePerKg == 0 && ref.ProducerPricePerKg > 0 {
		intent.BuyerBidPricePerKg = ref.ProducerPricePerKg
	}
	benchmark := EvaluatePriceBenchmark(intent.BuyerBidPricePerKg, ref)
	s.enrichBenchmarkAdvisory(ctx, intent, ref, &benchmark)

	// FR-1.3 & Runtime Audit 4.3: Query uses composite index (commodity_slug, pool_status, harvest_date).
	var candidates []model.FarmerStock
	err = s.db.WithContext(ctx).
		Where("commodity_slug = ? AND pool_status IN ? AND harvest_date <= ? AND available_volume_kg > 0",
			intent.CommoditySlug,
			[]string{model.PoolStatusActive, model.PoolStatusPartial},
			deliveryDate,
		).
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
			continue
		}
		nearby = append(nearby, scoredStock{stock: st, dist: dist})
	}
	sort.Slice(nearby, func(i, j int) bool {
		if math.Abs(nearby[i].dist-nearby[j].dist) > 0.5 {
			return nearby[i].dist < nearby[j].dist
		}
		return nearby[i].stock.BaseShelfLifeDays > nearby[j].stock.BaseShelfLifeDays
	})

	remaining := intent.RequestedVolumeKg
	var items []model.PoolingPackageItem
	var usedStocks []model.FarmerStock
	var maxDist float64
	var totalStandbyInRadius float64
	var earliestHarvest time.Time

	for _, sc := range nearby {
		if remaining <= 0 {
			totalStandbyInRadius += sc.stock.AvailableVolumeKg
			continue
		}
		take := math.Min(remaining, sc.stock.AvailableVolumeKg)
		remaining -= take
		totalStandbyInRadius += sc.stock.AvailableVolumeKg - take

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

	// Audit 2.2: Buffer 5-10% is standby capacity in the same 30 km radius (not billed to buyer).
	targetBuffer := math.Ceil(intent.RequestedVolumeKg * BufferStockRatio)
	bufferKg := math.Min(targetBuffer, totalStandbyInRadius)

	freshness := CalculateArrivalFreshnessDays(usedStocks, deliveryDate, maxDist)
	originArea := formatOriginArea(usedStocks)
	expiresAt := time.Now().UTC().Add(PackageTTL)

	pkg := &model.PoolingPackage{
		ID:                   "pool_jbr_" + shortID(),
		BuyerID:              in.BuyerID,
		BuyerCity:            in.City,
		BuyerLat:             in.Lat,
		BuyerLng:             in.Lng,
		Commodity:            intent.Commodity,
		CommoditySlug:        intent.CommoditySlug,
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
		ExpiresAt:            expiresAt,
		Items:                items,
	}
	if err := s.db.WithContext(ctx).Create(pkg).Error; err != nil {
		return nil, err
	}
	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    pkg.BuyerID,
		ActorRole:  model.RoleBuyer,
		Action:     model.AuditActionSmartPoolSearched,
		EntityType: model.EntityPoolingPackage,
		EntityID:   pkg.ID,
		Metadata: map[string]any{
			"commodity_slug":      pkg.CommoditySlug,
			"requested_volume_kg": pkg.RequestedVolumeKg,
			"offered_price_kg":    pkg.OfferedPricePerKg,
			"price_status":        pkg.PriceStatus,
			"farmer_count":        len(pkg.Items),
		},
	})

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
			ExpiresAt:            pkg.ExpiresAt.Format(time.RFC3339),
			TotalVolumeKg:        pkg.RequestedVolumeKg,
			BufferStockKg:        pkg.BufferStockKg,
			FarmerCount:          len(pkg.Items),
			OriginArea:           pkg.OriginArea,
			EstimatedHarvestDate: pkg.EstimatedHarvestDate.Format("2006-01-02"),
			ArrivalFreshnessDays:  pkg.ArrivalFreshnessDays,
			TotalPrice:            int64(math.Round(pkg.RequestedVolumeKg * float64(pkg.OfferedPricePerKg))),
			EstimatedTotalSavings: int64(math.Round(pkg.RequestedVolumeKg * float64(benchmark.EstimatedSavingsPerKg))),
			Allocations:           allocViews,
		},
	}, nil
}

type CheckoutOrderInput struct {
	BuyerID         string
	PackageID       string
	DeliveryDate    time.Time
	DeliverySlot         string
	DeliveryAddress      string
	DeliveryAddressLabel string
	DeliveryAddressText  string
	DeliveryNote         string
	PaymentMethod        string
	DPPercent            int
	IdempotencyKey       string
}

// CheckoutOrder atomically converts a DRAFT PoolingPackage into an Order.
// Enforces: server-locked price (Audit 1.1), owner check (Audit 1.2), TTL (Audit 2.1),
// idempotency via Idempotency-Key & UNIQUE(package_id) (Runtime 1), and sorted FOR UPDATE locking (Runtime 3.2).
func (s *Modul1Service) CheckoutOrder(ctx context.Context, in CheckoutOrderInput) (*model.Order, error) {
	var createdOrder *model.Order

	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Runtime Audit 1: Check Idempotency-Key first so network retries return the existing order safely.
		if in.IdempotencyKey != "" {
			var existing model.Order
			if err := tx.First(&existing, "idempotency_key = ?", in.IdempotencyKey).Error; err == nil {
				if existing.BuyerID != in.BuyerID {
					return ErrForbidden
				}
				createdOrder = &existing
				return nil
			}
		}

		var pkg model.PoolingPackage
		if err := tx.Preload("Items").Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&pkg, "id = ?", in.PackageID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if pkg.BuyerID != in.BuyerID {
			return ErrForbidden
		}

		// Idempotent retry on already checked-out package by the same buyer.
		if pkg.Status == "CHECKED_OUT" {
			var existing model.Order
			if err := tx.First(&existing, "package_id = ? AND buyer_id = ?", pkg.ID, in.BuyerID).Error; err == nil {
				createdOrder = &existing
				return nil
			}
			return ErrConflict
		}
		if pkg.Status != "DRAFT" {
			return ErrConflict
		}
		if !pkg.ExpiresAt.IsZero() && time.Now().UTC().After(pkg.ExpiresAt) {
			_ = tx.Model(&pkg).Update("status", "EXPIRED").Error
			return ErrPackageExpired
		}

		// Runtime Audit 3.2: Lock all required farmer_stocks in deterministic ascending ID order to prevent deadlocks.
		stockIDs := make([]string, 0, len(pkg.Items))
		for _, item := range pkg.Items {
			stockIDs = append(stockIDs, item.StockID)
		}
		slices.Sort(stockIDs)

		var lockedStocks []model.FarmerStock
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id IN ?", stockIDs).
			Order("id ASC").
			Find(&lockedStocks).Error; err != nil {
			return err
		}
		stockByID := make(map[string]*model.FarmerStock, len(lockedStocks))
		for i := range lockedStocks {
			stockByID[lockedStocks[i].ID] = &lockedStocks[i]
		}

		for _, item := range pkg.Items {
			st, ok := stockByID[item.StockID]
			if !ok || st.AvailableVolumeKg < item.AllocatedKg {
				return ErrInsufficientStock
			}
			st.AllocatedVolumeKg += item.AllocatedKg
			st.AvailableVolumeKg -= item.AllocatedKg
			st.PoolStatus = stockStatusFromVolumes(st.AllocatedVolumeKg, st.AvailableVolumeKg)
			if err := tx.Save(st).Error; err != nil {
				return err
			}
		}

		// Audit 1.1: Strictly use server-locked OfferedPricePerKg from PoolingPackage (never client payload).
		price := pkg.OfferedPricePerKg
		delivery := in.DeliveryDate
		if delivery.IsZero() {
			delivery = pkg.DeliveryDate
		}

		now := time.Now().UTC()
		seq := shortID()
		orderID := fmt.Sprintf("ord_%s_%s", now.In(WIBZone).Format("20060102"), seq)
		invoiceNo := fmt.Sprintf("INV/AGR/%s/%s", now.In(WIBZone).Format("20060102"), strings.ToUpper(seq))
		slaDeadline := now.Add(FarmerResponseSLATTL)

		allocs := make([]model.OrderAllocation, 0, len(pkg.Items))
		for _, item := range pkg.Items {
			allocs = append(allocs, model.OrderAllocation{
				ID:               item.ID,
				OrderID:          orderID,
				StockID:          item.StockID,
				FarmerID:         item.FarmerID,
				FarmerAlias:      item.FarmerAlias,
				District:         item.District,
				AllocatedKg:      item.AllocatedKg,
				SharePercentage:  item.SharePercentage,
				AllocationStatus: model.AllocStatusWaiting,
				HarvestDeadline:  pkg.EstimatedHarvestDate,
				ResponseDeadline: slaDeadline,
			})
		}

		var idemKeyPtr *string
		if in.IdempotencyKey != "" {
			k := in.IdempotencyKey
			idemKeyPtr = &k
		}

		var buyer model.User
		_ = tx.First(&buyer, "id = ?", in.BuyerID).Error
		slot := strings.TrimSpace(in.DeliverySlot)
		if slot == "" {
			slot = buyer.PreferredDeliverySlot
			if slot == "" {
				slot = "05.00 - 07.00 WIB"
			}
		}
		addr := strings.TrimSpace(in.DeliveryAddress)
		if addr == "" {
			addr = buyer.DefaultDeliveryAddress
		}
		note := strings.TrimSpace(in.DeliveryNote)
		if note == "" {
			note = buyer.DefaultDeliveryNote
		}

		var maxDist float64
		primaryDistrict := ""
		for _, item := range pkg.Items {
			st := stockByID[item.StockID]
			if d := HaversineKm(pkg.BuyerLat, pkg.BuyerLng, st.Lat, st.Lng); d > maxDist {
				maxDist = d
			}
			if primaryDistrict == "" {
				primaryDistrict = st.District
			}
		}
		logistics := CalculateLogistics(maxDist, pkg.RequestedVolumeKg, primaryDistrict)
		subtotal := int64(math.Round(pkg.RequestedVolumeKg * float64(price)))
		dpPct, dpAmount, _ := CalculateEscrowDP(subtotal, logistics.ShippingCost, in.DPPercent)
		payMethod := NormalizePaymentMethod(in.PaymentMethod)
		handoverOTP := GenerateHandoverOTP()

		order := &model.Order{
			ID:                   orderID,
			InvoiceNumber:        invoiceNo,
			PackageID:            pkg.ID,
			IdempotencyKey:       idemKeyPtr,
			BuyerID:              in.BuyerID,
			BuyerArea:            pkg.BuyerCity,
			BuyerLat:             pkg.BuyerLat,
			BuyerLng:             pkg.BuyerLng,
			Commodity:            pkg.Commodity,
			CommoditySlug:        pkg.CommoditySlug,
			OriginArea:           pkg.OriginArea,
			FarmerCount:          len(allocs),
			TotalVolumeKg:        pkg.RequestedVolumeKg,
			AgreedPricePerKg:     price,
			ReferencePricePerKg:  pkg.ReferencePricePerKg,
			PriceStatus:          pkg.PriceStatus,
			TotalAmount:          subtotal,
			EstimatedHarvestDate: pkg.EstimatedHarvestDate,
			DeliveryDate:         delivery,
			DeliverySlot:         slot,
			DeliveryAddress:      addr,
			DeliveryAddressLabel: strings.TrimSpace(in.DeliveryAddressLabel),
			DeliveryAddressText:  firstNonEmpty(strings.TrimSpace(in.DeliveryAddressText), addr),
			DeliveryLat:          pkg.BuyerLat,
			DeliveryLng:          pkg.BuyerLng,
			DeliveryNote:         note,
			ArrivalFreshnessDays: pkg.ArrivalFreshnessDays,
			OrderStatus:          model.OrderStatusWaitingFarmer,
			EscrowStatus:         model.EscrowLocked,
			EscrowPaymentMethod:  payMethod,
			EscrowDPPercent:      dpPct,
			EscrowDPAmount:       dpAmount,
			EscrowLockedAmount:   dpAmount,
			EscrowRefCode:        "ESC-" + strings.ToUpper(seq),
			DistanceKm:           logistics.DistanceKm,
			FleetType:            logistics.FleetType,
			ShippingCost:         logistics.ShippingCost,
			CollectionHub:        logistics.CollectionHub,
			HandoverOTP:          handoverOTP,
			Allocations:          allocs,
		}
		if err := tx.Create(order).Error; err != nil {
			return err
		}

		if err := tx.Model(&pkg).Update("status", "CHECKED_OUT").Error; err != nil {
			return err
		}

		if err := s.activity.RecordAudit(ctx, tx, AuditInput{
			ActorID:    order.BuyerID,
			ActorRole:  model.RoleBuyer,
			Action:     model.AuditActionOrderCreated,
			EntityType: model.EntityOrder,
			EntityID:   order.ID,
			Metadata: map[string]any{
				"invoice_number":  order.InvoiceNumber,
				"package_id":      order.PackageID,
				"commodity_slug":  order.CommoditySlug,
				"total_volume_kg": order.TotalVolumeKg,
				"total_amount":    order.TotalAmount,
				"farmer_count":    order.FarmerCount,
			},
		}); err != nil {
			return err
		}
		for _, a := range allocs {
			if err := s.activity.Notify(ctx, tx, NotificationInput{
				UserID:     a.FarmerID,
				UserRole:   model.RoleFarmer,
				Type:       model.NotifAllocOffered,
				Title:      "Tawaran Alokasi Panen Baru",
				Message:    fmt.Sprintf("Anda mendapat kuota %.0f kg %s dengan harga Rp %d/kg untuk pengiriman ke %s. Konfirmasi dalam 24 jam.", a.AllocatedKg, order.Commodity, order.AgreedPricePerKg, order.BuyerArea),
				EntityType: model.EntityOrderAllocation,
				EntityID:   a.ID,
			}); err != nil {
				return err
			}
			var fUser model.User
			_ = tx.Select("phone").First(&fUser, "id = ?", a.FarmerID).Error
			waPhone := fUser.Phone
			if waPhone == "" {
				waPhone = "081200000000"
			}
			_ = tx.Create(&model.WhatsAppLog{
				ID:           "wa_" + shortID(),
				FarmerID:     a.FarmerID,
				OrderID:      order.ID,
				AllocationID: a.ID,
				Phone:        waPhone,
				Direction:    "OUTBOUND",
				Message:      fmt.Sprintf("[AgriLink SLA 24 Jam] Pesanan %s: %.0f kg %s @ Rp%d/kg ke %s (DP Escrow Rp%d terkunci). Balas TERIMA atau KURANG.", order.InvoiceNumber, a.AllocatedKg, order.Commodity, order.AgreedPricePerKg, order.BuyerArea, order.EscrowDPAmount),
				Status:       "SENT",
			}).Error
		}

		createdOrder = order
		return nil
	})
	return createdOrder, err
}

func (s *Modul1Service) ListBuyerOrders(ctx context.Context, buyerID string, p PaginationParams, statusFilter ...string) ([]model.Order, int64, error) {
	if buyerID == "" {
		return nil, 0, ErrForbidden
	}
	base := s.db.WithContext(ctx).Model(&model.Order{}).Where("buyer_id = ?", buyerID)
	if len(statusFilter) > 0 {
		st := strings.ToUpper(strings.TrimSpace(statusFilter[0]))
		if st != "" && st != "ALL" {
			base = base.Where("order_status = ?", st)
		}
	}

	var total int64
	if err := base.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var orders []model.Order
	err := base.Order("created_at DESC").
		Limit(p.Limit).Offset(p.Offset()).
		Find(&orders).Error
	return orders, total, err
}

// ReviewedOrderIDs returns the subset of orderIDs that buyerID has already reviewed.
func (s *Modul1Service) ReviewedOrderIDs(ctx context.Context, buyerID string, orderIDs []string) map[string]bool {
	res := make(map[string]bool)
	if len(orderIDs) == 0 {
		return res
	}
	var ids []string
	_ = s.db.WithContext(ctx).Model(&model.Review{}).
		Where("buyer_id = ? AND order_id IN ?", buyerID, orderIDs).
		Pluck("order_id", &ids).Error
	for _, id := range ids {
		res[id] = true
	}
	return res
}

// LookupConsumerPrice returns the latest Jawa Barat consumer reference price for a commodity slug (for HPP calculator).
func (s *Modul1Service) LookupConsumerPrice(ctx context.Context, commoditySlug string) int64 {
	var mp model.MarketPrice
	_ = s.db.WithContext(ctx).
		Where("commodity_slug = ? AND region_slug = ?", commoditySlug, DefaultRegionSlug).
		Order("price_date DESC").First(&mp).Error
	return mp.ConsumerPricePerKg
}

// LookupStockCoords returns map[stock_id] -> (lat, lng) for order map visualization.
func (s *Modul1Service) LookupStockCoords(ctx context.Context, stockIDs []string) map[string][2]float64 {
	out := make(map[string][2]float64, len(stockIDs))
	if len(stockIDs) == 0 {
		return out
	}
	var rows []model.FarmerStock
	_ = s.db.WithContext(ctx).Select("id, lat, lng").Where("id IN ?", stockIDs).Find(&rows).Error
	for _, r := range rows {
		out[r.ID] = [2]float64{r.Lat, r.Lng}
	}
	return out
}

// GetBuyerOrder verifies buyer ownership (Audit 1.2) and preloads anonymized allocations + repooling history (Audit 1.3).
func (s *Modul1Service) GetBuyerOrder(ctx context.Context, orderID, buyerID string) (*model.Order, error) {
	var order model.Order
	err := s.db.WithContext(ctx).
		Preload("Allocations", func(db *gorm.DB) *gorm.DB { return db.Order("created_at ASC") }).
		Preload("RepoolingEvents", func(db *gorm.DB) *gorm.DB { return db.Order("created_at ASC") }).
		Preload("Complaints", func(db *gorm.DB) *gorm.DB { return db.Order("created_at DESC") }).
		First(&order, "id = ?", orderID).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if order.BuyerID != buyerID {
		return nil, ErrForbidden
	}
	return &order, nil
}

type RespondAllocationInput struct {
	AllocationID      string
	FarmerID          string // from JWT; empty only when triggered by internal SLA worker
	Action            string // ACCEPT | PARTIAL_OR_REJECT
	ConfirmedVolumeKg float64
	Reason            string
	SystemExpired     bool
}

type RespondAllocationOutput struct {
	AllocationID       string  `json:"allocation_id"`
	Status             string  `json:"status"`
	ShortfallKg        float64 `json:"shortfall_kg"`
	RepoolingTriggered bool    `json:"repooling_triggered"`
	RepoolingStatus    string  `json:"repooling_status,omitempty"`
	Message            string  `json:"message"`
}

// RespondAllocation handles farmer confirmation or H-3 shortfall with optimistic state guard,
// ownership enforcement, deadlock-free backup locking, and fallback states (Audit 1.2, 2.3 & Runtime 1, 3.2).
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
		if !in.SystemExpired && alloc.FarmerID != in.FarmerID {
			return ErrForbidden
		}
		prevStatus := alloc.AllocationStatus
		allowPartialConfirmed := in.Action == "PARTIAL_OR_REJECT" && !in.SystemExpired && prevStatus == model.AllocStatusConfirmed
		if prevStatus != model.AllocStatusWaiting && !allowPartialConfirmed {
			return ErrConflict
		}

		var order model.Order
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&order, "id = ?", alloc.OrderID).Error; err != nil {
			return err
		}
		if order.OrderStatus == model.OrderStatusCompleted {
			return ErrConflict
		}

		if in.Action == "ACCEPT" {
			confirmed := in.ConfirmedVolumeKg
			if confirmed <= 0 {
				confirmed = alloc.AllocatedKg
			}
			// Runtime Audit 1: Optimistic state guard on allocation status transition.
			res := tx.Model(&model.OrderAllocation{}).
				Where("id = ? AND allocation_status = ?", alloc.ID, model.AllocStatusWaiting).
				Updates(map[string]any{
					"confirmed_volume_kg": confirmed,
					"allocation_status":   model.AllocStatusConfirmed,
				})
			if res.Error != nil {
				return res.Error
			}
			if res.RowsAffected == 0 {
				return ErrConflict
			}

			var waitingCount int64
			if err := tx.Model(&model.OrderAllocation{}).
				Where("order_id = ? AND allocation_status = ?", order.ID, model.AllocStatusWaiting).
				Count(&waitingCount).Error; err != nil {
				return err
			}
			orderConfirmed := false
			if waitingCount == 0 && order.OrderStatus == model.OrderStatusWaitingFarmer {
				if err := tx.Model(&order).Update("order_status", model.OrderStatusConfirmed).Error; err != nil {
					return err
				}
				orderConfirmed = true
			}

			if err := s.activity.RecordAudit(ctx, tx, AuditInput{
				ActorID:    alloc.FarmerID,
				ActorRole:  model.RoleFarmer,
				Action:     model.AuditActionAllocAccepted,
				EntityType: model.EntityOrderAllocation,
				EntityID:   alloc.ID,
				Metadata: map[string]any{
					"order_id":            order.ID,
					"confirmed_volume_kg": confirmed,
				},
			}); err != nil {
				return err
			}

			alias := alloc.FarmerAlias
			if alias == "" {
				alias = "Petani (" + alloc.District + ")"
			}
			if err := s.activity.Notify(ctx, tx, NotificationInput{
				UserID:     order.BuyerID,
				UserRole:   model.RoleBuyer,
				Type:       model.NotifAllocConfirmed,
				Title:      "Kuota Panen Dikonfirmasi Petani",
				Message:    fmt.Sprintf("%s mengonfirmasi kuota %.0f kg %s untuk pesanan %s.", alias, confirmed, order.Commodity, order.InvoiceNumber),
				EntityType: model.EntityOrder,
				EntityID:   order.ID,
			}); err != nil {
				return err
			}
			if orderConfirmed {
				if err := s.activity.Notify(ctx, tx, NotificationInput{
					UserID:     order.BuyerID,
					UserRole:   model.RoleBuyer,
					Type:       model.NotifOrderConfirmed,
					Title:      "Pesanan Siap Panen",
					Message:    fmt.Sprintf("Seluruh petani telah mengonfirmasi pesanan %s (%s %.0f kg). Pesanan siap masuk tahap panen & serah terima.", order.InvoiceNumber, order.Commodity, order.TotalVolumeKg),
					EntityType: model.EntityOrder,
					EntityID:   order.ID,
				}); err != nil {
					return err
				}
			}

			out = &RespondAllocationOutput{
				AllocationID:       alloc.ID,
				Status:             model.AllocStatusConfirmed,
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
		newStatus := model.AllocStatusRejected
		if in.SystemExpired {
			newStatus = model.AllocStatusExpired
		} else if in.ConfirmedVolumeKg > 0 {
			newStatus = model.AllocStatusPartial
		}

		// Runtime Audit 1: Optimistic state guard preventing duplicate re-pooling on retries.
		res := tx.Model(&model.OrderAllocation{}).
			Where("id = ? AND allocation_status = ?", alloc.ID, prevStatus).
			Updates(map[string]any{
				"allocated_kg":        in.ConfirmedVolumeKg,
				"confirmed_volume_kg": in.ConfirmedVolumeKg,
				"allocation_status":   newStatus,
				"reason":              in.Reason,
			})
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return ErrConflict
		}

		// Reduce failing farmer's stock so it is not re-picked by auto re-pooling.
		var origStock model.FarmerStock
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&origStock, "id = ?", alloc.StockID).Error; err == nil {
			origStock.EstimatedVolumeKg = math.Max(0, origStock.EstimatedVolumeKg-shortfall)
			origStock.AllocatedVolumeKg = math.Max(0, origStock.AllocatedVolumeKg-shortfall)
			origStock.PoolStatus = stockStatusFromVolumes(origStock.AllocatedVolumeKg, origStock.AvailableVolumeKg)
			_ = tx.Save(&origStock).Error
		}

		// Lock candidate backup stocks in deterministic ID ASC order (Runtime Audit 3.2).
		commoditySlug := order.CommoditySlug
		if commoditySlug == "" {
			commoditySlug = NormalizeSlug(order.Commodity)
		}
		var backups []model.FarmerStock
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("commodity_slug = ? AND pool_status IN ? AND available_volume_kg > 0 AND farmer_id <> ? AND harvest_date <= ?",
				commoditySlug,
				[]string{model.PoolStatusActive, model.PoolStatusPartial},
				alloc.FarmerID,
				order.DeliveryDate,
			).
			Order("id ASC").
			Find(&backups).Error; err != nil {
			return err
		}

		// Rank already-locked backups by nearest distance to buyer.
		sort.Slice(backups, func(i, j int) bool {
			di := HaversineKm(order.BuyerLat, order.BuyerLng, backups[i].Lat, backups[i].Lng)
			dj := HaversineKm(order.BuyerLat, order.BuyerLng, backups[j].Lat, backups[j].Lng)
			return di < dj
		})

		need := shortfall
		var filled float64
		var replacementDistricts []string
		var replacementAllocs []model.OrderAllocation
		var lastReplacementID string
		slaDeadline := time.Now().UTC().Add(FarmerResponseSLATTL)

		var existingCount int64
		_ = tx.Model(&model.OrderAllocation{}).Where("order_id = ?", order.ID).Count(&existingCount).Error

		for i := range backups {
			if need <= 0 {
				break
			}
			b := &backups[i]
			if HaversineKm(order.BuyerLat, order.BuyerLng, b.Lat, b.Lng) > MaxPoolingRadiusKm {
				continue
			}
			elapsed := int(order.DeliveryDate.Sub(b.HarvestDate).Hours() / 24)
			if elapsed >= b.BaseShelfLifeDays {
				continue
			}
			take := math.Min(need, b.AvailableVolumeKg)
			b.AllocatedVolumeKg += take
			b.AvailableVolumeKg -= take
			b.PoolStatus = stockStatusFromVolumes(b.AllocatedVolumeKg, b.AvailableVolumeKg)
			if err := tx.Save(b).Error; err != nil {
				return err
			}

			existingCount++
			repAlloc := model.OrderAllocation{
				ID:               "alc_" + shortID(),
				OrderID:          order.ID,
				StockID:          b.ID,
				FarmerID:         b.FarmerID,
				FarmerAlias:      fmt.Sprintf("Petani Cadangan #%d (%s)", existingCount, b.District),
				District:         b.District,
				AllocatedKg:      take,
				SharePercentage:  math.Round((take/order.TotalVolumeKg)*1000) / 10,
				AllocationStatus: model.AllocStatusWaiting,
				HarvestDeadline:  order.EstimatedHarvestDate,
				ResponseDeadline: slaDeadline,
			}
			if err := tx.Create(&repAlloc).Error; err != nil {
				return err
			}
			lastReplacementID = repAlloc.ID
			replacementAllocs = append(replacementAllocs, repAlloc)
			replacementDistricts = append(replacementDistricts, b.District)
			need -= take
			filled += take
		}

		// Audit 2.3: Explicit fallback states when replacement pool is partial or empty.
		repoolStatus := "REPLACED"
		var note string
		switch {
		case filled <= 0:
			repoolStatus = model.OrderStatusRepoolingFailed
			note = fmt.Sprintf("Kekurangan %.0f kg tidak mendapat stok cadangan di radius 30 km (REPOOLING_FAILED).", shortfall)
			if err := tx.Model(&order).Update("order_status", model.OrderStatusRepoolingFailed).Error; err != nil {
				return err
			}
		case filled < shortfall:
			repoolStatus = model.OrderStatusPartialOffered
			note = fmt.Sprintf("Hanya %.0f kg dari kekurangan %.0f kg yang berhasil dialihkan ke Kec. %s (PARTIAL_FULFILLMENT_OFFERED).",
				filled, shortfall, strings.Join(uniqueStrings(replacementDistricts), " & "))
			if err := tx.Model(&order).Update("order_status", model.OrderStatusPartialOffered).Error; err != nil {
				return err
			}
		default:
			note = fmt.Sprintf("%.0f kg stok dialihkan otomatis ke petani cadangan di Kec. %s",
				filled, strings.Join(uniqueStrings(replacementDistricts), " & "))
			if in.Reason != "" {
				note += " (" + in.Reason + ")."
			}
			// New backup allocations need farmer confirmation before handover.
			if order.OrderStatus == model.OrderStatusConfirmed {
				if err := tx.Model(&order).Update("order_status", model.OrderStatusWaitingFarmer).Error; err != nil {
					return err
				}
			}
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

		actorID, actorRole, auditAction := alloc.FarmerID, model.RoleFarmer, model.AuditActionAllocPartialOrReject
		if in.SystemExpired {
			actorID, actorRole, auditAction = model.RoleSystem, model.RoleSystem, model.AuditActionAllocExpired
		}
		if err := s.activity.RecordAudit(ctx, tx, AuditInput{
			ActorID:    actorID,
			ActorRole:  actorRole,
			Action:     auditAction,
			EntityType: model.EntityOrderAllocation,
			EntityID:   alloc.ID,
			Metadata: map[string]any{
				"order_id":         order.ID,
				"shortfall_kg":     shortfall,
				"filled_kg":        filled,
				"repooling_status": repoolStatus,
				"reason":           in.Reason,
			},
		}); err != nil {
			return err
		}
		for _, rep := range replacementAllocs {
			if err := s.activity.Notify(ctx, tx, NotificationInput{
				UserID:     rep.FarmerID,
				UserRole:   model.RoleFarmer,
				Type:       model.NotifAllocReplacement,
				Title:      "Tawaran Alokasi Cadangan (Auto Re-Pooling)",
				Message:    fmt.Sprintf("Anda dipilih sebagai petani cadangan untuk %.0f kg %s dengan harga Rp %d/kg. Konfirmasi dalam 24 jam.", rep.AllocatedKg, order.Commodity, order.AgreedPricePerKg),
				EntityType: model.EntityOrderAllocation,
				EntityID:   rep.ID,
			}); err != nil {
				return err
			}
		}
		if err := s.activity.Notify(ctx, tx, NotificationInput{
			UserID:     order.BuyerID,
			UserRole:   model.RoleBuyer,
			Type:       model.NotifOrderRepooled,
			Title:      "Pembaruan Auto Re-Pooling Pesanan",
			Message:    fmt.Sprintf("Pesanan %s: %s", order.InvoiceNumber, note),
			EntityType: model.EntityOrder,
			EntityID:   order.ID,
		}); err != nil {
			return err
		}

		// Refresh snapshot columns (farmer_count & origin_area) on order (Runtime Audit 2).
		var activeAllocs []model.OrderAllocation
		if err := tx.Where("order_id = ? AND allocated_kg > 0", order.ID).Find(&activeAllocs).Error; err == nil && len(activeAllocs) > 0 {
			farmers := make(map[string]struct{}, len(activeAllocs))
			districts := make([]string, 0, len(activeAllocs))
			for _, a := range activeAllocs {
				farmers[a.FarmerID] = struct{}{}
				districts = append(districts, a.District)
			}
			_ = tx.Model(&order).Updates(map[string]any{
				"farmer_count": len(farmers),
				"origin_area":  "Kec. " + strings.Join(uniqueStrings(districts), " & "),
			}).Error
		}

		out = &RespondAllocationOutput{
			AllocationID:       alloc.ID,
			Status:             newStatus,
			ShortfallKg:        shortfall,
			RepoolingTriggered: true,
			RepoolingStatus:    repoolStatus,
			Message:            note,
		}
		return nil
	})
	return out, err
}

// ProcessExpiredAllocations auto-rejects ghosted allocations past their 24h SLA and triggers re-pooling (Audit 2.3).
func (s *Modul1Service) ProcessExpiredAllocations(ctx context.Context) int {
	var expired []model.OrderAllocation
	err := s.db.WithContext(ctx).
		Where("allocation_status = ? AND response_deadline IS NOT NULL AND response_deadline < ?",
			model.AllocStatusWaiting, time.Now().UTC()).
		Limit(50).
		Find(&expired).Error
	if err != nil || len(expired) == 0 {
		return 0
	}

	processed := 0
	for _, alloc := range expired {
		if _, err := s.RespondAllocation(ctx, RespondAllocationInput{
			AllocationID:      alloc.ID,
			Action:            "PARTIAL_OR_REJECT",
			ConfirmedVolumeKg: 0,
			Reason:            "Otomatis dialihkan: petani tidak merespons melewati batas waktu 24 jam",
			SystemExpired:     true,
		}); err == nil {
			processed++
		}
	}
	return processed
}

// StartAllocationSLAWorker runs a lightweight background ticker for farmer confirmation SLA timeouts.
func (s *Modul1Service) StartAllocationSLAWorker(ctx context.Context, interval time.Duration, logger *slog.Logger) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if n := s.ProcessExpiredAllocations(ctx); n > 0 && logger != nil {
				logger.Info("sla_worker_processed_expired_allocations", "count", n)
			}
		}
	}
}

type ActualDeliveryInput struct {
	AllocationID   string  `json:"allocation_id" binding:"required"`
	ActualWeightKg float64 `json:"actual_weight_kg" binding:"required,gt=0"`
}

type HandoverOutput struct {
	OrderID               string         `json:"order_id"`
	OrderStatus           string         `json:"order_status"`
	TotalActualWeightKg   float64        `json:"total_actual_weight_kg"`
	TotalTransactionValue int64          `json:"total_transaction_value"`
	PriceAdjustment       int64          `json:"price_adjustment"`
	RevenueDistribution   []RevenueShare `json:"revenue_distribution"`
}

// CompleteHandover verifies buyer ownership, enforces CONFIRMED_FOR_HARVEST state guard,
// dual-signoff photo+OTP when shrinkage > 3%, and computes exact BIGINT payouts (Audit 1.3, 3.1 & Runtime 1, 4.1).
func (s *Modul1Service) CompleteHandover(ctx context.Context, orderID, buyerID string, deliveries []ActualDeliveryInput, handoverPhotoURL, handoverOTP string) (*HandoverOutput, error) {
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
		if order.BuyerID != buyerID {
			return ErrForbidden
		}
		if order.OrderStatus != model.OrderStatusConfirmed {
			return ErrConflict
		}

		allocByID := make(map[string]*model.OrderAllocation, len(order.Allocations))
		for i := range order.Allocations {
			allocByID[order.Allocations[i].ID] = &order.Allocations[i]
		}

		calcInput := make([]AllocationWeight, 0, len(deliveries))
		seen := make(map[string]struct{}, len(deliveries))
		for _, d := range deliveries {
			if _, dup := seen[d.AllocationID]; dup {
				return ErrInvalidInput
			}
			seen[d.AllocationID] = struct{}{}
			a, ok := allocByID[d.AllocationID]
			if !ok {
				return fmt.Errorf("%w: allocation_id %s bukan bagian dari pesanan ini", ErrInvalidInput, d.AllocationID)
			}
			alias := a.FarmerAlias
			if alias == "" {
				alias = "Petani (" + a.District + ")"
			}
			calcInput = append(calcInput, AllocationWeight{
				AllocationID:   a.ID,
				FarmerAlias:    alias,
				ActualWeightKg: d.ActualWeightKg,
			})
		}

		totalWeight, totalValue, shares := CalculateActualPayouts(calcInput, order.AgreedPricePerKg)
		priceAdjustment := totalValue - order.TotalAmount
		photo := strings.TrimSpace(handoverPhotoURL)
		otp := strings.TrimSpace(handoverOTP)
		if len(photo) > 250000 {
			return fmt.Errorf("%w: ukuran foto timbangan terlalu besar (maksimal 250 KB)", ErrInvalidInput)
		}
		if NeedsDualSignoffOTP(order.TotalVolumeKg, totalWeight) {
			if photo == "" {
				return fmt.Errorf("%w: susut berat > 3%% wajib mengunggah foto timbangan", ErrInvalidInput)
			}
			if order.HandoverOTP != "" && otp != order.HandoverOTP {
				return fmt.Errorf("%w: kode OTP serah terima kurir tidak cocok untuk susut berat > 3%%", ErrInvalidInput)
			}
		}
		nowVerified := time.Now().UTC()

		// Runtime Audit 1: State guard on order status transition to COMPLETED.
		updates := map[string]any{
			"order_status":           model.OrderStatusCompleted,
			"escrow_status":          model.EscrowReleased,
			"escrow_locked_amount":   int64(0),
			"total_actual_weight_kg": totalWeight,
			"total_amount":           totalValue,
			"price_adjustment":       priceAdjustment,
			"handover_verified_at":   nowVerified,
		}
		if photo != "" {
			updates["handover_photo_url"] = photo
		}
		res := tx.Model(&model.Order{}).
			Where("id = ? AND buyer_id = ? AND order_status = ?", order.ID, buyerID, model.OrderStatusConfirmed).
			Updates(updates)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return ErrConflict
		}

		for _, sh := range shares {
			a := allocByID[sh.AllocationID]
			a.ActualWeightKg = sh.ActualWeightKg
			a.SharePercentage = sh.SharePercentage
			a.PayoutAmount = sh.PayoutAmount
			a.AllocationStatus = model.AllocStatusCompleted
			if err := tx.Save(a).Error; err != nil {
				return err
			}
			if err := s.activity.Notify(ctx, tx, NotificationInput{
				UserID:     a.FarmerID,
				UserRole:   model.RoleFarmer,
				Type:       model.NotifOrderCompleted,
				Title:      "Serah Terima Selesai & Pembagian Hasil",
				Message:    fmt.Sprintf("Pesanan %s selesai. Berat aktual Anda %.1f kg dengan estimasi pencairan Rp %d.", order.InvoiceNumber, sh.ActualWeightKg, sh.PayoutAmount),
				EntityType: model.EntityOrderAllocation,
				EntityID:   a.ID,
			}); err != nil {
				return err
			}
		}

		if err := s.activity.RecordAudit(ctx, tx, AuditInput{
			ActorID:    order.BuyerID,
			ActorRole:  model.RoleBuyer,
			Action:     model.AuditActionHandoverCompleted,
			EntityType: model.EntityOrder,
			EntityID:   order.ID,
			Metadata: map[string]any{
				"invoice_number":          order.InvoiceNumber,
				"total_actual_weight_kg":  totalWeight,
				"total_transaction_value": totalValue,
				"price_adjustment":        priceAdjustment,
			},
		}); err != nil {
			return err
		}
		if err := s.activity.Notify(ctx, tx, NotificationInput{
			UserID:     order.BuyerID,
			UserRole:   model.RoleBuyer,
			Type:       model.NotifOrderCompleted,
			Title:      "Serah Terima Pesanan Selesai",
			Message:    fmt.Sprintf("Pesanan %s (%s) selesai diterima dengan total berat aktual %.1f kg dan nilai akhir Rp %d.", order.InvoiceNumber, order.Commodity, totalWeight, totalValue),
			EntityType: model.EntityOrder,
			EntityID:   order.ID,
		}); err != nil {
			return err
		}

		out = &HandoverOutput{
			OrderID:               order.ID,
			OrderStatus:           model.OrderStatusCompleted,
			TotalActualWeightKg:   totalWeight,
			TotalTransactionValue: totalValue,
			PriceAdjustment:       priceAdjustment,
			RevenueDistribution:   shares,
		}
		return nil
	})
	return out, err
}

func (s *Modul1Service) lookupLatestMarketPrice(ctx context.Context, commoditySlug, regionSlug string) (model.MarketPrice, error) {
	var ref model.MarketPrice
	if regionSlug != "" && regionSlug != DefaultRegionSlug {
		err := s.db.WithContext(ctx).
			Where("commodity_slug = ? AND region_slug = ?", commoditySlug, regionSlug).
			Order("price_date DESC").
			First(&ref).Error
		if err == nil {
			return ref, nil
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return model.MarketPrice{}, err
		}
	}
	err := s.db.WithContext(ctx).
		Where("commodity_slug = ? AND region_slug = ?", commoditySlug, DefaultRegionSlug).
		Order("price_date DESC").
		First(&ref).Error
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return model.MarketPrice{}, err
	}
	return ref, nil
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
