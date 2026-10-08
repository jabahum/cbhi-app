package handler_test

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/moh-uganda/cbhi/backend/internal/handler"
	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

type deleteStub struct {
	calls    int
	resource string
	key      any
	userID   int64
	err      error
}

func (s *deleteStub) Delete(_ context.Context, resource string, key any, userID int64) error {
	s.calls++
	s.resource = resource
	s.key = key
	s.userID = userID
	return s.err
}
func TestDeleteResource(t *testing.T) {
	for _, tc := range []struct {
		name, resource, id string
		auth               bool
		err                error
		want, calls        int
	}{
		{"delete member", "members", "12", true, nil, 200, 1},
		{"delete user", "users", "00000000-0000-0000-0000-000000000012", true, nil, 200, 1},
		{"invalid UUID", "users", "12", true, nil, 400, 0},
		{"invalid ID", "members", "abc", true, nil, 400, 0},
		{"negative ID", "members", "-1", true, nil, 400, 0},
		{"missing token", "members", "12", false, nil, 401, 0},
		{"missing or inaccessible", "members", "12", true, repository.ErrDeleteNotFound, 404, 1},
		{"database failure", "members", "12", true, errors.New("private database detail"), 500, 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			stub := &deleteStub{err: tc.err}
			h := handler.NewWithSoftDeleter(stub)
			req := httptest.NewRequest(http.MethodDelete, "/api/v1/"+tc.resource+"/"+tc.id, strings.NewReader(`{"status":"inactive","is_current":true}`))
			req.SetPathValue("id", tc.id)
			req.SetPathValue("uuid", tc.id)
			if tc.auth {
				req.Header.Set("Authorization", "Bearer test")
			}
			res := httptest.NewRecorder()
			middleware.Authenticate(userTokenStub{})(h.DeleteResource(tc.resource)).ServeHTTP(res, req)
			if res.Code != tc.want || stub.calls != tc.calls {
				t.Fatalf("status=%d calls=%d body=%s", res.Code, stub.calls, res.Body.String())
			}
			if tc.want == 200 {
				if strings.TrimSpace(res.Body.String()) != `{"is_current":false}` {
					t.Fatal(res.Body.String())
				}
				if stub.resource != tc.resource || stub.userID == 0 {
					t.Fatal("missing trusted actor/resource")
				}
				if tc.resource == "users" {
					if _, ok := stub.key.(pgtype.UUID); !ok {
						t.Fatal("UUID not parsed")
					}
				} else if stub.key != int64(12) {
					t.Fatal("ID not parsed")
				}
			}
			if strings.Contains(res.Body.String(), "private database detail") {
				t.Fatal("leaked database error")
			}
		})
	}
}
