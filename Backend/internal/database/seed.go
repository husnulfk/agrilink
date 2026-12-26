package database

import (
	"time"

	"agrilink/internal/model"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var seedWIB = time.FixedZone("WIB", 7*3600)

func wibToday(now time.Time) time.Time {
	local := now.In(seedWIB)
	return time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, time.UTC)
}

func relDate(today time.Time, offsetDays int) time.Time {
	return today.AddDate(0, 0, offsetDays)
}

// Seed inserts idempotent, referentially consistent dummy data into all 11 tables
// within a single transaction and backfills relative dates on existing seeded rows.
func Seed(db *gorm.DB) error {
	now := time.Now().UTC()
	today := wibToday(now)
	return db.Transaction(func(tx *gorm.DB) error {
		onConflict := clause.OnConflict{DoNothing: true}

		// 0. users (agregator/petani Hulu & pembeli UMKM Hilir; password: "password123")
		pwHash, err := bcrypt.GenerateFromPassword([]byte("password123"), 10)
		if err != nil {
			return err
		}
		users := []model.User{
			{
				ID: "frm_kbb_014", Name: "Kang Asep (Poktan Lembang)", Email: "asep@petani.agrilink.id", Phone: "081234560014",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8115, Lng: 107.6175,
				BankAccount:  "BRI 0412-01-009821-50-4 a.n. Asep Suryana",
				ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "Petik pagi jam 04.00 - 06.00 WIB",
				Facility: "Gudang teduh berventilasi dan sortir mutu harian",
				Bio:      "Kelompok tani hortikultura dataran tinggi Lembang dengan 12 petani binaan. Fokus memasok cabai, tomat, dan kubis segar langsung untuk katering dan restoran di Bandung Raya.",
				AvatarURL: "/images/farmer-portrait.webp",
			},
			{
				ID: "frm_kbb_019", Name: "Mang Ujang (Gapoktan Pangalengan)", Email: "ujang@petani.agrilink.id", Phone: "081234560019",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8200, Lng: 107.6250,
				ResponseTime: "Rata-rata balas 20 menit", HarvestWindow: "Petik pagi jam 05.00 - 07.00 WIB",
				Facility: "Ruang pendingin pascapanen 10 derajat",
				Bio:      "Gabungan kelompok tani sayuran buah dan umbi dengan standar kematangan 85 persen agar tahan simpan di dapur usaha.",
				AvatarURL: "/images/hero-lembang.webp",
			},
			{
				ID: "frm_kbb_022", Name: "Teh Sari (Poktan Parongpong)", Email: "sari@petani.agrilink.id", Phone: "081234560022",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Parongpong", Regency: "Kabupaten Bandung Barat", Lat: -6.8050, Lng: 107.5850,
				ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "Panen dan jemur askip terjadwal",
				Facility: "Lantai jemur beratap dan gudang kering",
				Bio:      "Sentra bawang merah kering askip kadar air rendah untuk pasokan dapur kuliner dan katering.",
				AvatarURL: "/images/aerial-plots.webp",
			},
			{
				ID: "frm_kbb_025", Name: "Pak Dedi", Email: "dedi@petani.agrilink.id", Phone: "081234560025",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8150, Lng: 107.6100,
				ResponseTime: "Rata-rata balas 20 menit", HarvestWindow: "Petik pagi jam 05.00 - 07.00 WIB",
				Facility: "Gudang teduh berventilasi",
			},
			{
				ID: "frm_kbb_031", Name: "Pak Tatang (Poktan Cisarua)", Email: "tatang@petani.agrilink.id", Phone: "081234560031",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Cisarua", Regency: "Kabupaten Bandung Barat", Lat: -6.8000, Lng: 107.5600,
				ResponseTime: "Rata-rata balas 25 menit", HarvestWindow: "Petik pagi jam 05.00 - 07.00 WIB",
			},
			{
				ID: "frm_grt_008", Name: "Mang Endang (Gapoktan Cisurupan)", Email: "endang@petani.agrilink.id", Phone: "081234560008",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Cisurupan", Regency: "Kabupaten Garut", Lat: -7.2850, Lng: 107.8250,
				ResponseTime: "Rata-rata balas 25 menit", HarvestWindow: "Panen terjadwal H-1 pengiriman",
				Facility: "Sortir ukuran AB dan karung jaring berventilasi",
				Bio:      "Pemasok kentang Granola dan cabai dataran tinggi Cisurupan Garut dengan kapasitas stok rutin mingguan.",
				AvatarURL: "/images/farmer-portrait.webp",
			},
			{
				ID: "byr_bdg_091", Name: "Katering Sunda Rasa", Email: "sundarasa@buyer.agrilink.id", Phone: "081234560091",
				PasswordHash: string(pwHash), Role: model.RoleBuyer, District: "Coblong", Regency: "Kota Bandung", Lat: -6.9175, Lng: 107.6191,
				DefaultDeliveryAddress: "Dapur Utama, Jl. Tubagus Ismail No. 14, Coblong, Kota Bandung",
				DefaultDeliveryNote:    "Kirim lewat pintu dapur belakang sebelum jam 06.00",
			},
			{
				ID: "byr_bdg_095", Name: "Resto Dapur Parahyangan", Email: "parahyangan@buyer.agrilink.id", Phone: "081234560095",
				PasswordHash: string(pwHash), Role: model.RoleBuyer, District: "Bandung Wetan", Regency: "Kota Bandung", Lat: -6.9039, Lng: 107.6186,
			},
			// Pilot utama Kabupaten & Kota Bogor (Proposal v2.0)
			{
				ID: "frm_bgr_001", Name: "KWT Azalea Dramaga", Email: "azalea@agregator.agrilink.id", Phone: "081234561001",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Dramaga", Regency: "Kabupaten Bogor", Lat: -6.5569, Lng: 106.7314,
			},
			{
				ID: "frm_bgr_002", Name: "Gapoktan Dramaga Sejahtera", Email: "dramaga@agregator.agrilink.id", Phone: "081234561002",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Dramaga", Regency: "Kabupaten Bogor", Lat: -6.5620, Lng: 106.7380,
			},
			{
				ID: "frm_bgr_003", Name: "Poktan Ciawi Mandiri", Email: "ciawi@agregator.agrilink.id", Phone: "081234561003",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Ciawi", Regency: "Kabupaten Bogor", Lat: -6.6562, Lng: 106.8505,
			},
			{
				ID: "frm_bgr_004", Name: "Koperasi Tani Cariu", Email: "cariu@agregator.agrilink.id", Phone: "081234561004",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Cariu", Regency: "Kabupaten Bogor", Lat: -6.5060, Lng: 107.1290,
			},
			{
				ID: "byr_bgr_001", Name: "RM Segar Pagi Sukasari", Email: "segarpagi@buyer.agrilink.id", Phone: "081234562001",
				PasswordHash: string(pwHash), Role: model.RoleBuyer, District: "Sukasari", Regency: "Kota Bogor", Lat: -6.6156, Lng: 106.8116,
			},
			{
				ID: "byr_bgr_002", Name: "Warteg Sifren Lodaya", Email: "sifren@buyer.agrilink.id", Phone: "081234562002",
				PasswordHash: string(pwHash), Role: model.RoleBuyer, District: "Bogor Tengah", Regency: "Kota Bogor", Lat: -6.5892, Lng: 106.8065,
			},
			// Sentra utama komoditas unggulan Jawa Barat (BPS Jabar 2023-2025)
			{
				ID: "frm_krw_001", Name: "Gapoktan Karawang Mandiri", Email: "karawang@petani.agrilink.id", Phone: "081234563001",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Telagasari", Regency: "Kabupaten Karawang", Lat: -6.3220, Lng: 107.4190,
				ResponseTime: "Rata-rata balas 20 menit", HarvestWindow: "Penggilingan & pengemasan harian",
				Facility: "Lantai jemur mekanis & penggilingan padi terpadu",
				Bio:      "Gabungan kelompok tani padi lumbung beras Karawang memasok Beras Medium Jabar dan Gabah Kering Giling langsung untuk katering dan UMKM.",
				AvatarURL: "/images/gabah-padi.webp",
			},
			{
				ID: "frm_cjr_001", Name: "Poktan Cianjur Makmur", Email: "cianjur@petani.agrilink.id", Phone: "081234563002",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Cugenang", Regency: "Kabupaten Cianjur", Lat: -6.8030, Lng: 107.0940,
				ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "Panen pagi jam 05.00 - 07.00 WIB",
				Facility: "Gudang pemeraman buah & sortir sisir pisang",
				Bio:      "Sentra buah tahunan Cianjur pemasok Pisang Ambon, alpukat, dan sayuran dataran tinggi segar langsung dari kebun.",
				AvatarURL: "/images/pisang-ambon.webp",
			},
			{
				ID: "frm_idm_001", Name: "Poktan Indramayu Harum", Email: "indramayu@petani.agrilink.id", Phone: "081234563003",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Jatibarang", Regency: "Kabupaten Indramayu", Lat: -6.4730, Lng: 108.3080,
				ResponseTime: "Rata-rata balas 20 menit", HarvestWindow: "Petik matang pohon terjadwal",
				Facility: "Rumah kemas krat buah berventilasi",
				Bio:      "Kelompok petani buah pantura Indramayu spesialis Mangga Gedong Gincu manis aromatik dan pasokan beras wilayah utara.",
				AvatarURL: "/images/mangga-gedong.webp",
			},
			{
				ID: "frm_tsm_001", Name: "Koperasi Perkebunan Priangan", Email: "priangan@petani.agrilink.id", Phone: "081234563004",
				PasswordHash: string(pwHash), Role: model.RoleFarmer, District: "Pangalengan", Regency: "Kabupaten Bandung", Lat: -7.1750, Lng: 107.5680,
				ResponseTime: "Rata-rata balas 20 menit", HarvestWindow: "Panen & olah pascapanen terjadwal",
				Facility: "Rumah jemur kopi, pengeringan teh, & gudang kelapa",
				Bio:      "Koperasi perkebunan rakyat dataran tinggi dan selatan Priangan memasok Kopi Arabika Java Preanger, Teh Hijau Preanger, dan Kelapa Tua Segar.",
				AvatarURL: "/images/teh-jabar.webp",
			},
		}
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "id"}},
			DoUpdates: clause.AssignmentColumns([]string{"bank_account", "default_delivery_address", "default_delivery_note", "bio", "response_time", "harvest_window", "facility", "avatar_url"}),
		}).Create(&users).Error; err != nil {
			return err
		}

		// 1. commodities (master catalog preventing free-text typos — 12 categories / 28 commodities BPS Jawa Barat 2023-2025)
		commodities := []model.Commodity{
			{ID: "cmd_01", Slug: "cabai_merah_keriting", DisplayName: "Cabai Merah Keriting", ShortName: "Cabai Merah", Category: model.CategoryCabai, ImageURL: "/images/chili-harvest.webp", ShelfLifeRoomTemp: 4, ShelfLifeVentilatedShade: 7, ShelfLifeColdStorage: 10},
			{ID: "cmd_02", Slug: "cabai_rawit_merah", DisplayName: "Cabai Rawit Merah", ShortName: "Cabai Rawit", Category: model.CategoryCabai, ImageURL: "/images/cabai-rawit-merah.webp", ShelfLifeRoomTemp: 4, ShelfLifeVentilatedShade: 7, ShelfLifeColdStorage: 10},
			{ID: "cmd_03", Slug: "tomat_merah", DisplayName: "Tomat Merah", ShortName: "Tomat Merah", Category: model.CategorySayur, ImageURL: "/images/tomat-merah.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 8, ShelfLifeColdStorage: 12},
			{ID: "cmd_04", Slug: "bawang_merah", DisplayName: "Bawang Merah", ShortName: "Bawang Merah", Category: model.CategoryUmbi, ImageURL: "/images/bawang-merah.webp", ShelfLifeRoomTemp: 14, ShelfLifeVentilatedShade: 21, ShelfLifeColdStorage: 30},
			{ID: "cmd_05", Slug: "kentang", DisplayName: "Kentang", ShortName: "Kentang", Category: model.CategoryUmbi, ImageURL: "/images/kentang-granola.webp", ShelfLifeRoomTemp: 14, ShelfLifeVentilatedShade: 21, ShelfLifeColdStorage: 30},
			{ID: "cmd_06", Slug: "kubis_hijau", DisplayName: "Kubis Hijau Segar", ShortName: "Kubis Hijau", Category: model.CategorySayurDaun, ImageURL: "/images/kubis-hijau.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 8, ShelfLifeColdStorage: 12},
			// Tanaman Pangan (8,63 jt ton GKG / 4,98 jt ton beras Jabar) & Palawija
			{ID: "cmd_07", Slug: "beras_medium_jabar", DisplayName: "Beras Medium Jabar", ShortName: "Beras Jabar", Category: model.CategoryPangan, ImageURL: "/images/beras-pangan.webp", ShelfLifeRoomTemp: 60, ShelfLifeVentilatedShade: 90, ShelfLifeColdStorage: 120},
			{ID: "cmd_08", Slug: "gabah_kering_giling", DisplayName: "Padi Gabah Kering Giling", ShortName: "Gabah GKG", Category: model.CategoryPangan, ImageURL: "/images/gabah-padi.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 120, ShelfLifeColdStorage: 180},
			{ID: "cmd_18", Slug: "jagung_manis", DisplayName: "Jagung Manis Jabar", ShortName: "Jagung Manis", Category: model.CategoryPalawija, ImageURL: "/images/jagung-manis.webp", ShelfLifeRoomTemp: 4, ShelfLifeVentilatedShade: 7, ShelfLifeColdStorage: 12},
			{ID: "cmd_19", Slug: "ubi_cilembu", DisplayName: "Ubi Cilembu Sumedang", ShortName: "Ubi Cilembu", Category: model.CategoryPalawija, ImageURL: "/images/ubi-cilembu.webp", ShelfLifeRoomTemp: 14, ShelfLifeVentilatedShade: 25, ShelfLifeColdStorage: 35},
			// Hortikultura Sayuran (Cabai Merah Besar 20,91% nasional, Sayur Daun, Sayur Buah & Akar)
			{ID: "cmd_09", Slug: "cabai_merah_besar", DisplayName: "Cabai Merah Besar", ShortName: "Cabai Besar", Category: model.CategoryCabai, ImageURL: "/images/chili-harvest.webp", ShelfLifeRoomTemp: 4, ShelfLifeVentilatedShade: 7, ShelfLifeColdStorage: 10},
			{ID: "cmd_10", Slug: "bawang_daun", DisplayName: "Bawang Daun Segar", ShortName: "Bawang Daun", Category: model.CategorySayurDaun, ImageURL: "/images/bawang-daun.webp", ShelfLifeRoomTemp: 3, ShelfLifeVentilatedShade: 6, ShelfLifeColdStorage: 10},
			{ID: "cmd_20", Slug: "sawi_petsai", DisplayName: "Petsai / Sawi Putih", ShortName: "Sawi Putih", Category: model.CategorySayurDaun, ImageURL: "/images/sawi-petsai.webp", ShelfLifeRoomTemp: 3, ShelfLifeVentilatedShade: 6, ShelfLifeColdStorage: 10},
			{ID: "cmd_11", Slug: "wortel_lembang", DisplayName: "Wortel Lembang", ShortName: "Wortel", Category: model.CategorySayur, ImageURL: "/images/wortel-lembang.webp", ShelfLifeRoomTemp: 7, ShelfLifeVentilatedShade: 14, ShelfLifeColdStorage: 21},
			{ID: "cmd_21", Slug: "ketimun_segar", DisplayName: "Ketimun Segar", ShortName: "Ketimun", Category: model.CategorySayur, ImageURL: "/images/ketimun-segar.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 9, ShelfLifeColdStorage: 14},
			// Rempah & Biofarmaka Jawa Barat
			{ID: "cmd_22", Slug: "jahe_merah", DisplayName: "Jahe Merah Jabar", ShortName: "Jahe Merah", Category: model.CategoryRempah, ImageURL: "/images/jahe-rempah.webp", ShelfLifeRoomTemp: 21, ShelfLifeVentilatedShade: 35, ShelfLifeColdStorage: 60},
			{ID: "cmd_23", Slug: "kunyit_segar", DisplayName: "Kunyit Segar", ShortName: "Kunyit", Category: model.CategoryRempah, ImageURL: "/images/kunyit-rempah.webp", ShelfLifeRoomTemp: 21, ShelfLifeVentilatedShade: 35, ShelfLifeColdStorage: 60},
			// Buah-buahan Tahunan (Buah Harian & Buah Unggulan)
			{ID: "cmd_12", Slug: "pisang_ambon", DisplayName: "Pisang Ambon Jabar", ShortName: "Pisang Ambon", Category: model.CategoryBuah, ImageURL: "/images/pisang-ambon.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 8, ShelfLifeColdStorage: 12},
			{ID: "cmd_24", Slug: "jeruk_siam_garut", DisplayName: "Jeruk Siam Garut", ShortName: "Jeruk Garut", Category: model.CategoryBuah, ImageURL: "/images/jeruk-siam.webp", ShelfLifeRoomTemp: 7, ShelfLifeVentilatedShade: 14, ShelfLifeColdStorage: 21},
			{ID: "cmd_25", Slug: "pepaya_california", DisplayName: "Pepaya California", ShortName: "Pepaya", Category: model.CategoryBuah, ImageURL: "/images/pepaya-segar.webp", ShelfLifeRoomTemp: 4, ShelfLifeVentilatedShade: 7, ShelfLifeColdStorage: 12},
			{ID: "cmd_13", Slug: "mangga_gedong_gincu", DisplayName: "Mangga Gedong Gincu", ShortName: "Mangga Gedong", Category: model.CategoryBuahMusim, ImageURL: "/images/mangga-gedong.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 9, ShelfLifeColdStorage: 14},
			{ID: "cmd_14", Slug: "alpukat_mentega", DisplayName: "Alpukat Mentega Garut", ShortName: "Alpukat", Category: model.CategoryBuahMusim, ImageURL: "/images/alpukat-mentega.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 8, ShelfLifeColdStorage: 14},
			{ID: "cmd_26", Slug: "manggis_tasik", DisplayName: "Manggis Tasikmalaya", ShortName: "Manggis", Category: model.CategoryBuahMusim, ImageURL: "/images/manggis-jabar.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 9, ShelfLifeColdStorage: 14},
			// Perkebunan (Kopi & Teh, Kelapa & Tebu, Perkebunan Industri)
			{ID: "cmd_15", Slug: "kopi_arabika_jabar", DisplayName: "Kopi Arabika Java Preanger", ShortName: "Kopi Arabika", Category: model.CategoryKopiTeh, ImageURL: "/images/kopi-arabika.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 180, ShelfLifeColdStorage: 270},
			{ID: "cmd_16", Slug: "teh_hijau_preanger", DisplayName: "Teh Hijau Preanger", ShortName: "Teh Preanger", Category: model.CategoryKopiTeh, ImageURL: "/images/teh-jabar.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 180, ShelfLifeColdStorage: 270},
			{ID: "cmd_17", Slug: "kelapa_tua_jabar", DisplayName: "Kelapa Tua Segar", ShortName: "Kelapa Tua", Category: model.CategoryKelapaGula, ImageURL: "/images/kelapa-jabar.webp", ShelfLifeRoomTemp: 21, ShelfLifeVentilatedShade: 35, ShelfLifeColdStorage: 60},
			{ID: "cmd_27", Slug: "tebu_cirebon", DisplayName: "Tebu Segar Cirebon", ShortName: "Tebu Cirebon", Category: model.CategoryKelapaGula, ImageURL: "/images/tebu-cirebon.webp", ShelfLifeRoomTemp: 7, ShelfLifeVentilatedShade: 14, ShelfLifeColdStorage: 21},
			{ID: "cmd_28", Slug: "tembakau_garut", DisplayName: "Tembakau Rajangan Garut", ShortName: "Tembakau", Category: model.CategoryPerkebunan, ImageURL: "/images/tembakau-jabar.webp", ShelfLifeRoomTemp: 120, ShelfLifeVentilatedShade: 180, ShelfLifeColdStorage: 365},
		}
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "id"}},
			DoUpdates: clause.AssignmentColumns([]string{"short_name", "category", "image_url"}),
		}).Create(&commodities).Error; err != nil {
			return err
		}

		// 2. market_prices (curated 7-day rolling Bapanas / apiindonesia & SILINDA Jabar snapshots — FR-2.1)
		prices := curatedMarketPrices(now)
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "id"}},
			DoUpdates: clause.AssignmentColumns([]string{"region_slug", "producer_price_per_kg", "consumer_price_per_kg", "anomaly_status", "anomaly_index", "source", "price_date", "updated_at"}),
		}).Create(&prices).Error; err != nil {
			return err
		}

		// 3. farmer_stocks (relative harvest dates so demo pooling always has fresh supply)
		stocks := []model.FarmerStock{
			{ID: "stk_8811", FarmerID: "frm_kbb_014", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", EstimatedVolumeKg: 150, AllocatedVolumeKg: 150, AvailableVolumeKg: 0, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 7, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8115, Lng: 107.6175, PoolStatus: model.PoolStatusAllocated},
			{ID: "stk_8812", FarmerID: "frm_kbb_019", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", EstimatedVolumeKg: 200, AllocatedVolumeKg: 200, AvailableVolumeKg: 0, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeB, BaseShelfLifeDays: 7, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8200, Lng: 107.6250, PoolStatus: model.PoolStatusAllocated},
			{ID: "stk_8813", FarmerID: "frm_kbb_022", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", EstimatedVolumeKg: 80, AllocatedVolumeKg: 80, AvailableVolumeKg: 0, HarvestDate: relDate(today, 1), StorageMethod: model.StorageColdStorage, QualityGrade: model.GradeA, BaseShelfLifeDays: 10, District: "Parongpong", Regency: "Kabupaten Bandung Barat", Lat: -6.8050, Lng: 107.5850, PoolStatus: model.PoolStatusAllocated},
			{ID: "stk_8814", FarmerID: "frm_kbb_025", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", EstimatedVolumeKg: 100, AllocatedVolumeKg: 70, AvailableVolumeKg: 30, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeCurah, BaseShelfLifeDays: 7, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8150, Lng: 107.6100, PoolStatus: model.PoolStatusPartial},
			{ID: "stk_8821", FarmerID: "frm_kbb_014", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", Title: "Cabai Merah Keriting", PricePerKg: 22500, MinOrderKg: 10, Description: "Cabai merah keriting petik pagi dari dataran tinggi Lembang. Warna merah merata, batang utuh, disortir sebelum masuk peti berventilasi sehingga cocok untuk sambal katering dan dapur restoran.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 150, AllocatedVolumeKg: 0, AvailableVolumeKg: 150, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 7, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8115, Lng: 107.6175, PoolStatus: model.PoolStatusActive},
			{ID: "stk_8822", FarmerID: "frm_kbb_019", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", Title: "Cabai Merah Keriting Lembang", PricePerKg: 22500, MinOrderKg: 10, Description: "Cabai merah keriting segar kualitas dapur usaha dari kelompok tani Lembang.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 200, AllocatedVolumeKg: 0, AvailableVolumeKg: 200, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeB, BaseShelfLifeDays: 7, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8200, Lng: 107.6250, PoolStatus: model.PoolStatusActive},
			{ID: "stk_8823", FarmerID: "frm_kbb_022", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", Title: "Cabai Merah Parongpong", PricePerKg: 22000, MinOrderKg: 10, Description: "Cabai merah keriting simpan ruang pendingin dari Parongpong agar lebih tahan kirim.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 200, AllocatedVolumeKg: 0, AvailableVolumeKg: 200, HarvestDate: relDate(today, 0), StorageMethod: model.StorageColdStorage, QualityGrade: model.GradeA, BaseShelfLifeDays: 10, District: "Parongpong", Regency: "Kabupaten Bandung Barat", Lat: -6.8050, Lng: 107.5850, PoolStatus: model.PoolStatusActive},
			{ID: "stk_8824", FarmerID: "frm_kbb_025", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", Title: "Cabai Merah Segar Lembang", PricePerKg: 22500, MinOrderKg: 10, Description: "Cabai merah petik pagi dari blok tengah Lembang, disortir ketat.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 120, AllocatedVolumeKg: 0, AvailableVolumeKg: 120, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeB, BaseShelfLifeDays: 7, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8150, Lng: 107.6100, PoolStatus: model.PoolStatusActive},
			{ID: "stk_8825", FarmerID: "frm_kbb_031", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", Title: "Cabai Merah Cisarua", PricePerKg: 22000, MinOrderKg: 10, Description: "Cabai merah keriting segar langsung dari Poktan Cisarua.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 100, AllocatedVolumeKg: 0, AvailableVolumeKg: 100, HarvestDate: relDate(today, 0), StorageMethod: model.StorageRoomTemp, QualityGrade: model.GradeCurah, BaseShelfLifeDays: 4, District: "Cisarua", Regency: "Kabupaten Bandung Barat", Lat: -6.8000, Lng: 107.5600, PoolStatus: model.PoolStatusActive},
			{ID: "stk_8830", FarmerID: "frm_kbb_014", Commodity: "Tomat Merah", CommoditySlug: "tomat_merah", Title: "Tomat Merah Lembang", PricePerKg: 9500, MinOrderKg: 10, Description: "Tomat merah daging tebal ukuran seragam 8 sampai 10 buah per kg. Dipetik pada tingkat matang 85 persen agar tetap kokoh selama pengiriman ke dapur usaha.", ImageURL: "/images/tomat-merah.webp", EstimatedVolumeKg: 200, AllocatedVolumeKg: 0, AvailableVolumeKg: 200, HarvestDate: relDate(today, 0), StorageMethod: model.StorageRoomTemp, QualityGrade: model.GradeA, BaseShelfLifeDays: 5, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8115, Lng: 107.6175, PoolStatus: model.PoolStatusActive},
			{ID: "stk_8831", FarmerID: "frm_kbb_019", Commodity: "Tomat Merah", CommoditySlug: "tomat_merah", Title: "Tomat Merah Matang 85%", PricePerKg: 9500, MinOrderKg: 10, Description: "Tomat merah pilihan kematangan seragam, tahan simpan di chiller hingga 10 hari.", ImageURL: "/images/tomat-merah.webp", EstimatedVolumeKg: 250, AllocatedVolumeKg: 0, AvailableVolumeKg: 250, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeB, BaseShelfLifeDays: 8, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8200, Lng: 107.6250, PoolStatus: model.PoolStatusActive},
			{ID: "stk_8840", FarmerID: "frm_grt_008", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", Title: "Cabai Merah Garut", PricePerKg: 22000, MinOrderKg: 10, Description: "Cabai merah dataran tinggi Cisurupan Garut untuk kebutuhan sambal dan bumbu dasar.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 300, AllocatedVolumeKg: 0, AvailableVolumeKg: 300, HarvestDate: relDate(today, 0), StorageMethod: model.StorageRoomTemp, QualityGrade: model.GradeCurah, BaseShelfLifeDays: 4, District: "Cisurupan", Regency: "Kabupaten Garut", Lat: -7.2850, Lng: 107.8250, PoolStatus: model.PoolStatusActive},
			// Pilot utama Bogor (Cariu > 30 km untuk uji batas radius)
			{ID: "stk_bgr_01", FarmerID: "frm_bgr_001", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", Title: "Cabai Merah Dramaga", PricePerKg: 23000, MinOrderKg: 10, Description: "Cabai merah keriting hasil panen KWT Azalea Dramaga, siap kirim pagi ke Kota Bogor.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 120, AllocatedVolumeKg: 0, AvailableVolumeKg: 120, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 7, District: "Dramaga", Regency: "Kabupaten Bogor", Lat: -6.5569, Lng: 106.7314, PoolStatus: model.PoolStatusActive},
			{ID: "stk_bgr_02", FarmerID: "frm_bgr_002", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", Title: "Cabai Merah Gapoktan Dramaga", PricePerKg: 23000, MinOrderKg: 10, Description: "Cabai merah keriting sortiran mutu A dari Gapoktan Dramaga Sejahtera.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 180, AllocatedVolumeKg: 0, AvailableVolumeKg: 180, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 7, District: "Dramaga", Regency: "Kabupaten Bogor", Lat: -6.5620, Lng: 106.7380, PoolStatus: model.PoolStatusActive},
			{ID: "stk_bgr_03", FarmerID: "frm_bgr_003", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", Title: "Cabai Merah Ciawi Cold", PricePerKg: 23500, MinOrderKg: 10, Description: "Cabai merah keriting Ciawi dengan penyimpanan ruang dingin.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 150, AllocatedVolumeKg: 0, AvailableVolumeKg: 150, HarvestDate: relDate(today, 0), StorageMethod: model.StorageColdStorage, QualityGrade: model.GradeA, BaseShelfLifeDays: 10, District: "Ciawi", Regency: "Kabupaten Bogor", Lat: -6.6562, Lng: 106.8505, PoolStatus: model.PoolStatusActive},
			{ID: "stk_bgr_04", FarmerID: "frm_bgr_001", Commodity: "Tomat Merah", CommoditySlug: "tomat_merah", Title: "Tomat Merah Dramaga", PricePerKg: 9800, MinOrderKg: 10, Description: "Tomat merah segar petik pagi dari lahan Dramaga Bogor.", ImageURL: "/images/tomat-merah.webp", EstimatedVolumeKg: 100, AllocatedVolumeKg: 0, AvailableVolumeKg: 100, HarvestDate: relDate(today, 1), StorageMethod: model.StorageRoomTemp, QualityGrade: model.GradeB, BaseShelfLifeDays: 5, District: "Dramaga", Regency: "Kabupaten Bogor", Lat: -6.5569, Lng: 106.7314, PoolStatus: model.PoolStatusActive},
			{ID: "stk_bgr_05", FarmerID: "frm_bgr_002", Commodity: "Kentang", CommoditySlug: "kentang", Title: "Kentang Granola Grade A", PricePerKg: 13500, MinOrderKg: 20, Description: "Kentang Granola ukuran AB berkulit kuning mulus, cocok untuk perkedel dan menu prasmanan.", ImageURL: "/images/kentang-granola.webp", EstimatedVolumeKg: 200, AllocatedVolumeKg: 0, AvailableVolumeKg: 200, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 21, District: "Dramaga", Regency: "Kabupaten Bogor", Lat: -6.5620, Lng: 106.7380, PoolStatus: model.PoolStatusActive},
			{ID: "stk_bgr_06", FarmerID: "frm_bgr_003", Commodity: "Cabai Rawit Merah", CommoditySlug: "cabai_rawit_merah", Title: "Cabai Rawit Merah", PricePerKg: 34000, MinOrderKg: 10, Description: "Cabai rawit merah domba pedas tinggi, petik pagi langsung dari kebun dataran tinggi.", ImageURL: "/images/cabai-rawit-merah.webp", EstimatedVolumeKg: 120, AllocatedVolumeKg: 0, AvailableVolumeKg: 120, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 7, District: "Ciawi", Regency: "Kabupaten Bogor", Lat: -6.6562, Lng: 106.8505, PoolStatus: model.PoolStatusActive},
			{ID: "stk_bgr_07", FarmerID: "frm_bgr_004", Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", Title: "Cabai Merah Cariu", PricePerKg: 22500, MinOrderKg: 10, Description: "Cabai merah keriting hasil panen Koperasi Tani Cariu.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 250, AllocatedVolumeKg: 0, AvailableVolumeKg: 250, HarvestDate: relDate(today, 0), StorageMethod: model.StorageRoomTemp, QualityGrade: model.GradeCurah, BaseShelfLifeDays: 4, District: "Cariu", Regency: "Kabupaten Bogor", Lat: -6.5060, Lng: 107.1290, PoolStatus: model.PoolStatusActive},
			// Marketplace listing highlights matching M3 catalog (Kubis Hijau, Bawang Merah)
			{ID: "stk_8832", FarmerID: "frm_kbb_014", Commodity: "Kubis Hijau Segar", CommoditySlug: "kubis_hijau", Title: "Kubis Hijau Segar", PricePerKg: 6500, MinOrderKg: 20, Description: "Kubis hijau padat dan renyah dari dataran tinggi Lembang. Daun luar bersih dan bebas ulat, siap pakai untuk lalapan, soto, dan tumisan.", ImageURL: "/images/kubis-hijau.webp", EstimatedVolumeKg: 540, AllocatedVolumeKg: 0, AvailableVolumeKg: 540, HarvestDate: relDate(today, 0), StorageMethod: model.StorageColdStorage, QualityGrade: model.GradeB, BaseShelfLifeDays: 12, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8115, Lng: 107.6175, PoolStatus: model.PoolStatusActive},
			{ID: "stk_8833", FarmerID: "frm_kbb_022", Commodity: "Bawang Merah", CommoditySlug: "bawang_merah", Title: "Bawang Merah Super", PricePerKg: 27000, MinOrderKg: 10, Description: "Bawang merah kering askip kadar air rendah, aroma tajam dan kulit mengilap. Sudah dibersihkan dari tanah dan siap kupas untuk kebutuhan katering harian.", ImageURL: "/images/bawang-merah.webp", EstimatedVolumeKg: 310, AllocatedVolumeKg: 0, AvailableVolumeKg: 310, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 21, District: "Parongpong", Regency: "Kabupaten Bandung Barat", Lat: -6.8050, Lng: 107.5850, PoolStatus: model.PoolStatusActive},
			// Komoditas unggulan baru BPS Jawa Barat 2023-2025 (Pangan, Sayur, Cabai Besar, Buah Tahunan, Perkebunan)
			{ID: "stk_jbr_01", FarmerID: "frm_krw_001", Commodity: "Beras Medium Jabar", CommoditySlug: "beras_medium_jabar", Title: "Beras Medium Karawang Pulen", PricePerKg: 12200, MinOrderKg: 25, Description: "Beras medium giling baru dari lumbung padi Karawang. Pulen, bersih tanpa pemutih, kadar air 13,5 persen, siap pasok harian restoran dan katering.", ImageURL: "/images/beras-pangan.webp", EstimatedVolumeKg: 1200, AllocatedVolumeKg: 0, AvailableVolumeKg: 1200, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 90, District: "Telagasari", Regency: "Kabupaten Karawang", Lat: -6.3220, Lng: 107.4190, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_02", FarmerID: "frm_krw_001", Commodity: "Padi Gabah Kering Giling", CommoditySlug: "gabah_kering_giling", Title: "Gabah Kering Giling (GKG) Karawang", PricePerKg: 6800, MinOrderKg: 50, Description: "Gabah kering giling varietas Ciherang kadar air 14 persen, siap giling untuk koperasi beras dan penggilingan mitra.", ImageURL: "/images/gabah-padi.webp", EstimatedVolumeKg: 2000, AllocatedVolumeKg: 0, AvailableVolumeKg: 2000, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 120, District: "Telagasari", Regency: "Kabupaten Karawang", Lat: -6.3220, Lng: 107.4190, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_03", FarmerID: "frm_grt_008", Commodity: "Cabai Merah Besar", CommoditySlug: "cabai_merah_besar", Title: "Cabai Merah Besar Garut", PricePerKg: 25000, MinOrderKg: 10, Description: "Cabai merah besar daging tebal khas sentra Cisurupan Garut (kontributor utama nasional). Warna merah cerah, cocok untuk bumbu balado dan rendang.", ImageURL: "/images/chili-harvest.webp", EstimatedVolumeKg: 240, AllocatedVolumeKg: 0, AvailableVolumeKg: 240, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 7, District: "Cisurupan", Regency: "Kabupaten Garut", Lat: -7.2850, Lng: 107.8250, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_04", FarmerID: "frm_kbb_014", Commodity: "Bawang Daun Segar", CommoditySlug: "bawang_daun", Title: "Bawang Daun Lembang Segar", PricePerKg: 11000, MinOrderKg: 10, Description: "Bawang daun batang tebal dan hijau segar petik subuh dari Lembang. Sudah dibersihkan akar dan daun luar untuk martabak, soto, dan katering.", ImageURL: "/images/bawang-daun.webp", EstimatedVolumeKg: 320, AllocatedVolumeKg: 0, AvailableVolumeKg: 320, HarvestDate: relDate(today, 0), StorageMethod: model.StorageColdStorage, QualityGrade: model.GradeA, BaseShelfLifeDays: 10, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8115, Lng: 107.6175, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_05", FarmerID: "frm_kbb_014", Commodity: "Wortel Lembang", CommoditySlug: "wortel_lembang", Title: "Wortel Brastagi Lembang Grade A", PricePerKg: 8500, MinOrderKg: 20, Description: "Wortel segar warna oranye cerah rasa manis dari dataran tinggi Lembang. Sudah dicuci bersih dan disortir ukuran seragam.", ImageURL: "/images/wortel-lembang.webp", EstimatedVolumeKg: 450, AllocatedVolumeKg: 0, AvailableVolumeKg: 450, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 14, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8115, Lng: 107.6175, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_06", FarmerID: "frm_cjr_001", Commodity: "Pisang Ambon Jabar", CommoditySlug: "pisang_ambon", Title: "Pisang Ambon Cianjur Matang Pohon", PricePerKg: 9000, MinOrderKg: 20, Description: "Pisang Ambon manis harum sentra Cianjur, komoditas buah bervolume terbesar di Jawa Barat. Dipetik tua 85 persen agar aman saat pengiriman.", ImageURL: "/images/pisang-ambon.webp", EstimatedVolumeKg: 600, AllocatedVolumeKg: 0, AvailableVolumeKg: 600, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 8, District: "Cugenang", Regency: "Kabupaten Cianjur", Lat: -6.8030, Lng: 107.0940, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_07", FarmerID: "frm_idm_001", Commodity: "Mangga Gedong Gincu", CommoditySlug: "mangga_gedong_gincu", Title: "Mangga Gedong Gincu Indramayu", PricePerKg: 24000, MinOrderKg: 15, Description: "Mangga Gedong Gincu kulit merah oranye dengan aroma harum khas pantura Indramayu. Sortiran mutu A untuk restoran, hotel, dan usaha jus.", ImageURL: "/images/mangga-gedong.webp", EstimatedVolumeKg: 350, AllocatedVolumeKg: 0, AvailableVolumeKg: 350, HarvestDate: relDate(today, 1), StorageMethod: model.StorageColdStorage, QualityGrade: model.GradeA, BaseShelfLifeDays: 14, District: "Jatibarang", Regency: "Kabupaten Indramayu", Lat: -6.4730, Lng: 108.3080, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_08", FarmerID: "frm_kbb_014", Commodity: "Alpukat Mentega Garut", CommoditySlug: "alpukat_mentega", Title: "Alpukat Mentega Daging Tebal", PricePerKg: 22000, MinOrderKg: 10, Description: "Alpukat mentega daging kuning tebal, pulen, dan minim serat. Dipetik tua panen dari kebun dataran tinggi Priangan.", ImageURL: "/images/alpukat-mentega.webp", EstimatedVolumeKg: 260, AllocatedVolumeKg: 0, AvailableVolumeKg: 260, HarvestDate: relDate(today, 2), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 8, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8115, Lng: 107.6175, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_09", FarmerID: "frm_tsm_001", Commodity: "Kopi Arabika Java Preanger", CommoditySlug: "kopi_arabika_jabar", Title: "Kopi Arabika Java Preanger Green Bean", PricePerKg: 78000, MinOrderKg: 10, Description: "Biji kopi Arabika Java Preanger petik merah dataran tinggi Pangalengan 1.450 mdpl. Proses full wash dengan profil rasa citrus dan floral.", ImageURL: "/images/kopi-arabika.webp", EstimatedVolumeKg: 180, AllocatedVolumeKg: 0, AvailableVolumeKg: 180, HarvestDate: relDate(today, 2), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 180, District: "Pangalengan", Regency: "Kabupaten Bandung", Lat: -7.1750, Lng: 107.5680, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_10", FarmerID: "frm_tsm_001", Commodity: "Teh Hijau Preanger", CommoditySlug: "teh_hijau_preanger", Title: "Teh Hijau Pucuk Malabar Preanger", PricePerKg: 42000, MinOrderKg: 10, Description: "Daun teh hijau kering pucuk pilihan dari perkebunan dataran tinggi Bandung Selatan. Aroma segar untuk kebutuhan kafe, hotel, dan usaha minuman.", ImageURL: "/images/teh-jabar.webp", EstimatedVolumeKg: 220, AllocatedVolumeKg: 0, AvailableVolumeKg: 220, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 180, District: "Pangalengan", Regency: "Kabupaten Bandung", Lat: -7.1750, Lng: 107.5680, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_11", FarmerID: "frm_tsm_001", Commodity: "Kelapa Tua Segar", CommoditySlug: "kelapa_tua_jabar", Title: "Kelapa Tua Segar Priangan Selatan", PricePerKg: 5500, MinOrderKg: 30, Description: "Kelapa tua kupas sabut daging tebal tinggi santan dari sentra Tasikmalaya & Pangandaran. Cocok untuk rumah makan Padang, katering, dan pabrik santan.", ImageURL: "/images/kelapa-jabar.webp", EstimatedVolumeKg: 900, AllocatedVolumeKg: 0, AvailableVolumeKg: 900, HarvestDate: relDate(today, 0), StorageMethod: model.StorageRoomTemp, QualityGrade: model.GradeB, BaseShelfLifeDays: 21, District: "Pangalengan", Regency: "Kabupaten Bandung", Lat: -7.1750, Lng: 107.5680, PoolStatus: model.PoolStatusActive},
			// Stok tambahan untuk melengkapi 12 kategori BPS Jawa Barat (Palawija, Sayur Daun, Sayur Buah, Rempah, Buah Harian, Buah Unggulan, Kelapa & Tebu, Perkebunan Industri)
			{ID: "stk_jbr_12", FarmerID: "frm_cjr_001", Commodity: "Jagung Manis Jabar", CommoditySlug: "jagung_manis", Title: "Jagung Manis Cianjur Grade A", PricePerKg: 7500, MinOrderKg: 20, Description: "Jagung manis tongkol besar biji penuh dan rasa manis alami dari kebun Cugenang Cianjur, cocok untuk katering, bakwan, dan sop.", ImageURL: "/images/jagung-manis.webp", EstimatedVolumeKg: 480, AllocatedVolumeKg: 0, AvailableVolumeKg: 480, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 7, District: "Cugenang", Regency: "Kabupaten Cianjur", Lat: -6.8030, Lng: 107.0940, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_13", FarmerID: "frm_kbb_019", Commodity: "Ubi Cilembu Sumedang", CommoditySlug: "ubi_cilembu", Title: "Ubi Cilembu Madu Asli Sumedang", PricePerKg: 11500, MinOrderKg: 20, Description: "Ubi Cilembu pilihan berkadar gula tinggi yang mengeluarkan madu karamel saat dioven. Cocok untuk usaha bakery, kafe, dan kuliner khas Jabar.", ImageURL: "/images/ubi-cilembu.webp", EstimatedVolumeKg: 520, AllocatedVolumeKg: 0, AvailableVolumeKg: 520, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 25, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8200, Lng: 107.6250, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_14", FarmerID: "frm_kbb_014", Commodity: "Petsai / Sawi Putih", CommoditySlug: "sawi_petsai", Title: "Petsai / Sawi Putih Lembang", PricePerKg: 6000, MinOrderKg: 20, Description: "Sawi putih (petsai) padat, daun renyah dan bersih bebas hama dari dataran tinggi Lembang. Ideal untuk capcay, shabu-shabu, dan kimchi.", ImageURL: "/images/sawi-petsai.webp", EstimatedVolumeKg: 400, AllocatedVolumeKg: 0, AvailableVolumeKg: 400, HarvestDate: relDate(today, 0), StorageMethod: model.StorageColdStorage, QualityGrade: model.GradeA, BaseShelfLifeDays: 10, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8115, Lng: 107.6175, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_15", FarmerID: "frm_kbb_025", Commodity: "Ketimun Segar", CommoditySlug: "ketimun_segar", Title: "Ketimun Lalap Segar Lembang", PricePerKg: 6500, MinOrderKg: 15, Description: "Ketimun muda renyah tidak pahit petik subuh dari Lembang. Siap pasok untuk lalapan rumah makan Sunda, acar, dan katering.", ImageURL: "/images/ketimun-segar.webp", EstimatedVolumeKg: 360, AllocatedVolumeKg: 0, AvailableVolumeKg: 360, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 9, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8150, Lng: 107.6100, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_16", FarmerID: "frm_kbb_014", Commodity: "Jahe Merah Jabar", CommoditySlug: "jahe_merah", Title: "Jahe Merah Organik Priangan", PricePerKg: 26000, MinOrderKg: 10, Description: "Rimpang jahe merah tua kadar minyak atsiri tinggi dan rasa pedas hangat kuat. Sudah dicuci bersih dan dikering-anginkan untuk bumbu dan minuman herbal.", ImageURL: "/images/jahe-rempah.webp", EstimatedVolumeKg: 220, AllocatedVolumeKg: 0, AvailableVolumeKg: 220, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 35, District: "Lembang", Regency: "Kabupaten Bandung Barat", Lat: -6.8115, Lng: 107.6175, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_17", FarmerID: "frm_grt_008", Commodity: "Kunyit Segar", CommoditySlug: "kunyit_segar", Title: "Kunyit Biang Segar Garut", PricePerKg: 13000, MinOrderKg: 10, Description: "Kunyit induk segar warna jingga pekat dengan aroma kuat khas dataran Garut, siap giling untuk bumbu kuning soto, rendang, dan jamu.", ImageURL: "/images/kunyit-rempah.webp", EstimatedVolumeKg: 280, AllocatedVolumeKg: 0, AvailableVolumeKg: 280, HarvestDate: relDate(today, 1), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 35, District: "Cisurupan", Regency: "Kabupaten Garut", Lat: -7.2850, Lng: 107.8250, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_18", FarmerID: "frm_grt_008", Commodity: "Jeruk Siam Garut", CommoditySlug: "jeruk_siam_garut", Title: "Jeruk Siam / Keprok Garut Manis", PricePerKg: 16000, MinOrderKg: 15, Description: "Jeruk Siam khas perkebunan Garut dengan rasa manis segar dan kadar air tinggi. Disortir ukuran seragam untuk hotel, restoran, dan toko buah.", ImageURL: "/images/jeruk-siam.webp", EstimatedVolumeKg: 420, AllocatedVolumeKg: 0, AvailableVolumeKg: 420, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 14, District: "Cisurupan", Regency: "Kabupaten Garut", Lat: -7.2850, Lng: 107.8250, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_19", FarmerID: "frm_bgr_001", Commodity: "Pepaya California", CommoditySlug: "pepaya_california", Title: "Pepaya California Dramaga Bogor", PricePerKg: 8000, MinOrderKg: 20, Description: "Pepaya California daging merah tebal rasa manis legit dari sentra Dramaga Bogor. Dipetik matang 75 persen agar aman saat pengiriman.", ImageURL: "/images/pepaya-segar.webp", EstimatedVolumeKg: 500, AllocatedVolumeKg: 0, AvailableVolumeKg: 500, HarvestDate: relDate(today, 0), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 7, District: "Dramaga", Regency: "Kabupaten Bogor", Lat: -6.5569, Lng: 106.7314, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_20", FarmerID: "frm_tsm_001", Commodity: "Manggis Tasikmalaya", CommoditySlug: "manggis_tasik", Title: "Manggis Super Tasikmalaya Grade A", PricePerKg: 28000, MinOrderKg: 10, Description: "Manggis segar kualitas ekspor kulit mulus kelopak hijau dari sentra Priangan Selatan & Tasikmalaya. Rasa manis segar tanpa getah kuning.", ImageURL: "/images/manggis-jabar.webp", EstimatedVolumeKg: 240, AllocatedVolumeKg: 0, AvailableVolumeKg: 240, HarvestDate: relDate(today, 1), StorageMethod: model.StorageColdStorage, QualityGrade: model.GradeA, BaseShelfLifeDays: 14, District: "Pangalengan", Regency: "Kabupaten Bandung", Lat: -7.1750, Lng: 107.5680, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_21", FarmerID: "frm_idm_001", Commodity: "Tebu Segar Cirebon", CommoditySlug: "tebu_cirebon", Title: "Tebu Segar Manis Sentra Cirebon", PricePerKg: 4500, MinOrderKg: 50, Description: "Batang tebu segar kadar rendemen gula tinggi dari sentra Cirebon & Majalengka. Siap pasok untuk usaha es tebu, pabrik gula rakyat, dan koperasi.", ImageURL: "/images/tebu-cirebon.webp", EstimatedVolumeKg: 1500, AllocatedVolumeKg: 0, AvailableVolumeKg: 1500, HarvestDate: relDate(today, 1), StorageMethod: model.StorageRoomTemp, QualityGrade: model.GradeB, BaseShelfLifeDays: 14, District: "Jatibarang", Regency: "Kabupaten Indramayu", Lat: -6.4730, Lng: 108.3080, PoolStatus: model.PoolStatusActive},
			{ID: "stk_jbr_22", FarmerID: "frm_grt_008", Commodity: "Tembakau Rajangan Garut", CommoditySlug: "tembakau_garut", Title: "Tembakau Rajangan Kering Garut", PricePerKg: 68000, MinOrderKg: 10, Description: "Daun tembakau rajangan kering jemur matahari khas dataran tinggi Garut & Sumedang dengan aroma khas dan kadar air terkontrol.", ImageURL: "/images/tembakau-jabar.webp", EstimatedVolumeKg: 160, AllocatedVolumeKg: 0, AvailableVolumeKg: 160, HarvestDate: relDate(today, 2), StorageMethod: model.StorageVentilatedShade, QualityGrade: model.GradeA, BaseShelfLifeDays: 180, District: "Cisurupan", Regency: "Kabupaten Garut", Lat: -7.2850, Lng: 107.8250, PoolStatus: model.PoolStatusActive},
		}
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "id"}},
			DoUpdates: clause.AssignmentColumns([]string{"commodity_slug", "title", "price_per_kg", "min_order_kg", "description", "image_url", "harvest_date", "quality_grade"}),
		}).Create(&stocks).Error; err != nil {
			return err
		}

		// 4. pooling_packages (with expires_at & commodity_slug)
		packages := []model.PoolingPackage{
			{
				ID: "pool_jbr_772", BuyerID: "byr_bdg_091", BuyerCity: "Kota Bandung", BuyerLat: -6.9175, BuyerLng: 107.6191,
				Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", RequestedVolumeKg: 500, BufferStockKg: 35,
				OfferedPricePerKg: 20000, ReferencePricePerKg: 22500, PriceStatus: model.PriceStatusYellow,
				OriginArea: "Kec. Lembang & Parongpong, Kabupaten Bandung Barat", EstimatedHarvestDate: relDate(today, 1),
				DeliveryDate: relDate(today, 2), ArrivalFreshnessDays: 6, Status: "CHECKED_OUT",
				ExpiresAt: now.Add(-1 * time.Hour),
			},
			{
				ID: "pool_jbr_775", BuyerID: "byr_bdg_095", BuyerCity: "Kota Bandung", BuyerLat: -6.9039, BuyerLng: 107.6186,
				Commodity: "Tomat Merah", CommoditySlug: "tomat_merah", RequestedVolumeKg: 400, BufferStockKg: 28,
				OfferedPricePerKg: 9500, ReferencePricePerKg: 9500, PriceStatus: model.PriceStatusGreen,
				OriginArea: "Kec. Lembang, Kabupaten Bandung Barat", EstimatedHarvestDate: relDate(today, 1),
				DeliveryDate: relDate(today, 3), ArrivalFreshnessDays: 4, Status: "DRAFT",
				ExpiresAt: now.Add(24 * time.Hour),
			},
			{
				ID: "pool_jbr_778", BuyerID: "byr_bdg_091", BuyerCity: "Kota Bandung", BuyerLat: -6.9175, BuyerLng: 107.6191,
				Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", RequestedVolumeKg: 80, BufferStockKg: 6,
				OfferedPricePerKg: 22500, ReferencePricePerKg: 22500, PriceStatus: model.PriceStatusGreen,
				OriginArea: "Kec. Lembang & Parongpong, Kab. Bandung Barat", EstimatedHarvestDate: relDate(today, 1),
				DeliveryDate: relDate(today, 2), ArrivalFreshnessDays: 6, Status: "CHECKED_OUT",
				ExpiresAt: now.Add(-2 * time.Hour),
			},
			{
				ID: "pool_jbr_770", BuyerID: "byr_bdg_091", BuyerCity: "Kota Bandung", BuyerLat: -6.9175, BuyerLng: 107.6191,
				Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting", RequestedVolumeKg: 108, BufferStockKg: 8,
				OfferedPricePerKg: 22500, ReferencePricePerKg: 22500, PriceStatus: model.PriceStatusGreen,
				OriginArea: "Kec. Lembang, Kab. Bandung Barat", EstimatedHarvestDate: relDate(today, -3),
				DeliveryDate: relDate(today, -2), ArrivalFreshnessDays: 6, Status: "CHECKED_OUT",
				ExpiresAt: now.Add(-96 * time.Hour),
			},
		}
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "id"}},
			DoUpdates: clause.AssignmentColumns([]string{"commodity_slug", "expires_at", "estimated_harvest_date", "delivery_date"}),
		}).Create(&packages).Error; err != nil {
			return err
		}

		// 5. pooling_package_items
		packageItems := []model.PoolingPackageItem{
			{ID: "alc_01", PackageID: "pool_jbr_772", StockID: "stk_8811", FarmerID: "frm_kbb_014", FarmerAlias: "Petani #1 (Lembang)", District: "Lembang", AllocatedKg: 150, SharePercentage: 30.0},
			{ID: "alc_02", PackageID: "pool_jbr_772", StockID: "stk_8812", FarmerID: "frm_kbb_019", FarmerAlias: "Petani #2 (Lembang)", District: "Lembang", AllocatedKg: 200, SharePercentage: 40.0},
			{ID: "alc_03", PackageID: "pool_jbr_772", StockID: "stk_8813", FarmerID: "frm_kbb_022", FarmerAlias: "Petani #3 (Parongpong)", District: "Parongpong", AllocatedKg: 150, SharePercentage: 30.0},
			{ID: "alc_775_01", PackageID: "pool_jbr_775", StockID: "stk_8830", FarmerID: "frm_kbb_014", FarmerAlias: "Petani #1 (Lembang)", District: "Lembang", AllocatedKg: 200, SharePercentage: 50.0},
			{ID: "alc_775_02", PackageID: "pool_jbr_775", StockID: "stk_8831", FarmerID: "frm_kbb_019", FarmerAlias: "Petani #2 (Lembang)", District: "Lembang", AllocatedKg: 200, SharePercentage: 50.0},
		}
		if err := tx.Clauses(onConflict).Create(&packageItems).Error; err != nil {
			return err
		}

		// 6. orders
		orders := []model.Order{
			{
				ID: "ord_20261211_004", InvoiceNumber: "INV/AGR/20261211/004", PackageID: "pool_jbr_772",
				BuyerID: "byr_bdg_091", BuyerArea: "Kota Bandung", BuyerLat: -6.9175, BuyerLng: 107.6191,
				Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting",
				OriginArea: "Kec. Lembang & Parongpong, Kabupaten Bandung Barat", FarmerCount: 4,
				TotalVolumeKg: 500, AgreedPricePerKg: 20000, ReferencePricePerKg: 22500, PriceStatus: model.PriceStatusYellow,
				TotalAmount: 10000000, EstimatedHarvestDate: relDate(today, 1), DeliveryDate: relDate(today, 2),
				DeliverySlot: "05.00 - 07.00 WIB",
				DeliveryAddress: "Dapur Utama, Jl. Tubagus Ismail No. 14, Coblong, Kota Bandung",
				DeliveryNote:    "Kirim lewat pintu dapur belakang sebelum jam 06.00",
				ArrivalFreshnessDays: 6, OrderStatus: model.OrderStatusWaitingFarmer,
				EscrowStatus: model.EscrowLocked, EscrowPaymentMethod: "QRIS", EscrowDPPercent: 30, EscrowDPAmount: 3030000, EscrowLockedAmount: 3030000, EscrowRefCode: "ESC-SEED-004",
				DistanceKm: 11.8, FleetType: "PICKUP_L300", ShippingCost: 98000, CollectionHub: "Titik Kumpul Poktan Lembang",
				HandoverOTP: "731042", CreatedAt: now.Add(-2 * time.Hour),
			},
			{
				ID: "ord_20261222_005", InvoiceNumber: "INV/AGR/20261222/005", PackageID: "pool_jbr_778",
				BuyerID: "byr_bdg_091", BuyerArea: "Kota Bandung", BuyerLat: -6.9175, BuyerLng: 107.6191,
				Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting",
				OriginArea: "Kec. Lembang & Parongpong, Kab. Bandung Barat", FarmerCount: 2,
				TotalVolumeKg: 80, AgreedPricePerKg: 22500, ReferencePricePerKg: 22500, PriceStatus: model.PriceStatusGreen,
				TotalAmount: 1800000, EstimatedHarvestDate: relDate(today, 1), DeliveryDate: relDate(today, 2),
				DeliverySlot: "05.00 - 07.00 WIB",
				DeliveryAddress: "Dapur Utama, Jl. Tubagus Ismail No. 14, Coblong, Kota Bandung",
				DeliveryNote:    "Kirim lewat pintu dapur belakang sebelum jam 06.00",
				ArrivalFreshnessDays: 6, OrderStatus: model.OrderStatusConfirmed,
				EscrowStatus: model.EscrowLocked, EscrowPaymentMethod: "VA_BRI", EscrowDPPercent: 50, EscrowDPAmount: 949000, EscrowLockedAmount: 949000, EscrowRefCode: "ESC-SEED-005",
				DistanceKm: 11.8, FleetType: "PICKUP_L300", ShippingCost: 98000, CollectionHub: "Titik Kumpul Poktan Lembang",
				HandoverOTP: "482910", CreatedAt: now.Add(-6 * time.Hour),
			},
			{
				ID: "ord_20261220_003", InvoiceNumber: "INV/AGR/20261220/003", PackageID: "pool_jbr_770",
				BuyerID: "byr_bdg_091", BuyerArea: "Kota Bandung", BuyerLat: -6.9175, BuyerLng: 107.6191,
				Commodity: "Cabai Merah Keriting", CommoditySlug: "cabai_merah_keriting",
				OriginArea: "Kec. Lembang, Kab. Bandung Barat", FarmerCount: 1,
				TotalVolumeKg: 108, TotalActualWeightKg: 108, AgreedPricePerKg: 22500, ReferencePricePerKg: 22500, PriceStatus: model.PriceStatusGreen,
				TotalAmount: 2430000, EstimatedHarvestDate: relDate(today, -3), DeliveryDate: relDate(today, -2),
				DeliverySlot: "05.00 - 07.00 WIB",
				DeliveryAddress: "Dapur Utama, Jl. Tubagus Ismail No. 14, Coblong, Kota Bandung",
				DeliveryNote:    "Wajib timbang bersama kepala dapur",
				ArrivalFreshnessDays: 6, OrderStatus: model.OrderStatusCompleted,
				EscrowStatus: model.EscrowReleased, EscrowPaymentMethod: "QRIS", EscrowDPPercent: 100, EscrowDPAmount: 2528000, EscrowLockedAmount: 0, EscrowRefCode: "ESC-SEED-003",
				DistanceKm: 11.8, FleetType: "PICKUP_L300", ShippingCost: 98000, CollectionHub: "Titik Kumpul Poktan Lembang",
				HandoverOTP: "592104", CreatedAt: now.Add(-72 * time.Hour),
			},
		}
		if err := tx.Clauses(clause.OnConflict{
			Columns: []clause.Column{{Name: "id"}},
			DoUpdates: clause.AssignmentColumns([]string{
				"commodity_slug", "delivery_slot", "delivery_address", "delivery_note",
				"estimated_harvest_date", "delivery_date",
				"escrow_status", "escrow_payment_method", "escrow_dp_percent", "escrow_dp_amount", "escrow_locked_amount", "escrow_ref_code",
				"distance_km", "fleet_type", "shipping_cost", "collection_hub", "handover_otp",
			}),
		}).Create(&orders).Error; err != nil {
			return err
		}

		// 7. order_allocations (with farmer_alias & response_deadline)
		futureSLA := now.Add(24 * time.Hour)
		allocations := []model.OrderAllocation{
			{ID: "alc_01", OrderID: "ord_20261211_004", StockID: "stk_8811", FarmerID: "frm_kbb_014", FarmerAlias: "Petani #1 (Lembang)", District: "Lembang", AllocatedKg: 150, SharePercentage: 30.0, AllocationStatus: model.AllocStatusWaiting, HarvestDeadline: relDate(today, 1), ResponseDeadline: futureSLA},
			{ID: "alc_02", OrderID: "ord_20261211_004", StockID: "stk_8812", FarmerID: "frm_kbb_019", FarmerAlias: "Petani #2 (Lembang)", District: "Lembang", AllocatedKg: 200, ConfirmedVolumeKg: 200, SharePercentage: 40.0, AllocationStatus: model.AllocStatusConfirmed, HarvestDeadline: relDate(today, 1), ResponseDeadline: futureSLA},
			{ID: "alc_03", OrderID: "ord_20261211_004", StockID: "stk_8813", FarmerID: "frm_kbb_022", FarmerAlias: "Petani #3 (Parongpong)", District: "Parongpong", AllocatedKg: 80, ConfirmedVolumeKg: 80, SharePercentage: 16.0, AllocationStatus: model.AllocStatusPartial, Reason: "Curah hujan tinggi mengurangi proyeksi panen minggu ini", HarvestDeadline: relDate(today, 1), ResponseDeadline: futureSLA},
			{ID: "alc_04", OrderID: "ord_20261211_004", StockID: "stk_8814", FarmerID: "frm_kbb_025", FarmerAlias: "Petani Cadangan #4 (Lembang)", District: "Lembang", AllocatedKg: 70, ConfirmedVolumeKg: 70, SharePercentage: 14.0, AllocationStatus: model.AllocStatusConfirmed, HarvestDeadline: relDate(today, 1), ResponseDeadline: futureSLA},
			// Confirmed order ready for buyer handover weighing
			{ID: "alc_05", OrderID: "ord_20261222_005", StockID: "stk_8821", FarmerID: "frm_kbb_014", FarmerAlias: "Petani A (Lembang)", District: "Lembang", AllocatedKg: 45, ConfirmedVolumeKg: 45, SharePercentage: 56.3, AllocationStatus: model.AllocStatusConfirmed, HarvestDeadline: relDate(today, 1), ResponseDeadline: futureSLA},
			{ID: "alc_06", OrderID: "ord_20261222_005", StockID: "stk_8823", FarmerID: "frm_kbb_022", FarmerAlias: "Petani B (Parongpong)", District: "Parongpong", AllocatedKg: 35, ConfirmedVolumeKg: 35, SharePercentage: 43.7, AllocationStatus: model.AllocStatusConfirmed, HarvestDeadline: relDate(today, 1), ResponseDeadline: futureSLA},
			// Completed order ready for farmer payout ledger & buyer review
			{ID: "alc_07", OrderID: "ord_20261220_003", StockID: "stk_8821", FarmerID: "frm_kbb_014", FarmerAlias: "Kang Asep (Lembang)", District: "Lembang", AllocatedKg: 108, ConfirmedVolumeKg: 108, ActualWeightKg: 108, SharePercentage: 100.0, PayoutAmount: 2430000, AllocationStatus: model.AllocStatusCompleted, HarvestDeadline: relDate(today, -3), ResponseDeadline: futureSLA},
		}
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "id"}},
			DoUpdates: clause.AssignmentColumns([]string{"farmer_alias", "response_deadline", "harvest_deadline"}),
		}).Create(&allocations).Error; err != nil {
			return err
		}

		// Restore seeded waiting allocation if a prior SLA worker pass auto-expired it.
		healRes := tx.Model(&model.OrderAllocation{}).
			Where("id = ? AND allocation_status = ?", "alc_01", model.AllocStatusExpired).
			Updates(map[string]any{
				"allocation_status": model.AllocStatusWaiting,
				"allocated_kg":      150,
				"response_deadline": futureSLA,
				"harvest_deadline":  relDate(today, 1),
			})
		if healRes.Error != nil {
			return healRes.Error
		}
		if healRes.RowsAffected > 0 {
			if err := tx.Model(&model.Order{}).
				Where("id = ?", "ord_20261211_004").
				Update("order_status", model.OrderStatusWaitingFarmer).Error; err != nil {
				return err
			}
		}

		// 8. repooling_events
		repoolingEvents := []model.RepoolingEvent{
			{
				ID: "rpl_01", OrderID: "ord_20261211_004", OriginalAllocationID: "alc_03", ReplacementAllocationID: "alc_04",
				ShortfallKg: 70, FilledKg: 70, Note: "70 kg stok dialihkan otomatis ke petani cadangan di Kec. Lembang karena kendala cuaca.",
				CreatedAt: now.Add(-1 * time.Hour),
			},
		}
		if err := tx.Clauses(onConflict).Create(&repoolingEvents).Error; err != nil {
			return err
		}

		// 9. audit_logs (sample activity trail for seeded buyer & farmer)
		auditLogs := []model.AuditLog{
			{
				ID: "aud_seed_01", ActorID: "frm_kbb_014", ActorRole: model.RoleFarmer,
				Action: model.AuditActionStockCreated, EntityType: model.EntityFarmerStock, EntityID: "stk_8811",
				Metadata: `{"commodity_slug":"cabai_merah_keriting","estimated_volume_kg":150,"storage_method":"VENTILATED_SHADE"}`,
				CreatedAt: now.Add(-24 * time.Hour),
			},
			{
				ID: "aud_seed_02", ActorID: "byr_bdg_091", ActorRole: model.RoleBuyer,
				Action: model.AuditActionOrderCreated, EntityType: model.EntityOrder, EntityID: "ord_20261211_004",
				Metadata: `{"invoice_number":"INV/AGR/20261211/004","commodity_slug":"cabai_merah_keriting","total_volume_kg":500,"total_amount":10000000}`,
				CreatedAt: now.Add(-2 * time.Hour),
			},
			{
				ID: "aud_seed_03", ActorID: "frm_kbb_022", ActorRole: model.RoleFarmer,
				Action: model.AuditActionAllocPartialOrReject, EntityType: model.EntityOrderAllocation, EntityID: "alc_03",
				Metadata: `{"order_id":"ord_20261211_004","shortfall_kg":70,"filled_kg":70,"repooling_status":"REPLACED"}`,
				CreatedAt: now.Add(-1 * time.Hour),
			},
		}
		if err := tx.Clauses(onConflict).Create(&auditLogs).Error; err != nil {
			return err
		}

		// 10. notifications (sample unread notifications for seeded farmer & buyer)
		notifications := []model.Notification{
			{
				ID: "ntf_seed_01", UserID: "frm_kbb_014", UserRole: model.RoleFarmer,
				Type: model.NotifAllocOffered, Title: "Tawaran Alokasi Panen Baru",
				Message: "Anda mendapat kuota 150 kg Cabai Merah Keriting dengan harga Rp 20000/kg untuk pengiriman ke Kota Bandung. Konfirmasi dalam 24 jam.",
				EntityType: model.EntityOrderAllocation, EntityID: "alc_01", IsRead: false,
				CreatedAt: now.Add(-2 * time.Hour),
			},
			{
				ID: "ntf_seed_02", UserID: "byr_bdg_091", UserRole: model.RoleBuyer,
				Type: model.NotifOrderRepooled, Title: "Pembaruan Auto Re-Pooling Pesanan",
				Message: "Pesanan INV/AGR/20261211/004: 70 kg stok dialihkan otomatis ke petani cadangan di Kec. Lembang karena kendala cuaca.",
				EntityType: model.EntityOrder, EntityID: "ord_20261211_004", IsRead: false,
				CreatedAt: now.Add(-1 * time.Hour),
			},
		}
		if err := tx.Clauses(onConflict).Create(&notifications).Error; err != nil {
			return err
		}

		// 11. reviews (sample buyer reviews for seeded farmer stocks)
		reviews := []model.Review{
			{
				ID: "rev_seed_01", StockID: "stk_8821", OrderID: "ord_20261211_004", FarmerID: "frm_kbb_014",
				BuyerID: "byr_bdg_091", BuyerName: "Katering Sunda Rasa", Rating: 5,
				Comment: "Cabai segar semua, timbangan pas 80 kg, tidak banyak yang busuk saat sampai pagi.",
				CreatedAt: now.Add(-48 * time.Hour),
			},
			{
				ID: "rev_seed_02", StockID: "stk_8821", FarmerID: "frm_kbb_014",
				BuyerID: "byr_bdg_095", BuyerName: "Resto Dapur Parahyangan", Rating: 5,
				Comment: "Pedas dan warnanya bagus untuk bumbu dasar, pengiriman tepat jam 06.00 WIB.",
				CreatedAt: now.Add(-72 * time.Hour),
			},
			{
				ID: "rev_seed_03", StockID: "stk_8830", FarmerID: "frm_kbb_014",
				BuyerID: "byr_bdg_091", BuyerName: "Katering Sunda Rasa", Rating: 5,
				Comment: "Tomat keras dan segar, tahan simpan di chiller sampai seminggu.",
				CreatedAt: now.Add(-56 * time.Hour),
			},
			{
				ID: "rev_seed_04", StockID: "stk_8833", FarmerID: "frm_kbb_022",
				BuyerID: "byr_bdg_095", BuyerName: "Resto Dapur Parahyangan", Rating: 5,
				Comment: "Bawang merah kering askip bersih dari tanah, aroma tajam dan tidak banyak susut saat dikupas.",
				CreatedAt: now.Add(-64 * time.Hour),
			},
			{
				ID: "rev_seed_05", StockID: "stk_bgr_05", FarmerID: "frm_bgr_002",
				BuyerID: "byr_bgr_001", BuyerName: "RM Segar Pagi Sukasari", Rating: 5,
				Comment: "Kentang Granola ukuran merata dan mulus, sangat pas untuk stok perkedel dan semur mingguan.",
				CreatedAt: now.Add(-80 * time.Hour),
			},
			{
				ID: "rev_seed_06", StockID: "stk_bgr_06", FarmerID: "frm_bgr_003",
				BuyerID: "byr_bgr_002", BuyerName: "Warteg Sifren Lodaya", Rating: 5,
				Comment: "Rawit merah domba segar dan pedas konsisten, pengiriman dari Ciawi tepat waktu sebelum jam buka.",
				CreatedAt: now.Add(-96 * time.Hour),
			},
			{
				ID: "rev_seed_07", StockID: "stk_jbr_01", FarmerID: "frm_krw_001",
				BuyerID: "byr_bdg_091", BuyerName: "Katering Sunda Rasa", Rating: 5,
				Comment: "Beras giling baru Karawang pulen dan wangi alami, tanpa batu atau menir berlebih.",
				CreatedAt: now.Add(-110 * time.Hour),
			},
			{
				ID: "rev_seed_08", StockID: "stk_jbr_06", FarmerID: "frm_cjr_001",
				BuyerID: "byr_bdg_095", BuyerName: "Resto Dapur Parahyangan", Rating: 5,
				Comment: "Pisang Ambon Cianjur tiba masih kokoh dan matang merata dalam dua hari, cocok untuk dessert katering.",
				CreatedAt: now.Add(-120 * time.Hour),
			},
			{
				ID: "rev_seed_09", StockID: "stk_jbr_09", FarmerID: "frm_tsm_001",
				BuyerID: "byr_bgr_001", BuyerName: "RM Segar Pagi Sukasari", Rating: 5,
				Comment: "Green bean Arabika Java Preanger bersih dan seragam, aroma citrus keluar kuat setelah roasting medium.",
				CreatedAt: now.Add(-132 * time.Hour),
			},
		}
		if err := tx.Clauses(onConflict).Create(&reviews).Error; err != nil {
			return err
		}

		// 12. chat_threads & chat_messages (sample live buyer-farmer conversations)
		threads := []model.ChatThread{
			{
				ID: "chat_seed_01", OrderID: "ord_20261211_004", InvoiceNumber: "INV/AGR/20261211/004",
				StockID: "stk_8821", CommoditySlug: "cabai_merah_keriting", CommodityName: "Cabai Merah Keriting",
				QtyKg: 80, BuyerID: "byr_bdg_091", FarmerID: "frm_kbb_014",
				LastMessageAt: now.Add(-15 * time.Minute),
			},
			{
				ID: "chat_seed_02", StockID: "stk_8831", CommoditySlug: "tomat_merah", CommodityName: "Tomat Merah",
				QtyKg: 120, BuyerID: "byr_bdg_095", FarmerID: "frm_kbb_019",
				LastMessageAt: now.Add(-90 * time.Minute),
			},
		}
		if err := tx.Clauses(onConflict).Create(&threads).Error; err != nil {
			return err
		}
		messages := []model.ChatMessage{
			{ID: "msg_seed_01", ThreadID: "chat_seed_01", SenderID: "byr_bdg_091", SenderRole: model.RoleBuyer, Body: "Halo Kang Asep, untuk pesanan 80 kg Cabai Merah besok apakah bisa dikirim jam 05.30 WIB?", CreatedAt: now.Add(-25 * time.Minute)},
			{ID: "msg_seed_02", ThreadID: "chat_seed_01", SenderID: "frm_kbb_014", SenderRole: model.RoleFarmer, Body: "Halo Katering Sunda Rasa, siap. Besok subuh jam 04.00 kami panen dan sortir dulu supaya sampai jam 05.30 WIB.", CreatedAt: now.Add(-20 * time.Minute)},
			{ID: "msg_seed_03", ThreadID: "chat_seed_01", SenderID: "byr_bdg_091", SenderRole: model.RoleBuyer, Body: "Baik Kang, terima kasih. Nanti langsung kita timbang aktual saat tiba di dapur.", CreatedAt: now.Add(-15 * time.Minute)},
			{ID: "msg_seed_04", ThreadID: "chat_seed_02", SenderID: "byr_bdg_095", SenderRole: model.RoleBuyer, Body: "Halo Mang, tomat merah 120 kg mohon pilih yang matang 85 persen agar tahan di chiller.", CreatedAt: now.Add(-95 * time.Minute)},
			{ID: "msg_seed_05", ThreadID: "chat_seed_02", SenderID: "frm_kbb_019", SenderRole: model.RoleFarmer, Body: "Siap Bu, sudah kami catat untuk panen besok pagi.", CreatedAt: now.Add(-90 * time.Minute)},
		}
		if err := tx.Clauses(onConflict).Create(&messages).Error; err != nil {
			return err
		}

		// 13. cart_items (sample selective cart for seeded buyer)
		cartItems := []model.CartItem{
			{ID: "crt_seed_01", BuyerID: "byr_bdg_091", StockID: "stk_8821", QuantityKg: 80, BidPricePerKg: 22500, Checked: true},
			{ID: "crt_seed_02", BuyerID: "byr_bdg_091", StockID: "stk_8833", QuantityKg: 30, BidPricePerKg: 27000, Checked: false},
		}
		if err := tx.Clauses(onConflict).Create(&cartItems).Error; err != nil {
			return err
		}

		// 14. whatsapp_logs (sample SLA 24h WhatsApp bot prompt for Kang Asep)
		waLogs := []model.WhatsAppLog{
			{
				ID:           "wa_seed_01",
				FarmerID:     "frm_kbb_014",
				OrderID:      "ord_20261211_004",
				AllocationID: "alc_01",
				Phone:        "081234560014",
				Direction:    "OUTBOUND",
				Message:      "[AgriLink SLA 24 Jam] Pesanan INV/AGR/20261211/004: kuota 150 kg Cabai Merah Keriting @ Rp20.000/kg untuk Kota Bandung (DP Escrow sudah dikunci). Balas TERIMA atau KURANG.",
				Status:       "SENT",
				CreatedAt:    now.Add(-90 * time.Minute),
			},
		}
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "id"}},
			DoUpdates: clause.AssignmentColumns([]string{"status", "action_taken", "message"}),
		}).Create(&waLogs).Error; err != nil {
			return err
		}

		return nil
	})
}
