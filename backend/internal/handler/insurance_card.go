package handler

import (
	"context"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/pdf"
	"log/slog"
	"net/http"
	"strconv"
)

type InsuranceCardReader interface {
	InsuranceCard(context.Context, int64, int64, int64) (*model.InsuranceCard, error)
}

func NewWithInsuranceCardReader(reader InsuranceCardReader) *Handler {
	return &Handler{insuranceCards: reader}
}

func (h *Handler) DownloadInsuranceCard(w http.ResponseWriter, r *http.Request) {
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		writeJSON(w, 401, map[string]string{"error": "authentication is required"})
		return
	}
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeJSON(w, 400, map[string]string{"error": "member id must be a positive integer"})
		return
	}
	var policyID int64
	if value := r.URL.Query().Get("policy_id"); value != "" {
		policyID, err = strconv.ParseInt(value, 10, 64)
		if err != nil || policyID <= 0 {
			writeJSON(w, 400, map[string]string{"error": "package id must be a positive integer"})
			return
		}
	}
	card, err := h.insuranceCards.InsuranceCard(r.Context(), principal.UserID, id, policyID)
	if errors.Is(err, pgx.ErrNoRows) {
		writeJSON(w, 404, map[string]string{"error": "no active enrollment available for an insurance card in your organisations"})
		return
	}
	if err != nil {
		slog.Error("generate insurance card", "error", err)
		writeJSON(w, 500, map[string]string{"error": "could not generate insurance card"})
		return
	}
	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", `attachment; filename="insurance-card-`+strconv.FormatInt(id, 10)+`.pdf"`)
	w.Header().Set("Cache-Control", "no-store")
	w.Write(pdf.InsuranceCard(card))
}
