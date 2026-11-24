package handler

import (
	"context"
	"log/slog"
	"net/http"
	"strconv"

	"github.com/moh-uganda/cbhi/backend/internal/model"
)

type paginatedLocationLister interface {
	ListPage(context.Context, int, int, string) ([]model.Location, int64, error)
}

type countryLister interface {
	ListCountries(context.Context) ([]string, error)
}

// ListCountries returns the distinct countries in the location table, used as
// the member Nationality options.
func (h *Handler) ListCountries(w http.ResponseWriter, r *http.Request) {
	lister, ok := h.locations.(countryLister)
	if !ok {
		writeJSON(w, http.StatusNotImplemented, map[string]string{"error": "country listing is not available"})
		return
	}
	countries, err := lister.ListCountries(r.Context())
	if err != nil {
		slog.Error("list countries", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to list countries"})
		return
	}
	writeJSON(w, http.StatusOK, countries)
}

// ListLocations returns all locations in administrative order.
func (h *Handler) ListLocations(w http.ResponseWriter, r *http.Request) {
	if lister, ok := h.locations.(paginatedLocationLister); ok {
		page := positiveQueryInt(r, "page", 1, 1_000_000)
		pageSize := positiveQueryInt(r, "page_size", 25, 100)
		locations, total, err := lister.ListPage(r.Context(), page, pageSize, r.URL.Query().Get("search"))
		if err != nil {
			slog.Error("list locations", "error", err)
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to list locations"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"items": locations, "page": page, "page_size": pageSize, "total": total})
		return
	}
	locations, err := h.locations.List(r.Context())
	if err != nil {
		slog.Error("list locations", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": "failed to list locations",
		})
		return
	}

	writeJSON(w, http.StatusOK, locations)
}

func positiveQueryInt(r *http.Request, key string, fallback, maximum int) int {
	value, err := strconv.Atoi(r.URL.Query().Get(key))
	if err != nil || value < 1 {
		return fallback
	}
	if value > maximum {
		return maximum
	}
	return value
}
