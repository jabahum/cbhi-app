package repository

import (
	"context"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"testing"
)

type financialContextDB struct {
	DBTX
	err      error
	userID   int64
	recordID int64
}

func (db *financialContextDB) QueryRow(_ context.Context, _ string, args ...any) pgx.Row {
	db.userID = args[0].(int64)
	db.recordID = args[1].(int64)
	return financialContextRow{err: db.err}
}

type financialContextRow struct{ err error }

func (row financialContextRow) Scan(dest ...any) error {
	if row.err != nil {
		return row.err
	}
	*dest[0].(*model.FinancialDetails) = model.FinancialDetails{SchemeID: "42", SchemeName: "Registered scheme", FacilityName: "Registered facility", District: "Registered district", Region: "Registered region", OnboardDate: "2020-01-01"}
	return nil
}
func TestFinancialContextUsesRegistryInsteadOfSubmittedIdentity(t *testing.T) {
	db := &financialContextDB{}
	r := NewAdministrativeCostRepository(db)
	d := &model.FinancialDetails{RecordID: 12, SchemeID: "forged", SchemeName: "forged", FacilityName: "forged", District: "forged", Region: "forged", OnboardDate: "2099-01-01"}
	if err := r.resolveFinancialContext(context.Background(), 7, "2026-01", d); err != nil {
		t.Fatal(err)
	}
	if d.SchemeID != "42" || d.SchemeName != "" || d.FacilityName != "" || d.District != "" || d.Region != "" || d.OnboardDate != "" {
		t.Fatalf("identity not resolved: %+v", d)
	}
	if db.userID != 7 || db.recordID != 12 {
		t.Fatal("context lookup lost authenticated user or edit record")
	}
}
func TestFinancialContextRequiresUnambiguousAssignment(t *testing.T) {
	db := &financialContextDB{err: pgx.ErrNoRows}
	r := NewAdministrativeCostRepository(db)
	if err := r.resolveFinancialContext(context.Background(), 7, "2026-01", &model.FinancialDetails{}); !errors.Is(err, ErrFinancialContext) {
		t.Fatalf("got %v", err)
	}
}
