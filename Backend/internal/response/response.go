package response

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

type SuccessEnvelope struct {
	Status string `json:"status"`
	Data   any    `json:"data,omitempty"`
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
