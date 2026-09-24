package handler

import (
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

// DetermineMemberEligibility returns active cover and entitled services for a
// member. The optional as_of query parameter uses YYYY-MM-DD.
func (h *Handler) DetermineMemberEligibility(w http.ResponseWriter, r *http.Request) {
	memberNumber := strings.TrimSpace(r.PathValue("member_number"))
	if memberNumber == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "member number is required"})
		return
	}

	asOf := time.Now()
	if value := r.URL.Query().Get("as_of"); value != "" {
		var err error
		asOf, err = parseDate(value)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "as_of must use YYYY-MM-DD"})
			return
		}
	} else {
		asOf = time.Date(asOf.Year(), asOf.Month(), asOf.Day(), 0, 0, 0, 0, asOf.Location())
	}

	result, err := h.eligibility.Determine(r.Context(), memberNumber, asOf)
	if errors.Is(err, repository.ErrMemberNotFound) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "member not found"})
		return
	}
	if err != nil {
		slog.Error("determine member eligibility", "member_number", memberNumber, "as_of", asOf, "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to determine member eligibility"})
		return
	}
	writeJSON(w, http.StatusOK, result)
}
