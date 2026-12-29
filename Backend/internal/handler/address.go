package handler

import (
	"net/http"

	"agrilink/internal/middleware"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// AddressHandler serves West Java region reference and buyer address CRUD endpoints.
type AddressHandler struct {
	svc *service.AddressService
}

func NewAddressHandler(svc *service.AddressService) *AddressHandler {
	return &AddressHandler{svc: svc}
}

// GET /v1/regions
func (h *AddressHandler) ListRegions(c *gin.Context) {
	response.OK(c, service.ListJabarRegions())
}

// GET /v1/buyer/addresses
func (h *AddressHandler) ListAddresses(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	items, err := h.svc.ListAddresses(c.Request.Context(), buyerID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, items)
}

// POST /v1/buyer/addresses
func (h *AddressHandler) CreateAddress(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		Label         string   `json:"label" binding:"required"`
		RecipientName string   `json:"recipient_name" binding:"required"`
		Phone         string   `json:"phone" binding:"required"`
		DistrictName  string   `json:"district_name" binding:"required"`
		CityName      string   `json:"city_name" binding:"required"`
		FullAddress   string   `json:"full_address" binding:"required"`
		Latitude      *float64 `json:"latitude"`
		Longitude     *float64 `json:"longitude"`
		IsDefault     *bool    `json:"is_default"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", "Semua kolom alamat wajib diisi.")
		return
	}

	addr, err := h.svc.CreateAddress(c.Request.Context(), buyerID, service.UpsertAddressInput{
		Label:         req.Label,
		RecipientName: req.RecipientName,
		Phone:         req.Phone,
		DistrictName:  req.DistrictName,
		CityName:      req.CityName,
		FullAddress:   req.FullAddress,
		Latitude:      req.Latitude,
		Longitude:     req.Longitude,
		IsDefault:     req.IsDefault,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.Created(c, addr)
}

// PATCH /v1/buyer/addresses/:id
func (h *AddressHandler) UpdateAddress(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		Label         string   `json:"label"`
		RecipientName string   `json:"recipient_name"`
		Phone         string   `json:"phone"`
		DistrictName  string   `json:"district_name"`
		CityName      string   `json:"city_name"`
		FullAddress   string   `json:"full_address"`
		Latitude      *float64 `json:"latitude"`
		Longitude     *float64 `json:"longitude"`
		IsDefault     *bool    `json:"is_default"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	addr, err := h.svc.UpdateAddress(c.Request.Context(), buyerID, c.Param("id"), service.UpsertAddressInput{
		Label:         req.Label,
		RecipientName: req.RecipientName,
		Phone:         req.Phone,
		DistrictName:  req.DistrictName,
		CityName:      req.CityName,
		FullAddress:   req.FullAddress,
		Latitude:      req.Latitude,
		Longitude:     req.Longitude,
		IsDefault:     req.IsDefault,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, addr)
}

// DELETE /v1/buyer/addresses/:id
func (h *AddressHandler) DeleteAddress(c *gin.Context) {
	buyerID := c.GetString(middleware.ContextUserIDKey)
	if err := h.svc.DeleteAddress(c.Request.Context(), buyerID, c.Param("id")); err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, gin.H{"deleted": true})
}
