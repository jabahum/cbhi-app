package handler

import (
	"context"
	"log/slog"
	"net/http"
	"strconv"
	"strings"

	"github.com/moh-uganda/cbhi/backend/internal/model"
)

type paginatedLocationLister interface {
	ListPage(context.Context, int, int, string) ([]model.Location, int64, error)
}

// ListLocations returns all locations in administrative order.
func (h *Handler) ListLocations(w http.ResponseWriter, r *http.Request) {
	if lister, ok := h.locations.(paginatedLocationLister); ok {
		page := positiveQueryInt(r, "page", 1, 1_000_000)
		pageSize := positiveQueryInt(r, "page_size", 25, 100)
		search := r.URL.Query().Get("q")
		if search == "" {
			search = r.URL.Query().Get("search")
		}
		locations, total, err := lister.ListPage(r.Context(), page, pageSize, search)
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

// listQuery reads page, page_size (default 25, at most 100), q and status.
func listQuery(r *http.Request) model.ListQuery {
	query := r.URL.Query()
	return model.ListQuery{
		Page:     positiveQueryInt(r, "page", 1, 1_000_000),
		PageSize: positiveQueryInt(r, "page_size", 25, 100),
		Search:   strings.TrimSpace(query.Get("q")),
		Status:   strings.TrimSpace(query.Get("status")),
	}
}

// writePage responds with one page of items and the total that match.
func writePage(w http.ResponseWriter, items any, total int64, query model.ListQuery) {
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "total": total, "page": query.Page, "page_size": query.PageSize})
}
