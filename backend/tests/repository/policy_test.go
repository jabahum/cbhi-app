package repository_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

type policyTestDB struct {
	repository.DBTX
	tx *policyTestTx
}

func (db policyTestDB) Begin(context.Context) (pgx.Tx, error) { return db.tx, nil }

type policyTestTx struct {
	pgx.Tx
	failTable             string
	unavailable           bool
	inserts               []string
	committed, rolledBack bool
}

func (tx *policyTestTx) QueryRow(_ context.Context, query string, _ ...any) pgx.Row {
	if strings.Contains(query, "SELECT EXISTS") {
		return policyOfferedRow(!tx.unavailable)
	}
	return policyTestRow{}
}

type policyOfferedRow bool

func (r policyOfferedRow) Scan(dest ...any) error { *(dest[0].(*bool)) = bool(r); return nil }

type policyTestRow struct{}

func (policyTestRow) Scan(dest ...any) error { *(dest[0].(*int64)) = 42; return nil }
func (tx *policyTestTx) Exec(_ context.Context, query string, args ...any) (pgconn.CommandTag, error) {
	if args[0] != int64(42) || args[len(args)-1] != "tester" {
		return pgconn.CommandTag{}, errors.New("wrong policy ID or audit user")
	}
	if strings.Contains(query, "INSERT INTO policy_service") {
		price, ok := args[len(args)-2].(*float64)
		if !ok || price == nil || *price != 2500.50 {
			return pgconn.CommandTag{}, errors.New("unit price was not passed to the insert")
		}
	}
	tx.inserts = append(tx.inserts, query)
	if tx.failTable != "" && strings.Contains(query, tx.failTable) {
		return pgconn.CommandTag{}, errors.New("insert failed")
	}
	return pgconn.NewCommandTag("INSERT 0 1"), nil
}
func (tx *policyTestTx) Commit(context.Context) error   { tx.committed = true; return nil }
func (tx *policyTestTx) Rollback(context.Context) error { tx.rolledBack = true; return nil }
func TestCreatePolicyTransaction(t *testing.T) {
	for _, fail := range []string{"", "policy_service", "policy_premium"} {
		t.Run("failure_"+fail, func(t *testing.T) {
			tx := &policyTestTx{failTable: fail}
			repo := repository.NewPolicyRepository(policyTestDB{tx: tx})
			amount, coverage, price := 1000.0, 100.0, 2500.50
			created, err := repo.Create(context.Background(), &model.Policy{CreatedBy: "tester", Services: []model.PolicyService{{ServiceID: 1, UnitPrice: &price, CoveragePercentage: &coverage}}, Premiums: []model.PolicyPremium{{PremiumAmount: &amount}}})
			if fail == "" {
				if err != nil || !tx.committed || len(tx.inserts) != 2 || created.ID != 42 || len(created.Premiums) != 1 {
					t.Fatalf("creation did not commit all records: %v", err)
				}
			} else if err == nil || tx.committed || !tx.rolledBack {
				t.Fatalf("failed child insert must roll back: %v", err)
			}
		})
	}
}

func TestCreatePolicyRejectsUnavailableService(t *testing.T) {
	tx := &policyTestTx{unavailable: true}
	_, err := repository.NewPolicyRepository(policyTestDB{tx: tx}).Create(context.Background(), &model.Policy{Premiums: []model.PolicyPremium{{}}, SchemeID: 1, Services: []model.PolicyService{{ServiceID: 99}}})
	if !errors.Is(err, repository.ErrPackageServiceUnavailable) || tx.committed || !tx.rolledBack || len(tx.inserts) != 0 {
		t.Fatalf("unavailable service must prevent package creation: %v", err)
	}
}
