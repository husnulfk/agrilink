package database

import (
	"agrilink/internal/model"

	"gorm.io/gorm"
)

// Migrate runs GORM AutoMigrate for all AgriLink schemas.
func Migrate(db *gorm.DB) error {
	return db.AutoMigrate(
		&model.User{},
		&model.Commodity{},
		&model.MarketPrice{},
		&model.FarmerStock{},
		&model.PoolingPackage{},
		&model.PoolingPackageItem{},
		&model.Order{},
		&model.OrderAllocation{},
		&model.RepoolingEvent{},
		&model.OrderComplaint{},
		&model.WhatsAppLog{},
		&model.AuditLog{},
		&model.Notification{},
		&model.CartItem{},
		&model.Review{},
		&model.ChatThread{},
		&model.ChatMessage{},
		&model.AIChatSession{},
		&model.AIChatMessage{},
		&model.BuyerAddress{},
	)
}
