package repository_test

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

// Opt-in PostgreSQL test: fixtures are temporary tables and everything is rolled back.
func TestRegisterMemberWithDependantsIsAllOrNothing(t *testing.T) {
	if os.Getenv("CBHI_INTEGRATION_TESTS") != "1" {
		t.Skip("set CBHI_INTEGRATION_TESTS=1")
	}
	ctx := context.Background()
	db, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close(ctx)
	tx, err := db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `CREATE TEMP TABLE member(LIKE public.member INCLUDING ALL);
 CREATE TEMP TABLE member_address(LIKE public.member_address INCLUDING ALL);
 CREATE TEMP TABLE address_type(id bigint, code text, is_active boolean);
 CREATE TEMP TABLE scheme(id bigint PRIMARY KEY, scheme_code text, is_current boolean DEFAULT TRUE);
 CREATE TEMP TABLE scheme_household_counter(LIKE public.scheme_household_counter INCLUDING ALL);
 CREATE TEMP TABLE policy(id bigint PRIMARY KEY, scheme_id bigint, is_current boolean DEFAULT TRUE, effective_date date, expiry_date date);
 CREATE TEMP TABLE relationship_type(id bigint, code text, description text, is_current boolean DEFAULT TRUE);
 CREATE TEMP TABLE policy_member(LIKE public.policy_member INCLUDING ALL);
 CREATE TEMP TABLE policy_premium(LIKE public.policy_premium INCLUDING ALL);
 CREATE TEMP TABLE premium_invoice(LIKE public.premium_invoice INCLUDING ALL);
 CREATE TEMP TABLE premium_payment(LIKE public.premium_payment INCLUDING ALL);
 INSERT INTO address_type VALUES (1, 'RESIDENTIAL', TRUE);
 INSERT INTO scheme VALUES (1, 'DEP');
 INSERT INTO policy (id, scheme_id, effective_date) VALUES (1, 1, '2026-01-01');
 INSERT INTO relationship_type VALUES (1, 'CHILD', 'Child');
 INSERT INTO policy_premium (policy_id, premium_amount, payment_frequency, effective_date, status, created_by)
 VALUES (1, 100000, 'MONTHLY', '2026-01-01', 'ACTIVE', 'test');`); err != nil {
		t.Fatal(err)
	}
	repo := repository.NewMemberRepository(tx)
	start := time.Date(2026, 9, 15, 0, 0, 0, 0, time.UTC)
	child := int64(1)
	person := func(first string, nin *string) model.MemberRegistration {
		return model.MemberRegistration{
			Member:  model.Member{FirstName: first, LastName: "HOUSEHOLD", NationalIDNumber: nin, DateOfBirth: start.AddDate(-10, 0, 0), Status: "active", IsCurrent: true, CreatedBy: "clerk"},
			Address: model.MemberAddress{AddressTypeCode: "RESIDENTIAL", IsPrimary: true, Status: "active", EffectiveStartDate: start},
		}
	}
	dependant := func(first string, nin *string) model.MemberRegistration {
		registration := person(first, nin)
		registration.PolicyEnrollment = &model.PolicyMember{RelationshipType: &child, CreatedBy: "clerk"}
		return registration
	}
	principal := func(first, receipt string, covered int, dependants ...model.MemberRegistration) *model.MemberRegistration {
		registration := person(first, nil)
		registration.PolicyEnrollment = &model.PolicyMember{IsPrincipal: true, PolicyID: 1, EffectiveDate: start, Status: "active", CreatedBy: "clerk",
			Payment: &model.EnrollmentPayment{ReceiptNumber: receipt, PaymentDate: "2026-09-15T12:00", TotalAmountPayable: json.Number("100000"), PaymentAmount: json.Number("100000"), PaymentMethod: "CASH", PaidBy: "Member", DependantsCovered: covered}}
		registration.Dependants = dependants
		return &registration
	}
	count := func(query string, args ...any) int {
		var n int
		if err := tx.QueryRow(ctx, query, args...).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}

	// A principal and two dependants are saved together and share a household.
	nin := "CM9001234567AB"
	saved, err := repo.Register(ctx, principal("PRINCIPAL", "receipt-1", 3, dependant("CHILD-ONE", &nin), dependant("CHILD-TWO", nil)))
	if err != nil {
		t.Fatal(err)
	}
	var principalEnrollment int64
	if err := tx.QueryRow(ctx, `SELECT id FROM policy_member WHERE member_id = $1 AND is_principal`, saved.ID).Scan(&principalEnrollment); err != nil {
		t.Fatal(err)
	}
	if n := count(`SELECT count(*) FROM policy_member WHERE principal_policy_member_id = $1 AND policy_id = 1 AND relationship_type = 1 AND effective_date = '2026-09-15' AND status = 'active'`, principalEnrollment); n != 2 {
		t.Fatalf("dependant enrollments = %d, want 2", n)
	}
	if n := count(`SELECT count(*) FROM member WHERE last_name = 'HOUSEHOLD' AND number IS NOT NULL AND number <> ''`); n != 3 {
		t.Fatalf("members with numbers = %d, want 3", n)
	}

	// When one dependant fails, the principal and the other dependants are not saved.
	before := count(`SELECT count(*) FROM member`)
	for _, tc := range []struct {
		name         string
		registration *model.MemberRegistration
		index        int
		want         error
	}{
		{"over the covered places", principal("OVER", "receipt-2", 1, dependant("FITS", nil), dependant("EXTRA", nil)), 1, repository.ErrDependantLimitReached},
		{"duplicate National ID", principal("DUPLICATE", "receipt-3", 2, dependant("FINE", nil), dependant("REUSED", &nin)), 1, repository.ErrDuplicateNationalID},
	} {
		_, err := repo.Register(ctx, tc.registration)
		var dependantErr *repository.DependantError
		if !errors.As(err, &dependantErr) || dependantErr.Index != tc.index || !errors.Is(err, tc.want) {
			t.Fatalf("%s: got %v, want dependant %d with %v", tc.name, err, tc.index+1, tc.want)
		}
		if after := count(`SELECT count(*) FROM member`); after != before {
			t.Fatalf("%s: %d members were saved from a failed registration", tc.name, after-before)
		}
		if n := count(`SELECT count(*) FROM premium_payment WHERE receipt_number = $1`, tc.registration.PolicyEnrollment.Payment.ReceiptNumber); n != 0 {
			t.Fatalf("%s: the principal's payment was saved from a failed registration", tc.name)
		}
	}

	// A dependant added later uses the last covered place and starts cover today.
	added, err := repo.RegisterDependants(ctx, principalEnrollment, []model.MemberRegistration{dependant("CHILD-THREE", nil)})
	if err != nil || len(added) != 1 {
		t.Fatalf("add dependant: %v %v", added, err)
	}
	if n := count(`SELECT count(*) FROM policy_member WHERE member_id = $1 AND principal_policy_member_id = $2 AND effective_date = GREATEST(DATE '2026-09-15', CURRENT_DATE)`, added[0].ID, principalEnrollment); n != 1 {
		t.Fatal("a later dependant should start cover today")
	}
	if _, err := repo.RegisterDependants(ctx, principalEnrollment, []model.MemberRegistration{dependant("CHILD-FOUR", nil)}); !errors.Is(err, repository.ErrDependantLimitReached) {
		t.Fatalf("a fourth dependant should exceed the cover, got %v", err)
	}
	if _, err := repo.RegisterDependants(ctx, 999999, []model.MemberRegistration{dependant("ORPHAN", nil)}); !errors.Is(err, repository.ErrDependantsNeedPrincipal) {
		t.Fatalf("an unknown principal should be rejected, got %v", err)
	}

	// The covered number can change, but three dependants no longer fit in two places.
	policyMembers := repository.NewPolicyMemberRepository(tx)
	if err := policyMembers.SetDependantsCovered(ctx, principalEnrollment, 2, "clerk"); err != nil {
		t.Fatal(err)
	}
	if err := policyMembers.EnsureDependantsFitCover(ctx, principalEnrollment); !errors.Is(err, repository.ErrDependantLimitReached) {
		t.Fatalf("three dependants in two places should be rejected, got %v", err)
	}
	if _, err := tx.Exec(ctx, `UPDATE policy_member SET status = 'inactive' WHERE member_id = $1`, added[0].ID); err != nil {
		t.Fatal(err)
	}
	if err := policyMembers.EnsureDependantsFitCover(ctx, principalEnrollment); err != nil {
		t.Fatalf("two dependants fit two places: %v", err)
	}
	if err := policyMembers.SetDependantsCovered(ctx, principalEnrollment, -1, "clerk"); !errors.Is(err, model.ErrInvalidCoveredDependants) {
		t.Fatalf("a negative number should be rejected, got %v", err)
	}
}
