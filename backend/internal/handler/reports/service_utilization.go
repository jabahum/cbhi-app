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
	start, err := time.Parse("2006-01-02", r.URL.Query().Get("start"))
	end, endErr := time.Parse("2006-01-02", r.URL.Query().Get("end"))
	if err != nil || endErr != nil || end.Before(start) || end.After(time.Now()) || end.Sub(start) > 366*24*time.Hour {
		writeJSON(w, 400, map[string]string{"error": "Select a valid reporting period of up to one year, ending today or earlier."})
		return
	}
	result, err := reports.ServiceUtilization(r.Context(), h.db, principal.UserID, start.Format("2006-01-02"), end.Format("2006-01-02"))
	if err != nil {
		slog.Error("service utilization report", "error", err)
		writeJSON(w, 500, map[string]string{"error": "Could not load service utilization report"})
		return
	}
	writeJSON(w, 200, result)
}
