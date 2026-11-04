package reports

import (
	"encoding/json"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
	"log/slog"
	"net/http"
)

// Handler serves reports using the same database and authentication as the application.
type Handler struct{ db repository.DBTX }

func New(db repository.DBTX) *Handler { return &Handler{db: db} }

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		slog.Error("encode response", "error", err)
	}
}
