package handler

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"

	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
	"github.com/moh-uganda/cbhi/backend/internal/service"
)

func (h *Handler) ListMembers(w http.ResponseWriter, r *http.Request) {
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "authentication is required"})
		return
	}
	query := r.URL.Query()
	page := listQuery(r)
	members, total, err := h.members.Search(r.Context(), service.MemberSearchFilters{
		ListQuery:   page,
		UserID:      principal.UserID,
		Name:        queryValue(query.Get("name")),
		PhoneNumber: queryValue(query.Get("phone_number")),
		NIN:         queryValue(query.Get("nin")),
		Number:      query.Get("number"),
	})
	if err != nil {
		slog.Error("list members", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to list members"})
		return
	}
	writePage(w, members, total, page)
}

func queryValue(value string) *string {
	if value == "" {
		return nil
	}
	return &value
}

func (h *Handler) GetMember(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "member ID must be a positive integer"})
		return
	}

	member, err := h.members.GetByID(r.Context(), id)
	if errors.Is(err, repository.ErrMemberNotFound) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "member not found"})
		return
	}
	if err != nil {
		slog.Error("get member", "id", id, "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to get member"})
		return
	}
	writeJSON(w, http.StatusOK, member)
}
