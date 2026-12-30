package service_test

import (
	"testing"
	"time"

	"agrilink/internal/service"
)

func TestCalculateBackwardScheduleAt_CrossDayAndMinimum(t *testing.T) {
	// Cross-day scenario: arrival tomorrow 06:00 WIB, distance 130.5 km -> raw 195.75 min -> ceil 210 min
	// pickupReady = 02:30 WIB, harvestDeadline = 00:30 WIB
	arrival := time.Date(2026, 12, 31, 6, 0, 0, 0, service.WIBZone)
	nowBefore := time.Date(2026, 12, 30, 20, 0, 0, 0, service.WIBZone)

	got := service.CalculateBackwardScheduleAt(arrival, 130.5, nowBefore)
	if got.TransitMinutes != 210 {
		t.Fatalf("expected 210 transit minutes, got %d", got.TransitMinutes)
	}
	if got.PickupReadyAt != "2026-12-31T02:30:00+07:00" {
		t.Fatalf("expected pickup 2026-12-31T02:30:00+07:00, got %s", got.PickupReadyAt)
	}
	if got.HarvestDeadlineAt != "2026-12-31T00:30:00+07:00" {
		t.Fatalf("expected harvest 2026-12-31T00:30:00+07:00, got %s", got.HarvestDeadlineAt)
	}
	if got.IsUrgent {
		t.Fatalf("expected IsUrgent=false before deadline")
	}

	// Exact 130 km -> raw 195 min (exact multiple of 15) -> 195 min
	gotExact := service.CalculateBackwardScheduleAt(arrival, 130, nowBefore)
	if gotExact.TransitMinutes != 195 {
		t.Fatalf("expected 195 transit minutes for exact 130km, got %d", gotExact.TransitMinutes)
	}

	// Urgent flag when current time is past harvest deadline
	nowAfter := time.Date(2026, 12, 31, 1, 0, 0, 0, service.WIBZone)
	gotUrgent := service.CalculateBackwardScheduleAt(arrival, 130.5, nowAfter)
	if !gotUrgent.IsUrgent {
		t.Fatalf("expected IsUrgent=true after harvest deadline")
	}

	// Minimum 30 minutes for short distance (5 km)
	gotShort := service.CalculateBackwardScheduleAt(arrival, 5, nowBefore)
	if gotShort.TransitMinutes != 30 {
		t.Fatalf("expected minimum 30 transit minutes, got %d", gotShort.TransitMinutes)
	}

	// Slot parsing (WIB)
	parsed := service.ParseDeliveryArrivalWIB(time.Date(2026, 12, 31, 0, 0, 0, 0, time.UTC), "08.00 - 10.00 WIB")
	if parsed.Hour() != 8 || parsed.Minute() != 0 || parsed.Day() != 31 {
		t.Fatalf("unexpected parsed slot arrival: %v", parsed)
	}
}
