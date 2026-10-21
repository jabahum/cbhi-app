package handler_test

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/moh-uganda/cbhi/backend/internal/handler"
	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

type administrativeCostsStub struct {
	userID int64
	month  string
	amount float64
	called bool
	err    error
}

func (s *administrativeCostsStub) Save(_ context.Context, userID int64, month string, amount float64) (*model.AdministrativeCost, error) {
	s.called = true
	s.userID = userID
	s.month = month
	s.amount = amount
	return &model.AdministrativeCost{ID: 1, Month: month, Amount: amount}, s.err
}
func (s *administrativeCostsStub) List(_ context.Context, userID int64) ([]model.AdministrativeCost, error) {
	s.called = true
	s.userID = userID
	return []model.AdministrativeCost{}, s.err
}
func TestSaveAdministrativeCost(t *testing.T) {
	for _, tc := range []struct {
		name, body    string
		authenticated bool
		err           error
		status        int
	}{
		{"valid", `{"month":"2026-01","amount":12345.67}`, true, nil, 200},
		{"zero spending", `{"month":"2026-01","amount":0}`, true, nil, 200},
		{"missing amount", `{"month":"2026-01"}`, true, nil, 400},
		{"null amount", `{"month":"2026-01","amount":null}`, true, nil, 400},
		{"negative", `{"month":"2026-01","amount":-1}`, true, nil, 400},
		{"small extra fraction", `{"month":"2026-01","amount":12.34001}`, true, nil, 400},
		{"maximum amount", `{"month":"2026-01","amount":999999999999.99}`, true, nil, 200},
		{"too precise", `{"month":"2026-01","amount":12.345}`, true, nil, 400},
		{"too large", `{"month":"2026-01","amount":1000000000000}`, true, nil, 400},
		{"invalid month", `{"month":"2026-13","amount":100}`, true, nil, 400},
		{"future month", `{"month":"9999-01","amount":100}`, true, nil, 400},
		{"date instead of month", `{"month":"2026-01-01","amount":100}`, true, nil, 400},
		{"forged author", `{"month":"2026-01","amount":100,"created_by":99}`, true, nil, 400},
		{"multiple objects", `{"month":"2026-01","amount":100} {}`, true, nil, 400},
		{"unauthenticated", `{"month":"2026-01","amount":100}`, false, nil, 401},
		{"no organisation", `{"month":"2026-01","amount":100}`, true, repository.ErrAdministrativeCostOrganisation, 400},
		{"storage failure", `{"month":"2026-01","amount":100}`, true, errors.New("database unavailable"), 500},
	} {
		t.Run(tc.name, func(t *testing.T) {
			store := &administrativeCostsStub{err: tc.err}
			h := handler.NewWithAdministrativeCosts(store)
			req := httptest.NewRequest("POST", "/api/v1/administrative-costs", strings.NewReader(tc.body))
			res := httptest.NewRecorder()
			if tc.authenticated {
				req.Header.Set("Authorization", "Bearer test")
				middleware.Authenticate(schemeTokenStub{})(http.HandlerFunc(h.SaveAdministrativeCost)).ServeHTTP(res, req)
			} else {
				h.SaveAdministrativeCost(res, req)
			}
			if res.Code != tc.status {
				t.Fatalf("got %d want %d: %s", res.Code, tc.status, res.Body.String())
			}
			if store.called && store.userID != 7 {
				t.Fatalf("expected authenticated user 7, got %d", store.userID)
			}
			if tc.status == 200 && (!store.called || store.month != "2026-01") {
				t.Fatal("cost was not saved")
			}
			if tc.status == 200 && tc.name == "valid" && store.amount != 12345.67 {
				t.Fatalf("incorrect amount: %v", store.amount)
			}
			if tc.err == nil && tc.status >= 400 && store.called {
				t.Fatal("invalid data reached storage")
			}
		})
	}
}
func TestListAdministrativeCosts(t *testing.T) {
	for _, authenticated := range []bool{false, true} {
		store := &administrativeCostsStub{}
		h := handler.NewWithAdministrativeCosts(store)
		req := httptest.NewRequest("GET", "/api/v1/administrative-costs", nil)
		res := httptest.NewRecorder()
		if authenticated {
			req.Header.Set("Authorization", "Bearer test")
			middleware.Authenticate(schemeTokenStub{})(http.HandlerFunc(h.ListAdministrativeCosts)).ServeHTTP(res, req)
		} else {
			h.ListAdministrativeCosts(res, req)
		}
		if authenticated && (res.Code != 200 || store.userID != 7 || strings.TrimSpace(res.Body.String()) != "[]") {
			t.Fatalf("incorrect listing: %d %s", res.Code, res.Body.String())
		}
		if !authenticated && (res.Code != 401 || store.called) {
			t.Fatal("unauthenticated listing allowed")
		}
	}
}
