package service

import (
	"testing"
	"time"

	"agrilink/internal/model"
)

func TestAggregateFarmerPayoutItems_GroupsPerNotaAndStatus(t *testing.T) {
	t1 := time.Date(2026, 12, 20, 8, 0, 0, 0, time.UTC)
	t2 := time.Date(2026, 12, 22, 8, 0, 0, 0, time.UTC)

	rows := []farmerPayoutRow{
		{
			OrderAllocation:  model.OrderAllocation{ID: "a4", OrderID: "ord_dup", ActualWeightKg: 80, PayoutAmount: 1600000, AllocationStatus: model.AllocStatusCompleted, UpdatedAt: t2},
			InvoiceNumber:    "INV/AGR/DUP",
			Commodity:        "Cabai Merah Keriting",
			BuyerID:          "byr_1",
			BuyerArea:        "Kota Bandung",
			AgreedPricePerKg: 20000,
			DeliveryDate:     t1,
		},
		{
			OrderAllocation:  model.OrderAllocation{ID: "a3", OrderID: "ord_dup", ActualWeightKg: 80, PayoutAmount: 1600000, AllocationStatus: model.AllocStatusCompleted, UpdatedAt: t1},
			InvoiceNumber:    "INV/AGR/DUP",
			Commodity:        "Cabai Merah Keriting",
			BuyerID:          "byr_1",
			BuyerArea:        "Kota Bandung",
			AgreedPricePerKg: 20000,
			DeliveryDate:     t1,
		},
		{
			OrderAllocation:  model.OrderAllocation{ID: "a2", OrderID: "ord_dup", ActualWeightKg: 80, PayoutAmount: 1600000, AllocationStatus: model.AllocStatusCompleted, UpdatedAt: t1},
			InvoiceNumber:    "INV/AGR/DUP",
			Commodity:        "Cabai Merah Keriting",
			BuyerID:          "byr_1",
			BuyerArea:        "Kota Bandung",
			AgreedPricePerKg: 20000,
			DeliveryDate:     t1,
		},
		{
			OrderAllocation:  model.OrderAllocation{ID: "a1", OrderID: "ord_dup", ActualWeightKg: 80, PayoutAmount: 1600000, AllocationStatus: model.AllocStatusCompleted, UpdatedAt: t1},
			InvoiceNumber:    "INV/AGR/DUP",
			Commodity:        "Cabai Merah Keriting",
			BuyerID:          "byr_1",
			BuyerArea:        "Kota Bandung",
			AgreedPricePerKg: 20000,
			DeliveryDate:     t1,
		},
		{
			OrderAllocation:  model.OrderAllocation{ID: "p1", OrderID: "ord_pend", AllocatedKg: 45, AllocationStatus: model.AllocStatusConfirmed, UpdatedAt: t2},
			InvoiceNumber:    "INV/AGR/PEND",
			Commodity:        "Cabai Merah Keriting",
			BuyerID:          "byr_1",
			BuyerArea:        "Kota Bandung",
			AgreedPricePerKg: 22500,
			DeliveryDate:     t2,
		},
	}

	got := aggregateFarmerPayoutItems(rows, map[string]string{"byr_1": "Katering Sunda Rasa"}, "BRI 123")

	if len(got.Items) != 2 {
		t.Fatalf("expected 2 grouped items, got %d: %+v", len(got.Items), got.Items)
	}
	if got.PaidCount != 1 || got.TotalPaid != 6400000 {
		t.Fatalf("unexpected paid summary: count=%d total=%d", got.PaidCount, got.TotalPaid)
	}
	if got.Items[0].ActualKg != 320 || got.Items[0].Amount != 6400000 || got.Items[0].Date != "2026-12-22" {
		t.Fatalf("unexpected grouped paid item: %+v", got.Items[0])
	}
	if got.PendingCount != 1 || got.TotalPending != 1012500 {
		t.Fatalf("unexpected pending summary: count=%d total=%d", got.PendingCount, got.TotalPending)
	}
	if got.Items[1].BuyerName != "Katering Sunda Rasa" || got.Items[1].Status != "PENDING" {
		t.Fatalf("unexpected pending item: %+v", got.Items[1])
	}
}
