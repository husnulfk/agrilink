package handler

import (
	"errors"
	"net/http"
	"time"

	"agrilink/internal/middleware"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// CartHandler serves buyer cart CRUD, cart checkout, and direct single-product checkout endpoints.
type CartHandler struct {
	svc *service.CartService
}

func NewCartHandler(svc *service.CartService) *CartHandler {
	return &CartHandler{svc: svc}
}

// GET /v1/buyer/cart
func (h *CartHandler) GetCart(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	res, err := h.svc.GetCart(c.Request.Context(), buyerID)
	if err != nil {
		handleCartError(c, err)
		return
	}
	response.OK(c, res)
}

// POST /v1/buyer/cart/items
func (h *CartHandler) AddItem(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		StockID       string  `json:"stock_id" binding:"required"`
		QuantityKg    float64 `json:"quantity_kg" binding:"required,gt=0"`
		BidPricePerKg int64   `json:"bid_price_per_kg"`
		ReplaceQty    bool    `json:"replace_qty"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	item, err := h.svc.AddItemWithOptions(c.Request.Context(), buyerID, req.StockID, req.QuantityKg, req.BidPricePerKg, req.ReplaceQty)
	if err != nil {
		handleCartError(c, err)
		return
	}
	response.Created(c, item)
}

// PATCH /v1/buyer/cart/items/:item_id
func (h *CartHandler) UpdateItem(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		QuantityKg    float64 `json:"quantity_kg"`
		BidPricePerKg int64   `json:"bid_price_per_kg"`
		Checked       *bool   `json:"checked"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	item, err := h.svc.UpdateItem(c.Request.Context(), buyerID, c.Param("item_id"), req.QuantityKg, req.BidPricePerKg, req.Checked)
	if err != nil {
		handleCartError(c, err)
		return
	}
	response.OK(c, item)
}

// DELETE /v1/buyer/cart/items/:item_id
func (h *CartHandler) RemoveItem(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	if err := h.svc.RemoveItem(c.Request.Context(), buyerID, c.Param("item_id")); err != nil {
		handleCartError(c, err)
		return
	}
	response.OK(c, gin.H{"deleted": true})
}

// POST /v1/buyer/cart/checkout
func (h *CartHandler) CheckoutCart(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		ItemIDs         []string `json:"item_ids"`
		DeliveryDate    string   `json:"delivery_date"`
		DeliverySlot         string   `json:"delivery_slot"`
		DeliveryAddress      string   `json:"delivery_address"`
		DeliveryAddressLabel string   `json:"delivery_address_label"`
		DeliveryAddressText  string   `json:"delivery_address_text"`
		DeliveryNote         string   `json:"delivery_note"`
		BuyerArea       string   `json:"buyer_area"`
		BuyerLat        float64  `json:"buyer_lat"`
		BuyerLng        float64  `json:"buyer_lng"`
		PaymentMethod   string   `json:"payment_method"`
		DPPercent       int      `json:"dp_percent"`
	}
	if err := c.ShouldBindJSON(&req); err != nil && err.Error() != "EOF" {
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

	res, err := h.svc.CheckoutCart(c.Request.Context(), service.CheckoutCartInput{
		BuyerID:         buyerID,
		ItemIDs:         req.ItemIDs,
		DeliveryDate:    deliveryDate,
		DeliverySlot:         req.DeliverySlot,
		DeliveryAddress:      req.DeliveryAddress,
		DeliveryAddressLabel: req.DeliveryAddressLabel,
		DeliveryAddressText:  req.DeliveryAddressText,
		DeliveryNote:         req.DeliveryNote,
		BuyerArea:       req.BuyerArea,
		BuyerLat:        req.BuyerLat,
		BuyerLng:        req.BuyerLng,
		PaymentMethod:   req.PaymentMethod,
		DPPercent:       req.DPPercent,
	})
	if err != nil {
		handleCartError(c, err)
		return
	}
	response.Created(c, res)
}

// POST /v1/buyer/orders/direct
func (h *CartHandler) DirectCheckout(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		StockID         string  `json:"stock_id" binding:"required"`
		QuantityKg      float64 `json:"quantity_kg" binding:"required,gt=0"`
		BidPricePerKg   int64   `json:"bid_price_per_kg"`
		DeliveryDate    string  `json:"delivery_date"`
		DeliverySlot         string  `json:"delivery_slot"`
		DeliveryAddress      string  `json:"delivery_address"`
		DeliveryAddressLabel string  `json:"delivery_address_label"`
		DeliveryAddressText  string  `json:"delivery_address_text"`
		DeliveryNote         string  `json:"delivery_note"`
		BuyerArea       string  `json:"buyer_area"`
		BuyerLat        float64 `json:"buyer_lat"`
		BuyerLng        float64 `json:"buyer_lng"`
		PaymentMethod   string  `json:"payment_method"`
		DPPercent       int     `json:"dp_percent"`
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

	order, err := h.svc.DirectCheckout(c.Request.Context(), service.DirectCheckoutInput{
		BuyerID:         buyerID,
		StockID:         req.StockID,
		QuantityKg:      req.QuantityKg,
		BidPricePerKg:   req.BidPricePerKg,
		DeliveryDate:    deliveryDate,
		DeliverySlot:         req.DeliverySlot,
		DeliveryAddress:      req.DeliveryAddress,
		DeliveryAddressLabel: req.DeliveryAddressLabel,
		DeliveryAddressText:  req.DeliveryAddressText,
		DeliveryNote:         req.DeliveryNote,
		BuyerArea:       req.BuyerArea,
		BuyerLat:        req.BuyerLat,
		BuyerLng:        req.BuyerLng,
		PaymentMethod:   req.PaymentMethod,
		DPPercent:       req.DPPercent,
		IdempotencyKey:  c.GetHeader("Idempotency-Key"),
	})
	if err != nil {
		handleCartError(c, err)
		return
	}
	response.Created(c, gin.H{
		"order_id":            order.ID,
		"invoice_number":      order.InvoiceNumber,
		"order_status":        order.OrderStatus,
		"total_volume_kg":     order.TotalVolumeKg,
		"agreed_price_per_kg": order.AgreedPricePerKg,
		"total_amount":        order.TotalAmount,
		"delivery_slot":         order.DeliverySlot,
		"delivery_address":      order.DeliveryAddress,
		"delivery_note":         order.DeliveryNote,
		"escrow_status":         order.EscrowStatus,
		"escrow_payment_method": order.EscrowPaymentMethod,
		"escrow_dp_percent":     order.EscrowDPPercent,
		"escrow_dp_amount":      order.EscrowDPAmount,
		"shipping_cost":         order.ShippingCost,
		"fleet_type":            order.FleetType,
		"collection_hub":        order.CollectionHub,
		"handover_otp":          order.HandoverOTP,
	})
}

func handleCartError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrPriceBelowFloor):
		response.Fail(c, http.StatusUnprocessableEntity, "PRICE_BELOW_FLOOR", err.Error())
	case errors.Is(err, service.ErrEmptyCart):
		response.Fail(c, http.StatusBadRequest, "EMPTY_CART", err.Error())
	default:
		handleServiceError(c, err)
	}
}
