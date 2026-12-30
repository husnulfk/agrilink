package service

import (
	"math"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const (
	// AvgTruckSpeedKmh assumes realistic vegetable transport speed on West Java roads.
	AvgTruckSpeedKmh = 40.0
	// HarvestBufferMinutes reserves 2 hours for harvesting, sorting, and packing before pickup.
	HarvestBufferMinutes = 120
	// MinTransitMinutes enforces a minimum 30-minute local transit estimate.
	MinTransitMinutes = 30
)

var slotStartTimeRE = regexp.MustCompile(`(\d{1,2})[.:](\d{2})`)

// BackwardSchedule holds deterministic harvest-to-delivery countdown timestamps in WIB.
type BackwardSchedule struct {
	HarvestDeadlineAt string  `json:"harvest_deadline_at"`
	PickupReadyAt     string  `json:"pickup_ready_at"`
	ArrivalAt         string  `json:"arrival_at"`
	TransitMinutes    int     `json:"transit_minutes"`
	DistanceKm        float64 `json:"distance_km"`
	IsUrgent          bool    `json:"is_urgent"`
}

// ParseDeliveryArrivalWIB combines a delivery date and slot string (e.g. "05.00 - 07.00 WIB")
// into a concrete arrival timestamp in Asia/Jakarta (WIB).
func ParseDeliveryArrivalWIB(deliveryDate time.Time, deliverySlot string) time.Time {
	y, m, d := deliveryDate.In(WIBZone).Date()
	if deliveryDate.Hour() == 0 && deliveryDate.Minute() == 0 && deliveryDate.Location() == time.UTC {
		y, m, d = deliveryDate.Date()
	}
	hour, min := 5, 0
	if matches := slotStartTimeRE.FindStringSubmatch(strings.TrimSpace(deliverySlot)); len(matches) == 3 {
		if h, err := strconv.Atoi(matches[1]); err == nil && h >= 0 && h <= 23 {
			hour = h
		}
		if mm, err := strconv.Atoi(matches[2]); err == nil && mm >= 0 && mm <= 59 {
			min = mm
		}
	}
	return time.Date(y, m, d, hour, min, 0, 0, WIBZone)
}

// CalculateBackwardSchedule computes harvest and pickup deadlines counting backward from arrivalAt.
func CalculateBackwardSchedule(arrivalAt time.Time, distanceKm float64) BackwardSchedule {
	return CalculateBackwardScheduleAt(arrivalAt, distanceKm, time.Now().In(WIBZone))
}

// CalculateBackwardScheduleAt is the deterministic testable version accepting an explicit current time.
func CalculateBackwardScheduleAt(arrivalAt time.Time, distanceKm float64, now time.Time) BackwardSchedule {
	arrivalWIB := arrivalAt.In(WIBZone)
	safeDist := distanceKm
	if safeDist < 0 {
		safeDist = 0
	}

	rawMinutes := (safeDist / AvgTruckSpeedKmh) * 60.0
	rounded := int(math.Ceil(rawMinutes/15.0)) * 15
	if rounded < MinTransitMinutes {
		rounded = MinTransitMinutes
	}

	pickupReady := arrivalWIB.Add(-time.Duration(rounded) * time.Minute)
	harvestDeadline := pickupReady.Add(-time.Duration(HarvestBufferMinutes) * time.Minute)
	isUrgent := now.In(WIBZone).After(harvestDeadline)

	return BackwardSchedule{
		HarvestDeadlineAt: harvestDeadline.Format(time.RFC3339),
		PickupReadyAt:     pickupReady.Format(time.RFC3339),
		ArrivalAt:         arrivalWIB.Format(time.RFC3339),
		TransitMinutes:    rounded,
		DistanceKm:        math.Round(safeDist*10) / 10,
		IsUrgent:          isUrgent,
	}
}
