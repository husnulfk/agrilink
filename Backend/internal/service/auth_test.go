package service_test

import (
	"errors"
	"testing"
	"time"

	"agrilink/internal/model"
	"agrilink/internal/service"
)

func TestTokenManager_IssueAndVerify(t *testing.T) {
	tm := service.NewTokenManager("test-secret-key", 15*time.Minute, 24*time.Hour)

	pair, err := tm.IssuePair("frm_kbb_014", model.RoleFarmer)
	if err != nil {
		t.Fatalf("issue pair: %v", err)
	}
	if pair.AccessToken == "" || pair.RefreshToken == "" || pair.TokenType != "Bearer" {
		t.Fatalf("unexpected token pair: %+v", pair)
	}

	claims, err := tm.Verify(pair.AccessToken, service.TokenTypeAccess)
	if err != nil {
		t.Fatalf("verify access token: %v", err)
	}
	if claims.Sub != "frm_kbb_014" || claims.Role != model.RoleFarmer {
		t.Fatalf("unexpected claims: %+v", claims)
	}

	// Refresh token must not be accepted as access token
	if _, err := tm.Verify(pair.RefreshToken, service.TokenTypeAccess); !errors.Is(err, service.ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken for wrong token type, got %v", err)
	}

	// Tampered token must fail signature check
	if _, err := tm.Verify(pair.AccessToken+"x", service.TokenTypeAccess); !errors.Is(err, service.ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken for tampered token, got %v", err)
	}

	// Expired token must fail
	expiredTM := service.NewTokenManager("test-secret-key", -1*time.Second, time.Hour)
	expPair, _ := expiredTM.IssuePair("byr_bdg_091", model.RoleBuyer)
	if _, err := expiredTM.Verify(expPair.AccessToken, service.TokenTypeAccess); !errors.Is(err, service.ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken for expired token, got %v", err)
	}
}
