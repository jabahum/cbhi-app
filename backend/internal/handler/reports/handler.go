package reports

import (
	"encoding/json"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
	"log/slog"
	"net/http"
	"time"
)

// Handler serves reports using the same database and authentication as the application.
type Handler struct{ db repository.DBTX }

func New(db repository.DBTX) *Handler { return &Handler{db: db} }

var reportingZone = time.FixedZone("EAT", 3*60*60)

func validReportingPeriod(startDate, endDate string, now time.Time) bool {
	start, startErr := time.Parse(time.DateOnly, startDate)
	end, endErr := time.Parse(time.DateOnly, endDate)
	return startErr == nil && endErr == nil && !end.Before(start) &&
		endDate <= now.In(reportingZone).Format(time.DateOnly) && end.Sub(start) <= 366*24*time.Hour
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		slog.Error("encode response", "error", err)
	}
}
