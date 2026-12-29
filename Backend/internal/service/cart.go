package service

import (
	"context"
	"errors"
	"fmt"
	"math"
	"slices"
	"strings"
	"time"

	"agrilink/internal/model"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	ErrPriceBelowFloor = errors.New("penawaran harga terlalu rendah (<85% harga acuan produsen) dan berisiko ditolak petani")
	ErrEmptyCart       = errors.New("keranjang belanja masih kosong")
)

// CartService manages buyer shopping cart items and atomic direct/cart checkout with RED-guard protection.
type CartService struct {
	db       *gorm.DB
	activity *ActivityService
}

func NewCartService(db *gorm.DB) *CartService {
	return &CartService{db: db, activity: NewActivityService(db)}
}

type CartItemView struct {
	ItemID           string  `json:"item_id"`
	StockID          string  `json:"stock_id"`
	CommoditySlug    string  `json:"commodity_slug"`
	Name             string  `json:"name"`
	Origin           string  `json:"origin"`
	ImageURL         string  `json:"image_url"`
	MinOrderKg       float64 `json:"min_order_kg"`
	AvailableKg      float64 `json:"available_volume_kg"`
	QuantityKg       float64 `json:"quantity_kg"`
	BidPricePerKg    int64   `json:"bid_price_per_kg"`
	MarketPricePerKg int64   `json:"market_price_per_kg"`
	Subtotal         int64   `json:"subtotal"`
	Checked          bool    `json:"checked"`
}

type CartSummaryView struct {
	Items            []CartItemView `json:"items"`
	ItemCount        int            `json:"item_count"`
	SelectedCount    int            `json:"selected_count"`
	TotalKg          float64        `json:"total_kg"`
	TotalAmount      int64          `json:"total_amount"`
	TotalMarketValue int64          `json:"total_market_value"`
	TotalSavings     int64          `json:"total_savings"`
	ServiceFee       int64          `json:"service_fee"`
}

func (s *CartService) GetCart(ctx context.Context, buyerID string) (*CartSummaryView, error) {
	var raw []model.CartItem
	if err := s.db.WithContext(ctx).Where("buyer_id = ?", buyerID).Order("created_at ASC").Find(&raw).Error; err != nil {
		return nil, err
	}
	if len(raw) == 0 {
		return &CartSummaryView{Items: []CartItemView{}}, nil
	}

	stockIDs := make([]string, 0, len(raw))
	for _, r := range raw {
		stockIDs = append(stockIDs, r.StockID)
	}
	var stocks []model.FarmerStock
	if err := s.db.WithContext(ctx).Where("id IN ?", stockIDs).Find(&stocks).Error; err != nil {
		return nil, err
	}
	stockMap := make(map[string]model.FarmerStock, len(stocks))
	slugSet := make(map[string]struct{}, len(stocks))
	for _, st := range stocks {
		stockMap[st.ID] = st
		slugSet[st.CommoditySlug] = struct{}{}
	}

	var prices []model.MarketPrice
	_ = s.db.WithContext(ctx).
		Where("commodity_slug IN ? AND region_slug = ?", mapKeys(slugSet), DefaultRegionSlug).
		Order("price_date DESC").
		Find(&prices).Error
	priceMap := make(map[string]model.MarketPrice, len(slugSet))
	for _, mp := range prices {
		if _, ok := priceMap[mp.CommoditySlug]; !ok {
			priceMap[mp.CommoditySlug] = mp
		}
	}

	summary := &CartSummaryView{Items: make([]CartItemView, 0, len(raw))}
	for _, ci := range raw {
		st, ok := stockMap[ci.StockID]
		if !ok {
			continue
		}
		mp := priceMap[st.CommoditySlug]
		// Always prefer the farmer's live stock price over the stale cart snapshot.
		unitPrice := st.PricePerKg
		if unitPrice <= 0 {
			unitPrice = ci.BidPricePerKg
		}
		marketPrice := mp.ConsumerPricePerKg
		if marketPrice <= 0 {
			marketPrice = int64(math.Round(float64(unitPrice) * 1.3))
		}
		title := st.Title
		if title == "" {
			title = st.Commodity
		}
		minOrder := st.MinOrderKg
		if minOrder <= 0 {
			minOrder = 10
		}
		sub := int64(math.Round(ci.QuantityKg * float64(unitPrice)))
		mkt := int64(math.Round(ci.QuantityKg * float64(marketPrice)))

		summary.Items = append(summary.Items, CartItemView{
			ItemID:           ci.ID,
			StockID:          ci.StockID,
			CommoditySlug:    st.CommoditySlug,
			Name:             title,
			Origin:           formatDistrictRegency(st.District, st.Regency),
			ImageURL:         st.ImageURL,
			MinOrderKg:       minOrder,
			AvailableKg:      st.AvailableVolumeKg,
			QuantityKg:       ci.QuantityKg,
			BidPricePerKg:    unitPrice,
			MarketPricePerKg: marketPrice,
			Subtotal:         sub,
			Checked:          ci.Checked,
		})
		if ci.Checked {
			summary.SelectedCount++
			summary.TotalKg += ci.QuantityKg
			summary.TotalAmount += sub
			summary.TotalMarketValue += mkt
		}
	}
	summary.ItemCount = len(summary.Items)
	if summary.TotalMarketValue > summary.TotalAmount {
		summary.TotalSavings = summary.TotalMarketValue - summary.TotalAmount
	}
	return summary, nil
}

func (s *CartService) AddItem(ctx context.Context, buyerID, stockID string, qtyKg float64, bidPricePerKg int64) (*model.CartItem, error) {
	return s.AddItemWithOptions(ctx, buyerID, stockID, qtyKg, bidPricePerKg, false)
}

func (s *CartService) AddItemWithOptions(ctx context.Context, buyerID, stockID string, qtyKg float64, bidPricePerKg int64, replaceQty bool) (*model.CartItem, error) {
	var stock model.FarmerStock
	if err := s.db.WithContext(ctx).First(&stock, "id = ?", stockID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	minOrder := stock.MinOrderKg
	if minOrder <= 0 {
		minOrder = 10
	}
	if qtyKg < minOrder {
		return nil, fmt.Errorf("%w: minimal pemesanan %.0f kg", ErrInvalidInput, minOrder)
	}
	if qtyKg > stock.AvailableVolumeKg {
		return nil, ErrInsufficientStock
	}
	if bidPricePerKg <= 0 {
		bidPricePerKg = stock.PricePerKg
		if bidPricePerKg <= 0 {
			ref := s.lookupRefPrice(ctx, stock.CommoditySlug)
			bidPricePerKg = ref.ProducerPricePerKg
		}
	}
	if bidPricePerKg <= 0 {
		return nil, fmt.Errorf("%w: harga tawar wajib lebih dari 0", ErrInvalidInput)
	}

	var existing model.CartItem
	err := s.db.WithContext(ctx).First(&existing, "buyer_id = ? AND stock_id = ?", buyerID, stockID).Error
	if err == nil {
		nextQty := existing.QuantityKg + qtyKg
		if replaceQty {
			nextQty = qtyKg
		}
		if nextQty > stock.AvailableVolumeKg {
			return nil, ErrInsufficientStock
		}
		existing.QuantityKg = nextQty
		existing.BidPricePerKg = bidPricePerKg
		existing.Checked = true
		if err := s.db.WithContext(ctx).Save(&existing).Error; err != nil {
			return nil, err
		}
		return &existing, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	item := &model.CartItem{
		ID:            "crt_" + shortID(),
		BuyerID:       buyerID,
		StockID:       stockID,
		QuantityKg:    qtyKg,
		BidPricePerKg: bidPricePerKg,
		Checked:       true,
	}
	if err := s.db.WithContext(ctx).Create(item).Error; err != nil {
		return nil, err
	}
	return item, nil
}

func (s *CartService) UpdateItem(ctx context.Context, buyerID, itemID string, qtyKg float64, bidPricePerKg int64, checked *bool) (*model.CartItem, error) {
	var item model.CartItem
	if err := s.db.WithContext(ctx).First(&item, "id = ?", itemID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if item.BuyerID != buyerID {
		return nil, ErrForbidden
	}

	var stock model.FarmerStock
	if err := s.db.WithContext(ctx).First(&stock, "id = ?", item.StockID).Error; err != nil {
		return nil, err
	}
	minOrder := stock.MinOrderKg
	if minOrder <= 0 {
		minOrder = 10
	}
	if qtyKg > 0 {
		if qtyKg < minOrder {
			return nil, fmt.Errorf("%w: minimal pemesanan %.0f kg", ErrInvalidInput, minOrder)
		}
		if qtyKg > stock.AvailableVolumeKg {
			return nil, ErrInsufficientStock
		}
		item.QuantityKg = qtyKg
	}
	if bidPricePerKg > 0 {
		item.BidPricePerKg = bidPricePerKg
	}
	if checked != nil {
		item.Checked = *checked
	}
	if err := s.db.WithContext(ctx).Save(&item).Error; err != nil {
		return nil, err
	}
	return &item, nil
}

func (s *CartService) RemoveItem(ctx context.Context, buyerID, itemID string) error {
	res := s.db.WithContext(ctx).Where("id = ? AND buyer_id = ?", itemID, buyerID).Delete(&model.CartItem{})
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	return nil
}

type DirectCheckoutInput struct {
	BuyerID              string
	StockID              string
	QuantityKg           float64
	BidPricePerKg        int64
	DeliveryDate         time.Time
	DeliverySlot         string
	DeliveryAddress      string
	DeliveryAddressLabel string
	DeliveryAddressText  string
	DeliveryNote         string
	BuyerArea            string
	BuyerLat             float64
	BuyerLng             float64
	PaymentMethod        string
	DPPercent            int
	IdempotencyKey       string
}

type CheckoutCartInput struct {
	BuyerID              string
	ItemIDs              []string // optional; defaults to checked=true items
	DeliveryDate         time.Time
	DeliverySlot         string
	DeliveryAddress      string
	DeliveryAddressLabel string
	DeliveryAddressText  string
	DeliveryNote         string
	BuyerArea            string
	BuyerLat             float64
	BuyerLng             float64
	PaymentMethod        string
	DPPercent            int
}

type CartCheckoutResult struct {
	Orders      []*model.Order `json:"orders"`
	TotalKg     float64        `json:"total_kg"`
	TotalAmount int64          `json:"total_amount"`
}

// DirectCheckout atomically creates a single-stock order with RED price guard and FOR UPDATE locking.
func (s *CartService) DirectCheckout(ctx context.Context, in DirectCheckoutInput) (*model.Order, error) {
	if in.QuantityKg <= 0 || in.StockID == "" {
		return nil, ErrInvalidInput
	}
	var created *model.Order
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if in.IdempotencyKey != "" {
			var existing model.Order
			if err := tx.First(&existing, "idempotency_key = ?", in.IdempotencyKey).Error; err == nil {
				if existing.BuyerID != in.BuyerID {
					return ErrForbidden
				}
				created = &existing
				return nil
			}
		}

		var buyer model.User
		_ = tx.First(&buyer, "id = ?", in.BuyerID).Error
		area, lat, lng, slot, addr, note := resolveBuyerDelivery(buyer, in.BuyerArea, in.BuyerLat, in.BuyerLng, in.DeliverySlot, in.DeliveryAddress, in.DeliveryNote)
		delivery := in.DeliveryDate
		if delivery.IsZero() {
			delivery = time.Now().In(WIBZone).AddDate(0, 0, 1)
		}

		order, err := s.createOrderForStockTx(ctx, tx, stockOrderLine{
			BuyerID:              in.BuyerID,
			BuyerArea:            area,
			BuyerLat:             lat,
			BuyerLng:             lng,
			StockID:              in.StockID,
			QuantityKg:           in.QuantityKg,
			BidPricePerKg:        in.BidPricePerKg,
			DeliveryDate:         delivery,
			DeliverySlot:         slot,
			DeliveryAddress:      addr,
			DeliveryAddressLabel: strings.TrimSpace(in.DeliveryAddressLabel),
			DeliveryAddressText:  firstNonEmpty(strings.TrimSpace(in.DeliveryAddressText), addr),
			DeliveryNote:         note,
			PaymentMethod:        in.PaymentMethod,
			DPPercent:            in.DPPercent,
			IdempotencyKey:       in.IdempotencyKey,
		})
		if err != nil {
			return err
		}
		created = order
		return nil
	})
	return created, err
}

// CheckoutCart atomically converts selected (checked) cart items into orders and removes only those items.
func (s *CartService) CheckoutCart(ctx context.Context, in CheckoutCartInput) (*CartCheckoutResult, error) {
	var result *CartCheckoutResult
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var items []model.CartItem
		q := tx.Where("buyer_id = ?", in.BuyerID)
		if len(in.ItemIDs) > 0 {
			q = q.Where("id IN ?", in.ItemIDs)
		} else {
			q = q.Where("checked = ?", true)
		}
		if err := q.Order("stock_id ASC").Find(&items).Error; err != nil {
			return err
		}
		if len(items) == 0 {
			return ErrEmptyCart
		}

		// Pre-lock all stocks in sorted ID order to prevent deadlocks across concurrent checkouts.
		stockIDs := make([]string, 0, len(items))
		checkedIDs := make([]string, 0, len(items))
		for _, it := range items {
			stockIDs = append(stockIDs, it.StockID)
			checkedIDs = append(checkedIDs, it.ID)
		}
		slices.Sort(stockIDs)
		var locked []model.FarmerStock
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id IN ?", stockIDs).Order("id ASC").Find(&locked).Error; err != nil {
			return err
		}

		var buyer model.User
		_ = tx.First(&buyer, "id = ?", in.BuyerID).Error
		area, lat, lng, slot, addr, note := resolveBuyerDelivery(buyer, in.BuyerArea, in.BuyerLat, in.BuyerLng, in.DeliverySlot, in.DeliveryAddress, in.DeliveryNote)
		delivery := in.DeliveryDate
		if delivery.IsZero() {
			delivery = time.Now().In(WIBZone).AddDate(0, 0, 1)
		}

		out := &CartCheckoutResult{Orders: make([]*model.Order, 0, len(items))}
		for _, it := range items {
			ord, err := s.createOrderForStockTx(ctx, tx, stockOrderLine{
				BuyerID:              in.BuyerID,
				BuyerArea:            area,
				BuyerLat:             lat,
				BuyerLng:             lng,
				StockID:              it.StockID,
				QuantityKg:           it.QuantityKg,
				BidPricePerKg:        0, // Always charge farmer's live stock.PricePerKg at checkout time.
				DeliveryDate:         delivery,
				DeliverySlot:         slot,
				DeliveryAddress:      addr,
				DeliveryAddressLabel: strings.TrimSpace(in.DeliveryAddressLabel),
				DeliveryAddressText:  firstNonEmpty(strings.TrimSpace(in.DeliveryAddressText), addr),
				DeliveryNote:         note,
				PaymentMethod:        in.PaymentMethod,
				DPPercent:            in.DPPercent,
			})
			if err != nil {
				return err
			}
			out.Orders = append(out.Orders, ord)
			out.TotalKg += ord.TotalVolumeKg
			out.TotalAmount += ord.TotalAmount
		}

		if err := tx.Where("buyer_id = ? AND id IN ?", in.BuyerID, checkedIDs).Delete(&model.CartItem{}).Error; err != nil {
			return err
		}
		result = out
		return nil
	})
	return result, err
}

func shouldRejectPriceFloor(bid, stockPrice int64, priceStatus string) bool {
	if stockPrice > 0 && bid >= stockPrice {
		return false
	}
	return priceStatus == model.PriceStatusRed
}

type stockOrderLine struct {
	BuyerID              string
	BuyerArea            string
	BuyerLat             float64
	BuyerLng             float64
	StockID              string
	QuantityKg           float64
	BidPricePerKg        int64
	DeliveryDate         time.Time
	DeliverySlot         string
	DeliveryAddress      string
	DeliveryAddressLabel string
	DeliveryAddressText  string
	DeliveryNote         string
	PaymentMethod        string
	DPPercent            int
	IdempotencyKey       string
}

func (s *CartService) createOrderForStockTx(ctx context.Context, tx *gorm.DB, line stockOrderLine) (*model.Order, error) {
	var st model.FarmerStock
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&st, "id = ?", line.StockID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	minOrder := st.MinOrderKg
	if minOrder <= 0 {
		minOrder = 10
	}
	if line.QuantityKg < minOrder {
		return nil, fmt.Errorf("%w: minimal pemesanan %.0f kg", ErrInvalidInput, minOrder)
	}
	if st.AvailableVolumeKg < line.QuantityKg {
		return nil, ErrInsufficientStock
	}

	ref := s.lookupRefPriceTx(tx, st.CommoditySlug)
	bid := line.BidPricePerKg
	if bid <= 0 {
		bid = st.PricePerKg
		if bid <= 0 {
			bid = ref.ProducerPricePerKg
		}
	}
	if bid <= 0 {
		return nil, ErrInvalidInput
	}

	bench := EvaluatePriceBenchmark(bid, ref)
	// Allow farmer-set discount/clearance prices; block <85% only when buyer bids below the official stock price.
	if shouldRejectPriceFloor(bid, st.PricePerKg, bench.PriceStatus) {
		return nil, ErrPriceBelowFloor
	}

	st.AllocatedVolumeKg += line.QuantityKg
	st.AvailableVolumeKg -= line.QuantityKg
	st.PoolStatus = stockStatusFromVolumes(st.AllocatedVolumeKg, st.AvailableVolumeKg)
	if err := tx.Save(&st).Error; err != nil {
		return nil, err
	}

	var farmer model.User
	_ = tx.First(&farmer, "id = ?", st.FarmerID).Error
	alias := farmer.Name
	if alias == "" {
		alias = "Petani (" + st.District + ")"
	}

	now := time.Now().UTC()
	seq := shortID()
	pkgID := "pool_dir_" + seq
	orderID := fmt.Sprintf("ord_%s_%s", now.In(WIBZone).Format("20060102"), seq)
	invoiceNo := fmt.Sprintf("INV/AGR/%s/%s", now.In(WIBZone).Format("20060102"), strings.ToUpper(seq))
	allocID := "alc_" + shortID()
	origin := formatDistrictRegency(st.District, st.Regency)
	distKm := HaversineKm(line.BuyerLat, line.BuyerLng, st.Lat, st.Lng)
	freshness := CalculateArrivalFreshnessDays([]model.FarmerStock{st}, line.DeliveryDate, distKm)
	logistics := CalculateLogistics(distKm, line.QuantityKg, st.District)
	subtotal := int64(math.Round(line.QuantityKg * float64(bid)))
	dpPct, dpAmount, _ := CalculateEscrowDP(subtotal, logistics.ShippingCost, line.DPPercent)
	payMethod := NormalizePaymentMethod(line.PaymentMethod)
	handoverOTP := GenerateHandoverOTP()

	pkg := &model.PoolingPackage{
		ID:                   pkgID,
		BuyerID:              line.BuyerID,
		BuyerCity:            line.BuyerArea,
		BuyerLat:             line.BuyerLat,
		BuyerLng:             line.BuyerLng,
		Commodity:            st.Commodity,
		CommoditySlug:        st.CommoditySlug,
		RequestedVolumeKg:    line.QuantityKg,
		BufferStockKg:        0,
		OfferedPricePerKg:    bid,
		ReferencePricePerKg:  ref.ProducerPricePerKg,
		PriceStatus:          bench.PriceStatus,
		OriginArea:           origin,
		EstimatedHarvestDate: st.HarvestDate,
		DeliveryDate:         line.DeliveryDate,
		ArrivalFreshnessDays: freshness,
		Status:               "CHECKED_OUT",
		ExpiresAt:            now.Add(PackageTTL),
	}
	if err := tx.Create(pkg).Error; err != nil {
		return nil, err
	}

	var idemPtr *string
	if line.IdempotencyKey != "" {
		k := line.IdempotencyKey
		idemPtr = &k
	}

	alloc := model.OrderAllocation{
		ID:               allocID,
		OrderID:          orderID,
		StockID:          st.ID,
		FarmerID:         st.FarmerID,
		FarmerAlias:      alias,
		District:         st.District,
		AllocatedKg:      line.QuantityKg,
		SharePercentage:  100.0,
		AllocationStatus: model.AllocStatusWaiting,
		HarvestDeadline:  st.HarvestDate,
		ResponseDeadline: now.Add(FarmerResponseSLATTL),
	}

	order := &model.Order{
		ID:                   orderID,
		InvoiceNumber:        invoiceNo,
		PackageID:            pkgID,
		IdempotencyKey:       idemPtr,
		BuyerID:              line.BuyerID,
		BuyerArea:            line.BuyerArea,
		BuyerLat:             line.BuyerLat,
		BuyerLng:             line.BuyerLng,
		Commodity:            st.Commodity,
		CommoditySlug:        st.CommoditySlug,
		OriginArea:           origin,
		FarmerCount:          1,
		TotalVolumeKg:        line.QuantityKg,
		AgreedPricePerKg:     bid,
		ReferencePricePerKg:  ref.ProducerPricePerKg,
		PriceStatus:          bench.PriceStatus,
		TotalAmount:          subtotal,
		EstimatedHarvestDate: st.HarvestDate,
		DeliveryDate:         line.DeliveryDate,
		DeliverySlot:         line.DeliverySlot,
		DeliveryAddress:      line.DeliveryAddress,
		DeliveryAddressLabel: line.DeliveryAddressLabel,
		DeliveryAddressText:  firstNonEmpty(line.DeliveryAddressText, line.DeliveryAddress),
		DeliveryLat:          line.BuyerLat,
		DeliveryLng:          line.BuyerLng,
		DeliveryNote:         line.DeliveryNote,
		ArrivalFreshnessDays: freshness,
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
		Allocations:          []model.OrderAllocation{alloc},
	}
	if err := tx.Create(order).Error; err != nil {
		return nil, err
	}
	waPhone := farmer.Phone
	if waPhone == "" {
		waPhone = "081200000000"
	}
	_ = tx.Create(&model.WhatsAppLog{
		ID:           "wa_" + shortID(),
		FarmerID:     st.FarmerID,
		OrderID:      order.ID,
		AllocationID: alloc.ID,
		Phone:        waPhone,
		Direction:    "OUTBOUND",
		Message:      fmt.Sprintf("[AgriLink SLA 24 Jam] Pesanan %s: %.0f kg %s @ Rp%d/kg ke %s (DP Escrow Rp%d terkunci). Balas TERIMA atau KURANG.", order.InvoiceNumber, line.QuantityKg, st.Commodity, bid, line.BuyerArea, dpAmount),
		Status:       "SENT",
	}).Error

	if err := s.activity.RecordAudit(ctx, tx, AuditInput{
		ActorID:    order.BuyerID,
		ActorRole:  model.RoleBuyer,
		Action:     model.AuditActionOrderCreated,
		EntityType: model.EntityOrder,
		EntityID:   order.ID,
		Metadata: map[string]any{
			"invoice_number":  order.InvoiceNumber,
			"stock_id":        st.ID,
			"commodity_slug":  order.CommoditySlug,
			"total_volume_kg": order.TotalVolumeKg,
			"total_amount":    order.TotalAmount,
			"delivery_slot":   order.DeliverySlot,
		},
	}); err != nil {
		return nil, err
	}

	if err := s.activity.Notify(ctx, tx, NotificationInput{
		UserID:     st.FarmerID,
		UserRole:   model.RoleFarmer,
		Type:       model.NotifAllocOffered,
		Title:      "Pesanan Masuk Baru",
		Message:    fmt.Sprintf("Anda mendapat pesanan %.0f kg %s dengan harga Rp %d/kg untuk pengiriman ke %s (%s). Konfirmasi dalam 24 jam.", line.QuantityKg, st.Commodity, bid, line.BuyerArea, line.DeliverySlot),
		EntityType: model.EntityOrderAllocation,
		EntityID:   alloc.ID,
	}); err != nil {
		return nil, err
	}

	return order, nil
}

func (s *CartService) lookupRefPrice(ctx context.Context, slug string) model.MarketPrice {
	return s.lookupRefPriceTx(s.db.WithContext(ctx), slug)
}

func (s *CartService) lookupRefPriceTx(tx *gorm.DB, slug string) model.MarketPrice {
	var mp model.MarketPrice
	_ = tx.Where("commodity_slug = ? AND region_slug = ?", slug, DefaultRegionSlug).
		Order("price_date DESC").First(&mp).Error
	return mp
}

func resolveBuyerDelivery(buyer model.User, area string, lat, lng float64, slot, addr, note string) (string, float64, float64, string, string, string) {
	if area == "" {
		area = formatDistrictRegency(buyer.District, buyer.Regency)
		if area == "" {
			area = "Kota Bandung"
		}
	}
	if lat == 0 && lng == 0 {
		lat, lng = buyer.Lat, buyer.Lng
	}
	if slot == "" {
		slot = buyer.PreferredDeliverySlot
		if slot == "" {
			slot = "05.00 - 07.00 WIB"
		}
	}
	if strings.TrimSpace(addr) == "" {
		addr = buyer.DefaultDeliveryAddress
	}
	if strings.TrimSpace(note) == "" {
		note = buyer.DefaultDeliveryNote
	}
	return area, lat, lng, slot, strings.TrimSpace(addr), strings.TrimSpace(note)
}
