package service

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"strings"
	"time"

	"agrilink/internal/model"

	"gorm.io/gorm"
)

type requestMetaKey struct{}

// RequestMeta carries correlation ID and client IP through context into audit records.
type RequestMeta struct {
	RequestID string
	IPAddress string
}

func WithRequestMeta(ctx context.Context, meta RequestMeta) context.Context {
	return context.WithValue(ctx, requestMetaKey{}, meta)
}

func RequestMetaFromContext(ctx context.Context) RequestMeta {
	if ctx == nil {
		return RequestMeta{}
	}
	if meta, ok := ctx.Value(requestMetaKey{}).(RequestMeta); ok {
		return meta
	}
	return RequestMeta{}
}

// ActivityService manages immutable audit logs and in-app notifications for FARMER and BUYER accounts.
type ActivityService struct {
	db *gorm.DB
}

func NewActivityService(db *gorm.DB) *ActivityService {
	return &ActivityService{db: db}
}

type AuditInput struct {
	ActorID    string
	ActorRole  string
	Action     string
	EntityType string
	EntityID   string
	Metadata   map[string]any
}

// RecordAudit writes an audit log row. Pass tx to participate in an active transaction, or nil to use the service DB.
func (s *ActivityService) RecordAudit(ctx context.Context, tx *gorm.DB, in AuditInput) error {
	db := s.resolveDB(tx)
	if db == nil {
		return nil
	}

	meta := RequestMetaFromContext(ctx)
	entry := &model.AuditLog{
		ID:         "aud_" + shortID(),
		ActorID:    in.ActorID,
		ActorRole:  in.ActorRole,
		Action:     in.Action,
		EntityType: in.EntityType,
		EntityID:   in.EntityID,
		Metadata:   marshalMetadata(in.Metadata),
		IPAddress:  meta.IPAddress,
		RequestID:  meta.RequestID,
	}
	return db.WithContext(ctx).Create(entry).Error
}

// recordAuditBestEffort logs an error without failing the caller for non-transactional endpoints like auth or search.
func (s *ActivityService) recordAuditBestEffort(ctx context.Context, in AuditInput) {
	if err := s.RecordAudit(ctx, nil, in); err != nil {
		slog.Warn("failed to record audit log", "action", in.Action, "actor_id", in.ActorID, "error", err)
	}
}

type NotificationInput struct {
	UserID     string
	UserRole   string
	Type       string
	Title      string
	Message    string
	EntityType string
	EntityID   string
}

// Notify creates an in-app notification. Pass tx to commit atomically with the triggering state change.
func (s *ActivityService) Notify(ctx context.Context, tx *gorm.DB, in NotificationInput) error {
	db := s.resolveDB(tx)
	if db == nil {
		return nil
	}

	n := &model.Notification{
		ID:         "ntf_" + shortID(),
		UserID:     in.UserID,
		UserRole:   in.UserRole,
		Type:       in.Type,
		Title:      in.Title,
		Message:    in.Message,
		EntityType: in.EntityType,
		EntityID:   in.EntityID,
		IsRead:     false,
	}
	return db.WithContext(ctx).Create(n).Error
}

type AuditLogFilter struct {
	Action     string
	EntityType string
	EntityID   string
	From       *time.Time
	To         *time.Time
}

type AuditLogView struct {
	AuditID    string          `json:"audit_id"`
	ActorID    string          `json:"actor_id"`
	ActorRole  string          `json:"actor_role"`
	Action     string          `json:"action"`
	EntityType string          `json:"entity_type"`
	EntityID   string          `json:"entity_id"`
	Metadata   json.RawMessage `json:"metadata"`
	IPAddress  string          `json:"ip_address,omitempty"`
	RequestID  string          `json:"request_id,omitempty"`
	CreatedAt  string          `json:"created_at"`
}

// ListAuditLogs returns paginated activity logs strictly scoped to the authenticated actor.
func (s *ActivityService) ListAuditLogs(ctx context.Context, actorID string, filter AuditLogFilter, p PaginationParams) ([]AuditLogView, int64, error) {
	if actorID == "" {
		return nil, 0, ErrForbidden
	}

	q := s.db.WithContext(ctx).Model(&model.AuditLog{}).Where("actor_id = ?", actorID)
	if v := strings.TrimSpace(filter.Action); v != "" {
		q = q.Where("action = ?", strings.ToUpper(v))
	}
	if v := strings.TrimSpace(filter.EntityType); v != "" {
		q = q.Where("entity_type = ?", strings.ToUpper(v))
	}
	if v := strings.TrimSpace(filter.EntityID); v != "" {
		q = q.Where("entity_id = ?", v)
	}
	if filter.From != nil {
		q = q.Where("created_at >= ?", *filter.From)
	}
	if filter.To != nil {
		q = q.Where("created_at < ?", *filter.To)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var rows []model.AuditLog
	if err := q.Order("created_at DESC").Limit(p.Limit).Offset(p.Offset()).Find(&rows).Error; err != nil {
		return nil, 0, err
	}

	out := make([]AuditLogView, 0, len(rows))
	for _, r := range rows {
		raw := json.RawMessage("{}")
		if json.Valid([]byte(r.Metadata)) {
			raw = json.RawMessage(r.Metadata)
		}
		out = append(out, AuditLogView{
			AuditID:    r.ID,
			ActorID:    r.ActorID,
			ActorRole:  r.ActorRole,
			Action:     r.Action,
			EntityType: r.EntityType,
			EntityID:   r.EntityID,
			Metadata:   raw,
			IPAddress:  r.IPAddress,
			RequestID:  r.RequestID,
			CreatedAt:  r.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	return out, total, nil
}

// ListNotifications returns paginated notifications for the authenticated user plus total unread count.
func (s *ActivityService) ListNotifications(ctx context.Context, userID string, unreadOnly bool, p PaginationParams) ([]model.Notification, int64, int64, error) {
	if userID == "" {
		return nil, 0, 0, ErrForbidden
	}

	unreadCount, err := s.CountUnreadNotifications(ctx, userID)
	if err != nil {
		return nil, 0, 0, err
	}

	q := s.db.WithContext(ctx).Model(&model.Notification{}).Where("user_id = ?", userID)
	if unreadOnly {
		q = q.Where("is_read = ?", false)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, 0, err
	}

	var items []model.Notification
	if err := q.Order("created_at DESC").Limit(p.Limit).Offset(p.Offset()).Find(&items).Error; err != nil {
		return nil, 0, 0, err
	}
	return items, total, unreadCount, nil
}

func (s *ActivityService) CountUnreadNotifications(ctx context.Context, userID string) (int64, error) {
	if userID == "" {
		return 0, ErrForbidden
	}
	var count int64
	err := s.db.WithContext(ctx).
		Model(&model.Notification{}).
		Where("user_id = ? AND is_read = ?", userID, false).
		Count(&count).Error
	return count, err
}

// MarkNotificationRead marks a single notification as read after verifying ownership.
func (s *ActivityService) MarkNotificationRead(ctx context.Context, userID, notificationID string) (*model.Notification, error) {
	if userID == "" {
		return nil, ErrForbidden
	}

	var n model.Notification
	if err := s.db.WithContext(ctx).First(&n, "id = ?", notificationID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if n.UserID != userID {
		return nil, ErrForbidden
	}

	if !n.IsRead {
		now := time.Now().UTC()
		if err := s.db.WithContext(ctx).
			Model(&n).
			Updates(map[string]any{"is_read": true, "read_at": now}).Error; err != nil {
			return nil, err
		}
		n.IsRead = true
		n.ReadAt = &now
	}
	return &n, nil
}

// MarkAllNotificationsRead marks all unread notifications for the authenticated user as read.
func (s *ActivityService) MarkAllNotificationsRead(ctx context.Context, userID string) (int64, error) {
	if userID == "" {
		return 0, ErrForbidden
	}
	now := time.Now().UTC()
	res := s.db.WithContext(ctx).
		Model(&model.Notification{}).
		Where("user_id = ? AND is_read = ?", userID, false).
		Updates(map[string]any{"is_read": true, "read_at": now})
	return res.RowsAffected, res.Error
}

func (s *ActivityService) resolveDB(tx *gorm.DB) *gorm.DB {
	if tx != nil {
		return tx
	}
	if s == nil {
		return nil
	}
	return s.db
}

func marshalMetadata(m map[string]any) string {
	if len(m) == 0 {
		return "{}"
	}
	b, err := json.Marshal(m)
	if err != nil {
		return "{}"
	}
	return string(b)
}
