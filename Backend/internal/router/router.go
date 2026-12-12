package router

import (
	"log/slog"
	"net/http"

	"agrilink/internal/config"
	"agrilink/internal/handler"
	"agrilink/internal/middleware"
	"agrilink/internal/model"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// Dependencies groups handlers and runtime dependencies injected into the HTTP router.
type Dependencies struct {
	Config             *config.Config
	Logger             *slog.Logger
	TokenManager       *service.TokenManager
	HealthHandler      *handler.HealthHandler
	AuthHandler        *handler.AuthHandler
	Modul1Handler      *handler.Modul1Handler
	MarketPriceHandler *handler.MarketPriceHandler
}

// New constructs and configures the Gin HTTP engine with middleware, auth, and versioned Modul 1 routes.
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

	v1 := r.Group("/v1")

	// Auth routes (public sign-up/sign-in/refresh + authenticated profile)
	if deps.AuthHandler != nil {
		auth := v1.Group("/auth")
		auth.POST("/signup", deps.AuthHandler.SignUp)
		auth.POST("/signin", deps.AuthHandler.SignIn)
		auth.POST("/refresh", deps.AuthHandler.Refresh)
		if deps.TokenManager != nil {
			auth.GET("/me", middleware.RequireAuth(deps.TokenManager), deps.AuthHandler.Me)
		}
	}

	// Versioned API v1 Modul 1 routes protected by JWT + RBAC
	if deps.Modul1Handler != nil {
		farmer := v1.Group("/farmer")
		buyer := v1.Group("/buyer")
		orders := v1.Group("/orders")
		if deps.TokenManager != nil {
			authMW := middleware.RequireAuth(deps.TokenManager)
			farmer.Use(authMW, middleware.RequireRole(model.RoleFarmer))
			buyer.Use(authMW, middleware.RequireRole(model.RoleBuyer))
			orders.Use(authMW, middleware.RequireRole(model.RoleBuyer, model.RoleFarmer))
		}

		farmer.POST("/stocks", deps.Modul1Handler.CreateFarmerStock)
		farmer.GET("/stocks", deps.Modul1Handler.ListFarmerStocks)
		farmer.GET("/allocations", deps.Modul1Handler.ListFarmerAllocations)
		farmer.PATCH("/allocations/:allocation_id/respond", deps.Modul1Handler.RespondAllocation)

		buyer.POST("/smart-pool-search", deps.Modul1Handler.SmartPoolSearch)
		buyer.POST("/orders", deps.Modul1Handler.CheckoutOrder)
		buyer.GET("/orders", deps.Modul1Handler.ListBuyerOrders)
		buyer.GET("/orders/:order_id", deps.Modul1Handler.GetBuyerOrder)

		orders.POST("/:order_id/handover", deps.Modul1Handler.CompleteHandover)
	}

	// Modul 2: Price Benchmark (Open Data Jabar / Bapanas / SILINDA) — public read-only reference
	if deps.MarketPriceHandler != nil {
		mp := v1.Group("/market-prices")
		mp.GET("/benchmark", deps.MarketPriceHandler.GetBenchmark)
		mp.GET("/benchmarks", deps.MarketPriceHandler.ListBenchmarks)
	}

	r.NoRoute(func(c *gin.Context) {
		response.Fail(c, http.StatusNotFound, "NOT_FOUND", "route not found")
	})

	return r
}
