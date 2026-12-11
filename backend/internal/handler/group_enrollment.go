package handler

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"

	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

func (h *Handler) GroupPremium(w http.ResponseWriter, r *http.Request) {
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "authentication is required"})
		return
	}
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid group enrollment id"})
		return
	}
	groups := repository.NewGroupRepository(h.db)
	var schedule *model.GroupPremiumSchedule
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	switch {
	case r.Method == http.MethodGet:
		schedule, err = groups.GroupPremium(r.Context(), principal.UserID, id)
	case r.PathValue("action") == "payments":
		var payment model.GroupPremiumPayment
		if err = decoder.Decode(&payment); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payment request"})
			return
		}
		if err = payment.Validate(); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		err = groups.PayGroupPremium(r.Context(), principal.UserID, id, principal.Username, payment)
	case r.PathValue("action") == "":
		var request model.GroupPremiumSchedule
		if err = decoder.Decode(&request); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid premium schedule request"})
			return
		}
		if err = request.Validate(); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		err = groups.CreateGroupPremium(r.Context(), principal.UserID, id, principal.Username, request)
	default:
		http.NotFound(w, r)
		return
	}
	switch {
	case errors.Is(err, repository.ErrGroupEnrollmentNotFound):
		writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
	case errors.Is(err, repository.ErrGroupPremiumConflict):
		writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
	case errors.Is(err, repository.ErrGroupEnrollmentPeriod):
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "the first installment must be due by the coverage start and the last by the coverage end"})
	case err != nil:
		slog.Error("group premium", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not process group premium"})
	case r.Method == http.MethodGet:
		writeJSON(w, http.StatusOK, schedule)
	default:
		writeJSON(w, http.StatusCreated, nil)
	}
}

func writeGroupCoverageError(w http.ResponseWriter, err error) bool {
	if !errors.Is(err, repository.ErrGroupPremiumUnpaid) && !errors.Is(err, repository.ErrInvalidGroupCoverage) {
		return false
	}
	writeJSON(w, http.StatusUnprocessableEntity, map[string]string{"error": err.Error()})
	return true
}
