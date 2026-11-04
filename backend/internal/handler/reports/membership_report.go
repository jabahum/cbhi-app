package reports

import (
	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/repository/reports"
	"log/slog"
	"net/http"
)

func (h *Handler) MembershipReport(w http.ResponseWriter, r *http.Request) {
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "authentication is required"})
		return
	}
	report, err := reports.MembershipReport(r.Context(), h.db, principal.UserID)
	if err != nil {
		slog.Error("membership report", "error", err)
		writeJSON(w, 500, map[string]string{"error": "Could not load membership report"})
		return
	}
	writeJSON(w, 200, report)
}
