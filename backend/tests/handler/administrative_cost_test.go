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

type financialDeleteStub struct {
	administrativeCostsStub
	deleted   bool
	deleteErr error
	recordID  int64
}

func (s *financialDeleteStub) Delete(_ context.Context, userID, id int64) (bool, error) {
	s.called = true
	s.userID = userID
	s.recordID = id
	return s.deleted, s.deleteErr
}
func TestDeleteAdministrativeCost(t *testing.T) {
	for _, tc := range []struct {
		name, id               string
		authenticated, deleted bool
		err                    error
		status                 int
	}{
		{"success", "12", true, true, nil, 200},
		{"not accessible", "12", true, false, nil, 404},
		{"missing", "999", true, false, nil, 404},
		{"invalid ID", "abc", true, false, nil, 400},
		{"zero ID", "0", true, false, nil, 400},
		{"negative ID", "-12", true, false, nil, 400},
		{"unauthenticated", "12", false, false, nil, 401},
		{"storage failure", "12", true, false, errors.New("database unavailable"), 500},
	} {
		t.Run(tc.name, func(t *testing.T) {
			store := &financialDeleteStub{deleted: tc.deleted, deleteErr: tc.err}
			h := handler.NewWithAdministrativeCosts(store)
			req := httptest.NewRequest("DELETE", "/api/v1/administrative-costs/"+tc.id, nil)
			req.SetPathValue("id", tc.id)
			res := httptest.NewRecorder()
			if tc.authenticated {
				req.Header.Set("Authorization", "Bearer test")
				middleware.Authenticate(schemeTokenStub{})(http.HandlerFunc(h.DeleteAdministrativeCost)).ServeHTTP(res, req)
			} else {
				h.DeleteAdministrativeCost(res, req)
			}
			if res.Code != tc.status {
				t.Fatalf("got %d want %d: %s", res.Code, tc.status, res.Body.String())
			}
			if store.called && store.userID != 7 {
				t.Fatal("delete did not use authenticated user")
			}
			if tc.status == 200 && (!store.called || store.recordID != 12 || !strings.Contains(res.Body.String(), `"deleted":true`)) {
				t.Fatal("record was not deleted")
			}
			if (tc.status == 400 || tc.status == 401) && store.called {
				t.Fatal("invalid request reached storage")
			}
		})
	}
}

type financialSaveStub struct {
	administrativeCostsStub
	details *model.FinancialDetails
}

func (s *financialSaveStub) SaveDetails(_ context.Context, userID int64, month string, amount float64, details *model.FinancialDetails) (*model.AdministrativeCost, error) {
	s.called = true
	s.userID = userID
	s.details = details
	return &model.AdministrativeCost{ID: 1, Month: month, Amount: amount, Details: details}, nil
}
func TestFinancialSaveRequiresNoSchemeOrLocationFields(t *testing.T) {
	store := &financialSaveStub{}
	h := handler.NewWithAdministrativeCosts(store)
	body := `{"month":"2026-01","amount":100,"details":{"cost_type":"Transport","hr_cost":50,"revenues":[{"type":"Premiums","category":"Financial","source":"GoU","amount":500}]}}`
	req := httptest.NewRequest("POST", "/api/v1/administrative-costs", strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer test")
	res := httptest.NewRecorder()
	middleware.Authenticate(schemeTokenStub{})(http.HandlerFunc(h.SaveAdministrativeCost)).ServeHTTP(res, req)
	if res.Code != 200 {
		t.Fatalf("financial-only request rejected: %d %s", res.Code, res.Body.String())
	}
	if !store.called || store.userID != 7 || store.details == nil {
		t.Fatal("financial details were not saved for authenticated account")
	}
	if store.details.SchemeID != "" || store.details.FacilityName != "" {
		t.Fatal("request should not need client-supplied scheme or location")
	}
}

func TestFinancialCostEntriesCalculateTotal(t *testing.T) {
	store := &financialSaveStub{}
	h := handler.NewWithAdministrativeCosts(store)
	body := `{"month":"2026-01","amount":0,"details":{"costs":[{"type":"Airtime","amount":12.34},{"type":"Airtime","amount":56.78}],"hr_cost":0,"revenues":[{"type":"Premiums","category":"Financial","source":"GoU","amount":100}]}}`
	req := httptest.NewRequest("POST", "/api/v1/administrative-costs", strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer test")
	res := httptest.NewRecorder()
	middleware.Authenticate(schemeTokenStub{})(http.HandlerFunc(h.SaveAdministrativeCost)).ServeHTTP(res, req)
	if res.Code != 200 || !strings.Contains(res.Body.String(), `"amount":69.12`) {
		t.Fatalf("incorrect total: %d %s", res.Code, res.Body.String())
	}
	if store.details == nil || len(store.details.Costs) != 2 {
		t.Fatal("cost entries were not saved")
	}
}
