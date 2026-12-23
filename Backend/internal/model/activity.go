package model

import "time"

// Audit actor roles (in addition to RoleFarmer and RoleBuyer).
const (
	RoleSystem = "SYSTEM"
)

// Audit action constants.
const (
	AuditActionSignUp               = "AUTH_SIGNUP"
	AuditActionSignIn               = "AUTH_SIGNIN"
	AuditActionRefresh              = "AUTH_REFRESH"
	AuditActionPasswordResetReq     = "AUTH_PASSWORD_RESET_REQUESTED"
	AuditActionProfileUpdated       = "PROFILE_UPDATED"
	AuditActionStockCreated         = "STOCK_CREATED"
	AuditActionStockUpdated         = "STOCK_UPDATED"
	AuditActionSmartPoolSearched    = "SMART_POOL_SEARCHED"
	AuditActionOrderCreated         = "ORDER_CREATED"
	AuditActionAllocAccepted        = "ALLOCATION_ACCEPTED"
	AuditActionAllocPartialOrReject = "ALLOCATION_PARTIAL_OR_REJECTED"
	AuditActionAllocExpired         = "ALLOCATION_EXPIRED_REPOOLED"
	AuditActionHandoverCompleted    = "ORDER_HANDOVER_COMPLETED"
	AuditActionReviewCreated        = "REVIEW_CREATED"
	AuditActionChatMessageSent      = "CHAT_MESSAGE_SENT"
)

// Audit and notification entity types.
const (
	EntityUser            = "USER"
	EntityFarmerStock     = "FARMER_STOCK"
	EntityPoolingPackage  = "POOLING_PACKAGE"
	EntityOrder           = "ORDER"
	EntityOrderAllocation = "ORDER_ALLOCATION"
	EntityReview          = "REVIEW"
	EntityChatThread      = "CHAT_THREAD"
)

// Notification type constants.
const (
	NotifAllocOffered     = "ALLOCATION_OFFERED"
	NotifAllocReplacement = "ALLOCATION_REPLACEMENT_OFFERED"
	NotifAllocConfirmed   = "ALLOCATION_CONFIRMED"
	NotifOrderConfirmed   = "ORDER_CONFIRMED"
	NotifOrderRepooled    = "ORDER_REPOOLED"
	NotifOrderCompleted   = "ORDER_COMPLETED"
	NotifChatMessage      = "CHAT_MESSAGE"
)

// AuditLog records an immutable activity trail for FARMER, BUYER, and SYSTEM actions.
type AuditLog struct {
	ID         string    `gorm:"primaryKey;size:64" json:"audit_id"`
	ActorID    string    `gorm:"size:64;index:idx_audit_actor_time,priority:1;not null" json:"actor_id"`
	ActorRole  string    `gorm:"size:16;index;not null" json:"actor_role"`
	Action     string    `gorm:"size:64;index;not null" json:"action"`
	EntityType string    `gorm:"size:32;index:idx_audit_entity,priority:1;not null" json:"entity_type"`
	EntityID   string    `gorm:"size:64;index:idx_audit_entity,priority:2;not null" json:"entity_id"`
	Metadata   string    `gorm:"type:text;not null;default:'{}'" json:"-"`
	IPAddress  string    `gorm:"size:64" json:"ip_address,omitempty"`
	RequestID  string    `gorm:"size:64" json:"request_id,omitempty"`
	CreatedAt  time.Time `gorm:"index:idx_audit_actor_time,priority:2,sort:desc" json:"created_at"`
}

// Notification stores an in-app notification for a FARMER or BUYER.
type Notification struct {
	ID         string     `gorm:"primaryKey;size:64" json:"notification_id"`
	UserID     string     `gorm:"size:64;index:idx_notif_user_read_time,priority:1;not null" json:"user_id"`
	UserRole   string     `gorm:"size:16;not null" json:"user_role"`
	Type       string     `gorm:"size:48;index;not null" json:"type"`
	Title      string     `gorm:"size:160;not null" json:"title"`
	Message    string     `gorm:"size:500;not null" json:"message"`
	EntityType string     `gorm:"size:32" json:"entity_type,omitempty"`
	EntityID   string     `gorm:"size:64" json:"entity_id,omitempty"`
	IsRead     bool       `gorm:"index:idx_notif_user_read_time,priority:2;not null;default:false" json:"is_read"`
	ReadAt     *time.Time `json:"read_at,omitempty"`
	CreatedAt  time.Time  `gorm:"index:idx_notif_user_read_time,priority:3,sort:desc" json:"created_at"`
}
