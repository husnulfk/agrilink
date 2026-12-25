package handler

import (
	"errors"
	"fmt"
	"io"
	"net/http"

	"agrilink/internal/middleware"
	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// MediaHandler handles size-capped, magic-byte-validated avatar and evidence image uploads.
type MediaHandler struct {
	svc *service.MediaService
}

func NewMediaHandler(svc *service.MediaService) *MediaHandler {
	return &MediaHandler{svc: svc}
}

// POST /v1/auth/me/avatar
func (h *MediaHandler) UploadAvatar(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	maxBytes := h.svc.MaxAvatarBytes()

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBytes+64*1024)
	file, _, err := c.Request.FormFile("file")
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_FILE", fmt.Sprintf("File foto wajib diunggah (maks. %d KB).", maxBytes/1024))
		return
	}
	defer file.Close()

	data, err := io.ReadAll(io.LimitReader(file, maxBytes+1))
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "READ_FAILED", "Gagal membaca file foto.")
		return
	}

	res, err := h.svc.SaveAvatar(c.Request.Context(), userID, data)
	if err != nil {
		handleMediaError(c, err, maxBytes)
		return
	}

	response.OK(c, gin.H{
		"avatar_url":   res.URL,
		"size_bytes":   res.SizeBytes,
		"content_type": res.ContentType,
	})
}

// DELETE /v1/auth/me/avatar
func (h *MediaHandler) DeleteAvatar(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	if err := h.svc.DeleteAvatar(c.Request.Context(), userID); err != nil {
		response.Fail(c, http.StatusInternalServerError, "DELETE_FAILED", "Gagal menghapus foto profil.")
		return
	}
	response.OK(c, gin.H{"deleted": true})
}

// POST /v1/media/evidence
func (h *MediaHandler) UploadEvidence(c *gin.Context) {
	userID := c.GetString(middleware.ContextUserIDKey)
	maxBytes := h.svc.MaxEvidenceBytes()

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBytes+64*1024)
	file, _, err := c.Request.FormFile("file")
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "INVALID_FILE", fmt.Sprintf("File bukti wajib diunggah (maks. %d KB).", maxBytes/1024))
		return
	}
	defer file.Close()

	category := c.PostForm("category")
	data, err := io.ReadAll(io.LimitReader(file, maxBytes+1))
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "READ_FAILED", "Gagal membaca file bukti.")
		return
	}

	res, err := h.svc.SaveEvidence(c.Request.Context(), category, userID, data)
	if err != nil {
		handleMediaError(c, err, maxBytes)
		return
	}

	response.Created(c, res)
}

func handleMediaError(c *gin.Context, err error, maxBytes int64) {
	switch {
	case errors.Is(err, service.ErrMediaTooLarge):
		response.Fail(c, http.StatusRequestEntityTooLarge, "FILE_TOO_LARGE", fmt.Sprintf("Ukuran gambar terlalu besar (maks. %d KB).", maxBytes/1024))
	case errors.Is(err, service.ErrMediaUnsupported):
		response.Fail(c, http.StatusUnsupportedMediaType, "UNSUPPORTED_MEDIA", err.Error())
	case errors.Is(err, service.ErrMediaEmpty):
		response.Fail(c, http.StatusBadRequest, "EMPTY_FILE", err.Error())
	default:
		response.Fail(c, http.StatusInternalServerError, "UPLOAD_FAILED", "Gagal menyimpan gambar.")
	}
}
