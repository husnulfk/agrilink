package service

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"testing"
	"time"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func newTestAIClient(apiKey string, fn roundTripFunc) *HTTPAIClient {
	c := NewHTTPAIClient("http://ai.local", apiKey, 2*time.Second)
	c.http.Transport = fn
	return c
}

func jsonHTTPResponse(status int, body string) *http.Response {
	return &http.Response{
		StatusCode: status,
		Header:     http.Header{"Content-Type": []string{"application/json"}},
		Body:       io.NopCloser(bytes.NewBufferString(body)),
	}
}

func TestHTTPAIClient_ParseIntent_Success(t *testing.T) {
	client := newTestAIClient("secret-key", func(r *http.Request) (*http.Response, error) {
		if r.URL.Path != "/ai/v1/parse-intent" {
			t.Errorf("unexpected path: %s", r.URL.Path)
		}
		if r.Header.Get("X-API-Key") != "secret-key" {
			t.Errorf("missing or wrong X-API-Key: %q", r.Header.Get("X-API-Key"))
		}
		if r.Header.Get("Content-Type") != "application/json" {
			t.Errorf("unexpected Content-Type: %q", r.Header.Get("Content-Type"))
		}

		var got AIParseIntentRequest
		if err := json.NewDecoder(r.Body).Decode(&got); err != nil {
			t.Fatalf("decode request: %v", err)
		}
		if got.PromptText == "" || len(got.AllowedCommodities) != 1 {
			t.Errorf("unexpected request payload: %+v", got)
		}

		return jsonHTTPResponse(http.StatusOK, `{
			"status": "success",
			"data": {
				"commodity": "Cabai Merah Keriting",
				"commodity_slug": "cabai_merah_keriting",
				"requested_volume_kg": 500,
				"delivery_date": "2026-12-14",
				"buyer_bid_price_per_kg": 20000,
				"confidence": 0.96
			}
		}`), nil
	})

	res, err := client.ParseIntent(context.Background(), AIParseIntentRequest{
		PromptText:       "Butuh 500 kg cabai merah hari Senin Rp 20.000/kg",
		ReferenceTimeWIB: "2026-12-11T09:15:00+07:00",
		AllowedCommodities: []AICommodityOption{
			{Slug: "cabai_merah_keriting", DisplayName: "Cabai Merah Keriting"},
		},
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if res.CommoditySlug != "cabai_merah_keriting" || res.RequestedVolumeKg != 500 || res.BuyerBidPricePerKg != 20000 {
		t.Fatalf("unexpected response data: %+v", res)
	}
}

func TestHTTPAIClient_ParseIntent_MissingParameters(t *testing.T) {
	client := newTestAIClient("", func(r *http.Request) (*http.Response, error) {
		return jsonHTTPResponse(http.StatusUnprocessableEntity, `{
			"status": "error",
			"error_code": "MISSING_PARAMETERS",
			"message": "Mohon sertakan jumlah kebutuhan (kg) dan jadwal pengiriman.",
			"missing_fields": ["requested_volume_kg", "delivery_date"]
		}`), nil
	})

	_, err := client.ParseIntent(context.Background(), AIParseIntentRequest{PromptText: "butuh cabai"})
	if !errors.Is(err, ErrMissingParameters) {
		t.Fatalf("expected ErrMissingParameters, got: %v", err)
	}
}

func TestHTTPAIClient_PriceAdvisory_Success(t *testing.T) {
	client := newTestAIClient("", func(r *http.Request) (*http.Response, error) {
		if r.URL.Path != "/ai/v1/price-advisory" {
			t.Errorf("unexpected path: %s", r.URL.Path)
		}
		return jsonHTTPResponse(http.StatusOK, `{
			"status": "success",
			"data": {
				"warning_message": "Penawaran 11% di bawah acuan Bapanas; disarankan naik ke Rp 21.500/kg."
			}
		}`), nil
	})

	res, err := client.PriceAdvisory(context.Background(), AIPriceAdvisoryRequest{
		Commodity:                   "Cabai Merah Keriting",
		Region:                      "Jawa Barat",
		RequestedVolumeKg:           500,
		BuyerBidPricePerKg:          20000,
		ReferenceProducerPricePerKg: 22500,
		PriceStatus:                 "YELLOW",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if res.WarningMessage == "" {
		t.Fatalf("expected non-empty warning_message")
	}
}

func TestHTTPAIClient_503ReturnsError(t *testing.T) {
	client := newTestAIClient("", func(r *http.Request) (*http.Response, error) {
		return jsonHTTPResponse(http.StatusServiceUnavailable, `{"status":"error","error_code":"AI_UNAVAILABLE","message":"upstream timeout"}`), nil
	})

	if _, err := client.ParseIntent(context.Background(), AIParseIntentRequest{PromptText: "test"}); err == nil {
		t.Fatalf("expected error on 503")
	}
}
