package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"agrilink/internal/model"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	maxPersistedAIMessages      = 60
	maxPersistedAISessionLen    = 512 * 1024 // 512 KiB per user single session guard
	maxCanonicalHistoryMessages = 10
	maxContextSummaryChars      = 480
	guestSessionTTL             = 24 * time.Hour
	authSessionTTL              = 30 * 24 * time.Hour
)

// AgentSessionView is the serialized single-session AI chat payload returned to the authenticated user.
type AgentSessionView struct {
	SessionID      string            `json:"session_id"`
	Provider       string            `json:"provider"`
	ThinkingMode   string            `json:"thinking_mode"`
	ContextSummary string            `json:"context_summary,omitempty"`
	Messages       []json.RawMessage `json:"messages"`
	LastActiveAt   string            `json:"last_active_at,omitempty"`
	ExpiresAt      string            `json:"expires_at,omitempty"`
	UpdatedAt      string            `json:"updated_at,omitempty"`
}

// GetChatSession loads the single active (non-expired) AI chat session for userID from PostgreSQL.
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

	now := s.now().UTC()
	if !row.ExpiresAt.IsZero() && row.ExpiresAt.Before(now) {
		return empty, nil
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

	view := &AgentSessionView{
		SessionID:      row.ID,
		Provider:       prov,
		ThinkingMode:   mode,
		ContextSummary: row.ContextSummary,
		Messages:       msgs,
		UpdatedAt:      row.UpdatedAt.UTC().Format(time.RFC3339),
	}
	if !row.LastActiveAt.IsZero() {
		view.LastActiveAt = row.LastActiveAt.UTC().Format(time.RFC3339)
	}
	if !row.ExpiresAt.IsZero() {
		view.ExpiresAt = row.ExpiresAt.UTC().Format(time.RFC3339)
	}
	return view, nil
}

// SaveChatSession atomically upserts the single active AI chat session for userID
// with sliding 30-day expiration.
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
	exp := now.Add(authSessionTTL)
	if s.db == nil {
		return &AgentSessionView{
			SessionID:    "ais_mem_" + shortID(),
			Provider:     prov,
			ThinkingMode: mode,
			Messages:     clean,
			LastActiveAt: now.Format(time.RFC3339),
			ExpiresAt:    exp.Format(time.RFC3339),
			UpdatedAt:    now.Format(time.RFC3339),
		}, nil
	}

	row := model.AIChatSession{
		ID:           "ais_" + shortID(),
		UserID:       userID,
		Provider:     prov,
		ThinkingMode: mode,
		MessagesJSON: string(encoded),
		LastActiveAt: now,
		ExpiresAt:    exp,
		CreatedAt:    now,
		UpdatedAt:    now,
	}

	if err := s.db.WithContext(ctx).Clauses(clause.OnConflict{
		Columns: []clause.Column{{Name: "user_id"}},
		DoUpdates: clause.AssignmentColumns([]string{
			"provider",
			"thinking_mode",
			"messages_json",
			"last_active_at",
			"expires_at",
			"updated_at",
		}),
	}).Create(&row).Error; err != nil {
		return nil, err
	}

	var stored model.AIChatSession
	if err := s.db.WithContext(ctx).Select("id", "context_summary", "updated_at").First(&stored, "user_id = ?", userID).Error; err == nil {
		row.ID = stored.ID
		row.ContextSummary = stored.ContextSummary
		row.UpdatedAt = stored.UpdatedAt
	}

	return &AgentSessionView{
		SessionID:      row.ID,
		Provider:       prov,
		ThinkingMode:   mode,
		ContextSummary: row.ContextSummary,
		Messages:       clean,
		LastActiveAt:   now.Format(time.RFC3339),
		ExpiresAt:      exp.Format(time.RFC3339),
		UpdatedAt:      row.UpdatedAt.UTC().Format(time.RFC3339),
	}, nil
}

// ResetChatSession permanently deletes the user's single active AI chat session (cascade deletes messages).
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

func computeSessionExpiry(now time.Time, role string) time.Time {
	if strings.EqualFold(role, "GUEST") {
		return now.UTC().Add(guestSessionTTL)
	}
	return now.UTC().Add(authSessionTTL)
}

func (s *AgentService) ensureActiveSession(ctx context.Context, userKey, role string) (*model.AIChatSession, error) {
	if s.db == nil || strings.TrimSpace(userKey) == "" {
		return nil, nil
	}
	userKey = strings.TrimSpace(userKey)
	role = strings.ToUpper(strings.TrimSpace(role))
	if role == "" {
		role = "BUYER"
	}
	now := s.now().UTC()

	var row model.AIChatSession
	err := s.db.WithContext(ctx).First(&row, "user_id = ?", userKey).Error
	if err == nil {
		if !row.ExpiresAt.IsZero() && row.ExpiresAt.Before(now) {
			_ = s.db.WithContext(ctx).Where("id = ?", row.ID).Delete(&model.AIChatSession{}).Error
		} else {
			updates := map[string]any{"last_active_at": now, "updated_at": now, "role": role}
			if role != "GUEST" {
				exp := computeSessionExpiry(now, role)
				updates["expires_at"] = exp
				row.ExpiresAt = exp
			}
			_ = s.db.WithContext(ctx).Model(&model.AIChatSession{}).Where("id = ?", row.ID).Updates(updates).Error
			row.LastActiveAt = now
			return &row, nil
		}
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	row = model.AIChatSession{
		ID:           "ais_" + shortID(),
		UserID:       userKey,
		Role:         role,
		Provider:     AgentProviderNvidia,
		ThinkingMode: ThinkingModeFast,
		MessagesJSON: "[]",
		LastActiveAt: now,
		ExpiresAt:    computeSessionExpiry(now, role),
		CreatedAt:    now,
		UpdatedAt:    now,
	}
	if err := s.db.WithContext(ctx).Create(&row).Error; err != nil {
		// Handle concurrent create gracefully by reading the existing row.
		if getErr := s.db.WithContext(ctx).First(&row, "user_id = ?", userKey).Error; getErr != nil {
			return nil, err
		}
	}
	return &row, nil
}

func (s *AgentService) loadRecentCanonicalMessages(ctx context.Context, sessionID string, limit int) ([]CanonicalMessage, error) {
	if s.db == nil || sessionID == "" {
		return nil, nil
	}
	if limit <= 0 || limit > maxCanonicalHistoryMessages {
		limit = maxCanonicalHistoryMessages
	}
	var rows []model.AIChatMessage
	err := s.db.WithContext(ctx).
		Where("session_id = ?", sessionID).
		Order("created_at DESC").
		Limit(limit).
		Find(&rows).Error
	if err != nil {
		return nil, err
	}
	// Reverse into chronological order.
	for i, j := 0, len(rows)-1; i < j; i, j = i+1, j-1 {
		rows[i], rows[j] = rows[j], rows[i]
	}
	return canonicalFromDBMessages(rows), nil
}

func (s *AgentService) appendCanonicalMessage(ctx context.Context, sessionID, role, content, toolName, toolSummary, provider string) {
	if s.db == nil || sessionID == "" {
		return
	}
	_, clean := splitThinkTags(content)
	msg := model.AIChatMessage{
		ID:                "aim_" + shortID(),
		SessionID:         sessionID,
		Role:              role,
		Content:           strings.TrimSpace(clean),
		ToolName:          strings.TrimSpace(toolName),
		ToolResultSummary: strings.TrimSpace(toolSummary),
		Provider:          strings.TrimSpace(provider),
		CreatedAt:         s.now().UTC(),
	}
	if msg.Content == "" && msg.ToolResultSummary == "" {
		return
	}
	_ = s.db.WithContext(ctx).Create(&msg).Error
}

func (s *AgentService) updateSessionContextSummary(ctx context.Context, sessionID, summary, provider string, isGuest bool) {
	if s.db == nil || sessionID == "" {
		return
	}
	now := s.now().UTC()
	updates := map[string]any{
		"context_summary": truncateText(summary, maxContextSummaryChars),
		"provider":        provider,
		"last_active_at":  now,
		"updated_at":      now,
	}
	if !isGuest {
		updates["expires_at"] = now.Add(authSessionTTL)
	}
	_ = s.db.WithContext(ctx).Model(&model.AIChatSession{}).Where("id = ?", sessionID).Updates(updates).Error
}

func buildRollingContextSummary(role, prevSummary, prompt, toolSummary, stateNote string) string {
	parts := make([]string, 0, 4)
	if role != "" {
		parts = append(parts, "Role: "+strings.ToUpper(role))
	}
	if clean := strings.TrimSpace(prompt); clean != "" {
		parts = append(parts, "Topik terakhir: "+truncateText(clean, 140))
	}
	if clean := strings.TrimSpace(toolSummary); clean != "" {
		parts = append(parts, "Hasil tool: "+truncateText(clean, 160))
	}
	if clean := strings.TrimSpace(stateNote); clean != "" {
		parts = append(parts, "State: "+truncateText(clean, 140))
	}
	next := strings.Join(parts, " | ")
	if next == "" {
		return truncateText(prevSummary, maxContextSummaryChars)
	}
	return truncateText(next, maxContextSummaryChars)
}

func summarizeResponseTools(resp *AgentResponse) (toolName, toolSummary string) {
	if resp == nil {
		return "", ""
	}
	if len(resp.ToolsUsed) > 0 {
		toolName = strings.Join(resp.ToolsUsed, ",")
	}
	var parts []string
	if len(resp.Recommendations) > 0 {
		var recs []string
		for i, r := range resp.Recommendations {
			if i >= 3 {
				break
			}
			recs = append(recs, fmt.Sprintf("%s %s Rp%s/kg (stok %.0fkg)", r.Commodity, r.FarmerName, formatRupiah(r.PricePerKg), r.AvailableStockKg))
		}
		parts = append(parts, strings.Join(recs, "; "))
	}
	if resp.AutofillForm != nil {
		parts = append(parts, fmt.Sprintf("Autofill %s %.0fkg @ Rp%s/kg", resp.AutofillForm.Name, resp.AutofillForm.StockKg, formatRupiah(resp.AutofillForm.PricePerKg)))
	}
	if resp.Campaign != nil {
		parts = append(parts, fmt.Sprintf("Promo %s %d%% %s", resp.Campaign.Goal, resp.Campaign.DiscountPercent, resp.Campaign.ProductName))
	}
	if resp.UIAction != nil && resp.UIAction.Type != "" && resp.UIAction.Type != "NONE" {
		parts = append(parts, "Aksi "+resp.UIAction.Type)
	}
	return toolName, strings.Join(parts, " | ")
}

// CleanupExpiredSessions deletes AI chat sessions past expires_at (messages cascade delete).
func (s *AgentService) CleanupExpiredSessions(ctx context.Context) (int64, error) {
	if s.db == nil {
		return 0, nil
	}
	now := s.now().UTC()
	tx := s.db.WithContext(ctx).
		Where("expires_at IS NOT NULL AND expires_at > ? AND expires_at < ?", time.Time{}, now).
		Delete(&model.AIChatSession{})
	return tx.RowsAffected, tx.Error
}

// StartSessionCleanupWorker periodically removes expired AI chat sessions and exits cleanly on ctx.Done().
func (s *AgentService) StartSessionCleanupWorker(ctx context.Context, interval time.Duration, logger *slog.Logger) {
	if interval <= 0 {
		interval = 6 * time.Hour
	}
	run := func() {
		deleted, err := s.CleanupExpiredSessions(ctx)
		if err != nil {
			if logger != nil && ctx.Err() == nil {
				logger.Warn("ai session cleanup failed", "error", err)
			}
			return
		}
		if deleted > 0 && logger != nil {
			logger.Info("ai session TTL cleanup completed", "deleted_sessions", deleted)
		}
	}

	run()
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			run()
		}
	}
}
