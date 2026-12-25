package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"agrilink/internal/config"
	"agrilink/internal/model"

	"gorm.io/gorm"
)

var (
	ErrMediaTooLarge    = errors.New("ukuran gambar melebihi batas maksimal")
	ErrMediaUnsupported = errors.New("format gambar harus WebP, JPG, atau PNG")
	ErrMediaEmpty       = errors.New("file gambar kosong")
)

var safeKeyRe = regexp.MustCompile(`[^a-zA-Z0-9_-]+`)

// MediaUploadResult describes a validated and persisted media asset.
type MediaUploadResult struct {
	URL         string `json:"url"`
	SizeBytes   int    `json:"size_bytes"`
	ContentType string `json:"content_type"`
}

// MediaService handles strict image validation, fixed-path avatar overwrite (zero orphan accumulation),
// and periodic lifecycle cleanup for temporary evidence files.
type MediaService struct {
	db  *gorm.DB
	cfg config.MediaConfig
}

func NewMediaService(db *gorm.DB, cfg config.MediaConfig) *MediaService {
	if cfg.UploadDir == "" {
		cfg.UploadDir = "./uploads"
	}
	if cfg.MaxAvatarBytes <= 0 {
		cfg.MaxAvatarBytes = 350 * 1024
	}
	if cfg.MaxEvidenceBytes <= 0 {
		cfg.MaxEvidenceBytes = 1024 * 1024
	}
	if cfg.EvidenceRetentionDays <= 0 {
		cfg.EvidenceRetentionDays = 60
	}
	_ = os.MkdirAll(filepath.Join(cfg.UploadDir, "avatars"), 0o755)
	_ = os.MkdirAll(filepath.Join(cfg.UploadDir, "evidence"), 0o755)
	return &MediaService{db: db, cfg: cfg}
}

func (s *MediaService) MaxAvatarBytes() int64 {
	return s.cfg.MaxAvatarBytes
}

func (s *MediaService) MaxEvidenceBytes() int64 {
	return s.cfg.MaxEvidenceBytes
}

// SaveAvatar validates an avatar image, overwrites any previous file for that userID
// (removing old extensions so stale files never accumulate), and updates users.avatar_url.
func (s *MediaService) SaveAvatar(ctx context.Context, userID string, data []byte) (*MediaUploadResult, error) {
	ext, mimeType, err := validateImageBytes(data, s.cfg.MaxAvatarBytes)
	if err != nil {
		return nil, err
	}

	safeID := sanitizeKey(userID)
	avatarDir := filepath.Join(s.cfg.UploadDir, "avatars")
	if err := os.MkdirAll(avatarDir, 0o755); err != nil {
		return nil, fmt.Errorf("create avatar dir: %w", err)
	}

	// Overwrite policy: remove any previous extension (e.g., .jpg -> .webp) for this user.
	removeMatchingPrefix(avatarDir, safeID+".")

	filename := fmt.Sprintf("%s.%s", safeID, ext)
	fullPath := filepath.Join(avatarDir, filename)
	if err := writeFileAtomic(fullPath, data); err != nil {
		return nil, fmt.Errorf("write avatar: %w", err)
	}

	publicURL := s.buildPublicURL(fmt.Sprintf("/uploads/avatars/%s?v=%d", filename, time.Now().UnixMilli()))
	if s.db != nil {
		if err := s.db.WithContext(ctx).
			Model(&model.User{}).
			Where("id = ?", userID).
			Update("avatar_url", publicURL).Error; err != nil {
			return nil, fmt.Errorf("update user avatar_url: %w", err)
		}
	}

	return &MediaUploadResult{
		URL:         publicURL,
		SizeBytes:   len(data),
		ContentType: mimeType,
	}, nil
}

// DeleteAvatar removes the user's stored avatar file(s) and clears users.avatar_url.
func (s *MediaService) DeleteAvatar(ctx context.Context, userID string) error {
	safeID := sanitizeKey(userID)
	avatarDir := filepath.Join(s.cfg.UploadDir, "avatars")
	removeMatchingPrefix(avatarDir, safeID+".")

	if s.db != nil {
		if err := s.db.WithContext(ctx).
			Model(&model.User{}).
			Where("id = ?", userID).
			Update("avatar_url", "").Error; err != nil {
			return fmt.Errorf("clear user avatar_url: %w", err)
		}
	}
	return nil
}

// SaveEvidence validates and stores compressed evidence/stock photos under uploads/evidence/<category>/
// so the background lifecycle worker can automatically prune expired files.
func (s *MediaService) SaveEvidence(_ context.Context, category, ownerID string, data []byte) (*MediaUploadResult, error) {
	ext, mimeType, err := validateImageBytes(data, s.cfg.MaxEvidenceBytes)
	if err != nil {
		return nil, err
	}

	cat := normalizeCategory(category)
	safeOwner := sanitizeKey(ownerID)
	dir := filepath.Join(s.cfg.UploadDir, "evidence", cat)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, fmt.Errorf("create evidence dir: %w", err)
	}

	filename := fmt.Sprintf("%s_%d.%s", safeOwner, time.Now().UnixMilli(), ext)
	fullPath := filepath.Join(dir, filename)
	if err := writeFileAtomic(fullPath, data); err != nil {
		return nil, fmt.Errorf("write evidence: %w", err)
	}

	publicURL := s.buildPublicURL(fmt.Sprintf("/uploads/evidence/%s/%s", cat, filename))
	return &MediaUploadResult{
		URL:         publicURL,
		SizeBytes:   len(data),
		ContentType: mimeType,
	}, nil
}

// CleanupExpiredEvidence deletes evidence files older than EvidenceRetentionDays to prevent disk bloat.
func (s *MediaService) CleanupExpiredEvidence(now time.Time) (int, int64) {
	cutoff := now.AddDate(0, 0, -s.cfg.EvidenceRetentionDays)
	root := filepath.Join(s.cfg.UploadDir, "evidence")
	var deletedCount int
	var freedBytes int64

	_ = filepath.WalkDir(root, func(path string, d os.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return nil
		}
		info, statErr := d.Info()
		if statErr != nil {
			return nil
		}
		if info.ModTime().Before(cutoff) {
			if rmErr := os.Remove(path); rmErr == nil {
				deletedCount++
				freedBytes += info.Size()
			}
		}
		return nil
	})

	return deletedCount, freedBytes
}

// StartCleanupWorker periodically removes expired evidence files in the background.
func (s *MediaService) StartCleanupWorker(ctx context.Context, interval time.Duration, logger *slog.Logger) {
	if interval <= 0 {
		interval = 6 * time.Hour
	}
	run := func() {
		count, bytes := s.CleanupExpiredEvidence(time.Now())
		if count > 0 && logger != nil {
			logger.Info("media lifecycle cleanup completed", "deleted_files", count, "freed_bytes", bytes)
		}
	}

	run()
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			run()
		}
	}
}

func (s *MediaService) buildPublicURL(relPath string) string {
	if s.cfg.PublicBaseURL != "" {
		return s.cfg.PublicBaseURL + relPath
	}
	return relPath
}

func validateImageBytes(data []byte, maxBytes int64) (ext string, mimeType string, err error) {
	if len(data) == 0 {
		return "", "", ErrMediaEmpty
	}
	if int64(len(data)) > maxBytes {
		return "", "", ErrMediaTooLarge
	}

	mimeType = http.DetectContentType(data)
	switch mimeType {
	case "image/webp":
		return "webp", mimeType, nil
	case "image/jpeg":
		return "jpg", mimeType, nil
	case "image/png":
		return "png", mimeType, nil
	default:
		return "", "", ErrMediaUnsupported
	}
}

func sanitizeKey(raw string) string {
	clean := safeKeyRe.ReplaceAllString(strings.TrimSpace(raw), "")
	if clean == "" {
		return "anon"
	}
	if len(clean) > 64 {
		return clean[:64]
	}
	return clean
}

func normalizeCategory(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "handover":
		return "handover"
	case "complaint":
		return "complaint"
	case "stock":
		return "stock"
	default:
		return "general"
	}
}

func removeMatchingPrefix(dir, prefix string) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		if strings.HasPrefix(entry.Name(), prefix) {
			_ = os.Remove(filepath.Join(dir, entry.Name()))
		}
	}
}

func writeFileAtomic(dest string, data []byte) error {
	tmp := dest + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, dest)
}
