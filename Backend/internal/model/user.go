package model

import "time"

const (
	RoleFarmer = "FARMER"
	RoleBuyer  = "BUYER"
)

// User represents an authenticated AgriLink account (Petani/Poktan or Pembeli B2B/UMKM).
type User struct {
	ID                    string    `gorm:"primaryKey;size:64" json:"user_id"`
	Name                  string    `gorm:"size:120;not null" json:"name"`
	Email                 string    `gorm:"size:160;uniqueIndex;not null" json:"email"`
	Phone                 string    `gorm:"size:32" json:"phone,omitempty"`
	PasswordHash          string    `gorm:"size:255;not null" json:"-"`
	Role                  string    `gorm:"size:16;index;not null" json:"role"`
	District              string    `gorm:"size:100" json:"district,omitempty"`
	Regency               string    `gorm:"size:120" json:"regency,omitempty"`
	Lat                   float64   `json:"lat,omitempty"`
	Lng                   float64   `json:"lng,omitempty"`
	PreferredDeliverySlot  string    `gorm:"size:40;default:'05.00 - 07.00 WIB'" json:"preferred_delivery_slot,omitempty"`
	DefaultDeliveryAddress string    `gorm:"size:300" json:"default_delivery_address,omitempty"`
	DefaultDeliveryNote    string    `gorm:"size:300" json:"default_delivery_note,omitempty"`
	BankAccount            string    `gorm:"size:160" json:"bank_account,omitempty"`
	Bio                    string    `gorm:"size:500" json:"bio,omitempty"`
	ResponseTime          string    `gorm:"size:100" json:"response_time,omitempty"`
	HarvestWindow         string    `gorm:"size:120" json:"harvest_window,omitempty"`
	Facility              string    `gorm:"size:200" json:"facility,omitempty"`
	AvatarURL             string    `gorm:"size:255" json:"avatar_url,omitempty"`
	CreatedAt             time.Time `json:"created_at"`
	UpdatedAt             time.Time `json:"updated_at"`
}
