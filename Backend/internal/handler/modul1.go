package handler

import (
	"encoding/csv"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"agrilink/internal/middleware"
	"agrilink/internal/model"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// Modul1Handler serves all AgriLink Modul 1 REST endpoints with strict JWT identity & RBAC (Audit 1.1-1.3).
type Modul1Handler struct {
	svc *service.Modul1Service
}

func NewModul1Handler(svc *service.Modul1Service) *Modul1Handler {
	return &Modul1Handler{svc: svc}
}

// GET /v1/commodities
func (h *Modul1Handler) ListCommodities(c *gin.Context) {
	items, err := h.svc.ListCommodities(c.Request.Context())
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, items)
}

func requireUserID(c *gin.Context, msg string) (string, bool) {
	id := c.GetString(middleware.ContextUserIDKey)
	if id == "" {
		response.Fail(c, http.StatusUnauthorized, "UNAUTHORIZED", msg)
		return "", false
	}
	return id, true
}

// POST /v1/farmer/stocks
func (h *Modul1Handler) CreateFarmerStock(c *gin.Context) {
	farmerID, ok := requireUserID(c, "identitas petani tidak ditemukan pada token")
	if !ok {
		return
	}

	var req struct {
		CommoditySlug     string  `json:"commodity_slug"`
		Commodity         string  `json:"commodity"`
		Title             string  `json:"title"`
		PricePerKg        int64   `json:"price_per_kg"`
		MinOrderKg        float64 `json:"min_order_kg"`
		Description       string  `json:"description"`
		ImageURL          string  `json:"image_url"`
		EstimatedVolumeKg float64 `json:"estimated_volume_kg"`
		Quantity          float64 `json:"quantity"`
		Unit              string  `json:"unit"` // KG | KARUNG (50kg) | KUINTAL (100kg)
		HarvestDate       string  `json:"harvest_date" binding:"required"`
		StorageMethod     string  `json:"storage_method" binding:"required,oneof=ROOM_TEMP VENTILATED_SHADE COLD_STORAGE"`
		QualityGrade      string  `json:"quality_grade"`
		FarmLocation      *struct {
			District string  `json:"district"`
			Regency  string  `json:"regency"`
			Lat      float64 `json:"lat"`
			Lng      float64 `json:"lng"`
		} `json:"farm_location"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	volumeKg := req.EstimatedVolumeKg
	if volumeKg <= 0 && req.Quantity > 0 {
		switch strings.ToUpper(strings.TrimSpace(req.Unit)) {
		case "KARUNG":
			volumeKg = req.Quantity * 50
		case "KUINTAL":
			volumeKg = req.Quantity * 100
		default:
			volumeKg = req.Quantity
		}
	}
	if volumeKg <= 0 {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", "estimated_volume_kg atau quantity wajib lebih dari 0")
		return
	}

	commodityRef := firstNonEmpty(req.CommoditySlug, req.Commodity)
	if commodityRef == "" {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", "commodity_slug atau commodity wajib disertakan")
		return
	}
	harvestDate, err := time.Parse("2006-01-02", req.HarvestDate)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_DATE", "format harvest_date harus YYYY-MM-DD")
		return
	}

	stockIn := service.CreateStockInput{
		FarmerID:          farmerID,
		Commodity:         commodityRef,
		Title:             req.Title,
		PricePerKg:        req.PricePerKg,
		MinOrderKg:        req.MinOrderKg,
		Description:       req.Description,
		ImageURL:          req.ImageURL,
		EstimatedVolumeKg: volumeKg,
		HarvestDate:       harvestDate,
		StorageMethod:     req.StorageMethod,
		QualityGrade:      req.QualityGrade,
	}
	if req.FarmLocation != nil {
		stockIn.District = req.FarmLocation.District
		stockIn.Regency = req.FarmLocation.Regency
		stockIn.Lat = req.FarmLocation.Lat
		stockIn.Lng = req.FarmLocation.Lng
	}
	stock, err := h.svc.CreateFarmerStock(c.Request.Context(), stockIn)
	if err != nil {
		handleServiceError(c, err)
		return
	}

	response.Created(c, gin.H{
		"stock_id":             stock.ID,
		"commodity":            stock.Commodity,
		"commodity_slug":       stock.CommoditySlug,
		"available_volume_kg":  stock.AvailableVolumeKg,
		"harvest_date":         stock.HarvestDate.Format("2006-01-02"),
		"quality_grade":        stock.QualityGrade,
		"base_shelf_life_days": stock.BaseShelfLifeDays,
		"pool_status":          stock.PoolStatus,
	})
}

// GET /v1/farmer/dashboard
func (h *Modul1Handler) GetFarmerDashboard(c *gin.Context) {
	farmerID := c.GetString(middleware.ContextUserIDKey)
	summary, err := h.svc.GetFarmerDashboard(c.Request.Context(), farmerID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, summary)
}

// GET /v1/farmer/payouts
func (h *Modul1Handler) GetFarmerPayouts(c *gin.Context) {
	farmerID := c.GetString(middleware.ContextUserIDKey)
	res, err := h.svc.GetFarmerPayouts(c.Request.Context(), farmerID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, res)
}

// PATCH /v1/farmer/bank-account
func (h *Modul1Handler) UpdateFarmerBankAccount(c *gin.Context) {
	farmerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		BankAccount string `json:"bank_account" binding:"required,min=5"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}
	acct, err := h.svc.UpdateFarmerBankAccount(c.Request.Context(), farmerID, req.BankAccount)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, gin.H{"bank_account": acct})
}

// PATCH /v1/farmer/stocks/:stock_id
func (h *Modul1Handler) UpdateFarmerStock(c *gin.Context) {
	farmerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		Title             *string  `json:"title"`
		PricePerKg        *int64   `json:"price_per_kg"`
		AvailableVolumeKg *float64 `json:"available_volume_kg"`
		MinOrderKg        *float64 `json:"min_order_kg"`
		District          *string  `json:"district"`
		Regency           *string  `json:"regency"`
		HarvestDate       *string  `json:"harvest_date"`
		StorageMethod     *string  `json:"storage_method"`
		QualityGrade      *string  `json:"quality_grade"`
		Description       *string  `json:"description"`
		ImageURL          *string  `json:"image_url"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	var parsedDate *time.Time
	if req.HarvestDate != nil && *req.HarvestDate != "" {
		d, err := time.Parse("2006-01-02", *req.HarvestDate)
		if err != nil {
			response.Fail(c, http.StatusBadRequest, "INVALID_DATE", "format harvest_date harus YYYY-MM-DD")
			return
		}
		parsedDate = &d
	}

	stock, err := h.svc.UpdateFarmerStock(c.Request.Context(), farmerID, c.Param("stock_id"), service.UpdateStockInput{
		Title:             req.Title,
		PricePerKg:        req.PricePerKg,
		AvailableVolumeKg: req.AvailableVolumeKg,
		MinOrderKg:        req.MinOrderKg,
		District:          req.District,
		Regency:           req.Regency,
		HarvestDate:       parsedDate,
		StorageMethod:     req.StorageMethod,
		QualityGrade:      req.QualityGrade,
		Description:       req.Description,
		ImageURL:          req.ImageURL,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, gin.H{
		"stock_id":            stock.ID,
		"title":               stock.Title,
		"commodity":           stock.Commodity,
		"commodity_slug":      stock.CommoditySlug,
		"price_per_kg":        stock.PricePerKg,
		"min_order_kg":        stock.MinOrderKg,
		"available_volume_kg": stock.AvailableVolumeKg,
		"estimated_volume_kg": stock.EstimatedVolumeKg,
		"harvest_date":        stock.HarvestDate.Format("2006-01-02"),
		"storage_method":      stock.StorageMethod,
		"quality_grade":       stock.QualityGrade,
		"district":            stock.District,
		"regency":             stock.Regency,
		"description":         stock.Description,
		"image_url":           stock.ImageURL,
		"pool_status":         stock.PoolStatus,
	})
}

// DELETE /v1/farmer/stocks/:stock_id
func (h *Modul1Handler) DeleteFarmerStock(c *gin.Context) {
	farmerID := c.GetString(middleware.ContextUserIDKey)
	stockID := c.Param("stock_id")
	if err := h.svc.DeleteFarmerStock(c.Request.Context(), farmerID, stockID); err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, gin.H{
		"deleted":  true,
		"stock_id": stockID,
	})
}

// GET /v1/farmer/stocks?page=1&limit=20&status=ALL|AVAIL|FULL
func (h *Modul1Handler) ListFarmerStocks(c *gin.Context) {
	farmerID := c.GetString(middleware.ContextUserIDKey)
	p := parsePagination(c)

	stocks, total, err := h.svc.ListFarmerStocks(c.Request.Context(), farmerID, p, c.Query("status"))
	if err != nil {
		handleServiceError(c, err)
		return
	}

	out := make([]gin.H, 0, len(stocks))
	for _, st := range stocks {
		out = append(out, gin.H{
			"stock_id":            st.ID,
			"title":               st.Title,
			"commodity":           st.Commodity,
			"commodity_slug":      st.CommoditySlug,
			"price_per_kg":        st.PricePerKg,
			"min_order_kg":        st.MinOrderKg,
			"description":         st.Description,
			"image_url":           st.ImageURL,
			"district":            st.District,
			"regency":             st.Regency,
			"estimated_volume_kg": st.EstimatedVolumeKg,
			"allocated_volume_kg": st.AllocatedVolumeKg,
			"available_volume_kg": st.AvailableVolumeKg,
			"harvest_date":        st.HarvestDate.Format("2006-01-02"),
			"storage_method":      st.StorageMethod,
			"quality_grade":       service.NormalizeQualityGrade(st.QualityGrade),
			"pool_status":         st.PoolStatus,
		})
	}
	response.OKWithMeta(c, out, p.Page, p.Limit, total)
}

// GET /v1/farmer/allocations?page=1&limit=20&status=ALL|WAITING|ACCEPTED|COMPLETED
func (h *Modul1Handler) ListFarmerAllocations(c *gin.Context) {
	farmerID := c.GetString(middleware.ContextUserIDKey)
	p := parsePagination(c)

	allocs, total, err := h.svc.ListFarmerAllocations(c.Request.Context(), farmerID, p, c.Query("status"))
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OKWithMeta(c, allocs, p.Page, p.Limit, total)
}

// POST /v1/buyer/smart-pool-search
func (h *Modul1Handler) SmartPoolSearch(c *gin.Context) {
	buyerID, ok := requireUserID(c, "identitas pembeli tidak ditemukan pada token")
	if !ok {
		return
	}

	var req struct {
		PromptText       string `json:"prompt_text" binding:"required"`
		DeliveryDate     string `json:"delivery_date"`
		DeliveryLocation struct {
			City string  `json:"city" binding:"required"`
			Lat  float64 `json:"lat" binding:"required"`
			Lng  float64 `json:"lng" binding:"required"`
		} `json:"delivery_location" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	result, err := h.svc.SmartPoolSearch(c.Request.Context(), service.SmartPoolSearchInput{
		BuyerID:      buyerID,
		PromptText:   req.PromptText,
		DeliveryDate: req.DeliveryDate,
		City:         req.DeliveryLocation.City,
		Lat:          req.DeliveryLocation.Lat,
		Lng:          req.DeliveryLocation.Lng,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, result)
}

// POST /v1/buyer/orders
// Audit 1.1: agreed_price_per_kg is intentionally NOT accepted from client; locked from package_id in DB.
func (h *Modul1Handler) CheckoutOrder(c *gin.Context) {
	buyerID, ok := requireUserID(c, "identitas pembeli tidak ditemukan pada token")
	if !ok {
		return
	}

	var req struct {
		PackageID       string `json:"package_id" binding:"required"`
		DeliveryDate    string `json:"delivery_date"`
		DeliverySlot         string `json:"delivery_slot"`
		DeliveryAddress      string `json:"delivery_address"`
		DeliveryAddressLabel string `json:"delivery_address_label"`
		DeliveryAddressText  string `json:"delivery_address_text"`
		DeliveryNote         string `json:"delivery_note"`
		PaymentMethod   string `json:"payment_method"`
		DPPercent       int    `json:"dp_percent"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	var deliveryDate time.Time
	if req.DeliveryDate != "" {
		d, err := time.Parse("2006-01-02", req.DeliveryDate)
		if err != nil {
			response.Fail(c, http.StatusBadRequest, "INVALID_DATE", "format delivery_date harus YYYY-MM-DD")
			return
		}
		deliveryDate = d
	}

	order, err := h.svc.CheckoutOrder(c.Request.Context(), service.CheckoutOrderInput{
		BuyerID:         buyerID,
		PackageID:       req.PackageID,
		DeliveryDate:    deliveryDate,
		DeliverySlot:         req.DeliverySlot,
		DeliveryAddress:      req.DeliveryAddress,
		DeliveryAddressLabel: req.DeliveryAddressLabel,
		DeliveryAddressText:  req.DeliveryAddressText,
		DeliveryNote:         req.DeliveryNote,
		PaymentMethod:   req.PaymentMethod,
		DPPercent:       req.DPPercent,
		IdempotencyKey:  c.GetHeader("Idempotency-Key"),
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}

	response.Created(c, gin.H{
		"order_id":            order.ID,
		"invoice_number":      order.InvoiceNumber,
		"order_status":        order.OrderStatus,
		"total_volume_kg":     order.TotalVolumeKg,
		"agreed_price_per_kg": order.AgreedPricePerKg,
		"total_amount":          order.TotalAmount,
		"escrow_status":         order.EscrowStatus,
		"escrow_payment_method": order.EscrowPaymentMethod,
		"escrow_dp_percent":     order.EscrowDPPercent,
		"escrow_dp_amount":      order.EscrowDPAmount,
		"escrow_ref_code":       order.EscrowRefCode,
		"shipping_cost":         order.ShippingCost,
		"fleet_type":            order.FleetType,
		"collection_hub":        order.CollectionHub,
		"handover_otp":          order.HandoverOTP,
	})
}

// GET /v1/buyer/orders?page=1&limit=20&status=ALL|WAITING_FARMER_CONFIRMATION|CONFIRMED_FOR_HARVEST|COMPLETED
func (h *Modul1Handler) ListBuyerOrders(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	p := parsePagination(c)

	orders, total, err := h.svc.ListBuyerOrders(c.Request.Context(), buyerID, p, c.Query("status"))
	if err != nil {
		handleServiceError(c, err)
		return
	}

	orderIDs := make([]string, 0, len(orders))
	for _, o := range orders {
		orderIDs = append(orderIDs, o.ID)
	}
	reviewed := h.svc.ReviewedOrderIDs(c.Request.Context(), buyerID, orderIDs)

	out := make([]gin.H, 0, len(orders))
	for _, o := range orders {
		out = append(out, gin.H{
			"order_id":            o.ID,
			"invoice_number":      o.InvoiceNumber,
			"commodity":           o.Commodity,
			"commodity_slug":      o.CommoditySlug,
			"origin_area":         o.OriginArea,
			"farmer_count":        o.FarmerCount,
			"total_volume_kg":     o.TotalVolumeKg,
			"agreed_price_per_kg": o.AgreedPricePerKg,
			"total_amount":        o.TotalAmount,
			"delivery_date":       o.DeliveryDate.Format("2006-01-02"),
			"delivery_slot":       o.DeliverySlot,
			"delivery_address":    o.DeliveryAddress,
			"delivery_note":       o.DeliveryNote,
			"order_status":        o.OrderStatus,
			"escrow_status":       o.EscrowStatus,
			"escrow_dp_amount":    o.EscrowDPAmount,
			"shipping_cost":       o.ShippingCost,
			"fleet_type":          o.FleetType,
			"collection_hub":      o.CollectionHub,
			"reviewed":            reviewed[o.ID],
			"created_at":          o.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	response.OKWithMeta(c, out, p.Page, p.Limit, total)
}

// GET /v1/buyer/orders/:order_id
// Audit 1.3: Returns anonymized allocations (allocation_id + farmer_alias, never farmer_id) for handover UI.
func (h *Modul1Handler) GetBuyerOrder(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	order, err := h.svc.GetBuyerOrder(c.Request.Context(), c.Param("order_id"), buyerID)
	if err != nil {
		handleServiceError(c, err)
		return
	}

	stockIDs := make([]string, 0, len(order.Allocations))
	for _, a := range order.Allocations {
		if a.StockID != "" {
			stockIDs = append(stockIDs, a.StockID)
		}
	}
	coordMap := h.svc.LookupStockCoords(c.Request.Context(), stockIDs)

	allocs := make([]gin.H, 0, len(order.Allocations))
	for _, a := range order.Allocations {
		alias := a.FarmerAlias
		if alias == "" {
			alias = "Petani (" + a.District + ")"
		}
		coords := coordMap[a.StockID]
		allocs = append(allocs, gin.H{
			"allocation_id":     a.ID,
			"farmer_alias":      alias,
			"district":          a.District,
			"lat":               coords[0],
			"lng":               coords[1],
			"allocated_kg":      a.AllocatedKg,
			"actual_weight_kg":  a.ActualWeightKg,
			"share_percentage":  a.SharePercentage,
			"payout_amount":     a.PayoutAmount,
			"allocation_status": a.AllocationStatus,
		})
	}

	history := make([]gin.H, 0, len(order.RepoolingEvents))
	for _, ev := range order.RepoolingEvents {
		history = append(history, gin.H{
			"timestamp": ev.CreatedAt.UTC().Format(time.RFC3339),
			"note":      ev.Note,
		})
	}

	reviewed := h.svc.ReviewedOrderIDs(c.Request.Context(), buyerID, []string{order.ID})
	marketPrice := h.svc.LookupConsumerPrice(c.Request.Context(), order.CommoditySlug)

	complaints := make([]gin.H, 0, len(order.Complaints))
	for _, cm := range order.Complaints {
		complaints = append(complaints, gin.H{
			"complaint_id": cm.ID,
			"category":     cm.Category,
			"damaged_kg":   cm.DamagedKg,
			"claim_amount": cm.ClaimAmount,
			"description":  cm.Description,
			"photo_url":    cm.PhotoURL,
			"status":       cm.Status,
			"sla_deadline": cm.SLADeadline.UTC().Format(time.RFC3339),
			"created_at":   cm.CreatedAt.UTC().Format(time.RFC3339),
		})
	}

	var verifiedAt any
	if order.HandoverVerifiedAt != nil {
		verifiedAt = order.HandoverVerifiedAt.UTC().Format(time.RFC3339)
	}
	var cancelledAt any
	if order.CancelledAt != nil {
		cancelledAt = order.CancelledAt.UTC().Format(time.RFC3339)
	}

	response.OK(c, gin.H{
		"order_id":               order.ID,
		"invoice_number":         order.InvoiceNumber,
		"order_status":           order.OrderStatus,
		"escrow_status":          order.EscrowStatus,
		"escrow_payment_method":  order.EscrowPaymentMethod,
		"escrow_dp_percent":      order.EscrowDPPercent,
		"escrow_dp_amount":       order.EscrowDPAmount,
		"escrow_locked_amount":   order.EscrowLockedAmount,
		"escrow_ref_code":        order.EscrowRefCode,
		"distance_km":            order.DistanceKm,
		"fleet_type":             order.FleetType,
		"shipping_cost":          order.ShippingCost,
		"collection_hub":         order.CollectionHub,
		"handover_otp":           order.HandoverOTP,
		"handover_photo_url":     order.HandoverPhotoURL,
		"handover_verified_at":   verifiedAt,
		"cancel_reason":          order.CancelReason,
		"cancelled_at":           cancelledAt,
		"commodity":              order.Commodity,
		"commodity_slug":         order.CommoditySlug,
		"total_volume_kg":        order.TotalVolumeKg,
		"total_actual_weight_kg": order.TotalActualWeightKg,
		"agreed_price_per_kg":    order.AgreedPricePerKg,
		"market_price_per_kg":    marketPrice,
		"total_amount":           order.TotalAmount,
		"price_adjustment":       order.PriceAdjustment,
		"estimated_harvest_date": order.EstimatedHarvestDate.Format("2006-01-02"),
		"delivery_date":          order.DeliveryDate.Format("2006-01-02"),
		"delivery_slot":          order.DeliverySlot,
		"delivery_address":       order.DeliveryAddress,
		"delivery_address_label": order.DeliveryAddressLabel,
		"delivery_address_text":  order.DeliveryAddressText,
		"delivery_lat":           order.DeliveryLat,
		"delivery_lng":           order.DeliveryLng,
		"buyer_lat":              order.BuyerLat,
		"buyer_lng":              order.BuyerLng,
		"delivery_note":          order.DeliveryNote,
		"reviewed":               reviewed[order.ID],
		"arrival_freshness_days": order.ArrivalFreshnessDays,
		"origin_area":            order.OriginArea,
		"farmer_count":           order.FarmerCount,
		"allocations":            allocs,
		"repooling_history":      history,
		"complaints":             complaints,
	})
}

// PATCH /v1/farmer/allocations/:allocation_id/respond
func (h *Modul1Handler) RespondAllocation(c *gin.Context) {
	farmerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		Action            string  `json:"action" binding:"required,oneof=ACCEPT PARTIAL_OR_REJECT"`
		ConfirmedVolumeKg float64 `json:"confirmed_volume_kg"`
		Reason            string  `json:"reason"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	res, err := h.svc.RespondAllocation(c.Request.Context(), service.RespondAllocationInput{
		AllocationID:      c.Param("allocation_id"),
		FarmerID:          farmerID,
		Action:            req.Action,
		ConfirmedVolumeKg: req.ConfirmedVolumeKg,
		Reason:            req.Reason,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, res)
}

// POST /v1/orders/:order_id/handover
func (h *Modul1Handler) CompleteHandover(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		ActualDeliveries []service.ActualDeliveryInput `json:"actual_deliveries" binding:"required,min=1,dive"`
		HandoverPhotoURL string                        `json:"handover_photo_url"`
		HandoverOTP      string                        `json:"handover_otp"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	res, err := h.svc.CompleteHandover(c.Request.Context(), c.Param("order_id"), buyerID, req.ActualDeliveries, req.HandoverPhotoURL, req.HandoverOTP)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, res)
}

// POST /v1/buyer/orders/:order_id/cancel
func (h *Modul1Handler) CancelOrder(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		Reason string `json:"reason"`
	}
	_ = c.ShouldBindJSON(&req)

	order, err := h.svc.CancelOrder(c.Request.Context(), c.Param("order_id"), buyerID, req.Reason)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, gin.H{
		"order_id":      order.ID,
		"order_status":  order.OrderStatus,
		"escrow_status": order.EscrowStatus,
		"cancel_reason": order.CancelReason,
	})
}

// POST /v1/buyer/orders/:order_id/escrow/pay
func (h *Modul1Handler) PayEscrow(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		PaymentMethod string `json:"payment_method"`
		DPPercent     int    `json:"dp_percent"`
	}
	_ = c.ShouldBindJSON(&req)

	order, err := h.svc.PayEscrow(c.Request.Context(), c.Param("order_id"), buyerID, req.PaymentMethod, req.DPPercent)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, gin.H{
		"order_id":              order.ID,
		"escrow_status":         order.EscrowStatus,
		"escrow_payment_method": order.EscrowPaymentMethod,
		"escrow_dp_percent":     order.EscrowDPPercent,
		"escrow_dp_amount":      order.EscrowDPAmount,
		"escrow_locked_amount":  order.EscrowLockedAmount,
		"escrow_ref_code":       order.EscrowRefCode,
	})
}

// POST /v1/buyer/orders/:order_id/complaints
func (h *Modul1Handler) CreateOrderComplaint(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		Category    string  `json:"category" binding:"required"`
		DamagedKg   float64 `json:"damaged_kg" binding:"required,gt=0"`
		Description string  `json:"description" binding:"required,min=5"`
		PhotoURL    string  `json:"photo_url"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	cm, err := h.svc.CreateOrderComplaint(c.Request.Context(), service.CreateOrderComplaintInput{
		OrderID:     c.Param("order_id"),
		BuyerID:     buyerID,
		Category:    req.Category,
		DamagedKg:   req.DamagedKg,
		Description: req.Description,
		PhotoURL:    req.PhotoURL,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.Created(c, cm)
}

// GET /v1/farmer/whatsapp-logs
func (h *Modul1Handler) ListFarmerWhatsAppLogs(c *gin.Context) {
	farmerID := c.GetString(middleware.ContextUserIDKey)
	logs, err := h.svc.ListFarmerWhatsAppLogs(c.Request.Context(), farmerID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, logs)
}

// POST /v1/farmer/whatsapp-logs/:log_id/reply
func (h *Modul1Handler) ReplyWhatsAppLog(c *gin.Context) {
	farmerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		Action            string  `json:"action" binding:"required,oneof=ACCEPT PARTIAL_OR_REJECT"`
		ConfirmedVolumeKg float64 `json:"confirmed_volume_kg"`
		Reason            string  `json:"reason"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	res, err := h.svc.ReplyWhatsAppLog(c.Request.Context(), farmerID, c.Param("log_id"), req.Action, req.ConfirmedVolumeKg, req.Reason)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, res)
}

// GET /v1/buyer/orders/:order_id/export.csv
func (h *Modul1Handler) ExportOrderCSV(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	order, err := h.svc.GetBuyerOrder(c.Request.Context(), c.Param("order_id"), buyerID)
	if err != nil {
		handleServiceError(c, err)
		return
	}

	safeName := strings.NewReplacer("/", "-", " ", "_").Replace(order.InvoiceNumber)
	c.Header("Content-Type", "text/csv; charset=utf-8")
	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s.csv"`, safeName))
	c.Status(http.StatusOK)

	w := csv.NewWriter(c.Writer)
	_ = w.Write([]string{"invoice_number", "commodity", "farmer_alias", "allocated_kg", "actual_weight_kg", "share_percentage", "price_per_kg", "payout_amount", "status"})
	for _, a := range order.Allocations {
		alias := a.FarmerAlias
		if alias == "" {
			alias = "Petani (" + a.District + ")"
		}
		_ = w.Write([]string{
			order.InvoiceNumber,
			order.Commodity,
			alias,
			strconv.FormatFloat(a.AllocatedKg, 'f', 1, 64),
			strconv.FormatFloat(a.ActualWeightKg, 'f', 1, 64),
			strconv.FormatFloat(a.SharePercentage, 'f', 1, 64),
			strconv.FormatInt(order.AgreedPricePerKg, 10),
			strconv.FormatInt(a.PayoutAmount, 10),
			a.AllocationStatus,
		})
	}
	w.Flush()
}

func parsePagination(c *gin.Context) service.PaginationParams {
	page, _ := strconv.Atoi(c.Query("page"))
	limit, _ := strconv.Atoi(c.Query("limit"))
	return service.NormalizePagination(page, limit)
}

func handleServiceError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrMissingParameters):
		response.Fail(c, http.StatusBadRequest, "MISSING_PARAMETERS", err.Error())
	case errors.Is(err, service.ErrInvalidInput):
		response.Fail(c, http.StatusBadRequest, "INVALID_INPUT", err.Error())
	case errors.Is(err, service.ErrForbidden):
		response.Fail(c, http.StatusForbidden, "FORBIDDEN", err.Error())
	case errors.Is(err, service.ErrPackageExpired):
		response.Fail(c, http.StatusGone, "PACKAGE_EXPIRED", err.Error())
	case errors.Is(err, service.ErrInsufficientStock):
		response.Fail(c, http.StatusConflict, "INSUFFICIENT_STOCK", err.Error())
	case errors.Is(err, service.ErrNotFound):
		response.Fail(c, http.StatusNotFound, "NOT_FOUND", err.Error())
	case errors.Is(err, service.ErrConflict):
		response.Fail(c, http.StatusConflict, "CONFLICT", err.Error())
	default:
		response.Fail(c, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "terjadi kesalahan pada server")
	}
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if v != "" {
			return v
		}
	}
	return ""
}

var _ = model.StorageRoomTemp
