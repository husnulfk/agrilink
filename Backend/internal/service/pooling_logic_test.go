package service_test

import (
	"errors"
	"testing"
	"time"

	"agrilink/internal/model"
	"agrilink/internal/service"
)

func TestParseBuyerPrompt(t *testing.T) {
	now := time.Date(2026, 12, 11, 10, 0, 0, 0, time.UTC) // Friday

	intent, err := service.ParseBuyerPrompt("Butuh 500 kg cabai merah untuk hari Senin, penawaran Rp 20.000/kg", "", now)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if intent.Commodity != "Cabai Merah Keriting" || intent.RequestedVolumeKg != 500 || intent.BuyerBidPricePerKg != 20000 || intent.DeliveryDate != "2026-12-14" {
		t.Fatalf("unexpected intent: %+v", intent)
	}

	if _, err := service.ParseBuyerPrompt("cari cabai merah", "", now); !errors.Is(err, service.ErrMissingParameters) {
		t.Fatalf("expected ErrMissingParameters, got %v", err)
	}
}

func TestEvaluatePriceBenchmark(t *testing.T) {
	ref := model.MarketPrice{
		Region:             "Jawa Barat",
		ProducerPricePerKg: 22500,
		Source:             "Panel Harga Pangan Bapanas - Jawa Barat",
		PriceDate:          time.Date(2026, 12, 11, 0, 0, 0, 0, time.UTC),
	}

	if got := service.EvaluatePriceBenchmark(22000, ref).PriceStatus; got != model.PriceStatusGreen {
		t.Fatalf("expected GREEN, got %s", got)
	}
	if got := service.EvaluatePriceBenchmark(20000, ref).PriceStatus; got != model.PriceStatusYellow {
		t.Fatalf("expected YELLOW, got %s", got)
	}
	if got := service.EvaluatePriceBenchmark(15000, ref).PriceStatus; got != model.PriceStatusRed {
		t.Fatalf("expected RED, got %s", got)
	}
}

func TestFreshnessAndRadius(t *testing.T) {
	if days := service.CalculateBaseShelfLife("Cabai Merah Keriting", model.StorageVentilatedShade); days != 7 {
		t.Fatalf("expected 7 days, got %d", days)
	}

	// Kota Bandung (-6.9175, 107.6191) -> Lembang (-6.8115, 107.6175) ~ 11.8 km (<= 30 km)
	if dist := service.HaversineKm(-6.9175, 107.6191, -6.8115, 107.6175); dist > service.MaxPoolingRadiusKm {
		t.Fatalf("expected Lembang within 30km, got %.2f km", dist)
	}
	// Kota Bandung -> Cisurupan Garut (-7.2850, 107.8250) ~ 46.8 km (> 30 km)
	if dist := service.HaversineKm(-6.9175, 107.6191, -7.2850, 107.8250); dist <= service.MaxPoolingRadiusKm {
		t.Fatalf("expected Garut outside 30km, got %.2f km", dist)
	}

	harvest := time.Date(2026, 12, 13, 0, 0, 0, 0, time.UTC)
	delivery := time.Date(2026, 12, 14, 0, 0, 0, 0, time.UTC)
	fresh := service.CalculateArrivalFreshnessDays([]model.FarmerStock{
		{HarvestDate: harvest, BaseShelfLifeDays: 7},
		{HarvestDate: harvest, BaseShelfLifeDays: 10},
	}, delivery, 12.0)
	if fresh != 6 {
		t.Fatalf("expected arrival freshness 6 days, got %d", fresh)
	}
}

func TestCalculateProportionalSplit(t *testing.T) {
	deliveries := []struct {
		FarmerID       string
		ActualWeightKg float64
	}{
		{FarmerID: "frm_kbb_014", ActualWeightKg: 150},
		{FarmerID: "frm_kbb_019", ActualWeightKg: 200},
		{FarmerID: "frm_kbb_022", ActualWeightKg: 150},
	}

	totalWeight, totalValue, shares := service.CalculateProportionalSplit(deliveries, 20000)
	if totalWeight != 500 || totalValue != 10000000 || len(shares) != 3 {
		t.Fatalf("unexpected totals: weight=%.1f value=%d shares=%d", totalWeight, totalValue, len(shares))
	}
	if shares[0].PayoutAmount != 3000000 || shares[1].PayoutAmount != 4000000 || shares[2].PayoutAmount != 3000000 {
		t.Fatalf("unexpected payouts: %+v", shares)
	}
}
