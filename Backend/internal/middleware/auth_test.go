package middleware_test

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"agrilink/internal/middleware"
	"agrilink/internal/model"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

func TestRequireAuthAndRole_RBAC(t *testing.T) {
	gin.SetMode(gin.TestMode)
	tm := service.NewTokenManager("test-secret", 15*time.Minute, time.Hour)

	farmerPair, _ := tm.IssuePair("frm_kbb_014", model.RoleFarmer)
	buyerPair, _ := tm.IssuePair("byr_bdg_091", model.RoleBuyer)

	r := gin.New()
	r.GET("/farmer", middleware.RequireAuth(tm), middleware.RequireRole(model.RoleFarmer), func(c *gin.Context) {
		c.String(http.StatusOK, c.GetString(middleware.ContextUserIDKey))
	})
	r.GET("/buyer", middleware.RequireAuth(tm), middleware.RequireRole(model.RoleBuyer), func(c *gin.Context) {
		c.String(http.StatusOK, c.GetString(middleware.ContextUserIDKey))
	})

	cases := []struct {
		name   string
		path   string
		token  string
		status int
	}{
		{"missing token", "/farmer", "", http.StatusUnauthorized},
		{"invalid token", "/farmer", "bad.token.here", http.StatusUnauthorized},
		{"farmer on farmer route", "/farmer", farmerPair.AccessToken, http.StatusOK},
		{"farmer on buyer route", "/buyer", farmerPair.AccessToken, http.StatusForbidden},
		{"buyer on buyer route", "/buyer", buyerPair.AccessToken, http.StatusOK},
		{"buyer on farmer route", "/farmer", buyerPair.AccessToken, http.StatusForbidden},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, tc.path, nil)
			if tc.token != "" {
				req.Header.Set("Authorization", "Bearer "+tc.token)
			}
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, req)
			if rec.Code != tc.status {
				t.Fatalf("expected %d, got %d (%s)", tc.status, rec.Code, rec.Body.String())
			}
		})
	}
}

func TestSecurityHeadersAndRateLimit(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(middleware.SecurityHeaders(), middleware.RateLimit(2, time.Minute))
	r.GET("/ping", func(c *gin.Context) { c.Status(http.StatusOK) })

	for i := 1; i <= 3; i++ {
		req := httptest.NewRequest(http.MethodGet, "/ping", nil)
		req.RemoteAddr = "192.0.2.10:12345"
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)

		if rec.Header().Get("X-Content-Type-Options") != "nosniff" || rec.Header().Get("X-Frame-Options") != "DENY" {
			t.Fatalf("missing security headers on attempt %d", i)
		}
		want := http.StatusOK
		if i == 3 {
			want = http.StatusTooManyRequests
		}
		if rec.Code != want {
			t.Fatalf("attempt %d: expected %d, got %d", i, want, rec.Code)
		}
	}
}

func TestCORS_AllowsIdempotencyKey(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(middleware.CORS([]string{"http://localhost:3000"}))
	r.POST("/v1/buyer/orders", func(c *gin.Context) { c.Status(http.StatusCreated) })

	req := httptest.NewRequest(http.MethodOptions, "/v1/buyer/orders", nil)
	req.Header.Set("Origin", "http://localhost:3000")
	req.Header.Set("Access-Control-Request-Method", http.MethodPost)
	req.Header.Set("Access-Control-Request-Headers", "Authorization, Content-Type, Idempotency-Key")
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusNoContent {
		t.Fatalf("expected 204, got %d", rec.Code)
	}
	allowHeaders := rec.Header().Get("Access-Control-Allow-Headers")
	if !strings.Contains(allowHeaders, "Idempotency-Key") {
		t.Fatalf("expected Access-Control-Allow-Headers to contain Idempotency-Key, got %q", allowHeaders)
	}
}
