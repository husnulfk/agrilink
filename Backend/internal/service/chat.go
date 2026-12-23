package service

import (
	"context"
	"errors"
	"strings"
	"time"

	"agrilink/internal/model"

	"gorm.io/gorm"
)

// ChatService manages live-synced conversations between buyers and farmers.
type ChatService struct {
	db       *gorm.DB
	activity *ActivityService
}

func NewChatService(db *gorm.DB) *ChatService {
	return &ChatService{db: db, activity: NewActivityService(db)}
}

type ChatThreadView struct {
	ChatID        string              `json:"chat_id"`
	OrderID       string              `json:"order_id,omitempty"`
	InvoiceNumber string              `json:"invoice_number,omitempty"`
	StockID       string              `json:"stock_id,omitempty"`
	CommoditySlug string              `json:"commodity_slug"`
	CommodityName string              `json:"commodity_name"`
	QtyKg         float64             `json:"qty_kg"`
	BuyerID       string              `json:"buyer_id"`
	BuyerName     string              `json:"buyer_name"`
	BuyerArea     string              `json:"buyer_area"`
	FarmerID      string              `json:"farmer_id"`
	FarmerName    string              `json:"farmer_name"`
	FarmerArea    string              `json:"farmer_area"`
	LastMessage   string              `json:"last_message,omitempty"`
	LastMessageAt string              `json:"last_message_at"`
	Messages      []model.ChatMessage `json:"messages,omitempty"`
}

type OpenThreadInput struct {
	StockID        string
	OrderID        string
	FarmerID       string
	BuyerID        string
	QtyKg          float64
	InitialMessage string
}

// ListThreads returns all chat threads belonging to the authenticated buyer or farmer.
func (s *ChatService) ListThreads(ctx context.Context, userID string) ([]ChatThreadView, error) {
	var threads []model.ChatThread
	if err := s.db.WithContext(ctx).
		Where("buyer_id = ? OR farmer_id = ?", userID, userID).
		Order("last_message_at DESC, created_at DESC").
		Find(&threads).Error; err != nil {
		return nil, err
	}
	return s.hydrateThreads(ctx, threads, false)
}

// OpenOrCreateThread returns an existing conversation for the same buyer, farmer, and commodity, or creates one.
func (s *ChatService) OpenOrCreateThread(ctx context.Context, userID, role string, in OpenThreadInput) (*ChatThreadView, error) {
	var buyerID, farmerID, stockID, orderID, invoiceNo, slug, name string
	qty := in.QtyKg

	if role == model.RoleBuyer {
		buyerID = userID
		farmerID = strings.TrimSpace(in.FarmerID)
	} else {
		farmerID = userID
		buyerID = strings.TrimSpace(in.BuyerID)
	}

	if in.OrderID != "" {
		var order model.Order
		if err := s.db.WithContext(ctx).Preload("Allocations").First(&order, "id = ?", in.OrderID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil, ErrNotFound
			}
			return nil, err
		}
		if role == model.RoleBuyer && order.BuyerID != userID {
			return nil, ErrForbidden
		}
		orderID = order.ID
		invoiceNo = order.InvoiceNumber
		buyerID = order.BuyerID
		slug = order.CommoditySlug
		name = order.Commodity
		if qty <= 0 {
			qty = order.TotalVolumeKg
		}
		if farmerID == "" && len(order.Allocations) > 0 {
			farmerID = order.Allocations[0].FarmerID
			stockID = order.Allocations[0].StockID
		}
	}

	if in.StockID != "" {
		var stock model.FarmerStock
		if err := s.db.WithContext(ctx).First(&stock, "id = ?", in.StockID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil, ErrNotFound
			}
			return nil, err
		}
		stockID = stock.ID
		farmerID = stock.FarmerID
		slug = stock.CommoditySlug
		name = stock.Title
		if name == "" {
			name = stock.Commodity
		}
		if qty <= 0 {
			qty = stock.MinOrderKg
		}
	}

	if buyerID == "" || farmerID == "" {
		return nil, ErrInvalidInput
	}
	if slug == "" {
		slug = "umum"
		name = "Diskusi Pesanan"
	}

	var thread model.ChatThread
	err := s.db.WithContext(ctx).
		Where("buyer_id = ? AND farmer_id = ? AND commodity_slug = ?", buyerID, farmerID, slug).
		First(&thread).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		now := time.Now().UTC()
		thread = model.ChatThread{
			ID:            "chat_" + shortID(),
			OrderID:       orderID,
			InvoiceNumber: invoiceNo,
			StockID:       stockID,
			CommoditySlug: slug,
			CommodityName: name,
			QtyKg:         qty,
			BuyerID:       buyerID,
			FarmerID:      farmerID,
			LastMessageAt: now,
		}
		if err := s.db.WithContext(ctx).Create(&thread).Error; err != nil {
			return nil, err
		}
	} else if err != nil {
		return nil, err
	}

	if msg := strings.TrimSpace(in.InitialMessage); msg != "" {
		if _, err := s.SendMessage(ctx, userID, role, thread.ID, msg); err != nil {
			return nil, err
		}
	}

	return s.GetThreadWithMessages(ctx, userID, thread.ID)
}

// GetThreadWithMessages enforces participant access and returns thread metadata plus ordered messages.
func (s *ChatService) GetThreadWithMessages(ctx context.Context, userID, threadID string) (*ChatThreadView, error) {
	var thread model.ChatThread
	if err := s.db.WithContext(ctx).First(&thread, "id = ?", threadID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if thread.BuyerID != userID && thread.FarmerID != userID {
		return nil, ErrForbidden
	}

	views, err := s.hydrateThreads(ctx, []model.ChatThread{thread}, true)
	if err != nil {
		return nil, err
	}
	return &views[0], nil
}

// SendMessage appends a message to a thread, updates LastMessageAt, and notifies the other participant.
func (s *ChatService) SendMessage(ctx context.Context, userID, role, threadID, text string) (*model.ChatMessage, error) {
	clean := strings.TrimSpace(text)
	if clean == "" {
		return nil, ErrInvalidInput
	}

	var created *model.ChatMessage
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var thread model.ChatThread
		if err := tx.First(&thread, "id = ?", threadID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if thread.BuyerID != userID && thread.FarmerID != userID {
			return ErrForbidden
		}

		now := time.Now().UTC()
		msg := &model.ChatMessage{
			ID:         "msg_" + shortID(),
			ThreadID:   thread.ID,
			SenderID:   userID,
			SenderRole: role,
			Body:       clean,
			CreatedAt:  now,
		}
		if err := tx.Create(msg).Error; err != nil {
			return err
		}
		if err := tx.Model(&thread).Update("last_message_at", now).Error; err != nil {
			return err
		}

		recipientID := thread.FarmerID
		recipientRole := model.RoleFarmer
		if userID == thread.FarmerID {
			recipientID = thread.BuyerID
			recipientRole = model.RoleBuyer
		}
		preview := clean
		if len(preview) > 120 {
			preview = preview[:117] + "..."
		}
		if err := s.activity.Notify(ctx, tx, NotificationInput{
			UserID:     recipientID,
			UserRole:   recipientRole,
			Type:       model.NotifChatMessage,
			Title:      "Pesan Baru: " + thread.CommodityName,
			Message:    preview,
			EntityType: model.EntityChatThread,
			EntityID:   thread.ID,
		}); err != nil {
			return err
		}
		if err := s.activity.RecordAudit(ctx, tx, AuditInput{
			ActorID:    userID,
			ActorRole:  role,
			Action:     model.AuditActionChatMessageSent,
			EntityType: model.EntityChatThread,
			EntityID:   thread.ID,
		}); err != nil {
			return err
		}

		created = msg
		return nil
	})
	return created, err
}

func (s *ChatService) hydrateThreads(ctx context.Context, threads []model.ChatThread, includeMessages bool) ([]ChatThreadView, error) {
	if len(threads) == 0 {
		return []ChatThreadView{}, nil
	}

	userIDSet := make(map[string]struct{}, len(threads)*2)
	threadIDs := make([]string, 0, len(threads))
	for _, t := range threads {
		userIDSet[t.BuyerID] = struct{}{}
		userIDSet[t.FarmerID] = struct{}{}
		threadIDs = append(threadIDs, t.ID)
	}

	var users []model.User
	if err := s.db.WithContext(ctx).Where("id IN ?", mapKeys(userIDSet)).Find(&users).Error; err != nil {
		return nil, err
	}
	userMap := make(map[string]model.User, len(users))
	for _, u := range users {
		userMap[u.ID] = u
	}

	var allMsgs []model.ChatMessage
	if err := s.db.WithContext(ctx).Where("thread_id IN ?", threadIDs).Order("created_at ASC").Find(&allMsgs).Error; err != nil {
		return nil, err
	}
	msgsByThread := make(map[string][]model.ChatMessage, len(threads))
	for _, m := range allMsgs {
		msgsByThread[m.ThreadID] = append(msgsByThread[m.ThreadID], m)
	}

	views := make([]ChatThreadView, 0, len(threads))
	for _, t := range threads {
		buyer := userMap[t.BuyerID]
		farmer := userMap[t.FarmerID]
		msgs := msgsByThread[t.ID]
		lastMsg := ""
		if len(msgs) > 0 {
			lastMsg = msgs[len(msgs)-1].Body
		}
		v := ChatThreadView{
			ChatID:        t.ID,
			OrderID:       t.OrderID,
			InvoiceNumber: t.InvoiceNumber,
			StockID:       t.StockID,
			CommoditySlug: t.CommoditySlug,
			CommodityName: t.CommodityName,
			QtyKg:         t.QtyKg,
			BuyerID:       t.BuyerID,
			BuyerName:     buyer.Name,
			BuyerArea:     formatDistrictRegency(buyer.District, buyer.Regency),
			FarmerID:      t.FarmerID,
			FarmerName:    farmer.Name,
			FarmerArea:    formatDistrictRegency(farmer.District, farmer.Regency),
			LastMessage:   lastMsg,
			LastMessageAt: t.LastMessageAt.UTC().Format(time.RFC3339),
		}
		if includeMessages {
			if msgs == nil {
				msgs = []model.ChatMessage{}
			}
			v.Messages = msgs
		}
		views = append(views, v)
	}
	return views, nil
}
