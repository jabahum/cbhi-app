package handler_test

import (
	"context"
	"github.com/moh-uganda/cbhi/backend/internal/handler"
	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type providerServiceStub struct {
	handler.ProviderServiceManager
	called bool
	err    error
	user   int64
	input  model.CreateProviderService
}

func (s *providerServiceStub) Create(_ context.Context, u int64, _ string, input model.CreateProviderService) (*model.ProviderService, error) {
	s.called = true
	s.user = u
	s.input = input
	return &model.ProviderService{ID: 1}, s.err
}
func TestCreateProviderService(t *testing.T) {
	for _, tc := range []struct {
		name, body string
		auth       bool
		err        error
		status     int
	}{
		{"existing", `{"provider_id":1,"service_id":2,"service_cost":1500.50,"effective_from":"2026-09-14"}`, true, nil, 201},
		{"new", `{"provider_id":1,"service_name":"Consultation","service_code":"CONS","service_type":"OUTPATIENT","service_cost":0,"effective_from":"2026-09-14"}`, true, nil, 201},
		{"outside scope", `{"provider_id":99,"service_id":2,"service_cost":10,"effective_from":"2026-09-14"}`, true, repository.ErrProviderOutsideScope, 403},
		{"no auth", `{}`, false, nil, 401},
		{"missing cost", `{"provider_id":1,"service_id":2,"effective_from":"2026-09-14"}`, true, nil, 400},
		{"negative cost", `{"provider_id":1,"service_id":2,"service_cost":-1,"effective_from":"2026-09-14"}`, true, nil, 400},
		{"fractional cents", `{"provider_id":1,"service_id":2,"service_cost":1.001,"effective_from":"2026-09-14"}`, true, nil, 400},
		{"reversed dates", `{"provider_id":1,"service_id":2,"service_cost":1,"effective_from":"2026-09-14","effective_to":"2026-09-13"}`, true, nil, 400},
		{"missing service", `{"provider_id":1,"service_cost":1,"effective_from":"2026-09-14"}`, true, nil, 400},
		{"spoof audit", `{"provider_id":1,"service_id":2,"service_cost":1,"effective_from":"2026-09-14","created_by":"someone"}`, true, nil, 400},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := &providerServiceStub{err: tc.err}
			h := handler.NewWithProviderServiceManager(s)
			r := httptest.NewRequest("POST", "/api/v1/provider-services", strings.NewReader(tc.body))
			w := httptest.NewRecorder()
			if tc.auth {
				r.Header.Set("Authorization", "Bearer test")
				middleware.Authenticate(schemeTokenStub{})(http.HandlerFunc(h.CreateProviderService)).ServeHTTP(w, r)
			} else {
				h.CreateProviderService(w, r)
			}
			if w.Code != tc.status {
				t.Fatalf("got %d want %d: %s", w.Code, tc.status, w.Body.String())
			}
			if tc.status == 400 && s.called {
				t.Fatal("invalid request reached persistence")
			}
			if s.called && s.user != 7 {
				t.Fatal("wrong authenticated user")
			}
		})
	}
}

func (s *providerServiceStub) Update(_ context.Context, user int64, _ string, id int64, input model.CreateProviderService, status string) (*model.ProviderService, error) {
	s.called = true
	s.user = user
	s.input = input
	return &model.ProviderService{ID: id, Status: status}, s.err
}

func TestUpdateProviderService(t *testing.T) {
	body := `{"provider_id":9,"service_id":2,"service_cost":15000,"effective_from":"2026-12-01","effective_to":null,"remarks":"Updated price","status":"inactive"}`
	for _, tc := range []struct {
		name, body string
		err        error
		want       int
	}{
		{"edit", body, nil, 200},
		{"outside scope", body, repository.ErrProviderOutsideScope, 403},
		{"invalid status", strings.Replace(body, "inactive", "unknown", 1), nil, 400},
		{"invalid cost", strings.Replace(body, "15000", "-1", 1), nil, 400},
		{"invalid dates", strings.Replace(body, "null", `"2026-01-01"`, 1), nil, 400},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := &providerServiceStub{err: tc.err}
			h := handler.NewWithProviderServiceManager(s)
			r := httptest.NewRequest("PUT", "/api/v1/provider-services/33", strings.NewReader(tc.body))
			r.SetPathValue("id", "33")
			r.Header.Set("Authorization", "Bearer test")
			w := httptest.NewRecorder()
			middleware.Authenticate(schemeTokenStub{})(http.HandlerFunc(h.UpdateProviderService)).ServeHTTP(w, r)
			if w.Code != tc.want || (tc.want == 400 && s.called) {
				t.Fatalf("status %d: %s", w.Code, w.Body.String())
			}
			if tc.want == 200 && (s.user != 7 || s.input.ProviderID != 9 || *s.input.ServiceCost != 15000 || !strings.Contains(w.Body.String(), `"id":33`) || !strings.Contains(w.Body.String(), `"status":"INACTIVE"`)) {
				t.Fatalf("unexpected edit: %s", w.Body.String())
			}
		})
	}
}
