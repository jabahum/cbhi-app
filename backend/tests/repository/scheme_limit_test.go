package repository_test

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

// Opt-in PostgreSQL test: fixtures are temporary tables and everything is rolled back.
func TestOneSchemePerOrganisationBelowNationalLevel(t *testing.T) {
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
	// National unit 1 > region 2 > facilities 3 and 4. User 10 is national, user 20 works at facility 3.
	if _, err := tx.Exec(ctx, `CREATE TEMP TABLE organisation_unit_hierrachy(LIKE public.organisation_unit_hierrachy INCLUDING DEFAULTS);
 CREATE TEMP TABLE user_organization(LIKE public.user_organization INCLUDING DEFAULTS);
 CREATE TEMP TABLE scheme(LIKE public.scheme INCLUDING ALL);
 INSERT INTO organisation_unit_hierrachy (id, org_unit_uid, org_unit_name, hierarchy_level, parent_id, created_by, is_current, status) VALUES
  (1, 'N', 'National', 1, NULL, 'test', TRUE, 'ACTIVE'), (2, 'R', 'Region', 2, 1, 'test', TRUE, 'ACTIVE'),
  (3, 'F3', 'Facility 3', 6, 2, 'test', TRUE, 'ACTIVE'), (4, 'F4', 'Facility 4', 6, 2, 'test', TRUE, 'ACTIVE');
 INSERT INTO user_organization (id, user_id, organisation_unit_id, created_by, status, effective_from) VALUES
  (1, 10, 1, 'test', 'ACTIVE', CURRENT_DATE), (2, 20, 3, 'test', 'ACTIVE', CURRENT_DATE);`); err != nil {
		t.Fatal(err)
	}
	repo := repository.NewSchemeRepository(tx)
	national, facility := int64(10), int64(20)
	scheme := func(code string, unit int64, user *int64) (*model.Scheme, error) {
		return repo.Create(ctx, &model.Scheme{SchemeCode: code, Name: code, SchemeType: "FACILITY", Status: "ACTIVE", IsActive: true, CreatedBy: user, OrganisationID: unit})
	}
	selectable := func(user int64) map[int64]bool {
		units, err := repo.ListOrganisationUnits(ctx, user)
		if err != nil {
			t.Fatal(err)
		}
		result := make(map[int64]bool)
		for _, unit := range units {
			result[unit.ID] = unit.Selectable
		}
		return result
	}

	if !selectable(facility)[3] {
		t.Fatal("a facility without a scheme should be selectable")
	}
	first, err := scheme("FAC-ONE", 3, &facility)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := scheme("FAC-TWO", 3, &facility); !errors.Is(err, repository.ErrSchemeLimitReached) {
		t.Fatalf("a second scheme for the facility should be refused, got %v", err)
	}
	if selectable(facility)[3] {
		t.Fatal("a facility with a scheme should not be selectable below national level")
	}
	if !selectable(national)[3] {
		t.Fatal("national users can always select the facility")
	}
	if _, err := scheme("NAT-TWO", 3, &national); err != nil {
		t.Fatalf("national users can add more schemes: %v", err)
	}
	if _, err := scheme("NAT-THREE", 1, &national); err != nil {
		t.Fatalf("national users can add schemes at national level: %v", err)
	}

	// Editing a scheme in place is fine even though its facility now holds two;
	// moving a scheme onto a unit that has one is not, below national level.
	first.Name = "Renamed"
	if _, err := repo.Update(ctx, facility, first); err != nil {
		t.Fatalf("editing in place should work: %v", err)
	}
	if _, err := tx.Exec(ctx, `INSERT INTO organisation_unit_hierrachy (id, org_unit_uid, org_unit_name, hierarchy_level, parent_id, created_by, is_current, status) VALUES (5, 'F5', 'Facility 5', 7, 3, 'test', TRUE, 'ACTIVE')`); err != nil {
		t.Fatal(err)
	}
	other, err := scheme("SUB-ONE", 5, &facility)
	if err != nil {
		t.Fatal(err)
	}
	// Without a code, a scheme gets a generated one, and an edit without a code keeps it.
	generated, err := scheme("", 1, &national)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(generated.SchemeCode, "SCH-") || len(generated.SchemeCode) != 12 {
		t.Fatalf("generated scheme code = %q", generated.SchemeCode)
	}
	code := generated.SchemeCode
	generated.SchemeCode, generated.Name = "", "Renamed without code"
	kept, err := repo.Update(ctx, national, generated)
	if err != nil || kept.SchemeCode != code {
		t.Fatalf("an edit without a code should keep %q, got %+v, %v", code, kept, err)
	}
	other.OrganisationID = 3
	if _, err := repo.Update(ctx, facility, other); !errors.Is(err, repository.ErrSchemeLimitReached) {
		t.Fatalf("moving a scheme onto a facility that has one should be refused, got %v", err)
	}
}
