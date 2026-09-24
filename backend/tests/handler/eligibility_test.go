package handler_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/moh-uganda/cbhi/backend/internal/handler"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

type eligibilityStub struct {
	memberNumber string
	asOf         time.Time
	result       *model.MemberEligibility
	err          error
}

func (s *eligibilityStub) Determine(_ context.Context, memberNumber string, asOf time.Time) (*model.MemberEligibility, error) {
	s.memberNumber, s.asOf = memberNumber, asOf
	return s.result, s.err
}

func TestDetermineMemberEligibility(t *testing.T) {
	t.Parallel()
	stub := &eligibilityStub{result: &model.MemberEligibility{
		MemberID: 7, Eligible: true, Reason: "ELIGIBLE",
		Policies: []model.EligiblePolicy{{PolicyCode: "POL-1", Services: []model.EligiblePolicyService{{ServiceCode: "LAB", QuantityLimit: intPointer(2)}}}},
	}}
	h := handler.NewWithEligibilityDeterminer(stub)
	request := httptest.NewRequest(http.MethodGet, "/api/v1/eligibility/members/MEM-007?as_of=2026-09-01", nil)
	request.SetPathValue("member_number", "MEM-007")
	response := httptest.NewRecorder()

	h.DetermineMemberEligibility(response, request)

	if response.Code != http.StatusOK || stub.memberNumber != "MEM-007" || stub.asOf.Format("2006-01-02") != "2026-09-01" {
		t.Fatalf("unexpected response: %d %s", response.Code, response.Body.String())
	}
	if !strings.Contains(response.Body.String(), `"eligible":true`) || !strings.Contains(response.Body.String(), `"quantity_limit":2`) {
		t.Fatalf("eligibility details missing: %s", response.Body.String())
	}
}

func TestDetermineMemberEligibilityRejectsInvalidDate(t *testing.T) {
	t.Parallel()
	h := handler.NewWithEligibilityDeterminer(&eligibilityStub{})
	request := httptest.NewRequest(http.MethodGet, "/api/v1/eligibility/members/MEM-007?as_of=01-09-2026", nil)
	request.SetPathValue("member_number", "MEM-007")
	response := httptest.NewRecorder()
	h.DetermineMemberEligibility(response, request)
	if response.Code != http.StatusBadRequest {
		t.Fatalf("expected 400, got %d: %s", response.Code, response.Body.String())
	}
}

func TestDetermineMemberEligibilityMemberNotFound(t *testing.T) {
	t.Parallel()
	h := handler.NewWithEligibilityDeterminer(&eligibilityStub{err: repository.ErrMemberNotFound})
	request := httptest.NewRequest(http.MethodGet, "/api/v1/eligibility/members/MEM-099", nil)
	request.SetPathValue("member_number", "MEM-099")
	response := httptest.NewRecorder()
	h.DetermineMemberEligibility(response, request)
	if response.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d: %s", response.Code, response.Body.String())
	}
}

func intPointer(value int) *int { return &value }
