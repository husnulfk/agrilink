package service_test

import (
	"testing"

	"agrilink/internal/service"
)

func TestNormalizeSlug(t *testing.T) {
	cases := map[string]string{
		"Cabai Merah Keriting": "cabai_merah_keriting",
		"jawa-barat":           "jawa_barat",
		"  Tomat   Merah  ":    "tomat_merah",
		"":                     "",
	}
	for in, want := range cases {
		if got := service.NormalizeSlug(in); got != want {
			t.Fatalf("NormalizeSlug(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestComputeAnomalyStatus(t *testing.T) {
	trend := []service.PriceTrendPoint{
		{Date: "2026-12-05", ProducerPrice: 20000},
		{Date: "2026-12-06", ProducerPrice: 20000},
		{Date: "2026-12-07", ProducerPrice: 20000},
	}

	if got := service.ComputeAnomalyStatus(20500, trend); got != "NORMAL" {
		t.Fatalf("expected NORMAL, got %s", got)
	}
	if got := service.ComputeAnomalyStatus(21500, trend); got != "WATCH" {
		t.Fatalf("expected WATCH, got %s", got)
	}
	if got := service.ComputeAnomalyStatus(23000, trend); got != "SPIKE" {
		t.Fatalf("expected SPIKE, got %s", got)
	}
	if got := service.ComputeAnomalyStatus(17000, trend); got != "DROP" {
		t.Fatalf("expected DROP, got %s", got)
	}
}
