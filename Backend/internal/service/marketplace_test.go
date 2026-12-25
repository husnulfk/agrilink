package service

import (
	"testing"
	"time"
)

func TestClassifyHarvestWindow(t *testing.T) {
	nowWIB := time.Date(2026, 12, 23, 19, 0, 0, 0, WIBZone)
	tests := []struct {
		name    string
		date    string
		wantKey string
	}{
		{"today", "2026-12-23", "TODAY"},
		{"past treated as today", "2026-12-22", "TODAY"},
		{"tomorrow", "2026-12-24", "TOMORROW"},
		{"in 3 days", "2026-12-26", "NEXT3"},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			d, _ := time.Parse("2006-01-02", tc.date)
			gotKey, gotLabel := ClassifyHarvestWindow(d, nowWIB)
			if gotKey != tc.wantKey || gotLabel == "" {
				t.Fatalf("ClassifyHarvestWindow(%s) = (%s, %q), want key %s", tc.date, gotKey, gotLabel, tc.wantKey)
			}
		})
	}
}

func TestFilterAndSortProducts(t *testing.T) {
	cards := []ProductCardView{
		{StockID: "s1", Name: "Cabai Merah Keriting", Commodity: "Cabai Merah Keriting", Category: "CABAI", HarvestKey: "TOMORROW", PricePerKg: 22500, Origin: "Lembang, KBB", DistKm: 14},
		{StockID: "s2", Name: "Tomat Merah Lembang", Commodity: "Tomat Merah", Category: "SAYUR", HarvestKey: "TODAY", PricePerKg: 9500, Origin: "Lembang, KBB", DistKm: 14},
		{StockID: "s3", Name: "Bawang Merah Super", Commodity: "Bawang Merah", Category: "UMBI", HarvestKey: "NEXT3", PricePerKg: 27000, Origin: "Majalengka", DistKm: 24},
		{StockID: "s4", Name: "Ketimun Segar Lembang", Commodity: "Ketimun Segar", Category: "SAYUR", HarvestKey: "TOMORROW", PricePerKg: 6500, Origin: "Lembang, KBB", DistKm: 12},
		{StockID: "s5", Name: "Beras Medium Karawang", Commodity: "Beras Medium Jabar", Category: "PANGAN", HarvestKey: "TODAY", PricePerKg: 12200, Origin: "Karawang", DistKm: 22},
		{StockID: "s6", Name: "Pisang Ambon Cianjur", Commodity: "Pisang Ambon Jabar", Category: "BUAH", HarvestKey: "TODAY", PricePerKg: 9000, Origin: "Cianjur", DistKm: 20},
		{StockID: "s7", Name: "Kopi Arabika Java Preanger", Commodity: "Kopi Arabika Java Preanger", Category: "KOPI_TEH", HarvestKey: "NEXT3", PricePerKg: 78000, Origin: "Pangalengan, Kab. Bandung", DistKm: 25},
		{StockID: "s8", Name: "Jahe Merah Priangan", Commodity: "Jahe Merah Jabar", Category: "REMPAH", HarvestKey: "TOMORROW", PricePerKg: 26000, Origin: "Lembang, KBB", DistKm: 14},
		{StockID: "s9", Name: "Jagung Manis Cianjur", Commodity: "Jagung Manis Jabar", Category: "PALAWIJA", HarvestKey: "TODAY", PricePerKg: 7500, Origin: "Cianjur", DistKm: 22},
	}

	// Category + price range filter
	got := FilterAndSortProducts(cards, ProductFilter{Category: "SAYUR", PriceRange: "UNDER15", Sort: "CHEAPEST"})
	if len(got) != 2 || got[0].StockID != "s4" || got[1].StockID != "s2" {
		t.Fatalf("expected [s4, s2] sorted cheapest, got %+v", got)
	}

	// New Jabar BPS categories filter (PANGAN, PALAWIJA, REMPAH, BUAH, KOPI_TEH)
	for _, tc := range []struct {
		cat    string
		wantID string
	}{
		{"PANGAN", "s5"},
		{"PALAWIJA", "s9"},
		{"REMPAH", "s8"},
		{"BUAH", "s6"},
		{"KOPI_TEH", "s7"},
	} {
		res := FilterAndSortProducts(cards, ProductFilter{Category: tc.cat})
		if len(res) != 1 || res[0].StockID != tc.wantID {
			t.Fatalf("category %s: expected [%s], got %+v", tc.cat, tc.wantID, res)
		}
	}

	// Distance filter when coordinates supplied
	gotDist := FilterAndSortProducts(cards, ProductFilter{Lat: -6.9175, Lng: 107.6191, MaxDistKm: 15, Sort: "NEAREST"})
	if len(gotDist) != 4 || gotDist[0].StockID != "s4" {
		t.Fatalf("expected 4 items within 15km with s4 nearest, got %d items", len(gotDist))
	}

	// Query search on origin
	gotQ := FilterAndSortProducts(cards, ProductFilter{Query: "majalengka"})
	if len(gotQ) != 1 || gotQ[0].StockID != "s3" {
		t.Fatalf("expected s3 for query majalengka, got %+v", gotQ)
	}
}

func TestListFAQs(t *testing.T) {
	svc := NewMarketplaceService(nil)
	faqs := svc.ListFAQs()
	if len(faqs) != 4 {
		t.Fatalf("expected 4 FAQs, got %d", len(faqs))
	}
}
