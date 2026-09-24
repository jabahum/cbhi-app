package handler_test

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/moh-uganda/cbhi/backend/internal/handler"
	"github.com/moh-uganda/cbhi/backend/internal/model"
)

type locationListerStub struct {
	locations []model.Location
	err       error
}

func (s locationListerStub) List(context.Context) ([]model.Location, error) {
	return s.locations, s.err
}

func TestListLocations(t *testing.T) {
	t.Parallel()

	h := handler.NewWithLocationLister(locationListerStub{locations: []model.Location{
		{ID: 1, Code: "UG-KLA", Country: "Uganda", CreatedBy: "system"},
	}})
	request := httptest.NewRequest(http.MethodGet, "/api/v1/locations", nil)
	response := httptest.NewRecorder()

	h.ListLocations(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, response.Code)
	}
	if contentType := response.Header().Get("Content-Type"); contentType != "application/json" {
		t.Fatalf("expected application/json content type, got %q", contentType)
	}
	if body := response.Body.String(); !strings.Contains(body, `"code":"UG-KLA"`) {
		t.Fatalf("expected location in response, got %s", body)
	}
}

func TestListLocationsReturnsEmptyArray(t *testing.T) {
	t.Parallel()

	h := handler.NewWithLocationLister(locationListerStub{locations: []model.Location{}})
	response := httptest.NewRecorder()

	h.ListLocations(response, httptest.NewRequest(http.MethodGet, "/api/v1/locations", nil))

	if body := response.Body.String(); body != "[]\n" {
		t.Fatalf("expected empty JSON array, got %q", body)
	}
}

func TestListLocationsHandlesRepositoryError(t *testing.T) {
	t.Parallel()

	h := handler.NewWithLocationLister(locationListerStub{err: errors.New("database unavailable")})
	response := httptest.NewRecorder()

	h.ListLocations(response, httptest.NewRequest(http.MethodGet, "/api/v1/locations", nil))

	if response.Code != http.StatusInternalServerError {
		t.Fatalf("expected status %d, got %d", http.StatusInternalServerError, response.Code)
	}
	if body := response.Body.String(); body != "{\"error\":\"failed to list locations\"}\n" {
		t.Fatalf("unexpected error response: %q", body)
	}
}
