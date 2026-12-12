package handler

import (
	"net/http"

	"agrilink/internal/response"
	"agrilink/internal/service"

	"github.com/gin-gonic/gin"
)

// MarketPriceHandler serves Modul 2 Price Benchmark endpoints (Open Data Jabar / Bapanas / SILINDA).
type MarketPriceHandler struct {
	svc *service.MarketPriceService
}

func NewMarketPriceHandler(svc *service.MarketPriceService) *MarketPriceHandler {
	return &MarketPriceHandler{svc: svc}
}

// GET /v1/market-prices/benchmark?commodity=cabai_merah_keriting&province=jawa_barat[&regency=kabupaten_bandung_barat]
func (h *MarketPriceHandler) GetBenchmark(c *gin.Context) {
	commodity := c.Query("commodity")
	if commodity == "" {
		response.Fail(c, http.StatusBadRequest, "MISSING_PARAMETERS", "parameter query 'commodity' wajib disertakan")
		return
	}
	region := firstNonEmpty(c.Query("regency"), c.Query("province"), service.DefaultRegionSlug)

	data, err := h.svc.GetBenchmark(c.Request.Context(), commodity, region)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, data)
}

// GET /v1/market-prices/benchmarks?province=jawa_barat
func (h *MarketPriceHandler) ListBenchmarks(c *gin.Context) {
	region := firstNonEmpty(c.Query("regency"), c.Query("province"), service.DefaultRegionSlug)
	data, err := h.svc.ListLatestBenchmarks(c.Request.Context(), region)
	if err != nil {
		handleServiceError(c, err)
		return
	}
	response.OK(c, data)
}
