package database

import (
	"time"

	"agrilink/internal/model"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func mustDate(s string) time.Time {
	t, _ := time.Parse("2006-01-02", s)
	return t
}

// Seed inserts idempotent dummy data (curated Bapanas/SILINDA prices & Jabar farmer stocks)
// so Modul 1 flows (Smart Pooling, price warnings, H-3 re-pooling, handover) work out of the box.
func Seed(db *gorm.DB) error {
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

	if err := db.Clauses(clause.OnConflict{DoNothing: true}).Create(&prices).Error; err != nil {
		return err
	}

	stocks := []model.FarmerStock{
		// Primary Bandung Barat cluster (~12-14 km from Kota Bandung) for 500 kg Cabai Merah Keriting demo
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
		// Reserve farmers in Lembang & Cisarua for automatic H-3 re-pooling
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
		// Tomat Merah stocks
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

	return db.Clauses(clause.OnConflict{DoNothing: true}).Create(&stocks).Error
}
