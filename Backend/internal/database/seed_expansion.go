package database

import (
	"fmt"
	"math"
	"time"

	"agrilink/internal/model"
)

// expandedSeedUsers returns 14 additional authentic West Java upstream producers
// (peternak, pembudidaya ikan, pengrajin tahu/tempe/gula aren, sentra sayur/rempah/buah/beras)
// so B2B kitchens can source 100+ ingredients with varied prices, locations, and grades.
func expandedSeedUsers(pwHash string) []model.User {
	return []model.User{
		{
			ID: "frm_cib_001", Name: "Sentra Tahu & Tempe Cibuntu", Email: "cibuntu@produsen.agrilink.id", Phone: "081234564001",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Babakan Ciparay", Regency: "Kota Bandung", Lat: -6.9255, Lng: 107.5795,
			BankAccount:  "BCA 2820-4412-90 a.n. Koperasi Tahu Cibuntu",
			ResponseTime: "Rata-rata balas 10 menit", HarvestWindow: "Produksi subuh jam 02.00 - 05.30 WIB",
			Facility: "Ruang produksi higienis & bak perendaman air bersih",
			Bio:      "Koperasi pengrajin tahu kuning, tahu putih, tempe kedelai lokal, oncom Bandung, dan tauge segar langsung dari sentra legendaris Cibuntu.",
			AvatarURL: "/images/tahu-tempe.webp",
		},
		{
			ID: "frm_smd_001", Name: "Pengrajin Tahu & Ubi Sumedang", Email: "sumedang@produsen.agrilink.id", Phone: "081234564002",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Sumedang Utara", Regency: "Kabupaten Sumedang", Lat: -6.8380, Lng: 107.9210,
			ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "Produksi harian jam 03.00 - 06.00 WIB",
			Facility: "Gudang kering & rumah produksi tahu tradisional",
			Bio:      "Sentra tahu Sumedang mentah siap goreng, tempe bungkus daun pisang, dan ubi Cilembu madu langsung dari Sumedang.",
			AvatarURL: "/images/tahu-tempe.webp",
		},
		{
			ID: "frm_pgl_001", Name: "KPBS Susu & Daging Pangalengan", Email: "pangalengan@peternak.agrilink.id", Phone: "081234564003",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Pangalengan", Regency: "Kabupaten Bandung", Lat: -7.1790, Lng: 107.5710,
			BankAccount:  "BRI 0412-01-018842-53-1 a.n. Koperasi Ternak Pangalengan",
			ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "Perah pagi & potong halal bersertifikat RPH jam 03.00 WIB",
			Facility: "Cooling unit 4 derajat & armada chiller berpendingin",
			Bio:      "Koperasi peternak sapi perah & potong Pangalengan memasok susu sapi murni, daging sapi segar lokal, dan tetelan bersih untuk hotel dan katering.",
			AvatarURL: "/images/telur-susu.webp",
		},
		{
			ID: "frm_cms_001", Name: "Peternakan Unggas Ciamis Mandiri", Email: "ciamis@peternak.agrilink.id", Phone: "081234564004",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Cijeungjing", Regency: "Kabupaten Ciamis", Lat: -7.3310, Lng: 108.3890,
			ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "RPA halal pagi jam 02.00 - 05.00 WIB",
			Facility: "Rumah Potong Ayam (RPA) halal & cold storage",
			Bio:      "Sentra ayam broiler karkas bersih, ayam kampung, dan telur ayam ras segar langsung dari kandang peternak Ciamis.",
			AvatarURL: "/images/daging-unggas.webp",
		},
		{
			ID: "frm_grt_009", Name: "Sentra Domba & Ternak Garut", Email: "ternakgarut@peternak.agrilink.id", Phone: "081234564005",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Tarogong Kaler", Regency: "Kabupaten Garut", Lat: -7.1920, Lng: 107.8820,
			ResponseTime: "Rata-rata balas 20 menit", HarvestWindow: "Potong terjadwal H-1 & kirim berpendingin",
			Facility: "Chiller daging & sortir potongan katering",
			Bio:      "Pemasok daging domba Garut empuk untuk sate dan gulai, daging sapi potong, serta telur ayam kampung asli.",
			AvatarURL: "/images/daging-unggas.webp",
		},
		{
			ID: "frm_pwk_001", Name: "Koperasi Keramba Nila Cirata", Email: "cirata@perikanan.agrilink.id", Phone: "081234564006",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Plered", Regency: "Kabupaten Purwakarta", Lat: -6.6980, Lng: 107.3670,
			ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "Angkat keramba subuh jam 04.00 WIB",
			Facility: "Bak oksigen hidup & boks es curah food-grade",
			Bio:      "Pembudidaya ikan air tawar Waduk Cirata memasok ikan nila merah, ikan mas segar, dan patin tanpa bau lumpur.",
			AvatarURL: "/images/ikan-tawar.webp",
		},
		{
			ID: "frm_sbg_001", Name: "Pokdakan Lele & Nanas Subang", Email: "subang@perikanan.agrilink.id", Phone: "081234564007",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Pagaden", Regency: "Kabupaten Subang", Lat: -6.4530, Lng: 107.8010,
			ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "Panen kolam & kebun jam 05.00 WIB",
			Facility: "Kolam sortir ukuran & boks es pengiriman",
			Bio:      "Kelompok pembudidaya ikan lele Sangkuriang, gurame konsumsi, dan kebun nanas madu Subang untuk restoran pecel lele & katering.",
			AvatarURL: "/images/ikan-tawar.webp",
		},
		{
			ID: "frm_crb_001", Name: "TPI & Tambak Udang Cirebon", Email: "cirebon@perikanan.agrilink.id", Phone: "081234564008",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Gebang", Regency: "Kabupaten Cirebon", Lat: -6.8260, Lng: 108.7350,
			ResponseTime: "Rata-rata balas 20 menit", HarvestWindow: "Panen tambak & lelang pagi jam 04.00 WIB",
			Facility: "Cold room 0 derajat, boks insulated, & rumah olah terasi",
			Bio:      "Pemasok udang vaname pantura, ikan bandeng segar, cumi, telur bebek Indramayu-Cirebon, serta terasi udang rebon asli Cirebon.",
			AvatarURL: "/images/hasil-laut.webp",
		},
		{
			ID: "frm_pgd_001", Name: "Koperasi Nelayan Pangandaran", Email: "pangandaran@perikanan.agrilink.id", Phone: "081234564009",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Pangandaran", Regency: "Kabupaten Pangandaran", Lat: -7.6840, Lng: 108.6500,
			ResponseTime: "Rata-rata balas 20 menit", HarvestWindow: "Tangkap harian & packing es kering pagi",
			Facility: "Gudang pendingin laut & pengeringan higienis jambal roti",
			Bio:      "Koperasi nelayan selatan Jawa Barat memasok ikan kembung segar, cumi laut, ikan asin jambal roti super, dan santan kelapa segar.",
			AvatarURL: "/images/hasil-laut.webp",
		},
		{
			ID: "frm_cjr_002", Name: "Gapoktan Pandan Wangi Cianjur", Email: "pandanwangi@petani.agrilink.id", Phone: "081234564010",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Warungkondang", Regency: "Kabupaten Cianjur", Lat: -6.8630, Lng: 107.1050,
			ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "Giling baru & panen gula aren mingguan",
			Facility: "Rice milling unit modern & gudang beras bersih",
			Bio:      "Lumbung beras premium Pandan Wangi asli Cianjur, beras merah organik, ketan putih, serta gula aren cetak murni tanpa campuran.",
			AvatarURL: "/images/beras-pangan.webp",
		},
		{
			ID: "frm_skb_001", Name: "Koperasi Rempah & Aren Sukabumi", Email: "sukabumi@petani.agrilink.id", Phone: "081234564011",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Cikidang", Regency: "Kabupaten Sukabumi", Lat: -6.8850, Lng: 106.6450,
			ResponseTime: "Rata-rata balas 20 menit", HarvestWindow: "Panen rimpang, rempah kering & sadap aren harian",
			Facility: "Solar dryer rempah higienis & gudang kering berventilasi",
			Bio:      "Sentra rempah lengkap Jawa Barat: lengkuas, kencur, serai, daun jeruk, cengkeh, pala, lada putih, kayu manis, gula aren, dan madu hutan.",
			AvatarURL: "/images/bumbu-daun.webp",
		},
		{
			ID: "frm_mjl_001", Name: "Sentra Bawang & Kacang Majalengka", Email: "majalengka@petani.agrilink.id", Phone: "081234564012",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Maja", Regency: "Kabupaten Majalengka", Lat: -6.8870, Lng: 108.3050,
			ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "Panen & jemur kering askip terjadwal",
			Facility: "Lantai jemur kaca & sortir kadar air kacang-kacangan",
			Bio:      "Sentra bawang merah Maja, bawang putih dataran tinggi, kedelai bahan tahu-tempe, kacang tanah kupas, kacang hijau, dan kemiri kupas.",
			AvatarURL: "/images/kacang-biji.webp",
		},
		{
			ID: "frm_cwd_001", Name: "Kebun Stroberi & Jamur Ciwidey", Email: "ciwidey@petani.agrilink.id", Phone: "081234564013",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Rancabali", Regency: "Kabupaten Bandung", Lat: -7.1450, Lng: 107.3720,
			ResponseTime: "Rata-rata balas 15 menit", HarvestWindow: "Petik subuh jam 04.30 - 06.30 WIB",
			Facility: "Kumbung jamur steril, greenhouse hidroponik, & ruang dingin",
			Bio:      "Kebun dataran tinggi Bandung Selatan pemasok stroberi Ciwidey, jamur tiram putih, brokoli, buncis, pakcoy, selada, dan bumbu daun segar.",
			AvatarURL: "/images/jamur-segar.webp",
		},
		{
			ID: "frm_krw_002", Name: "Koperasi Jamur & Olahan Karawang", Email: "jamurkarawang@produsen.agrilink.id", Phone: "081234564014",
			PasswordHash: pwHash, Role: model.RoleFarmer, District: "Rengasdengklok", Regency: "Kabupaten Karawang", Lat: -6.1620, Lng: 107.2950,
			ResponseTime: "Rata-rata balas 20 menit", HarvestWindow: "Panen kumbung pagi & produksi olahan harian",
			Facility: "Kumbung jamur merang terkontrol & rumah pengeringan kerupuk",
			Bio:      "Pemasok jamur merang Karawang, jamur kuping, tepung tapioka/aci, asam jawa, dan kerupuk ikan mentah untuk katering & rumah makan.",
			AvatarURL: "/images/olahan-dapur.webp",
		},
	}
}

// expandedSeedCommodities returns 78 new kitchen-supply commodities across 20 categories
// (combined with the 27 existing non-tobacco commodities in seed.go = 105 total commodities).
func expandedSeedCommodities() []model.Commodity {
	return []model.Commodity{
		// 1. PANGAN (additional 3 -> total 5)
		{ID: "cmd_29", Slug: "beras_pandan_wangi", DisplayName: "Beras Pandan Wangi Cianjur", ShortName: "Beras Pandan Wangi", Category: model.CategoryPangan, ImageURL: "/images/beras-pangan.webp", ShelfLifeRoomTemp: 60, ShelfLifeVentilatedShade: 90, ShelfLifeColdStorage: 150},
		{ID: "cmd_30", Slug: "beras_merah_organik", DisplayName: "Beras Merah Organik Jabar", ShortName: "Beras Merah", Category: model.CategoryPangan, ImageURL: "/images/beras-pangan.webp", ShelfLifeRoomTemp: 60, ShelfLifeVentilatedShade: 90, ShelfLifeColdStorage: 150},
		{ID: "cmd_31", Slug: "beras_ketan_putih", DisplayName: "Beras Ketan Putih Cianjur", ShortName: "Beras Ketan", Category: model.CategoryPangan, ImageURL: "/images/beras-pangan.webp", ShelfLifeRoomTemp: 60, ShelfLifeVentilatedShade: 120, ShelfLifeColdStorage: 180},

		// 2. PALAWIJA (additional 2 -> total 4)
		{ID: "cmd_32", Slug: "singkong_manggu", DisplayName: "Singkong Manggu Segar", ShortName: "Singkong", Category: model.CategoryPalawija, ImageURL: "/images/ubi-cilembu.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 10, ShelfLifeColdStorage: 21},
		{ID: "cmd_33", Slug: "talas_bogor", DisplayName: "Talas Bogor Mentega", ShortName: "Talas Bogor", Category: model.CategoryPalawija, ImageURL: "/images/ubi-cilembu.webp", ShelfLifeRoomTemp: 7, ShelfLifeVentilatedShade: 14, ShelfLifeColdStorage: 25},

		// 3. KACANG_BIJI (4)
		{ID: "cmd_34", Slug: "kedelai_lokal", DisplayName: "Kedelai Kuning Lokal Jabar", ShortName: "Kedelai", Category: model.CategoryKacangBiji, ImageURL: "/images/kedelai-kuning.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 150, ShelfLifeColdStorage: 240},
		{ID: "cmd_35", Slug: "kacang_tanah", DisplayName: "Kacang Tanah Kupas Majalengka", ShortName: "Kacang Tanah", Category: model.CategoryKacangBiji, ImageURL: "/images/kacang-tanah.webp", ShelfLifeRoomTemp: 60, ShelfLifeVentilatedShade: 120, ShelfLifeColdStorage: 180},
		{ID: "cmd_36", Slug: "kacang_hijau", DisplayName: "Kacang Hijau Kupas & Utuh", ShortName: "Kacang Hijau", Category: model.CategoryKacangBiji, ImageURL: "/images/kacang-biji.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 150, ShelfLifeColdStorage: 240},
		{ID: "cmd_37", Slug: "kemiri_kupas", DisplayName: "Kemiri Kupas Utuh Grade A", ShortName: "Kemiri", Category: model.CategoryKacangBiji, ImageURL: "/images/kemiri-kupas.webp", ShelfLifeRoomTemp: 60, ShelfLifeVentilatedShade: 120, ShelfLifeColdStorage: 180},

		// 4. CABAI (additional 2 -> total 5)
		{ID: "cmd_38", Slug: "cabai_rawit_hijau", DisplayName: "Cabai Rawit Hijau Lalap", ShortName: "Rawit Hijau", Category: model.CategoryCabai, ImageURL: "/images/cabai-rawit-merah.webp", ShelfLifeRoomTemp: 4, ShelfLifeVentilatedShade: 7, ShelfLifeColdStorage: 12},
		{ID: "cmd_39", Slug: "cabai_hijau_besar", DisplayName: "Cabai Hijau Besar Lembang", ShortName: "Cabai Hijau", Category: model.CategoryCabai, ImageURL: "/images/chili-harvest.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 8, ShelfLifeColdStorage: 12},

		// 5. SAYUR_DAUN (additional 4 -> total 7)
		{ID: "cmd_40", Slug: "pakcoy_lembang", DisplayName: "Pakcoy Hidroponik Lembang", ShortName: "Pakcoy", Category: model.CategorySayurDaun, ImageURL: "/images/sawi-petsai.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 5, ShelfLifeColdStorage: 10},
		{ID: "cmd_41", Slug: "bayam_hijau", DisplayName: "Bayam Hijau Segar Petik Pagi", ShortName: "Bayam Hijau", Category: model.CategorySayurDaun, ImageURL: "/images/kubis-hijau.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 4, ShelfLifeColdStorage: 7},
		{ID: "cmd_42", Slug: "kangkung_segar", DisplayName: "Kangkung Akar Segar Bogor", ShortName: "Kangkung", Category: model.CategorySayurDaun, ImageURL: "/images/kubis-hijau.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 4, ShelfLifeColdStorage: 7},
		{ID: "cmd_43", Slug: "selada_lembang", DisplayName: "Selada Keriting Lembang", ShortName: "Selada", Category: model.CategorySayurDaun, ImageURL: "/images/sawi-petsai.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 5, ShelfLifeColdStorage: 10},

		// 6. SAYUR (additional 5 -> total 8)
		{ID: "cmd_44", Slug: "buncis_lembang", DisplayName: "Buncis Baby Lembang Grade A", ShortName: "Buncis", Category: model.CategorySayur, ImageURL: "/images/ketimun-segar.webp", ShelfLifeRoomTemp: 4, ShelfLifeVentilatedShade: 7, ShelfLifeColdStorage: 12},
		{ID: "cmd_45", Slug: "kacang_panjang", DisplayName: "Kacang Panjang Segar Jabar", ShortName: "Kacang Panjang", Category: model.CategorySayur, ImageURL: "/images/ketimun-segar.webp", ShelfLifeRoomTemp: 3, ShelfLifeVentilatedShade: 6, ShelfLifeColdStorage: 10},
		{ID: "cmd_46", Slug: "terong_ungu", DisplayName: "Terong Ungu Segar Garut", ShortName: "Terong Ungu", Category: model.CategorySayur, ImageURL: "/images/tomat-merah.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 9, ShelfLifeColdStorage: 14},
		{ID: "cmd_47", Slug: "labu_siam", DisplayName: "Labu Siam Muda Lembang", ShortName: "Labu Siam", Category: model.CategorySayur, ImageURL: "/images/ketimun-segar.webp", ShelfLifeRoomTemp: 7, ShelfLifeVentilatedShade: 14, ShelfLifeColdStorage: 21},
		{ID: "cmd_48", Slug: "brokoli_lembang", DisplayName: "Brokoli Hijau Ciwidey & Lembang", ShortName: "Brokoli", Category: model.CategorySayur, ImageURL: "/images/kubis-hijau.webp", ShelfLifeRoomTemp: 3, ShelfLifeVentilatedShade: 6, ShelfLifeColdStorage: 12},

		// 7. UMBI (additional 2 -> total 4)
		{ID: "cmd_49", Slug: "bawang_putih", DisplayName: "Bawang Putih Kating & Honan", ShortName: "Bawang Putih", Category: model.CategoryUmbi, ImageURL: "/images/bawang-merah.webp", ShelfLifeRoomTemp: 30, ShelfLifeVentilatedShade: 60, ShelfLifeColdStorage: 90},
		{ID: "cmd_50", Slug: "bawang_bombay", DisplayName: "Bawang Bombay Ukuran Besar", ShortName: "Bawang Bombay", Category: model.CategoryUmbi, ImageURL: "/images/bawang-merah.webp", ShelfLifeRoomTemp: 21, ShelfLifeVentilatedShade: 45, ShelfLifeColdStorage: 75},

		// 8. REMPAH (additional 6 -> total 8)
		{ID: "cmd_51", Slug: "lengkuas_segar", DisplayName: "Lengkuas / Laja Segar Sukabumi", ShortName: "Lengkuas", Category: model.CategoryRempah, ImageURL: "/images/jahe-rempah.webp", ShelfLifeRoomTemp: 14, ShelfLifeVentilatedShade: 28, ShelfLifeColdStorage: 45},
		{ID: "cmd_52", Slug: "kencur_segar", DisplayName: "Kencur / Cikur Wangi Jabar", ShortName: "Kencur", Category: model.CategoryRempah, ImageURL: "/images/kunyit-rempah.webp", ShelfLifeRoomTemp: 14, ShelfLifeVentilatedShade: 28, ShelfLifeColdStorage: 45},
		{ID: "cmd_53", Slug: "lada_putih", DisplayName: "Lada Putih Butir Murni", ShortName: "Lada Putih", Category: model.CategoryRempah, ImageURL: "/images/jahe-rempah.webp", ShelfLifeRoomTemp: 120, ShelfLifeVentilatedShade: 180, ShelfLifeColdStorage: 365},
		{ID: "cmd_54", Slug: "cengkeh_kering", DisplayName: "Cengkeh Kering Priangan", ShortName: "Cengkeh", Category: model.CategoryRempah, ImageURL: "/images/jahe-rempah.webp", ShelfLifeRoomTemp: 120, ShelfLifeVentilatedShade: 180, ShelfLifeColdStorage: 365},
		{ID: "cmd_55", Slug: "pala_utuh", DisplayName: "Biji Pala Utuh Sukabumi", ShortName: "Biji Pala", Category: model.CategoryRempah, ImageURL: "/images/kunyit-rempah.webp", ShelfLifeRoomTemp: 120, ShelfLifeVentilatedShade: 180, ShelfLifeColdStorage: 365},
		{ID: "cmd_56", Slug: "kayu_manis", DisplayName: "Kayu Manis Batang Kering", ShortName: "Kayu Manis", Category: model.CategoryRempah, ImageURL: "/images/jahe-rempah.webp", ShelfLifeRoomTemp: 180, ShelfLifeVentilatedShade: 270, ShelfLifeColdStorage: 365},

		// 9. BUMBU_DAUN (6)
		{ID: "cmd_57", Slug: "serai_segar", DisplayName: "Serai / Sereh Wangi Batang", ShortName: "Serai", Category: model.CategoryBumbuDaun, ImageURL: "/images/serai-segar.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 10, ShelfLifeColdStorage: 18},
		{ID: "cmd_58", Slug: "daun_jeruk_purut", DisplayName: "Daun Jeruk Purut Segar", ShortName: "Daun Jeruk", Category: model.CategoryBumbuDaun, ImageURL: "/images/daun-jeruk-purut.webp", ShelfLifeRoomTemp: 4, ShelfLifeVentilatedShade: 8, ShelfLifeColdStorage: 16},
		{ID: "cmd_59", Slug: "daun_salam", DisplayName: "Daun Salam Segar Ikat", ShortName: "Daun Salam", Category: model.CategoryBumbuDaun, ImageURL: "/images/bumbu-daun.webp", ShelfLifeRoomTemp: 4, ShelfLifeVentilatedShade: 9, ShelfLifeColdStorage: 18},
		{ID: "cmd_60", Slug: "daun_kemangi", DisplayName: "Daun Kemangi / Surawung Lalap", ShortName: "Kemangi", Category: model.CategoryBumbuDaun, ImageURL: "/images/kemangi-seledri.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 4, ShelfLifeColdStorage: 7},
		{ID: "cmd_61", Slug: "daun_pandan", DisplayName: "Daun Pandan Wangi Segar", ShortName: "Daun Pandan", Category: model.CategoryBumbuDaun, ImageURL: "/images/bumbu-daun.webp", ShelfLifeRoomTemp: 4, ShelfLifeVentilatedShade: 8, ShelfLifeColdStorage: 14},
		{ID: "cmd_62", Slug: "seledri_lembang", DisplayName: "Daun Seledri Lembang Segar", ShortName: "Seledri", Category: model.CategoryBumbuDaun, ImageURL: "/images/kemangi-seledri.webp", ShelfLifeRoomTemp: 3, ShelfLifeVentilatedShade: 6, ShelfLifeColdStorage: 12},

		// 10. JAMUR (4)
		{ID: "cmd_63", Slug: "jamur_tiram_lembang", DisplayName: "Jamur Tiram Putih Lembang", ShortName: "Jamur Tiram", Category: model.CategoryJamur, ImageURL: "/images/jamur-tiram.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 4, ShelfLifeColdStorage: 8},
		{ID: "cmd_64", Slug: "jamur_kuping", DisplayName: "Jamur Kuping Hitam Segar", ShortName: "Jamur Kuping", Category: model.CategoryJamur, ImageURL: "/images/jamur-kuping.webp", ShelfLifeRoomTemp: 3, ShelfLifeVentilatedShade: 6, ShelfLifeColdStorage: 12},
		{ID: "cmd_65", Slug: "jamur_merang_karawang", DisplayName: "Jamur Merang Segar Karawang", ShortName: "Jamur Merang", Category: model.CategoryJamur, ImageURL: "/images/jamur-merang.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 3, ShelfLifeColdStorage: 7},
		{ID: "cmd_66", Slug: "jamur_kancing", DisplayName: "Jamur Kancing / Champignon", ShortName: "Jamur Kancing", Category: model.CategoryJamur, ImageURL: "/images/jamur-segar.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 4, ShelfLifeColdStorage: 8},

		// 11. BUAH (additional 3 -> total 6)
		{ID: "cmd_67", Slug: "pisang_kepok", DisplayName: "Pisang Kepok Kuning Cianjur", ShortName: "Pisang Kepok", Category: model.CategoryBuah, ImageURL: "/images/pisang-ambon.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 9, ShelfLifeColdStorage: 14},
		{ID: "cmd_68", Slug: "jeruk_nipis", DisplayName: "Jeruk Nipis & Limau Sambal", ShortName: "Jeruk Nipis", Category: model.CategoryBuah, ImageURL: "/images/jeruk-siam.webp", ShelfLifeRoomTemp: 7, ShelfLifeVentilatedShade: 14, ShelfLifeColdStorage: 28},
		{ID: "cmd_69", Slug: "nanas_subang", DisplayName: "Nanas Madu Subang Manis", ShortName: "Nanas Subang", Category: model.CategoryBuah, ImageURL: "/images/pepaya-segar.webp", ShelfLifeRoomTemp: 5, ShelfLifeVentilatedShade: 10, ShelfLifeColdStorage: 16},

		// 12. BUAH_MUSIM (additional 2 -> total 5)
		{ID: "cmd_70", Slug: "stroberi_ciwidey", DisplayName: "Stroberi Segar Ciwidey Grade A", ShortName: "Stroberi Ciwidey", Category: model.CategoryBuahMusim, ImageURL: "/images/manggis-jabar.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 3, ShelfLifeColdStorage: 7},
		{ID: "cmd_71", Slug: "salak_lokal", DisplayName: "Salak Manis Tasikmalaya", ShortName: "Salak", Category: model.CategoryBuahMusim, ImageURL: "/images/mangga-gedong.webp", ShelfLifeRoomTemp: 7, ShelfLifeVentilatedShade: 12, ShelfLifeColdStorage: 20},

		// 13. DAGING_UNGGAS (5)
		{ID: "cmd_72", Slug: "daging_sapi_lokal", DisplayName: "Daging Sapi Lokal Segar (Paha/Rendang)", ShortName: "Daging Sapi", Category: model.CategoryDagingUnggas, ImageURL: "/images/daging-sapi.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 14},
		{ID: "cmd_73", Slug: "tetelan_sapi", DisplayName: "Tetelan & Sandung Lamur Sapi", ShortName: "Tetelan Sapi", Category: model.CategoryDagingUnggas, ImageURL: "/images/tetelan-sapi.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 14},
		{ID: "cmd_74", Slug: "ayam_broiler_karkas", DisplayName: "Ayam Broiler Karkas Bersih Halal", ShortName: "Ayam Broiler", Category: model.CategoryDagingUnggas, ImageURL: "/images/ayam-karkas.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 10},
		{ID: "cmd_75", Slug: "ayam_kampung", DisplayName: "Ayam Kampung Asli Karkas", ShortName: "Ayam Kampung", Category: model.CategoryDagingUnggas, ImageURL: "/images/ayam-karkas.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 10},
		{ID: "cmd_76", Slug: "daging_domba_garut", DisplayName: "Daging Domba Garut Segar", ShortName: "Daging Domba", Category: model.CategoryDagingUnggas, ImageURL: "/images/daging-unggas.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 14},

		// 14. TELUR_SUSU (4)
		{ID: "cmd_77", Slug: "telur_ayam_ras", DisplayName: "Telur Ayam Ras Segar Tray", ShortName: "Telur Ayam Ras", Category: model.CategoryTelurSusu, ImageURL: "/images/telur-ayam-ras.webp", ShelfLifeRoomTemp: 10, ShelfLifeVentilatedShade: 18, ShelfLifeColdStorage: 30},
		{ID: "cmd_78", Slug: "telur_ayam_kampung", DisplayName: "Telur Ayam Kampung Asli", ShortName: "Telur Kampung", Category: model.CategoryTelurSusu, ImageURL: "/images/telur-susu.webp", ShelfLifeRoomTemp: 10, ShelfLifeVentilatedShade: 18, ShelfLifeColdStorage: 30},
		{ID: "cmd_79", Slug: "telur_bebek_indramayu", DisplayName: "Telur Bebek Segar Indramayu", ShortName: "Telur Bebek", Category: model.CategoryTelurSusu, ImageURL: "/images/telur-bebek.webp", ShelfLifeRoomTemp: 12, ShelfLifeVentilatedShade: 21, ShelfLifeColdStorage: 35},
		{ID: "cmd_80", Slug: "susu_murni_pangalengan", DisplayName: "Susu Sapi Murni Pangalengan (Liter/Kg)", ShortName: "Susu Murni", Category: model.CategoryTelurSusu, ImageURL: "/images/susu-murni.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 7},

		// 15. IKAN_TAWAR (5)
		{ID: "cmd_81", Slug: "ikan_nila_cirata", DisplayName: "Ikan Nila Merah Segar Cirata", ShortName: "Ikan Nila", Category: model.CategoryIkanTawar, ImageURL: "/images/ikan-nila.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 10},
		{ID: "cmd_82", Slug: "ikan_mas_segar", DisplayName: "Ikan Mas Segar Cirata & Subang", ShortName: "Ikan Mas", Category: model.CategoryIkanTawar, ImageURL: "/images/ikan-tawar.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 10},
		{ID: "cmd_83", Slug: "ikan_lele_sangkuriang", DisplayName: "Ikan Lele Sangkuriang Konsumsi", ShortName: "Ikan Lele", Category: model.CategoryIkanTawar, ImageURL: "/images/ikan-lele.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 10},
		{ID: "cmd_84", Slug: "ikan_gurame", DisplayName: "Ikan Gurame Konsumsi Segar", ShortName: "Ikan Gurame", Category: model.CategoryIkanTawar, ImageURL: "/images/ikan-gurame.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 10},
		{ID: "cmd_85", Slug: "ikan_patin", DisplayName: "Ikan Patin Segar Cirata", ShortName: "Ikan Patin", Category: model.CategoryIkanTawar, ImageURL: "/images/ikan-tawar.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 10},

		// 16. HASIL_LAUT (5)
		{ID: "cmd_86", Slug: "udang_vaname_pantura", DisplayName: "Udang Vaname Segar Pantura", ShortName: "Udang Vaname", Category: model.CategoryHasilLaut, ImageURL: "/images/udang-vaname.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 14},
		{ID: "cmd_87", Slug: "ikan_bandeng", DisplayName: "Ikan Bandeng Tambak Cirebon", ShortName: "Ikan Bandeng", Category: model.CategoryHasilLaut, ImageURL: "/images/hasil-laut.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 12},
		{ID: "cmd_88", Slug: "ikan_kembung", DisplayName: "Ikan Kembung Segar Pangandaran", ShortName: "Ikan Kembung", Category: model.CategoryHasilLaut, ImageURL: "/images/ikan-kembung.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 12},
		{ID: "cmd_89", Slug: "cumi_segar", DisplayName: "Cumi-Cumi Segar Laut Jabar", ShortName: "Cumi Segar", Category: model.CategoryHasilLaut, ImageURL: "/images/cumi-segar.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 14},
		{ID: "cmd_90", Slug: "ikan_asin_jambal", DisplayName: "Ikan Asin Jambal Roti Pangandaran", ShortName: "Ikan Jambal", Category: model.CategoryHasilLaut, ImageURL: "/images/hasil-laut.webp", ShelfLifeRoomTemp: 30, ShelfLifeVentilatedShade: 60, ShelfLifeColdStorage: 120},

		// 17. TAHU_TEMPE (5)
		{ID: "cmd_91", Slug: "tahu_cibuntu_bandung", DisplayName: "Tahu Putih & Kuning Cibuntu Bandung", ShortName: "Tahu Cibuntu", Category: model.CategoryTahuTempe, ImageURL: "/images/tahu-cibuntu.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 3, ShelfLifeColdStorage: 7},
		{ID: "cmd_92", Slug: "tahu_sumedang_mentah", DisplayName: "Tahu Sumedang Mentah Siap Goreng", ShortName: "Tahu Sumedang", Category: model.CategoryTahuTempe, ImageURL: "/images/tahu-cibuntu.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 3, ShelfLifeColdStorage: 7},
		{ID: "cmd_93", Slug: "tempe_kedelai_lokal", DisplayName: "Tempe Kedelai Lokal Papan / Daun", ShortName: "Tempe Lokal", Category: model.CategoryTahuTempe, ImageURL: "/images/tempe-kedelai.webp", ShelfLifeRoomTemp: 3, ShelfLifeVentilatedShade: 4, ShelfLifeColdStorage: 8},
		{ID: "cmd_94", Slug: "oncom_bandung", DisplayName: "Oncom Merah & Hitam Bandung", ShortName: "Oncom Bandung", Category: model.CategoryTahuTempe, ImageURL: "/images/tahu-tempe.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 4, ShelfLifeColdStorage: 7},
		{ID: "cmd_95", Slug: "tauge_segar", DisplayName: "Tauge / Kecambah Kacang Hijau Segar", ShortName: "Tauge Segar", Category: model.CategoryTahuTempe, ImageURL: "/images/tauge-segar.webp", ShelfLifeRoomTemp: 2, ShelfLifeVentilatedShade: 3, ShelfLifeColdStorage: 6},

		// 18. OLAHAN_DAPUR (5)
		{ID: "cmd_96", Slug: "santan_kelapa_segar", DisplayName: "Santan Kelapa Kental Segar (Liter/Kg)", ShortName: "Santan Segar", Category: model.CategoryOlahanDapur, ImageURL: "/images/santan-kelapa.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 7},
		{ID: "cmd_97", Slug: "tepung_tapioka_garut", DisplayName: "Tepung Tapioka / Aci Kawung Garut", ShortName: "Tepung Tapioka", Category: model.CategoryOlahanDapur, ImageURL: "/images/olahan-dapur.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 150, ShelfLifeColdStorage: 240},
		{ID: "cmd_98", Slug: "asam_jawa", DisplayName: "Asam Jawa Tanpa Biji Curah", ShortName: "Asam Jawa", Category: model.CategoryOlahanDapur, ImageURL: "/images/asam-jawa.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 150, ShelfLifeColdStorage: 240},
		{ID: "cmd_99", Slug: "terasi_udang_cirebon", DisplayName: "Terasi Udang Rebon Asli Cirebon", ShortName: "Terasi Cirebon", Category: model.CategoryOlahanDapur, ImageURL: "/images/terasi-cirebon.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 150, ShelfLifeColdStorage: 240},
		{ID: "cmd_100", Slug: "kerupuk_mentah_ikan", DisplayName: "Kerupuk Ikan & Udang Mentah Siap Goreng", ShortName: "Kerupuk Mentah", Category: model.CategoryOlahanDapur, ImageURL: "/images/olahan-dapur.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 150, ShelfLifeColdStorage: 240},

		// 19. KELAPA_GULA (additional 4 -> total 6)
		{ID: "cmd_101", Slug: "kelapa_parut_segar", DisplayName: "Kelapa Parut Segar Siap Peras", ShortName: "Kelapa Parut", Category: model.CategoryKelapaGula, ImageURL: "/images/kelapa-jabar.webp", ShelfLifeRoomTemp: 1, ShelfLifeVentilatedShade: 2, ShelfLifeColdStorage: 7},
		{ID: "cmd_102", Slug: "gula_aren_cianjur", DisplayName: "Gula Aren / Kawung Murni Cianjur", ShortName: "Gula Aren", Category: model.CategoryKelapaGula, ImageURL: "/images/olahan-dapur.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 150, ShelfLifeColdStorage: 240},
		{ID: "cmd_103", Slug: "gula_merah_kelapa", DisplayName: "Gula Merah Kelapa Cetak Sukabumi", ShortName: "Gula Merah", Category: model.CategoryKelapaGula, ImageURL: "/images/olahan-dapur.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 150, ShelfLifeColdStorage: 240},
		{ID: "cmd_104", Slug: "madu_hutan_priangan", DisplayName: "Madu Hutan Murni Priangan", ShortName: "Madu Hutan", Category: model.CategoryKelapaGula, ImageURL: "/images/olahan-dapur.webp", ShelfLifeRoomTemp: 180, ShelfLifeVentilatedShade: 365, ShelfLifeColdStorage: 365},

		// 20. KOPI_TEH (additional 2 -> total 4)
		{ID: "cmd_105", Slug: "kopi_robusta_jabar", DisplayName: "Kopi Robusta Puntang & Gunung Halu", ShortName: "Kopi Robusta", Category: model.CategoryKopiTeh, ImageURL: "/images/kopi-arabika.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 180, ShelfLifeColdStorage: 270},
		{ID: "cmd_106", Slug: "kakao_priangan", DisplayName: "Biji Kakao Fermentasi Priangan", ShortName: "Kakao Priangan", Category: model.CategoryKopiTeh, ImageURL: "/images/kopi-arabika.webp", ShelfLifeRoomTemp: 90, ShelfLifeVentilatedShade: 180, ShelfLifeColdStorage: 270},
	}
}

type expandedPriceSpec struct {
	slug     string
	name     string
	producer int64
	consumer int64
	anomaly  string
	idx      float64
}

func expandedMarketPrices(now time.Time) []model.MarketPrice {
	const src = "API Harga Pangan Bapanas & Kurasi SILINDA Jabar"
	today := wibToday(now)
	updatedAt := now.UTC()

	specs := []expandedPriceSpec{
		// Pangan & Palawija & Kacang
		{"beras_pandan_wangi", "Beras Pandan Wangi Cianjur", 15500, 18500, "NORMAL", 1.2},
		{"beras_merah_organik", "Beras Merah Organik Jabar", 17000, 22000, "NORMAL", 0.9},
		{"beras_ketan_putih", "Beras Ketan Putih Cianjur", 16000, 20000, "NORMAL", 1.1},
		{"singkong_manggu", "Singkong Manggu Segar", 4200, 6500, "NORMAL", 0.7},
		{"talas_bogor", "Talas Bogor Mentega", 9500, 14000, "NORMAL", 1.0},
		{"kedelai_lokal", "Kedelai Kuning Lokal Jabar", 11200, 14500, "NORMAL", 1.4},
		{"kacang_tanah", "Kacang Tanah Kupas Majalengka", 26500, 33000, "NORMAL", 1.6},
		{"kacang_hijau", "Kacang Hijau Kupas & Utuh", 22000, 28000, "NORMAL", 1.3},
		{"kemiri_kupas", "Kemiri Kupas Utuh Grade A", 44000, 56000, "NORMAL", 2.0},
		// Cabai, Sayur Daun, Sayur Buah, Umbi
		{"cabai_rawit_hijau", "Cabai Rawit Hijau Lalap", 26000, 34000, "NORMAL", 2.2},
		{"cabai_hijau_besar", "Cabai Hijau Besar Lembang", 17500, 24000, "NORMAL", 1.8},
		{"pakcoy_lembang", "Pakcoy Hidroponik Lembang", 9500, 14000, "NORMAL", 1.1},
		{"bayam_hijau", "Bayam Hijau Segar Petik Pagi", 7500, 11500, "NORMAL", 0.9},
		{"kangkung_segar", "Kangkung Akar Segar Bogor", 6800, 10500, "NORMAL", 0.8},
		{"selada_lembang", "Selada Keriting Lembang", 13000, 19000, "NORMAL", 1.4},
		{"buncis_lembang", "Buncis Baby Lembang Grade A", 12000, 17500, "NORMAL", 1.3},
		{"kacang_panjang", "Kacang Panjang Segar Jabar", 10500, 15000, "NORMAL", 1.1},
		{"terong_ungu", "Terong Ungu Segar Garut", 8000, 12500, "NORMAL", 1.0},
		{"labu_siam", "Labu Siam Muda Lembang", 6000, 9500, "NORMAL", 0.8},
		{"brokoli_lembang", "Brokoli Hijau Ciwidey & Lembang", 18500, 26000, "NORMAL", 1.9},
		{"bawang_putih", "Bawang Putih Kating & Honan", 33000, 42000, "NORMAL", 2.4},
		{"bawang_bombay", "Bawang Bombay Ukuran Besar", 26000, 35000, "NORMAL", 1.7},
		// Rempah, Bumbu Daun, Jamur
		{"lengkuas_segar", "Lengkuas / Laja Segar Sukabumi", 11000, 16500, "NORMAL", 1.0},
		{"kencur_segar", "Kencur / Cikur Wangi Jabar", 28000, 38000, "NORMAL", 1.6},
		{"lada_putih", "Lada Putih Butir Murni", 125000, 155000, "NORMAL", 2.1},
		{"cengkeh_kering", "Cengkeh Kering Priangan", 118000, 148000, "NORMAL", 1.8},
		{"pala_utuh", "Biji Pala Utuh Sukabumi", 92000, 118000, "NORMAL", 1.5},
		{"kayu_manis", "Kayu Manis Batang Kering", 64000, 84000, "NORMAL", 1.2},
		{"serai_segar", "Serai / Sereh Wangi Batang", 8500, 13000, "NORMAL", 0.9},
		{"daun_jeruk_purut", "Daun Jeruk Purut Segar", 24000, 35000, "NORMAL", 1.4},
		{"daun_salam", "Daun Salam Segar Ikat", 12000, 18000, "NORMAL", 0.8},
		{"daun_kemangi", "Daun Kemangi / Surawung Lalap", 16000, 24000, "NORMAL", 1.2},
		{"daun_pandan", "Daun Pandan Wangi Segar", 11000, 16500, "NORMAL", 0.8},
		{"seledri_lembang", "Daun Seledri Lembang Segar", 18000, 26000, "NORMAL", 1.5},
		{"jamur_tiram_lembang", "Jamur Tiram Putih Lembang", 16500, 23000, "NORMAL", 1.2},
		{"jamur_kuping", "Jamur Kuping Hitam Segar", 22000, 30000, "NORMAL", 1.3},
		{"jamur_merang_karawang", "Jamur Merang Segar Karawang", 32000, 42000, "NORMAL", 1.7},
		{"jamur_kancing", "Jamur Kancing / Champignon", 36000, 48000, "NORMAL", 1.6},
		// Buah
		{"pisang_kepok", "Pisang Kepok Kuning Cianjur", 10500, 15000, "NORMAL", 1.0},
		{"jeruk_nipis", "Jeruk Nipis & Limau Sambal", 15000, 22000, "NORMAL", 1.4},
		{"nanas_subang", "Nanas Madu Subang Manis", 9000, 14000, "NORMAL", 1.0},
		{"stroberi_ciwidey", "Stroberi Segar Ciwidey Grade A", 42000, 58000, "NORMAL", 2.0},
		{"salak_lokal", "Salak Manis Tasikmalaya", 11500, 16500, "NORMAL", 1.1},
		// Daging, Unggas, Telur, Susu
		{"daging_sapi_lokal", "Daging Sapi Lokal Segar (Paha/Rendang)", 118000, 138000, "NORMAL", 2.3},
		{"tetelan_sapi", "Tetelan & Sandung Lamur Sapi", 74000, 92000, "NORMAL", 1.8},
		{"ayam_broiler_karkas", "Ayam Broiler Karkas Bersih Halal", 32500, 39500, "NORMAL", 1.9},
		{"ayam_kampung", "Ayam Kampung Asli Karkas", 64000, 78000, "NORMAL", 1.6},
		{"daging_domba_garut", "Daging Domba Garut Segar", 122000, 145000, "NORMAL", 2.1},
		{"telur_ayam_ras", "Telur Ayam Ras Segar Tray", 26500, 31500, "NORMAL", 1.7},
		{"telur_ayam_kampung", "Telur Ayam Kampung Asli", 46000, 56000, "NORMAL", 1.5},
		{"telur_bebek_indramayu", "Telur Bebek Segar Indramayu", 34000, 42000, "NORMAL", 1.4},
		{"susu_murni_pangalengan", "Susu Sapi Murni Pangalengan (Liter/Kg)", 10500, 15000, "NORMAL", 0.9},
		// Ikan Tawar & Hasil Laut
		{"ikan_nila_cirata", "Ikan Nila Merah Segar Cirata", 27500, 36000, "NORMAL", 1.4},
		{"ikan_mas_segar", "Ikan Mas Segar Cirata & Subang", 29000, 38000, "NORMAL", 1.5},
		{"ikan_lele_sangkuriang", "Ikan Lele Sangkuriang Konsumsi", 21500, 28000, "NORMAL", 1.2},
		{"ikan_gurame", "Ikan Gurame Konsumsi Segar", 44000, 56000, "NORMAL", 1.6},
		{"ikan_patin", "Ikan Patin Segar Cirata", 23000, 30000, "NORMAL", 1.1},
		{"udang_vaname_pantura", "Udang Vaname Segar Pantura", 68000, 86000, "NORMAL", 2.0},
		{"ikan_bandeng", "Ikan Bandeng Tambak Cirebon", 28000, 36000, "NORMAL", 1.3},
		{"ikan_kembung", "Ikan Kembung Segar Pangandaran", 34000, 44000, "NORMAL", 1.7},
		{"cumi_segar", "Cumi-Cumi Segar Laut Jabar", 64000, 82000, "NORMAL", 2.2},
		{"ikan_asin_jambal", "Ikan Asin Jambal Roti Pangandaran", 86000, 112000, "NORMAL", 1.5},
		// Tahu, Tempe, Olahan Dapur, Kelapa/Gula, Kopi/Kakao
		{"tahu_cibuntu_bandung", "Tahu Putih & Kuning Cibuntu Bandung", 13500, 18500, "NORMAL", 0.8},
		{"tahu_sumedang_mentah", "Tahu Sumedang Mentah Siap Goreng", 14500, 19500, "NORMAL", 0.9},
		{"tempe_kedelai_lokal", "Tempe Kedelai Lokal Papan / Daun", 15000, 20500, "NORMAL", 1.0},
		{"oncom_bandung", "Oncom Merah & Hitam Bandung", 12000, 17000, "NORMAL", 0.8},
		{"tauge_segar", "Tauge / Kecambah Kacang Hijau Segar", 10500, 15000, "NORMAL", 0.9},
		{"santan_kelapa_segar", "Santan Kelapa Kental Segar (Liter/Kg)", 19000, 26000, "NORMAL", 1.3},
		{"tepung_tapioka_garut", "Tepung Tapioka / Aci Kawung Garut", 13500, 18000, "NORMAL", 0.9},
		{"asam_jawa", "Asam Jawa Tanpa Biji Curah", 24000, 33000, "NORMAL", 1.1},
		{"terasi_udang_cirebon", "Terasi Udang Rebon Asli Cirebon", 52000, 68000, "NORMAL", 1.3},
		{"kerupuk_mentah_ikan", "Kerupuk Ikan & Udang Mentah Siap Goreng", 26000, 35000, "NORMAL", 1.0},
		{"kelapa_parut_segar", "Kelapa Parut Segar Siap Peras", 11500, 16000, "NORMAL", 0.9},
		{"gula_aren_cianjur", "Gula Aren / Kawung Murni Cianjur", 26000, 35000, "NORMAL", 1.4},
		{"gula_merah_kelapa", "Gula Merah Kelapa Cetak Sukabumi", 19500, 26000, "NORMAL", 1.1},
		{"madu_hutan_priangan", "Madu Hutan Murni Priangan", 95000, 130000, "NORMAL", 1.2},
		{"kopi_robusta_jabar", "Kopi Robusta Puntang & Gunung Halu", 54000, 72000, "NORMAL", 1.5},
		{"kakao_priangan", "Biji Kakao Fermentasi Priangan", 58000, 76000, "NORMAL", 1.8},
	}

	// Build 7-day rolling snapshots for each new commodity so price charts & trend lines work everywhere.
	multipliers := []float64{0.97, 0.978, 0.985, 0.99, 0.994, 0.998, 1.0}
	out := make([]model.MarketPrice, 0, len(specs)*7)
	for _, sp := range specs {
		for idx, mult := range multipliers {
			offset := idx - 6 // -6 .. 0 (today)
			id := fmt.Sprintf("mp_%s_jabar_d%d", sp.slug, 6-idx)
			if offset == 0 {
				id = fmt.Sprintf("mp_%s_jabar", sp.slug)
			}
			prod := int64(math.Round(float64(sp.producer)*mult/100)) * 100
			cons := int64(math.Round(float64(sp.consumer)*mult/100)) * 100
			if offset == 0 {
				prod = sp.producer
				cons = sp.consumer
			}
			out = append(out, model.MarketPrice{
				ID:                 id,
				Commodity:          sp.name,
				CommoditySlug:      sp.slug,
				Region:             "Jawa Barat",
				RegionSlug:         "jawa_barat",
				ProducerPricePerKg: prod,
				ConsumerPricePerKg: cons,
				AnomalyStatus:      sp.anomaly,
				AnomalyIndex:       sp.idx,
				Source:             src,
				PriceDate:          relDate(today, offset),
				CreatedAt:          updatedAt,
				UpdatedAt:          updatedAt,
			})
		}
	}
	return out
}

// expandedSeedStocks returns 116 varied active listings across all 20 kitchen-supply categories
// (multiple competing producers, grades, price tiers, stock volumes, and harvest dates for realistic B2B testing).
func expandedSeedStocks(today time.Time) []model.FarmerStock {
	type loc struct {
		district string
		regency  string
		lat      float64
		lng      float64
	}
	locs := map[string]loc{
		"frm_kbb_014": {"Lembang", "Kabupaten Bandung Barat", -6.8115, 107.6175},
		"frm_kbb_019": {"Lembang", "Kabupaten Bandung Barat", -6.8200, 107.6250},
		"frm_kbb_022": {"Parongpong", "Kabupaten Bandung Barat", -6.8050, 107.5850},
		"frm_kbb_025": {"Lembang", "Kabupaten Bandung Barat", -6.8150, 107.6100},
		"frm_kbb_031": {"Cisarua", "Kabupaten Bandung Barat", -6.8000, 107.5600},
		"frm_grt_008": {"Cisurupan", "Kabupaten Garut", -7.2850, 107.8250},
		"frm_bgr_001": {"Dramaga", "Kabupaten Bogor", -6.5569, 106.7314},
		"frm_bgr_002": {"Dramaga", "Kabupaten Bogor", -6.5620, 106.7380},
		"frm_bgr_003": {"Ciawi", "Kabupaten Bogor", -6.6562, 106.8505},
		"frm_bgr_004": {"Cariu", "Kabupaten Bogor", -6.5060, 107.1290},
		"frm_krw_001": {"Telagasari", "Kabupaten Karawang", -6.3220, 107.4190},
		"frm_cjr_001": {"Cugenang", "Kabupaten Cianjur", -6.8030, 107.0940},
		"frm_idm_001": {"Jatibarang", "Kabupaten Indramayu", -6.4730, 108.3080},
		"frm_tsm_001": {"Pangalengan", "Kabupaten Bandung", -7.1750, 107.5680},
		"frm_cib_001": {"Babakan Ciparay", "Kota Bandung", -6.9255, 107.5795},
		"frm_smd_001": {"Sumedang Utara", "Kabupaten Sumedang", -6.8380, 107.9210},
		"frm_pgl_001": {"Pangalengan", "Kabupaten Bandung", -7.1790, 107.5710},
		"frm_cms_001": {"Cijeungjing", "Kabupaten Ciamis", -7.3310, 108.3890},
		"frm_grt_009": {"Tarogong Kaler", "Kabupaten Garut", -7.1920, 107.8820},
		"frm_pwk_001": {"Plered", "Kabupaten Purwakarta", -6.6980, 107.3670},
		"frm_sbg_001": {"Pagaden", "Kabupaten Subang", -6.4530, 107.8010},
		"frm_crb_001": {"Gebang", "Kabupaten Cirebon", -6.8260, 108.7350},
		"frm_pgd_001": {"Pangandaran", "Kabupaten Pangandaran", -7.6840, 108.6500},
		"frm_cjr_002": {"Warungkondang", "Kabupaten Cianjur", -6.8630, 107.1050},
		"frm_skb_001": {"Cikidang", "Kabupaten Sukabumi", -6.8850, 106.6450},
		"frm_mjl_001": {"Maja", "Kabupaten Majalengka", -6.8870, 108.3050},
		"frm_cwd_001": {"Rancabali", "Kabupaten Bandung", -7.1450, 107.3720},
		"frm_krw_002": {"Rengasdengklok", "Kabupaten Karawang", -6.1620, 107.2950},
	}

	mk := func(id, farmerID, commodity, slug, title string, price int64, minOrd, vol float64, dayOff int, storage, grade string, shelf int, img, desc string) model.FarmerStock {
		l := locs[farmerID]
		return model.FarmerStock{
			ID: id, FarmerID: farmerID, Commodity: commodity, CommoditySlug: slug,
			Title: title, PricePerKg: price, MinOrderKg: minOrd, Description: desc, ImageURL: img,
			EstimatedVolumeKg: vol, AllocatedVolumeKg: 0, AvailableVolumeKg: vol,
			HarvestDate: relDate(today, dayOff), StorageMethod: storage, QualityGrade: grade,
			BaseShelfLifeDays: shelf, District: l.district, Regency: l.regency, Lat: l.lat, Lng: l.lng,
			PoolStatus: model.PoolStatusActive,
		}
	}

	return []model.FarmerStock{
		// --- 1. PANGAN (Beras & Gabah: kompetisi multi-petani!) ---
		mk("stk_exp_001", "frm_cjr_002", "Beras Pandan Wangi Cianjur", "beras_pandan_wangi", "Beras Pandan Wangi Asli Cianjur", 15200, 25, 1400, 0, model.StorageVentilatedShade, model.GradeA, 90, "/images/beras-pangan.webp", "Beras wangi alami bulir bulat khas Warungkondang Cianjur, pulen harum tanpa pewangi buatan, cocok untuk restoran Sunda & hotel."),
		mk("stk_exp_002", "frm_krw_001", "Beras Pandan Wangi Cianjur", "beras_pandan_wangi", "Beras Pandan Wangi Giling Baru", 15600, 25, 900, 1, model.StorageVentilatedShade, model.GradeA, 90, "/images/beras-pangan.webp", "Beras Pandan Wangi sortiran bersih kadar menir di bawah 5 persen untuk pasokan katering premium."),
		mk("stk_exp_003", "frm_cjr_002", "Beras Merah Organik Jabar", "beras_merah_organik", "Beras Merah Organik Cianjur", 16800, 20, 520, 1, model.StorageVentilatedShade, model.GradeA, 90, "/images/beras-pangan.webp", "Beras merah pecah kulit organik tinggi serat untuk menu diet katering sehat, kafe, dan hotel."),
		mk("stk_exp_004", "frm_cjr_002", "Beras Ketan Putih Cianjur", "beras_ketan_putih", "Beras Ketan Putih Pulen Super", 15800, 20, 650, 0, model.StorageVentilatedShade, model.GradeA, 120, "/images/beras-pangan.webp", "Beras ketan putih bersih dan legit, cocok untuk usaha lemper, uli, tape ketan, dan jajanan pasar."),
		mk("stk_exp_005", "frm_idm_001", "Beras Medium Jabar", "beras_medium_jabar", "Beras Medium Ciherang Indramayu", 11900, 50, 2000, 0, model.StorageVentilatedShade, model.GradeB, 90, "/images/beras-pangan.webp", "Beras medium pulen ekonomis langsung dari penggilingan Indramayu, favorit warteg dan katering nasi kotak."),

		// --- 2. PALAWIJA (Jagung, Ubi, Singkong, Talas) ---
		mk("stk_exp_006", "frm_bgr_002", "Singkong Manggu Segar", "singkong_manggu", "Singkong Manggu Empuk Bogor", 4000, 30, 850, 0, model.StorageRoomTemp, model.GradeA, 7, "/images/ubi-cilembu.webp", "Singkong Manggu daging putih empuk dan merekah saat digoreng/dikukus, bebas pahit, cocok untuk katering dan UMKM keripik."),
		mk("stk_exp_007", "frm_smd_001", "Singkong Manggu Segar", "singkong_manggu", "Singkong Mentega Sumedang", 4300, 25, 620, 1, model.StorageVentilatedShade, model.GradeB, 10, "/images/ubi-cilembu.webp", "Singkong kuning pulen langsung cabut kebun Sumedang untuk olahan tape, kolak, dan singkong keju."),
		mk("stk_exp_008", "frm_bgr_001", "Talas Bogor Mentega", "talas_bogor", "Talas Bogor Pulen Asli Dramaga", 9200, 20, 480, 0, model.StorageVentilatedShade, model.GradeA, 14, "/images/ubi-cilembu.webp", "Talas Bogor umbi padat dan pulen tidak gatal, cocok untuk bolu talas, keripik, kolak, dan menu kafe."),
		mk("stk_exp_009", "frm_smd_001", "Ubi Cilembu Sumedang", "ubi_cilembu", "Ubi Cilembu Asli Rancakalong", 11000, 20, 750, 0, model.StorageVentilatedShade, model.GradeA, 25, "/images/ubi-cilembu.webp", "Ubi Cilembu sudah melewati pemeraman 10 hari sehingga langsung bermadu pekat saat dipanggang."),

		// --- 3. KACANG_BIJI (Kedelai, Kacang Tanah, Kacang Hijau, Kemiri) ---
		mk("stk_exp_010", "frm_mjl_001", "Kedelai Kuning Lokal Jabar", "kedelai_lokal", "Kedelai Kuning Lokal Kering", 11000, 25, 1100, 0, model.StorageVentilatedShade, model.GradeA, 150, "/images/kedelai-kuning.webp", "Kedelai lokal biji bernas kadar air 12 persen, bahan baku utama pabrik tahu, tempe, dan susu kedelai."),
		mk("stk_exp_011", "frm_mjl_001", "Kacang Tanah Kupas Majalengka", "kacang_tanah", "Kacang Tanah Kupas Super Maja", 26000, 15, 540, 0, model.StorageVentilatedShade, model.GradeA, 120, "/images/kacang-tanah.webp", "Kacang tanah kupas bersih ukuran seragam, renyah dan gurih untuk bumbu gado-gado, siomay, sate, dan sambal pecel."),
		mk("stk_exp_012", "frm_idm_001", "Kacang Tanah Kupas Majalengka", "kacang_tanah", "Kacang Tanah Kupas Curah Katering", 25200, 20, 700, 1, model.StorageVentilatedShade, model.GradeB, 120, "/images/kacang-tanah.webp", "Kacang tanah kupas harga grosir ekonomis untuk kebutuhan bumbu kacang skala besar."),
		mk("stk_exp_013", "frm_mjl_001", "Kacang Hijau Kupas & Utuh", "kacang_hijau", "Kacang Hijau Utuh Bersih", 21500, 15, 480, 1, model.StorageVentilatedShade, model.GradeA, 150, "/images/kacang-biji.webp", "Kacang hijau biji besar cepat empuk saat direbus, ideal untuk bubur kacang hijau, bakpia, dan pembibitan tauge."),
		mk("stk_exp_014", "frm_mjl_001", "Kemiri Kupas Utuh Grade A", "kemiri_kupas", "Kemiri Kupas Utuh Putih Kering", 43000, 2, 320, 0, model.StorageVentilatedShade, model.GradeA, 120, "/images/kemiri-kupas.webp", "Kemiri kupas utuh bukan pecah, kandungan minyak tinggi untuk mengentalkan bumbu rendang, opor, soto, dan gulai."),
		mk("stk_exp_015", "frm_skb_001", "Kemiri Kupas Utuh Grade A", "kemiri_kupas", "Kemiri Kupas Belah Bumbu Dapur", 40500, 2, 260, 1, model.StorageVentilatedShade, model.GradeB, 120, "/images/kemiri-kupas.webp", "Kemiri kupas belah ekonomis untuk giling bumbu dasar restoran Padang dan katering."),

		// --- 4. CABAI (Rawit Hijau, Hijau Besar + ekstra kompetisi Rawit Merah) ---
		mk("stk_exp_016", "frm_kbb_014", "Cabai Rawit Hijau Lalap", "cabai_rawit_hijau", "Cabai Rawit Hijau Petik Subuh", 25500, 3, 190, 0, model.StorageVentilatedShade, model.GradeA, 7, "/images/cabai-rawit-merah.webp", "Cabai rawit hijau segar dan renyah untuk teman gorengan, sambal ijo, dan oseng dapur usaha."),
		mk("stk_exp_017", "frm_grt_008", "Cabai Rawit Hijau Lalap", "cabai_rawit_hijau", "Cabai Rawit Hijau Cisurupan", 24500, 5, 240, 1, model.StorageRoomTemp, model.GradeB, 5, "/images/cabai-rawit-merah.webp", "Cabai rawit hijau sentra Garut harga petani langsung, stok stabil tiap pekan."),
		mk("stk_exp_018", "frm_kbb_019", "Cabai Hijau Besar Lembang", "cabai_hijau_besar", "Cabai Hijau Besar Sambal Ijo", 17000, 3, 260, 0, model.StorageVentilatedShade, model.GradeA, 8, "/images/chili-harvest.webp", "Cabai hijau besar daging tebal warna hijau cerah, bahan wajib sambal ijo rumah makan Padang dan tumis tauco."),
		mk("stk_exp_019", "frm_grt_008", "Cabai Rawit Merah", "cabai_rawit_merah", "Cabai Rawit Merah Domba Garut", 33000, 3, 180, 0, model.StorageVentilatedShade, model.GradeA, 7, "/images/cabai-rawit-merah.webp", "Cabai rawit merah domba ekstra pedas langsung dari Cisurupan Garut."),

		// --- 5. SAYUR_DAUN (Pakcoy, Bayam, Kangkung, Selada) ---
		mk("stk_exp_020", "frm_cwd_001", "Pakcoy Hidroponik Lembang", "pakcoy_lembang", "Pakcoy Segar Bebas Pestisida", 9200, 10, 240, 0, model.StorageColdStorage, model.GradeA, 10, "/images/sawi-petsai.webp", "Pakcoy daun hijau mengilap dan renyah, siap saji untuk restoran mie, capcay, dan shabu-shabu."),
		mk("stk_exp_021", "frm_kbb_014", "Pakcoy Hidroponik Lembang", "pakcoy_lembang", "Pakcoy Kebun Lembang Ekonomis", 8500, 15, 310, 0, model.StorageVentilatedShade, model.GradeB, 6, "/images/sawi-petsai.webp", "Pakcoy segar petik pagi harga ekonomis untuk katering harian dan warteg."),
		mk("stk_exp_022", "frm_bgr_001", "Bayam Hijau Segar Petik Pagi", "bayam_hijau", "Bayam Hijau Organik Dramaga", 7200, 10, 280, 0, model.StorageColdStorage, model.GradeA, 7, "/images/kubis-hijau.webp", "Bayam hijau daun lembut tidak berpasir, petik subuh siap olah untuk sayur bening dan keripik bayam."),
		mk("stk_exp_023", "frm_bgr_002", "Kangkung Akar Segar Bogor", "kangkung_segar", "Kangkung Akar Segar Bogor", 6500, 15, 350, 0, model.StorageVentilatedShade, model.GradeA, 5, "/images/kubis-hijau.webp", "Kangkung batang renyah hijau cerah khas Bogor, favorit cah kangkung restoran seafood dan rumah makan."),
		mk("stk_exp_024", "frm_cwd_001", "Selada Keriting Lembang", "selada_lembang", "Selada Keriting Hidroponik Ciwidey", 12500, 10, 210, 0, model.StorageColdStorage, model.GradeA, 10, "/images/sawi-petsai.webp", "Selada keriting renyah bebas ulat untuk lalapan ayam penyet, burger, salad, dan garnish prasmanan."),

		// --- 6. SAYUR (Buncis, Kacang Panjang, Terong, Labu Siam, Brokoli) ---
		mk("stk_exp_025", "frm_cwd_001", "Buncis Baby Lembang Grade A", "buncis_lembang", "Buncis Baby Muda Ciwidey", 11800, 10, 260, 0, model.StorageColdStorage, model.GradeA, 12, "/images/ketimun-segar.webp", "Buncis muda tipis renyah tanpa serat keras, favorit tumis daging dan menu prasmanan hotel."),
		mk("stk_exp_026", "frm_kbb_025", "Buncis Baby Lembang Grade A", "buncis_lembang", "Buncis Segar Katering Lembang", 10800, 15, 320, 1, model.StorageVentilatedShade, model.GradeB, 7, "/images/ketimun-segar.webp", "Buncis segar petik pagi harga hemat untuk katering nasi kotak dan rumah makan."),
		mk("stk_exp_027", "frm_cjr_001", "Kacang Panjang Segar Jabar", "kacang_panjang", "Kacang Panjang Muda Cianjur", 10000, 15, 340, 0, model.StorageVentilatedShade, model.GradeA, 6, "/images/ketimun-segar.webp", "Kacang panjang hijau muda renyah untuk sayur asem, karedok, gado-gado, dan tumis tempe."),
		mk("stk_exp_028", "frm_grt_008", "Terong Ungu Segar Garut", "terong_ungu", "Terong Ungu Kilap Cisurupan", 7800, 15, 420, 0, model.StorageVentilatedShade, model.GradeA, 9, "/images/tomat-merah.webp", "Terong ungu kulit mengilap daging padat tidak keriput, cocok untuk terong balado dan penyetan."),
		mk("stk_exp_029", "frm_kbb_031", "Labu Siam Muda Lembang", "labu_siam", "Labu Siam Muda Cisarua", 5800, 20, 500, 0, model.StorageVentilatedShade, model.GradeA, 14, "/images/ketimun-segar.webp", "Labu siam muda manis untuk sayur lodeh, lontong sayur, dan lalap rebus rumah makan Sunda."),
		mk("stk_exp_030", "frm_cwd_001", "Brokoli Hijau Ciwidey & Lembang", "brokoli_lembang", "Brokoli Hijau Padat Grade A", 18000, 10, 230, 0, model.StorageColdStorage, model.GradeA, 12, "/images/kubis-hijau.webp", "Brokoli bunga hijau rapat bebas ulat, simpan ruang dingin agar tetap segar hingga 12 hari."),

		// --- 7. UMBI (Bawang Putih, Bawang Bombay + ekstra Bawang Merah Majalengka) ---
		mk("stk_exp_031", "frm_mjl_001", "Bawang Putih Kating & Honan", "bawang_putih", "Bawang Putih Kating Wangi Grade A", 32500, 3, 480, 0, model.StorageVentilatedShade, model.GradeA, 60, "/images/bawang-merah.webp", "Bawang putih kating siung padat aroma tajam, kering bersih siap kupas untuk bumbu dasar semua masakan."),
		mk("stk_exp_032", "frm_kbb_022", "Bawang Putih Kating & Honan", "bawang_putih", "Bawang Putih Honan Ekonomis", 30800, 3, 620, 1, model.StorageVentilatedShade, model.GradeB, 60, "/images/bawang-merah.webp", "Bawang putih Honan harga grosir hemat untuk dapur katering, bakso, dan bumbu rendang."),
		mk("stk_exp_033", "frm_mjl_001", "Bawang Merah", "bawang_merah", "Bawang Merah Super Maja Majalengka", 26500, 5, 650, 0, model.StorageVentilatedShade, model.GradeA, 21, "/images/bawang-merah.webp", "Bawang merah khas Maja Majalengka warna merah pekat, renyah untuk bawang goreng dan sedap buat rendang."),
		mk("stk_exp_034", "frm_kbb_022", "Bawang Bombay Ukuran Besar", "bawang_bombay", "Bawang Bombay Bulat Besar Grade A", 25500, 3, 380, 0, model.StorageVentilatedShade, model.GradeA, 45, "/images/bawang-merah.webp", "Bawang bombay kering padat tidak bertunas untuk tumisan steak, saus lada hitam, dan katering."),

		// --- 8. REMPAH (Lengkuas, Kencur, Lada, Cengkeh, Pala, Kayu Manis + ekstra Jahe/Kunyit) ---
		mk("stk_exp_035", "frm_skb_001", "Lengkuas / Laja Segar Sukabumi", "lengkuas_segar", "Lengkuas Muda & Tua Segar", 10500, 2, 360, 0, model.StorageVentilatedShade, model.GradeA, 28, "/images/jahe-rempah.webp", "Lengkuas/laja segar aromatik bersih dari tanah, bahan utama rendang, ayam goreng lengkuas, dan sayur asem."),
		mk("stk_exp_036", "frm_kbb_014", "Lengkuas / Laja Segar Sukabumi", "lengkuas_segar", "Lengkuas Segar Lembang", 11200, 2, 220, 0, model.StorageVentilatedShade, model.GradeA, 28, "/images/jahe-rempah.webp", "Lengkuas segar petik kebun Bandung Barat, siap kirim pagi bersama pesanan sayur lainnya."),
		mk("stk_exp_037", "frm_skb_001", "Kencur / Cikur Wangi Jabar", "kencur_segar", "Kencur Segar Wangi Sukabumi", 27000, 2, 240, 0, model.StorageVentilatedShade, model.GradeA, 28, "/images/kunyit-rempah.webp", "Kencur/cikur tua beraroma kuat untuk seblak, karedok, urap, dan jamu beras kencur."),
		mk("stk_exp_038", "frm_skb_001", "Lada Putih Butir Murni", "lada_putih", "Lada Putih Butir Kering Super", 122000, 1, 140, 1, model.StorageVentilatedShade, model.GradeA, 180, "/images/jahe-rempah.webp", "Lada putih butir utuh pedas harum tanpa campuran, cocok untuk sop, soto, bakso, dan bumbu marinasi."),
		mk("stk_exp_039", "frm_skb_001", "Cengkeh Kering Priangan", "cengkeh_kering", "Cengkeh Kering Utuh Aroma Tajam", 115000, 1, 110, 1, model.StorageVentilatedShade, model.GradeA, 180, "/images/jahe-rempah.webp", "Cengkeh kering kadar minyak atsiri tinggi untuk bumbu rendang, gulai, semur, dan minuman rempah."),
		mk("stk_exp_040", "frm_skb_001", "Biji Pala Utuh Sukabumi", "pala_utuh", "Biji Pala Kupas Kering Grade A", 90000, 1, 120, 1, model.StorageVentilatedShade, model.GradeA, 180, "/images/kunyit-rempah.webp", "Biji pala kering utuh beraroma hangat untuk rendang, semur daging, sop buntut, dan bakery."),
		mk("stk_exp_041", "frm_skb_001", "Kayu Manis Batang Kering", "kayu_manis", "Kayu Manis Batang Kering Bersih", 62000, 1, 160, 1, model.StorageVentilatedShade, model.GradeA, 270, "/images/jahe-rempah.webp", "Kulit kayu manis kering gulung bersih aromatik untuk rendang, gulai, teh tarik, dan kopi rempah."),
		mk("stk_exp_042", "frm_skb_001", "Jahe Merah Jabar", "jahe_merah", "Jahe Merah Tua Sukabumi", 24800, 2, 340, 0, model.StorageVentilatedShade, model.GradeA, 35, "/images/jahe-rempah.webp", "Jahe merah tua rimpang besar pedas hangat, harga grosir koperasi rempah Sukabumi."),

		// --- 9. BUMBU_DAUN (Serai, Daun Jeruk, Daun Salam, Kemangi, Pandan, Seledri) ---
		mk("stk_exp_043", "frm_skb_001", "Serai / Sereh Wangi Batang", "serai_segar", "Serai Dapur Batang Gemuk Segar", 8000, 2, 380, 0, model.StorageVentilatedShade, model.GradeA, 10, "/images/serai-segar.webp", "Serai dapur batang tebal segar beraroma sitrus kuat untuk rendang, soto, nasi liwet, dan geprek."),
		mk("stk_exp_044", "frm_cwd_001", "Serai / Sereh Wangi Batang", "serai_segar", "Serai Segar Petik Pagi Ciwidey", 8600, 2, 240, 0, model.StorageColdStorage, model.GradeA, 18, "/images/serai-segar.webp", "Serai segar bersih sudah dipotong rapi siap pakai untuk dapur restoran Bandung."),
		mk("stk_exp_045", "frm_skb_001", "Daun Jeruk Purut Segar", "daun_jeruk_purut", "Daun Jeruk Purut Petik Segar", 23000, 1, 160, 0, model.StorageColdStorage, model.GradeA, 16, "/images/daun-jeruk-purut.webp", "Daun jeruk purut hijau pekat sangat harum, bahan wajib rendang, soto, sambal matah, dan nasi daun jeruk."),
		mk("stk_exp_046", "frm_cwd_001", "Daun Jeruk Purut Segar", "daun_jeruk_purut", "Daun Jeruk Segar Sortir Resto", 24500, 1, 120, 0, model.StorageColdStorage, model.GradeA, 16, "/images/daun-jeruk-purut.webp", "Daun jeruk purut utuh bebas bercak simpan ruang dingin."),
		mk("stk_exp_047", "frm_skb_001", "Daun Salam Segar Ikat", "daun_salam", "Daun Salam Segar Kebun Sukabumi", 11500, 1, 210, 0, model.StorageVentilatedShade, model.GradeA, 9, "/images/bumbu-daun.webp", "Daun salam hijau tua aromatik untuk nasi liwet, semur, opor, rendang, dan sayur lodeh."),
		mk("stk_exp_048", "frm_kbb_014", "Daun Kemangi / Surawung Lalap", "daun_kemangi", "Daun Kemangi Wangi Lembang", 15500, 1, 150, 0, model.StorageColdStorage, model.GradeA, 7, "/images/kemangi-seledri.webp", "Kemangi / surawung segar harum untuk pepes ikan, lalapan ayam bakar, dan woku."),
		mk("stk_exp_049", "frm_bgr_001", "Daun Pandan Wangi Segar", "daun_pandan", "Daun Pandan Wangi Bogor", 10500, 1, 180, 0, model.StorageColdStorage, model.GradeA, 14, "/images/bumbu-daun.webp", "Daun pandan panjang hijau pekat untuk kolak, nasi uduk, klepon, dan sirup minuman kafe."),
		mk("stk_exp_050", "frm_kbb_014", "Daun Seledri Lembang Segar", "seledri_lembang", "Seledri Batang Besar Lembang", 17500, 1, 220, 0, model.StorageColdStorage, model.GradeA, 12, "/images/kemangi-seledri.webp", "Daun seledri hijau segar bebas layu untuk bakso, soto Bandung, sop daging, dan perkedel."),

		// --- 10. JAMUR (Tiram, Kuping, Merang, Kancing) ---
		mk("stk_exp_051", "frm_cwd_001", "Jamur Tiram Putih Lembang", "jamur_tiram_lembang", "Jamur Tiram Putih Segar Ciwidey", 16000, 5, 320, 0, model.StorageColdStorage, model.GradeA, 8, "/images/jamur-tiram.webp", "Jamur tiram putih tudung tebal dan kering tidak berair, sangat cocok untuk jamur crispy, pepes, dan tumisan."),
		mk("stk_exp_052", "frm_kbb_031", "Jamur Tiram Putih Lembang", "jamur_tiram_lembang", "Jamur Tiram Cisarua Petik Pagi", 15500, 5, 260, 0, model.StorageVentilatedShade, model.GradeB, 4, "/images/jamur-tiram.webp", "Jamur tiram harga petani langsung dari kumbung Cisarua Bandung Barat."),
		mk("stk_exp_053", "frm_krw_002", "Jamur Kuping Hitam Segar", "jamur_kuping", "Jamur Kuping Hitam Segar Tebal", 21500, 3, 240, 0, model.StorageColdStorage, model.GradeA, 12, "/images/jamur-kuping.webp", "Jamur kuping hitam renyah dan bersih, siap olah untuk kimlo, tekwan, capcay, dan sop katering."),
		mk("stk_exp_054", "frm_krw_002", "Jamur Merang Segar Karawang", "jamur_merang_karawang", "Jamur Merang Kuncup Super Karawang", 31000, 3, 180, 0, model.StorageColdStorage, model.GradeA, 7, "/images/jamur-merang.webp", "Jamur merang kuncup bulat manis khas sentra Karawang, kualitas restoran Chinese food dan hotel."),
		mk("stk_exp_055", "frm_cwd_001", "Jamur Kancing / Champignon", "jamur_kancing", "Jamur Kancing Putih Grade A", 35000, 3, 160, 1, model.StorageColdStorage, model.GradeA, 8, "/images/jamur-segar.webp", "Jamur kancing/champignon putih bulat padat untuk cream soup, saus steak, pizza, dan pasta kafe."),

		// --- 11. BUAH (Pisang Kepok, Jeruk Nipis, Nanas Subang) ---
		mk("stk_exp_056", "frm_cjr_001", "Pisang Kepok Kuning Cianjur", "pisang_kepok", "Pisang Kepok Kuning Tua Pohon", 10000, 15, 520, 0, model.StorageVentilatedShade, model.GradeA, 9, "/images/pisang-ambon.webp", "Pisang kepok kuning padat tidak lembek, favorit usaha pisang goreng, kolak, dan keripik pisang."),
		mk("stk_exp_057", "frm_grt_008", "Jeruk Nipis & Limau Sambal", "jeruk_nipis", "Jeruk Nipis Banyak Air Garut", 14500, 3, 340, 0, model.StorageVentilatedShade, model.GradeA, 14, "/images/jeruk-siam.webp", "Jeruk nipis kulit tipis banyak air untuk soto, marinasi ikan/ayam, sambal, dan es jeruk nipis."),
		mk("stk_exp_058", "frm_sbg_001", "Nanas Madu Subang Manis", "nanas_subang", "Nanas Madu Simadu Asli Subang", 8500, 20, 680, 0, model.StorageVentilatedShade, model.GradeA, 10, "/images/pepaya-segar.webp", "Nanas madu Subang manis tidak gatal di lidah, cocok untuk jus, rujak, saus asam manis, dan selai nastar."),

		// --- 12. BUAH_MUSIM (Stroberi Ciwidey, Salak) ---
		mk("stk_exp_059", "frm_cwd_001", "Stroberi Segar Ciwidey Grade A", "stroberi_ciwidey", "Stroberi Merah Besar Ciwidey", 41000, 10, 180, 0, model.StorageColdStorage, model.GradeA, 7, "/images/manggis-jabar.webp", "Stroberi segar petik pagi dari kebun Rancabali Ciwidey, dikemas mika ventilasi untuk kafe, bakery, dan jus."),
		mk("stk_exp_060", "frm_tsm_001", "Salak Manis Tasikmalaya", "salak_lokal", "Salak Pondoh & Lokal Manis", 11000, 15, 420, 1, model.StorageVentilatedShade, model.GradeA, 12, "/images/mangga-gedong.webp", "Salak renyah manis tidak sepat untuk paket buah prasmanan dan hidangan rapat."),

		// --- 13. DAGING_UNGGAS (Daging Sapi, Tetelan, Ayam Broiler, Ayam Kampung, Domba Garut) ---
		mk("stk_exp_061", "frm_pgl_001", "Daging Sapi Lokal Segar (Paha/Rendang)", "daging_sapi_lokal", "Daging Sapi Paha Belakang (Khusus Rendang)", 115000, 5, 320, 0, model.StorageColdStorage, model.GradeA, 14, "/images/daging-sapi.webp", "Daging sapi lokal potong halal RPH Pangalengan, serat padat minim lemak sehingga tidak hancur dimasak rendang, empal, atau gepuk."),
		mk("stk_exp_062", "frm_grt_009", "Daging Sapi Lokal Segar (Paha/Rendang)", "daging_sapi_lokal", "Daging Sapi Segar Potong Katering Garut", 113000, 5, 260, 0, model.StorageColdStorage, model.GradeB, 14, "/images/daging-sapi.webp", "Daging sapi segar harga koperasi peternak Garut, kirim pakai boks chiller terjaga di suhu 2-4 derajat."),
		mk("stk_exp_063", "frm_pgl_001", "Tetelan & Sandung Lamur Sapi", "tetelan_sapi", "Sandung Lamur & Tetelan Sapi Bersih", 72000, 5, 240, 0, model.StorageColdStorage, model.GradeA, 14, "/images/tetelan-sapi.webp", "Tetelan & sandung lamur gurih berlemak seimbang, favorit warung soto Bandung, rawon, dan tukang bakso."),
		mk("stk_exp_064", "frm_cms_001", "Ayam Broiler Karkas Bersih Halal", "ayam_broiler_karkas", "Ayam Broiler Karkas 1-1.2 kg RPA Halal", 31500, 10, 650, 0, model.StorageColdStorage, model.GradeA, 10, "/images/ayam-karkas.webp", "Ayam broiler segar potong subuh bersertifikat halal MUI, bersih tanpa bulu halus, siap potong 4/8/10 untuk katering."),
		mk("stk_exp_065", "frm_pgl_001", "Ayam Broiler Karkas Bersih Halal", "ayam_broiler_karkas", "Ayam Broiler Utuh & Fillet Bandung", 32200, 10, 480, 0, model.StorageColdStorage, model.GradeA, 10, "/images/ayam-karkas.webp", "Ayam broiler segar dingin langsung dari Bandung Selatan, cepat sampai untuk dapur restoran Bandung Raya."),
		mk("stk_exp_066", "frm_cms_001", "Ayam Kampung Asli Karkas", "ayam_kampung", "Ayam Kampung Asli Potong Segar", 62000, 5, 210, 1, model.StorageColdStorage, model.GradeA, 10, "/images/ayam-karkas.webp", "Ayam kampung asli daging gurih tidak lembek untuk ayam goreng kampung, opor, dan soto ayam kampung."),
		mk("stk_exp_067", "frm_grt_009", "Daging Domba Garut Segar", "daging_domba_garut", "Daging Domba Muda Garut Tanpa Bau Prengus", 119000, 5, 190, 1, model.StorageColdStorage, model.GradeA, 14, "/images/daging-unggas.webp", "Daging domba muda khas Garut super empuk untuk sate maranggi, tongseng, tengkleng, dan gulai aqiqah."),

		// --- 14. TELUR_SUSU (Telur Ras, Telur Kampung, Telur Bebek, Susu Murni) ---
		mk("stk_exp_068", "frm_cms_001", "Telur Ayam Ras Segar Tray", "telur_ayam_ras", "Telur Ayam Ras Fresh Farm Ciamis", 25800, 10, 950, 0, model.StorageVentilatedShade, model.GradeA, 18, "/images/telur-ayam-ras.webp", "Telur ayam ras cangkang coklat tebal ukuran rata-rata 16 butir/kg, dikemas tray tebal anti pecah untuk bakery & katering."),
		mk("stk_exp_069", "frm_pgl_001", "Telur Ayam Ras Segar Tray", "telur_ayam_ras", "Telur Ayam Ras Bandung Selatan", 26200, 10, 720, 0, model.StorageVentilatedShade, model.GradeA, 18, "/images/telur-ayam-ras.webp", "Telur ayam ras panen harian Bandung Selatan, kuning telur pekat segar."),
		mk("stk_exp_070", "frm_grt_009", "Telur Ayam Kampung Asli", "telur_ayam_kampung", "Telur Ayam Kampung Asli Garut", 45000, 5, 220, 0, model.StorageVentilatedShade, model.GradeA, 18, "/images/telur-susu.webp", "Telur ayam kampung asli untuk usaha jamu, martabak spesial, dan menu sarapan hotel."),
		mk("stk_exp_071", "frm_crb_001", "Telur Bebek Segar Indramayu", "telur_bebek_indramayu", "Telur Bebek Kuning Oranye Pantura", 33000, 5, 440, 0, model.StorageVentilatedShade, model.GradeA, 21, "/images/telur-bebek.webp", "Telur bebek mentah ukuran besar kuning telur masir untuk martabak telur, telur asin, dan kue lapis."),
		mk("stk_exp_072", "frm_pgl_001", "Susu Sapi Murni Pangalengan (Liter/Kg)", "susu_murni_pangalengan", "Susu Sapi Murni Fresh KPBS Pangalengan", 10200, 10, 1200, 0, model.StorageColdStorage, model.GradeA, 7, "/images/susu-murni.webp", "Susu sapi perah murni kualitas grade A total solid tinggi langsung dari cooling unit KPBS Pangalengan untuk kafe kopi susu & bakery."),

		// --- 15. IKAN_TAWAR (Nila Cirata, Ikan Mas, Lele, Gurame, Patin) ---
		mk("stk_exp_073", "frm_pwk_001", "Ikan Nila Merah Segar Cirata", "ikan_nila_cirata", "Ikan Nila Merah Segar Cirata (Isi 3-4/kg)", 26500, 15, 580, 0, model.StorageColdStorage, model.GradeA, 10, "/images/ikan-nila.webp", "Ikan nila merah keramba air dalam Waduk Cirata, daging manis bebas bau tanah untuk ikan bakar & pesmol."),
		mk("stk_exp_074", "frm_sbg_001", "Ikan Nila Merah Segar Cirata", "ikan_nila_cirata", "Ikan Nila Hitam & Merah Subang", 25800, 20, 460, 0, model.StorageColdStorage, model.GradeB, 10, "/images/ikan-nila.webp", "Ikan nila segar ukuran katering (isi 4-5 ekor/kg) harga hemat langsung dari kolam Subang."),
		mk("stk_exp_075", "frm_pwk_001", "Ikan Mas Segar Cirata & Subang", "ikan_mas_segar", "Ikan Mas Segar Khas Pesmol & Pepes", 28500, 15, 420, 0, model.StorageColdStorage, model.GradeA, 10, "/images/ikan-tawar.webp", "Ikan mas segar daging tebal dari Cirata, andalan rumah makan Sunda untuk pepes ikan mas dan cobek."),
		mk("stk_exp_076", "frm_sbg_001", "Ikan Lele Sangkuriang Konsumsi", "ikan_lele_sangkuriang", "Lele Sangkuriang Isi 7-8/kg Bersih", 20500, 20, 780, 0, model.StorageColdStorage, model.GradeA, 10, "/images/ikan-lele.webp", "Lele Sangkuriang pakan pelet air bersih tidak bau lumpur, ukuran seragam untuk warung pecel lele & katering."),
		mk("stk_exp_077", "frm_pwk_001", "Ikan Lele Sangkuriang Konsumsi", "ikan_lele_sangkuriang", "Lele Konsumsi Purwakarta", 21000, 15, 520, 1, model.StorageColdStorage, model.GradeA, 10, "/images/ikan-lele.webp", "Lele konsumsi segar bisa request sudah dibersihkan isi perut sebelum pengiriman."),
		mk("stk_exp_078", "frm_sbg_001", "Ikan Gurame Konsumsi Segar", "ikan_gurame", "Ikan Gurame Segar 500-700gr/ekor", 43000, 10, 340, 0, model.StorageColdStorage, model.GradeA, 10, "/images/ikan-gurame.webp", "Ikan gurame konsumsi daging tebal gurih untuk gurame terbang, gurame asam manis, dan gurame bakar resto."),
		mk("stk_exp_079", "frm_pwk_001", "Ikan Patin Segar Cirata", "ikan_patin", "Ikan Patin Segar & Fillet Cirata", 22500, 15, 480, 0, model.StorageColdStorage, model.GradeA, 10, "/images/ikan-tawar.webp", "Ikan patin daging putih lembut minim duri, cocok untuk pindang patin, gulai patin, dan dori lokal."),

		// --- 16. HASIL_LAUT (Udang Vaname, Bandeng, Kembung, Cumi, Jambal) ---
		mk("stk_exp_080", "frm_crb_001", "Udang Vaname Segar Pantura", "udang_vaname_pantura", "Udang Vaname Size 40-50 Segar Cirebon", 66000, 10, 360, 0, model.StorageColdStorage, model.GradeA, 14, "/images/udang-vaname.webp", "Udang vaname panen tambak pagi Cirebon, kulit cerah kepala utuh dan manis renyah untuk seafood, tempura, & dimsum."),
		mk("stk_exp_081", "frm_pgd_001", "Udang Vaname Segar Pantura", "udang_vaname_pantura", "Udang Vaname Size 60 Katering", 61000, 15, 420, 1, model.StorageColdStorage, model.GradeB, 14, "/images/udang-vaname.webp", "Udang vaname ukuran 60 ekonomis untuk udang balado, nasi goreng seafood, dan bakwan udang."),
		mk("stk_exp_082", "frm_crb_001", "Ikan Bandeng Tambak Cirebon", "ikan_bandeng", "Ikan Bandeng Segar Tambak Pantura", 27000, 15, 520, 0, model.StorageColdStorage, model.GradeA, 12, "/images/hasil-laut.webp", "Ikan bandeng tambak air payau Cirebon daging padat manis, cocok untuk bandeng presto dan pindang."),
		mk("stk_exp_083", "frm_pgd_001", "Ikan Kembung Segar Pangandaran", "ikan_kembung", "Ikan Kembung Banjar Segar Mata Bening", 33000, 15, 460, 0, model.StorageColdStorage, model.GradeA, 12, "/images/ikan-kembung.webp", "Ikan kembung tangkapan harian Pangandaran, insang merah segar, favorit warteg dan rumah makan Padang."),
		mk("stk_exp_084", "frm_crb_001", "Ikan Kembung Segar Pangandaran", "ikan_kembung", "Ikan Kembung Pantura Cirebon", 32000, 20, 540, 0, model.StorageColdStorage, model.GradeB, 12, "/images/ikan-kembung.webp", "Ikan kembung segar packing es curah siap kirim dini hari ke Bandung dan Jabodetabek."),
		mk("stk_exp_085", "frm_pgd_001", "Cumi-Cumi Segar Laut Jabar", "cumi_segar", "Cumi Sero Segar Pangandaran Grade A", 62000, 10, 280, 0, model.StorageColdStorage, model.GradeA, 14, "/images/cumi-segar.webp", "Cumi segar kulit masih utuh daging kenyal manis, cocok untuk cumi goreng tepung, saus Padang, dan cumi hitam."),
		mk("stk_exp_086", "frm_pgd_001", "Ikan Asin Jambal Roti Pangandaran", "ikan_asin_jambal", "Ikan Asin Jambal Roti Super Daging Tebal", 84000, 2, 190, 1, model.StorageVentilatedShade, model.GradeA, 60, "/images/hasil-laut.webp", "Ikan asin jambal roti asli Pangandaran empuk tidak keras, menu andalan tumis jambal & nasi liwet Sunda."),

		// --- 17. TAHU_TEMPE (Tahu Cibuntu, Tahu Sumedang, Tempe Lokal, Oncom, Tauge) ---
		mk("stk_exp_087", "frm_cib_001", "Tahu Putih & Kuning Cibuntu Bandung", "tahu_cibuntu_bandung", "Tahu Kuning & Putih Cibuntu Asli", 13000, 5, 620, 0, model.StorageColdStorage, model.GradeA, 7, "/images/tahu-cibuntu.webp", "Tahu Cibuntu legendaris Bandung tekstur lembut padat tanpa pengawet formalin, pewarna kunyit alami, siap goreng atau bacem."),
		mk("stk_exp_088", "frm_smd_001", "Tahu Sumedang Mentah Siap Goreng", "tahu_sumedang_mentah", "Tahu Sumedang Mentah Renyah Asli", 14000, 5, 540, 0, model.StorageColdStorage, model.GradeA, 7, "/images/tahu-cibuntu.webp", "Tahu Sumedang mentah langsung dari pengrajin Sumedang, mengembang gurih dan renyah saat digoreng panas."),
		mk("stk_exp_089", "frm_cib_001", "Tempe Kedelai Lokal Papan / Daun", "tempe_kedelai_lokal", "Tempe Kedelai Papan Padat Cibuntu", 14500, 5, 680, 0, model.StorageVentilatedShade, model.GradeA, 4, "/images/tempe-kedelai.webp", "Tempe kedelai padat ragi merata tidak cepat asam, tersedia papan besar untuk orek tempe, mendoan, dan katering."),
		mk("stk_exp_090", "frm_smd_001", "Tempe Kedelai Lokal Papan / Daun", "tempe_kedelai_lokal", "Tempe Bungkus Daun Pisang Sumedang", 15200, 5, 420, 0, model.StorageVentilatedShade, model.GradeA, 4, "/images/tempe-kedelai.webp", "Tempe bungkus daun pisang wangi khas kampung, favorit rumah makan Sunda."),
		mk("stk_exp_091", "frm_cib_001", "Oncom Merah & Hitam Bandung", "oncom_bandung", "Oncom Bandung Segar Harian", 11500, 5, 340, 0, model.StorageColdStorage, model.GradeA, 7, "/images/tahu-tempe.webp", "Oncom merah & hitam khas Bandung aroma gurih segar untuk nasi tutug oncom, combro, dan ulukutek leunca."),
		mk("stk_exp_092", "frm_cib_001", "Tauge / Kecambah Kacang Hijau Segar", "tauge_segar", "Tauge Panjang & Pendek Bersih Segar", 10000, 5, 380, 0, model.StorageColdStorage, model.GradeA, 6, "/images/tauge-segar.webp", "Tauge kacang hijau segar renyah sudah dicuci bersih dari kulit hijau, siap pakai untuk soto, rawon, dan gado-gado."),

		// --- 18. OLAHAN_DAPUR (Santan, Tapioka, Asam Jawa, Terasi, Kerupuk Mentah) ---
		mk("stk_exp_093", "frm_pgd_001", "Santan Kelapa Kental Segar (Liter/Kg)", "santan_kelapa_segar", "Santan Kelapa Peras Murni (Khusus Rendang)", 18500, 5, 480, 0, model.StorageColdStorage, model.GradeA, 7, "/images/santan-kelapa.webp", "Santan kelapa kental perasan pertama tanpa air tambahan dan tanpa pengawet, menghasilkan minyak rendang yang harum & gurih."),
		mk("stk_exp_094", "frm_tsm_001", "Santan Kelapa Kental Segar (Liter/Kg)", "santan_kelapa_segar", "Santan Segar Katering Priangan", 17800, 5, 560, 0, model.StorageColdStorage, model.GradeB, 7, "/images/santan-kelapa.webp", "Santan segar kental harga koperasi untuk gulai, opor, lodeh, dan minuman kolak."),
		mk("stk_exp_095", "frm_krw_002", "Tepung Tapioka / Aci Kawung Garut", "tepung_tapioka_garut", "Tepung Tapioka / Aci Putih Super", 13000, 10, 900, 0, model.StorageVentilatedShade, model.GradeA, 150, "/images/olahan-dapur.webp", "Tepung tapioka putih halus kenyal alami untuk cireng, cilok, bakso, pempek, dan pengental saus."),
		mk("stk_exp_096", "frm_krw_002", "Asam Jawa Tanpa Biji Curah", "asam_jawa", "Asam Jawa Daging Tebal Tanpa Biji", 23000, 2, 320, 1, model.StorageVentilatedShade, model.GradeA, 150, "/images/asam-jawa.webp", "Asam jawa tanpa biji bersih siap seduh untuk sayur asem, kuah cuko pempek, ikan bakar, dan jamu kunyit asem."),
		mk("stk_exp_097", "frm_crb_001", "Terasi Udang Rebon Asli Cirebon", "terasi_udang_cirebon", "Terasi Udang Rebon Super Cirebon", 50000, 1, 220, 1, model.StorageVentilatedShade, model.GradeA, 150, "/images/terasi-cirebon.webp", "Terasi udang rebon murni khas Cirebon wangi sedap tidak pahit, kunci rasa sambal terasi restoran Sunda."),
		mk("stk_exp_098", "frm_krw_002", "Kerupuk Ikan & Udang Mentah Siap Goreng", "kerupuk_mentah_ikan", "Kerupuk Udang & Ikan Mentah Katering", 25000, 10, 540, 1, model.StorageVentilatedShade, model.GradeA, 150, "/images/olahan-dapur.webp", "Kerupuk mentah kering jemur matahari, langsung mekar renyah saat digoreng untuk pelengkap nasi kotak & soto."),

		// --- 19. KELAPA_GULA (Kelapa Parut, Gula Aren, Gula Merah, Madu Hutan) ---
		mk("stk_exp_099", "frm_pgd_001", "Kelapa Parut Segar Siap Peras", "kelapa_parut_segar", "Kelapa Parut Putih Bersih (Rendang/Serundeng)", 11000, 5, 520, 0, model.StorageColdStorage, model.GradeA, 7, "/images/kelapa-jabar.webp", "Kelapa tua kupas kulit ari lalu diparut segar subuh, siap sangrai untuk serundeng, urap, atau peras santan rendang."),
		mk("stk_exp_100", "frm_cjr_002", "Gula Aren / Kawung Murni Cianjur", "gula_aren_cianjur", "Gula Aren Kawung Asli Cianjur 100%", 25500, 3, 480, 0, model.StorageVentilatedShade, model.GradeA, 150, "/images/olahan-dapur.webp", "Gula aren murni cetak daun kawung khas Cianjur Selatan, wangi karamel kuat untuk kopi susu gula aren & cendol."),
		mk("stk_exp_101", "frm_skb_001", "Gula Aren / Kawung Murni Cianjur", "gula_aren_cianjur", "Gula Aren Semut & Cetak Sukabumi", 24500, 5, 560, 1, model.StorageVentilatedShade, model.GradeA, 150, "/images/olahan-dapur.webp", "Gula aren organik murni tanpa campuran gula pasir dari penyadap Sukabumi."),
		mk("stk_exp_102", "frm_skb_001", "Gula Merah Kelapa Cetak Sukabumi", "gula_merah_kelapa", "Gula Merah Kelapa Batok Curah", 19000, 3, 640, 0, model.StorageVentilatedShade, model.GradeB, 150, "/images/olahan-dapur.webp", "Gula merah kelapa manis gurih ekonomis untuk bumbu rujak, bacem tahu tempe, kecap, dan sambal kacang."),
		mk("stk_exp_103", "frm_skb_001", "Madu Hutan Murni Priangan", "madu_hutan_priangan", "Madu Hutan Odeng Asli Sukabumi", 92000, 2, 160, 2, model.StorageVentilatedShade, model.GradeA, 365, "/images/olahan-dapur.webp", "Madu hutan liar murni panen lestari untuk bahan marinasi ayam bakar madu, teh herbal, dan minuman kafe."),

		// --- 20. KOPI_TEH (Kopi Robusta, Kakao Priangan) ---
		mk("stk_exp_104", "frm_tsm_001", "Kopi Robusta Puntang & Gunung Halu", "kopi_robusta_jabar", "Kopi Robusta Gunung Halu Petik Merah", 52000, 10, 320, 1, model.StorageVentilatedShade, model.GradeA, 180, "/images/kopi-arabika.webp", "Biji kopi Robusta body tebal cokelat-karamel untuk base espresso kopi susu kekinian dan kedai kopi."),
		mk("stk_exp_105", "frm_skb_001", "Biji Kakao Fermentasi Priangan", "kakao_priangan", "Biji Kakao Kering Fermentasi Grade A", 56000, 10, 240, 2, model.StorageVentilatedShade, model.GradeA, 180, "/images/kopi-arabika.webp", "Biji kakao fermentasi aroma cokelat kuat dari kebun rakyat Priangan untuk roastery cokelat & bakery."),

		// --- EKSTRA VARIASI HARGA & LOKASI KOMODITAS POPULER (buat uji Smart Pooling & Banding Harga!) ---
		mk("stk_exp_106", "frm_mjl_001", "Tomat Merah", "tomat_merah", "Tomat Merah Maja Majalengka", 9000, 15, 380, 0, model.StorageVentilatedShade, model.GradeB, 8, "/images/tomat-merah.webp", "Tomat merah segar harga grosir sentra Majalengka untuk sambal dan saus katering."),
		mk("stk_exp_107", "frm_cwd_001", "Kentang", "kentang", "Kentang Granola Super Ciwidey", 12800, 20, 460, 0, model.StorageVentilatedShade, model.GradeA, 21, "/images/kentang-granola.webp", "Kentang Granola kulit kuning tipis daging pulen tidak berair untuk perkedel, rendang kentang, dan french fries."),
		mk("stk_exp_108", "frm_cwd_001", "Wortel Lembang", "wortel_lembang", "Wortel Manis Ciwidey Sortir Super", 8200, 20, 520, 0, model.StorageColdStorage, model.GradeA, 21, "/images/wortel-lembang.webp", "Wortel warna oranye cerah manis renyah langsung dari lahan Rancabali Ciwidey."),
		mk("stk_exp_109", "frm_kbb_022", "Kubis Hijau Segar", "kubis_hijau", "Kubis Hijau Padat Parongpong", 6200, 20, 600, 1, model.StorageVentilatedShade, model.GradeA, 8, "/images/kubis-hijau.webp", "Kubis hijau padat bobot mantap untuk siomay, soto, dan lalapan rumah makan."),
		mk("stk_exp_110", "frm_bgr_003", "Bawang Daun Segar", "bawang_daun", "Bawang Daun Puncak Ciawi", 10500, 10, 280, 0, model.StorageColdStorage, model.GradeA, 10, "/images/bawang-daun.webp", "Bawang daun wangi batang putih panjang untuk martabak telur, bakso, dan soto."),
		mk("stk_exp_111", "frm_grt_008", "Cabai Merah Besar", "cabai_merah_besar", "Cabai Merah Besar Tanjung Garut", 24200, 3, 310, 0, model.StorageVentilatedShade, model.GradeA, 7, "/images/chili-harvest.webp", "Cabai merah besar varietas Tanjung warna merah menyala, pas untuk balado dan bumbu rendang."),
		mk("stk_exp_112", "frm_cjr_001", "Kelapa Tua Segar", "kelapa_tua_jabar", "Kelapa Tua Kupas Cianjur Selatan", 5200, 20, 1100, 0, model.StorageRoomTemp, model.GradeA, 21, "/images/kelapa-jabar.webp", "Kelapa tua daging tebal kadar santan tinggi langsung dari kebun Cianjur Selatan."),
		mk("stk_exp_113", "frm_cms_001", "Daging Sapi Lokal Segar (Paha/Rendang)", "daging_sapi_lokal", "Daging Sapi Has Dalam Premium Ciamis", 124000, 5, 180, 1, model.StorageColdStorage, model.GradeA, 14, "/images/daging-sapi.webp", "Potongan has dalam (tenderloin) super empuk untuk steak restoran, sate, dan bistik hotel."),
		mk("stk_exp_114", "frm_bgr_001", "Tempe Kedelai Lokal Papan / Daun", "tempe_kedelai_lokal", "Tempe Kedelai Segar Bogor", 14200, 5, 480, 0, model.StorageVentilatedShade, model.GradeB, 4, "/images/tempe-kedelai.webp", "Tempe segar produksi subuh untuk pasokan katering dan warteg wilayah Bogor."),
		mk("stk_exp_115", "frm_bgr_003", "Ikan Lele Sangkuriang Konsumsi", "ikan_lele_sangkuriang", "Lele Sangkuriang Hidup/Segar Bogor", 21800, 10, 420, 0, model.StorageColdStorage, model.GradeA, 10, "/images/ikan-lele.webp", "Lele Sangkuriang segar asal kolam air mengalir Ciawi Bogor."),
		mk("stk_exp_116", "frm_kbb_019", "Kunyit Segar", "kunyit_segar", "Kunyit Segar Lembang Bersih", 12500, 2, 310, 0, model.StorageVentilatedShade, model.GradeA, 35, "/images/kunyit-rempah.webp", "Kunyit segar tua berwarna oranye pekat untuk bumbu kuning soto, rendang, dan opor."),
	}
}

func expandedSeedReviews(now time.Time) []model.Review {
	return []model.Review{
		{ID: "rev_exp_01", StockID: "stk_exp_061", FarmerID: "frm_pgl_001", BuyerID: "byr_bdg_091", BuyerName: "Katering Sunda Rasa", Rating: 5, Comment: "Daging sapi paha dari Pangalengan empuk dan padat, dimasak rendang 50 porsi tidak hancur, pengiriman chiller dingin terjaga.", CreatedAt: now.Add(-30 * time.Hour)},
		{ID: "rev_exp_02", StockID: "stk_exp_064", FarmerID: "frm_cms_001", BuyerID: "byr_bdg_095", BuyerName: "Resto Dapur Parahyangan", Rating: 5, Comment: "Ayam broiler karkas bersih sekali tanpa bau, timbangan akurat dan datang sebelum jam 05.30 WIB.", CreatedAt: now.Add(-42 * time.Hour)},
		{ID: "rev_exp_03", StockID: "stk_exp_073", FarmerID: "frm_pwk_001", BuyerID: "byr_bdg_095", BuyerName: "Resto Dapur Parahyangan", Rating: 5, Comment: "Ikan nila merah Cirata benar-benar manis tanpa bau lumpur, boks es rapi.", CreatedAt: now.Add(-50 * time.Hour)},
		{ID: "rev_exp_04", StockID: "stk_exp_087", FarmerID: "frm_cib_001", BuyerID: "byr_bdg_091", BuyerName: "Katering Sunda Rasa", Rating: 5, Comment: "Tahu kuning Cibuntu lembut dan gurih, langsung dari pengrajin jadi masih hangat pagi-pagi.", CreatedAt: now.Add(-36 * time.Hour)},
		{ID: "rev_exp_05", StockID: "stk_exp_089", FarmerID: "frm_cib_001", BuyerID: "byr_bgr_002", BuyerName: "Warteg Sifren Lodaya", Rating: 5, Comment: "Tempe papan padat, kedelainya penuh dan tidak cepat asam sampai hari ke-3.", CreatedAt: now.Add(-60 * time.Hour)},
		{ID: "rev_exp_06", StockID: "stk_exp_080", FarmerID: "frm_crb_001", BuyerID: "byr_bgr_001", BuyerName: "RM Segar Pagi Sukasari", Rating: 5, Comment: "Udang vaname Cirebon segar banget, kepala masih utuh semua dan ukuran seragam.", CreatedAt: now.Add(-66 * time.Hour)},
		{ID: "rev_exp_07", StockID: "stk_exp_001", FarmerID: "frm_cjr_002", BuyerID: "byr_bdg_095", BuyerName: "Resto Dapur Parahyangan", Rating: 5, Comment: "Beras Pandan Wangi Cianjur asli pulen dan wangi alami, tamu restoran langsung notice bedanya.", CreatedAt: now.Add(-78 * time.Hour)},
		{ID: "rev_exp_08", StockID: "stk_exp_051", FarmerID: "frm_cwd_001", BuyerID: "byr_bdg_091", BuyerName: "Katering Sunda Rasa", Rating: 5, Comment: "Jamur tiram Ciwidey kering tidak berair, digoreng crispy hasilnya renyah tahan lama.", CreatedAt: now.Add(-84 * time.Hour)},
		{ID: "rev_exp_09", StockID: "stk_exp_045", FarmerID: "frm_skb_001", BuyerID: "byr_bdg_091", BuyerName: "Katering Sunda Rasa", Rating: 5, Comment: "Daun jeruk, serai, dan lengkuas Sukabumi wangi banget dan segar, cocok buat paket bumbu rendang.", CreatedAt: now.Add(-92 * time.Hour)},
		{ID: "rev_exp_10", StockID: "stk_exp_093", FarmerID: "frm_pgd_001", BuyerID: "byr_bdg_095", BuyerName: "Resto Dapur Parahyangan", Rating: 5, Comment: "Santan kental murni perasan pertama, bikin rendang cepat keluar minyak dan gurihnya mantap.", CreatedAt: now.Add(-100 * time.Hour)},
	}
}
