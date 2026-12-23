package database

import (
	"fmt"
	"time"

	"agrilink/internal/model"
)

// curatedMarketPrices returns a 7-day rolling snapshot ending today (WIB) for Jawa Barat
// plus SILINDA Jabar regency/city references (Kabupaten Bogor, Kota Bogor, Kabupaten Bandung Barat).
func curatedMarketPrices(now time.Time) []model.MarketPrice {
	const src = "API Harga Pangan Bapanas & Kurasi SILINDA Jabar"
	today := wibToday(now)
	updatedAt := now.UTC()

	type dailyPoint struct {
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
				{21500, 29500},
				{21800, 30000},
				{22000, 30200},
				{21900, 30000},
				{22200, 30500},
				{22400, 30800},
				{22500, 31000},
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
				{33200, 42500},
				{33500, 43000},
				{33800, 43500},
				{34000, 44000},
				{34400, 44200},
				{34700, 44600},
				{35000, 45000},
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
				{9200, 13500},
				{9300, 13600},
				{9300, 13700},
				{9400, 13800},
				{9400, 13800},
				{9500, 13900},
				{9500, 14000},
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
				{26800, 34500},
				{27000, 34800},
				{27200, 35000},
				{27500, 35200},
				{27600, 35500},
				{27800, 35800},
				{28000, 36000},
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
				{12800, 17500},
				{12800, 17600},
				{12900, 17700},
				{12900, 17800},
				{13000, 17900},
				{13000, 18000},
				{13000, 18000},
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
				{6200, 9500},
				{6300, 9600},
				{6400, 9800},
				{6500, 9900},
				{6400, 9800},
				{6600, 10000},
				{6500, 10000},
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
				{21000, 28500},
				{21200, 28800},
				{21500, 29000},
				{21500, 29200},
				{21800, 29500},
				{21900, 29800},
				{22000, 30000},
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
				{22000, 31500},
				{22200, 32000},
				{22500, 32500},
				{22800, 33000},
				{23000, 33500},
				{23200, 33800},
				{23500, 34000},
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
				{22200, 32000},
				{22500, 32500},
				{22800, 33000},
				{23000, 33500},
				{23200, 34000},
				{23500, 34500},
				{23800, 35000},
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
				{34500, 44000},
				{35000, 45000},
				{36000, 46500},
				{36500, 47500},
				{37500, 48500},
				{38500, 49500},
				{39000, 50000},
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
				{9400, 14000},
				{9500, 14000},
				{9500, 14200},
				{9600, 14300},
				{9600, 14400},
				{9700, 14500},
				{9800, 14500},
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
				{13000, 18000},
				{13000, 18000},
				{13100, 18200},
				{13200, 18300},
				{13200, 18400},
				{13300, 18500},
				{13500, 18500},
			},
		},
	}

	var out []model.MarketPrice
	for _, ds := range datasets {
		for i, p := range ds.points {
			daysAgo := len(ds.points) - 1 - i
			id := fmt.Sprintf("mp_%s_%s_d%d", ds.commoditySlug, ds.regionSlug, daysAgo)
			if daysAgo == 0 && ds.latestID != "" {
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
				PriceDate:          relDate(today, -daysAgo),
				UpdatedAt:          updatedAt,
			})
		}
	}
	return out
}
