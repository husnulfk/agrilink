package router

import (
	"log/slog"
	"net/http"

	"agrilink/internal/config"
	"agrilink/internal/handler"
	"agrilink/internal/middleware"
	"agrilink/internal/response"

	"github.com/gin-gonic/gin"
)

// Dependencies groups handlers and runtime dependencies injected into the HTTP router.
type Dependencies struct {
	Config        *config.Config
	Logger        *slog.Logger
	HealthHandler *handler.HealthHandler
}

// New constructs and configures the Gin HTTP engine with middleware and versioned routes.
func New(deps Dependencies) *gin.Engine {
	if deps.Config.App.Env == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.New()
	r.Use(
		middleware.RequestID(),
		middleware.Recovery(deps.Logger),
		middleware.Logger(deps.Logger),
		middleware.CORS(deps.Config.CORS.AllowedOrigins),
	)

	// Operational health probes
	r.GET("/health/live", deps.HealthHandler.Live)
	r.GET("/health/ready", deps.HealthHandler.Ready)

	// Versioned API v1 routes
	v1 := r.Group("/api/v1")
	{
		v1.GET("/ping", func(c *gin.Context) {
			response.OK(c, "pong", gin.H{
				"service": deps.Config.App.Name,
				"version": "v1",
			})
		})
	}

	// Consistent 404 handler
	r.NoRoute(func(c *gin.Context) {
		response.Fail(c, http.StatusNotFound, "NOT_FOUND", "route not found", nil)
	})

	return r
}
