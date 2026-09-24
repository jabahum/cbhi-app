package middleware

import (
	"context"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
)

type MemberAccessChecker interface {
	CanAccessMember(context.Context, int64, int64, string) (bool, error)
}

// RequireMemberAccess protects member routes before any detail lookup or mutation.
func RequireMemberAccess(checker MemberAccessChecker, byNumber bool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			principal, ok := PrincipalFromContext(r.Context())
			if !ok {
				writeAuthError(w, 401, "authentication is required")
				return
			}
			var id int64
			var number string
			if byNumber {
				number = strings.TrimSpace(r.PathValue("member_number"))
				if number == "" {
					writeAuthError(w, 400, "member number is required")
					return
				}
			} else {
				var err error
				id, err = strconv.ParseInt(r.PathValue("id"), 10, 64)
				if err != nil || id <= 0 {
					writeAuthError(w, 400, "member ID must be a positive integer")
					return
				}
			}
			allowed, err := checker.CanAccessMember(r.Context(), principal.UserID, id, number)
			if err != nil {
				slog.Error("check member access", "error", err)
				writeAuthError(w, 500, "could not verify member access")
				return
			}
			if !allowed {
				writeAuthError(w, 404, "member not found")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
