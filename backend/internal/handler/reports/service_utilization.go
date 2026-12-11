package reports

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/repository/reports"
)

func (h *Handler) ServiceUtilization(w http.ResponseWriter, r *http.Request) {
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		writeJSON(w, 401, map[string]string{"error": "authentication is required"})
		return
	}
	start, end := r.URL.Query().Get("start"), r.URL.Query().Get("end")
	if !validReportingPeriod(start, end, time.Now()) {
		writeJSON(w, 400, map[string]string{"error": "Select a valid reporting period of up to one year, ending today or earlier."})
		return
	}
	result, err := reports.ServiceUtilization(r.Context(), h.db, principal.UserID, start, end)
	if err != nil {
		slog.Error("service utilization report", "error", err)
		writeJSON(w, 500, map[string]string{"error": "Could not load service utilization report"})
		return
	}
	writeJSON(w, 200, result)
}
