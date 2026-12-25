package response

import (
	"math"
	"net/http"

	"github.com/gin-gonic/gin"
)

type Meta struct {
	Page       int    `json:"page"`
	Limit      int    `json:"limit"`
	TotalItems int64  `json:"total_items"`
	TotalPages int    `json:"total_pages"`
	Suggestion string `json:"suggestion,omitempty"`
}

type SuccessEnvelope struct {
	Status string `json:"status"`
	Data   any    `json:"data,omitempty"`
	Meta   *Meta  `json:"meta,omitempty"`
}

type ErrorEnvelope struct {
	Status    string `json:"status"`
	ErrorCode string `json:"error_code"`
	Message   string `json:"message"`
}

func OK(c *gin.Context, data any) {
	c.JSON(http.StatusOK, SuccessEnvelope{
		Status: "success",
		Data:   data,
	})
}

func OKWithMeta(c *gin.Context, data any, page, limit int, total int64) {
	OKWithSearchMeta(c, data, page, limit, total, "")
}

func OKWithSearchMeta(c *gin.Context, data any, page, limit int, total int64, suggestion string) {
	totalPages := int(math.Ceil(float64(total) / float64(limit)))
	c.JSON(http.StatusOK, SuccessEnvelope{
		Status: "success",
		Data:   data,
		Meta: &Meta{
			Page:       page,
			Limit:      limit,
			TotalItems: total,
			TotalPages: totalPages,
			Suggestion: suggestion,
		},
	})
}

func Created(c *gin.Context, data any) {
	c.JSON(http.StatusCreated, SuccessEnvelope{
		Status: "success",
		Data:   data,
	})
}

func Fail(c *gin.Context, status int, errorCode, message string) {
	c.JSON(status, ErrorEnvelope{
		Status:    "error",
		ErrorCode: errorCode,
		Message:   message,
	})
}
