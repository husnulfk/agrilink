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
	Modul1Handler *handler.Modul1Handler
}

// New constructs and configures the Gin HTTP engine with middleware and versioned Modul 1 routes.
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

	// Single health check endpoint
	r.GET("/health", deps.HealthHandler.Check)

	// Versioned API v1 routes (API Contract v1.1 — Modul 1)
	if deps.Modul1Handler != nil {
		v1 := r.Group("/v1")
		{
			v1.POST("/farmer/stocks", deps.Modul1Handler.CreateFarmerStock)
			v1.GET("/farmer/stocks", deps.Modul1Handler.ListFarmerStocks)
			v1.GET("/farmer/allocations", deps.Modul1Handler.ListFarmerAllocations)
			v1.PATCH("/farmer/allocations/:allocation_id/respond", deps.Modul1Handler.RespondAllocation)

			v1.POST("/buyer/smart-pool-search", deps.Modul1Handler.SmartPoolSearch)
			v1.POST("/buyer/orders", deps.Modul1Handler.CheckoutOrder)
			v1.GET("/buyer/orders", deps.Modul1Handler.ListBuyerOrders)
			v1.GET("/buyer/orders/:order_id", deps.Modul1Handler.GetBuyerOrder)

			v1.POST("/orders/:order_id/handover", deps.Modul1Handler.CompleteHandover)
		}
	}

	r.NoRoute(func(c *gin.Context) {
		response.Fail(c, http.StatusNotFound, "NOT_FOUND", "route not found")
	})

	return r
}
