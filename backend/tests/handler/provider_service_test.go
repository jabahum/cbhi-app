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
