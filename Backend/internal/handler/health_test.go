package handler_test

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"agrilink/internal/config"
	"agrilink/internal/handler"
	"agrilink/internal/router"

	"github.com/gin-gonic/gin"
)

func init() {
	gin.SetMode(gin.TestMode)
}

func newTestRouter(pingFn handler.DBPinger) *gin.Engine {
	cfg := &config.Config{
		App:  config.AppConfig{Name: "AgriLink", Env: "test"},
		CORS: config.CORSConfig{AllowedOrigins: []string{"*"}},
	}
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	return router.New(router.Dependencies{
		Config:        cfg,
		Logger:        logger,
		HealthHandler: handler.NewHealthHandler(cfg.App.Name, pingFn),
	})
}

func TestHealth_Up(t *testing.T) {
	r := newTestRouter(func(ctx context.Context) error { return nil })
	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if rec.Header().Get("X-Request-ID") == "" {
		t.Fatal("expected X-Request-ID header")
	}
}

func TestHealth_Down(t *testing.T) {
	r := newTestRouter(func(ctx context.Context) error { return errors.New("db down") })
	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected 503, got %d", rec.Code)
	}
}

func TestRemovedTestingRoutesReturn404(t *testing.T) {
	r := newTestRouter(nil)
	for _, path := range []string{"/api/v1/ping", "/health/live", "/health/ready"} {
		req := httptest.NewRequest(http.MethodGet, path, nil)
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		if rec.Code != http.StatusNotFound {
			t.Fatalf("expected %s to return 404, got %d", path, rec.Code)
		}
	}
}
