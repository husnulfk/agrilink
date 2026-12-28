package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"agrilink/internal/model"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	maxPersistedAIMessages   = 60
	maxPersistedAISessionLen = 512 * 1024 // 512 KiB per user single session guard
)

// AgentSessionView is the serialized single-session AI chat payload returned to the authenticated user.
type AgentSessionView struct {
	SessionID    string            `json:"session_id"`
	Provider     string            `json:"provider"`
	ThinkingMode string            `json:"thinking_mode"`
	Messages     []json.RawMessage `json:"messages"`
	UpdatedAt    string            `json:"updated_at,omitempty"`
}

// GetChatSession loads the single active AI chat session for userID from PostgreSQL.
// If no session exists yet, it returns a clean empty session (no error).
func (s *AgentService) GetChatSession(ctx context.Context, userID string) (*AgentSessionView, error) {
	userID = strings.TrimSpace(userID)
	if userID == "" {
		return nil, ErrForbidden
	}
	empty := &AgentSessionView{
		SessionID:    "",
		Provider:     AgentProviderNvidia,
		ThinkingMode: ThinkingModeFast,
		Messages:     []json.RawMessage{},
	}
	if s.db == nil {
		return empty, nil
	}

	var row model.AIChatSession
	err := s.db.WithContext(ctx).First(&row, "user_id = ?", userID).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return empty, nil
	}
	if err != nil {
		return nil, err
	}

	var msgs []json.RawMessage
	if strings.TrimSpace(row.MessagesJSON) != "" {
		if err := json.Unmarshal([]byte(row.MessagesJSON), &msgs); err != nil {
			msgs = []json.RawMessage{}
		}
	}
	if msgs == nil {
		msgs = []json.RawMessage{}
	}

	prov := s.normalizeProvider(row.Provider)
	mode := s.normalizeThinkingMode(prov, row.ThinkingMode)

	return &AgentSessionView{
		SessionID:    row.ID,
		Provider:     prov,
		ThinkingMode: mode,
		Messages:     msgs,
		UpdatedAt:    row.UpdatedAt.UTC().Format(time.RFC3339),
	}, nil
}

// SaveChatSession atomically upserts the single active AI chat session for userID.
// Enforces strictly one session row per user (uniqueIndex on user_id).
// Saving an empty message list deletes the old session row cleanly.
func (s *AgentService) SaveChatSession(
	ctx context.Context,
	userID string,
	provider string,
	thinkingMode string,
	messages []json.RawMessage,
) (*AgentSessionView, error) {
	userID = strings.TrimSpace(userID)
	if userID == "" {
		return nil, ErrForbidden
	}
	prov := s.normalizeProvider(provider)
	mode := s.normalizeThinkingMode(prov, thinkingMode)

	// Filter to valid JSON objects only and cap length to the most recent maxPersistedAIMessages.
	clean := make([]json.RawMessage, 0, len(messages))
	for _, raw := range messages {
		trimmed := strings.TrimSpace(string(raw))
		if trimmed == "" || !json.Valid([]byte(trimmed)) {
			continue
		}
		clean = append(clean, json.RawMessage(trimmed))
	}
	if len(clean) > maxPersistedAIMessages {
		clean = clean[len(clean)-maxPersistedAIMessages:]
	}

	if len(clean) == 0 {
		if err := s.ResetChatSession(ctx, userID); err != nil {
			return nil, err
		}
		return &AgentSessionView{
			SessionID:    "",
			Provider:     prov,
			ThinkingMode: mode,
			Messages:     []json.RawMessage{},
		}, nil
	}

	// Trim oldest entries if total serialized payload exceeds safety cap.
	encoded, err := json.Marshal(clean)
	if err != nil {
		return nil, fmt.Errorf("%w: gagal menyerialisasi pesan chat", ErrInvalidInput)
	}
	for len(encoded) > maxPersistedAISessionLen && len(clean) > 1 {
		clean = clean[1:]
		encoded, err = json.Marshal(clean)
		if err != nil {
			return nil, fmt.Errorf("%w: gagal menyerialisasi pesan chat", ErrInvalidInput)
		}
	}

	now := s.now().UTC()
	if s.db == nil {
		return &AgentSessionView{
			SessionID:    "ais_mem_" + shortID(),
			Provider:     prov,
			ThinkingMode: mode,
			Messages:     clean,
			UpdatedAt:    now.Format(time.RFC3339),
		}, nil
	}

	row := model.AIChatSession{
		ID:           "ais_" + shortID(),
		UserID:       userID,
		Provider:     prov,
		ThinkingMode: mode,
		MessagesJSON: string(encoded),
		CreatedAt:    now,
		UpdatedAt:    now,
	}

	// Upsert strictly on user_id so each account can only ever have one active session row.
	if err := s.db.WithContext(ctx).Clauses(clause.OnConflict{
		Columns: []clause.Column{{Name: "user_id"}},
		DoUpdates: clause.AssignmentColumns([]string{
			"provider",
			"thinking_mode",
			"messages_json",
			"updated_at",
		}),
	}).Create(&row).Error; err != nil {
		return nil, err
	}

	// Read back persisted ID in case an existing session row was updated.
	var stored model.AIChatSession
	if err := s.db.WithContext(ctx).Select("id", "updated_at").First(&stored, "user_id = ?", userID).Error; err == nil {
		row.ID = stored.ID
		row.UpdatedAt = stored.UpdatedAt
	}

	return &AgentSessionView{
		SessionID:    row.ID,
		Provider:     prov,
		ThinkingMode: mode,
		Messages:     clean,
		UpdatedAt:    row.UpdatedAt.UTC().Format(time.RFC3339),
	}, nil
}

// ResetChatSession permanently deletes the user's single active AI chat session in PostgreSQL
// so the next interaction starts completely fresh from zero.
func (s *AgentService) ResetChatSession(ctx context.Context, userID string) error {
	userID = strings.TrimSpace(userID)
	if userID == "" {
		return ErrForbidden
	}
	if s.db == nil {
		return nil
	}
	return s.db.WithContext(ctx).Where("user_id = ?", userID).Delete(&model.AIChatSession{}).Error
}
