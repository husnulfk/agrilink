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
