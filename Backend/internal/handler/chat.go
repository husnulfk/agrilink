package handler

import (
	"net/http"

	"agrilink/internal/middleware"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// ChatHandler serves live buyer-farmer messaging endpoints.
type ChatHandler struct {
	svc *service.ChatService
}

func NewChatHandler(svc *service.ChatService) *ChatHandler {
	return &ChatHandler{svc: svc}
}

// GET /v1/chats
func (h *ChatHandler) ListThreads(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	threads, err := h.svc.ListThreads(c.Request.Context(), userID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, threads)
}

// POST /v1/chats
func (h *ChatHandler) OpenOrCreateThread(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	role := c.GetString(middleware.ContextRoleKey)
	var req struct {
		StockID        string  `json:"stock_id"`
		OrderID        string  `json:"order_id"`
		FarmerID       string  `json:"farmer_id"`
		BuyerID        string  `json:"buyer_id"`
		QtyKg          float64 `json:"qty_kg"`
		InitialMessage string  `json:"initial_message"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	thread, err := h.svc.OpenOrCreateThread(c.Request.Context(), userID, role, service.OpenThreadInput{
		StockID:        req.StockID,
		OrderID:        req.OrderID,
		FarmerID:       req.FarmerID,
		BuyerID:        req.BuyerID,
		QtyKg:          req.QtyKg,
		InitialMessage: req.InitialMessage,
	})
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.Created(c, thread)
}

// GET /v1/chats/:thread_id/messages
func (h *ChatHandler) ListMessages(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	thread, err := h.svc.GetThreadWithMessages(c.Request.Context(), userID, c.Param("thread_id"))
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, thread)
}

// POST /v1/chats/:thread_id/messages
func (h *ChatHandler) SendMessage(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	role := c.GetString(middleware.ContextRoleKey)
	var req struct {
		Text string `json:"text" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_REQUEST", err.Error())
		return
	}

	msg, err := h.svc.SendMessage(c.Request.Context(), userID, role, c.Param("thread_id"), req.Text)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.Created(c, msg)
}
