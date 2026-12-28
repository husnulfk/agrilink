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
	MaxPoolingRadiusKm   = 30.0
	BufferStockRatio     = 0.07 // 7% standby buffer within PRD 5-10% range (not billed to buyer)
	PackageTTL           = 15 * time.Minute
	FarmerResponseSLATTL = 24 * time.Hour
)

// WIBZone is Asia/Jakarta (UTC+7), used for all relative date parsing in buyer prompts (Audit 4.2).
var WIBZone = time.FixedZone("WIB", 7*3600)

var (
	ErrMissingParameters = errors.New("Mohon sertakan komoditas, jumlah kebutuhan (kg), dan jadwal pengiriman agar Agent AI dapat mencocokkan stok panen.")
	ErrInsufficientStock = errors.New("Stok petani di radius 30 km belum mencukupi kebutuhan volume saat ini.")
	ErrPackageExpired    = errors.New("Paket Smart Pooling sudah kedaluwarsa (>15 menit). Silakan lakukan pencarian ulang.")
	ErrForbidden         = errors.New("Anda tidak memiliki akses ke resource ini.")
	ErrNotFound          = errors.New("data tidak ditemukan")
	ErrConflict          = errors.New("operasi tidak dapat diproses pada status saat ini")
	ErrInvalidInput      = errors.New("input tidak valid")
)

type ParsedIntent struct {
	Commodity          string  `json:"commodity"`
	CommoditySlug      string  `json:"commodity_slug"`
	RequestedVolumeKg  float64 `json:"requested_volume_kg"`
	DeliveryDate       string  `json:"delivery_date"`
	BuyerBidPricePerKg int64   `json:"buyer_bid_price_per_kg"`
}

type PriceBenchmarkResult struct {
	ReferencePricePerKg   int64  `json:"reference_price_per_kg"`
	ConsumerPricePerKg    int64  `json:"consumer_price_per_kg"`
	EstimatedSavingsPerKg int64  `json:"estimated_savings_per_kg"`
	Source                string `json:"source"`
	UpdatedAt             string `json:"updated_at"`
	PriceStatus           string `json:"price_status"`
	WarningMessage        string `json:"warning_message"`
}

type RevenueShare struct {
	AllocationID    string  `json:"allocation_id"`
	FarmerAlias     string  `json:"farmer_alias"`
	ActualWeightKg  float64 `json:"actual_weight_kg"`
	SharePercentage float64 `json:"share_percentage"`
	PayoutAmount    int64   `json:"payout_amount"`
}

var commodityAliases = []struct {
	keyword   string
	canonical string
	slug      string
}{
	// Sundanese & regional aliases (ordered most-specific first)
	{"cengek beureum", "Cabai Rawit Merah", "cabai_rawit_merah"},
	{"cengek domba", "Cabai Rawit Merah", "cabai_rawit_merah"},
	{"cengek rawit", "Cabai Rawit Merah", "cabai_rawit_merah"},
	{"cabe cengek", "Cabai Rawit Merah", "cabai_rawit_merah"},
	{"cabai rawit hijau", "Cabai Rawit Hijau Lalap", "cabai_rawit_hijau"},
	{"cabe rawit hijau", "Cabai Rawit Hijau Lalap", "cabai_rawit_hijau"},
	{"rawit hijau", "Cabai Rawit Hijau Lalap", "cabai_rawit_hijau"},
	{"rawit ijo", "Cabai Rawit Hijau Lalap", "cabai_rawit_hijau"},
	{"cengek", "Cabai Rawit Merah", "cabai_rawit_merah"},
	{"cabai rawit merah", "Cabai Rawit Merah", "cabai_rawit_merah"},
	{"cabe rawit merah", "Cabai Rawit Merah", "cabai_rawit_merah"},
	{"cabai rawit", "Cabai Rawit Merah", "cabai_rawit_merah"},
	{"cabe rawit", "Cabai Rawit Merah", "cabai_rawit_merah"},
	{"cabai hijau besar", "Cabai Hijau Besar Lembang", "cabai_hijau_besar"},
	{"cabe hijau besar", "Cabai Hijau Besar Lembang", "cabai_hijau_besar"},
	{"cabai ijo", "Cabai Hijau Besar Lembang", "cabai_hijau_besar"},
	{"cabe ijo", "Cabai Hijau Besar Lembang", "cabai_hijau_besar"},
	{"cabai hijau", "Cabai Hijau Besar Lembang", "cabai_hijau_besar"},
	{"cabe hijau", "Cabai Hijau Besar Lembang", "cabai_hijau_besar"},
	{"cabai merah besar", "Cabai Merah Besar", "cabai_merah_besar"},
	{"cabe merah besar", "Cabai Merah Besar", "cabai_merah_besar"},
	{"cabai besar", "Cabai Merah Besar", "cabai_merah_besar"},
	{"cabe gede", "Cabai Merah Besar", "cabai_merah_besar"},
	{"cabai merah keriting", "Cabai Merah Keriting", "cabai_merah_keriting"},
	{"cabe merah keriting", "Cabai Merah Keriting", "cabai_merah_keriting"},
	{"cabai keriting", "Cabai Merah Keriting", "cabai_merah_keriting"},
	{"cabe keriting", "Cabai Merah Keriting", "cabai_merah_keriting"},
	{"cabe beureum keriting", "Cabai Merah Keriting", "cabai_merah_keriting"},
	{"cabai merah", "Cabai Merah Keriting", "cabai_merah_keriting"},
	{"cabe merah", "Cabai Merah Keriting", "cabai_merah_keriting"},
	{"cabe beureum", "Cabai Merah Keriting", "cabai_merah_keriting"},
	{"cabai", "Cabai Merah Keriting", "cabai_merah_keriting"},
	{"cabe", "Cabai Merah Keriting", "cabai_merah_keriting"},

	// Beras, Palawija & Kacang-kacangan
	{"beras pandan wangi", "Beras Pandan Wangi Cianjur", "beras_pandan_wangi"},
	{"pandan wangi", "Beras Pandan Wangi Cianjur", "beras_pandan_wangi"},
	{"beras merah", "Beras Merah Organik Jabar", "beras_merah_organik"},
	{"beras ketan", "Beras Ketan Putih Cianjur", "beras_ketan_putih"},
	{"ketan putih", "Beras Ketan Putih Cianjur", "beras_ketan_putih"},
	{"beras medium", "Beras Medium Jabar", "beras_medium_jabar"},
	{"beras", "Beras Medium Jabar", "beras_medium_jabar"},
	{"beas", "Beras Medium Jabar", "beras_medium_jabar"},
	{"gabah", "Padi Gabah Kering Giling", "gabah_kering_giling"},
	{"padi", "Padi Gabah Kering Giling", "gabah_kering_giling"},
	{"pare", "Padi Gabah Kering Giling", "gabah_kering_giling"},
	{"jagung", "Jagung Manis Jabar", "jagung_manis"},
	{"ubi cilembu", "Ubi Cilembu Sumedang", "ubi_cilembu"},
	{"boled", "Ubi Cilembu Sumedang", "ubi_cilembu"},
	{"ubi", "Ubi Cilembu Sumedang", "ubi_cilembu"},
	{"hui", "Ubi Cilembu Sumedang", "ubi_cilembu"},
	{"singkong", "Singkong Manggu Segar", "singkong_manggu"},
	{"sampeu", "Singkong Manggu Segar", "singkong_manggu"},
	{"talas bogor", "Talas Bogor Mentega", "talas_bogor"},
	{"talas", "Talas Bogor Mentega", "talas_bogor"},
	{"taleus", "Talas Bogor Mentega", "talas_bogor"},
	{"kacang panjang", "Kacang Panjang Segar Jabar", "kacang_panjang"},
	{"kacang tanah", "Kacang Tanah Kupas Majalengka", "kacang_tanah"},
	{"kacang hijau", "Kacang Hijau Kupas & Utuh", "kacang_hijau"},
	{"kacang ijo", "Kacang Hijau Kupas & Utuh", "kacang_hijau"},
	{"kedelai", "Kedelai Kuning Lokal Jabar", "kedelai_lokal"},
	{"kacang kedele", "Kedelai Kuning Lokal Jabar", "kedelai_lokal"},
	{"kemiri", "Kemiri Kupas Utuh Grade A", "kemiri_kupas"},
	{"muncang", "Kemiri Kupas Utuh Grade A", "kemiri_kupas"},

	// Bawang, Sayur, Rempah, Bumbu Daun & Jamur
	{"bawang daun", "Bawang Daun Segar", "bawang_daun"},
	{"daun bawang", "Bawang Daun Segar", "bawang_daun"},
	{"bawang putih", "Bawang Putih Kating & Honan", "bawang_putih"},
	{"bawang bodas", "Bawang Putih Kating & Honan", "bawang_putih"},
	{"bawang bombay", "Bawang Bombay Ukuran Besar", "bawang_bombay"},
	{"bawang bombai", "Bawang Bombay Ukuran Besar", "bawang_bombay"},
	{"bawang beureum", "Bawang Merah", "bawang_merah"},
	{"bawang merah", "Bawang Merah", "bawang_merah"},
	{"tomat merah", "Tomat Merah", "tomat_merah"},
	{"tomat", "Tomat Merah", "tomat_merah"},
	{"kentang", "Kentang", "kentang"},
	{"kubis hijau", "Kubis Hijau Segar", "kubis_hijau"},
	{"kubis", "Kubis Hijau Segar", "kubis_hijau"},
	{"engkol", "Kubis Hijau Segar", "kubis_hijau"},
	{"kol", "Kubis Hijau Segar", "kubis_hijau"},
	{"pakcoy", "Pakcoy Hidroponik Lembang", "pakcoy_lembang"},
	{"pokcoy", "Pakcoy Hidroponik Lembang", "pakcoy_lembang"},
	{"petsai", "Petsai / Sawi Putih", "sawi_petsai"},
	{"sawi putih", "Petsai / Sawi Putih", "sawi_petsai"},
	{"sawi", "Petsai / Sawi Putih", "sawi_petsai"},
	{"bayam", "Bayam Hijau Segar Petik Pagi", "bayam_hijau"},
	{"kangkung", "Kangkung Akar Segar Bogor", "kangkung_segar"},
	{"selada", "Selada Keriting Lembang", "selada_lembang"},
	{"wortel", "Wortel Lembang", "wortel_lembang"},
	{"ketimun", "Ketimun Segar", "ketimun_segar"},
	{"bonteng", "Ketimun Segar", "ketimun_segar"},
	{"timun", "Ketimun Segar", "ketimun_segar"},
	{"buncis", "Buncis Baby Lembang Grade A", "buncis_lembang"},
	{"terong", "Terong Ungu Segar Garut", "terong_ungu"},
	{"labu siam", "Labu Siam Muda Lembang", "labu_siam"},
	{"waluh siam", "Labu Siam Muda Lembang", "labu_siam"},
	{"brokoli", "Brokoli Hijau Ciwidey & Lembang", "brokoli_lembang"},
	{"jahe merah", "Jahe Merah Jabar", "jahe_merah"},
	{"jahe beureum", "Jahe Merah Jabar", "jahe_merah"},
	{"jahe", "Jahe Merah Jabar", "jahe_merah"},
	{"kunyit", "Kunyit Segar", "kunyit_segar"},
	{"koneng", "Kunyit Segar", "kunyit_segar"},
	{"lengkuas", "Lengkuas / Laja Segar Sukabumi", "lengkuas_segar"},
	{"laos", "Lengkuas / Laja Segar Sukabumi", "lengkuas_segar"},
	{"laja", "Lengkuas / Laja Segar Sukabumi", "lengkuas_segar"},
	{"kencur", "Kencur / Cikur Wangi Jabar", "kencur_segar"},
	{"cikur", "Kencur / Cikur Wangi Jabar", "kencur_segar"},
	{"lada putih", "Lada Putih Butir Murni", "lada_putih"},
	{"merica", "Lada Putih Butir Murni", "lada_putih"},
	{"lada", "Lada Putih Butir Murni", "lada_putih"},
	{"cengkeh", "Cengkeh Kering Priangan", "cengkeh_kering"},
	{"biji pala", "Biji Pala Utuh Sukabumi", "pala_utuh"},
	{"pala", "Biji Pala Utuh Sukabumi", "pala_utuh"},
	{"kayu manis", "Kayu Manis Batang Kering", "kayu_manis"},
	{"serai", "Serai / Sereh Wangi Batang", "serai_segar"},
	{"sereh", "Serai / Sereh Wangi Batang", "serai_segar"},
	{"daun jeruk", "Daun Jeruk Purut Segar", "daun_jeruk_purut"},
	{"daun salam", "Daun Salam Segar Ikat", "daun_salam"},
	{"daun kemangi", "Daun Kemangi / Surawung Lalap", "daun_kemangi"},
	{"kemangi", "Daun Kemangi / Surawung Lalap", "daun_kemangi"},
	{"surawung", "Daun Kemangi / Surawung Lalap", "daun_kemangi"},
	{"daun pandan", "Daun Pandan Wangi Segar", "daun_pandan"},
	{"seledri", "Daun Seledri Lembang Segar", "seledri_lembang"},
	{"jamur tiram", "Jamur Tiram Putih Lembang", "jamur_tiram_lembang"},
	{"jamur kuping", "Jamur Kuping Hitam Segar", "jamur_kuping"},
	{"jamur merang", "Jamur Merang Segar Karawang", "jamur_merang_karawang"},
	{"jamur kancing", "Jamur Kancing / Champignon", "jamur_kancing"},
	{"suung", "Jamur Tiram Putih Lembang", "jamur_tiram_lembang"},
	{"jamur", "Jamur Tiram Putih Lembang", "jamur_tiram_lembang"},

	// Buah-buahan
	{"pisang kepok", "Pisang Kepok Kuning Cianjur", "pisang_kepok"},
	{"pisang ambon", "Pisang Ambon Jabar", "pisang_ambon"},
	{"pisang", "Pisang Ambon Jabar", "pisang_ambon"},
	{"cau", "Pisang Ambon Jabar", "pisang_ambon"},
	{"jeruk nipis", "Jeruk Nipis & Limau Sambal", "jeruk_nipis"},
	{"jeruk limau", "Jeruk Nipis & Limau Sambal", "jeruk_nipis"},
	{"jeruk", "Jeruk Siam Garut", "jeruk_siam_garut"},
	{"pepaya", "Pepaya California", "pepaya_california"},
	{"gedang", "Pepaya California", "pepaya_california"},
	{"nanas", "Nanas Madu Subang Manis", "nanas_subang"},
	{"mangga", "Mangga Gedong Gincu", "mangga_gedong_gincu"},
	{"alpukat", "Alpukat Mentega Garut", "alpukat_mentega"},
	{"manggis", "Manggis Tasikmalaya", "manggis_tasik"},
	{"stroberi", "Stroberi Segar Ciwidey Grade A", "stroberi_ciwidey"},
	{"strawberry", "Stroberi Segar Ciwidey Grade A", "stroberi_ciwidey"},
	{"salak", "Salak Manis Tasikmalaya", "salak_lokal"},

	// Protein Hewani: Daging, Unggas, Telur, Susu, Ikan Tawar, Hasil Laut
	{"daging sapi", "Daging Sapi Lokal Segar (Paha/Rendang)", "daging_sapi_lokal"},
	{"sapi lokal", "Daging Sapi Lokal Segar (Paha/Rendang)", "daging_sapi_lokal"},
	{"tetelan", "Tetelan & Sandung Lamur Sapi", "tetelan_sapi"},
	{"sandung lamur", "Tetelan & Sandung Lamur Sapi", "tetelan_sapi"},
	{"daging domba", "Daging Domba Garut Segar", "daging_domba_garut"},
	{"daging kambing", "Daging Domba Garut Segar", "daging_domba_garut"},
	{"domba garut", "Daging Domba Garut Segar", "daging_domba_garut"},
	{"telur ayam kampung", "Telur Ayam Kampung Asli", "telur_ayam_kampung"},
	{"telur kampung", "Telur Ayam Kampung Asli", "telur_ayam_kampung"},
	{"telur bebek", "Telur Bebek Segar Indramayu", "telur_bebek_indramayu"},
	{"telur asin", "Telur Bebek Segar Indramayu", "telur_bebek_indramayu"},
	{"telur ayam", "Telur Ayam Ras Segar Tray", "telur_ayam_ras"},
	{"telur", "Telur Ayam Ras Segar Tray", "telur_ayam_ras"},
	{"endog", "Telur Ayam Ras Segar Tray", "telur_ayam_ras"},
	{"ayam kampung", "Ayam Kampung Asli Karkas", "ayam_kampung"},
	{"hayam kampung", "Ayam Kampung Asli Karkas", "ayam_kampung"},
	{"ayam broiler", "Ayam Broiler Karkas Bersih Halal", "ayam_broiler_karkas"},
	{"ayam karkas", "Ayam Broiler Karkas Bersih Halal", "ayam_broiler_karkas"},
	{"daging ayam", "Ayam Broiler Karkas Bersih Halal", "ayam_broiler_karkas"},
	{"ayam", "Ayam Broiler Karkas Bersih Halal", "ayam_broiler_karkas"},
	{"hayam", "Ayam Broiler Karkas Bersih Halal", "ayam_broiler_karkas"},
	{"susu murni", "Susu Sapi Murni Pangalengan (Liter/Kg)", "susu_murni_pangalengan"},
	{"susu sapi", "Susu Sapi Murni Pangalengan (Liter/Kg)", "susu_murni_pangalengan"},
	{"susu segar", "Susu Sapi Murni Pangalengan (Liter/Kg)", "susu_murni_pangalengan"},
	{"ikan nila", "Ikan Nila Merah Segar Cirata", "ikan_nila_cirata"},
	{"nila", "Ikan Nila Merah Segar Cirata", "ikan_nila_cirata"},
	{"ikan mas", "Ikan Mas Segar Cirata & Subang", "ikan_mas_segar"},
	{"ikan lele", "Ikan Lele Sangkuriang Konsumsi", "ikan_lele_sangkuriang"},
	{"lele", "Ikan Lele Sangkuriang Konsumsi", "ikan_lele_sangkuriang"},
	{"ikan gurame", "Ikan Gurame Konsumsi Segar", "ikan_gurame"},
	{"gurame", "Ikan Gurame Konsumsi Segar", "ikan_gurame"},
	{"gurami", "Ikan Gurame Konsumsi Segar", "ikan_gurame"},
	{"ikan patin", "Ikan Patin Segar Cirata", "ikan_patin"},
	{"patin", "Ikan Patin Segar Cirata", "ikan_patin"},
	{"udang vaname", "Udang Vaname Segar Pantura", "udang_vaname_pantura"},
	{"udang", "Udang Vaname Segar Pantura", "udang_vaname_pantura"},
	{"ikan bandeng", "Ikan Bandeng Tambak Cirebon", "ikan_bandeng"},
	{"bandeng", "Ikan Bandeng Tambak Cirebon", "ikan_bandeng"},
	{"ikan kembung", "Ikan Kembung Segar Pangandaran", "ikan_kembung"},
	{"kembung", "Ikan Kembung Segar Pangandaran", "ikan_kembung"},
	{"cumi", "Cumi-Cumi Segar Laut Jabar", "cumi_segar"},
	{"ikan asin", "Ikan Asin Jambal Roti Pangandaran", "ikan_asin_jambal"},
	{"jambal roti", "Ikan Asin Jambal Roti Pangandaran", "ikan_asin_jambal"},
	{"jambal", "Ikan Asin Jambal Roti Pangandaran", "ikan_asin_jambal"},

	// Tahu, Tempe, Olahan Dapur, Kelapa/Gula, Kopi/Teh/Kakao
	{"tahu sumedang", "Tahu Sumedang Mentah Siap Goreng", "tahu_sumedang_mentah"},
	{"tahu cibuntu", "Tahu Putih & Kuning Cibuntu Bandung", "tahu_cibuntu_bandung"},
	{"tahu kuning", "Tahu Putih & Kuning Cibuntu Bandung", "tahu_cibuntu_bandung"},
	{"tahu putih", "Tahu Putih & Kuning Cibuntu Bandung", "tahu_cibuntu_bandung"},
	{"tahu", "Tahu Putih & Kuning Cibuntu Bandung", "tahu_cibuntu_bandung"},
	{"tempe", "Tempe Kedelai Lokal Papan / Daun", "tempe_kedelai_lokal"},
	{"oncom", "Oncom Merah & Hitam Bandung", "oncom_bandung"},
	{"tauge", "Tauge / Kecambah Kacang Hijau Segar", "tauge_segar"},
	{"toge", "Tauge / Kecambah Kacang Hijau Segar", "tauge_segar"},
	{"santan", "Santan Kelapa Kental Segar (Liter/Kg)", "santan_kelapa_segar"},
	{"santen", "Santan Kelapa Kental Segar (Liter/Kg)", "santan_kelapa_segar"},
	{"tepung tapioka", "Tepung Tapioka / Aci Kawung Garut", "tepung_tapioka_garut"},
	{"tapioka", "Tepung Tapioka / Aci Kawung Garut", "tepung_tapioka_garut"},
	{"aci", "Tepung Tapioka / Aci Kawung Garut", "tepung_tapioka_garut"},
	{"asam jawa", "Asam Jawa Tanpa Biji Curah", "asam_jawa"},
	{"asem jawa", "Asam Jawa Tanpa Biji Curah", "asam_jawa"},
	{"terasi", "Terasi Udang Rebon Asli Cirebon", "terasi_udang_cirebon"},
	{"kerupuk mentah", "Kerupuk Ikan & Udang Mentah Siap Goreng", "kerupuk_mentah_ikan"},
	{"kerupuk", "Kerupuk Ikan & Udang Mentah Siap Goreng", "kerupuk_mentah_ikan"},
	{"kelapa parut", "Kelapa Parut Segar Siap Peras", "kelapa_parut_segar"},
	{"kelapa", "Kelapa Tua Segar", "kelapa_tua_jabar"},
	{"kalapa", "Kelapa Tua Segar", "kelapa_tua_jabar"},
	{"gula aren", "Gula Aren / Kawung Murni Cianjur", "gula_aren_cianjur"},
	{"gula kawung", "Gula Aren / Kawung Murni Cianjur", "gula_aren_cianjur"},
	{"gula merah", "Gula Merah Kelapa Cetak Sukabumi", "gula_merah_kelapa"},
	{"tebu", "Tebu Segar Cirebon", "tebu_cirebon"},
	{"madu hutan", "Madu Hutan Murni Priangan", "madu_hutan_priangan"},
	{"madu", "Madu Hutan Murni Priangan", "madu_hutan_priangan"},
	{"kopi robusta", "Kopi Robusta Puntang & Gunung Halu", "kopi_robusta_jabar"},
	{"kopi arabika", "Kopi Arabika Java Preanger", "kopi_arabika_jabar"},
	{"kopi", "Kopi Arabika Java Preanger", "kopi_arabika_jabar"},
	{"teh hijau", "Teh Hijau Preanger", "teh_hijau_preanger"},
	{"teh", "Teh Hijau Preanger", "teh_hijau_preanger"},
	{"kakao", "Biji Kakao Fermentasi Priangan", "kakao_priangan"},
	{"cokelat", "Biji Kakao Fermentasi Priangan", "kakao_priangan"},
}

var (
	reVolume          = regexp.MustCompile(`(?i)(\d+(?:[.,]\d+)?)\s*(kg|kiloan|kilo-?an|kilo|kilogram|ton|kuintal|kwintal|kw)\b`)
	rePrice           = regexp.MustCompile(`(?i)(?:(?:rp\.?\s*|harga\s*|penawaran\s*|budget(?:\s+maks(?:imal)?)?\s*|anggaran(?:\s+maks(?:imal)?)?\s*|maks(?:imal)?\s*|max\s*|di\s*bawah\s*|dibawah\s*|<=?\s*)(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(rb|ribu|juta|jt)?|(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(rb|ribu)\b)`)
	reTotalBudgetJuta = regexp.MustCompile(`(?i)(?:total(?:\s+belanja|\s+budget|\s+anggaran)?(?:\s+maks(?:imal)?)?|budget(?:\s+total)?(?:\s+maks(?:imal)?)?|anggaran(?:\s+total)?(?:\s+maks(?:imal)?)?|maks(?:imal)?|max|rp\.?)\s*(\d+(?:[.,]\d+)?)\s*(juta|jt)\b`)
	reTotalBudgetRaw  = regexp.MustCompile(`(?i)(?:total(?:\s+belanja|\s+budget|\s+anggaran)?(?:\s+maks(?:imal)?)?|budget\s+total(?:\s+maks(?:imal)?)?|anggaran\s+total(?:\s+maks(?:imal)?)?)\s*(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(rb|ribu|juta|jt)?\b`)
	reISODate         = regexp.MustCompile(`\b(\d{4}-\d{2}-\d{2})\b`)
)

// MentionedCommodity represents one commodity extracted from a multi-commodity buyer prompt.
type MentionedCommodity struct {
	Canonical string
	Slug      string
	Position  int
	EndPos    int
}

// ShoppingItemRequest represents one commodity and its parsed quantity in a buyer's shopping list.
type ShoppingItemRequest struct {
	Canonical  string
	Slug       string
	QuantityKg float64
	Position   int
}

func parseVolumeMatch(numRaw, unitRaw string) float64 {
	numStr := strings.ReplaceAll(numRaw, ",", ".")
	v, err := strconv.ParseFloat(numStr, 64)
	if err != nil || v <= 0 {
		return 0
	}
	switch strings.ToLower(unitRaw) {
	case "ton":
		v *= 1000
	case "kuintal", "kwintal", "kw":
		v *= 100
	}
	return v
}

// ExtractTotalBudget parses total basket budgets such as "Total maksimal 2 juta",
// "budget total 1,5 jt", or "total maks Rp 1.500.000".
func ExtractTotalBudget(promptText string) int64 {
	lower := strings.ToLower(promptText)
	if lower == "" {
		return 0
	}
	if m := reTotalBudgetJuta.FindStringSubmatch(lower); len(m) >= 3 {
		numStr := strings.ReplaceAll(m[1], ",", ".")
		if v, err := strconv.ParseFloat(numStr, 64); err == nil && v > 0 {
			return int64(math.Round(v * 1000000))
		}
	}
	if m := reTotalBudgetRaw.FindStringSubmatch(lower); len(m) >= 3 {
		rawNum := m[1]
		unit := strings.ToLower(m[2])
		if unit == "juta" || unit == "jt" {
			numStr := strings.ReplaceAll(rawNum, ",", ".")
			if v, err := strconv.ParseFloat(numStr, 64); err == nil && v > 0 {
				return int64(math.Round(v * 1000000))
			}
		}
		digits := strings.NewReplacer(".", "", ",", "").Replace(rawNum)
		if p, err := strconv.ParseInt(digits, 10, 64); err == nil && p > 0 {
			if unit == "rb" || unit == "ribu" {
				p *= 1000
			}
			if p >= 50000 {
				return p
			}
		}
	}
	return 0
}

// ExtractMentionedCommodities finds ALL distinct commodities mentioned in a prompt in order of appearance,
// preferring more specific phrases (e.g. "cabai keriting" before generic "cabai") without duplicate slugs.
func ExtractMentionedCommodities(promptText string) []MentionedCommodity {
	lower := strings.ToLower(promptText)
	if lower == "" {
		return nil
	}

	type span struct{ start, end int }
	var used []span
	seenSlug := make(map[string]struct{})
	var found []MentionedCommodity

	overlaps := func(s, e int) bool {
		for _, u := range used {
			if s < u.end && e > u.start {
				return true
			}
		}
		return false
	}

	// commodityAliases is ordered most-specific first; match longest phrases first then sort by position.
	for _, entry := range commodityAliases {
		if _, dup := seenSlug[entry.slug]; dup {
			continue
		}
		searchFrom := 0
		for searchFrom < len(lower) {
			rel := strings.Index(lower[searchFrom:], entry.keyword)
			if rel < 0 {
				break
			}
			idx := searchFrom + rel
			end := idx + len(entry.keyword)
			searchFrom = end
			if overlaps(idx, end) {
				continue
			}
			// Ensure word boundary for short keywords (<= 4 chars) so words like "kilo"/"bebas"/"because" never false-match.
			if len(entry.keyword) <= 4 {
				if idx > 0 && isASCIIAlpha(lower[idx-1]) {
					continue
				}
				if end < len(lower) && isASCIIAlpha(lower[end]) {
					continue
				}
			}
			// Guard against Sundanese honorific "Teh <Nama>" (e.g. "Teh Sari") being misread as Teh Hijau Preanger.
			if entry.keyword == "teh" && isSundaneseHonorificTeh(lower, idx, end) {
				continue
			}
			used = append(used, span{start: idx, end: end})
			seenSlug[entry.slug] = struct{}{}
			found = append(found, MentionedCommodity{
				Canonical: entry.canonical,
				Slug:      entry.slug,
				Position:  idx,
				EndPos:    end,
			})
			break
		}
	}

	// Sort by order of appearance in user's prompt.
	for i := 1; i < len(found); i++ {
		for j := i; j > 0 && found[j].Position < found[j-1].Position; j-- {
			found[j], found[j-1] = found[j-1], found[j]
		}
	}
	return found
}

// ExtractShoppingItems extracts each mentioned commodity alongside its individual quantity
// (e.g. "30 kg tomat, 20 kg cabai rawit, 50 kg beras medium") or a shared "masing-masing 100 kilo".
func ExtractShoppingItems(promptText string) []ShoppingItemRequest {
	mentioned := ExtractMentionedCommodities(promptText)
	if len(mentioned) == 0 {
		return nil
	}
	lower := strings.ToLower(promptText)
	hasSharedEach := strings.Contains(lower, "masing-masing") || strings.Contains(lower, "masing masing") || strings.Contains(lower, "tiap komoditas")

	sharedQty := 0.0
	if m := reVolume.FindStringSubmatch(lower); len(m) == 3 {
		sharedQty = parseVolumeMatch(m[1], m[2])
	}

	items := make([]ShoppingItemRequest, 0, len(mentioned))
	for i, mc := range mentioned {
		prevEnd := 0
		if i > 0 {
			prevEnd = mentioned[i-1].EndPos
		}
		nextStart := len(lower)
		if i+1 < len(mentioned) {
			nextStart = mentioned[i+1].Position
		}

		var qty float64
		// 1. Prefer the volume immediately BEFORE the commodity name (e.g. "30 kg tomat").
		beforeSeg := lower[prevEnd:mc.Position]
		if matches := reVolume.FindAllStringSubmatch(beforeSeg, -1); len(matches) > 0 {
			last := matches[len(matches)-1]
			qty = parseVolumeMatch(last[1], last[2])
		}
		// 2. Otherwise check immediately AFTER the commodity name (e.g. "cengek beureum 25 kiloan"),
		//    taking care not to steal a quantity that introduces the next commodity ("tomat, 20 kg cabai").
		if qty <= 0 && (!hasSharedEach || len(mentioned) == 1) {
			afterSeg := lower[mc.EndPos:nextStart]
			if sepIdx := strings.IndexAny(afterSeg, ",;\n"); sepIdx >= 0 && i+1 < len(mentioned) {
				afterSeg = afterSeg[:sepIdx]
			}
			if m := reVolume.FindStringSubmatch(afterSeg); len(m) == 3 {
				qty = parseVolumeMatch(m[1], m[2])
			}
		}
		// 3. Apply shared "masing-masing X kg" if no per-item qty was found.
		if qty <= 0 && hasSharedEach && sharedQty > 0 {
			qty = sharedQty
		}

		items = append(items, ShoppingItemRequest{
			Canonical:  mc.Canonical,
			Slug:       mc.Slug,
			QuantityKg: qty,
			Position:   mc.Position,
		})
	}
	return items
}

func isASCIIAlpha(b byte) bool {
	return (b >= 'a' && b <= 'z') || (b >= 'A' && b <= 'Z')
}

func isSundaneseHonorificTeh(lower string, start, end int) bool {
	after := strings.TrimSpace(lower[end:])
	nextWord := ""
	if fields := strings.Fields(after); len(fields) > 0 {
		nextWord = strings.Trim(fields[0], ",.?!:;()")
	}
	// Explicit tea modifiers always mean tea commodity.
	switch nextWord {
	case "hijau", "hitam", "pucuk", "preanger", "malabar", "kering", "tubruk", "wangi", "melati", "organik", "celup":
		return false
	case "sari":
		return true
	}
	before := strings.TrimSpace(lower[:start])
	for _, prep := range []string{"dari", "punya", "sama", "toko", "kebun", "petani", "harga", "milik", "ke"} {
		if before == prep || strings.HasSuffix(before, " "+prep) {
			if nextWord != "" && !strings.HasPrefix(nextWord, "kg") && !strings.HasPrefix(nextWord, "kilo") {
				return true
			}
		}
	}
	return false
}

// ParseBuyerPrompt extracts commodity, volume, delivery date (resolved in WIB/Asia/Jakarta), and bid price.
// shortcut: deterministic regex/keyword parser for MVP; upgrade to LLM Structured Output when external AI key is configured.
func ParseBuyerPrompt(promptText, explicitDeliveryDate string, now time.Time) (ParsedIntent, error) {
	lower := strings.ToLower(promptText)
	nowWIB := now.In(WIBZone)
	var out ParsedIntent

	if mentioned := ExtractMentionedCommodities(promptText); len(mentioned) > 0 {
		out.Commodity = mentioned[0].Canonical
		out.CommoditySlug = mentioned[0].Slug
	}

	if m := reVolume.FindStringSubmatch(lower); len(m) == 3 {
		out.RequestedVolumeKg = parseVolumeMatch(m[1], m[2])
	}

	// Avoid mistaking "total maksimal 2 juta" as a per-kg price.
	priceScan := reTotalBudgetJuta.ReplaceAllString(lower, " ")
	priceScan = reTotalBudgetRaw.ReplaceAllString(priceScan, " ")
	if m := rePrice.FindStringSubmatch(priceScan); len(m) >= 2 {
		rawNum, rawUnit := m[1], ""
		if len(m) >= 3 {
			rawUnit = strings.ToLower(m[2])
		}
		if rawNum == "" && len(m) >= 5 {
			rawNum = m[3]
			rawUnit = strings.ToLower(m[4])
		}
		if rawUnit != "juta" && rawUnit != "jt" {
			digits := strings.NewReplacer(".", "", ",", "").Replace(rawNum)
			if p, err := strconv.ParseInt(digits, 10, 64); err == nil && p > 0 {
				if rawUnit == "rb" || rawUnit == "ribu" {
					p *= 1000
				}
				if p >= 500 {
					out.BuyerBidPricePerKg = p
				}
			}
		}
	}

	if explicitDeliveryDate != "" {
		if _, err := time.Parse("2006-01-02", explicitDeliveryDate); err != nil {
			return ParsedIntent{}, ErrInvalidInput
		}
		out.DeliveryDate = explicitDeliveryDate
	} else if m := reISODate.FindStringSubmatch(lower); len(m) == 2 {
		out.DeliveryDate = m[1]
	} else if d, ok := parseIndonesianDateHint(lower, nowWIB); ok {
		out.DeliveryDate = d.Format("2006-01-02")
	}

	if out.Commodity == "" || out.RequestedVolumeKg <= 0 || out.DeliveryDate == "" {
		return out, ErrMissingParameters
	}
	return out, nil
}

func parseIndonesianDateHint(lower string, nowWIB time.Time) (time.Time, bool) {
	base := time.Date(nowWIB.Year(), nowWIB.Month(), nowWIB.Day(), 0, 0, 0, 0, WIBZone)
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
		ConsumerPricePerKg:  ref.ConsumerPricePerKg,
		Source:              ref.Source,
		UpdatedAt:           ref.PriceDate.Format("2006-01-02"),
	}
	if ref.ConsumerPricePerKg > 0 && bidPrice > 0 && ref.ConsumerPricePerKg > bidPrice {
		res.EstimatedSavingsPerKg = ref.ConsumerPricePerKg - bidPrice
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
	case strings.Contains(c, "kopi") || strings.Contains(c, "teh") || strings.Contains(c, "tembakau"):
		base = [3]int{90, 180, 270}
	case strings.Contains(c, "beras") || strings.Contains(c, "gabah") || strings.Contains(c, "padi"):
		base = [3]int{60, 90, 120}
	case strings.Contains(c, "kelapa") || strings.Contains(c, "jahe") || strings.Contains(c, "kunyit"):
		base = [3]int{21, 35, 60}
	case strings.Contains(c, "bawang daun") || strings.Contains(c, "daun bawang") || strings.Contains(c, "sawi") || strings.Contains(c, "petsai"):
		base = [3]int{3, 6, 10}
	case strings.Contains(c, "bawang") || strings.Contains(c, "kentang") || strings.Contains(c, "ubi"):
		base = [3]int{14, 21, 30}
	case strings.Contains(c, "wortel") || strings.Contains(c, "jeruk") || strings.Contains(c, "tebu"):
		base = [3]int{7, 14, 21}
	case strings.Contains(c, "tomat") || strings.Contains(c, "kubis") || strings.Contains(c, "ketimun") || strings.Contains(c, "timun") || strings.Contains(c, "pisang") || strings.Contains(c, "mangga") || strings.Contains(c, "alpukat") || strings.Contains(c, "manggis") || strings.Contains(c, "pepaya") || strings.Contains(c, "jagung"):
		base = [3]int{5, 8, 12}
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

func shelfLifeFromCatalog(c model.Commodity, storageMethod string) int {
	switch storageMethod {
	case model.StorageRoomTemp:
		return c.ShelfLifeRoomTemp
	case model.StorageColdStorage:
		return c.ShelfLifeColdStorage
	default:
		return c.ShelfLifeVentilatedShade
	}
}

// CalculateArrivalFreshnessDays returns the deterministic worst-case (minimum) remaining freshness days
// across all participating farmers upon arrival at buyer location (Audit 3.3).
// shortcut: estimates transit duration from straight-line distance (<=30 km = same-day, >30 km = +1 day).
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

// HaversineKm returns the estimated road distance in kilometers between two coordinates
// by applying a 1.25 road tortuosity factor to the great-circle (Haversine) distance.
func HaversineKm(lat1, lng1, lat2, lng2 float64) float64 {
	const earthRadiusKm = 6371.0
	const roadDistanceFactor = 1.25
	dLat := (lat2 - lat1) * math.Pi / 180
	dLng := (lng2 - lng1) * math.Pi / 180
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1*math.Pi/180)*math.Cos(lat2*math.Pi/180)*
			math.Sin(dLng/2)*math.Sin(dLng/2)
	straightLineKm := 2 * earthRadiusKm * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	return straightLineKm * roadDistanceFactor
}

// AllocationWeight pairs an allocation with its actual weighed delivery.
type AllocationWeight struct {
	AllocationID   string
	FarmerAlias    string
	ActualWeightKg float64
}

// CalculateActualPayouts computes each farmer's payout directly as actual_weight_kg * agreed_price_per_kg
// in integer Rupiah (BIGINT) without decimal percentage rounding drift, ensuring sum(payouts) == totalValue (Audit 3.1 & Runtime 4.1).
func CalculateActualPayouts(deliveries []AllocationWeight, agreedPricePerKg int64) (totalWeight float64, totalValue int64, shares []RevenueShare) {
	for _, d := range deliveries {
		totalWeight += d.ActualWeightKg
	}
	if totalWeight <= 0 {
		return 0, 0, nil
	}

	shares = make([]RevenueShare, 0, len(deliveries))
	for _, d := range deliveries {
		payout := int64(math.Round(d.ActualWeightKg * float64(agreedPricePerKg)))
		totalValue += payout
		shares = append(shares, RevenueShare{
			AllocationID:    d.AllocationID,
			FarmerAlias:     d.FarmerAlias,
			ActualWeightKg:  d.ActualWeightKg,
			SharePercentage: math.Round((d.ActualWeightKg/totalWeight)*1000) / 10,
			PayoutAmount:    payout,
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
