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

func TestOptionalAuthAndGuestAILimit(t *testing.T) {
	gin.SetMode(gin.TestMode)
	tm := service.NewTokenManager("test-secret", 15*time.Minute, time.Hour)
	buyerPair, _ := tm.IssuePair("byr_bdg_091", model.RoleBuyer)

	r := gin.New()
	r.POST("/ai", middleware.OptionalAuth(tm), middleware.GuestAILimit(1, time.Hour), func(c *gin.Context) {
		if c.Query("fail") == "1" {
			c.Status(http.StatusBadRequest)
			return
		}
		c.JSON(http.StatusOK, gin.H{"user_id": c.GetString(middleware.ContextUserIDKey)})
	})

	// 1. Failed request (HTTP 400) must refund the guest's single free slot.
	reqBad := httptest.NewRequest(http.MethodPost, "/ai?fail=1", nil)
	reqBad.RemoteAddr = "198.51.100.22:44321"
	recBad := httptest.NewRecorder()
	r.ServeHTTP(recBad, reqBad)
	if recBad.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on bad guest request, got %d", recBad.Code)
	}

	// 2. First valid guest message succeeds (HTTP 200).
	req1 := httptest.NewRequest(http.MethodPost, "/ai", nil)
	req1.RemoteAddr = "198.51.100.22:44322"
	rec1 := httptest.NewRecorder()
	r.ServeHTTP(rec1, req1)
	if rec1.Code != http.StatusOK {
		t.Fatalf("expected 200 on first guest AI prompt, got %d (%s)", rec1.Code, rec1.Body.String())
	}

	// 3. Second guest message from same IP is strictly blocked with 403 GUEST_AI_LIMIT_REACHED.
	req2 := httptest.NewRequest(http.MethodPost, "/ai", nil)
	req2.RemoteAddr = "198.51.100.22:44323"
	rec2 := httptest.NewRecorder()
	r.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusForbidden || !strings.Contains(rec2.Body.String(), "GUEST_AI_LIMIT_REACHED") {
		t.Fatalf("expected 403 GUEST_AI_LIMIT_REACHED on second guest prompt, got %d (%s)", rec2.Code, rec2.Body.String())
	}

	// 4. Logged-in buyer on the exact same IP bypasses the guest limit completely (unlimited turns).
	for i := 1; i <= 3; i++ {
		reqAuth := httptest.NewRequest(http.MethodPost, "/ai", nil)
		reqAuth.RemoteAddr = "198.51.100.22:44324"
		reqAuth.Header.Set("Authorization", "Bearer "+buyerPair.AccessToken)
		recAuth := httptest.NewRecorder()
		r.ServeHTTP(recAuth, reqAuth)
		if recAuth.Code != http.StatusOK || !strings.Contains(recAuth.Body.String(), "byr_bdg_091") {
			t.Fatalf("auth attempt %d: expected 200 with user_id, got %d (%s)", i, recAuth.Code, recAuth.Body.String())
		}
	}
}
