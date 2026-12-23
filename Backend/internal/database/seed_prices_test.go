package database

import (
	"testing"
	"time"
)

func TestCuratedMarketPrices_IntegrityAndBogorCoverage(t *testing.T) {
	prices := curatedMarketPrices(time.Now())
	if len(prices) == 0 {
		t.Fatal("expected non-empty curated market prices")
	}

	seenIDs := make(map[string]struct{}, len(prices))
	seriesCounts := make(map[string]int)
	regions := make(map[string]bool)

	for _, p := range prices {
		if _, dup := seenIDs[p.ID]; dup {
			t.Fatalf("duplicate market price ID: %s", p.ID)
		}
		seenIDs[p.ID] = struct{}{}

		if p.ProducerPricePerKg <= 0 || p.ConsumerPricePerKg < p.ProducerPricePerKg {
			t.Fatalf("invalid prices for %s: producer=%d consumer=%d", p.ID, p.ProducerPricePerKg, p.ConsumerPricePerKg)
		}
		if p.PriceDate.IsZero() {
			t.Fatalf("zero PriceDate for %s", p.ID)
		}
		seriesCounts[p.CommoditySlug+":"+p.RegionSlug]++
		regions[p.RegionSlug] = true
	}

	for key, count := range seriesCounts {
		if count != 7 {
			t.Fatalf("expected 7 daily points for %s, got %d", key, count)
		}
	}
	for _, wantRegion := range []string{"jawa_barat", "kabupaten_bandung_barat", "kabupaten_bogor", "kota_bogor"} {
		if !regions[wantRegion] {
			t.Fatalf("missing curated region %q", wantRegion)
		}
	}
}
