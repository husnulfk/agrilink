package service_test

import (
	"errors"
	"testing"
	"time"

	"agrilink/internal/model"
	"agrilink/internal/service"
)

func TestParseBuyerPrompt_WIBTimezone(t *testing.T) {
	// 2026-12-11 20:00 UTC == 2026-12-12 03:00 WIB (Saturday).
	// "besok" in WIB must resolve to Sunday 2026-12-13, NOT Saturday 2026-12-12.
	nowUTC := time.Date(2026, 12, 11, 20, 0, 0, 0, time.UTC)

	intent, err := service.ParseBuyerPrompt("Butuh 500 kg cabai merah untuk besok, penawaran Rp 20.000/kg", "", nowUTC)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if intent.Commodity != "Cabai Merah Keriting" || intent.CommoditySlug != "cabai_merah_keriting" ||
		intent.RequestedVolumeKg != 500 || intent.BuyerBidPricePerKg != 20000 || intent.DeliveryDate != "2026-12-13" {
		t.Fatalf("unexpected intent: %+v", intent)
	}

	if _, err := service.ParseBuyerPrompt("cari cabai merah", "", nowUTC); !errors.Is(err, service.ErrMissingParameters) {
		t.Fatalf("expected ErrMissingParameters, got %v", err)
	}
}

func TestEvaluatePriceBenchmark(t *testing.T) {
	ref := model.MarketPrice{
		Region:             "Jawa Barat",
		ProducerPricePerKg: 22500,
		ConsumerPricePerKg: 31000,
		Source:             "Panel Harga Pangan Bapanas - Jawa Barat",
		PriceDate:          time.Date(2026, 12, 11, 0, 0, 0, 0, time.UTC),
	}

	green := service.EvaluatePriceBenchmark(22000, ref)
	if green.PriceStatus != model.PriceStatusGreen || green.ConsumerPricePerKg != 31000 || green.EstimatedSavingsPerKg != 9000 {
		t.Fatalf("unexpected GREEN result: %+v", green)
	}
	yellow := service.EvaluatePriceBenchmark(20000, ref)
	if yellow.PriceStatus != model.PriceStatusYellow || yellow.EstimatedSavingsPerKg != 11000 {
		t.Fatalf("unexpected YELLOW result: %+v", yellow)
	}
	if got := service.EvaluatePriceBenchmark(15000, ref).PriceStatus; got != model.PriceStatusRed {
		t.Fatalf("expected RED, got %s", got)
	}
	if got := service.EvaluatePriceBenchmark(35000, ref).EstimatedSavingsPerKg; got != 0 {
		t.Fatalf("expected 0 savings when bid exceeds consumer price, got %d", got)
	}
}

func TestFreshnessAndRadius(t *testing.T) {
	if days := service.CalculateBaseShelfLife("Cabai Merah Keriting", model.StorageVentilatedShade); days != 7 {
		t.Fatalf("expected 7 days, got %d", days)
	}

	if dist := service.HaversineKm(-6.9175, 107.6191, -6.8115, 107.6175); dist > service.MaxPoolingRadiusKm {
		t.Fatalf("expected Lembang within 30km, got %.2f km", dist)
	}
	if dist := service.HaversineKm(-6.9175, 107.6191, -7.2850, 107.8250); dist <= service.MaxPoolingRadiusKm {
		t.Fatalf("expected Garut outside 30km, got %.2f km", dist)
	}
	// Bogor pilot coordinates (Sukasari Kota Bogor -> Dramaga, Ciawi <= 30 km; Cariu > 30 km)
	if dist := service.HaversineKm(-6.6156, 106.8116, -6.5569, 106.7314); dist > service.MaxPoolingRadiusKm {
		t.Fatalf("expected Dramaga within 30km of Sukasari, got %.2f km", dist)
	}
	if dist := service.HaversineKm(-6.6156, 106.8116, -6.6562, 106.8505); dist > service.MaxPoolingRadiusKm {
		t.Fatalf("expected Ciawi within 30km of Sukasari, got %.2f km", dist)
	}
	if dist := service.HaversineKm(-6.6156, 106.8116, -6.5060, 107.1290); dist <= service.MaxPoolingRadiusKm {
		t.Fatalf("expected Cariu outside 30km of Sukasari, got %.2f km", dist)
	}
	// Kota Bandung (Coblong) -> Dramaga Kab. Bogor road distance (~105 km straight-line * 1.25 ≈ 130 km)
	if dist := service.HaversineKm(-6.8915, 107.6107, -6.5600, 106.7300); dist < 120 || dist > 140 {
		t.Fatalf("expected Bandung (Coblong) to Dramaga road distance ~130km, got %.2f km", dist)
	}

	harvest := time.Date(2026, 12, 13, 0, 0, 0, 0, time.UTC)
	delivery := time.Date(2026, 12, 14, 0, 0, 0, 0, time.UTC)
	// Worst-case minimum across mixed storage methods (Audit 3.3): min(7-1, 10-1) = 6
	fresh := service.CalculateArrivalFreshnessDays([]model.FarmerStock{
		{HarvestDate: harvest, BaseShelfLifeDays: 7},
		{HarvestDate: harvest, BaseShelfLifeDays: 10},
	}, delivery, 12.0)
	if fresh != 6 {
		t.Fatalf("expected worst-case arrival freshness 6 days, got %d", fresh)
	}
}

func TestCalculateActualPayouts_ExactIntegerPrecision(t *testing.T) {
	// Audit 3.1 & Runtime 4.1: Shortfall delivery (450 kg instead of 500 kg) with non-terminating shares (1/3).
	// Payout must equal actual_weight * price with zero hanging Rupiah: sum(payouts) == totalValue.
	deliveries := []service.AllocationWeight{
		{AllocationID: "alc_01", FarmerAlias: "Petani #1 (Lembang)", ActualWeightKg: 150},
		{AllocationID: "alc_02", FarmerAlias: "Petani #2 (Lembang)", ActualWeightKg: 150},
		{AllocationID: "alc_03", FarmerAlias: "Petani #3 (Parongpong)", ActualWeightKg: 150},
	}

	totalWeight, totalValue, shares := service.CalculateActualPayouts(deliveries, 20000)
	if totalWeight != 450 || totalValue != 9000000 || len(shares) != 3 {
		t.Fatalf("unexpected totals: weight=%.1f value=%d shares=%d", totalWeight, totalValue, len(shares))
	}

	var sumPayout int64
	for _, sh := range shares {
		if sh.PayoutAmount != 3000000 {
			t.Fatalf("expected exact 3000000 payout, got %+v", sh)
		}
		sumPayout += sh.PayoutAmount
	}
	if sumPayout != totalValue {
		t.Fatalf("sum(payouts)=%d != totalValue=%d", sumPayout, totalValue)
	}
}
