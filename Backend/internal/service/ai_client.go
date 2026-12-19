package service

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"agrilink/internal/model"
)

const (
	defaultAITimeout       = 5 * time.Second
	maxAIResponseBodyBytes = 1 << 20 // 1 MiB guard against unbounded responses
)

// AIClient defines the HTTP bridge contract between Backend Go and the external AI Service.
type AIClient interface {
	ParseIntent(ctx context.Context, req AIParseIntentRequest) (*AIParseIntentData, error)
	PriceAdvisory(ctx context.Context, req AIPriceAdvisoryRequest) (*AIPriceAdvisoryData, error)
}

type AICommodityOption struct {
	Slug        string `json:"slug"`
	DisplayName string `json:"display_name"`
}

type AIParseIntentRequest struct {
	PromptText           string              `json:"prompt_text"`
	ExplicitDeliveryDate string              `json:"explicit_delivery_date"`
	ReferenceTimeWIB     string              `json:"reference_time_wib"`
	AllowedCommodities   []AICommodityOption `json:"allowed_commodities"`
}

type AIParseIntentData struct {
	Commodity          string  `json:"commodity"`
	CommoditySlug      string  `json:"commodity_slug"`
	RequestedVolumeKg  float64 `json:"requested_volume_kg"`
	DeliveryDate       string  `json:"delivery_date"`
	BuyerBidPricePerKg int64   `json:"buyer_bid_price_per_kg"`
	Confidence         float64 `json:"confidence"`
}

type AIPriceAdvisoryRequest struct {
	Commodity                    string  `json:"commodity"`
	Region                       string  `json:"region"`
	RequestedVolumeKg            float64 `json:"requested_volume_kg"`
	BuyerBidPricePerKg           int64   `json:"buyer_bid_price_per_kg"`
	ReferenceProducerPricePerKg  int64   `json:"reference_producer_price_per_kg"`
	ReferenceConsumerPricePerKg  int64   `json:"reference_consumer_price_per_kg"`
	PriceStatus                  string  `json:"price_status"`
	AnomalyStatus                string  `json:"anomaly_status"`
	RAGContext                   string  `json:"rag_context"`
}

type AIPriceAdvisoryData struct {
	WarningMessage string `json:"warning_message"`
}

type aiEnvelope[T any] struct {
	Status        string   `json:"status"`
	Data          T        `json:"data"`
	ErrorCode     string   `json:"error_code"`
	Message       string   `json:"message"`
	MissingFields []string `json:"missing_fields"`
}

// HTTPAIClient calls the external AI Service over HTTP/JSON with bounded timeout and response size.
// shortcut: no retry or circuit breaker; SmartPoolSearch falls back to deterministic logic on any AI error.
type HTTPAIClient struct {
	baseURL string
	apiKey  string
	http    *http.Client
}

func NewHTTPAIClient(baseURL, apiKey string, timeout time.Duration) *HTTPAIClient {
	if timeout <= 0 {
		timeout = defaultAITimeout
	}
	return &HTTPAIClient{
		baseURL: strings.TrimRight(baseURL, "/"),
		apiKey:  apiKey,
		http:    &http.Client{Timeout: timeout},
	}
}

func (c *HTTPAIClient) ParseIntent(ctx context.Context, req AIParseIntentRequest) (*AIParseIntentData, error) {
	var env aiEnvelope[AIParseIntentData]
	if err := c.postJSON(ctx, "/ai/v1/parse-intent", req, &env); err != nil {
		return nil, err
	}
	if env.Status != "success" {
		return nil, fmt.Errorf("ai parse-intent unexpected status %q: %s", env.Status, env.Message)
	}
	return &env.Data, nil
}

func (c *HTTPAIClient) PriceAdvisory(ctx context.Context, req AIPriceAdvisoryRequest) (*AIPriceAdvisoryData, error) {
	var env aiEnvelope[AIPriceAdvisoryData]
	if err := c.postJSON(ctx, "/ai/v1/price-advisory", req, &env); err != nil {
		return nil, err
	}
	if env.Status != "success" {
		return nil, fmt.Errorf("ai price-advisory unexpected status %q: %s", env.Status, env.Message)
	}
	return &env.Data, nil
}

func (c *HTTPAIClient) postJSON(ctx context.Context, path string, payload any, out any) error {
	body, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal ai request: %w", err)
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+path, bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("create ai request: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Accept", "application/json")
	if c.apiKey != "" {
		httpReq.Header.Set("X-API-Key", c.apiKey)
	}

	resp, err := c.http.Do(httpReq)
	if err != nil {
		return fmt.Errorf("call ai %s: %w", path, err)
	}
	defer resp.Body.Close()

	raw, err := io.ReadAll(io.LimitReader(resp.Body, maxAIResponseBodyBytes))
	if err != nil {
		return fmt.Errorf("read ai %s response: %w", path, err)
	}

	if resp.StatusCode == http.StatusUnprocessableEntity || resp.StatusCode == http.StatusBadRequest {
		var errEnv aiEnvelope[json.RawMessage]
		if json.Unmarshal(raw, &errEnv) == nil && errEnv.ErrorCode == "MISSING_PARAMETERS" {
			if errEnv.Message != "" {
				return fmt.Errorf("%w: %s", ErrMissingParameters, errEnv.Message)
			}
			return ErrMissingParameters
		}
		return fmt.Errorf("ai %s rejected request with HTTP %d: %s", path, resp.StatusCode, strings.TrimSpace(string(raw)))
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("ai %s returned HTTP %d: %s", path, resp.StatusCode, strings.TrimSpace(string(raw)))
	}

	if err := json.Unmarshal(raw, out); err != nil {
		return fmt.Errorf("decode ai %s response: %w", path, err)
	}
	return nil
}

func (s *Modul1Service) parseIntentWithAIOrFallback(ctx context.Context, promptText, explicitDeliveryDate string, now time.Time) (ParsedIntent, error) {
	if s.ai == nil {
		return ParseBuyerPrompt(promptText, explicitDeliveryDate, now)
	}

	var allowed []AICommodityOption
	if items, err := s.ListCommodities(ctx); err == nil {
		allowed = make([]AICommodityOption, 0, len(items))
		for _, c := range items {
			allowed = append(allowed, AICommodityOption{Slug: c.Slug, DisplayName: c.DisplayName})
		}
	}

	aiRes, err := s.ai.ParseIntent(ctx, AIParseIntentRequest{
		PromptText:           promptText,
		ExplicitDeliveryDate: explicitDeliveryDate,
		ReferenceTimeWIB:     now.In(WIBZone).Format(time.RFC3339),
		AllowedCommodities:   allowed,
	})
	if err != nil {
		if errors.Is(err, ErrMissingParameters) {
			return ParsedIntent{}, err
		}
		s.logAIWarn("ai parse-intent failed, falling back to deterministic parser", "error", err)
		return ParseBuyerPrompt(promptText, explicitDeliveryDate, now)
	}

	deliveryDate := explicitDeliveryDate
	if deliveryDate == "" {
		deliveryDate = aiRes.DeliveryDate
	}
	if _, err := time.Parse("2006-01-02", deliveryDate); err != nil || aiRes.RequestedVolumeKg <= 0 {
		s.logAIWarn("ai parse-intent returned invalid fields, falling back to deterministic parser", "delivery_date", deliveryDate, "volume", aiRes.RequestedVolumeKg)
		return ParseBuyerPrompt(promptText, explicitDeliveryDate, now)
	}

	cat, err := s.resolveCommodity(ctx, firstNonEmptyStr(aiRes.CommoditySlug, aiRes.Commodity))
	if err != nil {
		s.logAIWarn("ai parse-intent returned unknown commodity, falling back to deterministic parser", "commodity_slug", aiRes.CommoditySlug)
		return ParseBuyerPrompt(promptText, explicitDeliveryDate, now)
	}

	return ParsedIntent{
		Commodity:          cat.DisplayName,
		CommoditySlug:      cat.Slug,
		RequestedVolumeKg:  aiRes.RequestedVolumeKg,
		DeliveryDate:       deliveryDate,
		BuyerBidPricePerKg: max(aiRes.BuyerBidPricePerKg, 0),
	}, nil
}

func (s *Modul1Service) enrichBenchmarkAdvisory(ctx context.Context, intent ParsedIntent, ref model.MarketPrice, benchmark *PriceBenchmarkResult) {
	if s.ai == nil || ref.ProducerPricePerKg <= 0 {
		return
	}
	ragContext := fmt.Sprintf(
		"[DATA REFERENSI RESMI] Komoditas: %s | Wilayah: %s | Harga Produsen: Rp %s/kg | Harga Konsumen: Rp %s/kg | Status Anomali: %s | Sumber: %s (%s)",
		ref.Commodity, ref.Region, formatRupiah(ref.ProducerPricePerKg), formatRupiah(ref.ConsumerPricePerKg), ref.AnomalyStatus, ref.Source, ref.PriceDate.Format("2006-01-02"),
	)
	adv, err := s.ai.PriceAdvisory(ctx, AIPriceAdvisoryRequest{
		Commodity:                   intent.Commodity,
		Region:                      ref.Region,
		RequestedVolumeKg:           intent.RequestedVolumeKg,
		BuyerBidPricePerKg:          intent.BuyerBidPricePerKg,
		ReferenceProducerPricePerKg: ref.ProducerPricePerKg,
		ReferenceConsumerPricePerKg: ref.ConsumerPricePerKg,
		PriceStatus:                 benchmark.PriceStatus,
		AnomalyStatus:               ref.AnomalyStatus,
		RAGContext:                  ragContext,
	})
	if err != nil {
		s.logAIWarn("ai price-advisory failed, keeping deterministic message", "error", err)
		return
	}
	if msg := strings.TrimSpace(adv.WarningMessage); msg != "" {
		benchmark.WarningMessage = msg
	}
}

func (s *Modul1Service) logAIWarn(msg string, args ...any) {
	if s.logger != nil {
		s.logger.Warn(msg, args...)
		return
	}
	slog.Default().Warn(msg, args...)
}

func firstNonEmptyStr(vals ...string) string {
	for _, v := range vals {
		if strings.TrimSpace(v) != "" {
			return v
		}
	}
	return ""
}
