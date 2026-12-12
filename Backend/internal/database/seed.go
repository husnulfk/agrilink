package database

import (
	"time"

	"agrilink/internal/model"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func mustDate(s string) time.Time {
	t, _ := time.Parse("2006-01-02", s)
	return t
}

func mustTimestamp(s string) time.Time {
	t, _ := time.Parse(time.RFC3339, s)
	return t
}

// Seed inserts idempotent, referentially consistent dummy data into all 7 Modul 1 tables
// within a single transaction so every API endpoint works out of the box.
func Seed(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		onConflict := clause.OnConflict{DoNothing: true}

		// 0. users (dummy accounts for Petani & Buyer; password: "password123")
		pwHash, err := bcrypt.GenerateFromPassword([]byte("password123"), 10)
		if err != nil {
			return err
		}
		users := []model.User{
			{
				ID:           "frm_kbb_014",
				Name:         "Kang Asep",
				Email:        "asep@petani.agrilink.id",
				Phone:        "081234560014",
				PasswordHash: string(pwHash),
				Role:         model.RoleFarmer,
				District:     "Lembang",
				Regency:      "Kabupaten Bandung Barat",
				Lat:          -6.8115,
				Lng:          107.6175,
			},
			{
				ID:           "frm_kbb_019",
				Name:         "Mang Ujang",
				Email:        "ujang@petani.agrilink.id",
				Phone:        "081234560019",
				PasswordHash: string(pwHash),
				Role:         model.RoleFarmer,
				District:     "Lembang",
				Regency:      "Kabupaten Bandung Barat",
				Lat:          -6.8200,
				Lng:          107.6250,
			},
			{
				ID:           "frm_kbb_022",
				Name:         "Teh Sari",
				Email:        "sari@petani.agrilink.id",
				Phone:        "081234560022",
				PasswordHash: string(pwHash),
				Role:         model.RoleFarmer,
				District:     "Parongpong",
				Regency:      "Kabupaten Bandung Barat",
				Lat:          -6.8050,
				Lng:          107.5850,
			},
			{
				ID:           "frm_kbb_025",
				Name:         "Pak Dedi",
				Email:        "dedi@petani.agrilink.id",
				Phone:        "081234560025",
				PasswordHash: string(pwHash),
				Role:         model.RoleFarmer,
				District:     "Lembang",
				Regency:      "Kabupaten Bandung Barat",
				Lat:          -6.8150,
				Lng:          107.6100,
			},
			{
				ID:           "byr_bdg_091",
				Name:         "Katering Sunda Rasa",
				Email:        "sundarasa@buyer.agrilink.id",
				Phone:        "081234560091",
				PasswordHash: string(pwHash),
				Role:         model.RoleBuyer,
				District:     "Coblong",
				Regency:      "Kota Bandung",
				Lat:          -6.9175,
				Lng:          107.6191,
			},
			{
				ID:           "byr_bdg_095",
				Name:         "Resto Dapur Parahyangan",
				Email:        "parahyangan@buyer.agrilink.id",
				Phone:        "081234560095",
				PasswordHash: string(pwHash),
				Role:         model.RoleBuyer,
				District:     "Bandung Wetan",
				Regency:      "Kota Bandung",
				Lat:          -6.9039,
				Lng:          107.6186,
			},
		}
		if err := tx.Clauses(onConflict).Create(&users).Error; err != nil {
			return err
		}

		// 1. market_prices (curated Bapanas / SILINDA Jabar reference prices)
		prices := []model.MarketPrice{
			{
				ID:                 "mp_cabai_merah_keriting_jabar",
				Commodity:          "Cabai Merah Keriting",
				CommoditySlug:      "cabai_merah_keriting",
				Region:             "Jawa Barat",
				ProducerPricePerKg: 22500,
				ConsumerPricePerKg: 31000,
				Source:             "Panel Harga Pangan Bapanas - Jawa Barat",
				PriceDate:          mustDate("2026-12-11"),
			},
			{
				ID:                 "mp_cabai_rawit_merah_jabar",
				Commodity:          "Cabai Rawit Merah",
				CommoditySlug:      "cabai_rawit_merah",
				Region:             "Jawa Barat",
				ProducerPricePerKg: 35000,
				ConsumerPricePerKg: 45000,
				Source:             "Panel Harga Pangan Bapanas - Jawa Barat",
				PriceDate:          mustDate("2026-12-11"),
			},
			{
				ID:                 "mp_tomat_merah_jabar",
				Commodity:          "Tomat Merah",
				CommoditySlug:      "tomat_merah",
				Region:             "Jawa Barat",
				ProducerPricePerKg: 9500,
				ConsumerPricePerKg: 14000,
				Source:             "Panel Harga Pangan Bapanas - Jawa Barat",
				PriceDate:          mustDate("2026-12-11"),
			},
			{
				ID:                 "mp_bawang_merah_jabar",
				Commodity:          "Bawang Merah",
				CommoditySlug:      "bawang_merah",
				Region:             "Jawa Barat",
				ProducerPricePerKg: 28000,
				ConsumerPricePerKg: 36000,
				Source:             "Panel Harga Pangan Bapanas - Jawa Barat",
				PriceDate:          mustDate("2026-12-11"),
			},
			{
				ID:                 "mp_kentang_jabar",
				Commodity:          "Kentang",
				CommoditySlug:      "kentang",
				Region:             "Jawa Barat",
				ProducerPricePerKg: 13000,
				ConsumerPricePerKg: 18000,
				Source:             "Panel Harga Pangan Bapanas - Jawa Barat",
				PriceDate:          mustDate("2026-12-11"),
			},
		}
		if err := tx.Clauses(onConflict).Create(&prices).Error; err != nil {
			return err
		}

		// 2. farmer_stocks (active pool for live search + allocated stocks backing seeded order)
		stocks := []model.FarmerStock{
			// Allocated stocks backing seeded order ord_20261211_004
			{
				ID:                "stk_8811",
				FarmerID:          "frm_kbb_014",
				Commodity:         "Cabai Merah Keriting",
				EstimatedVolumeKg: 150,
				AllocatedVolumeKg: 150,
				AvailableVolumeKg: 0,
				HarvestDate:       mustDate("2026-12-13"),
				StorageMethod:     model.StorageVentilatedShade,
				BaseShelfLifeDays: 7,
				District:          "Lembang",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8115,
				Lng:               107.6175,
				PoolStatus:        model.PoolStatusAllocated,
			},
			{
				ID:                "stk_8812",
				FarmerID:          "frm_kbb_019",
				Commodity:         "Cabai Merah Keriting",
				EstimatedVolumeKg: 200,
				AllocatedVolumeKg: 200,
				AvailableVolumeKg: 0,
				HarvestDate:       mustDate("2026-12-13"),
				StorageMethod:     model.StorageVentilatedShade,
				BaseShelfLifeDays: 7,
				District:          "Lembang",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8200,
				Lng:               107.6250,
				PoolStatus:        model.PoolStatusAllocated,
			},
			{
				ID:                "stk_8813",
				FarmerID:          "frm_kbb_022",
				Commodity:         "Cabai Merah Keriting",
				EstimatedVolumeKg: 80,
				AllocatedVolumeKg: 80,
				AvailableVolumeKg: 0,
				HarvestDate:       mustDate("2026-12-13"),
				StorageMethod:     model.StorageColdStorage,
				BaseShelfLifeDays: 10,
				District:          "Parongpong",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8050,
				Lng:               107.5850,
				PoolStatus:        model.PoolStatusAllocated,
			},
			{
				ID:                "stk_8814",
				FarmerID:          "frm_kbb_025",
				Commodity:         "Cabai Merah Keriting",
				EstimatedVolumeKg: 100,
				AllocatedVolumeKg: 70,
				AvailableVolumeKg: 30,
				HarvestDate:       mustDate("2026-12-13"),
				StorageMethod:     model.StorageVentilatedShade,
				BaseShelfLifeDays: 7,
				District:          "Lembang",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8150,
				Lng:               107.6100,
				PoolStatus:        model.PoolStatusPartial,
			},
			// Active pool in Bandung Barat (~12-14 km from Kota Bandung) for live Smart Pooling search
			{
				ID:                "stk_8821",
				FarmerID:          "frm_kbb_014",
				Commodity:         "Cabai Merah Keriting",
				EstimatedVolumeKg: 150,
				AllocatedVolumeKg: 0,
				AvailableVolumeKg: 150,
				HarvestDate:       mustDate("2026-12-13"),
				StorageMethod:     model.StorageVentilatedShade,
				BaseShelfLifeDays: 7,
				District:          "Lembang",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8115,
				Lng:               107.6175,
				PoolStatus:        model.PoolStatusActive,
			},
			{
				ID:                "stk_8822",
				FarmerID:          "frm_kbb_019",
				Commodity:         "Cabai Merah Keriting",
				EstimatedVolumeKg: 200,
				AllocatedVolumeKg: 0,
				AvailableVolumeKg: 200,
				HarvestDate:       mustDate("2026-12-13"),
				StorageMethod:     model.StorageVentilatedShade,
				BaseShelfLifeDays: 7,
				District:          "Lembang",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8200,
				Lng:               107.6250,
				PoolStatus:        model.PoolStatusActive,
			},
			{
				ID:                "stk_8823",
				FarmerID:          "frm_kbb_022",
				Commodity:         "Cabai Merah Keriting",
				EstimatedVolumeKg: 200,
				AllocatedVolumeKg: 0,
				AvailableVolumeKg: 200,
				HarvestDate:       mustDate("2026-12-13"),
				StorageMethod:     model.StorageColdStorage,
				BaseShelfLifeDays: 10,
				District:          "Parongpong",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8050,
				Lng:               107.5850,
				PoolStatus:        model.PoolStatusActive,
			},
			// Reserve farmers in Lembang & Cisarua for H-3 auto re-pooling tests
			{
				ID:                "stk_8824",
				FarmerID:          "frm_kbb_025",
				Commodity:         "Cabai Merah Keriting",
				EstimatedVolumeKg: 120,
				AllocatedVolumeKg: 0,
				AvailableVolumeKg: 120,
				HarvestDate:       mustDate("2026-12-13"),
				StorageMethod:     model.StorageVentilatedShade,
				BaseShelfLifeDays: 7,
				District:          "Lembang",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8150,
				Lng:               107.6100,
				PoolStatus:        model.PoolStatusActive,
			},
			{
				ID:                "stk_8825",
				FarmerID:          "frm_kbb_031",
				Commodity:         "Cabai Merah Keriting",
				EstimatedVolumeKg: 100,
				AllocatedVolumeKg: 0,
				AvailableVolumeKg: 100,
				HarvestDate:       mustDate("2026-12-14"),
				StorageMethod:     model.StorageRoomTemp,
				BaseShelfLifeDays: 4,
				District:          "Cisarua",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8000,
				Lng:               107.5600,
				PoolStatus:        model.PoolStatusActive,
			},
			// Tomat Merah stocks (also backing DRAFT package pool_jbr_775)
			{
				ID:                "stk_8830",
				FarmerID:          "frm_kbb_014",
				Commodity:         "Tomat Merah",
				EstimatedVolumeKg: 200,
				AllocatedVolumeKg: 0,
				AvailableVolumeKg: 200,
				HarvestDate:       mustDate("2026-12-18"),
				StorageMethod:     model.StorageRoomTemp,
				BaseShelfLifeDays: 5,
				District:          "Lembang",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8115,
				Lng:               107.6175,
				PoolStatus:        model.PoolStatusActive,
			},
			{
				ID:                "stk_8831",
				FarmerID:          "frm_kbb_019",
				Commodity:         "Tomat Merah",
				EstimatedVolumeKg: 250,
				AllocatedVolumeKg: 0,
				AvailableVolumeKg: 250,
				HarvestDate:       mustDate("2026-12-17"),
				StorageMethod:     model.StorageVentilatedShade,
				BaseShelfLifeDays: 8,
				District:          "Lembang",
				Regency:           "Kabupaten Bandung Barat",
				Lat:               -6.8200,
				Lng:               107.6250,
				PoolStatus:        model.PoolStatusActive,
			},
			// Distant Garut stock (>45 km from Kota Bandung) to verify 30 km Smart Pooling radius filter
			{
				ID:                "stk_8840",
				FarmerID:          "frm_grt_008",
				Commodity:         "Cabai Merah Keriting",
				EstimatedVolumeKg: 300,
				AllocatedVolumeKg: 0,
				AvailableVolumeKg: 300,
				HarvestDate:       mustDate("2026-12-13"),
				StorageMethod:     model.StorageRoomTemp,
				BaseShelfLifeDays: 4,
				District:          "Cisurupan",
				Regency:           "Kabupaten Garut",
				Lat:               -7.2850,
				Lng:               107.8250,
				PoolStatus:        model.PoolStatusActive,
			},
		}
		if err := tx.Clauses(onConflict).Create(&stocks).Error; err != nil {
			return err
		}

		// 3. pooling_packages (1 CHECKED_OUT + 1 DRAFT ready for direct checkout test)
		packages := []model.PoolingPackage{
			{
				ID:                   "pool_jbr_772",
				BuyerID:              "byr_bdg_091",
				BuyerCity:            "Kota Bandung",
				BuyerLat:             -6.9175,
				BuyerLng:             107.6191,
				Commodity:            "Cabai Merah Keriting",
				RequestedVolumeKg:    500,
				BufferStockKg:        35,
				OfferedPricePerKg:    20000,
				ReferencePricePerKg:  22500,
				PriceStatus:          model.PriceStatusYellow,
				OriginArea:           "Kec. Lembang & Parongpong, Kabupaten Bandung Barat",
				EstimatedHarvestDate: mustDate("2026-12-13"),
				DeliveryDate:         mustDate("2026-12-14"),
				ArrivalFreshnessDays: 6,
				Status:               "CHECKED_OUT",
			},
			{
				ID:                   "pool_jbr_775",
				BuyerID:              "byr_bdg_095",
				BuyerCity:            "Kota Bandung",
				BuyerLat:             -6.9039,
				BuyerLng:             107.6186,
				Commodity:            "Tomat Merah",
				RequestedVolumeKg:    400,
				BufferStockKg:        28,
				OfferedPricePerKg:    9500,
				ReferencePricePerKg:  9500,
				PriceStatus:          model.PriceStatusGreen,
				OriginArea:           "Kec. Lembang, Kabupaten Bandung Barat",
				EstimatedHarvestDate: mustDate("2026-12-17"),
				DeliveryDate:         mustDate("2026-12-19"),
				ArrivalFreshnessDays: 4,
				Status:               "DRAFT",
			},
		}
		if err := tx.Clauses(onConflict).Create(&packages).Error; err != nil {
			return err
		}

		// 4. pooling_package_items
		packageItems := []model.PoolingPackageItem{
			{
				ID:              "alc_01",
				PackageID:       "pool_jbr_772",
				StockID:         "stk_8811",
				FarmerID:        "frm_kbb_014",
				FarmerAlias:     "Petani #1 (Lembang)",
				District:        "Lembang",
				AllocatedKg:     150,
				SharePercentage: 30.0,
			},
			{
				ID:              "alc_02",
				PackageID:       "pool_jbr_772",
				StockID:         "stk_8812",
				FarmerID:        "frm_kbb_019",
				FarmerAlias:     "Petani #2 (Lembang)",
				District:        "Lembang",
				AllocatedKg:     200,
				SharePercentage: 40.0,
			},
			{
				ID:              "alc_03",
				PackageID:       "pool_jbr_772",
				StockID:         "stk_8813",
				FarmerID:        "frm_kbb_022",
				FarmerAlias:     "Petani #3 (Parongpong)",
				District:        "Parongpong",
				AllocatedKg:     150,
				SharePercentage: 30.0,
			},
			{
				ID:              "alc_775_01",
				PackageID:       "pool_jbr_775",
				StockID:         "stk_8830",
				FarmerID:        "frm_kbb_014",
				FarmerAlias:     "Petani #1 (Lembang)",
				District:        "Lembang",
				AllocatedKg:     200,
				SharePercentage: 50.0,
			},
			{
				ID:              "alc_775_02",
				PackageID:       "pool_jbr_775",
				StockID:         "stk_8831",
				FarmerID:        "frm_kbb_019",
				FarmerAlias:     "Petani #2 (Lembang)",
				District:        "Lembang",
				AllocatedKg:     200,
				SharePercentage: 50.0,
			},
		}
		if err := tx.Clauses(onConflict).Create(&packageItems).Error; err != nil {
			return err
		}

		// 5. orders (matches API Contract v1.1 example ord_20261211_004)
		orders := []model.Order{
			{
				ID:                   "ord_20261211_004",
				InvoiceNumber:        "INV/AGR/20261211/004",
				PackageID:            "pool_jbr_772",
				BuyerID:              "byr_bdg_091",
				BuyerArea:            "Kota Bandung",
				BuyerLat:             -6.9175,
				BuyerLng:             107.6191,
				Commodity:            "Cabai Merah Keriting",
				OriginArea:           "Kec. Lembang & Parongpong, Kabupaten Bandung Barat",
				FarmerCount:          4,
				TotalVolumeKg:        500,
				AgreedPricePerKg:     20000,
				ReferencePricePerKg:  22500,
				PriceStatus:          model.PriceStatusYellow,
				TotalAmount:          10000000,
				EstimatedHarvestDate: mustDate("2026-12-13"),
				DeliveryDate:         mustDate("2026-12-14"),
				ArrivalFreshnessDays: 6,
				OrderStatus:          model.OrderStatusWaitingFarmer,
				CreatedAt:            mustTimestamp("2026-12-11T09:15:00Z"),
			},
		}
		if err := tx.Clauses(onConflict).Create(&orders).Error; err != nil {
			return err
		}

		// 6. order_allocations (alc_01 still WAITING_CONFIRMATION so PATCH respond can be tested immediately)
		allocations := []model.OrderAllocation{
			{
				ID:               "alc_01",
				OrderID:          "ord_20261211_004",
				StockID:          "stk_8811",
				FarmerID:         "frm_kbb_014",
				District:         "Lembang",
				AllocatedKg:      150,
				SharePercentage:  30.0,
				AllocationStatus: model.AllocStatusWaiting,
				HarvestDeadline:  mustDate("2026-12-13"),
			},
			{
				ID:                "alc_02",
				OrderID:           "ord_20261211_004",
				StockID:           "stk_8812",
				FarmerID:          "frm_kbb_019",
				District:          "Lembang",
				AllocatedKg:       200,
				ConfirmedVolumeKg: 200,
				SharePercentage:   40.0,
				AllocationStatus:  model.AllocStatusConfirmed,
				HarvestDeadline:   mustDate("2026-12-13"),
			},
			{
				ID:                "alc_03",
				OrderID:           "ord_20261211_004",
				StockID:           "stk_8813",
				FarmerID:          "frm_kbb_022",
				District:          "Parongpong",
				AllocatedKg:       80,
				ConfirmedVolumeKg: 80,
				SharePercentage:   16.0,
				AllocationStatus:  model.AllocStatusPartial,
				Reason:            "Curah hujan tinggi mengurangi proyeksi panen minggu ini",
				HarvestDeadline:   mustDate("2026-12-13"),
			},
			{
				ID:                "alc_04",
				OrderID:           "ord_20261211_004",
				StockID:           "stk_8814",
				FarmerID:          "frm_kbb_025",
				District:          "Lembang",
				AllocatedKg:       70,
				ConfirmedVolumeKg: 70,
				SharePercentage:   14.0,
				AllocationStatus:  model.AllocStatusConfirmed,
				HarvestDeadline:   mustDate("2026-12-13"),
			},
		}
		if err := tx.Clauses(onConflict).Create(&allocations).Error; err != nil {
			return err
		}

		// 7. repooling_events (shows up in GET /v1/buyer/orders/ord_20261211_004)
		repoolingEvents := []model.RepoolingEvent{
			{
				ID:                      "rpl_01",
				OrderID:                 "ord_20261211_004",
				OriginalAllocationID:    "alc_03",
				ReplacementAllocationID: "alc_04",
				ShortfallKg:             70,
				FilledKg:                70,
				Note:                    "70 kg stok dialihkan otomatis ke petani cadangan di Kec. Lembang karena kendala cuaca.",
				CreatedAt:               mustTimestamp("2026-12-11T14:00:00Z"),
			},
		}
		if err := tx.Clauses(onConflict).Create(&repoolingEvents).Error; err != nil {
			return err
		}

		return nil
	})
}
