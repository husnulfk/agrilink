package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"agrilink/internal/model"

	"gorm.io/gorm"
)

// RegionDistrict is a single kecamatan entry with authoritative coordinates.
type RegionDistrict struct {
	Name string  `json:"name"`
	Lat  float64 `json:"lat"`
	Lng  float64 `json:"lng"`
}

// RegionCity groups districts under a Kota/Kabupaten in Jawa Barat.
type RegionCity struct {
	Regency   string           `json:"regency"`
	Districts []RegionDistrict `json:"districts"`
}

var jabarRegionsData = []RegionCity{
	{
		Regency: "Kab. Bandung",
		Districts: []RegionDistrict{
			{Name: "Banjaran", Lat: -7.0472, Lng: 107.5886},
			{Name: "Ciwidey", Lat: -7.0942, Lng: 107.4567},
			{Name: "Pangalengan", Lat: -7.1764, Lng: 107.5675},
			{Name: "Rancabali", Lat: -7.1450, Lng: 107.3720},
		},
	},
	{
		Regency: "Kab. Bandung Barat",
		Districts: []RegionDistrict{
			{Name: "Cisarua", Lat: -6.8000, Lng: 107.5600},
			{Name: "Lembang", Lat: -6.8117, Lng: 107.6175},
			{Name: "Parongpong", Lat: -6.8012, Lng: 107.5758},
		},
	},
	{
		Regency: "Kab. Bogor",
		Districts: []RegionDistrict{
			{Name: "Cariu", Lat: -6.5060, Lng: 107.1290},
			{Name: "Ciawi", Lat: -6.6562, Lng: 106.8511},
			{Name: "Dramaga", Lat: -6.5600, Lng: 106.7300},
		},
	},
	{
		Regency: "Kab. Ciamis",
		Districts: []RegionDistrict{
			{Name: "Cijeungjing", Lat: -7.3310, Lng: 108.3890},
		},
	},
	{
		Regency: "Kab. Cianjur",
		Districts: []RegionDistrict{
			{Name: "Cipanas", Lat: -6.7354, Lng: 107.0392},
			{Name: "Cugenang", Lat: -6.8000, Lng: 107.0900},
			{Name: "Pacet", Lat: -6.7322, Lng: 107.0419},
			{Name: "Warungkondang", Lat: -6.8630, Lng: 107.1050},
		},
	},
	{
		Regency: "Kab. Cirebon",
		Districts: []RegionDistrict{
			{Name: "Gebang", Lat: -6.8260, Lng: 108.7350},
		},
	},
	{
		Regency: "Kab. Garut",
		Districts: []RegionDistrict{
			{Name: "Cisurupan", Lat: -7.2850, Lng: 107.8250},
			{Name: "Garut Kota", Lat: -7.2279, Lng: 107.9087},
			{Name: "Samarang", Lat: -7.2116, Lng: 107.8294},
			{Name: "Tarogong Kaler", Lat: -7.1920, Lng: 107.8820},
		},
	},
	{
		Regency: "Kab. Indramayu",
		Districts: []RegionDistrict{
			{Name: "Indramayu", Lat: -6.3265, Lng: 108.3200},
			{Name: "Jatibarang", Lat: -6.4730, Lng: 108.3080},
		},
	},
	{
		Regency: "Kab. Karawang",
		Districts: []RegionDistrict{
			{Name: "Karawang Barat", Lat: -6.3227, Lng: 107.3376},
			{Name: "Rengasdengklok", Lat: -6.1620, Lng: 107.2950},
			{Name: "Telagasari", Lat: -6.3220, Lng: 107.4190},
		},
	},
	{
		Regency: "Kab. Majalengka",
		Districts: []RegionDistrict{
			{Name: "Argapura", Lat: -6.8902, Lng: 108.3186},
			{Name: "Maja", Lat: -6.8870, Lng: 108.3050},
			{Name: "Majalengka", Lat: -6.8364, Lng: 108.2275},
		},
	},
	{
		Regency: "Kab. Pangandaran",
		Districts: []RegionDistrict{
			{Name: "Pangandaran", Lat: -7.6840, Lng: 108.6500},
		},
	},
	{
		Regency: "Kab. Purwakarta",
		Districts: []RegionDistrict{
			{Name: "Plered", Lat: -6.6980, Lng: 107.3670},
		},
	},
	{
		Regency: "Kab. Subang",
		Districts: []RegionDistrict{
			{Name: "Pagaden", Lat: -6.4530, Lng: 107.8010},
		},
	},
	{
		Regency: "Kab. Sukabumi",
		Districts: []RegionDistrict{
			{Name: "Cikidang", Lat: -6.8850, Lng: 106.6450},
		},
	},
	{
		Regency: "Kab. Sumedang",
		Districts: []RegionDistrict{
			{Name: "Sumedang Utara", Lat: -6.8380, Lng: 107.9210},
		},
	},
	{
		Regency: "Kota Bandung",
		Districts: []RegionDistrict{
			{Name: "Babakan Ciparay", Lat: -6.9255, Lng: 107.5795},
			{Name: "Bandung Wetan", Lat: -6.9039, Lng: 107.6186},
			{Name: "Coblong", Lat: -6.8915, Lng: 107.6107},
			{Name: "Sukasari", Lat: -6.8632, Lng: 107.5897},
		},
	},
	{
		Regency: "Kota Bogor",
		Districts: []RegionDistrict{
			{Name: "Bogor Tengah", Lat: -6.5892, Lng: 106.8065},
			{Name: "Sukasari", Lat: -6.6156, Lng: 106.8116},
		},
	},
}

// ListJabarRegions returns the canonical list of West Java regencies/cities and districts.
func ListJabarRegions() []RegionCity {
	return jabarRegionsData
}

func normalizeCityName(raw string) string {
	s := strings.TrimSpace(raw)
	if strings.HasPrefix(strings.ToLower(s), "kabupaten ") {
		return "Kab. " + strings.TrimSpace(s[len("kabupaten "):])
	}
	return s
}

// LookupRegionCoords resolves accurate coordinates from city + district names.
func LookupRegionCoords(city, district string) (float64, float64, bool) {
	cLow := strings.ToLower(normalizeCityName(city))
	dLow := strings.ToLower(strings.TrimSpace(district))

	for _, reg := range jabarRegionsData {
		if strings.ToLower(reg.Regency) == cLow {
			for _, d := range reg.Districts {
				if strings.ToLower(d.Name) == dLow {
					return d.Lat, d.Lng, true
				}
			}
			if len(reg.Districts) > 0 {
				return reg.Districts[0].Lat, reg.Districts[0].Lng, true
			}
		}
	}
	// Fallback match by district name alone if city phrasing differs.
	if dLow != "" {
		for _, reg := range jabarRegionsData {
			for _, d := range reg.Districts {
				if strings.ToLower(d.Name) == dLow {
					return d.Lat, d.Lng, true
				}
			}
		}
	}
	return 0, 0, false
}

// AddressService manages buyer delivery addresses with transactional default handling.
type AddressService struct {
	db *gorm.DB
}

func NewAddressService(db *gorm.DB) *AddressService {
	return &AddressService{db: db}
}

type UpsertAddressInput struct {
	Label         string
	RecipientName string
	Phone         string
	DistrictName  string
	CityName      string
	FullAddress   string
	Latitude      *float64
	Longitude     *float64
	IsDefault     *bool
}

func (s *AddressService) ListAddresses(ctx context.Context, userID string) ([]model.BuyerAddress, error) {
	var list []model.BuyerAddress
	err := s.db.WithContext(ctx).
		Where("user_id = ?", userID).
		Order("is_default DESC, updated_at DESC").
		Find(&list).Error
	return list, err
}

func (s *AddressService) CreateAddress(ctx context.Context, userID string, in UpsertAddressInput) (*model.BuyerAddress, error) {
	label := strings.TrimSpace(in.Label)
	recipient := strings.TrimSpace(in.RecipientName)
	phone := strings.TrimSpace(in.Phone)
	district := strings.TrimSpace(in.DistrictName)
	city := normalizeCityName(in.CityName)
	fullAddr := strings.TrimSpace(in.FullAddress)

	if label == "" || recipient == "" || phone == "" || district == "" || city == "" || fullAddr == "" {
		return nil, fmt.Errorf("%w: semua kolom alamat wajib diisi", ErrInvalidInput)
	}

	var lat, lng float64
	if in.Latitude != nil && in.Longitude != nil && (*in.Latitude != 0 || *in.Longitude != 0) {
		lat, lng = *in.Latitude, *in.Longitude
	} else if rLat, rLng, ok := LookupRegionCoords(city, district); ok {
		lat, lng = rLat, rLng
	} else {
		var u model.User
		if err := s.db.WithContext(ctx).First(&u, "id = ?", userID).Error; err == nil && (u.Lat != 0 || u.Lng != 0) {
			lat, lng = u.Lat, u.Lng
		} else {
			return nil, fmt.Errorf("%w: wilayah kecamatan tidak dikenali", ErrInvalidInput)
		}
	}

	var created model.BuyerAddress
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var count int64
		if err := tx.Model(&model.BuyerAddress{}).Where("user_id = ?", userID).Count(&count).Error; err != nil {
			return err
		}
		isDefault := count == 0 || (in.IsDefault != nil && *in.IsDefault)
		if isDefault {
			if err := tx.Model(&model.BuyerAddress{}).Where("user_id = ?", userID).Update("is_default", false).Error; err != nil {
				return err
			}
		}

		created = model.BuyerAddress{
			ID:            "addr_" + shortID(),
			UserID:        userID,
			Label:         label,
			RecipientName: recipient,
			Phone:         phone,
			DistrictName:  district,
			CityName:      city,
			FullAddress:   fullAddr,
			Latitude:      lat,
			Longitude:     lng,
			IsDefault:     isDefault,
		}
		if err := tx.Create(&created).Error; err != nil {
			return err
		}
		if isDefault {
			_ = tx.Model(&model.User{}).Where("id = ?", userID).Updates(map[string]any{
				"default_delivery_address": fullAddr,
				"district":                 district,
				"regency":                  city,
				"lat":                      lat,
				"lng":                      lng,
			}).Error
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &created, nil
}

func (s *AddressService) UpdateAddress(ctx context.Context, userID, addressID string, in UpsertAddressInput) (*model.BuyerAddress, error) {
	var updated model.BuyerAddress
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var addr model.BuyerAddress
		if err := tx.First(&addr, "id = ?", addressID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if addr.UserID != userID {
			return ErrForbidden
		}

		if v := strings.TrimSpace(in.Label); v != "" {
			addr.Label = v
		}
		if v := strings.TrimSpace(in.RecipientName); v != "" {
			addr.RecipientName = v
		}
		if v := strings.TrimSpace(in.Phone); v != "" {
			addr.Phone = v
		}
		regionChanged := false
		if v := strings.TrimSpace(in.DistrictName); v != "" && v != addr.DistrictName {
			addr.DistrictName = v
			regionChanged = true
		}
		if v := normalizeCityName(in.CityName); v != "" && v != addr.CityName {
			addr.CityName = v
			regionChanged = true
		}
		if v := strings.TrimSpace(in.FullAddress); v != "" {
			addr.FullAddress = v
		}

		if in.Latitude != nil && in.Longitude != nil && (*in.Latitude != 0 || *in.Longitude != 0) {
			addr.Latitude = *in.Latitude
			addr.Longitude = *in.Longitude
		} else if regionChanged {
			if rLat, rLng, ok := LookupRegionCoords(addr.CityName, addr.DistrictName); ok {
				addr.Latitude = rLat
				addr.Longitude = rLng
			}
		}

		if in.IsDefault != nil && *in.IsDefault {
			if err := tx.Model(&model.BuyerAddress{}).
				Where("user_id = ? AND id <> ?", userID, addr.ID).
				Update("is_default", false).Error; err != nil {
				return err
			}
			addr.IsDefault = true
		}

		if err := tx.Save(&addr).Error; err != nil {
			return err
		}
		if addr.IsDefault {
			_ = tx.Model(&model.User{}).Where("id = ?", userID).Updates(map[string]any{
				"default_delivery_address": addr.FullAddress,
				"district":                 addr.DistrictName,
				"regency":                  addr.CityName,
				"lat":                      addr.Latitude,
				"lng":                      addr.Longitude,
			}).Error
		}
		updated = addr
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &updated, nil
}

func (s *AddressService) DeleteAddress(ctx context.Context, userID, addressID string) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var addr model.BuyerAddress
		if err := tx.First(&addr, "id = ?", addressID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if addr.UserID != userID {
			return ErrForbidden
		}
		wasDefault := addr.IsDefault
		if err := tx.Delete(&addr).Error; err != nil {
			return err
		}
		if wasDefault {
			var next model.BuyerAddress
			if err := tx.Where("user_id = ?", userID).Order("updated_at DESC").First(&next).Error; err == nil {
				_ = tx.Model(&next).Update("is_default", true).Error
				_ = tx.Model(&model.User{}).Where("id = ?", userID).Updates(map[string]any{
					"default_delivery_address": next.FullAddress,
					"district":                 next.DistrictName,
					"regency":                  next.CityName,
					"lat":                      next.Latitude,
					"lng":                      next.Longitude,
				}).Error
			}
		}
		return nil
	})
}
