package service

import (
	"crypto/rand"
	"fmt"
	"math"
	"math/big"
	"strings"

	"agrilink/internal/model"
)

// LogisticsQuote holds calculated delivery fleet, shipping fee, and consolidation hub details.
type LogisticsQuote struct {
	DistanceKm    float64 `json:"distance_km"`
	FleetType     string  `json:"fleet_type"`
	ShippingCost  int64   `json:"shipping_cost"`
	CollectionHub string  `json:"collection_hub"`
}

// NormalizeQualityGrade maps free-form or empty grade values to GRADE_A, GRADE_B, or GRADE_CURAH.
func NormalizeQualityGrade(raw string) string {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case model.GradeA, "A":
		return model.GradeA
	case model.GradeB, "B":
		return model.GradeB
	case model.GradeCurah, "CURAH", "C":
		return model.GradeCurah
	default:
		return model.GradeA
	}
}

// NormalizePaymentMethod maps payment method inputs to supported local escrow simulation methods.
func NormalizePaymentMethod(raw string) string {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "VA_BRI":
		return "VA_BRI"
	case "VA_BCA":
		return "VA_BCA"
	default:
		return "QRIS"
	}
}

// CalculateLogistics estimates dynamic shipping cost using distance and tonnage tiers.
func CalculateLogistics(distanceKm, totalWeightKg float64, originDistrict string) LogisticsQuote {
	dist := math.Max(3, math.Round(distanceKm*10)/10)
	fleet := "PICKUP_L300"
	base := 45000.0
	perKm := 4500.0

	switch {
	case totalWeightKg < 50:
		fleet = "MOTOR_BAK"
		base = 15000
		perKm = 2500
	case totalWeightKg > 800:
		fleet = "ENGKEL"
		base = 120000
		perKm = 7500
	}

	rawCost := base + (dist * perKm)
	roundedCost := int64(math.Round(rawCost/1000.0)) * 1000
	district := strings.TrimSpace(originDistrict)
	if district == "" {
		district = "Sentra Terdekat"
	}

	return LogisticsQuote{
		DistanceKm:    dist,
		FleetType:     fleet,
		ShippingCost:  roundedCost,
		CollectionHub: "Titik Kumpul Poktan " + district,
	}
}

// CalculateEscrowDP clamps dpPercent to [30, 100] (default 30) and computes DP over subtotal + shipping.
func CalculateEscrowDP(subtotal, shippingCost int64, dpPercent int) (int, int64, int64) {
	pct := dpPercent
	if pct <= 0 {
		pct = 30
	}
	if pct < 30 {
		pct = 30
	}
	if pct > 100 {
		pct = 100
	}
	totalWithShipping := subtotal + shippingCost
	if totalWithShipping < 0 {
		totalWithShipping = 0
	}
	dpAmount := int64(math.Round(float64(totalWithShipping) * float64(pct) / 100.0))
	return pct, dpAmount, totalWithShipping
}

// NeedsDualSignoffOTP returns true when actual shrinkage exceeds the 3% normal tolerance.
func NeedsDualSignoffOTP(orderedKg, actualKg float64) bool {
	if orderedKg <= 0 {
		return false
	}
	shrinkage := (orderedKg - actualKg) / orderedKg
	return shrinkage > 0.03
}

// GenerateHandoverOTP produces a 6-digit numeric handover verification code.
func GenerateHandoverOTP() string {
	n, err := rand.Int(rand.Reader, big.NewInt(900000))
	if err != nil {
		return "482910"
	}
	return fmt.Sprintf("%06d", n.Int64()+100000)
}
