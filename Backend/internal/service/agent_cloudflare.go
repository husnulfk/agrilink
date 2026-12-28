package service

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"agrilink/internal/config"
)

// ============================================================================
// CLOUDFLARE WORKERS AI BACKUP ORCHESTRATOR — GEMMA 4 26B (@cf/google/gemma-4-26b-a4b-it)
// OpenAI-compatible endpoint:
//   POST https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1/chat/completions
// Used transparently as a high-availability backup under the "gemini" (Gemma 4 26B)
// engine whenever Google AI Studio hits HTTP 503/429 or has no key configured.
// ============================================================================

type cloudflareChatReq struct {
	Model              string              `json:"model"`
	Messages           []nvidiaChatMessage `json:"messages"`
	Tools              []nvidiaToolDef     `json:"tools,omitempty"`
	ToolChoice         any                 `json:"tool_choice,omitempty"`
	Temperature        float64             `json:"temperature"`
	MaxTokens          int                 `json:"max_tokens"`
	Stream             bool                `json:"stream"`
	ResponseFormat     map[string]any      `json:"response_format,omitempty"`
	ChatTemplateKwargs map[string]any      `json:"chat_template_kwargs,omitempty"`
}

type cloudflareChatResp struct {
	Choices []struct {
		Message struct {
			Role             string           `json:"role"`
			Content          string           `json:"content"`
			ReasoningContent string           `json:"reasoning_content"`
			Reasoning        string           `json:"reasoning"`
			ToolCalls        []nvidiaToolCall `json:"tool_calls"`
		} `json:"message"`
	} `json:"choices"`
}

// WithCloudflare attaches Cloudflare Workers AI credentials so the Gemma 4 26B engine
// can fail over seamlessly when Google AI Studio is busy (HTTP 503/429) or unconfigured.
func (s *AgentService) WithCloudflare(cfg config.CloudflareConfig) *AgentService {
	cfg.AccountID = strings.TrimSpace(cfg.AccountID)
	cfg.BaseURL = strings.TrimRight(strings.TrimSpace(cfg.BaseURL), "/")
	if strings.TrimSpace(cfg.Model) == "" {
		cfg.Model = "@cf/google/gemma-4-26b-a4b-it"
	}
	if cfg.Timeout <= 0 {
		cfg.Timeout = 50 * time.Second
	}
	clientTimeout := cfg.Timeout
	if clientTimeout < 50*time.Second {
		clientTimeout = 50 * time.Second
	}
	s.cloudflareCfg = cfg
	s.cloudflareClient = &http.Client{Timeout: clientTimeout}
	return s
}

func (s *AgentService) hasCloudflareConfig() bool {
	return len(s.cloudflareCfg.APITokens) > 0 &&
		(s.cloudflareCfg.AccountID != "" || s.cloudflareCfg.BaseURL != "")
}

func (s *AgentService) cloudflareEndpoint() string {
	if s.cloudflareCfg.BaseURL != "" {
		return s.cloudflareCfg.BaseURL + "/chat/completions"
	}
	return fmt.Sprintf("https://api.cloudflare.com/client/v4/accounts/%s/ai/v1/chat/completions", s.cloudflareCfg.AccountID)
}

func (s *AgentService) runCloudflareFarmerMarketing(ctx context.Context, in FarmerMarketingInput) (*AgentResponse, error) {
	userContent := any(farmerMarketingUserText(in))
	if _, _, ok := parseDataURL(in.PhotoDataURL); ok {
		userContent = []map[string]any{
			{"type": "text", "text": farmerMarketingUserText(in)},
			{"type": "image_url", "image_url": map[string]any{"url": in.PhotoDataURL}},
		}
	}

	rawJSON, steps, toolsUsed, _, _, _, thinking, err := s.executeCloudflareLoop(
		ctx, farmerMarketingSystemPrompt+"\n"+openaiFarmerMarketingJSONInstruction, nil, userContent, openaiFarmerMarketingTools(), in.ThinkingMode, 0, 0,
	)
	if err != nil {
		return nil, err
	}
	parsed, err := parseFarmerMarketingJSON(rawJSON, steps, toolsUsed, thinking)
	if err != nil {
		return nil, err
	}
	parsed.Model = s.cloudflareCfg.Model
	return parsed, nil
}

func (s *AgentService) runCloudflareBuyerSourcing(ctx context.Context, in BuyerSourcingInput) (*AgentResponse, error) {
	catalogHint := s.activeCatalogNamesHint(ctx, in.BuyerLat, in.BuyerLng)
	rawJSON, steps, toolsUsed, seenOffers, capturedAction, capturedAllocs, thinking, err := s.executeCloudflareLoopCanonical(
		ctx, buyerSourcingSystemPrompt+"\n"+openaiBuyerSourcingJSONInstruction, in.ContextSummary, firstNonEmptyCanonical(in.CanonicalHistory, in.History), buyerSourcingUserTextWithCatalog(in, catalogHint), openaiBuyerSourcingTools(), in.ThinkingMode, in.BuyerLat, in.BuyerLng,
	)
	if err != nil {
		if recovered := synthesizeBuyerResponseFromTools(in, steps, toolsUsed, seenOffers, capturedAction, capturedAllocs, thinking, s.cloudflareCfg.Model); recovered != nil {
			s.logger.Warn("cloudflare phase 2 failed after phase 1 tools succeeded; returning grounded tool synthesis", "error", err, "allocs", len(capturedAllocs), "offers", len(seenOffers))
			return recovered, nil
		}
		return nil, err
	}
	parsed, err := parseBuyerSourcingJSON(in, rawJSON, steps, toolsUsed, seenOffers, capturedAction, capturedAllocs, thinking)
	if err != nil {
		if recovered := synthesizeBuyerResponseFromTools(in, steps, toolsUsed, seenOffers, capturedAction, capturedAllocs, thinking, s.cloudflareCfg.Model); recovered != nil {
			s.logger.Warn("cloudflare phase 2 json invalid after phase 1 tools succeeded; returning grounded tool synthesis", "error", err)
			return recovered, nil
		}
		return nil, err
	}
	parsed.Model = s.cloudflareCfg.Model
	return parsed, nil
}

// decodeToolCallArgsList decodes one or more JSON objects from a tool call's arguments string.
// Cloudflare Gemma 4 occasionally concatenates multiple JSON objects into a single arguments field
// (e.g. `{"commodity":"Mangga"}{"commodity":"Jeruk"}`); decoding in a loop preserves all of them.
func decodeToolCallArgsList(raw string) []map[string]any {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return []map[string]any{{}}
	}
	var out []map[string]any
	dec := json.NewDecoder(strings.NewReader(trimmed))
	dec.UseNumber()
	for {
		var m map[string]any
		if err := dec.Decode(&m); err != nil {
			break
		}
		if m != nil {
			out = append(out, m)
		}
		if len(out) >= maxToolCallsPerIter {
			break
		}
	}
	if len(out) == 0 {
		return []map[string]any{{}}
	}
	return out
}

func (s *AgentService) executeCloudflareLoop(
	ctx context.Context,
	systemPrompt string,
	history []AgentChatTurn,
	userContent any,
	tools []nvidiaToolDef,
	thinkingMode string,
	buyerLat, buyerLng float64,
) (string, []string, []string, []farmerSearchOffer, *AgentUIAction, []poolingAllocationLine, string, error) {
	return s.executeCloudflareLoopCanonical(ctx, systemPrompt, "", canonicalFromTurns(history), userContent, tools, thinkingMode, buyerLat, buyerLng)
}

func (s *AgentService) executeCloudflareLoopCanonical(
	ctx context.Context,
	systemPrompt string,
	contextSummary string,
	history []CanonicalMessage,
	userContent any,
	tools []nvidiaToolDef,
	thinkingMode string,
	buyerLat, buyerLng float64,
) (string, []string, []string, []farmerSearchOffer, *AgentUIAction, []poolingAllocationLine, string, error) {
	messages := AdaptMessagesForOpenAI(systemPrompt, contextSummary, history, userContent)

	// Cloudflare Workers AI serves Gemma 4 26B at ~40 tok/s without a thinking-token cap:
	// enabling raw `enable_thinking: true` on large tool-calling prompts burns 1,500–2,500+
	// scratchpad tokens (40–65s) and deterministically times out before returning tool calls.
	// Keep Phase 1 tool selection crisp (`enable_thinking: false`, ~2s) and channel Deep mode
	// into structured analytical reasoning in Phase 2 once live PostgreSQL tool data is fetched.
	phase1MaxTokens := 1536
	if thinkingMode == ThinkingModeDeep {
		phase1MaxTokens = 2048
		emitAgentStep(ctx, "Menjalankan analisis mendalam pada Gemma 4 26B (Cloudflare)...")
	}
	phase1Thinking := map[string]any{"enable_thinking": false}

	var steps []string
	var seenOffers []farmerSearchOffer
	var capturedAction *AgentUIAction
	var capturedAllocs []poolingAllocationLine
	var thinkingParts []string
	toolsUsedSet := make(map[string]struct{})
	seenToolCalls := make(map[string]struct{})
	var lastContent string

	// Phase 1: OpenAI-compatible tool calling loop (max 3 iterations, with time-budget & dedup guards).
	for iter := 0; iter < maxAgentToolIterations; iter++ {
		if iter > 0 && !hasTimeBudgetForAnotherToolIter(ctx, s.cloudflareCfg.Timeout) {
			emitAgentStep(ctx, "Data katalog sudah cukup, langsung menyusun ringkasan akhir...")
			break
		}
		req := cloudflareChatReq{
			Model:              s.cloudflareCfg.Model,
			Messages:           messages,
			Tools:              tools,
			ToolChoice:         "auto",
			Temperature:        0.3,
			MaxTokens:          phase1MaxTokens,
			Stream:             false,
			ChatTemplateKwargs: phase1Thinking,
		}
		resp, err := s.callCloudflareWithRotation(ctx, req)
		if err != nil {
			return "", steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), err
		}
		if len(resp.Choices) == 0 {
			return "", steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), errors.New("empty cloudflare response")
		}

		msg := resp.Choices[0].Message
		reasoningTxt := firstNonEmpty(strings.TrimSpace(msg.ReasoningContent), strings.TrimSpace(msg.Reasoning))
		if reasoningTxt != "" {
			thinkingParts = append(thinkingParts, reasoningTxt)
			if sLine := summarizeThoughtStep(reasoningTxt); sLine != "" {
				emitAgentStep(ctx, sLine)
			}
		}
		embeddedThink, cleanContent := splitThinkTags(msg.Content)
		if embeddedThink != "" {
			thinkingParts = append(thinkingParts, embeddedThink)
			if sLine := summarizeThoughtStep(embeddedThink); sLine != "" {
				emitAgentStep(ctx, sLine)
			}
		}

		var assistantContent any
		if cleanContent != "" {
			assistantContent = cleanContent
		}
		messages = append(messages, nvidiaChatMessage{
			Role:      "assistant",
			Content:   assistantContent,
			ToolCalls: msg.ToolCalls,
		})

		if len(msg.ToolCalls) == 0 {
			lastContent = cleanContent
			break
		}

		newCalls := 0
		executedThisIter := 0
		for _, tc := range msg.ToolCalls {
			argsList := decodeToolCallArgsList(tc.Function.Arguments)
			batchResults := make([]any, 0, len(argsList))
			for _, args := range argsList {
				sig := toolCallSignature(tc.Function.Name, args)
				var out any
				if _, dup := seenToolCalls[sig]; dup {
					out = map[string]any{
						"already_checked": true,
						"note":            "Parameter ini sudah dicek sebelumnya dengan hasil sama. Jangan panggil ulang tool ini, langsung susun jawaban akhir JSON.",
					}
				} else if executedThisIter >= maxToolCallsPerIter {
					out = map[string]any{
						"skipped": true,
						"note":    "Batas panggilan tool per putaran tercapai. Gunakan data yang sudah ada dan langsung susun jawaban akhir JSON.",
					}
				} else {
					seenToolCalls[sig] = struct{}{}
					toolsUsedSet[tc.Function.Name] = struct{}{}
					newCalls++
					executedThisIter++
					var stepDesc string
					stepDesc, out = s.dispatchTool(ctx, tc.Function.Name, args, buyerLat, buyerLng, &seenOffers, &capturedAction, &capturedAllocs)
					steps = append(steps, stepDesc)
					emitAgentStep(ctx, stepDesc)
				}
				batchResults = append(batchResults, out)
			}
			var payloadOut any = batchResults[0]
			if len(batchResults) > 1 {
				payloadOut = map[string]any{"results": batchResults}
			}
			resBytes, _ := json.Marshal(payloadOut)
			messages = append(messages, nvidiaChatMessage{
				Role:       "tool",
				ToolCallID: tc.ID,
				Name:       tc.Function.Name,
				Content:    string(resBytes),
			})
		}
		if newCalls == 0 {
			emitAgentStep(ctx, "Menghentikan pengulangan pencarian, menyusun jawaban akhir...")
			break
		}
		// If a calculator tool already computed exact grounded allocations (shopping basket / pooling),
		// jump straight to Phase 2 JSON synthesis instead of burning an extra 15-25s Phase 1 round-trip.
		if len(capturedAllocs) > 0 {
			emitAgentStep(ctx, "Perhitungan DB selesai, langsung menyusun jawaban akhir terverifikasi...")
			break
		}
	}

	// If Cloudflare Gemma 4 already emitted valid JSON directly after tool calls, return immediately!
	if candidate := extractJSONObject(lastContent); candidate != "" && json.Valid([]byte(candidate)) {
		return candidate, steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), nil
	}

	// Phase 2: Explicit final JSON synthesis turn.
	emitAgentStep(ctx, "Memverifikasi kecocokan data DB & menyusun jawaban akhir...")
	phase2Prompt := "Berdasarkan seluruh hasil tool di atas, keluarkan HANYA objek JSON akhir yang valid sesuai format tanpa teks tambahan. Buat reasoning tiap kartu singkat padat (1 kalimat) agar respons cepat dan akurat."
	phase2MaxTokens := 2048
	if thinkingMode == ThinkingModeDeep {
		phase2Prompt = "Mode Analisis Mendalam: berdasarkan seluruh hasil tool di atas, jelaskan analisis perbandingan harga petani vs pasar, pertimbangan mutu/min. order, rincian subtotal & status budget secara terstruktur dan tajam di field reply serta agent_steps, lalu keluarkan HANYA objek JSON akhir yang valid tanpa teks tambahan."
		phase2MaxTokens = 2560
	}
	messages = append(messages, nvidiaChatMessage{
		Role:    "user",
		Content: phase2Prompt,
	})

	finalReq := cloudflareChatReq{
		Model:              s.cloudflareCfg.Model,
		Messages:           messages,
		Tools:              tools,
		ToolChoice:         "none",
		Temperature:        0.2,
		MaxTokens:          phase2MaxTokens,
		Stream:             false,
		ResponseFormat:     map[string]any{"type": "json_object"},
		ChatTemplateKwargs: map[string]any{"enable_thinking": false},
	}
	finalResp, err := s.callCloudflareWithRotation(ctx, finalReq)
	if err != nil && (strings.Contains(err.Error(), "http 400") || strings.Contains(err.Error(), "http 422")) {
		finalReq.ResponseFormat = nil
		finalResp, err = s.callCloudflareWithRotation(ctx, finalReq)
	}
	if err != nil {
		return "", steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), err
	}
	if len(finalResp.Choices) == 0 {
		return "", steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), errors.New("empty final cloudflare response")
	}
	fMsg := finalResp.Choices[0].Message
	if r := firstNonEmpty(strings.TrimSpace(fMsg.ReasoningContent), strings.TrimSpace(fMsg.Reasoning)); r != "" {
		thinkingParts = append(thinkingParts, r)
	}
	if embeddedThink, _ := splitThinkTags(fMsg.Content); embeddedThink != "" {
		thinkingParts = append(thinkingParts, embeddedThink)
	}

	raw := extractJSONObject(fMsg.Content)
	if raw == "" {
		return "", steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), errors.New("empty final cloudflare json content")
	}
	return raw, steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), nil
}

func (s *AgentService) callCloudflareWithRotation(ctx context.Context, payload cloudflareChatReq) (*cloudflareChatResp, error) {
	if !s.hasCloudflareConfig() {
		return nil, errors.New("cloudflare workers ai is not configured")
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}

	tokens := s.cloudflareCfg.APITokens
	client := s.cloudflareClient
	if client == nil {
		client = &http.Client{Timeout: 50 * time.Second}
	}
	endpoint := s.cloudflareEndpoint()
	startIdx := int(s.cloudflareKeyIdx.Add(1)-1) % len(tokens)
	maxAttempts := len(tokens)
	if maxAttempts < 2 {
		maxAttempts = 2
	}

	var lastErr error
	for attempt := 0; attempt < maxAttempts; attempt++ {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if attempt >= len(tokens) {
			if err := sleepWithContext(ctx, 400*time.Millisecond); err != nil {
				return nil, err
			}
		}

		tok := tokens[(startIdx+attempt)%len(tokens)]
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
		if err != nil {
			return nil, err
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+tok)

		resp, err := client.Do(req)
		if err != nil {
			lastErr = err
			// Do not burn a second slow attempt on timeout when cycling back to the same single token.
			if attempt+1 >= len(tokens) && (errors.Is(err, context.DeadlineExceeded) || strings.Contains(strings.ToLower(err.Error()), "timeout")) {
				return nil, err
			}
			continue
		}
		raw, readErr := io.ReadAll(io.LimitReader(resp.Body, maxAIBodyBytes))
		_ = resp.Body.Close()
		if readErr != nil {
			lastErr = readErr
			continue
		}

		if isTransientGeminiStatus(resp.StatusCode) {
			lastErr = fmt.Errorf("cloudflare http %d: %s", resp.StatusCode, truncateText(strings.TrimSpace(string(raw)), 180))
			continue
		}
		if isKeyAuthGeminiStatus(resp.StatusCode) {
			lastErr = fmt.Errorf("cloudflare http %d: %s", resp.StatusCode, truncateText(strings.TrimSpace(string(raw)), 180))
			if attempt+1 < len(tokens) {
				continue
			}
			return nil, lastErr
		}
		if resp.StatusCode < 200 || resp.StatusCode >= 300 {
			return nil, fmt.Errorf("cloudflare http %d: %s", resp.StatusCode, strings.TrimSpace(string(raw)))
		}

		var out cloudflareChatResp
		if err := json.Unmarshal(raw, &out); err != nil {
			return nil, fmt.Errorf("decode cloudflare response: %w", err)
		}
		return &out, nil
	}

	if lastErr == nil {
		lastErr = errors.New("all cloudflare tokens exhausted")
	}
	return nil, lastErr
}
