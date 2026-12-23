package service

import (
	"context"
	"fmt"
	"math"
	"slices"
	"strings"
	"time"

	"agrilink/internal/model"

	"gorm.io/gorm"
)

const DefaultRegionSlug = "jawa_barat"

// MarketPriceService serves Modul 2 Price Benchmark (Open Data Jabar / Bapanas / SILINDA).
type MarketPriceService struct {
	db *gorm.DB
}

func NewMarketPriceService(db *gorm.DB) *MarketPriceService {
	return &MarketPriceService{db: db}
}

type PriceTrendPoint struct {
	Date          string `json:"date"`
	ProducerPrice int64  `json:"producer_price"`
	ConsumerPrice int64  `json:"consumer_price"`
}

type MarketBenchmarkOutput struct {
	Commodity          string            `json:"commodity"`
	Region             string            `json:"region"`
	ProducerPricePerKg int64             `json:"producer_price_per_kg"`
	ConsumerPricePerKg int64             `json:"consumer_price_per_kg"`
	AnomalyStatus      string            `json:"anomaly_status"`
	Source             string            `json:"source"`
	LastUpdated        string            `json:"last_updated"`
	PriceTrend7D       []PriceTrendPoint `json:"price_trend_7d"`
}

// GetBenchmark returns the latest curated benchmark price and 7-day trend for a commodity & region.
// Uses composite index (commodity_slug, region_slug, price_date DESC).
func (s *MarketPriceService) GetBenchmark(ctx context.Context, commodity, region string) (*MarketBenchmarkOutput, error) {
	cSlug := NormalizeSlug(commodity)
	if cSlug == "" {
		return nil, ErrInvalidInput
	}
	rSlug := NormalizeSlug(region)
	if rSlug == "" {
		rSlug = DefaultRegionSlug
	}

	rows, err := s.fetchLast7Days(ctx, cSlug, rSlug)
	if err != nil {
		return nil, err
	}
	if len(rows) == 0 && rSlug != DefaultRegionSlug {
		// Fall back to province-level Jawa Barat snapshot if regency has no curated SILINDA rows.
		rows, err = s.fetchLast7Days(ctx, cSlug, DefaultRegionSlug)
		if err != nil {
			return nil, err
		}
	}
	if len(rows) == 0 {
		return nil, ErrNotFound
	}

	latest := rows[0] // DESC order -> index 0 is newest
	slices.Reverse(rows)

	trend := make([]PriceTrendPoint, 0, len(rows))
	for _, r := range rows {
		trend = append(trend, PriceTrendPoint{
			Date:          r.PriceDate.Format("2006-01-02"),
			ProducerPrice: r.ProducerPricePerKg,
			ConsumerPrice: r.ConsumerPricePerKg,
		})
	}

	anomaly := latest.AnomalyStatus
	if anomaly == "" {
		anomaly = ComputeAnomalyStatus(latest.ProducerPricePerKg, trend)
	}

	return &MarketBenchmarkOutput{
		Commodity:          latest.Commodity,
		Region:             latest.Region,
		ProducerPricePerKg: latest.ProducerPricePerKg,
		ConsumerPricePerKg: latest.ConsumerPricePerKg,
		AnomalyStatus:      anomaly,
		Source:             latest.Source,
		LastUpdated:        latest.UpdatedAt.UTC().Format(time.RFC3339),
		PriceTrend7D:       trend,
	}, nil
}

func (s *MarketPriceService) fetchLast7Days(ctx context.Context, commoditySlug, regionSlug string) ([]model.MarketPrice, error) {
	var rows []model.MarketPrice
	err := s.db.WithContext(ctx).
		Where("commodity_slug = ? AND region_slug = ?", commoditySlug, regionSlug).
		Order("price_date DESC").
		Limit(7).
		Find(&rows).Error
	return rows, err
}

type LatestBenchmarkSummary struct {
	Commodity          string `json:"commodity"`
	CommoditySlug      string `json:"commodity_slug"`
	Region             string `json:"region"`
	ProducerPricePerKg int64  `json:"producer_price_per_kg"`
	ConsumerPricePerKg int64  `json:"consumer_price_per_kg"`
	AnomalyStatus      string `json:"anomaly_status"`
	Source             string `json:"source"`
	LastUpdated        string `json:"last_updated"`
}

// ListLatestBenchmarks returns the most recent price for every commodity in a region
// using PostgreSQL DISTINCT ON for single-pass index efficiency.
func (s *MarketPriceService) ListLatestBenchmarks(ctx context.Context, region string) ([]LatestBenchmarkSummary, error) {
	rSlug := NormalizeSlug(region)
	if rSlug == "" {
		rSlug = DefaultRegionSlug
	}

	var rows []model.MarketPrice
	err := s.db.WithContext(ctx).
		Raw(`
			SELECT DISTINCT ON (commodity_slug) *
			FROM market_prices
			WHERE region_slug = ?
			ORDER BY commodity_slug, price_date DESC
		`, rSlug).
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	if len(rows) == 0 && rSlug != DefaultRegionSlug {
		err = s.db.WithContext(ctx).
			Raw(`
				SELECT DISTINCT ON (commodity_slug) *
				FROM market_prices
				WHERE region_slug = ?
				ORDER BY commodity_slug, price_date DESC
			`, DefaultRegionSlug).
			Scan(&rows).Error
		if err != nil {
			return nil, err
		}
	}

	out := make([]LatestBenchmarkSummary, 0, len(rows))
	for _, r := range rows {
		out = append(out, LatestBenchmarkSummary{
			Commodity:          r.Commodity,
			CommoditySlug:      r.CommoditySlug,
			Region:             r.Region,
			ProducerPricePerKg: r.ProducerPricePerKg,
			ConsumerPricePerKg: r.ConsumerPricePerKg,
			AnomalyStatus:      r.AnomalyStatus,
			Source:             r.Source,
			LastUpdated:        r.UpdatedAt.UTC().Format(time.RFC3339),
		})
	}
	return out, nil
}

// BuildRAGContext returns a grounded factual snippet from market_prices for Agent AI Buyer (FR-2.2).
func (s *MarketPriceService) BuildRAGContext(ctx context.Context, commodity, region string) (string, error) {
	b, err := s.GetBenchmark(ctx, commodity, region)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf(
		"[DATA REFERENSI RESMI] Komoditas: %s | Wilayah: %s | Harga Produsen: Rp %s/kg | Harga Konsumen: Rp %s/kg | Status Anomali: %s | Sumber: %s (%s)",
		b.Commodity, b.Region, formatRupiah(b.ProducerPricePerKg), formatRupiah(b.ConsumerPricePerKg), b.AnomalyStatus, b.Source, b.LastUpdated,
	), nil
}

// ComputeAnomalyStatus compares current price against 7-day moving average (>10% = SPIKE, <-10% = DROP).
func ComputeAnomalyStatus(current int64, trend []PriceTrendPoint) string {
	if len(trend) == 0 || current <= 0 {
		return "NORMAL"
	}
	var sum float64
	for _, p := range trend {
		sum += float64(p.ProducerPrice)
	}
	avg := sum / float64(len(trend))
	if avg <= 0 {
		return "NORMAL"
	}
	pctDiff := ((float64(current) - avg) / avg) * 100
	switch {
	case pctDiff > 10.0:
		return "SPIKE"
	case pctDiff < -10.0:
		return "DROP"
	case math.Abs(pctDiff) > 5.0:
		return "WATCH"
	default:
		return "NORMAL"
	}
}

// NormalizeSlug converts names like "Cabai Merah Keriting" or "Jawa-Barat" into "cabai_merah_keriting".
func NormalizeSlug(raw string) string {
	s := strings.ToLower(strings.TrimSpace(raw))
	s = strings.NewReplacer("-", "_", " ", "_").Replace(s)
	for strings.Contains(s, "__") {
		s = strings.ReplaceAll(s, "__", "_")
	}
	return strings.Trim(s, "_")
}
