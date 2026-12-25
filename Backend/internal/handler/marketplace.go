package handler

import (
	"net/http"
	"strconv"

	"agrilink/internal/middleware"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// MarketplaceHandler serves public catalog, product detail, farmer profiles, reviews, and FAQs.
type MarketplaceHandler struct {
	svc *service.MarketplaceService
}

func NewMarketplaceHandler(svc *service.MarketplaceService) *MarketplaceHandler {
	return &MarketplaceHandler{svc: svc}
}

// GET /v1/marketplace/products
func (h *MarketplaceHandler) ListProducts(c *gin.Context) {
	p := parsePagination(c)
	lat, _ := strconv.ParseFloat(c.Query("lat"), 64)
	lng, _ := strconv.ParseFloat(c.Query("lng"), 64)
	maxDist, _ := strconv.ParseFloat(c.Query("max_dist_km"), 64)

	items, total, suggestion, err := h.svc.ListProducts(c.Request.Context(), service.ProductFilter{
		Query:      c.Query("q"),
		Category:   c.Query("category"),
		Grade:      c.Query("grade"),
		Harvest:    c.Query("harvest"),
		PriceRange: c.Query("price_range"),
		MaxDistKm:  maxDist,
		Lat:        lat,
		Lng:        lng,
		Sort:       c.Query("sort"),
		FarmerID:   c.Query("farmer_id"),
		Pagination: p,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OKWithSearchMeta(c, items, p.Page, p.Limit, total, suggestion)
}

// GET /v1/marketplace/products/:stock_id
func (h *MarketplaceHandler) GetProductDetail(c *gin.Context) {
	lat, _ := strconv.ParseFloat(c.Query("lat"), 64)
	lng, _ := strconv.ParseFloat(c.Query("lng"), 64)

	detail, err := h.svc.GetProductDetail(c.Request.Context(), c.Param("stock_id"), lat, lng)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, detail)
}

// GET /v1/marketplace/products/:stock_id/reviews
func (h *MarketplaceHandler) ListProductReviews(c *gin.Context) {
	p := parsePagination(c)
	items, total, err := h.svc.ListProductReviews(c.Request.Context(), c.Param("stock_id"), p)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OKWithMeta(c, items, p.Page, p.Limit, total)
}

// POST /v1/buyer/reviews
func (h *MarketplaceHandler) CreateReview(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		StockID string `json:"stock_id"`
		OrderID string `json:"order_id"`
		Rating  int    `json:"rating" binding:"required,min=1,max=5"`
		Comment string `json:"comment" binding:"required,min=3"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}
	if req.StockID == "" && req.OrderID == "" {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", "stock_id atau order_id wajib disertakan")
		return
	}

	rev, err := h.svc.CreateReview(c.Request.Context(), service.CreateReviewInput{
		BuyerID: buyerID,
		StockID: req.StockID,
		OrderID: req.OrderID,
		Rating:  req.Rating,
		Comment: req.Comment,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.Created(c, rev)
}

// GET /v1/farmers/:farmer_id
func (h *MarketplaceHandler) GetFarmerProfile(c *gin.Context) {
	lat, _ := strconv.ParseFloat(c.Query("lat"), 64)
	lng, _ := strconv.ParseFloat(c.Query("lng"), 64)

	profile, err := h.svc.GetFarmerProfile(c.Request.Context(), c.Param("farmer_id"), lat, lng)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, profile)
}

// GET /v1/faqs
func (h *MarketplaceHandler) ListFAQs(c *gin.Context) {
	response.OK(c, h.svc.ListFAQs())
}
