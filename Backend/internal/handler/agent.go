package handler

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"time"

	"agrilink/internal/middleware"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// AgentHandler exposes the dual-engine Agentic AI endpoints:
// - GET  /v1/agent/models
// - POST /v1/agent/farmer-marketing (Alur A)
// - POST /v1/agent/buyer-sourcing   (Alur B)
type AgentHandler struct {
	svc *service.AgentService
}

func NewAgentHandler(svc *service.AgentService) *AgentHandler {
	return &AgentHandler{svc: svc}
}

// GET /v1/agent/models
func (h *AgentHandler) ListModels(c *gin.Context) {
	response.OK(c, h.svc.ListModels())
}

// POST /v1/agent/farmer-marketing
func (h *AgentHandler) FarmerMarketing(c *gin.Context) {
	var req struct {
		Provider      string  `json:"provider"`
		ThinkingMode  string  `json:"thinking_mode"`
		Commodity     string  `json:"commodity" binding:"required"`
		VolumeKg      float64 `json:"volume_kg"`
		HarvestDate   string  `json:"harvest_date"`
		Location      string  `json:"location"`
		QualityGrade  string  `json:"quality_grade"`
		StorageMethod string  `json:"storage_method"`
		Notes         string  `json:"notes"`
		FarmerName    string  `json:"farmer_name"`
		PhotoDataURL  string  `json:"photo_data_url"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	res, err := h.svc.RunFarmerMarketing(c.Request.Context(), service.FarmerMarketingInput{
		Provider:      req.Provider,
		ThinkingMode:  req.ThinkingMode,
		FarmerID:      c.GetString(middleware.ContextUserIDKey),
		FarmerName:    req.FarmerName,
		Commodity:     req.Commodity,
		VolumeKg:      req.VolumeKg,
		HarvestDate:   req.HarvestDate,
		Location:      req.Location,
		QualityGrade:  req.QualityGrade,
		StorageMethod: req.StorageMethod,
		Notes:         req.Notes,
		PhotoDataURL:  req.PhotoDataURL,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, res)
}

// POST /v1/agent/buyer-sourcing
func (h *AgentHandler) BuyerSourcing(c *gin.Context) {
	var req struct {
		Provider     string                         `json:"provider"`
		ThinkingMode string                         `json:"thinking_mode"`
		Prompt       string                         `json:"prompt"`
		Commodity    string                         `json:"commodity"`
		MinStockKg   float64                        `json:"min_stock_kg"`
		MaxPrice     int64                          `json:"max_price_per_kg"`
		Grade        string                         `json:"quality_grade"`
		Deadline     string                         `json:"deadline"`
		BuyerCity    string                         `json:"buyer_city"`
		BuyerLat     float64                        `json:"buyer_lat"`
		BuyerLng     float64                        `json:"buyer_lng"`
		History      []service.AgentChatTurn        `json:"history"`
		CurrentCart  []service.AgentCurrentCartItem `json:"current_cart"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	userID := c.GetString(middleware.ContextUserIDKey)
	if userID == "" && len(req.History) > 0 {
		response.Fail(
			c,
			http.StatusForbidden,
			"GUEST_AI_LIMIT_REACHED",
			"Batas 1x kirim pesan Asisten AI pada mode tanpa login sudah terpakai. Silakan masuk atau daftar akun AgriLink untuk melanjutkan percakapan.",
		)
		return
	}

	sessionKey := userID
	if sessionKey == "" {
		sessionKey = "guest:" + c.ClientIP()
	}
	res, err := h.svc.RunBuyerSourcing(c.Request.Context(), service.BuyerSourcingInput{
		Provider:     req.Provider,
		ThinkingMode: req.ThinkingMode,
		BuyerID:      userID,
		SessionKey:   sessionKey,
		BuyerCity:    req.BuyerCity,
		BuyerLat:     req.BuyerLat,
		BuyerLng:     req.BuyerLng,
		Prompt:       req.Prompt,
		Commodity:    req.Commodity,
		MinStockKg:   req.MinStockKg,
		MaxPrice:     req.MaxPrice,
		Grade:        req.Grade,
		Deadline:     req.Deadline,
		History:      req.History,
		CurrentCart:  req.CurrentCart,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, res)
}

// POST /v1/agent/buyer-sourcing/stream (Server-Sent Events for live real-time thinking & tool steps)
func (h *AgentHandler) BuyerSourcingStream(c *gin.Context) {
	var req struct {
		Provider     string                         `json:"provider"`
		ThinkingMode string                         `json:"thinking_mode"`
		Prompt       string                         `json:"prompt"`
		Commodity    string                         `json:"commodity"`
		MinStockKg   float64                        `json:"min_stock_kg"`
		MaxPrice     int64                          `json:"max_price_per_kg"`
		Grade        string                         `json:"quality_grade"`
		Deadline     string                         `json:"deadline"`
		BuyerCity    string                         `json:"buyer_city"`
		BuyerLat     float64                        `json:"buyer_lat"`
		BuyerLng     float64                        `json:"buyer_lng"`
		History      []service.AgentChatTurn        `json:"history"`
		CurrentCart  []service.AgentCurrentCartItem `json:"current_cart"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	userID := c.GetString(middleware.ContextUserIDKey)
	if userID == "" && len(req.History) > 0 {
		response.Fail(
			c,
			http.StatusForbidden,
			"GUEST_AI_LIMIT_REACHED",
			"Batas 1x kirim pesan Asisten AI pada mode tanpa login sudah terpakai. Silakan masuk atau daftar akun AgriLink untuk melanjutkan percakapan.",
		)
		return
	}

	c.Header("Content-Type", "text/event-stream; charset=utf-8")
	c.Header("Cache-Control", "no-cache, no-transform")
	c.Header("Connection", "keep-alive")
	c.Header("X-Accel-Buffering", "no")
	_ = http.NewResponseController(c.Writer).SetWriteDeadline(time.Now().Add(95 * time.Second))
	c.Status(http.StatusOK)

	flusher, _ := c.Writer.(http.Flusher)
	var writeMu sync.Mutex
	var lastStep string

	writeEvent := func(event string, payload any) {
		raw, err := json.Marshal(payload)
		if err != nil {
			return
		}
		writeMu.Lock()
		defer writeMu.Unlock()
		_, _ = fmt.Fprintf(c.Writer, "event: %s\ndata: %s\n\n", event, raw)
		if flusher != nil {
			flusher.Flush()
		}
	}

	ctx := service.WithAgentStepCallback(c.Request.Context(), func(step string) {
		writeMu.Lock()
		dup := step == lastStep
		if !dup {
			lastStep = step
		}
		writeMu.Unlock()
		if dup {
			return
		}
		writeEvent("step", map[string]string{"step": step})
	})

	streamSessionKey := userID
	if streamSessionKey == "" {
		streamSessionKey = "guest:" + c.ClientIP()
	}
	res, err := h.svc.RunBuyerSourcing(ctx, service.BuyerSourcingInput{
		Provider:     req.Provider,
		ThinkingMode: req.ThinkingMode,
		BuyerID:      userID,
		SessionKey:   streamSessionKey,
		BuyerCity:    req.BuyerCity,
		BuyerLat:     req.BuyerLat,
		BuyerLng:     req.BuyerLng,
		Prompt:       req.Prompt,
		Commodity:    req.Commodity,
		MinStockKg:   req.MinStockKg,
		MaxPrice:     req.MaxPrice,
		Grade:        req.Grade,
		Deadline:     req.Deadline,
		History:      req.History,
		CurrentCart:  req.CurrentCart,
	})
	if err != nil {
		writeEvent("error", map[string]string{"message": err.Error()})
		return
	}

	writeEvent("done", map[string]any{
		"success": true,
		"data":    res,
	})
}

// POST /v1/agent/farmer-assistant
func (h *AgentHandler) FarmerAssistant(c *gin.Context) {
	var req struct {
		Provider     string                  `json:"provider"`
		ThinkingMode string                  `json:"thinking_mode"`
		Prompt       string                  `json:"prompt" binding:"required"`
		Location     string                  `json:"location"`
		FarmerName   string                  `json:"farmer_name"`
		PhotoDataURL string                  `json:"photo_data_url"`
		History      []service.AgentChatTurn `json:"history"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}
	res, err := h.svc.RunFarmerAssistant(c.Request.Context(), service.FarmerAssistantInput{
		Provider:     req.Provider,
		ThinkingMode: req.ThinkingMode,
		FarmerID:     c.GetString(middleware.ContextUserIDKey),
		SessionKey:   c.GetString(middleware.ContextUserIDKey),
		FarmerName:   req.FarmerName,
		Location:     req.Location,
		Prompt:       req.Prompt,
		History:      req.History,
		PhotoDataURL: req.PhotoDataURL,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, res)
}

// POST /v1/agent/farmer-assistant/stream
func (h *AgentHandler) FarmerAssistantStream(c *gin.Context) {
	var req struct {
		Provider     string                  `json:"provider"`
		ThinkingMode string                  `json:"thinking_mode"`
		Prompt       string                  `json:"prompt" binding:"required"`
		Location     string                  `json:"location"`
		FarmerName   string                  `json:"farmer_name"`
		PhotoDataURL string                  `json:"photo_data_url"`
		History      []service.AgentChatTurn `json:"history"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	c.Header("Content-Type", "text/event-stream; charset=utf-8")
	c.Header("Cache-Control", "no-cache, no-transform")
	c.Header("Connection", "keep-alive")
	c.Header("X-Accel-Buffering", "no")
	_ = http.NewResponseController(c.Writer).SetWriteDeadline(time.Now().Add(95 * time.Second))
	c.Status(http.StatusOK)

	flusher, _ := c.Writer.(http.Flusher)
	var writeMu sync.Mutex
	var lastStep string

	writeEvent := func(event string, payload any) {
		raw, err := json.Marshal(payload)
		if err != nil {
			return
		}
		writeMu.Lock()
		defer writeMu.Unlock()
		_, _ = fmt.Fprintf(c.Writer, "event: %s\ndata: %s\n\n", event, raw)
		if flusher != nil {
			flusher.Flush()
		}
	}

	ctx := service.WithAgentStepCallback(c.Request.Context(), func(step string) {
		writeMu.Lock()
		dup := step == lastStep
		if !dup {
			lastStep = step
		}
		writeMu.Unlock()
		if dup {
			return
		}
		writeEvent("step", map[string]string{"step": step})
	})

	res, err := h.svc.RunFarmerAssistant(ctx, service.FarmerAssistantInput{
		Provider:     req.Provider,
		ThinkingMode: req.ThinkingMode,
		FarmerID:     c.GetString(middleware.ContextUserIDKey),
		SessionKey:   c.GetString(middleware.ContextUserIDKey),
		FarmerName:   req.FarmerName,
		Location:     req.Location,
		Prompt:       req.Prompt,
		History:      req.History,
		PhotoDataURL: req.PhotoDataURL,
	})
	if err != nil {
		writeEvent("error", map[string]string{"message": err.Error()})
		return
	}
	writeEvent("done", map[string]any{"success": true, "data": res})
}

// GET /v1/agent/session
func (h *AgentHandler) GetSession(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	res, err := h.svc.GetChatSession(c.Request.Context(), userID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, res)
}

// PUT /v1/agent/session
func (h *AgentHandler) SaveSession(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	var req struct {
		Provider     string            `json:"provider"`
		ThinkingMode string            `json:"thinking_mode"`
		Messages     []json.RawMessage `json:"messages"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}
	res, err := h.svc.SaveChatSession(c.Request.Context(), userID, req.Provider, req.ThinkingMode, req.Messages)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, res)
}

// DELETE /v1/agent/session
func (h *AgentHandler) ResetSession(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	if err := h.svc.ResetChatSession(c.Request.Context(), userID); err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, gin.H{"deleted": true})
}
