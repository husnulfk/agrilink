package database

import (
	"fmt"

	"agrilink/internal/model"
)

// curatedMarketPrices returns a 7-day curated snapshot (2026-12-05..2026-12-11) for Jawa Barat
// plus SILINDA Jabar regency-level references (Bandung Barat, Kota Bandung, Garut).
func curatedMarketPrices() []model.MarketPrice {
	const src = "API Harga Pangan Bapanas & Kurasi SILINDA Jabar"
	updatedAt := mustTimestamp("2026-12-11T08:00:00Z")

	type dailyPoint struct {
		date     string
		producer int64
		consumer int64
	}
	type series struct {
		latestID      string
		commodity     string
		commoditySlug string
		region        string
		regionSlug    string
		anomaly       string
		anomalyIdx    float64
		points        []dailyPoint
	}

	datasets := []series{
		{
			latestID:      "mp_cabai_merah_keriting_jabar",
			commodity:     "Cabai Merah Keriting",
			commoditySlug: "cabai_merah_keriting",
			region:        "Jawa Barat",
			regionSlug:    "jawa_barat",
			anomaly:       "NORMAL",
			anomalyIdx:    2.1,
			points: []dailyPoint{
				{"2026-12-05", 21500, 29500},
				{"2026-12-06", 21800, 30000},
				{"2026-12-07", 22000, 30200},
				{"2026-12-08", 21900, 30000},
				{"2026-12-09", 22200, 30500},
				{"2026-12-10", 22400, 30800},
				{"2026-12-11", 22500, 31000},
			},
		},
		{
			latestID:      "mp_cabai_rawit_merah_jabar",
			commodity:     "Cabai Rawit Merah",
			commoditySlug: "cabai_rawit_merah",
			region:        "Jawa Barat",
			regionSlug:    "jawa_barat",
			anomaly:       "NORMAL",
			anomalyIdx:    3.5,
			points: []dailyPoint{
				{"2026-12-05", 33200, 42500},
				{"2026-12-06", 33500, 43000},
				{"2026-12-07", 33800, 43500},
				{"2026-12-08", 34000, 44000},
				{"2026-12-09", 34400, 44200},
				{"2026-12-10", 34700, 44600},
				{"2026-12-11", 35000, 45000},
			},
		},
		{
			latestID:      "mp_tomat_merah_jabar",
			commodity:     "Tomat Merah",
			commoditySlug: "tomat_merah",
			region:        "Jawa Barat",
			regionSlug:    "jawa_barat",
			anomaly:       "NORMAL",
			anomalyIdx:    1.2,
			points: []dailyPoint{
				{"2026-12-05", 9200, 13500},
				{"2026-12-06", 9300, 13600},
				{"2026-12-07", 9300, 13700},
				{"2026-12-08", 9400, 13800},
				{"2026-12-09", 9400, 13800},
				{"2026-12-10", 9500, 13900},
				{"2026-12-11", 9500, 14000},
			},
		},
		{
			latestID:      "mp_bawang_merah_jabar",
			commodity:     "Bawang Merah",
			commoditySlug: "bawang_merah",
			region:        "Jawa Barat",
			regionSlug:    "jawa_barat",
			anomaly:       "NORMAL",
			anomalyIdx:    2.8,
			points: []dailyPoint{
				{"2026-12-05", 26800, 34500},
				{"2026-12-06", 27000, 34800},
				{"2026-12-07", 27200, 35000},
				{"2026-12-08", 27500, 35200},
				{"2026-12-09", 27600, 35500},
				{"2026-12-10", 27800, 35800},
				{"2026-12-11", 28000, 36000},
			},
		},
		{
			latestID:      "mp_kentang_jabar",
			commodity:     "Kentang",
			commoditySlug: "kentang",
			region:        "Jawa Barat",
			regionSlug:    "jawa_barat",
			anomaly:       "NORMAL",
			anomalyIdx:    0.8,
			points: []dailyPoint{
				{"2026-12-05", 12800, 17500},
				{"2026-12-06", 12800, 17600},
				{"2026-12-07", 12900, 17700},
				{"2026-12-08", 12900, 17800},
				{"2026-12-09", 13000, 17900},
				{"2026-12-10", 13000, 18000},
				{"2026-12-11", 13000, 18000},
			},
		},
		// SILINDA Jabar regency-level curated snapshot (Kabupaten Bandung Barat)
		{
			latestID:      "mp_cabai_merah_keriting_kbb",
			commodity:     "Cabai Merah Keriting",
			commoditySlug: "cabai_merah_keriting",
			region:        "Kabupaten Bandung Barat",
			regionSlug:    "kabupaten_bandung_barat",
			anomaly:       "NORMAL",
			anomalyIdx:    1.8,
			points: []dailyPoint{
				{"2026-12-05", 21000, 28500},
				{"2026-12-06", 21200, 28800},
				{"2026-12-07", 21500, 29000},
				{"2026-12-08", 21500, 29200},
				{"2026-12-09", 21800, 29500},
				{"2026-12-10", 21900, 29800},
				{"2026-12-11", 22000, 30000},
			},
		},
	}

	var out []model.MarketPrice
	for _, ds := range datasets {
		for i, p := range ds.points {
			id := fmt.Sprintf("mp_%s_%s_%s", ds.commoditySlug, ds.regionSlug, p.date)
			if i == len(ds.points)-1 && ds.latestID != "" {
				id = ds.latestID
			}
			out = append(out, model.MarketPrice{
				ID:                 id,
				Commodity:          ds.commodity,
				CommoditySlug:      ds.commoditySlug,
				Region:             ds.region,
				RegionSlug:         ds.regionSlug,
				ProducerPricePerKg: p.producer,
				ConsumerPricePerKg: p.consumer,
				AnomalyStatus:      ds.anomaly,
				AnomalyIndex:       ds.anomalyIdx,
				Source:             src,
				PriceDate:          mustDate(p.date),
				UpdatedAt:          updatedAt,
			})
		}
	}
	return out
}
