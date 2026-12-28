package service

import (
	"testing"

	"agrilink/internal/model"
)

func TestShouldRejectPriceFloor(t *testing.T) {
	// Farmer explicitly discounted stock price below 85% of Bapanas; buyer pays full stock price -> allowed.
	if shouldRejectPriceFloor(6500, 6500, model.PriceStatusRed) {
		t.Fatalf("expected buyer paying farmer's official discounted stock price to be allowed")
	}
	if shouldRejectPriceFloor(7000, 6500, model.PriceStatusRed) {
		t.Fatalf("expected buyer paying above farmer's stock price to be allowed")
	}
	// Buyer bids BELOW farmer's official stock price AND <85% benchmark -> rejected.
	if !shouldRejectPriceFloor(5400, 6500, model.PriceStatusRed) {
		t.Fatalf("expected buyer bidding below stock price & <85%% floor to be rejected")
	}
	// Buyer bids below stock price but benchmark is GREEN/YELLOW -> allowed.
	if shouldRejectPriceFloor(6000, 6500, model.PriceStatusYellow) {
		t.Fatalf("expected non-RED bid to be allowed")
	}
	// Stock has no explicit price (0) and bid is RED -> rejected.
	if !shouldRejectPriceFloor(5400, 0, model.PriceStatusRed) {
		t.Fatalf("expected RED bid on unpriced stock to be rejected")
	}
}
