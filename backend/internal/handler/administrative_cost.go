package handler

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

type AdministrativeCostManager interface {
	List(context.Context, int64) ([]model.AdministrativeCost, error)
	Save(context.Context, int64, string, float64) (*model.AdministrativeCost, error)
}

func NewWithAdministrativeCosts(costs AdministrativeCostManager) *Handler {
	return &Handler{administrativeCosts: costs}
}

func (h *Handler) ListAdministrativeCosts(w http.ResponseWriter, r *http.Request) {
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		writeJSON(w, 401, map[string]string{"error": "authentication is required"})
		return
	}
	costs, err := h.administrativeCosts.List(r.Context(), principal.UserID)
	if err != nil {
		slog.Error("list administrative costs", "error", err)
		writeJSON(w, 500, map[string]string{"error": "Could not load administrative costs"})
		return
	}
	writeJSON(w, 200, costs)
}

func (h *Handler) SaveAdministrativeCost(w http.ResponseWriter, r *http.Request) {
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		writeJSON(w, 401, map[string]string{"error": "authentication is required"})
		return
	}
	var request struct {
		Month  string   `json:"month"`
		Amount *float64 `json:"amount"`
	}
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&request); err != nil {
		writeJSON(w, 400, map[string]string{"error": "Invalid request body"})
		return
	}
	if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		writeJSON(w, 400, map[string]string{"error": "Request body must contain one JSON object"})
		return
	}
	month, err := time.Parse("2006-01", request.Month)
	if err != nil || month.Year() < 1 || month.After(time.Now()) {
		writeJSON(w, 400, map[string]string{"error": "Select the current month or an earlier month using YYYY-MM"})
		return
	}
	if request.Amount == nil || math.IsNaN(*request.Amount) || math.IsInf(*request.Amount, 0) || *request.Amount < 0 || *request.Amount > 999999999999.99 || !administrativeCostPrecision(*request.Amount) {
		writeJSON(w, 400, map[string]string{"error": "Enter an amount between 0 and 999999999999.99 UGX, with at most two decimal places"})
		return
	}
	cost, err := h.administrativeCosts.Save(r.Context(), principal.UserID, request.Month, *request.Amount)
	if errors.Is(err, repository.ErrAdministrativeCostOrganisation) {
		writeJSON(w, 400, map[string]string{"error": err.Error()})
		return
	}
	if err != nil {
		slog.Error("save administrative cost", "error", err)
		writeJSON(w, 500, map[string]string{"error": "Could not save administrative cost"})
		return
	}
	writeJSON(w, 200, cost)
}

func administrativeCostPrecision(amount float64) bool {
	value := strconv.FormatFloat(amount, 'f', -1, 64)
	point := strings.IndexByte(value, '.')
	return point < 0 || len(value)-point-1 <= 2
}
