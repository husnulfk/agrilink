package service

import "testing"

func searchTestCards() []ProductCardView {
	return []ProductCardView{
		{StockID: "s1", Name: "Cabai Merah Keriting", Commodity: "Cabai Merah Keriting", ShortName: "Cabai Merah", Category: "CABAI", Origin: "Lembang, KBB", DistKm: 14},
		{StockID: "s2", Name: "Tomat Merah Lembang", Commodity: "Tomat Merah", ShortName: "Tomat", Category: "SAYUR", Origin: "Lembang, KBB", DistKm: 14},
		{StockID: "s3", Name: "Bawang Merah Super", Commodity: "Bawang Merah", ShortName: "Bawang Merah", Category: "UMBI", Origin: "Majalengka", DistKm: 24},
		{StockID: "s4", Name: "Beras Medium Karawang", Commodity: "Beras Medium Jabar", ShortName: "Beras Medium", Category: "PANGAN", Origin: "Karawang", DistKm: 22},
		{StockID: "s5", Name: "Kentang Granola Dieng", Commodity: "Kentang Granola", ShortName: "Kentang", Category: "UMBI", Origin: "Pangalengan, Kab. Bandung", DistKm: 20},
		{StockID: "s6", Name: "Kopi Arabika Java Preanger", Commodity: "Kopi Arabika", ShortName: "Kopi", Category: "KOPI_TEH", Origin: "Pangalengan, Kab. Bandung", DistKm: 25},
		{StockID: "s7", Name: "Cabai Rawit Pedas", Commodity: "Cabai Rawit Merah", ShortName: "Cabai Rawit", Category: "CABAI", Origin: "Garut", DistKm: 30},
	}
}

func TestSearchProducts(t *testing.T) {
	cards := searchTestCards()

	tests := []struct {
		name           string
		query          string
		wantFirstID    string
		wantMinResults int
		wantMaxResults int
		wantSuggestion string
	}{
		{"incomplete prefix bera", "bera", "s4", 1, 1, "beras"},
		{"exact word beras no suggestion", "beras", "s4", 1, 1, ""},
		{"typo brras", "brras", "s4", 1, 1, "beras"},
		{"typo cabi", "cabi", "s1", 2, 2, "cabai"},
		{"typo tmat", "tmat", "s2", 1, 1, "tomat"},
		{"typo kntang", "kntang", "s5", 1, 1, "kentang"},
		{"multi-token cabai lembang", "cabai lembang", "s1", 1, 1, ""},
		{"multi-token partial bera karaw", "bera karaw", "s4", 1, 1, "beras karawang"},
		{"short 2-char query ba", "ba", "s3", 1, 7, ""},
		{"nonsense query", "zzzzz", "", 0, 0, ""},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, suggestion := SearchProducts(cards, ProductFilter{Query: tc.query})
			if len(got) < tc.wantMinResults || (tc.wantMaxResults >= 0 && len(got) > tc.wantMaxResults) {
				t.Fatalf("SearchProducts(%q) returned %d items (%+v), want [%d..%d]", tc.query, len(got), got, tc.wantMinResults, tc.wantMaxResults)
			}
			if tc.wantFirstID != "" && (len(got) == 0 || got[0].StockID != tc.wantFirstID) {
				t.Fatalf("SearchProducts(%q) first item = %v, want %s", tc.query, got, tc.wantFirstID)
			}
			if suggestion != tc.wantSuggestion {
				t.Fatalf("SearchProducts(%q) suggestion = %q, want %q", tc.query, suggestion, tc.wantSuggestion)
			}
		})
	}
}

func TestSearchProductsRelevanceOrder(t *testing.T) {
	cards := []ProductCardView{
		{StockID: "origin_only", Name: "Sayur Segar", Commodity: "Sayur", Origin: "Lembang, KBB"},
		{StockID: "name_match", Name: "Lembang Organik", Commodity: "Lembang", Origin: "Bandung"},
	}
	got, _ := SearchProducts(cards, ProductFilter{Query: "lembang"})
	if len(got) != 2 || got[0].StockID != "name_match" {
		t.Fatalf("expected name_match ranked above origin_only, got %+v", got)
	}
}

func BenchmarkSearchProducts(b *testing.B) {
	cards := searchTestCards()
	f := ProductFilter{Query: "brras"}
	for b.Loop() {
		SearchProducts(cards, f)
	}
}
