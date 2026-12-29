package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"agrilink/internal/config"
	"agrilink/internal/database"
	"agrilink/internal/handler"
	"agrilink/internal/router"
	"agrilink/internal/service"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		fmt.Fprintf(os.Stderr, "failed to load config: %v\n", err)
		os.Exit(1)
	}

	logger := newLogger(cfg.App.Env)
	slog.SetDefault(logger)

	// Fail-closed in production if JWT_SECRET is not overridden from the dev fallback.
	if cfg.App.Env == "production" && cfg.Auth.JWTSecret == "agrilink-dev-secret-change-in-production" {
		logger.Error("JWT_SECRET must be set to a strong secret in production")
		os.Exit(1)
	}

	db, err := database.NewPostgres(cfg.Database, cfg.App.Env)
	if err != nil {
		logger.Error("failed to initialize database", "error", err)
		os.Exit(1)
	}
	defer func() {
		if err := database.Close(db); err != nil {
			logger.Error("failed to close database", "error", err)
		}
	}()

	if err := database.Migrate(db); err != nil {
		logger.Error("failed to run migrations", "error", err)
		os.Exit(1)
	}

	tokenManager := service.NewTokenManager(cfg.Auth.JWTSecret, cfg.Auth.AccessTokenTTL, cfg.Auth.RefreshTokenTTL)
	modul1Svc := service.NewModul1Service(db)
	if cfg.AI.BaseURL != "" {
		aiClient := service.NewHTTPAIClient(cfg.AI.BaseURL, cfg.AI.APIKey, cfg.AI.Timeout)
		modul1Svc.WithAIClient(aiClient, logger)
		logger.Info("ai service bridge enabled", "base_url", cfg.AI.BaseURL, "timeout", cfg.AI.Timeout)
	}
	healthHandler := handler.NewHealthHandler(cfg.App.Name, func(ctx context.Context) error {
		return database.Ping(ctx, db)
	})
	authHandler := handler.NewAuthHandler(service.NewAuthService(db, tokenManager))
	modul1Handler := handler.NewModul1Handler(modul1Svc)
	marketPriceHandler := handler.NewMarketPriceHandler(service.NewMarketPriceService(db))
	activityHandler := handler.NewActivityHandler(service.NewActivityService(db))
	marketplaceHandler := handler.NewMarketplaceHandler(service.NewMarketplaceService(db))
	cartHandler := handler.NewCartHandler(service.NewCartService(db))
	chatHandler := handler.NewChatHandler(service.NewChatService(db))
	mediaSvc := service.NewMediaService(db, cfg.Media)
	mediaHandler := handler.NewMediaHandler(mediaSvc)
	agentSvc := service.NewAgentService(db, cfg.Gemini, cfg.Nvidia, logger).WithCloudflare(cfg.Cloudflare)
	agentHandler := handler.NewAgentHandler(agentSvc)
	addressHandler := handler.NewAddressHandler(service.NewAddressService(db))

	// Background SLA worker auto-repools ghosted farmer allocations past 24h deadline (Audit 2.3).
	workerCtx, stopWorker := context.WithCancel(context.Background())
	defer stopWorker()
	go modul1Svc.StartAllocationSLAWorker(workerCtx, 5*time.Minute, logger)
	// Background lifecycle worker prunes expired evidence photos to keep disk usage bounded.
	go mediaSvc.StartCleanupWorker(workerCtx, 6*time.Hour, logger)
	// Background TTL worker removes expired AI chat sessions (24h guest / 30d sliding auth).
	go agentSvc.StartSessionCleanupWorker(workerCtx, 6*time.Hour, logger)

	engine := router.New(router.Dependencies{
		Config:             cfg,
		Logger:             logger,
		TokenManager:       tokenManager,
		HealthHandler:      healthHandler,
		AuthHandler:        authHandler,
		Modul1Handler:      modul1Handler,
		MarketPriceHandler: marketPriceHandler,
		ActivityHandler:    activityHandler,
		MarketplaceHandler: marketplaceHandler,
		CartHandler:        cartHandler,
		ChatHandler:        chatHandler,
		MediaHandler:       mediaHandler,
		AgentHandler:       agentHandler,
		AddressHandler:     addressHandler,
	})

	addr := fmt.Sprintf("%s:%s", cfg.Server.Host, cfg.Server.Port)
	srv := &http.Server{
		Addr:         addr,
		Handler:      engine,
		ReadTimeout:  cfg.Server.ReadTimeout,
		WriteTimeout: cfg.Server.WriteTimeout,
		IdleTimeout:  cfg.Server.IdleTimeout,
	}

	errCh := make(chan error, 1)
	go func() {
		logger.Info("starting http server", "app", cfg.App.Name, "env", cfg.App.Env, "addr", addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)

	select {
	case sig := <-quit:
		logger.Info("shutdown signal received", "signal", sig.String())
	case err := <-errCh:
		logger.Error("http server error", "error", err)
		os.Exit(1)
	}

	stopWorker()
	ctx, cancel := context.WithTimeout(context.Background(), cfg.Server.ShutdownTimeout)
	defer cancel()

	if err := srv.Shutdown(ctx); err != nil {
		logger.Error("graceful shutdown failed", "error", err)
		os.Exit(1)
	}
	logger.Info("server exited cleanly")
}

func newLogger(env string) *slog.Logger {
	if env == "production" {
		return slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	}
	return slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelDebug}))
}
