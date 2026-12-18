package handler

import (
	"net/http"
	"strings"
	"time"

	"agrilink/internal/middleware"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// ActivityHandler exposes audit logs and in-app notifications for authenticated FARMER and BUYER users.
type ActivityHandler struct {
	svc *service.ActivityService
}

func NewActivityHandler(svc *service.ActivityService) *ActivityHandler {
	return &ActivityHandler{svc: svc}
}

// GET /v1/audit-logs?page=1&limit=20&action=&entity_type=&entity_id=&from=YYYY-MM-DD&to=YYYY-MM-DD
func (h *ActivityHandler) ListAuditLogs(c *gin.Context) {
	actorID := c.GetString(middleware.ContextUserIDKey)
	if actorID == "" {
		response.Fail(c, http.StatusUnauthorized, "UNAUTHORIZED", "identitas pengguna tidak ditemukan pada token")
		return
	}

	filter := service.AuditLogFilter{
		Action:     c.Query("action"),
		EntityType: c.Query("entity_type"),
		EntityID:   c.Query("entity_id"),
	}

	if rawFrom := strings.TrimSpace(c.Query("from")); rawFrom != "" {
		t, err := time.ParseInLocation("2006-01-02", rawFrom, service.WIBZone)
		if err != nil {
			response.Fail(c, http.StatusBadRequest, "INVALID_DATE", "format from harus YYYY-MM-DD")
			return
		}
		utc := t.UTC()
		filter.From = &utc
	}
	if rawTo := strings.TrimSpace(c.Query("to")); rawTo != "" {
		t, err := time.ParseInLocation("2006-01-02", rawTo, service.WIBZone)
		if err != nil {
			response.Fail(c, http.StatusBadRequest, "INVALID_DATE", "format to harus YYYY-MM-DD")
			return
		}
		endExclusive := t.AddDate(0, 0, 1).UTC()
		filter.To = &endExclusive
	}

	p := parsePagination(c)
	items, total, err := h.svc.ListAuditLogs(c.Request.Context(), actorID, filter, p)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OKWithMeta(c, items, p.Page, p.Limit, total)
}

// GET /v1/notifications?page=1&limit=20&unread_only=false
func (h *ActivityHandler) ListNotifications(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	if userID == "" {
		response.Fail(c, http.StatusUnauthorized, "UNAUTHORIZED", "identitas pengguna tidak ditemukan pada token")
		return
	}

	unreadOnly := strings.EqualFold(strings.TrimSpace(c.Query("unread_only")), "true") || c.Query("unread_only") == "1"
	p := parsePagination(c)

	items, total, unreadCount, err := h.svc.ListNotifications(c.Request.Context(), userID, unreadOnly, p)
	if err != nil {
		handleServiceError(c, err)
		return
	}

	response.OKWithMeta(c, gin.H{
		"unread_count": unreadCount,
		"items":        items,
	}, p.Page, p.Limit, total)
}

// GET /v1/notifications/unread-count
func (h *ActivityHandler) UnreadCount(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	if userID == "" {
		response.Fail(c, http.StatusUnauthorized, "UNAUTHORIZED", "identitas pengguna tidak ditemukan pada token")
		return
	}

	count, err := h.svc.CountUnreadNotifications(c.Request.Context(), userID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, gin.H{"unread_count": count})
}

// PATCH /v1/notifications/:notification_id/read
func (h *ActivityHandler) MarkNotificationRead(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	if userID == "" {
		response.Fail(c, http.StatusUnauthorized, "UNAUTHORIZED", "identitas pengguna tidak ditemukan pada token")
		return
	}

	n, err := h.svc.MarkNotificationRead(c.Request.Context(), userID, c.Param("notification_id"))
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, n)
}

// PATCH /v1/notifications/read-all
func (h *ActivityHandler) MarkAllNotificationsRead(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	if userID == "" {
		response.Fail(c, http.StatusUnauthorized, "UNAUTHORIZED", "identitas pengguna tidak ditemukan pada token")
		return
	}

	updated, err := h.svc.MarkAllNotificationsRead(c.Request.Context(), userID)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, gin.H{"updated_count": updated})
}
