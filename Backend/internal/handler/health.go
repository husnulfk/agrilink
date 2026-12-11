package handler

import (
	"context"
	"net/http"
	"time"

	"agrilink/internal/response"

	"github.com/gin-gonic/gin"
)

// DBPinger abstracts database readiness verification for testability.
type DBPinger func(ctx context.Context) error

// HealthHandler exposes the single service health check endpoint.
type HealthHandler struct {
	appName string
	pingDB  DBPinger
}

func NewHealthHandler(appName string, pingDB DBPinger) *HealthHandler {
	return &HealthHandler{
		appName: appName,
		pingDB:  pingDB,
	}
}

// Check verifies process liveness and database connectivity.
func (h *HealthHandler) Check(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 3*time.Second)
	defer cancel()

	if h.pingDB != nil {
		if err := h.pingDB(ctx); err != nil {
			response.Fail(c, http.StatusServiceUnavailable, "SERVICE_UNAVAILABLE", "database is not ready")
			return
		}
	}

	response.OK(c, gin.H{
		"service":  h.appName,
		"status":   "up",
		"database": "up",
	})
}
