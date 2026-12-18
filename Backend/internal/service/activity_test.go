package service

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"agrilink/internal/model"
)

func TestRequestMetaContext(t *testing.T) {
	if got := RequestMetaFromContext(nil); got != (RequestMeta{}) {
		t.Fatalf("expected zero RequestMeta for nil context, got %+v", got)
	}

	want := RequestMeta{RequestID: "req-123", IPAddress: "127.0.0.1"}
	ctx := WithRequestMeta(context.Background(), want)
	if got := RequestMetaFromContext(ctx); got != want {
		t.Fatalf("expected %+v, got %+v", want, got)
	}
}

func TestMarshalMetadata(t *testing.T) {
	cases := []struct {
		name string
		in   map[string]any
		want string
	}{
		{"nil map", nil, "{}"},
		{"empty map", map[string]any{}, "{}"},
		{"valid map", map[string]any{"order_id": "ord_1", "kg": 50}, `{"kg":50,"order_id":"ord_1"}`},
		{"unmarshalable fallback", map[string]any{"bad": make(chan int)}, "{}"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := marshalMetadata(tc.in)
			if !json.Valid([]byte(got)) {
				t.Fatalf("expected valid JSON, got %q", got)
			}
			if got != tc.want {
				t.Fatalf("expected %s, got %s", tc.want, got)
			}
		})
	}
}

func TestActivityService_NilDBAndOwnershipGuards(t *testing.T) {
	svc := NewActivityService(nil)
	ctx := context.Background()

	if err := svc.RecordAudit(ctx, nil, AuditInput{
		ActorID:    "byr_1",
		ActorRole:  model.RoleBuyer,
		Action:     model.AuditActionOrderCreated,
		EntityType: model.EntityOrder,
		EntityID:   "ord_1",
	}); err != nil {
		t.Fatalf("expected nil-db RecordAudit to no-op, got %v", err)
	}

	if err := svc.Notify(ctx, nil, NotificationInput{
		UserID:   "frm_1",
		UserRole: model.RoleFarmer,
		Type:     model.NotifAllocOffered,
		Title:    "Test",
		Message:  "Body",
	}); err != nil {
		t.Fatalf("expected nil-db Notify to no-op, got %v", err)
	}

	if _, _, err := svc.ListAuditLogs(ctx, "", AuditLogFilter{}, NormalizePagination(1, 20)); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden for empty actorID, got %v", err)
	}
	if _, _, _, err := svc.ListNotifications(ctx, "", false, NormalizePagination(1, 20)); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden for empty userID, got %v", err)
	}
	if _, err := svc.CountUnreadNotifications(ctx, ""); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden for empty userID, got %v", err)
	}
	if _, err := svc.MarkNotificationRead(ctx, "", "ntf_1"); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden for empty userID, got %v", err)
	}
	if _, err := svc.MarkAllNotificationsRead(ctx, ""); !errors.Is(err, ErrForbidden) {
		t.Fatalf("expected ErrForbidden for empty userID, got %v", err)
	}
}
