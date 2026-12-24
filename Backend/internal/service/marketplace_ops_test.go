package service

import "testing"

func TestNormalizeQualityGrade(t *testing.T) {
	cases := map[string]string{
		"":            "GRADE_A",
		"grade_a":     "GRADE_A",
		"B":           "GRADE_B",
		"GRADE_B":     "GRADE_B",
		"curah":       "GRADE_CURAH",
		"GRADE_CURAH": "GRADE_CURAH",
		"unknown":     "GRADE_A",
	}
	for in, want := range cases {
		if got := NormalizeQualityGrade(in); got != want {
			t.Fatalf("NormalizeQualityGrade(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestCalculateLogistics_AllFleetTiersAndMinDistance(t *testing.T) {
	q1 := CalculateLogistics(1.2, 30, "Dramaga")
	if q1.FleetType != "MOTOR_BAK" || q1.DistanceKm != 3 || q1.ShippingCost != 23000 {
		t.Fatalf("unexpected motor quote: %+v", q1)
	}
	if q1.CollectionHub != "Titik Kumpul Poktan Dramaga" {
		t.Fatalf("unexpected hub: %q", q1.CollectionHub)
	}

	q2 := CalculateLogistics(12, 150, "Lembang")
	if q2.FleetType != "PICKUP_L300" || q2.ShippingCost != 99000 {
		t.Fatalf("unexpected pickup quote: %+v", q2)
	}

	q3 := CalculateLogistics(20, 1000, "")
	if q3.FleetType != "ENGKEL" || q3.ShippingCost != 270000 || q3.CollectionHub != "Titik Kumpul Poktan Sentra Terdekat" {
		t.Fatalf("unexpected engkel quote: %+v", q3)
	}
}

func TestCalculateEscrowDP_Clamping(t *testing.T) {
	pct, dp, total := CalculateEscrowDP(1000000, 100000, 0)
	if pct != 30 || total != 1100000 || dp != 330000 {
		t.Fatalf("default DP mismatch: pct=%d dp=%d total=%d", pct, dp, total)
	}
	pct, dp, _ = CalculateEscrowDP(1000000, 0, 10)
	if pct != 30 || dp != 300000 {
		t.Fatalf("low clamp mismatch: pct=%d dp=%d", pct, dp)
	}
	pct, dp, _ = CalculateEscrowDP(1000000, 50000, 150)
	if pct != 100 || dp != 1050000 {
		t.Fatalf("high clamp mismatch: pct=%d dp=%d", pct, dp)
	}
}

func TestNeedsDualSignoffOTP(t *testing.T) {
	if NeedsDualSignoffOTP(100, 98) {
		t.Fatal("2% shrinkage should not require OTP")
	}
	if NeedsDualSignoffOTP(100, 97) {
		t.Fatal("exact 3% shrinkage should not require OTP")
	}
	if !NeedsDualSignoffOTP(100, 96.5) {
		t.Fatal("3.5% shrinkage must require OTP")
	}
	if NeedsDualSignoffOTP(0, 0) {
		t.Fatal("zero ordered weight should not require OTP")
	}
}
