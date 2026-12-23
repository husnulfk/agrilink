package handler_test

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"agrilink/internal/config"
	"agrilink/internal/handler"
	"agrilink/internal/router"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

func TestNewM3RoutesAuthAndPublicFAQ(t *testing.T) {
	gin.SetMode(gin.TestMode)
	tokens := service.NewTokenManager("test-secret-key", time.Hour, 24*time.Hour)

	engine := router.New(router.Dependencies{
		Config:             &config.Config{App: config.AppConfig{Name: "agrilink-test", Env: "test"}},
		Logger:             slog.Default(),
		TokenManager:       tokens,
		HealthHandler:      handler.NewHealthHandler("agrilink-test", nil),
		AuthHandler:        handler.NewAuthHandler(service.NewAuthService(nil, tokens)),
		Modul1Handler:      handler.NewModul1Handler(service.NewModul1Service(nil)),
		MarketplaceHandler: handler.NewMarketplaceHandler(service.NewMarketplaceService(nil)),
		CartHandler:        handler.NewCartHandler(service.NewCartService(nil)),
		ChatHandler:        handler.NewChatHandler(service.NewChatService(nil)),
	})

	// 1. Public GET /v1/faqs returns 200 with 4 items
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/v1/faqs", nil)
	engine.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET /v1/faqs status = %d, want 200", w.Code)
	}
	var faqResp struct {
		Status string            `json:"status"`
		Data   []service.FAQItem `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &faqResp); err != nil || len(faqResp.Data) != 4 {
		t.Fatalf("GET /v1/faqs unexpected body: %s", w.Body.String())
	}

	// 2. Protected routes enforce JWT & RBAC
	farmerPair, err := tokens.IssuePair("frm_test", "FARMER")
	if err != nil {
		t.Fatalf("issue farmer token: %v", err)
	}
	buyerPair, err := tokens.IssuePair("byr_test", "BUYER")
	if err != nil {
		t.Fatalf("issue buyer token: %v", err)
	}

	cases := []struct {
		name   string
		method string
		path   string
		token  string
		want   int
	}{
		{"cart requires auth", http.MethodGet, "/v1/buyer/cart", "", http.StatusUnauthorized},
		{"cart rejects farmer", http.MethodGet, "/v1/buyer/cart", farmerPair.AccessToken, http.StatusForbidden},
		{"farmer dashboard rejects buyer", http.MethodGet, "/v1/farmer/dashboard", buyerPair.AccessToken, http.StatusForbidden},
		{"farmer payouts rejects buyer", http.MethodGet, "/v1/farmer/payouts", buyerPair.AccessToken, http.StatusForbidden},
		{"farmer bank account rejects buyer", http.MethodPatch, "/v1/farmer/bank-account", buyerPair.AccessToken, http.StatusForbidden},
		{"farmer stock edit rejects buyer", http.MethodPatch, "/v1/farmer/stocks/stk_1", buyerPair.AccessToken, http.StatusForbidden},
		{"chat requires auth", http.MethodGet, "/v1/chats", "", http.StatusUnauthorized},
		{"profile patch requires auth", http.MethodPatch, "/v1/auth/me", "", http.StatusUnauthorized},
		{"reviews post rejects farmer", http.MethodPost, "/v1/buyer/reviews", farmerPair.AccessToken, http.StatusForbidden},
		{"csv export rejects farmer", http.MethodGet, "/v1/buyer/orders/ord_1/export.csv", farmerPair.AccessToken, http.StatusForbidden},
	}

	// 3. Forgot password validates email and returns 200 on valid email
	badRec := httptest.NewRecorder()
	badReq := httptest.NewRequest(http.MethodPost, "/v1/auth/forgot-password", bytes.NewBufferString(`{"email":"bukan-email"}`))
	badReq.Header.Set("Content-Type", "application/json")
	engine.ServeHTTP(badRec, badReq)
	if badRec.Code != http.StatusBadRequest {
		t.Fatalf("POST /v1/auth/forgot-password invalid email status = %d, want 400", badRec.Code)
	}
	okRec := httptest.NewRecorder()
	okReq := httptest.NewRequest(http.MethodPost, "/v1/auth/forgot-password", bytes.NewBufferString(`{"email":"asep@petani.agrilink.id"}`))
	okReq.Header.Set("Content-Type", "application/json")
	engine.ServeHTTP(okRec, okReq)
	if okRec.Code != http.StatusOK {
		t.Fatalf("POST /v1/auth/forgot-password valid email status = %d, want 200 (body=%s)", okRec.Code, okRec.Body.String())
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			r := httptest.NewRequest(tc.method, tc.path, nil)
			if tc.token != "" {
				r.Header.Set("Authorization", "Bearer "+tc.token)
			}
			engine.ServeHTTP(rec, r)
			if rec.Code != tc.want {
				t.Fatalf("%s %s status = %d, want %d (body=%s)", tc.method, tc.path, rec.Code, tc.want, rec.Body.String())
			}
		})
	}
}
