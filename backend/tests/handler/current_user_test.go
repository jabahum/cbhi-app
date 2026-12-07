package handler_test

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"

	"github.com/moh-uganda/cbhi/backend/internal/handler"
	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/model"
)

type accountCheckerStub struct {
	active     bool
	mustChange bool
	activeErr  error
	roles      []string
	rolesErr   error
}

func (s accountCheckerStub) AccountState(context.Context, int64) (bool, bool, error) {
	return s.active, s.mustChange, s.activeErr
}

func (s accountCheckerStub) ListActiveRoleCodes(context.Context, int64) ([]string, error) {
	return s.roles, s.rolesErr
}

type rolesTokenStub struct{ roles []string }

func (s rolesTokenStub) Verify(string) (model.Principal, error) {
	return model.Principal{UserID: 7, Username: "user", Roles: s.roles}, nil
}

func TestRequireCurrentUser(t *testing.T) {
	tokenRoles := []string{"Old Role"}
	for _, tc := range []struct {
		name      string
		accounts  handler.AccountChecker
		want      int
		wantRoles []string
	}{
		{"active account gets current roles", accountCheckerStub{active: true, roles: []string{"Clerk"}}, http.StatusNoContent, []string{"Clerk"}},
		{"revoked roles are dropped", accountCheckerStub{active: true, roles: []string{}}, http.StatusNoContent, []string{}},
		{"deleted, disabled or non-active account", accountCheckerStub{active: false, roles: []string{"Clerk"}}, http.StatusUnauthorized, nil},
		{"account lookup failure", accountCheckerStub{activeErr: errors.New("down")}, http.StatusInternalServerError, nil},
		{"role lookup failure", accountCheckerStub{active: true, rolesErr: errors.New("down")}, http.StatusInternalServerError, nil},
		{"no account store", nil, http.StatusServiceUnavailable, nil},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := handler.NewWithAccountChecker(tc.accounts)
			var seen []string
			next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				principal, _ := middleware.PrincipalFromContext(r.Context())
				seen = principal.Roles
				w.WriteHeader(http.StatusNoContent)
			})
			request := httptest.NewRequest(http.MethodGet, "/", nil)
			request.Header.Set("Authorization", "Bearer test")
			response := httptest.NewRecorder()
			middleware.Authenticate(rolesTokenStub{roles: tokenRoles})(h.RequireCurrentUser(next)).ServeHTTP(response, request)
			if response.Code != tc.want {
				t.Fatalf("status = %d, want %d: %s", response.Code, tc.want, response.Body.String())
			}
			if tc.want == http.StatusNoContent && !reflect.DeepEqual(seen, tc.wantRoles) {
				t.Fatalf("downstream roles = %v, want %v (token had %v)", seen, tc.wantRoles, tokenRoles)
			}
			if tc.want != http.StatusNoContent && seen != nil {
				t.Fatal("next handler ran for a rejected request")
			}
		})
	}
}

func TestRevokedAdminRoleIsRejectedBeforeTokenExpires(t *testing.T) {
	// Mirrors the scheme-administrator route wiring in server.New.
	admin := []string{model.RoleSchemeAdministrator}
	requireAdmin := middleware.RequireRoles(model.RoleSchemeAdministrator)
	for _, tc := range []struct {
		name    string
		dbRoles []string
		want    int
	}{
		{"role still assigned", admin, http.StatusNoContent},
		{"role revoked after the token was issued", []string{"Clerk"}, http.StatusForbidden},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := handler.NewWithAccountChecker(accountCheckerStub{active: true, roles: tc.dbRoles})
			route := middleware.Authenticate(rolesTokenStub{roles: admin})(requireAdmin(h.RequireCurrentUser(requireAdmin(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(http.StatusNoContent)
			})))))
			request := httptest.NewRequest(http.MethodGet, "/api/v1/schemes", nil)
			request.Header.Set("Authorization", "Bearer test")
			response := httptest.NewRecorder()
			route.ServeHTTP(response, request)
			if response.Code != tc.want {
				t.Fatalf("status = %d, want %d", response.Code, tc.want)
			}
		})
	}
}

func TestPasswordChangeRequiredLimitsRoutes(t *testing.T) {
	for _, tc := range []struct {
		name       string
		mustChange bool
		method     string
		path       string
		want       int
	}{
		{"other routes are blocked", true, http.MethodGet, "/api/v1/members", http.StatusForbidden},
		{"password change is allowed", true, http.MethodPost, "/api/v1/auth/password", http.StatusNoContent},
		{"current user is allowed", true, http.MethodGet, "/api/v1/auth/me", http.StatusNoContent},
		{"session renewal is allowed", true, http.MethodPost, "/api/v1/auth/refresh", http.StatusNoContent},
		{"changed password opens every route", false, http.MethodGet, "/api/v1/members", http.StatusNoContent},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := handler.NewWithAccountChecker(accountCheckerStub{active: true, mustChange: tc.mustChange})
			var flagged bool
			next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				principal, _ := middleware.PrincipalFromContext(r.Context())
				flagged = principal.MustChangePassword
				w.WriteHeader(http.StatusNoContent)
			})
			mux := http.NewServeMux()
			for _, pattern := range []string{"GET /api/v1/members", "POST /api/v1/auth/password", "GET /api/v1/auth/me", "POST /api/v1/auth/refresh"} {
				mux.Handle(pattern, middleware.Authenticate(rolesTokenStub{})(h.RequireCurrentUser(next)))
			}
			request := httptest.NewRequest(tc.method, tc.path, nil)
			request.Header.Set("Authorization", "Bearer test")
			response := httptest.NewRecorder()
			mux.ServeHTTP(response, request)
			if response.Code != tc.want {
				t.Fatalf("status = %d, want %d: %s", response.Code, tc.want, response.Body.String())
			}
			if tc.want == http.StatusForbidden && !strings.Contains(response.Body.String(), "password_change_required") {
				t.Fatalf("missing error code: %s", response.Body.String())
			}
			if tc.want == http.StatusNoContent && flagged != tc.mustChange {
				t.Fatalf("principal flag = %v, want %v", flagged, tc.mustChange)
			}
		})
	}
}
