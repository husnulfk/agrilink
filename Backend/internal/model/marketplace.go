package model

import "time"

// CartItem represents a buyer's shopping cart line item for a specific FarmerStock.
type CartItem struct {
	ID            string    `gorm:"primaryKey;size:64" json:"item_id"`
	BuyerID       string    `gorm:"size:64;uniqueIndex:idx_cart_buyer_stock,priority:1;not null" json:"buyer_id"`
	StockID       string    `gorm:"size:64;uniqueIndex:idx_cart_buyer_stock,priority:2;not null" json:"stock_id"`
	QuantityKg    float64   `gorm:"not null" json:"quantity_kg"`
	BidPricePerKg int64     `gorm:"not null" json:"bid_price_per_kg"`
	Checked       bool      `gorm:"not null;default:true" json:"checked"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// Review stores buyer ratings and feedback on a farmer's stock or completed order.
type Review struct {
	ID        string    `gorm:"primaryKey;size:64" json:"review_id"`
	StockID   string    `gorm:"size:64;index;not null" json:"stock_id"`
	OrderID   string    `gorm:"size:64;index" json:"order_id,omitempty"`
	FarmerID  string    `gorm:"size:64;index;not null" json:"farmer_id"`
	BuyerID   string    `gorm:"size:64;index;not null" json:"buyer_id"`
	BuyerName string    `gorm:"size:120;not null" json:"buyer_name"`
	Rating    int       `gorm:"not null" json:"rating"`
	Comment   string    `gorm:"type:text;not null" json:"comment"`
	CreatedAt time.Time `gorm:"index" json:"created_at"`
}

// ChatThread represents a live conversation between one buyer and one farmer tied to a product or order.
type ChatThread struct {
	ID            string        `gorm:"primaryKey;size:64" json:"chat_id"`
	OrderID       string        `gorm:"size:64;index" json:"order_id,omitempty"`
	InvoiceNumber string        `gorm:"size:64" json:"invoice_number,omitempty"`
	StockID       string        `gorm:"size:64;index" json:"stock_id,omitempty"`
	CommoditySlug string        `gorm:"size:120;not null" json:"commodity_slug"`
	CommodityName string        `gorm:"size:120;not null" json:"commodity_name"`
	QtyKg         float64       `gorm:"not null;default:0" json:"qty_kg"`
	BuyerID       string        `gorm:"size:64;index;not null" json:"buyer_id"`
	FarmerID      string        `gorm:"size:64;index;not null" json:"farmer_id"`
	LastMessageAt time.Time     `gorm:"index" json:"last_message_at"`
	Messages      []ChatMessage `gorm:"foreignKey:ThreadID;constraint:OnDelete:CASCADE" json:"messages,omitempty"`
	CreatedAt     time.Time     `json:"created_at"`
	UpdatedAt     time.Time     `json:"updated_at"`
}

// ChatMessage represents a single message in a ChatThread.
type ChatMessage struct {
	ID         string    `gorm:"primaryKey;size:64" json:"message_id"`
	ThreadID   string    `gorm:"size:64;index;not null" json:"thread_id"`
	SenderID   string    `gorm:"size:64;not null" json:"sender_id"`
	SenderRole string    `gorm:"size:16;not null" json:"sender_role"`
	Body       string    `gorm:"type:text;not null" json:"text"`
	CreatedAt  time.Time `gorm:"index" json:"created_at"`
}
