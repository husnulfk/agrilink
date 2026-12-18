package handler_test

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"agrilink/internal/config"
	"agrilink/internal/handler"
	"agrilink/internal/model"
	"agrilink/internal/router"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

func newActivityTestRouter(tm *service.TokenManager) *gin.Engine {
	cfg := &config.Config{
		App:  config.AppConfig{Name: "AgriLink", Env: "test"},
		CORS: config.CORSConfig{AllowedOrigins: []string{"*"}},
	}
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	return router.New(router.Dependencies{
		Config:          cfg,
		Logger:          logger,
		TokenManager:    tm,
		HealthHandler:   handler.NewHealthHandler(cfg.App.Name, nil),
		ActivityHandler: handler.NewActivityHandler(service.NewActivityService(nil)),
	})
}

func TestActivityRoutes_RequireAuth(t *testing.T) {
	tm := service.NewTokenManager("test-secret", 15*time.Minute, time.Hour)
	r := newActivityTestRouter(tm)

	routes := []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/v1/audit-logs"},
		{http.MethodGet, "/v1/notifications"},
		{http.MethodGet, "/v1/notifications/unread-count"},
		{http.MethodPatch, "/v1/notifications/read-all"},
		{http.MethodPatch, "/v1/notifications/ntf_seed_01/read"},
	}

	for _, rt := range routes {
		t.Run(rt.method+" "+rt.path, func(t *testing.T) {
			req := httptest.NewRequest(rt.method, rt.path, nil)
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, req)
			if rec.Code != http.StatusUnauthorized {
				t.Fatalf("expected 401 without token, got %d (%s)", rec.Code, rec.Body.String())
			}
		})
	}
}

func TestListAuditLogs_DateValidationForBuyerAndFarmer(t *testing.T) {
	tm := service.NewTokenManager("test-secret", 15*time.Minute, time.Hour)
	r := newActivityTestRouter(tm)

	farmerPair, _ := tm.IssuePair("frm_kbb_014", model.RoleFarmer)
	buyerPair, _ := tm.IssuePair("byr_bdg_091", model.RoleBuyer)

	cases := []struct {
		name  string
		token string
		query string
	}{
		{"farmer invalid from", farmerPair.AccessToken, "?from=18-12-2026"},
		{"buyer invalid to", buyerPair.AccessToken, "?to=invalid"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/v1/audit-logs"+tc.query, nil)
			req.Header.Set("Authorization", "Bearer "+tc.token)
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, req)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("expected 400 INVALID_DATE, got %d (%s)", rec.Code, rec.Body.String())
			}
		})
	}
}
