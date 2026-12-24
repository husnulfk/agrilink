package service

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strings"
	"time"

	"agrilink/internal/model"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// CreateOrderComplaintInput defines a freshness/shrinkage complaint submitted by a buyer.
type CreateOrderComplaintInput struct {
	OrderID     string
	BuyerID     string
	Category    string // BUSUK | SUSUT_BERAT | MUTU_TIDAK_SESUAI
	DamagedKg   float64
	Description string
	PhotoURL    string
}

// PayEscrow simulates paying/locking or topping up Escrow DP on an active order.
func (s *Modul1Service) PayEscrow(ctx context.Context, orderID, buyerID, method string, dpPercent int) (*model.Order, error) {
	var updated *model.Order
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var order model.Order
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&order, "id = ?", orderID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if order.BuyerID != buyerID {
			return ErrForbidden
		}
		if order.OrderStatus == model.OrderStatusCancelled || order.OrderStatus == model.OrderStatusCompleted {
			return ErrConflict
		}

		payMethod := NormalizePaymentMethod(method)
		pct, dpAmount, _ := CalculateEscrowDP(order.TotalAmount, order.ShippingCost, dpPercent)
		if dpAmount < order.EscrowLockedAmount {
			dpAmount = order.EscrowLockedAmount
		}
		ref := order.EscrowRefCode
		if ref == "" {
			ref = "ESC-" + strings.ToUpper(shortID())
		}

		order.EscrowStatus = model.EscrowLocked
		order.EscrowPaymentMethod = payMethod
		order.EscrowDPPercent = pct
		order.EscrowDPAmount = dpAmount
		order.EscrowLockedAmount = dpAmount
		order.EscrowRefCode = ref
		if err := tx.Save(&order).Error; err != nil {
			return err
		}

		_ = s.activity.RecordAudit(ctx, tx, AuditInput{
			ActorID:    buyerID,
			ActorRole:  model.RoleBuyer,
			Action:     "ESCROW_PAYMENT_UPDATED",
			EntityType: model.EntityOrder,
			EntityID:   order.ID,
			Metadata: map[string]any{
				"payment_method": payMethod,
				"dp_percent":     pct,
				"locked_amount":  dpAmount,
				"escrow_ref":     ref,
			},
		})
		updated = &order
		return nil
	})
	return updated, err
}

// CancelOrder cancels an order before farmers confirm harvest, restores stock, and refunds simulated escrow.
func (s *Modul1Service) CancelOrder(ctx context.Context, orderID, buyerID, reason string) (*model.Order, error) {
	var cancelled *model.Order
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var order model.Order
		if err := tx.Preload("Allocations").Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&order, "id = ?", orderID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if order.BuyerID != buyerID {
			return ErrForbidden
		}
		switch order.OrderStatus {
		case model.OrderStatusWaitingFarmer, model.OrderStatusPartialOffered, model.OrderStatusRepoolingFailed:
		default:
			return fmt.Errorf("%w: pesanan yang sudah siap panen atau selesai tidak dapat dibatalkan", ErrConflict)
		}

		now := time.Now().UTC()
		cleanReason := strings.TrimSpace(reason)
		if cleanReason == "" {
			cleanReason = "Dibatalkan oleh pembeli sebelum batas konfirmasi panen"
		}

		// Restore allocated volumes to farmer_stocks in deterministic stock order.
		for _, a := range order.Allocations {
			if a.AllocationStatus == model.AllocStatusRejected || a.AllocationStatus == model.AllocStatusExpired {
				continue
			}
			var st model.FarmerStock
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&st, "id = ?", a.StockID).Error; err == nil {
				st.AllocatedVolumeKg = math.Max(0, st.AllocatedVolumeKg-a.AllocatedKg)
				st.AvailableVolumeKg += a.AllocatedKg
				st.PoolStatus = stockStatusFromVolumes(st.AllocatedVolumeKg, st.AvailableVolumeKg)
				if err := tx.Save(&st).Error; err != nil {
					return err
				}
			}
			a.AllocationStatus = model.AllocStatusRejected
			a.Reason = cleanReason
			if err := tx.Save(&a).Error; err != nil {
				return err
			}
			_ = s.activity.Notify(ctx, tx, NotificationInput{
				UserID:     a.FarmerID,
				UserRole:   model.RoleFarmer,
				Type:       model.NotifOrderRepooled,
				Title:      "Pesanan Dibatalkan Pembeli",
				Message:    fmt.Sprintf("Pesanan %s (%s) dibatalkan sebelum panen: %s. Kuota %.0f kg dikembalikan ke stok tersedia.", order.InvoiceNumber, order.Commodity, cleanReason, a.AllocatedKg),
				EntityType: model.EntityOrderAllocation,
				EntityID:   a.ID,
			})
		}

		order.OrderStatus = model.OrderStatusCancelled
		order.EscrowStatus = model.EscrowRefunded
		order.EscrowLockedAmount = 0
		order.CancelReason = cleanReason
		order.CancelledAt = &now
		if err := tx.Save(&order).Error; err != nil {
			return err
		}

		_ = s.activity.RecordAudit(ctx, tx, AuditInput{
			ActorID:    buyerID,
			ActorRole:  model.RoleBuyer,
			Action:     "ORDER_CANCELLED",
			EntityType: model.EntityOrder,
			EntityID:   order.ID,
			Metadata: map[string]any{
				"invoice_number": order.InvoiceNumber,
				"reason":         cleanReason,
				"escrow_status":  model.EscrowRefunded,
			},
		})
		cancelled = &order
		return nil
	})
	return cancelled, err
}

// CreateOrderComplaint files a freshness/shrinkage claim with a 12-hour SLA.
// Claims up to 15% of total order volume are auto-approved with simulated partial escrow refund.
func (s *Modul1Service) CreateOrderComplaint(ctx context.Context, in CreateOrderComplaintInput) (*model.OrderComplaint, error) {
	if in.DamagedKg <= 0 {
		return nil, fmt.Errorf("%w: berat barang rusak/susut harus lebih dari 0 kg", ErrInvalidInput)
	}
	cat := strings.ToUpper(strings.TrimSpace(in.Category))
	switch cat {
	case "BUSUK", "SUSUT_BERAT", "MUTU_TIDAK_SESUAI":
	default:
		return nil, fmt.Errorf("%w: kategori komplain harus BUSUK, SUSUT_BERAT, atau MUTU_TIDAK_SESUAI", ErrInvalidInput)
	}
	desc := strings.TrimSpace(in.Description)
	if len(desc) < 5 {
		return nil, fmt.Errorf("%w: deskripsi komplain minimal 5 karakter", ErrInvalidInput)
	}
	photo := strings.TrimSpace(in.PhotoURL)
	if len(photo) > 250000 {
		return nil, fmt.Errorf("%w: ukuran foto bukti terlalu besar (maksimal 250 KB)", ErrInvalidInput)
	}

	var created *model.OrderComplaint
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var order model.Order
		if err := tx.Preload("Allocations").Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&order, "id = ?", in.OrderID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if order.BuyerID != in.BuyerID {
			return ErrForbidden
		}
		if order.OrderStatus != model.OrderStatusConfirmed && order.OrderStatus != model.OrderStatusCompleted {
			return fmt.Errorf("%w: komplain hanya berlaku untuk pesanan siap kirim atau selesai", ErrConflict)
		}

		claim := int64(math.Round(in.DamagedKg * float64(order.AgreedPricePerKg)))
		if claim > order.TotalAmount {
			claim = order.TotalAmount
		}
		status := "OPEN"
		if in.DamagedKg <= order.TotalVolumeKg*0.15 {
			status = "AUTO_APPROVED"
			order.EscrowStatus = model.EscrowPartialRefund
			if err := tx.Save(&order).Error; err != nil {
				return err
			}
		}

		complaint := &model.OrderComplaint{
			ID:          "cmp_" + shortID(),
			OrderID:     order.ID,
			BuyerID:     in.BuyerID,
			Category:    cat,
			DamagedKg:   in.DamagedKg,
			ClaimAmount: claim,
			Description: desc,
			PhotoURL:    photo,
			Status:      status,
			SLADeadline: time.Now().UTC().Add(12 * time.Hour),
		}
		if err := tx.Create(complaint).Error; err != nil {
			return err
		}

		for _, a := range order.Allocations {
			_ = s.activity.Notify(ctx, tx, NotificationInput{
				UserID:     a.FarmerID,
				UserRole:   model.RoleFarmer,
				Type:       model.NotifOrderRepooled,
				Title:      "Laporan Komplain Mutu Segar",
				Message:    fmt.Sprintf("Pesanan %s mendapat klaim %s sebesar %.1f kg (estimasi Rp%d, status %s).", order.InvoiceNumber, cat, in.DamagedKg, claim, status),
				EntityType: model.EntityOrder,
				EntityID:   order.ID,
			})
		}
		_ = s.activity.RecordAudit(ctx, tx, AuditInput{
			ActorID:    in.BuyerID,
			ActorRole:  model.RoleBuyer,
			Action:     "ORDER_COMPLAINT_CREATED",
			EntityType: model.EntityOrder,
			EntityID:   order.ID,
			Metadata: map[string]any{
				"complaint_id": complaint.ID,
				"category":     cat,
				"damaged_kg":   in.DamagedKg,
				"claim_amount": claim,
				"status":       status,
			},
		})
		created = complaint
		return nil
	})
	return created, err
}

// ListFarmerWhatsAppLogs returns the latest 30 simulated WhatsApp SLA log entries for a farmer.
func (s *Modul1Service) ListFarmerWhatsAppLogs(ctx context.Context, farmerID string) ([]model.WhatsAppLog, error) {
	if farmerID == "" {
		return nil, ErrForbidden
	}
	var logs []model.WhatsAppLog
	err := s.db.WithContext(ctx).
		Where("farmer_id = ?", farmerID).
		Order("created_at DESC").
		Limit(30).
		Find(&logs).Error
	return logs, err
}

// ReplyWhatsAppLog simulates a farmer tapping a quick-reply button on a WhatsApp SLA 24h alert.
func (s *Modul1Service) ReplyWhatsAppLog(ctx context.Context, farmerID, logID, action string, confirmedKg float64, reason string) (*RespondAllocationOutput, error) {
	var waLog model.WhatsAppLog
	if err := s.db.WithContext(ctx).First(&waLog, "id = ?", logID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if waLog.FarmerID != farmerID {
		return nil, ErrForbidden
	}
	if waLog.Direction != "OUTBOUND" {
		return nil, ErrInvalidInput
	}

	res, err := s.RespondAllocation(ctx, RespondAllocationInput{
		AllocationID:      waLog.AllocationID,
		FarmerID:          farmerID,
		Action:            action,
		ConfirmedVolumeKg: confirmedKg,
		Reason:            reason,
	})
	if err != nil {
		return nil, err
	}

	replyText := fmt.Sprintf("TERIMA kuota %.0f kg via WhatsApp Bot.", confirmedKg)
	if action == "PARTIAL_OR_REJECT" {
		replyText = fmt.Sprintf("LAPOR KURANG (konfirmasi %.0f kg): %s", confirmedKg, strings.TrimSpace(reason))
	}

	_ = s.db.WithContext(ctx).Model(&waLog).Updates(map[string]any{
		"status":       "REPLIED",
		"action_taken": action,
	}).Error
	_ = s.db.WithContext(ctx).Create(&model.WhatsAppLog{
		ID:           "wa_" + shortID(),
		FarmerID:     farmerID,
		OrderID:      waLog.OrderID,
		AllocationID: waLog.AllocationID,
		Phone:        waLog.Phone,
		Direction:    "INBOUND",
		Message:      replyText,
		Status:       "REPLIED",
		ActionTaken:  action,
	}).Error
	return res, nil
}
