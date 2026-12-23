package database

import (
	"fmt"

	"agrilink/internal/model"
)

// curatedMarketPrices returns a 7-day curated snapshot (2026-12-16..2026-12-22) for Jawa Barat
// plus SILINDA Jabar regency/city references (Kabupaten Bogor, Kota Bogor, Kabupaten Bandung Barat).
func curatedMarketPrices() []model.MarketPrice {
	const src = "API Harga Pangan Bapanas & Kurasi SILINDA Jabar"
	updatedAt := mustTimestamp("2026-12-22T08:00:00Z")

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
				{"2026-12-16", 21500, 29500},
				{"2026-12-17", 21800, 30000},
				{"2026-12-18", 22000, 30200},
				{"2026-12-19", 21900, 30000},
				{"2026-12-20", 22200, 30500},
				{"2026-12-21", 22400, 30800},
				{"2026-12-22", 22500, 31000},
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
				{"2026-12-16", 33200, 42500},
				{"2026-12-17", 33500, 43000},
				{"2026-12-18", 33800, 43500},
				{"2026-12-19", 34000, 44000},
				{"2026-12-20", 34400, 44200},
				{"2026-12-21", 34700, 44600},
				{"2026-12-22", 35000, 45000},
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
				{"2026-12-16", 9200, 13500},
				{"2026-12-17", 9300, 13600},
				{"2026-12-18", 9300, 13700},
				{"2026-12-19", 9400, 13800},
				{"2026-12-20", 9400, 13800},
				{"2026-12-21", 9500, 13900},
				{"2026-12-22", 9500, 14000},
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
				{"2026-12-16", 26800, 34500},
				{"2026-12-17", 27000, 34800},
				{"2026-12-18", 27200, 35000},
				{"2026-12-19", 27500, 35200},
				{"2026-12-20", 27600, 35500},
				{"2026-12-21", 27800, 35800},
				{"2026-12-22", 28000, 36000},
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
				{"2026-12-16", 12800, 17500},
				{"2026-12-17", 12800, 17600},
				{"2026-12-18", 12900, 17700},
				{"2026-12-19", 12900, 17800},
				{"2026-12-20", 13000, 17900},
				{"2026-12-21", 13000, 18000},
				{"2026-12-22", 13000, 18000},
			},
		},
		{
			latestID:      "mp_kubis_hijau_jabar",
			commodity:     "Kubis Hijau Segar",
			commoditySlug: "kubis_hijau",
			region:        "Jawa Barat",
			regionSlug:    "jawa_barat",
			anomaly:       "NORMAL",
			anomalyIdx:    0.9,
			points: []dailyPoint{
				{"2026-12-16", 6200, 9500},
				{"2026-12-17", 6300, 9600},
				{"2026-12-18", 6400, 9800},
				{"2026-12-19", 6500, 9900},
				{"2026-12-20", 6400, 9800},
				{"2026-12-21", 6600, 10000},
				{"2026-12-22", 6500, 10000},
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
				{"2026-12-16", 21000, 28500},
				{"2026-12-17", 21200, 28800},
				{"2026-12-18", 21500, 29000},
				{"2026-12-19", 21500, 29200},
				{"2026-12-20", 21800, 29500},
				{"2026-12-21", 21900, 29800},
				{"2026-12-22", 22000, 30000},
			},
		},
		// SILINDA Jabar pilot curated snapshots (Kabupaten Bogor & Kota Bogor)
		{
			latestID:      "mp_cabai_merah_keriting_kab_bogor",
			commodity:     "Cabai Merah Keriting",
			commoditySlug: "cabai_merah_keriting",
			region:        "Kabupaten Bogor",
			regionSlug:    "kabupaten_bogor",
			anomaly:       "WATCH",
			anomalyIdx:    5.4,
			points: []dailyPoint{
				{"2026-12-16", 22000, 31500},
				{"2026-12-17", 22200, 32000},
				{"2026-12-18", 22500, 32500},
				{"2026-12-19", 22800, 33000},
				{"2026-12-20", 23000, 33500},
				{"2026-12-21", 23200, 33800},
				{"2026-12-22", 23500, 34000},
			},
		},
		{
			latestID:      "mp_cabai_merah_keriting_kota_bogor",
			commodity:     "Cabai Merah Keriting",
			commoditySlug: "cabai_merah_keriting",
			region:        "Kota Bogor",
			regionSlug:    "kota_bogor",
			anomaly:       "WATCH",
			anomalyIdx:    6.1,
			points: []dailyPoint{
				{"2026-12-16", 22200, 32000},
				{"2026-12-17", 22500, 32500},
				{"2026-12-18", 22800, 33000},
				{"2026-12-19", 23000, 33500},
				{"2026-12-20", 23200, 34000},
				{"2026-12-21", 23500, 34500},
				{"2026-12-22", 23800, 35000},
			},
		},
		{
			latestID:      "mp_cabai_rawit_merah_kota_bogor",
			commodity:     "Cabai Rawit Merah",
			commoditySlug: "cabai_rawit_merah",
			region:        "Kota Bogor",
			regionSlug:    "kota_bogor",
			anomaly:       "SPIKE",
			anomalyIdx:    11.2,
			points: []dailyPoint{
				{"2026-12-16", 34500, 44000},
				{"2026-12-17", 35000, 45000},
				{"2026-12-18", 36000, 46500},
				{"2026-12-19", 36500, 47500},
				{"2026-12-20", 37500, 48500},
				{"2026-12-21", 38500, 49500},
				{"2026-12-22", 39000, 50000},
			},
		},
		{
			latestID:      "mp_tomat_merah_kota_bogor",
			commodity:     "Tomat Merah",
			commoditySlug: "tomat_merah",
			region:        "Kota Bogor",
			regionSlug:    "kota_bogor",
			anomaly:       "NORMAL",
			anomalyIdx:    1.5,
			points: []dailyPoint{
				{"2026-12-16", 9400, 14000},
				{"2026-12-17", 9500, 14000},
				{"2026-12-18", 9500, 14200},
				{"2026-12-19", 9600, 14300},
				{"2026-12-20", 9600, 14400},
				{"2026-12-21", 9700, 14500},
				{"2026-12-22", 9800, 14500},
			},
		},
		{
			latestID:      "mp_kentang_kota_bogor",
			commodity:     "Kentang",
			commoditySlug: "kentang",
			region:        "Kota Bogor",
			regionSlug:    "kota_bogor",
			anomaly:       "NORMAL",
			anomalyIdx:    1.0,
			points: []dailyPoint{
				{"2026-12-16", 13000, 18000},
				{"2026-12-17", 13000, 18000},
				{"2026-12-18", 13100, 18200},
				{"2026-12-19", 13200, 18300},
				{"2026-12-20", 13200, 18400},
				{"2026-12-21", 13300, 18500},
				{"2026-12-22", 13500, 18500},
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
