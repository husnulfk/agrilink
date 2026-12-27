package middleware

import (
	"net/http"
	"slices"
	"strings"

	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

const (
	ContextUserIDKey = "auth_user_id"
	ContextRoleKey   = "auth_role"
)

// RequireAuth validates the Bearer access token and attaches user identity to Gin context.
func RequireAuth(tokens *service.TokenManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if !strings.HasPrefix(authHeader, "Bearer ") {
			response.Fail(c, http.StatusUnauthorized, "UNAUTHORIZED", "Authorization Bearer token wajib disertakan")
			c.Abort()
			return
		}
		rawToken := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
		claims, err := tokens.Verify(rawToken, service.TokenTypeAccess)
		if err != nil {
			response.Fail(c, http.StatusUnauthorized, "INVALID_TOKEN", "token tidak valid atau sudah kedaluwarsa")
			c.Abort()
			return
		}
		c.Set(ContextUserIDKey, claims.Sub)
		c.Set(ContextRoleKey, claims.Role)
		c.Next()
	}
}

// OptionalAuth attaches user identity when a valid Bearer access token is present,
// but allows unauthenticated guest traffic to continue without aborting.
func OptionalAuth(tokens *service.TokenManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		if tokens == nil {
			c.Next()
			return
		}
		authHeader := c.GetHeader("Authorization")
		if strings.HasPrefix(authHeader, "Bearer ") {
			rawToken := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
			if claims, err := tokens.Verify(rawToken, service.TokenTypeAccess); err == nil && claims != nil {
				c.Set(ContextUserIDKey, claims.Sub)
				c.Set(ContextRoleKey, claims.Role)
			}
		}
		c.Next()
	}
}

// RequireRole enforces role-based access control (FARMER / BUYER) on protected routes.
func RequireRole(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		role := c.GetString(ContextRoleKey)
		if !slices.Contains(allowedRoles, role) {
			response.Fail(c, http.StatusForbidden, "FORBIDDEN", "role akun tidak memiliki akses ke endpoint ini")
			c.Abort()
			return
		}
		c.Next()
	}
}
