package service

import (
	"errors"
	"fmt"
	"math"
	"regexp"
	"strconv"
	"strings"
	"time"

	"agrilink/internal/model"
)

const (
	MaxPoolingRadiusKm = 30.0
	BufferStockRatio   = 0.07 // 7% buffer within PRD 5-10% range
)

var (
	ErrMissingParameters = errors.New("Mohon sertakan komoditas, jumlah kebutuhan (kg), dan jadwal pengiriman agar Agent AI dapat mencocokkan stok panen.")
	ErrInsufficientStock = errors.New("Stok petani di radius 30 km belum mencukupi kebutuhan volume saat ini.")
	ErrNotFound          = errors.New("data tidak ditemukan")
	ErrConflict          = errors.New("operasi tidak dapat diproses pada status saat ini")
	ErrInvalidInput      = errors.New("input tidak valid")
)

type ParsedIntent struct {
	Commodity          string  `json:"commodity"`
	RequestedVolumeKg  float64 `json:"requested_volume_kg"`
	DeliveryDate       string  `json:"delivery_date"`
	BuyerBidPricePerKg int64   `json:"buyer_bid_price_per_kg"`
}

type PriceBenchmarkResult struct {
	ReferencePricePerKg int64  `json:"reference_price_per_kg"`
	Source              string `json:"source"`
	UpdatedAt           string `json:"updated_at"`
	PriceStatus         string `json:"price_status"`
	WarningMessage      string `json:"warning_message"`
}

type RevenueShare struct {
	FarmerID        string  `json:"farmer_id"`
	ActualWeightKg  float64 `json:"actual_weight_kg"`
	SharePercentage float64 `json:"share_percentage"`
	PayoutAmount    int64   `json:"payout_amount"`
}

var commodityAliases = []struct {
	keyword   string
	canonical string
}{
	{"cabai rawit", "Cabai Rawit Merah"},
	{"cabe rawit", "Cabai Rawit Merah"},
	{"cabai merah keriting", "Cabai Merah Keriting"},
	{"cabai merah", "Cabai Merah Keriting"},
	{"cabe merah", "Cabai Merah Keriting"},
	{"cabai", "Cabai Merah Keriting"},
	{"cabe", "Cabai Merah Keriting"},
	{"tomat merah", "Tomat Merah"},
	{"tomat", "Tomat Merah"},
	{"bawang merah", "Bawang Merah"},
	{"kentang", "Kentang"},
}

var (
	reVolume  = regexp.MustCompile(`(?i)(\d+(?:[.,]\d+)?)\s*(kg|kilogram|ton|kuintal|kwintal)\b`)
	rePrice   = regexp.MustCompile(`(?i)(?:rp\.?\s*|harga\s*|penawaran\s*)(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(rb|ribu)?`)
	reISODate = regexp.MustCompile(`\b(\d{4}-\d{2}-\d{2})\b`)
)

// ParseBuyerPrompt extracts commodity, volume, delivery date, and bid price from natural Indonesian text.
// shortcut: regex/keyword parser for MVP; upgrade to LLM tool-calling when external AI key is configured.
func ParseBuyerPrompt(promptText, explicitDeliveryDate string, now time.Time) (ParsedIntent, error) {
	lower := strings.ToLower(promptText)
	var out ParsedIntent

	for _, entry := range commodityAliases {
		if strings.Contains(lower, entry.keyword) {
			out.Commodity = entry.canonical
			break
		}
	}

	if m := reVolume.FindStringSubmatch(lower); len(m) == 3 {
		numStr := strings.ReplaceAll(m[1], ",", ".")
		if v, err := strconv.ParseFloat(numStr, 64); err == nil && v > 0 {
			switch m[2] {
			case "ton":
				v *= 1000
			case "kuintal", "kwintal":
				v *= 100
			}
			out.RequestedVolumeKg = v
		}
	}

	if m := rePrice.FindStringSubmatch(lower); len(m) >= 2 {
		digits := strings.NewReplacer(".", "", ",", "").Replace(m[1])
		if p, err := strconv.ParseInt(digits, 10, 64); err == nil && p > 0 {
			if len(m) >= 3 && (m[2] == "rb" || m[2] == "ribu") {
				p *= 1000
			}
			out.BuyerBidPricePerKg = p
		}
	}

	if explicitDeliveryDate != "" {
		if _, err := time.Parse("2006-01-02", explicitDeliveryDate); err != nil {
			return ParsedIntent{}, ErrInvalidInput
		}
		out.DeliveryDate = explicitDeliveryDate
	} else if m := reISODate.FindStringSubmatch(lower); len(m) == 2 {
		out.DeliveryDate = m[1]
	} else if d, ok := parseIndonesianDateHint(lower, now); ok {
		out.DeliveryDate = d.Format("2006-01-02")
	}

	if out.Commodity == "" || out.RequestedVolumeKg <= 0 || out.DeliveryDate == "" {
		return ParsedIntent{}, ErrMissingParameters
	}
	return out, nil
}

func parseIndonesianDateHint(lower string, now time.Time) (time.Time, bool) {
	base := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	if strings.Contains(lower, "besok") {
		return base.AddDate(0, 0, 1), true
	}
	if strings.Contains(lower, "lusa") {
		return base.AddDate(0, 0, 2), true
	}
	weekdays := map[string]time.Weekday{
		"minggu": time.Sunday,
		"senin":  time.Monday,
		"selasa": time.Tuesday,
		"rabu":   time.Wednesday,
		"kamis":  time.Thursday,
		"jumat":  time.Friday,
		"sabtu":  time.Saturday,
	}
	for word, target := range weekdays {
		if strings.Contains(lower, word) {
			diff := (int(target) - int(base.Weekday()) + 7) % 7
			if diff == 0 {
				diff = 7
			}
			return base.AddDate(0, 0, diff), true
		}
	}
	return time.Time{}, false
}

// EvaluatePriceBenchmark classifies buyer bid against reference producer price (FR-1.2 & FR-2.2).
func EvaluatePriceBenchmark(bidPrice int64, ref model.MarketPrice) PriceBenchmarkResult {
	res := PriceBenchmarkResult{
		ReferencePricePerKg: ref.ProducerPricePerKg,
		Source:              ref.Source,
		UpdatedAt:           ref.PriceDate.Format("2006-01-02"),
	}
	if ref.ProducerPricePerKg <= 0 || bidPrice <= 0 {
		res.PriceStatus = model.PriceStatusGreen
		return res
	}

	ratio := float64(bidPrice) / float64(ref.ProducerPricePerKg)
	pctBelow := int(math.Round((1.0 - ratio) * 100))

	switch {
	case ratio >= 0.95:
		res.PriceStatus = model.PriceStatusGreen
		res.WarningMessage = fmt.Sprintf("Penawaran sesuai harga acuan produsen %s (Rp %s/kg).", ref.Region, formatRupiah(ref.ProducerPricePerKg))
	case ratio >= 0.85:
		res.PriceStatus = model.PriceStatusYellow
		res.WarningMessage = fmt.Sprintf("Penawaran %d%% di bawah rata-rata harga produsen %s (Rp %s/kg). Wajar untuk grosir, namun berisiko ditolak sebagian petani.", pctBelow, ref.Region, formatRupiah(ref.ProducerPricePerKg))
	default:
		res.PriceStatus = model.PriceStatusRed
		res.WarningMessage = fmt.Sprintf("Peringatan: Penawaran %d%% di bawah harga acuan produsen %s (Rp %s/kg). Sangat berisiko ditolak petani; disarankan revisi harga.", pctBelow, ref.Region, formatRupiah(ref.ProducerPricePerKg))
	}
	return res
}

// CalculateBaseShelfLife returns estimated base freshness days from commodity and storage method (FR-1.4).
func CalculateBaseShelfLife(commodity, storageMethod string) int {
	c := strings.ToLower(commodity)
	base := [3]int{4, 7, 10} // ROOM_TEMP, VENTILATED_SHADE, COLD_STORAGE
	switch {
	case strings.Contains(c, "tomat"):
		base = [3]int{5, 8, 12}
	case strings.Contains(c, "bawang") || strings.Contains(c, "kentang"):
		base = [3]int{14, 21, 30}
	}

	switch storageMethod {
	case model.StorageRoomTemp:
		return base[0]
	case model.StorageColdStorage:
		return base[2]
	default:
		return base[1]
	}
}

// CalculateArrivalFreshnessDays estimates minimum remaining freshness days upon arrival at buyer (FR-1.4).
// shortcut: estimates transit duration from straight-line distance (<=30 km = same-day, >30 km = +1 day); upgrade with routing API if needed.
func CalculateArrivalFreshnessDays(stocks []model.FarmerStock, deliveryDate time.Time, maxDistanceKm float64) int {
	if len(stocks) == 0 {
		return 0
	}
	transitDays := 0
	if maxDistanceKm > MaxPoolingRadiusKm {
		transitDays = 1
	}

	minRemaining := math.MaxInt
	for _, s := range stocks {
		elapsed := int(deliveryDate.Sub(s.HarvestDate).Hours() / 24)
		if elapsed < 0 {
			elapsed = 0
		}
		rem := s.BaseShelfLifeDays - elapsed - transitDays
		if rem < 1 {
			rem = 1
		}
		if rem < minRemaining {
			minRemaining = rem
		}
	}
	return minRemaining
}

// HaversineKm returns the great-circle distance in kilometers between two coordinates.
func HaversineKm(lat1, lng1, lat2, lng2 float64) float64 {
	const earthRadiusKm = 6371.0
	dLat := (lat2 - lat1) * math.Pi / 180
	dLng := (lng2 - lng1) * math.Pi / 180
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1*math.Pi/180)*math.Cos(lat2*math.Pi/180)*
			math.Sin(dLng/2)*math.Sin(dLng/2)
	return 2 * earthRadiusKm * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}

// CalculateProportionalSplit computes each farmer's revenue strictly proportional to actual weight delivered.
func CalculateProportionalSplit(deliveries []struct {
	FarmerID       string
	ActualWeightKg float64
}, agreedPricePerKg int64) (totalWeight float64, totalValue int64, shares []RevenueShare) {
	for _, d := range deliveries {
		totalWeight += d.ActualWeightKg
	}
	if totalWeight <= 0 {
		return 0, 0, nil
	}
	totalValue = int64(math.Round(totalWeight * float64(agreedPricePerKg)))
	shares = make([]RevenueShare, 0, len(deliveries))
	for _, d := range deliveries {
		ratio := d.ActualWeightKg / totalWeight
		shares = append(shares, RevenueShare{
			FarmerID:        d.FarmerID,
			ActualWeightKg:  d.ActualWeightKg,
			SharePercentage: math.Round(ratio*1000) / 10,
			PayoutAmount:    int64(math.Round(ratio * float64(totalValue))),
		})
	}
	return totalWeight, totalValue, shares
}

func formatRupiah(n int64) string {
	s := strconv.FormatInt(n, 10)
	if len(s) <= 3 {
		return s
	}
	var b strings.Builder
	rem := len(s) % 3
	if rem > 0 {
		b.WriteString(s[:rem])
		if len(s) > rem {
			b.WriteByte('.')
		}
	}
	for i := rem; i < len(s); i += 3 {
		if i > rem {
			b.WriteByte('.')
		}
		b.WriteString(s[i : i+3])
	}
	return b.String()
}
