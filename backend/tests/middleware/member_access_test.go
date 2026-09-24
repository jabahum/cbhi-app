package middleware_test

import (
	"context"
	"errors"
	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/service"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

type memberAccessStub struct {
	allowed  bool
	err      error
	user, id int64
	number   string
}

func (s *memberAccessStub) CanAccessMember(_ context.Context, user, id int64, number string) (bool, error) {
	s.user = user
	s.id = id
	s.number = number
	return s.allowed, s.err
}
func TestMemberObjectAccess(t *testing.T) {
	tokens := service.NewTokenManager("01234567890123456789012345678901", time.Minute)
	token, _ := tokens.Issue(model.Principal{UserID: 7, UserUUID: "test", Roles: []string{model.RoleSchemeAdministrator}})
	for _, byNumber := range []bool{false, true} {
		for _, tc := range []struct {
			name           string
			login, allowed bool
			err            error
			status         int
		}{
			{"anonymous", false, true, nil, 401},
			{"outside organisation even for admin", true, false, nil, 404},
			{"lookup failure", true, false, errors.New("database unavailable"), 500},
			{"within organisation", true, true, nil, 204},
		} {
			t.Run(tc.name, func(t *testing.T) {
				check := &memberAccessStub{allowed: tc.allowed, err: tc.err}
				called := false
				endpoint := middleware.Authenticate(tokens)(middleware.RequireMemberAccess(check, byNumber)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { called = true; w.WriteHeader(204) })))
				req := httptest.NewRequest("GET", "/members/20?user_id=999", nil)
				req.SetPathValue("id", "20")
				req.SetPathValue("member_number", "KDDO-000016-A")
				if tc.login {
					req.Header.Set("Authorization", "Bearer "+token)
				}
				res := httptest.NewRecorder()
				endpoint.ServeHTTP(res, req)
				if res.Code != tc.status || called != (tc.status == 204) {
					t.Fatalf("status %d, handler called %v", res.Code, called)
				}
				if tc.login && check.user != 7 {
					t.Fatal("access must use authenticated user")
				}
				if tc.login && ((!byNumber && check.id != 20) || (byNumber && (check.id != 0 || check.number != "KDDO-000016-A"))) {
					t.Fatal("incorrect member reference")
				}
			})
		}
	}
}
