package handler

import (
	"errors"
	"net/http"
	"time"

	"agrilink/internal/middleware"
	"agrilink/internal/model"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// Modul1Handler serves all AgriLink Modul 1 REST endpoints per API Contract v1.1.
type Modul1Handler struct {
	svc *service.Modul1Service
}

func NewModul1Handler(svc *service.Modul1Service) *Modul1Handler {
	return &Modul1Handler{svc: svc}
}

// POST /v1/farmer/stocks
func (h *Modul1Handler) CreateFarmerStock(c *gin.Context) {
	var req struct {
		FarmerID          string  `json:"farmer_id"`
		Commodity         string  `json:"commodity" binding:"required"`
		EstimatedVolumeKg float64 `json:"estimated_volume_kg" binding:"required,gt=0"`
		HarvestDate       string  `json:"harvest_date" binding:"required"`
		StorageMethod     string  `json:"storage_method" binding:"required,oneof=ROOM_TEMP VENTILATED_SHADE COLD_STORAGE"`
		FarmLocation      struct {
			District string  `json:"district" binding:"required"`
			Regency  string  `json:"regency" binding:"required"`
			Lat      float64 `json:"lat" binding:"required"`
			Lng      float64 `json:"lng" binding:"required"`
		} `json:"farm_location" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	farmerID := firstNonEmpty(c.GetString(middleware.ContextUserIDKey), req.FarmerID, c.GetHeader("X-Farmer-ID"))
	if farmerID == "" {
		response.Fail(c, http.StatusBadRequest, "MISSING_FARMER_ID", "farmer_id wajib disertakan")
		return
	}
	harvestDate, err := time.Parse("2006-01-02", req.HarvestDate)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_DATE", "format harvest_date harus YYYY-MM-DD")
		return
	}

	stock, err := h.svc.CreateFarmerStock(c.Request.Context(), service.CreateStockInput{
		FarmerID:          farmerID,
		Commodity:         req.Commodity,
		EstimatedVolumeKg: req.EstimatedVolumeKg,
		HarvestDate:       harvestDate,
		StorageMethod:     req.StorageMethod,
		District:          req.FarmLocation.District,
		Regency:           req.FarmLocation.Regency,
		Lat:               req.FarmLocation.Lat,
		Lng:               req.FarmLocation.Lng,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}

	response.Created(c, gin.H{
		"stock_id":            stock.ID,
		"commodity":           stock.Commodity,
		"available_volume_kg": stock.AvailableVolumeKg,
		"harvest_date":        stock.HarvestDate.Format("2006-01-02"),
		"base_shelf_life_days": stock.BaseShelfLifeDays,
		"pool_status":         stock.PoolStatus,
	})
}

// GET /v1/farmer/stocks
func (h *Modul1Handler) ListFarmerStocks(c *gin.Context) {
	farmerID := firstNonEmpty(c.GetString(middleware.ContextUserIDKey), c.Query("farmer_id"), c.GetHeader("X-Farmer-ID"))
	stocks, err := h.svc.ListFarmerStocks(c.Request.Context(), farmerID)
	if err != nil {
		handleServiceError(c, err)
		return
	}

	out := make([]gin.H, 0, len(stocks))
	for _, st := range stocks {
		out = append(out, gin.H{
			"stock_id":            st.ID,
			"commodity":           st.Commodity,
			"estimated_volume_kg": st.EstimatedVolumeKg,
			"allocated_volume_kg": st.AllocatedVolumeKg,
			"available_volume_kg": st.AvailableVolumeKg,
			"harvest_date":        st.HarvestDate.Format("2006-01-02"),
			"storage_method":      st.StorageMethod,
			"pool_status":         st.PoolStatus,
		})
	}
	response.OK(c, out)
}

// GET /v1/farmer/allocations
func (h *Modul1Handler) ListFarmerAllocations(c *gin.Context) {
	farmerID := firstNonEmpty(c.GetString(middleware.ContextUserIDKey), c.Query("farmer_id"), c.GetHeader("X-Farmer-ID"))
	if farmerID == "" {
		response.Fail(c, http.StatusBadRequest, "MISSING_FARMER_ID", "farmer_id wajib disertakan untuk menjaga privasi kuota antar-petani")
		return
	}
	allocs, err := h.svc.ListFarmerAllocations(c.Request.Context(), farmerID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, allocs)
}

// POST /v1/buyer/smart-pool-search
func (h *Modul1Handler) SmartPoolSearch(c *gin.Context) {
	var req struct {
		BuyerID          string `json:"buyer_id"`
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
	buyerID := firstNonEmpty(c.GetString(middleware.ContextUserIDKey), req.BuyerID, c.GetHeader("X-Buyer-ID"))
	if buyerID == "" {
		response.Fail(c, http.StatusBadRequest, "MISSING_BUYER_ID", "buyer_id wajib disertakan")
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
func (h *Modul1Handler) CheckoutOrder(c *gin.Context) {
	var req struct {
		BuyerID          string `json:"buyer_id"`
		PackageID        string `json:"package_id" binding:"required"`
		AgreedPricePerKg int64  `json:"agreed_price_per_kg" binding:"required,gt=0"`
		DeliveryDate     string `json:"delivery_date"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}
	buyerID := firstNonEmpty(c.GetString(middleware.ContextUserIDKey), req.BuyerID, c.GetHeader("X-Buyer-ID"))
	if buyerID == "" {
		response.Fail(c, http.StatusBadRequest, "MISSING_BUYER_ID", "buyer_id wajib disertakan")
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
		BuyerID:          buyerID,
		PackageID:        req.PackageID,
		AgreedPricePerKg: req.AgreedPricePerKg,
		DeliveryDate:     deliveryDate,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}

	response.Created(c, gin.H{
		"order_id":        order.ID,
		"order_status":    order.OrderStatus,
		"total_volume_kg": order.TotalVolumeKg,
		"total_amount":    order.TotalAmount,
	})
}

// GET /v1/buyer/orders
func (h *Modul1Handler) ListBuyerOrders(c *gin.Context) {
	buyerID := firstNonEmpty(c.GetString(middleware.ContextUserIDKey), c.Query("buyer_id"), c.GetHeader("X-Buyer-ID"))
	orders, err := h.svc.ListBuyerOrders(c.Request.Context(), buyerID)
	if err != nil {
		handleServiceError(c, err)
		return
	}

	out := make([]gin.H, 0, len(orders))
	for _, o := range orders {
		out = append(out, gin.H{
			"order_id":            o.ID,
			"invoice_number":      o.InvoiceNumber,
			"commodity":           o.Commodity,
			"origin_area":         o.OriginArea,
			"farmer_count":        o.FarmerCount,
			"total_volume_kg":     o.TotalVolumeKg,
			"agreed_price_per_kg": o.AgreedPricePerKg,
			"total_amount":        o.TotalAmount,
			"delivery_date":       o.DeliveryDate.Format("2006-01-02"),
			"order_status":        o.OrderStatus,
			"created_at":          o.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	response.OK(c, out)
}

// GET /v1/buyer/orders/:order_id
func (h *Modul1Handler) GetBuyerOrder(c *gin.Context) {
	order, err := h.svc.GetBuyerOrder(c.Request.Context(), c.Param("order_id"))
	if err != nil {
		handleServiceError(c, err)
		return
	}

	history := make([]gin.H, 0, len(order.RepoolingEvents))
	for _, ev := range order.RepoolingEvents {
		history = append(history, gin.H{
			"timestamp": ev.CreatedAt.UTC().Format(time.RFC3339),
			"note":      ev.Note,
		})
	}

	response.OK(c, gin.H{
		"order_id":               order.ID,
		"invoice_number":         order.InvoiceNumber,
		"order_status":           order.OrderStatus,
		"commodity":              order.Commodity,
		"total_volume_kg":        order.TotalVolumeKg,
		"agreed_price_per_kg":    order.AgreedPricePerKg,
		"total_amount":           order.TotalAmount,
		"estimated_harvest_date": order.EstimatedHarvestDate.Format("2006-01-02"),
		"delivery_date":          order.DeliveryDate.Format("2006-01-02"),
		"arrival_freshness_days": order.ArrivalFreshnessDays,
		"origin_area":            order.OriginArea,
		"farmer_count":           order.FarmerCount,
		"repooling_history":      history,
	})
}

// PATCH /v1/farmer/allocations/:allocation_id/respond
func (h *Modul1Handler) RespondAllocation(c *gin.Context) {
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
	var req struct {
		ActualDeliveries []service.ActualDeliveryInput `json:"actual_deliveries" binding:"required,min=1,dive"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	res, err := h.svc.CompleteHandover(c.Request.Context(), c.Param("order_id"), req.ActualDeliveries)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, res)
}

func handleServiceError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrMissingParameters):
		response.Fail(c, http.StatusBadRequest, "MISSING_PARAMETERS", err.Error())
	case errors.Is(err, service.ErrInvalidInput):
		response.Fail(c, http.StatusBadRequest, "INVALID_INPUT", err.Error())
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

// Ensure model import stays linked to storage constants if needed by validation docs.
var _ = model.StorageRoomTemp
