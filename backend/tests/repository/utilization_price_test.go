package repository_test

import (
	"context"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
	"strings"
	"testing"
)

type tariffDB struct {
	repository.DBTX
	tx *tariffTx
}

func (d tariffDB) Begin(context.Context) (pgx.Tx, error) { return d.tx, nil }

type tariffRow func(...any) error

func (r tariffRow) Scan(dest ...any) error { return r(dest...) }

type tariffTx struct {
	pgx.Tx
	missing, committed bool
	price, total       float64
}

func (tx *tariffTx) Commit(context.Context) error   { tx.committed = true; return nil }
func (tx *tariffTx) Rollback(context.Context) error { return nil }
func (tx *tariffTx) QueryRow(_ context.Context, q string, args ...any) pgx.Row {
	return tariffRow(func(d ...any) error {
		switch {
		case strings.Contains(q, "SELECT service_encounter.status"):
			*d[0].(*string) = "IN_PROGRESS"
			*d[1].(*int64) = 1
			*d[2].(*int64) = 2
		case strings.Contains(q, "SELECT policy_service.service_id"):
			*d[0].(*int64) = 3
			*d[1].(*float64) = 100
		case strings.Contains(q, "SELECT tariff.service_cost"):
			if tx.missing {
				return pgx.ErrNoRows
			}
			*d[0].(*float64) = 2500
		case strings.Contains(q, "INSERT INTO service_utilization"):
			tx.price = args[4].(float64)
			tx.total = args[5].(float64)
		}
		return nil
	})
}
func TestUtilizationUsesProviderCost(t *testing.T) {
	for _, missing := range []bool{false, true} {
		tx := &tariffTx{missing: missing}
		r := repository.NewEncounterRepository(tariffDB{tx: tx})
		_, err := r.RecordUtilization(context.Background(), &model.RecordUtilization{EncounterID: 1, PolicyServiceID: 3, Quantity: 2, UnitAmount: 1})
		if missing {
			if !errors.Is(err, repository.ErrProviderTariffUnavailable) || tx.committed {
				t.Fatal("missing cost must prevent recording")
			}
		} else if err != nil || !tx.committed || tx.price != 2500 || tx.total != 5000 {
			t.Fatalf("provider cost must override submitted price: %v, price=%v total=%v", err, tx.price, tx.total)
		}
	}
}
