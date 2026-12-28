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
)

// ============================================================================
// NVIDIA BUILD (OPENAI-COMPATIBLE) ORCHESTRATOR — NEMOTRON 3.5 SUPER VL 120B
// Endpoint: POST https://integrate.api.nvidia.com/v1/chat/completions
// Features: parallel_tool_calls, enable_thinking (reasoning_content), multimodal vision
// ============================================================================

type nvidiaToolFunction struct {
	Name        string         `json:"name"`
	Description string         `json:"description"`
	Parameters  map[string]any `json:"parameters"`
}

type nvidiaToolDef struct {
	Type     string             `json:"type"`
	Function nvidiaToolFunction `json:"function"`
}

type nvidiaToolCall struct {
	ID       string `json:"id"`
	Type     string `json:"type"`
	Function struct {
		Name      string `json:"name"`
		Arguments string `json:"arguments"`
	} `json:"function"`
}

type nvidiaChatMessage struct {
	Role             string           `json:"role"`
	Content          any              `json:"content,omitempty"` // string or []map[string]any for vision
	ReasoningContent string           `json:"reasoning_content,omitempty"`
	ToolCalls        []nvidiaToolCall `json:"tool_calls,omitempty"`
	ToolCallID       string           `json:"tool_call_id,omitempty"`
	Name             string           `json:"name,omitempty"`
}

type nvidiaChatReq struct {
	Model              string              `json:"model"`
	Messages           []nvidiaChatMessage `json:"messages"`
	Tools              []nvidiaToolDef     `json:"tools,omitempty"`
	ToolChoice         any                 `json:"tool_choice,omitempty"`
	ParallelToolCalls  *bool               `json:"parallel_tool_calls,omitempty"`
	Temperature        float64             `json:"temperature"`
	TopP               float64             `json:"top_p"`
	MaxTokens          int                 `json:"max_tokens"`
	Seed               int                 `json:"seed"`
	Stream             bool                `json:"stream"`
	ResponseFormat     map[string]any      `json:"response_format,omitempty"`
	ChatTemplateKwargs map[string]any      `json:"chat_template_kwargs,omitempty"`
}

type nvidiaChatResp struct {
	Choices []struct {
		Message struct {
			Role             string           `json:"role"`
			Content          string           `json:"content"`
			ReasoningContent string           `json:"reasoning_content"`
			ToolCalls        []nvidiaToolCall `json:"tool_calls"`
		} `json:"message"`
	} `json:"choices"`
}

const openaiFarmerMarketingJSONInstruction = `
FORMAT OUTPUT JSON KETAT (kembalikan HANYA objek JSON valid tanpa teks pembuka/penutup):
{
  "agent_steps": ["langkah 1", "langkah 2", "langkah 3"],
  "reply": "jawaban percakapan natural & ramah dalam Bahasa Indonesia (2-3 paragraf pendek / poin markdown ringan seperti **tebal** dan daftar bernomor) yang menjawab kebutuhan user, menjelaskan perbandingan harga pasar, menyoroti keunggulan pilihan, dan menawarkan langkah selanjutnya",
  "summary": "ringkasan singkat 1 kalimat",
  "marketing_copy": "draf pesan WhatsApp siap kirim",
  "marketing": {
    "recommended_price_per_kg": 23000,
    "market_producer_price": 22500,
    "market_consumer_price": 31000,
    "pricing_rationale": "alasan penentuan harga B2B",
    "catalog_title": "judul katalog menarik",
    "catalog_description": "deskripsi katalog B2B lengkap",
    "target_segments": ["Restoran Sunda", "Katering Harian"],
    "whatsapp_pitch": "draf pesan penawaran WhatsApp ramah dan persuasif"
  }
}`

func openaiFarmerMarketingTools() []nvidiaToolDef {
	return []nvidiaToolDef{
		{
			Type: "function",
			Function: nvidiaToolFunction{
				Name:        "get_market_price",
				Description: "Mengambil harga acuan produsen, harga pasar konsumen, dan rentang harga B2B dari database untuk komoditas pertanian.",
				Parameters: map[string]any{
					"type": "object",
					"properties": map[string]any{
						"commodity": map[string]any{"type": "string", "description": "Nama atau slug komoditas"},
						"region":    map[string]any{"type": "string", "description": "Wilayah atau kabupaten tujuan/sentra panen"},
					},
					"required": []string{"commodity"},
				},
			},
		},
		{
			Type: "function",
			Function: nvidiaToolFunction{
				Name:        "get_buyer_segments",
				Description: "Mengidentifikasi segmen pembeli bisnis (restoran, katering, UMKM, kafe) yang paling relevan untuk komoditas dan volume tertentu.",
				Parameters: map[string]any{
					"type": "object",
					"properties": map[string]any{
						"commodity": map[string]any{"type": "string", "description": "Nama komoditas"},
						"volume_kg": map[string]any{"type": "number", "description": "Volume stok dalam kg"},
					},
					"required": []string{"commodity", "volume_kg"},
				},
			},
		},
	}
}

func (s *AgentService) runNvidiaFarmerMarketing(ctx context.Context, in FarmerMarketingInput) (*AgentResponse, error) {
	userContent := any(farmerMarketingUserText(in))
	if _, _, ok := parseDataURL(in.PhotoDataURL); ok {
		// Multimodal Vision input for Nemotron 3.5 Super VL
		userContent = []map[string]any{
			{"type": "text", "text": farmerMarketingUserText(in)},
			{"type": "image_url", "image_url": map[string]any{"url": in.PhotoDataURL}},
		}
	}

	rawJSON, steps, toolsUsed, _, _, _, thinking, err := s.executeNvidiaLoop(
		ctx, farmerMarketingSystemPrompt+"\n"+openaiFarmerMarketingJSONInstruction, nil, userContent, openaiFarmerMarketingTools(), in.ThinkingMode, 0, 0,
	)
	if err != nil {
		return nil, err
	}
	return parseFarmerMarketingJSON(rawJSON, steps, toolsUsed, thinking)
}

const openaiBuyerSourcingJSONInstruction = `
FORMAT OUTPUT JSON KETAT (kembalikan HANYA objek JSON valid tanpa teks pembuka/penutup):
{
  "agent_steps": ["langkah 1", "langkah 2", "langkah 3"],
  "reply": "jawaban percakapan natural & ramah dalam Bahasa Indonesia (2-3 paragraf pendek / poin markdown ringan seperti **tebal** dan daftar bernomor) yang menjawab kebutuhan user, menjelaskan perbandingan harga pasar, menyoroti keunggulan pilihan, dan menawarkan langkah selanjutnya",
  "summary": "ringkasan singkat 1 kalimat",
  "recommendations": [
    {
      "stock_id": "id stok PERSIS dari tool DB",
      "farmer_id": "id petani PERSIS dari tool DB",
      "farmer_name": "nama petani PERSIS dari tool",
      "commodity": "nama komoditas",
      "commodity_slug": "slug komoditas",
      "origin": "daerah asal",
      "price_per_kg": 9500,
      "available_stock_kg": 200,
      "quality_grade": "GRADE_A",
      "rating": 4.9,
      "reasoning": "alasan bisnis ringkas dan kuat dalam Bahasa Indonesia"
    }
  ],
  "ui_action": {
    "type": "DISPLAY_RECOMMENDED_PRODUCTS atau OPEN_PRODUCT atau OPEN_SEARCH atau OPEN_FARMER atau OPEN_PRICES atau OPEN_CATEGORIES atau OPEN_CART atau CONFIRM_ORDER atau ADD_TO_CART atau NONE",
    "label": "ringkasan aksi yang dilakukan pada layar",
    "title": "judul grid dinamis jika DISPLAY_RECOMMENDED_PRODUCTS (contoh: Rekomendasi AI: Bahan Booth Jus)",
    "product_ids": ["stock_id_1", "stock_id_2"],
    "query": "kata kunci jika OPEN_SEARCH",
    "stock_id": "stock_id PERSIS dari tool jika OPEN_PRODUCT / CONFIRM_ORDER / ADD_TO_CART",
    "commodity_slug": "commodity_slug PERSIS dari tool",
    "farmer_id": "farmer_id jika OPEN_FARMER",
    "sort": "CHEAPEST atau NEAREST atau RELEVANCE",
    "grade": "GRADE_A atau GRADE_B atau GRADE_CURAH",
    "items": [
      {
        "stock_id": "stock_id PERSIS dari tool jika multi-item",
        "commodity_slug": "slug komoditas",
        "quantity_kg": 100
      }
    ]
  },
  "clarifications": [
    {
      "id": "q1",
      "question": "Isi HANYA bila kamu perlu bertanya balik ke user (UI otomatis menambah pilihan ketik manual)",
      "allow_multi": false,
      "manual_placeholder": "Ketik jawaban sendiri...",
      "options": [
        { "label": "Pilihan 1", "value": "Pilihan 1 (kalimat natural Bahasa Indonesia, DILARANG pakai kode snake_case seperti checkout_preview)", "description": "Keterangan singkat" }
      ]
    }
  ]
}`

func openaiBuyerSourcingTools() []nvidiaToolDef {
	return []nvidiaToolDef{
		{
			Type: "function",
			Function: nvidiaToolFunction{
				Name:        "search_farmers_db",
				Description: "Mencari daftar petani aktif di database PostgreSQL (mendukung komoditas, dialek Sunda, dan farmer_name seperti Teh Sari / Kang Asep). Mengembalikan matched, rejected_insufficient_stock, dan nearest_above_budget.",
				Parameters: map[string]any{
					"type": "object",
					"properties": map[string]any{
						"commodity":        map[string]any{"type": "string", "description": "Nama komoditas yang dicari"},
						"farmer_name":      map[string]any{"type": "string", "description": "Nama petani/poktan jika user menyebut petani tertentu"},
						"min_stock":        map[string]any{"type": "number", "description": "Minimal stok dalam kg"},
						"max_price":        map[string]any{"type": "integer", "description": "Batas harga maksimal Rp/kg (0 jika tidak ada batas)"},
						"grade":            map[string]any{"type": "string", "description": "GRADE_A, GRADE_B, GRADE_CURAH, atau kosong"},
						"sort":             map[string]any{"type": "string", "description": "CHEAPEST (paling murah), NEAREST (terdekat), atau kosong"},
						"strict_min_stock": map[string]any{"type": "boolean", "description": "true jika wajib dari 1 petani saja sehingga petani berstok < min_stock gugur"},
					},
				},
			},
		},
		{
			Type: "function",
			Function: nvidiaToolFunction{
				Name:        "calculate_pooling_plan",
				Description: "Kalkulator optimasi gabungan stok multi-petani (Smart Pooling) yang menghitung pembagian kg dan total Rupiah termurah secara eksak dari database PostgreSQL.",
				Parameters: map[string]any{
					"type": "object",
					"properties": map[string]any{
						"commodity":          map[string]any{"type": "string", "description": "Nama komoditas"},
						"requested_kg":       map[string]any{"type": "number", "description": "Total kebutuhan dalam kg"},
						"max_price_per_kg":   map[string]any{"type": "integer", "description": "Batas harga maksimal per kg (0 jika bebas)"},
						"grade":              map[string]any{"type": "string", "description": "GRADE_A, GRADE_B, GRADE_CURAH, atau kosong"},
						"single_farmer_only": map[string]any{"type": "boolean", "description": "true jika wajib dari satu petani saja"},
					},
					"required": []string{"commodity", "requested_kg"},
				},
			},
		},
		{
			Type: "function",
			Function: nvidiaToolFunction{
				Name:        "calculate_shopping_basket",
				Description: "Kalkulator daftar belanja banyak komoditas dengan jumlah kg per item dan pengecekan batas total budget (Rp).",
				Parameters: map[string]any{
					"type": "object",
					"properties": map[string]any{
						"items": map[string]any{
							"type":        "array",
							"description": "Daftar komoditas beserta jumlah kg masing-masing",
							"items": map[string]any{
								"type": "object",
								"properties": map[string]any{
									"commodity":   map[string]any{"type": "string"},
									"quantity_kg": map[string]any{"type": "number"},
								},
								"required": []string{"commodity", "quantity_kg"},
							},
						},
						"total_budget_rp": map[string]any{"type": "integer", "description": "Batas total anggaran belanja dalam Rupiah (0 jika tidak ada)"},
					},
					"required": []string{"items"},
				},
			},
		},
		{
			Type: "function",
			Function: nvidiaToolFunction{
				Name:        "get_market_price",
				Description: "Mengambil harga acuan produsen dan konsumen dari database.",
				Parameters: map[string]any{
					"type": "object",
					"properties": map[string]any{
						"commodity": map[string]any{"type": "string", "description": "Nama komoditas"},
						"region":    map[string]any{"type": "string", "description": "Wilayah atau kabupaten"},
					},
					"required": []string{"commodity"},
				},
			},
		},
		{
			Type: "function",
			Function: nvidiaToolFunction{
				Name:        "display_recommended_products",
				Description: "Menampilkan daftar beberapa produk rekomendasi AI sekaligus dalam satu grid di layar utama marketplace dengan judul dinamis dan badge Pilihan AI #1 s/d #N. WAJIB dipakai untuk prompt eksploratif/konsultatif atau saat merekomendasikan beberapa produk sekaligus (menggantikan OPEN_SEARCH/OPEN_PRODUCT).",
				Parameters: map[string]any{
					"type": "object",
					"properties": map[string]any{
						"product_ids": map[string]any{
							"type":        "array",
							"description": "Daftar stock_id PERSIS dari tool DB secara berurutan (#1..#N)",
							"items":       map[string]any{"type": "string"},
						},
						"title": map[string]any{
							"type":        "string",
							"description": "Judul dinamis grid rekomendasi (contoh: Rekomendasi AI: Bahan Booth Jus)",
						},
					},
					"required": []string{"product_ids", "title"},
				},
			},
		},
		{
			Type: "function",
			Function: nvidiaToolFunction{
				Name:        "control_marketplace_ui",
				Description: "Menggerakkan layar aplikasi AgriLink: OPEN_SEARCH (hanya bila user minta cari/filter katalog umum), OPEN_PRODUCT (hanya bila user eksplisit pilih 1 produk spesifik), OPEN_FARMER, OPEN_PRICES, OPEN_CATEGORIES, OPEN_CART, OPEN_HOME, CONFIRM_ORDER (wajib untuk aksi pesan), ADD_TO_CART, atau NONE.",
				Parameters: map[string]any{
					"type": "object",
					"properties": map[string]any{
						"action":         map[string]any{"type": "string", "description": "OPEN_SEARCH, OPEN_PRODUCT, OPEN_FARMER, OPEN_PRICES, OPEN_CATEGORIES, OPEN_CART, OPEN_HOME, CONFIRM_ORDER, ADD_TO_CART, atau NONE"},
						"label":          map[string]any{"type": "string", "description": "Ringkasan aksi dalam Bahasa Indonesia"},
						"query":          map[string]any{"type": "string", "description": "Kata kunci pencarian untuk OPEN_SEARCH"},
						"category":       map[string]any{"type": "string", "description": "Kode kategori opsional"},
						"grade":          map[string]any{"type": "string", "description": "GRADE_A, GRADE_B, GRADE_CURAH"},
						"harvest":        map[string]any{"type": "string", "description": "TODAY, TOMORROW, NEXT3"},
						"price_range":    map[string]any{"type": "string", "description": "UNDER15, MID15_25, OVER25"},
						"sort":           map[string]any{"type": "string", "description": "CHEAPEST, NEAREST, RELEVANCE"},
						"stock_id":       map[string]any{"type": "string", "description": "stock_id PERSIS dari tool DB"},
						"commodity_slug": map[string]any{"type": "string", "description": "commodity_slug PERSIS dari tool DB"},
						"farmer_id":      map[string]any{"type": "string", "description": "farmer_id PERSIS dari tool DB"},
						"quantity_kg":    map[string]any{"type": "number", "description": "Jumlah kg untuk ADD_TO_CART / CONFIRM_ORDER"},
						"items": map[string]any{
							"type":        "array",
							"description": "Daftar barang untuk ADD_TO_CART / CONFIRM_ORDER beberapa item sekaligus",
							"items": map[string]any{
								"type": "object",
								"properties": map[string]any{
									"stock_id":       map[string]any{"type": "string"},
									"commodity_slug": map[string]any{"type": "string"},
									"quantity_kg":    map[string]any{"type": "number"},
								},
								"required": []string{"stock_id", "quantity_kg"},
							},
						},
					},
					"required": []string{"action"},
				},
			},
		},
	}
}

func (s *AgentService) runNvidiaBuyerSourcing(ctx context.Context, in BuyerSourcingInput) (*AgentResponse, error) {
	catalogHint := s.activeCatalogNamesHint(ctx, in.BuyerLat, in.BuyerLng)
	rawJSON, steps, toolsUsed, seenOffers, capturedAction, capturedAllocs, thinking, err := s.executeNvidiaLoopCanonical(
		ctx, buyerSourcingSystemPrompt+"\n"+openaiBuyerSourcingJSONInstruction, in.ContextSummary, firstNonEmptyCanonical(in.CanonicalHistory, in.History), buyerSourcingUserTextWithCatalog(in, catalogHint), openaiBuyerSourcingTools(), in.ThinkingMode, in.BuyerLat, in.BuyerLng,
	)
	if err != nil {
		if recovered := synthesizeBuyerResponseFromTools(in, steps, toolsUsed, seenOffers, capturedAction, capturedAllocs, thinking, s.nvidiaCfg.Model); recovered != nil {
			s.logger.Warn("nvidia phase 2 failed after phase 1 tools succeeded; returning grounded tool synthesis", "error", err, "allocs", len(capturedAllocs), "offers", len(seenOffers))
			return recovered, nil
		}
		return nil, err
	}
	parsed, err := parseBuyerSourcingJSON(in, rawJSON, steps, toolsUsed, seenOffers, capturedAction, capturedAllocs, thinking)
	if err != nil {
		if recovered := synthesizeBuyerResponseFromTools(in, steps, toolsUsed, seenOffers, capturedAction, capturedAllocs, thinking, s.nvidiaCfg.Model); recovered != nil {
			s.logger.Warn("nvidia phase 2 json invalid after phase 1 tools succeeded; returning grounded tool synthesis", "error", err)
			return recovered, nil
		}
		return nil, err
	}
	return parsed, nil
}

func appendOpenAIHistoryMessages(messages []nvidiaChatMessage, history []AgentChatTurn, userContent any) []nvidiaChatMessage {
	hasUserTurn := false
	for _, turn := range trimHistoryForLLM(history) {
		txt := turn.Text
		role := "user"
		if strings.EqualFold(turn.Role, "assistant") || strings.EqualFold(turn.Role, "model") {
			role = "assistant"
		}
		// Strict chat templates (Gemma 4 / Nemotron) require first non-system turn to be "user".
		if !hasUserTurn && role != "user" {
			continue
		}
		if role == "user" {
			hasUserTurn = true
		}
		// Merge consecutive turns of the same role so alternation stays strictly valid.
		if len(messages) > 0 && messages[len(messages)-1].Role == role {
			if prevStr, ok := messages[len(messages)-1].Content.(string); ok {
				messages[len(messages)-1].Content = prevStr + "\n\n" + txt
				continue
			}
		}
		messages = append(messages, nvidiaChatMessage{Role: role, Content: txt})
	}
	if len(messages) > 0 && messages[len(messages)-1].Role == "user" {
		if prevStr, okPrev := messages[len(messages)-1].Content.(string); okPrev {
			if curStr, okCur := userContent.(string); okCur {
				messages[len(messages)-1].Content = prevStr + "\n\n" + curStr
				return messages
			}
		}
	}
	return append(messages, nvidiaChatMessage{Role: "user", Content: userContent})
}

func (s *AgentService) executeNvidiaLoop(
	ctx context.Context,
	systemPrompt string,
	history []AgentChatTurn,
	userContent any,
	tools []nvidiaToolDef,
	thinkingMode string,
	buyerLat, buyerLng float64,
) (string, []string, []string, []farmerSearchOffer, *AgentUIAction, []poolingAllocationLine, string, error) {
	return s.executeNvidiaLoopCanonical(ctx, systemPrompt, "", canonicalFromTurns(history), userContent, tools, thinkingMode, buyerLat, buyerLng)
}

func (s *AgentService) executeNvidiaLoopCanonical(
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

	// Native NVIDIA Nemotron 3.5 Super VL hybrid reasoning controls:
	// - fast:     enable_thinking: false (max_tokens 2048)
	// - balanced: enable_thinking: true, medium_effort: true (max_tokens 4096)
	// - deep:     enable_thinking: true (full thinking, max_tokens 8192)
	templateKwargs := map[string]any{"enable_thinking": false}
	phase1MaxTokens := 2048
	switch thinkingMode {
	case ThinkingModeBalanced:
		templateKwargs = map[string]any{
			"enable_thinking": true,
			"medium_effort":   true,
		}
		phase1MaxTokens = 4096
	case ThinkingModeDeep:
		templateKwargs = map[string]any{
			"enable_thinking": true,
		}
		phase1MaxTokens = 8192
	}

	parallelTrue := true
	var steps []string
	var seenOffers []farmerSearchOffer
	var capturedAction *AgentUIAction
	var capturedAllocs []poolingAllocationLine
	var thinkingParts []string
	toolsUsedSet := make(map[string]struct{})
	seenToolCalls := make(map[string]struct{})
	var lastContent string

	// Phase 1: OpenAI-compatible parallel tool calling loop (max 3 iterations, with time-budget & dedup guards).
	for iter := 0; iter < maxAgentToolIterations; iter++ {
		if iter > 0 && !hasTimeBudgetForAnotherToolIter(ctx, s.nvidiaCfg.Timeout) {
			emitAgentStep(ctx, "Data katalog sudah cukup, langsung menyusun ringkasan akhir...")
			break
		}
		req := nvidiaChatReq{
			Model:              s.nvidiaCfg.Model,
			Messages:           messages,
			Tools:              tools,
			ToolChoice:         "auto",
			ParallelToolCalls:  &parallelTrue,
			Temperature:        0.6,
			TopP:               0.95,
			MaxTokens:          phase1MaxTokens,
			Seed:               42,
			Stream:             false,
			ChatTemplateKwargs: templateKwargs,
		}

		resp, err := s.callNvidiaWithRotation(ctx, req)
		if err != nil && thinkingMode == ThinkingModeBalanced && (strings.Contains(err.Error(), "http 400") || strings.Contains(err.Error(), "http 422")) {
			// Graceful fallback if a specific NIM version doesn't accept medium_effort
			req.ChatTemplateKwargs = map[string]any{"enable_thinking": true}
			resp, err = s.callNvidiaWithRotation(ctx, req)
		}
		if err != nil {
			return "", steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), err
		}
		if len(resp.Choices) == 0 {
			return "", steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), errors.New("empty nvidia response")
		}

		msg := resp.Choices[0].Message
		if r := strings.TrimSpace(msg.ReasoningContent); r != "" {
			thinkingParts = append(thinkingParts, r)
			if sLine := summarizeThoughtStep(r); sLine != "" {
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

		// Record assistant turn cleanly (omit empty content when tool_calls are present)
		var assistantContent any
		if cleanContent != "" {
			assistantContent = cleanContent
		}
		assistantTurn := nvidiaChatMessage{
			Role:      "assistant",
			Content:   assistantContent,
			ToolCalls: msg.ToolCalls,
		}
		messages = append(messages, assistantTurn)

		if len(msg.ToolCalls) == 0 {
			lastContent = cleanContent
			break
		}

		// Execute parallel tool calls returned by Nemotron (deduplicated & capped to prevent infinite loops).
		newCalls := 0
		executedThisIter := 0
		for _, tc := range msg.ToolCalls {
			var args map[string]any
			if strings.TrimSpace(tc.Function.Arguments) != "" {
				dec := json.NewDecoder(strings.NewReader(tc.Function.Arguments))
				dec.UseNumber()
				_ = dec.Decode(&args)
			}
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
			resBytes, _ := json.Marshal(out)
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
	}

	// If Nemotron already emitted valid JSON directly after tool calls, use it right away!
	if candidate := extractJSONObject(lastContent); candidate != "" && json.Valid([]byte(candidate)) {
		return candidate, steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), nil
	}

	// Phase 2: Explicit final JSON synthesis turn (disable further tool calls).
	emitAgentStep(ctx, "Memverifikasi kecocokan data DB & menyusun jawaban akhir...")
	messages = append(messages, nvidiaChatMessage{
		Role:    "user",
		Content: "Berdasarkan seluruh hasil tool di atas, keluarkan HANYA objek JSON akhir yang valid sesuai format tanpa teks tambahan.",
	})

	finalReq := nvidiaChatReq{
		Model:          s.nvidiaCfg.Model,
		Messages:       messages,
		Tools:          tools,
		ToolChoice:     "none",
		Temperature:    0.2,
		TopP:           0.95,
		MaxTokens:      3072,
		Seed:           42,
		Stream:         false,
		ResponseFormat: map[string]any{"type": "json_object"},
		ChatTemplateKwargs: map[string]any{
			"enable_thinking": false, // Final formatting step skips extra thinking latency
		},
	}

	finalResp, err := s.callNvidiaWithRotation(ctx, finalReq)
	if err != nil && (strings.Contains(err.Error(), "http 400") || strings.Contains(err.Error(), "http 422")) {
		// Graceful fallback if a specific NIM deployment rejects response_format alongside tool history
		finalReq.ResponseFormat = nil
		finalResp, err = s.callNvidiaWithRotation(ctx, finalReq)
	}
	if err != nil {
		return "", steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), err
	}
	if len(finalResp.Choices) == 0 {
		return "", steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), errors.New("empty final nvidia response")
	}
	if r := strings.TrimSpace(finalResp.Choices[0].Message.ReasoningContent); r != "" {
		thinkingParts = append(thinkingParts, r)
	}
	if embeddedThink, _ := splitThinkTags(finalResp.Choices[0].Message.Content); embeddedThink != "" {
		thinkingParts = append(thinkingParts, embeddedThink)
	}

	raw := extractJSONObject(finalResp.Choices[0].Message.Content)
	if raw == "" {
		return "", steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), errors.New("empty final nvidia json content")
	}
	return raw, steps, mapKeys(toolsUsedSet), seenOffers, capturedAction, capturedAllocs, strings.Join(thinkingParts, "\n"), nil
}

func (s *AgentService) callNvidiaWithRotation(ctx context.Context, payload nvidiaChatReq) (*nvidiaChatResp, error) {
	keys := s.nvidiaCfg.APIKeys
	if len(keys) == 0 {
		return nil, errors.New("no nvidia api keys configured")
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}

	startIdx := int(s.nvidiaKeyIdx.Add(1)-1) % len(keys)
	var lastErr error

	for attempt := 0; attempt < len(keys); attempt++ {
		key := keys[(startIdx+attempt)%len(keys)]
		endpoint := strings.TrimRight(s.nvidiaCfg.BaseURL, "/") + "/chat/completions"

		req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
		if err != nil {
			return nil, err
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+key)

		resp, err := s.nvidiaClient.Do(req)
		if err != nil {
			lastErr = err
			continue
		}
		raw, readErr := io.ReadAll(io.LimitReader(resp.Body, maxAIBodyBytes))
		_ = resp.Body.Close()
		if readErr != nil {
			lastErr = readErr
			continue
		}

		if isRotatableNvidiaStatus(resp.StatusCode) {
			lastErr = fmt.Errorf("nvidia http %d: %s", resp.StatusCode, truncateText(strings.TrimSpace(string(raw)), 180))
			if attempt+1 < len(keys) {
				s.logger.Warn("rotating nvidia api key after retryable status",
					"status", resp.StatusCode,
					"attempt", attempt+1,
					"total_keys", len(keys),
				)
			}
			continue
		}
		if resp.StatusCode < 200 || resp.StatusCode >= 300 {
			return nil, fmt.Errorf("nvidia http %d: %s", resp.StatusCode, strings.TrimSpace(string(raw)))
		}

		var out nvidiaChatResp
		if err := json.Unmarshal(raw, &out); err != nil {
			return nil, fmt.Errorf("decode nvidia response: %w", err)
		}
		return &out, nil
	}

	if lastErr == nil {
		lastErr = errors.New("all nvidia api keys exhausted")
	}
	return nil, lastErr
}

// isRotatableNvidiaStatus returns true for key/quota/auth errors (401/402/403/429)
// and transient upstream outages (502/503/504). 400 Bad Request is intentionally excluded
// because rotating keys cannot fix a malformed request payload.
func isRotatableNvidiaStatus(code int) bool {
	switch code {
	case http.StatusUnauthorized, // 401: invalid/expired key
		http.StatusPaymentRequired,    // 402: free credits exhausted on this account
		http.StatusForbidden,          // 403: key revoked / model access blocked
		http.StatusTooManyRequests,    // 429: RPM / rate limit hit
		http.StatusBadGateway,         // 502: transient gateway error
		http.StatusServiceUnavailable, // 503: upstream busy
		http.StatusGatewayTimeout:     // 504: transient gateway timeout
		return true
	default:
		return false
	}
}
