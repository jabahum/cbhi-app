package handler

import (
	"net/http"
	"strings"

	"github.com/moh-uganda/cbhi/backend/internal/middleware"
)

// actor returns the authenticated user's username for audit columns such as
// created_by, updated_by and assigned_by.
//
// Request bodies may still carry those fields so existing clients keep
// working, but their values are always overwritten with the result of this
// function: an action is recorded under the account whose token performed it,
// never under a name the client chose. Organisation attribution of
// unenrolled members also follows member.created_by, so it must not be
// client-controlled.
func actor(w http.ResponseWriter, r *http.Request) (string, bool) {
	principal, ok := middleware.PrincipalFromContext(r.Context())
	if !ok || strings.TrimSpace(principal.Username) == "" {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "authentication is required"})
		return "", false
	}
	return principal.Username, true
}
