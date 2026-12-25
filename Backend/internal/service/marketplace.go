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

	"gorm.io/gorm"
)

// MarketplaceService serves public catalog browsing, multi-filtering, product detail,
// farmer public profiles, buyer reviews, and FAQ content.
type MarketplaceService struct {
	db       *gorm.DB
	activity *ActivityService
	now      func() time.Time
}

func NewMarketplaceService(db *gorm.DB) *MarketplaceService {
	return &MarketplaceService{db: db, activity: NewActivityService(db), now: time.Now}
}

type ProductFilter struct {
	Query      string
	Category   string  // ALL | PANGAN | PALAWIJA | CABAI | SAYUR_DAUN | SAYUR | UMBI | REMPAH | BUAH | BUAH_MUSIM | KOPI_TEH | KELAPA_GULA | PERKEBUNAN
	Grade      string  // ALL | GRADE_A | GRADE_B | GRADE_CURAH
	Harvest    string  // ALL | TODAY | TOMORROW | NEXT3
	PriceRange string  // ALL | UNDER15 | MID15_25 | OVER25
	MaxDistKm  float64 // default 30 when Lat/Lng provided
	Lat        float64
	Lng        float64
	Sort       string // RELEVANCE | CHEAPEST | NEAREST
	FarmerID   string
	Pagination PaginationParams
}

type ProductCardView struct {
	StockID           string  `json:"stock_id"`
	CommoditySlug     string  `json:"commodity_slug"`
	Commodity         string  `json:"commodity"`
	Name              string  `json:"name"`
	ShortName         string  `json:"short_name"`
	Category          string  `json:"category"`
	PricePerKg        int64   `json:"price_per_kg"`
	MarketPricePerKg  int64   `json:"market_price_per_kg"`
	SavePercent       int     `json:"save_percent"`
	MinOrderKg        float64 `json:"min_order_kg"`
	AvailableVolumeKg float64 `json:"available_volume_kg"`
	EstimatedVolumeKg float64 `json:"estimated_volume_kg"`
	HarvestDate       string  `json:"harvest_date"`
	HarvestKey        string  `json:"harvest_key"`
	HarvestLabel      string  `json:"harvest_label"`
	StorageMethod     string  `json:"storage_method"`
	QualityGrade      string  `json:"quality_grade"`
	BaseShelfLifeDays int     `json:"base_shelf_life_days"`
	Origin            string  `json:"origin"`
	District          string  `json:"district"`
	Regency           string  `json:"regency"`
	DistKm            float64 `json:"dist_km"`
	FarmerID          string  `json:"farmer_id"`
	FarmerName        string  `json:"farmer_name"`
	FarmerRating      float64 `json:"farmer_rating"`
	FarmerDeals       int64   `json:"farmer_deals"`
	Description       string  `json:"description"`
	ImageURL          string  `json:"image_url"`
	PoolStatus        string  `json:"pool_status"`
}

type ProductDetailView struct {
	ProductCardView
	Reviews    []model.Review    `json:"reviews"`
	PriceTrend []PriceTrendPoint `json:"price_trend"`
}

type FarmerProfileView struct {
	FarmerID       string            `json:"farmer_id"`
	Name           string            `json:"name"`
	District       string            `json:"district"`
	Regency        string            `json:"regency"`
	Origin         string            `json:"origin"`
	DistKm         float64           `json:"dist_km"`
	Rating         float64           `json:"rating"`
	CompletedDeals int64             `json:"completed_deals"`
	JoinedAt       string            `json:"joined_at"`
	ResponseTime   string            `json:"response_time"`
	HarvestWindow  string            `json:"harvest_window"`
	Facility       string            `json:"facility"`
	Bio            string            `json:"bio"`
	AvatarURL      string            `json:"avatar_url"`
	Products       []ProductCardView `json:"products"`
}

type FAQItem struct {
	ID       string `json:"id"`
	Question string `json:"question"`
	Answer   string `json:"answer"`
}

func (s *MarketplaceService) ListFAQs() []FAQItem {
	return []FAQItem{
		{
			ID:       "faq_1",
			Question: "Bagaimana penggabungan stok petani radius 30 km bekerja?",
			Answer:   "Saat restoran memesan 80 hingga 500 kg sementara tiap petani memanen 50 sampai 150 kg, AgriLink menggabungkan stok dari beberapa petani terdekat dalam radius maksimal 30 km ke dalam satu pengiriman.",
		},
		{
			ID:       "faq_2",
			Question: "Bagaimana pembagian uang hasil panen antar petani dihitung?",
			Answer:   "Dana dihitung proporsional berdasarkan berat timbangan aktual saat barang diterima: berat aktual petani dibagi total berat nota dikalikan total nilai transaksi.",
		},
		{
			ID:       "faq_3",
			Question: "Dari mana acuan harga Hijau, Kuning, dan Merah berasal?",
			Answer:   "Acuan harga diambil dari data resmi Open Data Jawa Barat (Bapanas dan SILINDA Jabar) agar transaksi tetap adil bagi petani dan terukur untuk usaha kuliner.",
		},
		{
			ID:       "faq_4",
			Question: "Apa yang terjadi jika hasil kebun turun sebelum hari panen?",
			Answer:   "Petani melapor melalui tombol Lapor Stok Turun. Sistem akan mengalihkan sisa kuota ke petani cadangan terdekat tanpa denda dan mencatat perubahan di nota pembeli.",
		},
	}
}

// ListProducts returns filtered, sorted marketplace listings with batch-loaded farmer/price/rating metadata.
func (s *MarketplaceService) ListProducts(ctx context.Context, f ProductFilter) ([]ProductCardView, int64, error) {
	q := s.db.WithContext(ctx).Model(&model.FarmerStock{}).
		Where("available_volume_kg > 0 AND pool_status IN ?", []string{model.PoolStatusActive, model.PoolStatusPartial})
	if f.FarmerID != "" {
		q = q.Where("farmer_id = ?", f.FarmerID)
	}

	var stocks []model.FarmerStock
	if err := q.Order("harvest_date ASC, created_at DESC").Find(&stocks).Error; err != nil {
		return nil, 0, err
	}
	if len(stocks) == 0 {
		return []ProductCardView{}, 0, nil
	}

	cards, err := s.hydrateProductCards(ctx, stocks, f.Lat, f.Lng)
	if err != nil {
		return nil, 0, err
	}

	filtered := FilterAndSortProducts(cards, f)
	total := int64(len(filtered))

	start := f.Pagination.Offset()
	if start >= len(filtered) {
		return []ProductCardView{}, total, nil
	}
	end := start + f.Pagination.Limit
	if end > len(filtered) {
		end = len(filtered)
	}
	return filtered[start:end], total, nil
}

// GetProductDetail returns a single product card with buyer reviews and 7-day price trend.
func (s *MarketplaceService) GetProductDetail(ctx context.Context, stockIDOrSlug string, lat, lng float64) (*ProductDetailView, error) {
	var stock model.FarmerStock
	err := s.db.WithContext(ctx).First(&stock, "id = ?", stockIDOrSlug).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		slug := NormalizeSlug(stockIDOrSlug)
		err = s.db.WithContext(ctx).
			Where("commodity_slug = ? AND available_volume_kg > 0", slug).
			Order("harvest_date ASC, created_at DESC").
			First(&stock).Error
	}
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	cards, err := s.hydrateProductCards(ctx, []model.FarmerStock{stock}, lat, lng)
	if err != nil {
		return nil, err
	}

	var reviews []model.Review
	if err := s.db.WithContext(ctx).Where("stock_id = ? OR farmer_id = ?", stock.ID, stock.FarmerID).
		Order("created_at DESC").Limit(20).Find(&reviews).Error; err != nil {
		return nil, err
	}

	var priceRows []model.MarketPrice
	_ = s.db.WithContext(ctx).
		Where("commodity_slug = ? AND region_slug = ?", stock.CommoditySlug, DefaultRegionSlug).
		Order("price_date DESC").Limit(7).Find(&priceRows).Error
	trend := make([]PriceTrendPoint, 0, len(priceRows))
	for i := len(priceRows) - 1; i >= 0; i-- {
		trend = append(trend, PriceTrendPoint{
			Date:          priceRows[i].PriceDate.Format("2006-01-02"),
			ProducerPrice: priceRows[i].ProducerPricePerKg,
			ConsumerPrice: priceRows[i].ConsumerPricePerKg,
		})
	}

	return &ProductDetailView{
		ProductCardView: cards[0],
		Reviews:         reviews,
		PriceTrend:      trend,
	}, nil
}

// GetFarmerProfile returns public farmer details and all active stocks sold by that farmer.
func (s *MarketplaceService) GetFarmerProfile(ctx context.Context, farmerID string, lat, lng float64) (*FarmerProfileView, error) {
	var farmer model.User
	err := s.db.WithContext(ctx).First(&farmer, "id = ? AND role = ?", farmerID, model.RoleFarmer).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	var stocks []model.FarmerStock
	if err := s.db.WithContext(ctx).
		Where("farmer_id = ? AND available_volume_kg > 0", farmer.ID).
		Order("harvest_date ASC, created_at DESC").
		Find(&stocks).Error; err != nil {
		return nil, err
	}

	cards, err := s.hydrateProductCards(ctx, stocks, lat, lng)
	if err != nil {
		return nil, err
	}

	ratingMap, dealsMap := s.loadFarmerStats(ctx, []string{farmer.ID})
	rating := ratingMap[farmer.ID]
	if rating == 0 {
		rating = 4.9
	}

	distKm := 0.0
	if (lat != 0 || lng != 0) && (farmer.Lat != 0 || farmer.Lng != 0) {
		distKm = math.Round(HaversineKm(lat, lng, farmer.Lat, farmer.Lng)*10) / 10
	}

	return &FarmerProfileView{
		FarmerID:       farmer.ID,
		Name:           farmer.Name,
		District:       farmer.District,
		Regency:        farmer.Regency,
		Origin:         formatDistrictRegency(farmer.District, farmer.Regency),
		DistKm:         distKm,
		Rating:         rating,
		CompletedDeals: dealsMap[farmer.ID],
		JoinedAt:       farmer.CreatedAt.UTC().Format("2006-01-02"),
		ResponseTime:   farmer.ResponseTime,
		HarvestWindow:  farmer.HarvestWindow,
		Facility:       farmer.Facility,
		Bio:            farmer.Bio,
		AvatarURL:      farmer.AvatarURL,
		Products:       cards,
	}, nil
}

// ListProductReviews returns paginated reviews for a stock.
func (s *MarketplaceService) ListProductReviews(ctx context.Context, stockID string, p PaginationParams) ([]model.Review, int64, error) {
	base := s.db.WithContext(ctx).Model(&model.Review{}).Where("stock_id = ?", stockID)
	var total int64
	if err := base.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var items []model.Review
	err := base.Order("created_at DESC").Limit(p.Limit).Offset(p.Offset()).Find(&items).Error
	return items, total, err
}

type CreateReviewInput struct {
	BuyerID string
	StockID string
	OrderID string
	Rating  int
	Comment string
}

// CreateReview lets an authenticated buyer submit a rating (1-5) and comment for a product/order.
func (s *MarketplaceService) CreateReview(ctx context.Context, in CreateReviewInput) (*model.Review, error) {
	if in.Rating < 1 || in.Rating > 5 || strings.TrimSpace(in.Comment) == "" {
		return nil, fmt.Errorf("%w: rating 1-5 dan ulasan wajib diisi", ErrInvalidInput)
	}

	stockID := strings.TrimSpace(in.StockID)
	orderID := strings.TrimSpace(in.OrderID)

	if orderID != "" {
		var order model.Order
		if err := s.db.WithContext(ctx).Preload("Allocations").First(&order, "id = ?", orderID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil, ErrNotFound
			}
			return nil, err
		}
		if order.BuyerID != in.BuyerID {
			return nil, ErrForbidden
		}
		var dup int64
		if err := s.db.WithContext(ctx).Model(&model.Review{}).
			Where("buyer_id = ? AND order_id = ?", in.BuyerID, orderID).Count(&dup).Error; err != nil {
			return nil, err
		}
		if dup > 0 {
			return nil, ErrConflict
		}
		if stockID == "" && len(order.Allocations) > 0 {
			stockID = order.Allocations[0].StockID
		}
	}
	if stockID == "" {
		return nil, fmt.Errorf("%w: stock_id atau order_id wajib disertakan", ErrInvalidInput)
	}

	var stock model.FarmerStock
	if err := s.db.WithContext(ctx).First(&stock, "id = ?", stockID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}

	var buyer model.User
	if err := s.db.WithContext(ctx).First(&buyer, "id = ?", in.BuyerID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrForbidden
		}
		return nil, err
	}

	rev := &model.Review{
		ID:        "rev_" + shortID(),
		StockID:   stock.ID,
		OrderID:   orderID,
		FarmerID:  stock.FarmerID,
		BuyerID:   buyer.ID,
		BuyerName: buyer.Name,
		Rating:    in.Rating,
		Comment:   strings.TrimSpace(in.Comment),
	}
	if err := s.db.WithContext(ctx).Create(rev).Error; err != nil {
		return nil, err
	}
	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    buyer.ID,
		ActorRole:  model.RoleBuyer,
		Action:     model.AuditActionReviewCreated,
		EntityType: model.EntityReview,
		EntityID:   rev.ID,
		Metadata:   map[string]any{"stock_id": stock.ID, "farmer_id": stock.FarmerID, "rating": rev.Rating},
	})
	return rev, nil
}

func (s *MarketplaceService) hydrateProductCards(ctx context.Context, stocks []model.FarmerStock, buyerLat, buyerLng float64) ([]ProductCardView, error) {
	if len(stocks) == 0 {
		return []ProductCardView{}, nil
	}

	farmerIDSet := make(map[string]struct{}, len(stocks))
	slugSet := make(map[string]struct{}, len(stocks))
	for _, st := range stocks {
		farmerIDSet[st.FarmerID] = struct{}{}
		slugSet[st.CommoditySlug] = struct{}{}
	}
	farmerIDs := mapKeys(farmerIDSet)
	slugs := mapKeys(slugSet)

	var farmers []model.User
	if err := s.db.WithContext(ctx).Where("id IN ?", farmerIDs).Find(&farmers).Error; err != nil {
		return nil, err
	}
	farmerMap := make(map[string]model.User, len(farmers))
	for _, u := range farmers {
		farmerMap[u.ID] = u
	}

	var commodities []model.Commodity
	if err := s.db.WithContext(ctx).Where("slug IN ?", slugs).Find(&commodities).Error; err != nil {
		return nil, err
	}
	cmdMap := make(map[string]model.Commodity, len(commodities))
	for _, c := range commodities {
		cmdMap[c.Slug] = c
	}

	var prices []model.MarketPrice
	_ = s.db.WithContext(ctx).
		Where("commodity_slug IN ? AND region_slug = ?", slugs, DefaultRegionSlug).
		Order("price_date DESC").
		Find(&prices).Error
	priceMap := make(map[string]model.MarketPrice, len(slugs))
	for _, mp := range prices {
		if _, exists := priceMap[mp.CommoditySlug]; !exists {
			priceMap[mp.CommoditySlug] = mp
		}
	}

	ratingMap, dealsMap := s.loadFarmerStats(ctx, farmerIDs)
	nowWIB := s.now().In(WIBZone)
	hasCoords := buyerLat != 0 || buyerLng != 0

	cards := make([]ProductCardView, 0, len(stocks))
	for _, st := range stocks {
		cmd := cmdMap[st.CommoditySlug]
		mp := priceMap[st.CommoditySlug]
		farmer := farmerMap[st.FarmerID]

		price := st.PricePerKg
		if price <= 0 {
			price = mp.ProducerPricePerKg
		}
		marketPrice := mp.ConsumerPricePerKg
		if marketPrice <= 0 && price > 0 {
			marketPrice = int64(math.Round(float64(price) * 1.3))
		}
		savePct := 0
		if marketPrice > 0 && price > 0 && marketPrice > price {
			savePct = int(math.Round(float64(marketPrice-price) / float64(marketPrice) * 100))
		}

		title := st.Title
		if title == "" {
			title = st.Commodity
		}
		shortName := cmd.ShortName
		if shortName == "" {
			shortName = st.Commodity
		}
		category := cmd.Category
		if category == "" {
			category = model.CategorySayur
		}
		imgURL := st.ImageURL
		if imgURL == "" {
			imgURL = cmd.ImageURL
		}
		minOrder := st.MinOrderKg
		if minOrder <= 0 {
			minOrder = 10
		}

		distKm := 0.0
		if hasCoords && (st.Lat != 0 || st.Lng != 0) {
			distKm = math.Round(HaversineKm(buyerLat, buyerLng, st.Lat, st.Lng)*10) / 10
		}

		hKey, hLabel := ClassifyHarvestWindow(st.HarvestDate, nowWIB)
		rating := ratingMap[st.FarmerID]
		if rating == 0 {
			rating = 4.9
		}

		cards = append(cards, ProductCardView{
			StockID:           st.ID,
			CommoditySlug:     st.CommoditySlug,
			Commodity:         st.Commodity,
			Name:              title,
			ShortName:         shortName,
			Category:          category,
			PricePerKg:        price,
			MarketPricePerKg:  marketPrice,
			SavePercent:       savePct,
			MinOrderKg:        minOrder,
			AvailableVolumeKg: st.AvailableVolumeKg,
			EstimatedVolumeKg: st.EstimatedVolumeKg,
			HarvestDate:       st.HarvestDate.Format("2006-01-02"),
			HarvestKey:        hKey,
			HarvestLabel:      hLabel,
			StorageMethod:     st.StorageMethod,
			QualityGrade:      NormalizeQualityGrade(st.QualityGrade),
			BaseShelfLifeDays: st.BaseShelfLifeDays,
			Origin:            formatDistrictRegency(st.District, st.Regency),
			District:          st.District,
			Regency:           st.Regency,
			DistKm:            distKm,
			FarmerID:          st.FarmerID,
			FarmerName:        farmer.Name,
			FarmerRating:      rating,
			FarmerDeals:       dealsMap[st.FarmerID],
			Description:       st.Description,
			ImageURL:          imgURL,
			PoolStatus:        st.PoolStatus,
		})
	}
	return cards, nil
}

func (s *MarketplaceService) loadFarmerStats(ctx context.Context, farmerIDs []string) (map[string]float64, map[string]int64) {
	ratings := make(map[string]float64, len(farmerIDs))
	deals := make(map[string]int64, len(farmerIDs))
	if len(farmerIDs) == 0 {
		return ratings, deals
	}

	var ratingRows []struct {
		FarmerID string
		Avg      float64
	}
	_ = s.db.WithContext(ctx).Model(&model.Review{}).
		Select("farmer_id, AVG(rating) as avg").
		Where("farmer_id IN ?", farmerIDs).
		Group("farmer_id").
		Scan(&ratingRows).Error
	for _, r := range ratingRows {
		ratings[r.FarmerID] = math.Round(r.Avg*10) / 10
	}

	var dealRows []struct {
		FarmerID string
		Cnt      int64
	}
	_ = s.db.WithContext(ctx).Model(&model.OrderAllocation{}).
		Select("farmer_id, COUNT(*) as cnt").
		Where("farmer_id IN ? AND allocation_status IN ?", farmerIDs, []string{model.AllocStatusConfirmed, model.AllocStatusCompleted}).
		Group("farmer_id").
		Scan(&dealRows).Error
	for _, d := range dealRows {
		deals[d.FarmerID] = d.Cnt
	}

	return ratings, deals
}

// ClassifyHarvestWindow maps a harvest date relative to WIB today into TODAY, TOMORROW, or NEXT3.
func ClassifyHarvestWindow(harvestDate time.Time, nowWIB time.Time) (string, string) {
	today := time.Date(nowWIB.Year(), nowWIB.Month(), nowWIB.Day(), 0, 0, 0, 0, time.UTC)
	hDay := time.Date(harvestDate.Year(), harvestDate.Month(), harvestDate.Day(), 0, 0, 0, 0, time.UTC)
	diff := int(hDay.Sub(today).Hours() / 24)
	switch {
	case diff <= 0:
		return "TODAY", "Panen Hari Ini"
	case diff == 1:
		return "TOMORROW", "Panen Besok"
	default:
		return "NEXT3", fmt.Sprintf("Panen %d Hari Lagi", diff)
	}
}

// FilterAndSortProducts applies the M3 multi-filter bar (query, category, harvest, price range, max distance, sort).
func FilterAndSortProducts(cards []ProductCardView, f ProductFilter) []ProductCardView {
	q := strings.ToLower(strings.TrimSpace(f.Query))
	cat := strings.ToUpper(strings.TrimSpace(f.Category))
	grade := strings.ToUpper(strings.TrimSpace(f.Grade))
	harv := strings.ToUpper(strings.TrimSpace(f.Harvest))
	priceRange := strings.ToUpper(strings.TrimSpace(f.PriceRange))
	sortBy := strings.ToUpper(strings.TrimSpace(f.Sort))
	hasCoords := f.Lat != 0 || f.Lng != 0
	maxDist := f.MaxDistKm
	if hasCoords && maxDist <= 0 {
		maxDist = MaxPoolingRadiusKm
	}

	out := make([]ProductCardView, 0, len(cards))
	for _, p := range cards {
		if q != "" {
			if !strings.Contains(strings.ToLower(p.Name), q) &&
				!strings.Contains(strings.ToLower(p.Commodity), q) &&
				!strings.Contains(strings.ToLower(p.Origin), q) {
				continue
			}
		}
		if cat != "" && cat != "ALL" && p.Category != cat {
			continue
		}
		if grade != "" && grade != "ALL" && p.QualityGrade != grade {
			continue
		}
		if harv != "" && harv != "ALL" && p.HarvestKey != harv {
			continue
		}
		switch priceRange {
		case "UNDER15":
			if p.PricePerKg >= 15000 {
				continue
			}
		case "MID15_25":
			if p.PricePerKg < 15000 || p.PricePerKg > 25000 {
				continue
			}
		case "OVER25":
			if p.PricePerKg <= 25000 {
				continue
			}
		}
		if hasCoords && maxDist > 0 && p.DistKm > maxDist {
			continue
		}
		out = append(out, p)
	}

	switch sortBy {
	case "CHEAPEST":
		sort.SliceStable(out, func(i, j int) bool { return out[i].PricePerKg < out[j].PricePerKg })
	case "NEAREST":
		sort.SliceStable(out, func(i, j int) bool { return out[i].DistKm < out[j].DistKm })
	}
	return out
}

func formatDistrictRegency(district, regency string) string {
	switch {
	case district != "" && regency != "":
		return district + ", " + regency
	case district != "":
		return district
	default:
		return regency
	}
}

func mapKeys(m map[string]struct{}) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	return out
}
