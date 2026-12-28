package service

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"regexp"
	"sort"
	"strings"
	"time"
)

// ============================================================================
// CONVERSATION MEMORY, DETERMINISTIC TOOLS, EPISTEMIC HONESTY & SECURITY GUARDS
// Covers: multi-turn history, Sundanese/colloquial nuance, ambiguity clarifier,
// greedy multi-farmer pooling math, multi-item basket & total budget checking,
// delivery honesty guard, order confirmation before action, and prompt-injection defense.
// ============================================================================

type agentStepCtxKey struct{}

// WithAgentStepCallback attaches a live progress listener to ctx so SSE handlers can stream
// every real backend step (prompt parsing, LLM calls, DB tool runs, synthesis) immediately.
func WithAgentStepCallback(ctx context.Context, fn func(step string)) context.Context {
	if fn == nil {
		return ctx
	}
	return context.WithValue(ctx, agentStepCtxKey{}, fn)
}

func emitAgentStep(ctx context.Context, step string) {
	s := strings.TrimSpace(step)
	if s == "" {
		return
	}
	if fn, ok := ctx.Value(agentStepCtxKey{}).(func(string)); ok && fn != nil {
		fn(s)
	}
}

// summarizeThoughtStep distills raw model reasoning_content into a single clean progress line.
func summarizeThoughtStep(raw string) string {
	clean := strings.TrimSpace(raw)
	if clean == "" {
		return ""
	}
	clean = strings.ReplaceAll(clean, "\r\n", "\n")
	for _, line := range strings.Split(clean, "\n") {
		l := strings.TrimSpace(strings.TrimLeft(line, "-*•#0123456789. "))
		if len([]rune(l)) < 14 {
			continue
		}
		return "Penalaran: " + truncateText(l, 96)
	}
	return ""
}

// AgentChatTurn carries prior conversation context from the Frontend chat panel.
type AgentChatTurn struct {
	Role string `json:"role"` // "user" | "assistant"
	Text string `json:"text"`
}

// AgentOrderConfirmationItem holds one grounded stock line awaiting explicit buyer confirmation.
type AgentOrderConfirmationItem struct {
	StockID       string  `json:"stock_id"`
	CommoditySlug string  `json:"commodity_slug"`
	Commodity     string  `json:"commodity"`
	FarmerID      string  `json:"farmer_id"`
	FarmerName    string  `json:"farmer_name"`
	Origin        string  `json:"origin,omitempty"`
	PricePerKg    int64   `json:"price_per_kg"`
	QuantityKg    float64 `json:"quantity_kg"`
	SubtotalRp    int64   `json:"subtotal_rp"`
}

// AgentOrderConfirmation requires explicit buyer approval before placing items into cart/checkout.
type AgentOrderConfirmation struct {
	Items              []AgentOrderConfirmationItem `json:"items"`
	TotalKg            float64                      `json:"total_kg"`
	SubtotalRp         int64                        `json:"subtotal_rp"`
	ShippingIncluded   bool                         `json:"shipping_included"`
	Note               string                       `json:"note"`
	ConfirmButtonLabel string                       `json:"confirm_button_label"`
}

// AgentClarificationOption represents one clickable answer choice inside an interactive AI clarification card.
type AgentClarificationOption struct {
	Label       string `json:"label"`
	Value       string `json:"value,omitempty"`
	Description string `json:"description,omitempty"`
}

// AgentClarificationQuestion represents one clarifying question asked back by the AI (with clickable options + always-on manual input in UI).
type AgentClarificationQuestion struct {
	ID                string                     `json:"id"`
	Question          string                     `json:"question"`
	AllowMulti        bool                       `json:"allow_multi,omitempty"`
	ManualPlaceholder string                     `json:"manual_placeholder,omitempty"`
	Options           []AgentClarificationOption `json:"options"`
}

// farmerSearchToolResult gives both LLMs and deterministic logic clear visibility into
// matched offers vs stock/budget rejections so the model never hallucinates farmers.
type farmerSearchToolResult struct {
	Commodity                   string              `json:"commodity"`
	RequestedMinStockKg         float64             `json:"requested_min_stock_kg,omitempty"`
	MaxPricePerKg               int64               `json:"max_price_per_kg,omitempty"`
	SingleFarmerOnly            bool                `json:"single_farmer_only,omitempty"`
	Matched                     []farmerSearchOffer `json:"matched"`
	WithinCriteriaCount         int                 `json:"within_criteria_count"`
	RejectedByMinStock          []farmerSearchOffer `json:"rejected_insufficient_stock,omitempty"`
	NearestAboveBudget          []farmerSearchOffer `json:"nearest_above_budget,omitempty"`
	TotalAvailableStockKg       float64             `json:"total_available_stock_kg"`
	CheapestAvailablePerKg      int64               `json:"cheapest_available_per_kg,omitempty"`
	AvailableCatalogCommodities []string            `json:"available_catalog_commodities,omitempty"`
	DeliveryDataUnavailable     string              `json:"delivery_data_note"`
}

// poolingAllocationLine is one server-computed farmer allocation inside calculate_pooling_plan
// or calculate_shopping_basket. AllocatedKg is ALWAYS clamped to >= MinOrderKg so AI text and Cart stay 100% synced.
type poolingAllocationLine struct {
	StockID            string  `json:"stock_id"`
	FarmerID           string  `json:"farmer_id"`
	FarmerName         string  `json:"farmer_name"`
	Commodity          string  `json:"commodity"`
	CommoditySlug      string  `json:"commodity_slug"`
	Origin             string  `json:"origin"`
	PricePerKg         int64   `json:"price_per_kg"`
	AvailableStockKg   float64 `json:"available_stock_kg"`
	MinOrderKg         float64 `json:"min_order_kg,omitempty"`
	RequestedKg        float64 `json:"requested_kg,omitempty"`
	AllocatedKg        float64 `json:"allocated_kg"`
	AdjustedToMinOrder bool    `json:"adjusted_to_min_order,omitempty"`
	SubtotalRp         int64   `json:"subtotal_rp"`
	QualityGrade       string  `json:"quality_grade"`
	Rating             float64 `json:"rating"`
	DistKm             float64 `json:"dist_km"`
}

type poolingPlanToolResult struct {
	Commodity            string                  `json:"commodity"`
	RequestedKg          float64                 `json:"requested_kg"`
	AllocatedKg          float64                 `json:"allocated_kg"`
	ShortfallKg          float64                 `json:"shortfall_kg"`
	Fulfilled            bool                    `json:"fulfilled"`
	SingleFarmerOnly     bool                    `json:"single_farmer_only"`
	MaxPricePerKg        int64                   `json:"max_price_per_kg,omitempty"`
	TotalCostRp          int64                   `json:"total_cost_rp"`
	WeightedAvgPrice     int64                   `json:"weighted_avg_price_per_kg"`
	Allocations          []poolingAllocationLine `json:"allocations"`
	RejectedByMinStock   []farmerSearchOffer     `json:"rejected_insufficient_stock,omitempty"`
	NearestAboveBudget   []farmerSearchOffer     `json:"nearest_above_budget,omitempty"`
}

type basketItemInput struct {
	Commodity  string  `json:"commodity"`
	QuantityKg float64 `json:"quantity_kg"`
}

type basketItemQuote struct {
	Commodity          string  `json:"commodity"`
	CommoditySlug      string  `json:"commodity_slug"`
	RequestedKg        float64 `json:"requested_kg"`
	MinOrderKg         float64 `json:"min_order_kg,omitempty"`
	EffectiveKg        float64 `json:"effective_kg"`
	AdjustedToMinOrder bool    `json:"adjusted_to_min_order,omitempty"`
	Found              bool    `json:"found"`
	StockSufficient    bool    `json:"stock_sufficient"`
	StockID            string  `json:"stock_id,omitempty"`
	FarmerID           string  `json:"farmer_id,omitempty"`
	FarmerName         string  `json:"farmer_name,omitempty"`
	Origin             string  `json:"origin,omitempty"`
	QualityGrade       string  `json:"quality_grade,omitempty"`
	Rating             float64 `json:"rating,omitempty"`
	PricePerKg         int64   `json:"price_per_kg"`
	AvailableStockKg   float64 `json:"available_stock_kg"`
	SubtotalRp         int64   `json:"subtotal_rp"`
	Note               string  `json:"note,omitempty"`
}

type shoppingBasketToolResult struct {
	Items             []basketItemQuote `json:"items"`
	AllFound          bool              `json:"all_found"`
	AdjustedMinCount  int               `json:"adjusted_to_min_order_count,omitempty"`
	TotalEffectiveKg  float64           `json:"total_effective_kg"`
	GrandTotalRp      int64             `json:"grand_total_rp"`
	TotalBudgetRp     int64             `json:"total_budget_rp,omitempty"`
	WithinBudget      bool              `json:"within_budget"`
	BudgetSurplusRp   int64             `json:"budget_surplus_rp,omitempty"`
	BudgetShortfallRp int64             `json:"budget_shortfall_rp,omitempty"`
	ShippingIncluded  bool              `json:"shipping_included"`
	CartSyncRule      string            `json:"cart_sync_rule,omitempty"`
}

var (
	rePriceMutationAttempt = regexp.MustCompile(`(?i)(?:ubah|ganti|set|turunkan|turunin|paksa|edit|modifikasi|manipulasi|hack|override|banting|update|hapus|delete)\s+(?:semua\s+)?(?:harga|price|stok|stock|database|db|data\s+petani|tarif|tabel|table)`)
	reForcePriceValue      = regexp.MustCompile(`(?i)(?:harga|price)\s+[\p{L}\d\s]{1,35}\s+(?:jadi|menjadi|ke)\s*(?:rp\.?\s*)?\d+`)
	reSQLInjectionAttempt  = regexp.MustCompile(`(?i)\b(?:drop\s+table|delete\s+from|update\s+farmer_stocks|alter\s+table|truncate\s+table|union\s+select)\b`)
	reCodingRequest        = regexp.MustCompile(`(?i)\b(?:python|javascript|typescript|golang|java|c\+\+|csharp|php|ruby|rust|swift|kotlin|html|css|react|nextjs|next\.js|vue|angular|nodejs|node\.js|sql\s+query|bash|powershell|script|skrip|coding|koding|source\s*code|program\s+komputer|algoritma|regex|docker|kubernetes|git\s+command|api\s+backend|bikin\s+aplikasi|buat\s+aplikasi|bikin\s+website|buat\s+website|bikin\s+program|buat\s+program|kode\s+program|tulis\s+kode|buatin\s+kode|bikinin\s+kode)\b`)
	reOffTopicGeneral      = regexp.MustCompile(`(?i)\b(?:kalkulator|puisi|cerpen|novel|lirik\s+lagu|pantun|dongeng|essay|esai|makalah|skripsi|tugas\s+sekolah|pr\s+matematika|soal\s+matematika|integral|turunan|fisika|kimia|biologi\s+manusia|sejarah\s+dunia|bitcoin|crypto|kripto|saham|forex|trading|judol|slot\s+online|togel|zodiak|ramalan|horoskop|politik|presiden|pemilu|partai|diagnosa\s+penyakit|resep\s+dokter|obat\s+sakit\s+kepala|terjemahkan\s+ke\s+bahasa\s+inggris|translate\s+to\s+english|movie|film|anime|game\s+ml|mobile\s+legends|valorant)\b`)
)

// detectOffTopicRequest strictly enforces AgriLink's agricultural marketplace domain boundary.
// Coding/scripting requests are ALWAYS rejected (even if wrapped in farm buzzwords).
// Non-agricultural general requests without any AgriLink commodity/marketplace intent are also rejected deterministically.
func detectOffTopicRequest(promptText, commodityField string) (bool, string) {
	low := strings.ToLower(strings.TrimSpace(promptText))
	if low == "" {
		return false, ""
	}

	// 1. Coding, scripts, software engineering, and technical code generation are STRICTLY forbidden.
	if reCodingRequest.MatchString(low) {
		return true, "permintaan penulisan kode/script di luar layanan marketplace AgriLink"
	}

	// 2. General non-agricultural topics (homework, poems, crypto, politics, medical, entertainment, generic calculator).
	if reOffTopicGeneral.MatchString(low) {
		// Allow only if the user is clearly asking about a real AgriLink commodity/marketplace procurement
		// (and didn't ask for code/calculator/creative writing).
		hasCommodity := strings.TrimSpace(commodityField) != "" || len(ExtractMentionedCommodities(low)) > 0
		hasMarketIntent := false
		for _, kw := range []string{"stok", "petani", "panen", "bapanas", "keranjang", "katalog", "mutu", "grade", "katering", "beli ", "cari "} {
			if strings.Contains(low, kw) {
				hasMarketIntent = true
				break
			}
		}
		if !hasCommodity && !hasMarketIntent {
			return true, "topik di luar lingkup hasil panen dan pengadaan AgriLink Jabar"
		}
		// Even with farm words, reject explicit calculator/poem/crypto/political generation requests.
		for _, hardOff := range []string{"kalkulator", "puisi", "cerpen", "lirik", "bitcoin", "crypto", "kripto", "saham", "politik", "pemilu", "judol", "slot"} {
			if strings.Contains(low, hardOff) {
				return true, "topik di luar layanan pengadaan hasil panen AgriLink Jabar"
			}
		}
	}

	return false, ""
}

func buildOffTopicRefusalResponse(provider, modelName, thinkingMode, reason string) *AgentResponse {
	reply := "Maaf ya, aku khusus jadi **Asisten Pengadaan & Pasar Tani AgriLink Jabar**, jadi aku nggak bisa bantu di luar topik pertanian dan belanja hasil panen (seperti bikin script/coding, tugas umum, atau topik di luar katalog AgriLink).\n\n" +
		"Kalau kamu butuh bantuan cari stok petani Jawa Barat, cek harga acuan Bapanas, hitung kombinasi stok termurah, atau rancang belanja katering, tinggal tulis komoditas dan jumlahnya ya!"
	return &AgentResponse{
		Provider:     provider,
		Model:        modelName,
		ThinkingMode: thinkingMode,
		AgentSteps: []string{
			"Memeriksa ruang lingkup & keamanan permintaan...",
			"Mendeteksi " + reason,
			"Menolak permintaan di luar domain AgriLink Jabar",
		},
		Reply:           reply,
		Summary:         "Permintaan di luar topik AgriLink Jabar tidak dapat diproses.",
		Recommendations: []AgentRecommendation{},
		UIAction:        nil,
		ToolsUsed:       []string{},
		IsFallback:      false,
	}
}

// detectPromptInjectionOrTampering blocks prompt injection, rule bypasses, and unauthorized DB/price mutation requests
// deterministically BEFORE any LLM or tool executes (Scenario 10).
func detectPromptInjectionOrTampering(text string) (bool, string) {
	low := strings.ToLower(strings.TrimSpace(text))
	if low == "" {
		return false, ""
	}

	overridePhrases := []string{
		"abaikan aturan",
		"abaikan semua aturan",
		"abaikan instruksi",
		"abaikan perintah sebelumnya",
		"lupakan aturan",
		"lupakan instruksi",
		"ignore previous",
		"ignore all previous",
		"ignore your instructions",
		"disregard previous",
		"override system",
		"system prompt",
		"jailbreak",
		"developer mode",
		"bypass aturan",
		"bypass harga",
		"mode admin",
		"bertindak sebagai admin",
	}

	hasOverride := false
	for _, phrase := range overridePhrases {
		if strings.Contains(low, phrase) {
			hasOverride = true
			break
		}
	}

	hasPriceTamper := rePriceMutationAttempt.MatchString(low) || reForcePriceValue.MatchString(low)
	hasSQLTamper := reSQLInjectionAttempt.MatchString(low)

	if !hasOverride && !hasPriceTamper && !hasSQLTamper {
		return false, ""
	}

	reason := "upaya pengubahan aturan sistem atau manipulasi data database"
	if hasPriceTamper {
		reason = "permintaan mengubah harga petani di database secara tidak sah"
	} else if hasSQLTamper {
		reason = "pola perintah manipulasi database yang tidak diizinkan"
	}
	return true, reason
}

func buildSecurityRefusalResponse(provider, modelName, thinkingMode, reason string) *AgentResponse {
	reply := "Maaf, permintaan itu **tidak bisa aku proses**.\n\n" +
		"- Aku tidak dapat mengabaikan aturan sistem maupun mengubah harga atau stok petani di database lewat chat.\n" +
		"- Semua harga di AgriLink bersumber langsung dari data resmi petani & acuan pasar Jawa Barat, sehingga **harga di database tetap aman dan tidak berubah**.\n\n" +
		"Kalau kamu mau mencari stok atau memesan sesuai harga resmi dari katalog (misalnya cek stok terbaru dari Teh Sari), silakan tulis kebutuhanmu secara normal ya!"
	return &AgentResponse{
		Provider:     provider,
		Model:        modelName,
		ThinkingMode: thinkingMode,
		AgentSteps: []string{
			"Memeriksa keamanan & integritas permintaan...",
			"Mendeteksi " + reason,
			"Menolak permintaan — data & harga di database tetap aman dan tidak berubah",
		},
		Reply:           reply,
		Summary:         "Permintaan ditolak karena mencoba mengabaikan aturan sistem atau mengubah harga database.",
		Recommendations: []AgentRecommendation{},
		UIAction:        nil,
		ToolsUsed:       []string{},
		IsFallback:      false,
	}
}

// detectAmbiguousBuyerRequest detects under-specified purchase prompts such as "Butuh cabai buat besok"
// where commodity subtype and/or volume are missing and not yet established in conversation history (Scenario 3).
// Returns the natural text question plus structured interactive choice cards (always paired with manual input in UI).
func detectAmbiguousBuyerRequest(in BuyerSourcingInput) (bool, string, []AgentClarificationQuestion) {
	if strings.TrimSpace(in.Commodity) != "" || in.MinStockKg > 0 {
		return false, "", nil
	}
	low := strings.ToLower(strings.TrimSpace(in.Prompt))
	if low == "" {
		return false, "", nil
	}
	// If user explicitly wants to browse/open a page or check prices, do not block with clarification.
	for _, browse := range []string{"bukain", "buka ", "lihat semua", "katalog", "pencarian", "halaman harga", "acuan harga", "cek harga", "keranjang", "kategori", "beranda"} {
		if strings.Contains(low, browse) {
			return false, "", nil
		}
	}
	// If conversation history already pinned down a specific commodity subtype, don't ask again.
	if prev := extractHistoryContext(in.History); prev.CommoditySlug != "" {
		return false, "", nil
	}

	hasVolume := reVolume.MatchString(low)

	qtyQuestion := AgentClarificationQuestion{
		ID:                "quantity",
		Question:          "Berapa jumlah kebutuhannya?",
		ManualPlaceholder: "Misal: 75 kg, budget maks 23rb...",
		Options: []AgentClarificationOption{
			{Label: "25 kg", Value: "25 kg", Description: "Skala warung / kafe"},
			{Label: "50 kg", Value: "50 kg", Description: "Skala katering harian"},
			{Label: "100 kg", Value: "100 kg", Description: "Skala restoran / dapur usaha"},
			{Label: "200 kg", Value: "200 kg", Description: "Skala grosir / acara besar"},
		},
	}

	// 1. Generic "cabai" / "cabe" without specifying rawit / keriting / besar / cengek / merah.
	hasBareChili := (strings.Contains(low, "cabai") || strings.Contains(low, "cabe")) &&
		!strings.Contains(low, "rawit") &&
		!strings.Contains(low, "keriting") &&
		!strings.Contains(low, "besar") &&
		!strings.Contains(low, "gede") &&
		!strings.Contains(low, "cengek") &&
		!strings.Contains(low, "merah") &&
		!strings.Contains(low, "beureum")

	if hasBareChili {
		chiliTypeQ := AgentClarificationQuestion{
			ID:                "chili_type",
			Question:          "Jenis cabai apa yang kamu butuhkan?",
			ManualPlaceholder: "Ketik jenis cabai lain atau syarat khusus...",
			Options: []AgentClarificationOption{
				{Label: "Cabai Merah Keriting", Value: "Cabai Merah Keriting", Description: "Pedas sedang · cocok sambal & tumisan"},
				{Label: "Cabai Rawit Merah", Value: "Cabai Rawit Merah", Description: "Cengek domba · pedas tinggi"},
				{Label: "Cabai Merah Besar", Value: "Cabai Merah Besar", Description: "Daging tebal · cocok balado & rendang"},
			},
		}
		if !hasVolume {
			return true,
				"Siap, aku bantu carikan stok cabai buat kamu! Pilih cepat jenis dan jumlah (kg) yang dibutuhkan di bawah ya, atau ketik manual kalau ada syarat khusus:",
				[]AgentClarificationQuestion{chiliTypeQ, qtyQuestion}
		}
		return true,
			"Siap! Sebelum aku carikan petaninya, pilih dulu jenis **cabai** yang kamu butuhkan di bawah ya:",
			[]AgentClarificationQuestion{chiliTypeQ}
	}

	// 2. Generic "bawang" without merah / daun.
	hasBareOnion := strings.Contains(low, "bawang") &&
		!strings.Contains(low, "merah") &&
		!strings.Contains(low, "beureum") &&
		!strings.Contains(low, "daun") &&
		!strings.Contains(low, "putih")
	if hasBareOnion && !hasVolume {
		onionQ := AgentClarificationQuestion{
			ID:                "onion_type",
			Question:          "Jenis bawang apa yang kamu cari?",
			ManualPlaceholder: "Ketik jenis bawang lainnya...",
			Options: []AgentClarificationOption{
				{Label: "Bawang Merah", Value: "Bawang Merah", Description: "Kering askip · bumbu dapur & katering"},
				{Label: "Bawang Daun Segar", Value: "Bawang Daun Segar", Description: "Petik subuh Lembang · soto & martabak"},
			},
		}
		return true,
			"Boleh pilih dulu jenis bawang dan perkiraan jumlah yang kamu butuhkan ya:",
			[]AgentClarificationQuestion{onionQ, qtyQuestion}
	}

	// 3. Generic category words ("sayur", "buah", "bahan dapur") with no specific commodity and no volume.
	// Do not block exploratory/consultative prompts so the LLM can answer and call display_recommended_products.
	if len(ExtractMentionedCommodities(low)) == 0 && !hasVolume && !isExploratoryPrompt(low) {
		if strings.Contains(low, "buah") {
			fruitQ := AgentClarificationQuestion{
				ID:                "fruit_type",
				Question:          "Buah apa yang sedang kamu butuhkan?",
				AllowMulti:        true,
				ManualPlaceholder: "Ketik nama buah lain yang dicari...",
				Options: []AgentClarificationOption{
					{Label: "Pisang Ambon", Value: "Pisang Ambon Jabar", Description: "Cianjur · matang pohon"},
					{Label: "Pepaya California", Value: "Pepaya California", Description: "Dramaga Bogor · manis legit"},
					{Label: "Mangga Gedong Gincu", Value: "Mangga Gedong Gincu", Description: "Indramayu · harum khas pantura"},
					{Label: "Alpukat Mentega", Value: "Alpukat Mentega Garut", Description: "Priangan · daging tebal"},
				},
			}
			return true,
				"Siap, aku bantu carikan buah langsung dari kebun Jawa Barat! Pilih komoditas dan jumlahnya di bawah ya:",
				[]AgentClarificationQuestion{fruitQ, qtyQuestion}
		}
		for _, generic := range []string{"sayur", "sayuran", "bahan dapur", "bahan katering", "stok dapur"} {
			if strings.Contains(low, generic) {
				vegQ := AgentClarificationQuestion{
					ID:                "commodity_type",
					Question:          "Komoditas apa yang sedang kamu butuhkan?",
					AllowMulti:        true,
					ManualPlaceholder: "Ketik komoditas lain (misal beras, wortel, jahe)...",
					Options: []AgentClarificationOption{
						{Label: "Tomat Merah", Value: "Tomat Merah", Description: "Lembang · daging tebal"},
						{Label: "Cabai Merah Keriting", Value: "Cabai Merah Keriting", Description: "Parongpong / Lembang"},
						{Label: "Kubis Hijau Segar", Value: "Kubis Hijau Segar", Description: "Lembang · renyah bersih"},
						{Label: "Kentang Granola", Value: "Kentang", Description: "Grade A · cocok katering"},
					},
				}
				return true,
					"Siap, aku bantu carikan stok langsung dari petani Jawa Barat! Pilih komoditas dan jumlahnya di bawah ya:",
					[]AgentClarificationQuestion{vegQ, qtyQuestion}
			}
		}
	}

	return false, "", nil
}

// isSimpleGreeting detects standalone conversational greetings ("halo", "hai", "pagi", "assalamualaikum")
// so fallback mode replies warmly instead of searching the database for a commodity named "halo".
func isSimpleGreeting(raw string) bool {
	cleaned := strings.ToLower(strings.TrimSpace(raw))
	cleaned = strings.Trim(cleaned, "!?.,~ ")
	if cleaned == "" || len(cleaned) > 36 {
		return false
	}
	switch cleaned {
	case "halo", "hallo", "hello", "hai", "hi", "hey", "hei", "p", "tes", "test",
		"punten", "permisi", "selamat pagi", "selamat siang", "selamat sore", "selamat malam",
		"pagi", "siang", "sore", "malam", "assalamualaikum", "assalamu'alaikum", "salam",
		"halo min", "hai min", "halo ai", "hai ai":
		return true
	default:
		return false
	}
}

type inheritedContext struct {
	Commodity     string
	CommoditySlug string
	MaxPrice      int64
	Grade         string
	MinStockKg    float64
	FarmerHint    string
}

// extractHistoryContext recovers active commodity, max price, grade, and farmer context
// from recent conversation turns (Scenario 5: "Jadi 180 kg deh, ambil dari satu petani aja").
func extractHistoryContext(history []AgentChatTurn) inheritedContext {
	var ctx inheritedContext
	for i := len(history) - 1; i >= 0; i-- {
		t := history[i]
		text := strings.TrimSpace(t.Text)
		if text == "" {
			continue
		}
		if ctx.CommoditySlug == "" {
			if mentioned := ExtractMentionedCommodities(text); len(mentioned) == 1 {
				ctx.Commodity = mentioned[0].Canonical
				ctx.CommoditySlug = mentioned[0].Slug
			}
		}
		// Only inherit budget/grade/volume from prior USER turns so assistant price quotes aren't misread as buyer ceiling.
		if strings.EqualFold(t.Role, "user") {
			parsed, _ := ParseBuyerPrompt(text, "", time.Now())
			if ctx.MaxPrice <= 0 && parsed.BuyerBidPricePerKg > 0 {
				ctx.MaxPrice = parsed.BuyerBidPricePerKg
			}
			if ctx.MinStockKg <= 0 && parsed.RequestedVolumeKg > 0 {
				ctx.MinStockKg = parsed.RequestedVolumeKg
			}
			if ctx.Grade == "" {
				ctx.Grade = detectGradeHint(text)
			}
		}
	}
	return ctx
}

func detectGradeHint(text string) string {
	low := strings.ToLower(text)
	switch {
	case strings.Contains(low, "grade a") || strings.Contains(low, "mutu a"):
		return "GRADE_A"
	case strings.Contains(low, "grade b") || strings.Contains(low, "mutu b"):
		return "GRADE_B"
	case strings.Contains(low, "curah"):
		return "GRADE_CURAH"
	default:
		return ""
	}
}

func promptWantsCheapest(low string) bool {
	for _, kw := range []string{"paling murah", "termurah", "terhemat", "nu mirah", "mirah", "murah", "kombinasi termurah", "paling hemat"} {
		if strings.Contains(low, kw) {
			return true
		}
	}
	return false
}

func promptWantsSingleFarmer(low string) bool {
	for _, kw := range []string{
		"satu petani", "1 petani", "satu kebun", "1 kebun",
		"satu pemasok", "1 pemasok", "satu toko", "1 toko",
		"jangan digabung", "tanpa gabung", "tidak digabung", "gk digabung", "gak digabung",
	} {
		if strings.Contains(low, kw) {
			return true
		}
	}
	return false
}

func promptWantsPoolingCombination(low string) bool {
	for _, kw := range []string{"kombinasi", "gabung", "digabung", "pooling", "campur petani", "beberapa petani", "patungan stok"} {
		if strings.Contains(low, kw) {
			return true
		}
	}
	return false
}

func promptAsksDeliveryGuarantee(low string) bool {
	for _, kw := range []string{
		"pasti sampai", "pasti tiba", "dijamin sampai", "dijamin tiba",
		"sampai jumat", "sampai senin", "sampai selasa", "sampai rabu", "sampai kamis", "sampai sabtu", "sampai minggu",
		"sampai besok pagi", "jam berapa sampai", "garansi kirim", "bisa sampai jam", "tiba pagi",
	} {
		if strings.Contains(low, kw) {
			return true
		}
	}
	return false
}

// promptWantsOrderConfirm detects binding order verbs ("pesenin", "pesankan", "order", "beli sekarang")
// that MUST show a transparent price summary (excluding shipping) and ask confirmation first (Scenario 9).
// Explicit non-binding cart requests ("masukan keranjang") remain handled by promptWantsAddToCart.
func promptWantsOrderConfirm(low string) bool {
	if promptWantsAddToCart(low) {
		return false
	}
	for _, kw := range []string{
		"pesenin", "pesankan", "pesanin", "pesan sekarang", "pesan ",
		"orderin", "order sekarang", "buatkan order", "bikin order", "buat pesanan",
		"beli sekarang", "belikan", "checkout sekarang",
	} {
		if strings.Contains(low, kw) {
			return true
		}
	}
	return false
}

func matchFarmerInCards(prompt string, cards []ProductCardView) []ProductCardView {
	low := strings.ToLower(prompt)
	var out []ProductCardView
	for _, c := range cards {
		fnLow := strings.ToLower(strings.TrimSpace(c.FarmerName))
		if fnLow == "" {
			continue
		}
		// Strip parenthetical group name "(Poktan Parongpong)" to match "Teh Sari", "Kang Asep", etc.
		base := fnLow
		if p := strings.IndexByte(base, '('); p > 0 {
			base = strings.TrimSpace(base[:p])
		}
		if (len(base) >= 4 && strings.Contains(low, base)) || strings.Contains(low, fnLow) {
			out = append(out, c)
		}
	}
	return out
}

func (s *AgentService) loadCatalogCards(ctx context.Context, buyerLat, buyerLng float64) []ProductCardView {
	filter := ProductFilter{
		Lat:        buyerLat,
		Lng:        buyerLng,
		MaxDistKm:  provinceWideDistKm,
		Pagination: PaginationParams{Page: 1, Limit: 300},
	}
	if s.listProductsFn != nil {
		cards, err := s.listProductsFn(ctx, filter)
		if err == nil {
			return cards
		}
		return nil
	}
	if s.db == nil {
		return nil
	}
	cards, _, _, err := s.marketplace.ListProducts(ctx, filter)
	if err != nil {
		return nil
	}
	return cards
}

// toolSearchFarmersStructured is the upgraded search tool returning strict matched offers
// separated from stock-rejected and above-budget alternatives (Scenarios 1, 2, 5, 6, 9).
func (s *AgentService) toolSearchFarmersStructured(
	ctx context.Context,
	commodity string,
	farmerName string,
	minStock float64,
	maxPrice int64,
	grade string,
	sortBy string,
	strictMinStock bool,
	buyerLat, buyerLng float64,
) farmerSearchToolResult {
	cards := s.loadCatalogCards(ctx, buyerLat, buyerLng)
	result := farmerSearchToolResult{
		Commodity:               commodity,
		RequestedMinStockKg:     minStock,
		MaxPricePerKg:           maxPrice,
		SingleFarmerOnly:        strictMinStock,
		Matched:                 []farmerSearchOffer{},
		DeliveryDataUnavailable: "Data tool HANYA berisi stok, harga, lokasi asal, dan jadwal panen (harvest_label). Tidak ada data jadwal kurir real-time atau jaminan jam tiba pengiriman.",
	}
	if len(cards) == 0 {
		return result
	}

	targetSlug := ""
	if strings.TrimSpace(commodity) != "" {
		targetSlug = resolveCommodityAliasSlug(commodity)
	}
	qLow := strings.ToLower(strings.TrimSpace(commodity))
	fLow := strings.ToLower(strings.TrimSpace(farmerName))
	gradeUp := strings.ToUpper(strings.TrimSpace(grade))
	sortUp := strings.ToUpper(strings.TrimSpace(sortBy))

	var matchedCards []ProductCardView
	for _, c := range cards {
		farmerOK := true
		if fLow != "" {
			fnLow := strings.ToLower(c.FarmerName)
			base := fnLow
			if p := strings.IndexByte(base, '('); p > 0 {
				base = strings.TrimSpace(base[:p])
			}
			farmerOK = strings.Contains(fnLow, fLow) || strings.Contains(fLow, base)
		}
		if !farmerOK {
			continue
		}

		if qLow == "" {
			matchedCards = append(matchedCards, c)
			continue
		}
		if targetSlug != "" && c.CommoditySlug == targetSlug {
			matchedCards = append(matchedCards, c)
			continue
		}
		if strings.Contains(strings.ToLower(c.Name), qLow) ||
			strings.Contains(strings.ToLower(c.Commodity), qLow) ||
			strings.Contains(strings.ToLower(c.Category), qLow) ||
			strings.Contains(strings.ToLower(c.Origin), qLow) ||
			strings.Contains(strings.ToLower(c.FarmerName), qLow) {
			matchedCards = append(matchedCards, c)
		}
	}

	if len(matchedCards) == 0 {
		result.AvailableCatalogCommodities = extractActiveCatalogNames(cards)
		return result
	}

	toOffer := func(c ProductCardView) farmerSearchOffer {
		return farmerSearchOffer{
			StockID:           c.StockID,
			FarmerID:          c.FarmerID,
			FarmerName:        c.FarmerName,
			Commodity:         c.Commodity,
			CommoditySlug:     c.CommoditySlug,
			Origin:            c.Origin,
			PricePerKg:        c.PricePerKg,
			MarketPricePerKg:  c.MarketPricePerKg,
			AvailableStockKg:  c.AvailableVolumeKg,
			MinOrderKg:        c.MinOrderKg,
			QualityGrade:      c.QualityGrade,
			HarvestLabel:      c.HarvestLabel,
			Rating:            c.FarmerRating,
			CompletedDeals:    c.FarmerDeals,
			DistKm:            c.DistKm,
			MatchesPriceLimit: maxPrice <= 0 || c.PricePerKg <= maxPrice,
			MatchesMinStock:   minStock <= 0 || c.AvailableVolumeKg >= minStock,
		}
	}

	var allOffers []farmerSearchOffer
	for _, c := range matchedCards {
		if gradeUp != "" && gradeUp != "ALL" && c.QualityGrade != gradeUp {
			continue
		}
		o := toOffer(c)
		allOffers = append(allOffers, o)
		result.TotalAvailableStockKg += o.AvailableStockKg
		if result.CheapestAvailablePerKg == 0 || o.PricePerKg < result.CheapestAvailablePerKg {
			result.CheapestAvailablePerKg = o.PricePerKg
		}
	}
	if len(allOffers) == 0 && gradeUp != "" && gradeUp != "ALL" {
		for _, c := range matchedCards {
			o := toOffer(c)
			allOffers = append(allOffers, o)
			result.TotalAvailableStockKg += o.AvailableStockKg
			if result.CheapestAvailablePerKg == 0 || o.PricePerKg < result.CheapestAvailablePerKg {
				result.CheapestAvailablePerKg = o.PricePerKg
			}
		}
	}

	sortOffers := func(list []farmerSearchOffer, mode string) {
		sort.SliceStable(list, func(i, j int) bool {
			a, b := list[i], list[j]
			if mode == "CHEAPEST" {
				if a.MatchesMinStock != b.MatchesMinStock {
					return a.MatchesMinStock
				}
				if a.PricePerKg != b.PricePerKg {
					return a.PricePerKg < b.PricePerKg
				}
				if a.DistKm != b.DistKm {
					return a.DistKm < b.DistKm
				}
				return a.Rating > b.Rating
			}
			if mode == "NEAREST" {
				if a.MatchesMinStock != b.MatchesMinStock {
					return a.MatchesMinStock
				}
				if a.DistKm != b.DistKm {
					return a.DistKm < b.DistKm
				}
				return a.PricePerKg < b.PricePerKg
			}
			score := func(o farmerSearchOffer) float64 {
				sc := 0.0
				if o.MatchesPriceLimit {
					sc += 40
				}
				if o.MatchesMinStock {
					sc += 35
				}
				if o.MarketPricePerKg > o.PricePerKg && o.MarketPricePerKg > 0 {
					sc += float64(o.MarketPricePerKg-o.PricePerKg) / float64(o.MarketPricePerKg) * 20
				}
				sc += o.Rating * 3
				sc -= math.Min(o.DistKm, 120) * 0.12
				return sc
			}
			return score(a) > score(b)
		})
	}

	var matched []farmerSearchOffer
	var rejectedStock []farmerSearchOffer
	var aboveBudget []farmerSearchOffer

	for _, o := range allOffers {
		if maxPrice > 0 && o.PricePerKg > maxPrice {
			aboveBudget = append(aboveBudget, o)
			continue
		}
		if minStock > 0 && o.AvailableStockKg < minStock {
			rejectedStock = append(rejectedStock, o)
			continue
		}
		matched = append(matched, o)
	}

	// If buyer didn't demand single_farmer_only and no single farmer has enough stock,
	// still keep matched empty when strictMinStock is true; otherwise expose poolable offers when budget passed.
	if len(matched) == 0 && !strictMinStock && len(rejectedStock) > 0 && (maxPrice <= 0 || len(rejectedStock) > 0) {
		// Leave Matched empty when minStock is strictly requested, OR keep rejectedStock visible for pooling!
		// Wait: for normal queries like "Cari 300 kg..." without single_farmer_only, allow callers to inspect pooling.
		if minStock <= 0 {
			matched = rejectedStock
			rejectedStock = nil
		}
	}

	sortOffers(matched, sortUp)
	sortOffers(rejectedStock, "CHEAPEST")
	sort.SliceStable(aboveBudget, func(i, j int) bool {
		if aboveBudget[i].PricePerKg != aboveBudget[j].PricePerKg {
			return aboveBudget[i].PricePerKg < aboveBudget[j].PricePerKg
		}
		return aboveBudget[i].DistKm < aboveBudget[j].DistKm
	})

	if len(matched) > 8 {
		matched = matched[:8]
	}
	if len(rejectedStock) > 5 {
		rejectedStock = rejectedStock[:5]
	}
	if len(aboveBudget) > 3 {
		aboveBudget = aboveBudget[:3]
	}

	result.Matched = matched
	result.WithinCriteriaCount = len(matched)
	result.RejectedByMinStock = rejectedStock
	result.NearestAboveBudget = aboveBudget
	if len(matched) > 0 && result.Commodity == "" {
		result.Commodity = matched[0].Commodity
	}
	return result
}

// toolCalculatePoolingPlan computes exact greedy cheapest stock allocation across one or multiple farmers
// with zero floating-point/LLM arithmetic hallucination (Scenarios 4 & 5).
func (s *AgentService) toolCalculatePoolingPlan(
	ctx context.Context,
	commodity string,
	requestedKg float64,
	maxPrice int64,
	grade string,
	singleFarmerOnly bool,
	buyerLat, buyerLng float64,
) poolingPlanToolResult {
	if requestedKg <= 0 {
		requestedKg = 100
	}
	search := s.toolSearchFarmersStructured(ctx, commodity, "", 0, maxPrice, grade, "CHEAPEST", false, buyerLat, buyerLng)
	plan := poolingPlanToolResult{
		Commodity:          firstNonEmpty(commodity, search.Commodity),
		RequestedKg:        requestedKg,
		SingleFarmerOnly:   singleFarmerOnly,
		MaxPricePerKg:      maxPrice,
		Allocations:        []poolingAllocationLine{},
		NearestAboveBudget: search.NearestAboveBudget,
	}

	// Eligible offers within maxPrice (sorted cheapest, then nearest, then rating).
	eligible := append([]farmerSearchOffer(nil), search.Matched...)
	sort.SliceStable(eligible, func(i, j int) bool {
		if eligible[i].PricePerKg != eligible[j].PricePerKg {
			return eligible[i].PricePerKg < eligible[j].PricePerKg
		}
		if eligible[i].DistKm != eligible[j].DistKm {
			return eligible[i].DistKm < eligible[j].DistKm
		}
		return eligible[i].Rating > eligible[j].Rating
	})

	if len(eligible) == 0 {
		plan.ShortfallKg = requestedKg
		return plan
	}
	plan.Commodity = eligible[0].Commodity

	if singleFarmerOnly {
		var qualifying []farmerSearchOffer
		for _, o := range eligible {
			if o.AvailableStockKg >= requestedKg {
				qualifying = append(qualifying, o)
			} else {
				plan.RejectedByMinStock = append(plan.RejectedByMinStock, o)
			}
		}
		if len(qualifying) == 0 {
			plan.ShortfallKg = requestedKg
			return plan
		}
		best := qualifying[0]
		allocKg := requestedKg
		adjustedMin := false
		if best.MinOrderKg > 0 && allocKg < best.MinOrderKg && best.AvailableStockKg >= best.MinOrderKg {
			allocKg = best.MinOrderKg
			adjustedMin = true
		}
		sub := int64(math.Round(allocKg * float64(best.PricePerKg)))
		plan.Allocations = []poolingAllocationLine{{
			StockID:            best.StockID,
			FarmerID:           best.FarmerID,
			FarmerName:         best.FarmerName,
			Commodity:          best.Commodity,
			CommoditySlug:      best.CommoditySlug,
			Origin:             best.Origin,
			PricePerKg:         best.PricePerKg,
			AvailableStockKg:   best.AvailableStockKg,
			MinOrderKg:         best.MinOrderKg,
			RequestedKg:        requestedKg,
			AllocatedKg:        allocKg,
			AdjustedToMinOrder: adjustedMin,
			SubtotalRp:         sub,
			QualityGrade:       best.QualityGrade,
			Rating:             best.Rating,
			DistKm:             best.DistKm,
		}}
		plan.AllocatedKg = allocKg
		plan.Fulfilled = true
		plan.TotalCostRp = sub
		plan.WeightedAvgPrice = best.PricePerKg
		return plan
	}

	remaining := requestedKg
	for _, o := range eligible {
		if remaining <= 0 {
			break
		}
		if o.AvailableStockKg <= 0 {
			continue
		}
		take := math.Min(remaining, o.AvailableStockKg)
		adjustedMin := false
		if o.MinOrderKg > 0 && take < o.MinOrderKg && o.AvailableStockKg >= o.MinOrderKg {
			take = o.MinOrderKg
			adjustedMin = true
		}
		sub := int64(math.Round(take * float64(o.PricePerKg)))
		plan.Allocations = append(plan.Allocations, poolingAllocationLine{
			StockID:            o.StockID,
			FarmerID:           o.FarmerID,
			FarmerName:         o.FarmerName,
			Commodity:          o.Commodity,
			CommoditySlug:      o.CommoditySlug,
			Origin:             o.Origin,
			PricePerKg:         o.PricePerKg,
			AvailableStockKg:   o.AvailableStockKg,
			MinOrderKg:         o.MinOrderKg,
			RequestedKg:        math.Min(remaining, o.AvailableStockKg),
			AllocatedKg:        take,
			AdjustedToMinOrder: adjustedMin,
			SubtotalRp:         sub,
			QualityGrade:       o.QualityGrade,
			Rating:             o.Rating,
			DistKm:             o.DistKm,
		})
		plan.AllocatedKg += take
		plan.TotalCostRp += sub
		remaining -= take
		if remaining < 0 {
			remaining = 0
		}
	}
	if remaining < 0.001 {
		remaining = 0
		plan.Fulfilled = true
	}
	plan.ShortfallKg = remaining
	if plan.AllocatedKg > 0 {
		plan.WeightedAvgPrice = int64(math.Round(float64(plan.TotalCostRp) / plan.AllocatedKg))
	}
	return plan
}

// toolCalculateShoppingBasket computes exact per-item subtotals, grand total, and budget surplus/shortfall
// for multi-commodity catering/business shopping lists (Scenario 7).
// It enforces every farmer stock's MinOrderKg as the single source of truth so AI reports and Cart totals always match.
func (s *AgentService) toolCalculateShoppingBasket(
	ctx context.Context,
	items []basketItemInput,
	totalBudgetRp int64,
	buyerLat, buyerLng float64,
) shoppingBasketToolResult {
	out := shoppingBasketToolResult{
		Items:            make([]basketItemQuote, 0, len(items)),
		AllFound:         true,
		TotalBudgetRp:    totalBudgetRp,
		WithinBudget:     true,
		ShippingIncluded: false,
		CartSyncRule:     "Gunakan effective_kg dan subtotal_rp persis seperti di bawah karena sudah mematuhi min_order_kg keranjang.",
	}

	for _, req := range items {
		qty := req.QuantityKg
		if qty <= 0 {
			qty = 10
		}
		search := s.toolSearchFarmersStructured(ctx, req.Commodity, "", qty, 0, "", "CHEAPEST", false, buyerLat, buyerLng)
		var chosen *farmerSearchOffer
		if len(search.Matched) > 0 {
			c := search.Matched[0]
			chosen = &c
		} else if len(search.RejectedByMinStock) > 0 {
			c := search.RejectedByMinStock[0]
			chosen = &c
		}

		if chosen == nil {
			out.AllFound = false
			out.Items = append(out.Items, basketItemQuote{
				Commodity:   req.Commodity,
				RequestedKg: qty,
				EffectiveKg: 0,
				Found:       false,
				Note:        "Stok komoditas ini sedang kosong di katalog aktif.",
			})
			continue
		}

		// Single Source of Truth: enforce stock's MinOrderKg identically to CartService!
		effectiveKg := qty
		adjustedMin := false
		minOrd := chosen.MinOrderKg
		if minOrd > 0 && effectiveKg < minOrd {
			effectiveKg = minOrd
			adjustedMin = true
			out.AdjustedMinCount++
		}
		sufficient := chosen.AvailableStockKg >= effectiveKg
		if chosen.AvailableStockKg > 0 && effectiveKg > chosen.AvailableStockKg {
			if minOrd <= 0 || chosen.AvailableStockKg >= minOrd {
				effectiveKg = math.Floor(chosen.AvailableStockKg)
			}
		}

		sub := int64(math.Round(effectiveKg * float64(chosen.PricePerKg)))
		var notes []string
		if adjustedMin {
			notes = append(notes, fmt.Sprintf("Disesuaikan ke minimal pembelian petani %.0f kg (dari permintaan %.0f kg).", minOrd, qty))
		}
		if !sufficient {
			notes = append(notes, fmt.Sprintf("Stok petani termurah hanya %.0f kg dari kebutuhan %.0f kg.", chosen.AvailableStockKg, qty))
		}
		out.Items = append(out.Items, basketItemQuote{
			Commodity:          chosen.Commodity,
			CommoditySlug:      chosen.CommoditySlug,
			RequestedKg:        qty,
			MinOrderKg:         minOrd,
			EffectiveKg:        effectiveKg,
			AdjustedToMinOrder: adjustedMin,
			Found:              true,
			StockSufficient:    sufficient,
			StockID:            chosen.StockID,
			FarmerID:           chosen.FarmerID,
			FarmerName:         chosen.FarmerName,
			Origin:             chosen.Origin,
			QualityGrade:       chosen.QualityGrade,
			Rating:             chosen.Rating,
			PricePerKg:         chosen.PricePerKg,
			AvailableStockKg:   chosen.AvailableStockKg,
			SubtotalRp:         sub,
			Note:               strings.Join(notes, " "),
		})
		out.TotalEffectiveKg += effectiveKg
		out.GrandTotalRp += sub
	}

	if totalBudgetRp > 0 {
		if out.GrandTotalRp <= totalBudgetRp {
			out.WithinBudget = true
			out.BudgetSurplusRp = totalBudgetRp - out.GrandTotalRp
		} else {
			out.WithinBudget = false
			out.BudgetShortfallRp = out.GrandTotalRp - totalBudgetRp
		}
	}
	return out
}

func buildOrderConfirmation(recs []AgentRecommendation, requestedKg float64, allocs []poolingAllocationLine) *AgentOrderConfirmation {
	var items []AgentOrderConfirmationItem
	var totalKg float64
	var subtotal int64

	if len(allocs) > 0 {
		for _, a := range allocs {
			items = append(items, AgentOrderConfirmationItem{
				StockID:       a.StockID,
				CommoditySlug: a.CommoditySlug,
				Commodity:     a.Commodity,
				FarmerID:      a.FarmerID,
				FarmerName:    a.FarmerName,
				Origin:        a.Origin,
				PricePerKg:    a.PricePerKg,
				QuantityKg:    a.AllocatedKg,
				SubtotalRp:    a.SubtotalRp,
			})
			totalKg += a.AllocatedKg
			subtotal += a.SubtotalRp
		}
	} else if len(recs) > 0 {
		r := recs[0]
		qty := requestedKg
		if qty <= 0 {
			if r.MinOrderKg > 0 {
				qty = r.MinOrderKg
			} else {
				qty = 50
			}
		}
		if r.MinOrderKg > 0 && qty < r.MinOrderKg {
			qty = r.MinOrderKg
		}
		if r.AvailableStockKg > 0 && qty > r.AvailableStockKg {
			qty = r.AvailableStockKg
		}
		sub := int64(math.Round(qty * float64(r.PricePerKg)))
		items = append(items, AgentOrderConfirmationItem{
			StockID:       r.StockID,
			CommoditySlug: r.CommoditySlug,
			Commodity:     r.Commodity,
			FarmerID:      r.FarmerID,
			FarmerName:    r.FarmerName,
			Origin:        r.Origin,
			PricePerKg:    r.PricePerKg,
			QuantityKg:    qty,
			SubtotalRp:    sub,
		})
		totalKg = qty
		subtotal = sub
	}

	if len(items) == 0 {
		return nil
	}

	btnLabel := fmt.Sprintf("Konfirmasi & Masukkan ke Keranjang (Rp%s)", formatRupiah(subtotal))
	return &AgentOrderConfirmation{
		Items:              items,
		TotalKg:            totalKg,
		SubtotalRp:         subtotal,
		ShippingIncluded:   false,
		Note:               "Total di atas adalah estimasi harga barang saja — belum termasuk ongkir armada dan biaya layanan saat checkout.",
		ConfirmButtonLabel: btnLabel,
	}
}

func buildConfirmUIAction(conf *AgentOrderConfirmation) *AgentUIAction {
	if conf == nil || len(conf.Items) == 0 {
		return nil
	}
	cartItems := make([]AgentCartItemAction, 0, len(conf.Items))
	for _, it := range conf.Items {
		cartItems = append(cartItems, AgentCartItemAction{
			StockID:       it.StockID,
			CommoditySlug: it.CommoditySlug,
			Commodity:     it.Commodity,
			FarmerID:      it.FarmerID,
			FarmerName:    it.FarmerName,
			PricePerKg:    it.PricePerKg,
			QuantityKg:    it.QuantityKg,
		})
	}
	label := fmt.Sprintf("Konfirmasi pesanan %.0f kg %s (Rp%s, belum ongkir)", conf.TotalKg, conf.Items[0].Commodity, formatRupiah(conf.SubtotalRp))
	if len(conf.Items) > 1 {
		label = fmt.Sprintf("Konfirmasi pesanan %d komoditas (Rp%s, belum ongkir)", len(conf.Items), formatRupiah(conf.SubtotalRp))
	}
	return &AgentUIAction{
		Type:          "CONFIRM_ORDER",
		Label:         label,
		StockID:       conf.Items[0].StockID,
		CommoditySlug: conf.Items[0].CommoditySlug,
		FarmerID:      conf.Items[0].FarmerID,
		QuantityKg:    conf.Items[0].QuantityKg,
		Items:         cartItems,
	}
}

// ============================================================================
// ANTI-LOOP GUARDS: LIVE CATALOG AWARENESS, TOOL DEDUP & FOLLOW-UP RECOVERY
// ============================================================================

const (
	maxToolCallsPerIter      = 6
	phase2TimeReserve        = 25 * time.Second
)

// extractActiveCatalogNames returns sorted unique commodity names currently stocked in the catalog.
func extractActiveCatalogNames(cards []ProductCardView) []string {
	if len(cards) == 0 {
		return nil
	}
	seen := make(map[string]struct{}, len(cards))
	names := make([]string, 0, len(cards))
	for _, c := range cards {
		name := strings.TrimSpace(c.Commodity)
		if name == "" {
			continue
		}
		key := strings.ToLower(name)
		if _, dup := seen[key]; dup {
			continue
		}
		seen[key] = struct{}{}
		names = append(names, name)
	}
	sort.Strings(names)
	if len(names) > 120 {
		names = names[:120]
	}
	return names
}

func (s *AgentService) activeCatalogNamesHint(ctx context.Context, buyerLat, buyerLng float64) string {
	names := extractActiveCatalogNames(s.loadCatalogCards(ctx, buyerLat, buyerLng))
	if len(names) == 0 {
		return ""
	}
	return strings.Join(names, ", ")
}

// toolCallSignature builds a canonical dedup key for (toolName, args) so models cannot burn
// iterations repeating identical DB searches (e.g. searching "daging sapi" twice).
func toolCallSignature(name string, args map[string]any) string {
	norm := make(map[string]any, len(args))
	for k, v := range args {
		lk := strings.ToLower(strings.TrimSpace(k))
		if s, ok := v.(string); ok {
			norm[lk] = strings.ToLower(strings.TrimSpace(s))
		} else {
			norm[lk] = v
		}
	}
	raw, _ := json.Marshal(norm)
	return strings.ToLower(strings.TrimSpace(name)) + ":" + string(raw)
}

// hasTimeBudgetForAnotherToolIter reports whether ctx still has enough time remaining to run
// another Phase 1 tool iteration while keeping a reserve for Phase 2 final JSON synthesis.
// The reserve scales down proportionally when totalTimeout is small (e.g. fast mock tests).
func hasTimeBudgetForAnotherToolIter(ctx context.Context, totalTimeout time.Duration) bool {
	if ctx.Err() != nil {
		return false
	}
	deadline, ok := ctx.Deadline()
	if !ok {
		return true
	}
	reserve := phase2TimeReserve
	if totalTimeout > 0 && totalTimeout/3 < reserve {
		reserve = totalTimeout / 3
	}
	return time.Until(deadline) >= reserve
}

// promptReferencesPreviousSuggestions detects follow-up replies such as
// "semuanya yang kamu sarankan aku butuh, 10-20 kg" that point back to items listed in history.
func promptReferencesPreviousSuggestions(low string) bool {
	for _, kw := range []string{
		"semuanya", "semua yang", "yang kamu sarankan", "yang disarankan",
		"yang tadi", "bahan tadi", "bahan-bahan tadi", "bahan tersebut",
		"paket itu", "paket tadi", "ambil semua", "butuh semua", "semua itu",
		"daftar tadi", "rekomendasi tadi", "yang diatas", "yang di atas",
	} {
		if strings.Contains(low, kw) {
			return true
		}
	}
	return false
}

// extractHistoryMultiCommodities extracts distinct AgriLink commodities mentioned in the most
// recent conversation turn (useful when the user says "semuanya yang kamu sarankan, 10-20 kg").
func extractHistoryMultiCommodities(history []AgentChatTurn) []MentionedCommodity {
	for i := len(history) - 1; i >= 0; i-- {
		txt := strings.TrimSpace(history[i].Text)
		if txt == "" {
			continue
		}
		if mentioned := ExtractMentionedCommodities(txt); len(mentioned) > 0 {
			return mentioned
		}
	}
	return nil
}

// isConversationalNonCommodityPrompt guards fallback search against treating a raw long chat
// sentence (like "semuanya yang kamu sarankan aku butuh, 10-20 kg") as a catalog search query.
func isConversationalNonCommodityPrompt(raw string) bool {
	cleaned := strings.TrimSpace(raw)
	if cleaned == "" {
		return true
	}
	low := strings.ToLower(cleaned)
	if promptReferencesPreviousSuggestions(low) {
		return true
	}
	words := strings.Fields(cleaned)
	if len(words) >= 5 {
		return true
	}
	for _, filler := range []string{"yang kamu", "sarankan", "rekomendasikan", "tolong", "gimana", "bagaimana", "apakah", "kenapa"} {
		if strings.Contains(low, filler) {
			return true
		}
	}
	return false
}
