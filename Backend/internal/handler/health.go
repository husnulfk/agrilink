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

// HealthHandler exposes liveness and readiness endpoints.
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

// Live reports whether the HTTP process is running.
func (h *HealthHandler) Live(c *gin.Context) {
	response.OK(c, "service is alive", gin.H{
		"service": h.appName,
		"status":  "up",
	})
}

// Ready verifies downstream dependencies (PostgreSQL) before serving traffic.
func (h *HealthHandler) Ready(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 3*time.Second)
	defer cancel()

	if h.pingDB != nil {
		if err := h.pingDB(ctx); err != nil {
			response.Fail(c, http.StatusServiceUnavailable, "SERVICE_UNAVAILABLE", "database is not ready", gin.H{
				"database": "down",
			})
			return
		}
	}

	response.OK(c, "service is ready", gin.H{
		"service":  h.appName,
		"status":   "ready",
		"database": "up",
	})
}
