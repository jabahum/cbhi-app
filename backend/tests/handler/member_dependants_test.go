package handler_test

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/moh-uganda/cbhi/backend/internal/handler"
)

const memberJSON = `"first_name":"%s","last_name":"Doe","date_of_birth":"2015-04-20","status":"active",
	"address":{"village":"Bukoto","address_type_code":"RESIDENTIAL","status":"active","effective_start_date":"2026-08-13T10:00:00+03:00"}`

func memberFields(first string) string { return strings.Replace(memberJSON, "%s", first, 1) }

const principalEnrollmentJSON = `"policy_enrollment":{"policy_id":4,"is_principal":true,"effective_date":"2026-08-13","status":"active",
	"payment":{"total_amount_payable":"100000","payment_status":"PAID","dependants_covered":2,"receipt_number":"R-1","payment_date":"2026-08-13T10:00","payment_amount":"100000","payment_method":"CASH","paid_by":"Jane"}}`

func TestRegisterMemberWithDependants(t *testing.T) {
	registrar := &memberRegistrarStub{}
	h := handler.NewWithMemberRegistrarAndPolicies(registrar, allowAllPackagesStub{})
	body := `{` + memberFields("Jane") + `,` + principalEnrollmentJSON + `,
		"dependants":[
			{` + memberFields("Amy") + `,"relationship_type":3,"group_assignment":{"group_number":"GRP-1","join_date":"2026-08-13"}},
			{` + memberFields("Ben") + `,"relationship_type":4,"created_by":"forged"}
		]}`
	response := httptest.NewRecorder()
	serveAs("clerk", h.RegisterMember, response, httptest.NewRequest(http.MethodPost, "/api/v1/members", strings.NewReader(body)))

	if response.Code != http.StatusCreated {
		t.Fatalf("status %d: %s", response.Code, response.Body.String())
	}
	dependants := registrar.registration.Dependants
	if len(dependants) != 2 {
		t.Fatalf("dependants = %d, want 2", len(dependants))
	}
	for i, want := range []int64{3, 4} {
		d := dependants[i]
		if d.PolicyEnrollment == nil || d.PolicyEnrollment.RelationshipType == nil || *d.PolicyEnrollment.RelationshipType != want || d.PolicyEnrollment.IsPrincipal || d.PolicyEnrollment.Payment != nil {
			t.Fatalf("dependant %d enrollment = %+v", i+1, d.PolicyEnrollment)
		}
		if d.Member.CreatedBy != "clerk" {
			t.Fatalf("dependant %d created_by = %q, want the authenticated user", i+1, d.Member.CreatedBy)
		}
	}
	if dependants[0].GroupAssignment == nil || dependants[0].GroupAssignment.GroupNumber != "GRP-1" || dependants[0].Address.Village == nil || *dependants[0].Address.Village != "Bukoto" {
		t.Fatalf("dependant details were not parsed: %+v", dependants[0])
	}
}

func TestRegisterMemberRejectsInvalidDependants(t *testing.T) {
	for _, tc := range []struct{ name, body, message string }{
		{"no principal enrollment", `{` + memberFields("Jane") + `,"dependants":[{` + memberFields("Amy") + `,"relationship_type":3}]}`, "enrolled on a package as a principal"},
		{"missing relationship", `{` + memberFields("Jane") + `,` + principalEnrollmentJSON + `,"dependants":[{` + memberFields("Amy") + `}]}`, "dependant 1: relationship_type is required"},
		{"dependant with its own package", `{` + memberFields("Jane") + `,` + principalEnrollmentJSON + `,"dependants":[{` + memberFields("Amy") + `,"relationship_type":3,` + principalEnrollmentJSON + `}]}`, "dependant 1: a dependant takes the principal's package"},
		{"bad dependant date", `{` + memberFields("Jane") + `,` + principalEnrollmentJSON + `,"dependants":[{` + strings.Replace(memberFields("Amy"), "2015-04-20", "20/04/2015", 1) + `,"relationship_type":3}]}`, "dependant 1: date_of_birth must use YYYY-MM-DD"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			registrar := &memberRegistrarStub{}
			h := handler.NewWithMemberRegistrarAndPolicies(registrar, allowAllPackagesStub{})
			response := httptest.NewRecorder()
			serveAs("clerk", h.RegisterMember, response, httptest.NewRequest(http.MethodPost, "/api/v1/members", strings.NewReader(tc.body)))
			if response.Code != http.StatusBadRequest || !strings.Contains(response.Body.String(), tc.message) {
				t.Fatalf("status %d: %s; want 400 containing %q", response.Code, response.Body.String(), tc.message)
			}
			if registrar.registration != nil {
				t.Fatal("nothing should be registered")
			}
		})
	}
}
