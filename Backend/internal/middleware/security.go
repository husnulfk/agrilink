package middleware

import (
	"net/http"
	"sync"
	"time"

	"agrilink/internal/response"

	"github.com/gin-gonic/gin"
)

// SecurityHeaders attaches baseline OWASP HTTP response headers on every API response.
func SecurityHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("X-Frame-Options", "DENY")
		c.Header("Referrer-Policy", "no-referrer")
		c.Header("Cache-Control", "no-store")
		c.Next()
	}
}

// RateLimit applies a lightweight fixed-window per-IP request limit (e.g. for /v1/auth/* brute-force protection).
// shortcut: in-memory map for single-instance MVP; upgrade to Redis sliding window when horizontally scaled.
func RateLimit(maxRequests int, window time.Duration) gin.HandlerFunc {
	type bucket struct {
		count   int
		resetAt time.Time
	}
	var (
		mu      sync.Mutex
		buckets = make(map[string]*bucket)
	)

	return func(c *gin.Context) {
		ip := c.ClientIP()
		now := time.Now()

		mu.Lock()
		b, ok := buckets[ip]
		if !ok || now.After(b.resetAt) {
			b = &bucket{count: 0, resetAt: now.Add(window)}
			buckets[ip] = b
		}
		b.count++
		allowed := b.count <= maxRequests
		mu.Unlock()

		if !allowed {
			response.Fail(c, http.StatusTooManyRequests, "RATE_LIMIT_EXCEEDED", "terlalu banyak permintaan, silakan coba lagi nanti")
			c.Abort()
			return
		}
		c.Next()
	}
}

// GuestAILimit restricts unauthenticated (guest) visitors to at most maxMessages AI prompts
// per window per client IP. Logged-in users (with ContextUserIDKey set by OptionalAuth) bypass
// this limit completely. Failed requests (HTTP >= 400) refund the reserved guest slot.
func GuestAILimit(maxMessages int, window time.Duration) gin.HandlerFunc {
	type bucket struct {
		count   int
		resetAt time.Time
	}
	var (
		mu      sync.Mutex
		buckets = make(map[string]*bucket)
	)
	if maxMessages <= 0 {
		maxMessages = 1
	}
	if window <= 0 {
		window = 24 * time.Hour
	}

	return func(c *gin.Context) {
		// Authenticated users have full unlimited AI chat access.
		if c.GetString(ContextUserIDKey) != "" {
			c.Next()
			return
		}

		key := c.ClientIP()
		if key == "" {
			key = "unknown-guest"
		}
		now := time.Now()

		mu.Lock()
		b, ok := buckets[key]
		if !ok || now.After(b.resetAt) {
			b = &bucket{count: 0, resetAt: now.Add(window)}
			buckets[key] = b
		}
		if b.count >= maxMessages {
			mu.Unlock()
			response.Fail(
				c,
				http.StatusForbidden,
				"GUEST_AI_LIMIT_REACHED",
				"Batas 1x kirim pesan Asisten AI pada mode tanpa login sudah terpakai. Silakan masuk atau daftar akun AgriLink untuk melanjutkan percakapan.",
			)
			c.Abort()
			return
		}
		b.count++
		mu.Unlock()

		c.Next()

		// Do not burn the guest's single free try if the request failed validation or errored.
		if c.Writer.Status() >= http.StatusBadRequest {
			mu.Lock()
			if cur, exists := buckets[key]; exists && cur == b && cur.count > 0 {
				cur.count--
			}
			mu.Unlock()
		}
	}
}
