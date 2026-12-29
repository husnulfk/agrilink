package router

import (
	"log/slog"
	"net/http"
	"time"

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
	ActivityHandler    *handler.ActivityHandler
	MarketplaceHandler *handler.MarketplaceHandler
	CartHandler        *handler.CartHandler
	ChatHandler        *handler.ChatHandler
	MediaHandler       *handler.MediaHandler
	AgentHandler       *handler.AgentHandler
	AddressHandler     *handler.AddressHandler
}

func cacheControl(value string) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", value)
		c.Next()
	}
}

// New constructs and configures the Gin HTTP engine with security headers, RBAC, and versioned routes.
func New(deps Dependencies) *gin.Engine {
	if deps.Config.App.Env == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.New()
	r.Use(
		middleware.RequestID(),
		middleware.Recovery(deps.Logger),
		middleware.Logger(deps.Logger),
		middleware.SecurityHeaders(),
		middleware.CORS(deps.Config.CORS.AllowedOrigins),
	)

	// Single health check endpoint
	r.GET("/health", deps.HealthHandler.Check)

	// Serve uploaded media files with long-lived immutable caching (avatars use ?v=timestamp cache-busters)
	if deps.Config.Media.UploadDir != "" {
		uploads := r.Group("/uploads")
		uploads.Use(cacheControl("public, max-age=31536000, immutable"))
		uploads.Static("/", deps.Config.Media.UploadDir)
	}

	publicRefCache := cacheControl("public, max-age=60, stale-while-revalidate=300")

	v1 := r.Group("/v1")

	// Auth routes with per-IP rate limiting (supports both /signup|/signin and /register|/login aliases)
	if deps.AuthHandler != nil {
		auth := v1.Group("/auth")
		auth.Use(middleware.RateLimit(30, time.Minute))
		auth.POST("/signup", deps.AuthHandler.SignUp)
		auth.POST("/register", deps.AuthHandler.SignUp)
		auth.POST("/signin", deps.AuthHandler.SignIn)
		auth.POST("/login", deps.AuthHandler.SignIn)
		auth.POST("/refresh", deps.AuthHandler.Refresh)
		auth.POST("/forgot-password", deps.AuthHandler.ForgotPassword)
		if deps.TokenManager != nil {
			auth.GET("/me", middleware.RequireAuth(deps.TokenManager), deps.AuthHandler.Me)
			auth.PATCH("/me", middleware.RequireAuth(deps.TokenManager), deps.AuthHandler.UpdateMe)
			if deps.MediaHandler != nil {
				auth.POST("/me/avatar", middleware.RequireAuth(deps.TokenManager), deps.MediaHandler.UploadAvatar)
				auth.DELETE("/me/avatar", middleware.RequireAuth(deps.TokenManager), deps.MediaHandler.DeleteAvatar)
			}
		}
	}

	// Authenticated compressed media uploads (handover scale photos, complaint photos, stock photos)
	if deps.MediaHandler != nil {
		media := v1.Group("/media")
		media.Use(middleware.RateLimit(30, time.Minute))
		if deps.TokenManager != nil {
			media.Use(middleware.RequireAuth(deps.TokenManager))
		}
		media.POST("/evidence", deps.MediaHandler.UploadEvidence)
	}

	// Versioned API v1 Modul 1 routes protected by strict JWT + RBAC
	if deps.Modul1Handler != nil {
		// Public master commodity catalog for frontend dropdowns (Audit 3.2)
		v1.GET("/commodities", publicRefCache, deps.Modul1Handler.ListCommodities)

		farmer := v1.Group("/farmer")
		buyer := v1.Group("/buyer")
		orders := v1.Group("/orders")
		if deps.TokenManager != nil {
			authMW := middleware.RequireAuth(deps.TokenManager)
			farmer.Use(authMW, middleware.RequireRole(model.RoleFarmer))
			buyer.Use(authMW, middleware.RequireRole(model.RoleBuyer))
			// Audit 1.3: Explicitly restrict /handover to BUYER role
			orders.Use(authMW, middleware.RequireRole(model.RoleBuyer))
		}

		farmer.GET("/dashboard", deps.Modul1Handler.GetFarmerDashboard)
		farmer.GET("/payouts", deps.Modul1Handler.GetFarmerPayouts)
		farmer.PATCH("/bank-account", deps.Modul1Handler.UpdateFarmerBankAccount)
		farmer.POST("/stocks", deps.Modul1Handler.CreateFarmerStock)
		farmer.GET("/stocks", deps.Modul1Handler.ListFarmerStocks)
		farmer.PATCH("/stocks/:stock_id", deps.Modul1Handler.UpdateFarmerStock)
		farmer.DELETE("/stocks/:stock_id", deps.Modul1Handler.DeleteFarmerStock)
		farmer.GET("/allocations", deps.Modul1Handler.ListFarmerAllocations)
		farmer.PATCH("/allocations/:allocation_id/respond", deps.Modul1Handler.RespondAllocation)
		farmer.GET("/whatsapp-logs", deps.Modul1Handler.ListFarmerWhatsAppLogs)
		farmer.POST("/whatsapp-logs/:log_id/reply", deps.Modul1Handler.ReplyWhatsAppLog)

		buyer.POST("/smart-pool-search", deps.Modul1Handler.SmartPoolSearch)
		buyer.POST("/orders", deps.Modul1Handler.CheckoutOrder)
		buyer.GET("/orders", deps.Modul1Handler.ListBuyerOrders)
		buyer.GET("/orders/:order_id", deps.Modul1Handler.GetBuyerOrder)
		buyer.POST("/orders/:order_id/cancel", deps.Modul1Handler.CancelOrder)
		buyer.POST("/orders/:order_id/escrow/pay", deps.Modul1Handler.PayEscrow)
		buyer.POST("/orders/:order_id/complaints", deps.Modul1Handler.CreateOrderComplaint)
		buyer.GET("/orders/:order_id/export.csv", deps.Modul1Handler.ExportOrderCSV)

		orders.POST("/:order_id/handover", deps.Modul1Handler.CompleteHandover)
	}

	// Public Marketplace Catalog, Farmer Public Profile, Reviews, & FAQs (M3 Design System)
	if deps.MarketplaceHandler != nil {
		mkt := v1.Group("/marketplace")
		mkt.GET("/products", deps.MarketplaceHandler.ListProducts)
		mkt.GET("/products/:stock_id", deps.MarketplaceHandler.GetProductDetail)
		mkt.GET("/products/:stock_id/reviews", deps.MarketplaceHandler.ListProductReviews)

		v1.GET("/farmers/:farmer_id", deps.MarketplaceHandler.GetFarmerProfile)
		v1.GET("/faqs", publicRefCache, deps.MarketplaceHandler.ListFAQs)

		reviews := v1.Group("/buyer")
		if deps.TokenManager != nil {
			reviews.Use(middleware.RequireAuth(deps.TokenManager), middleware.RequireRole(model.RoleBuyer))
		}
		reviews.POST("/reviews", deps.MarketplaceHandler.CreateReview)
	}

	if deps.AddressHandler != nil {
		v1.GET("/regions", publicRefCache, deps.AddressHandler.ListRegions)
		addrBuyer := v1.Group("/buyer/addresses")
		if deps.TokenManager != nil {
			addrBuyer.Use(middleware.RequireAuth(deps.TokenManager), middleware.RequireRole(model.RoleBuyer))
		}
		addrBuyer.GET("", deps.AddressHandler.ListAddresses)
		addrBuyer.POST("", deps.AddressHandler.CreateAddress)
		addrBuyer.PATCH("/:id", deps.AddressHandler.UpdateAddress)
		addrBuyer.DELETE("/:id", deps.AddressHandler.DeleteAddress)
	}

	// Buyer Shopping Cart & Direct Single-Product Checkout
	if deps.CartHandler != nil {
		cartBuyer := v1.Group("/buyer")
		if deps.TokenManager != nil {
			cartBuyer.Use(middleware.RequireAuth(deps.TokenManager), middleware.RequireRole(model.RoleBuyer))
		}
		cartBuyer.GET("/cart", deps.CartHandler.GetCart)
		cartBuyer.POST("/cart/items", deps.CartHandler.AddItem)
		cartBuyer.PATCH("/cart/items/:item_id", deps.CartHandler.UpdateItem)
		cartBuyer.DELETE("/cart/items/:item_id", deps.CartHandler.RemoveItem)
		cartBuyer.POST("/cart/checkout", deps.CartHandler.CheckoutCart)
		cartBuyer.POST("/orders/direct", deps.CartHandler.DirectCheckout)
	}

	// Live Chat between authenticated BUYER & FARMER accounts (strict participant isolation)
	if deps.ChatHandler != nil {
		chats := v1.Group("/chats")
		if deps.TokenManager != nil {
			chats.Use(middleware.RequireAuth(deps.TokenManager))
		}
		chats.GET("", deps.ChatHandler.ListThreads)
		chats.POST("", deps.ChatHandler.OpenOrCreateThread)
		chats.GET("/:thread_id/messages", deps.ChatHandler.ListMessages)
		chats.POST("/:thread_id/messages", deps.ChatHandler.SendMessage)
	}

	// Modul 2: Price Benchmark (Open Data Jabar / Bapanas / SILINDA) — public read-only reference
	if deps.MarketPriceHandler != nil {
		mp := v1.Group("/market-prices", publicRefCache)
		mp.GET("/benchmark", deps.MarketPriceHandler.GetBenchmark)
		mp.GET("/benchmarks", deps.MarketPriceHandler.ListBenchmarks)
	}

	// Agentic AI & Digital Marketing (Dual Engine: Gemini Flash + NVIDIA Nemotron + SQL Fallback)
	if deps.AgentHandler != nil {
		agent := v1.Group("/agent")
		agent.GET("/models", publicRefCache, deps.AgentHandler.ListModels)

		// Single persisted AI chat session per authenticated user (outside LLM 20/min limiter)
		agentSession := agent.Group("")
		if deps.TokenManager != nil {
			agentSession.Use(middleware.RequireAuth(deps.TokenManager))
		}
		agentSession.GET("/session", deps.AgentHandler.GetSession)
		agentSession.PUT("/session", deps.AgentHandler.SaveSession)
		agentSession.DELETE("/session", deps.AgentHandler.ResetSession)

		agentLLM := agent.Group("")
		agentLLM.Use(middleware.RateLimit(20, time.Minute))
		if deps.TokenManager != nil {
			agentLLM.Use(middleware.OptionalAuth(deps.TokenManager))
		}
		// Alur B: Smart Sourcing & Matchmaking (unlimited for logged-in users, strictly 1 prompt for unauthenticated guests)
		buyerAgent := agentLLM.Group("")
		buyerAgent.Use(middleware.GuestAILimit(1, 24*time.Hour))
		buyerAgent.POST("/buyer-sourcing", deps.AgentHandler.BuyerSourcing)
		buyerAgent.POST("/buyer-sourcing/stream", deps.AgentHandler.BuyerSourcingStream)
		// Alur A: AI Marketing & Listing Assistant (protected for authenticated farmers)
		farmerAgent := agentLLM.Group("")
		if deps.TokenManager != nil {
			farmerAgent.Use(middleware.RequireAuth(deps.TokenManager), middleware.RequireRole(model.RoleFarmer))
		}
		farmerAgent.POST("/farmer-marketing", deps.AgentHandler.FarmerMarketing)
		farmerAgent.POST("/farmer-assistant", deps.AgentHandler.FarmerAssistant)
		farmerAgent.POST("/farmer-assistant/stream", deps.AgentHandler.FarmerAssistantStream)
	}

	// Audit Logs & In-App Notifications — authenticated FARMER and BUYER accounts (strictly scoped to own user_id)
	if deps.ActivityHandler != nil {
		activity := v1.Group("")
		if deps.TokenManager != nil {
			activity.Use(middleware.RequireAuth(deps.TokenManager))
		}
		activity.GET("/audit-logs", deps.ActivityHandler.ListAuditLogs)
		activity.GET("/notifications", deps.ActivityHandler.ListNotifications)
		activity.GET("/notifications/unread-count", deps.ActivityHandler.UnreadCount)
		activity.PATCH("/notifications/read-all", deps.ActivityHandler.MarkAllNotificationsRead)
		activity.PATCH("/notifications/:notification_id/read", deps.ActivityHandler.MarkNotificationRead)
	}

	r.NoRoute(func(c *gin.Context) {
		response.Fail(c, http.StatusNotFound, "NOT_FOUND", "route not found")
	})

	return r
}
