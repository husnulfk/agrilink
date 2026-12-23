package handler

import (
	"errors"
	"net/http"

	"agrilink/internal/middleware"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// AuthHandler exposes sign-up, sign-in, token refresh, and profile endpoints for FARMER and BUYER roles.
type AuthHandler struct {
	svc *service.AuthService
}

func NewAuthHandler(svc *service.AuthService) *AuthHandler {
	return &AuthHandler{svc: svc}
}

// POST /v1/auth/signup
func (h *AuthHandler) SignUp(c *gin.Context) {
	var req struct {
		Name     string  `json:"name" binding:"required,min=2"`
		Email    string  `json:"email" binding:"required,email"`
		Phone    string  `json:"phone"`
		Password string  `json:"password" binding:"required,min=8"`
		Role     string  `json:"role" binding:"required,oneof=FARMER BUYER"`
		District string  `json:"district"`
		Regency  string  `json:"regency"`
		Lat      float64 `json:"lat"`
		Lng      float64 `json:"lng"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	res, err := h.svc.SignUp(c.Request.Context(), service.SignUpInput{
		Name:     req.Name,
		Email:    req.Email,
		Phone:    req.Phone,
		Password: req.Password,
		Role:     req.Role,
		District: req.District,
		Regency:  req.Regency,
		Lat:      req.Lat,
		Lng:      req.Lng,
	})
	if err != nil {
		handleAuthError(c, err)
		return
	}
	response.Created(c, res)
}

// POST /v1/auth/signin
func (h *AuthHandler) SignIn(c *gin.Context) {
	var req struct {
		Email    string `json:"email" binding:"required,email"`
		Password string `json:"password" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	res, err := h.svc.SignIn(c.Request.Context(), req.Email, req.Password)
	if err != nil {
		handleAuthError(c, err)
		return
	}
	response.OK(c, res)
}

// POST /v1/auth/refresh
func (h *AuthHandler) Refresh(c *gin.Context) {
	var req struct {
		RefreshToken string `json:"refresh_token" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	res, err := h.svc.Refresh(c.Request.Context(), req.RefreshToken)
	if err != nil {
		handleAuthError(c, err)
		return
	}
	response.OK(c, res)
}

// POST /v1/auth/forgot-password
func (h *AuthHandler) ForgotPassword(c *gin.Context) {
	var req struct {
		Email string `json:"email" binding:"required,email"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}
	if err := h.svc.RequestPasswordReset(c.Request.Context(), req.Email); err != nil {
		handleAuthError(c, err)
		return
	}
	response.OK(c, gin.H{
		"message": "Permintaan pemulihan kata sandi tercatat. Cek email terdaftar Anda untuk instruksi selanjutnya.",
	})
}

// GET /v1/auth/me
func (h *AuthHandler) Me(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	user, err := h.svc.GetUserByID(c.Request.Context(), userID)
	if err != nil {
		handleAuthError(c, err)
		return
	}
	response.OK(c, user)
}

// PATCH /v1/auth/me
func (h *AuthHandler) UpdateMe(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		Name                  *string  `json:"name"`
		Phone                 *string  `json:"phone"`
		District              *string  `json:"district"`
		Regency               *string  `json:"regency"`
		Lat                   *float64 `json:"lat"`
		Lng                   *float64 `json:"lng"`
		PreferredDeliverySlot  *string  `json:"preferred_delivery_slot"`
		DefaultDeliveryAddress *string  `json:"default_delivery_address"`
		DefaultDeliveryNote    *string  `json:"default_delivery_note"`
		BankAccount            *string  `json:"bank_account"`
		Bio                    *string  `json:"bio"`
		ResponseTime          *string  `json:"response_time"`
		HarvestWindow         *string  `json:"harvest_window"`
		Facility              *string  `json:"facility"`
		AvatarURL             *string  `json:"avatar_url"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}
	user, err := h.svc.UpdateProfile(c.Request.Context(), userID, service.UpdateProfileInput{
		Name:                  req.Name,
		Phone:                 req.Phone,
		District:              req.District,
		Regency:               req.Regency,
		Lat:                   req.Lat,
		Lng:                   req.Lng,
		PreferredDeliverySlot:  req.PreferredDeliverySlot,
		DefaultDeliveryAddress: req.DefaultDeliveryAddress,
		DefaultDeliveryNote:    req.DefaultDeliveryNote,
		BankAccount:            req.BankAccount,
		Bio:                    req.Bio,
		ResponseTime:          req.ResponseTime,
		HarvestWindow:         req.HarvestWindow,
		Facility:              req.Facility,
		AvatarURL:             req.AvatarURL,
	})
	if err != nil {
		handleAuthError(c, err)
		return
	}
	response.OK(c, user)
}

func handleAuthError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrEmailExists):
		response.Fail(c, http.StatusConflict, "EMAIL_ALREADY_EXISTS", err.Error())
	case errors.Is(err, service.ErrInvalidCredentials):
		response.Fail(c, http.StatusUnauthorized, "INVALID_CREDENTIALS", err.Error())
	case errors.Is(err, service.ErrInvalidToken):
		response.Fail(c, http.StatusUnauthorized, "INVALID_TOKEN", err.Error())
	case errors.Is(err, service.ErrInvalidInput):
		response.Fail(c, http.StatusBadRequest, "INVALID_INPUT", err.Error())
	case errors.Is(err, service.ErrNotFound):
		response.Fail(c, http.StatusNotFound, "NOT_FOUND", err.Error())
	default:
		response.Fail(c, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "terjadi kesalahan pada server")
	}
}
