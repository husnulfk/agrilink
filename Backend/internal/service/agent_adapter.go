package service

import (
	"fmt"
	"strings"
	"time"

	"agrilink/internal/model"
)

// CanonicalMessage is the provider-neutral internal representation of a chat turn.
// Tool calls and reasoning traces are flattened to plain summaries so any model
// (Gemini/Gemma or NVIDIA Nemotron) can continue a conversation seamlessly.
type CanonicalMessage struct {
	Role              string
	Content           string
	ToolName          string
	ToolResultSummary string
	CreatedAt         time.Time
}

func canonicalFromTurns(turns []AgentChatTurn) []CanonicalMessage {
	if len(turns) == 0 {
		return nil
	}
	out := make([]CanonicalMessage, 0, len(turns))
	for _, t := range turns {
		out = append(out, CanonicalMessage{
			Role:    t.Role,
			Content: t.Text,
		})
	}
	return out
}

func canonicalFromDBMessages(rows []model.AIChatMessage) []CanonicalMessage {
	if len(rows) == 0 {
		return nil
	}
	out := make([]CanonicalMessage, 0, len(rows))
	for _, r := range rows {
		out = append(out, CanonicalMessage{
			Role:              r.Role,
			Content:           r.Content,
			ToolName:          r.ToolName,
			ToolResultSummary: r.ToolResultSummary,
			CreatedAt:         r.CreatedAt,
		})
	}
	return out
}

// flattenCanonicalContent strips provider-specific <think> traces and appends any
// tool call summary as plain text so fallback models inherit tool facts without raw tool_calls.
func flattenCanonicalContent(m CanonicalMessage) string {
	_, cleaned := splitThinkTags(m.Content)
	base := strings.TrimSpace(cleaned)
	toolName := strings.TrimSpace(m.ToolName)
	toolSummary := strings.TrimSpace(m.ToolResultSummary)
	if toolName != "" || toolSummary != "" {
		label := firstNonEmpty(toolName, "Tool DB")
		note := fmt.Sprintf("[Konteks Tool: %s -> %s]", label, firstNonEmpty(toolSummary, "selesai"))
		if base == "" {
			base = note
		} else {
			base = base + "\n" + note
		}
	}
	return truncateText(base, maxAgentHistoryCharsPerTurn-3)
}

func trimCanonicalHistory(msgs []CanonicalMessage) []CanonicalMessage {
	if len(msgs) == 0 {
		return nil
	}
	if len(msgs) > maxCanonicalHistoryMessages {
		msgs = msgs[len(msgs)-maxCanonicalHistoryMessages:]
	}
	kept := make([]CanonicalMessage, 0, len(msgs))
	totalChars := 0
	for i := len(msgs) - 1; i >= 0; i-- {
		flat := flattenCanonicalContent(msgs[i])
		if flat == "" {
			continue
		}
		if len(kept) > 0 && totalChars+len(flat) > maxAgentHistoryTotalChars {
			break
		}
		m := msgs[i]
		m.Content = flat
		m.ToolName = ""
		m.ToolResultSummary = ""
		kept = append(kept, m)
		totalChars += len(flat)
	}
	for i, j := 0, len(kept)-1; i < j; i, j = i+1, j-1 {
		kept[i], kept[j] = kept[j], kept[i]
	}
	return kept
}

func composeSystemPromptWithSummary(systemPrompt, contextSummary string) string {
	summary := strings.TrimSpace(contextSummary)
	if summary == "" {
		return systemPrompt
	}
	return systemPrompt + "\n\n[Ringkasan Konteks Sesi Berjalan]\n" + summary
}

// AdaptMessagesForOpenAI converts canonical history + rolling context summary
// into OpenAI-compatible messages for NVIDIA Nemotron and Cloudflare Workers AI.
func AdaptMessagesForOpenAI(
	systemPrompt string,
	contextSummary string,
	history []CanonicalMessage,
	currentUser any,
) []nvidiaChatMessage {
	msgs := make([]nvidiaChatMessage, 0, maxCanonicalHistoryMessages+3)
	msgs = append(msgs, nvidiaChatMessage{
		Role:    "system",
		Content: composeSystemPromptWithSummary(systemPrompt, contextSummary),
	})

	hasUserTurn := false
	for _, m := range trimCanonicalHistory(history) {
		role := "user"
		if strings.EqualFold(m.Role, "assistant") || strings.EqualFold(m.Role, "model") {
			role = "assistant"
		} else if strings.EqualFold(m.Role, "system") {
			msgs = append(msgs, nvidiaChatMessage{Role: "system", Content: m.Content})
			continue
		}
		if !hasUserTurn && role != "user" {
			continue
		}
		if role == "user" {
			hasUserTurn = true
		}
		if len(msgs) > 1 && msgs[len(msgs)-1].Role == role {
			if prevStr, ok := msgs[len(msgs)-1].Content.(string); ok {
				msgs[len(msgs)-1].Content = prevStr + "\n\n" + m.Content
				continue
			}
		}
		msgs = append(msgs, nvidiaChatMessage{Role: role, Content: m.Content})
	}

	if len(msgs) > 1 && msgs[len(msgs)-1].Role == "user" {
		if prevStr, okPrev := msgs[len(msgs)-1].Content.(string); okPrev {
			if curStr, okCur := currentUser.(string); okCur {
				msgs[len(msgs)-1].Content = prevStr + "\n\n" + curStr
				return msgs
			}
		}
	}
	return append(msgs, nvidiaChatMessage{Role: "user", Content: currentUser})
}

// AdaptMessagesForGemini converts canonical history + rolling context summary
// into Gemini/Gemma systemInstruction and contents with strict user/model alternation.
func AdaptMessagesForGemini(
	systemPrompt string,
	contextSummary string,
	history []CanonicalMessage,
	currentUserParts []geminiPart,
) (*geminiContent, []geminiContent) {
	sys := &geminiContent{
		Parts: []geminiPart{{Text: composeSystemPromptWithSummary(systemPrompt, contextSummary)}},
	}
	contents := make([]geminiContent, 0, maxCanonicalHistoryMessages+2)
	for _, m := range trimCanonicalHistory(history) {
		role := "user"
		if strings.EqualFold(m.Role, "assistant") || strings.EqualFold(m.Role, "model") {
			role = "model"
		}
		if len(contents) == 0 && role != "user" {
			continue
		}
		if len(contents) > 0 && contents[len(contents)-1].Role == role {
			contents[len(contents)-1].Parts = append(contents[len(contents)-1].Parts, geminiPart{Text: m.Content})
			continue
		}
		contents = append(contents, geminiContent{
			Role:  role,
			Parts: []geminiPart{{Text: m.Content}},
		})
	}
	if len(contents) > 0 && contents[len(contents)-1].Role == "user" {
		contents[len(contents)-1].Parts = append(contents[len(contents)-1].Parts, currentUserParts...)
	} else {
		contents = append(contents, geminiContent{Role: "user", Parts: currentUserParts})
	}
	return sys, contents
}
