package service_test

import (
	"testing"

	"agrilink/internal/service"
)

func TestLookupRegionCoords(t *testing.T) {
	lat, lng, ok := service.LookupRegionCoords("Kab. Bogor", "Dramaga")
	if !ok || lat == 0 || lng == 0 {
		t.Fatalf("expected valid coords for Dramaga, got ok=%v lat=%v lng=%v", ok, lat, lng)
	}
	bLat, bLng, ok := service.LookupRegionCoords("Kota Bandung", "Coblong")
	if !ok || bLat == 0 || bLng == 0 {
		t.Fatalf("expected valid coords for Coblong, got ok=%v lat=%v lng=%v", ok, bLat, bLng)
	}
	dist := service.HaversineKm(bLat, bLng, lat, lng)
	if dist < 120 || dist > 140 {
		t.Fatalf("expected ~130km road distance Bandung->Dramaga, got %.2f km", dist)
	}
	// Fallback match when prefix uses "Kabupaten" instead of "Kab."
	lat2, lng2, ok2 := service.LookupRegionCoords("Kabupaten Bogor", "Ciawi")
	if !ok2 || lat2 == 0 || lng2 == 0 {
		t.Fatalf("expected Kabupaten normalization to match Ciawi, got ok=%v", ok2)
	}
	if len(service.ListJabarRegions()) == 0 {
		t.Fatalf("expected non-empty Jabar regions list")
	}
}
