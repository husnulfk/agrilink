package service

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"agrilink/internal/config"
)

func sampleJPEG() []byte {
	// Minimal JPEG magic header + padding recognized by http.DetectContentType
	return append([]byte{0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 'J', 'F', 'I', 'F', 0x00}, bytes.Repeat([]byte{0x01}, 32)...)
}

func sampleWebP() []byte {
	// Minimal RIFF/WEBP header recognized by http.DetectContentType
	return append([]byte("RIFF\x24\x00\x00\x00WEBPVP8 "), bytes.Repeat([]byte{0x00}, 28)...)
}

func TestMediaService_AvatarOverwriteAndDelete(t *testing.T) {
	tmp := t.TempDir()
	svc := NewMediaService(nil, config.MediaConfig{
		UploadDir:             tmp,
		MaxAvatarBytes:        350 * 1024,
		MaxEvidenceBytes:      1024 * 1024,
		EvidenceRetentionDays: 30,
	})

	// 1. Upload JPEG avatar
	res1, err := svc.SaveAvatar(context.Background(), "usr_001", sampleJPEG())
	if err != nil {
		t.Fatalf("expected jpeg upload success, got %v", err)
	}
	if !strings.Contains(res1.URL, "/uploads/avatars/usr_001.jpg?v=") {
		t.Fatalf("unexpected url: %s", res1.URL)
	}

	// 2. Upload WebP avatar for same user -> must overwrite/remove old .jpg
	res2, err := svc.SaveAvatar(context.Background(), "usr_001", sampleWebP())
	if err != nil {
		t.Fatalf("expected webp upload success, got %v", err)
	}
	if !strings.Contains(res2.URL, "/uploads/avatars/usr_001.webp?v=") {
		t.Fatalf("unexpected url: %s", res2.URL)
	}

	entries, err := os.ReadDir(filepath.Join(tmp, "avatars"))
	if err != nil {
		t.Fatalf("readdir failed: %v", err)
	}
	if len(entries) != 1 || entries[0].Name() != "usr_001.webp" {
		t.Fatalf("expected only usr_001.webp after overwrite, got %d files", len(entries))
	}

	// 3. Delete avatar -> must leave zero files
	if err := svc.DeleteAvatar(context.Background(), "usr_001"); err != nil {
		t.Fatalf("delete avatar failed: %v", err)
	}
	entries, _ = os.ReadDir(filepath.Join(tmp, "avatars"))
	if len(entries) != 0 {
		t.Fatalf("expected 0 avatar files after delete, got %d", len(entries))
	}
}

func TestMediaService_ValidationAndLifecycleCleanup(t *testing.T) {
	tmp := t.TempDir()
	svc := NewMediaService(nil, config.MediaConfig{
		UploadDir:             tmp,
		MaxAvatarBytes:        1024,
		MaxEvidenceBytes:      4096,
		EvidenceRetentionDays: 30,
	})

	// Reject non-image (SVG/HTML spoof)
	if _, err := svc.SaveAvatar(context.Background(), "usr_002", []byte("<svg><script>alert(1)</script></svg>")); err != ErrMediaUnsupported {
		t.Fatalf("expected ErrMediaUnsupported, got %v", err)
	}

	// Reject oversized avatar
	tooBig := append(sampleWebP(), bytes.Repeat([]byte{0x00}, 2048)...)
	if _, err := svc.SaveAvatar(context.Background(), "usr_002", tooBig); err != ErrMediaTooLarge {
		t.Fatalf("expected ErrMediaTooLarge, got %v", err)
	}

	// Save two evidence files: backdate one past retention, keep one fresh
	if _, err := svc.SaveEvidence(context.Background(), "handover", "ord_1", sampleWebP()); err != nil {
		t.Fatalf("save evidence failed: %v", err)
	}
	oldPath := filepath.Join(tmp, "evidence", "handover", "old_file.webp")
	if err := os.WriteFile(oldPath, sampleWebP(), 0o644); err != nil {
		t.Fatalf("write old evidence failed: %v", err)
	}
	oldTime := time.Now().AddDate(0, 0, -45)
	if err := os.Chtimes(oldPath, oldTime, oldTime); err != nil {
		t.Fatalf("chtimes failed: %v", err)
	}

	deleted, _ := svc.CleanupExpiredEvidence(time.Now())
	if deleted != 1 {
		t.Fatalf("expected 1 expired evidence file deleted, got %d", deleted)
	}
	if _, err := os.Stat(oldPath); !os.IsNotExist(err) {
		t.Fatalf("expected old evidence file to be removed")
	}
}
