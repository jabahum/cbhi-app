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

type providerServiceDB struct {
	repository.DBTX
	tx *providerServiceTx
}

func (d providerServiceDB) Begin(context.Context) (pgx.Tx, error) { return d.tx, nil }

type providerServiceTx struct {
	pgx.Tx
	denied, failPrice, committed, rolledBack bool
	serviceWrites, priceWrites               int
	t                                        *testing.T
}
type providerServiceRow struct {
	values []any
	err    error
}

func (r providerServiceRow) Scan(dest ...any) error {
	if r.err != nil {
		return r.err
	}
	for i, v := range r.values {
		switch p := dest[i].(type) {
		case *string:
			*p = v.(string)
		case *int64:
			*p = v.(int64)
		}
	}
	return nil
}
func (tx *providerServiceTx) QueryRow(_ context.Context, sql string, args ...any) pgx.Row {
	if strings.Contains(sql, "SELECT unit.org_unit_name") {
		if args[0] != int64(7) || args[1] != int64(11) {
			tx.t.Fatal("incorrect user/provider scope")
		}
		if tx.denied {
			return providerServiceRow{err: pgx.ErrNoRows}
		}
		return providerServiceRow{values: []any{"Facility"}}
	}
	if strings.Contains(sql, "INSERT INTO service(") {
		tx.serviceWrites++
		return providerServiceRow{values: []any{int64(21), "Consultation", "CONS"}}
	}
	if strings.Contains(sql, "SELECT id,service_name") {
		return providerServiceRow{values: []any{int64(21), "Consultation", "CONS"}}
	}
	if strings.Contains(sql, "INSERT INTO provider_service(") {
		tx.priceWrites++
		if args[0] != int64(11) || args[1] != int64(21) || args[5] != "tester" || *args[6].(*float64) != 1500.50 {
			tx.t.Fatal("incorrect tariff or audit fields")
		}
		if tx.failPrice {
			return providerServiceRow{err: errors.New("price save failed")}
		}
		return providerServiceRow{values: []any{int64(31)}}
	}
	tx.t.Fatalf("unexpected query: %s", sql)
	return providerServiceRow{}
}
func (tx *providerServiceTx) Commit(context.Context) error   { tx.committed = true; return nil }
func (tx *providerServiceTx) Rollback(context.Context) error { tx.rolledBack = true; return nil }
func TestProviderServiceTransaction(t *testing.T) {
	for _, tc := range []struct {
		name         string
		serviceID    int64
		denied, fail bool
	}{
		{"new service", 0, false, false}, {"existing service", 21, false, false}, {"unauthorised provider", 0, true, false}, {"price failure rolls back new service", 0, false, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tx := &providerServiceTx{t: t, denied: tc.denied, failPrice: tc.fail}
			cost := 1500.50
			r := repository.NewProviderServiceRepository(providerServiceDB{tx: tx})
			item, err := r.Create(context.Background(), 7, "tester", model.CreateProviderService{ProviderID: 11, ServiceID: tc.serviceID, ServiceCode: "CONS", ServiceName: "Consultation", ServiceType: "OUTPATIENT", ServiceCost: &cost, EffectiveFrom: "2026-09-14"})
			if tc.denied || tc.fail {
				if err == nil || tx.committed || !tx.rolledBack {
					t.Fatal("failure must roll back")
				}
			} else if err != nil || !tx.committed || item.ID != 31 {
				t.Fatalf("save failed: %v", err)
			}
			if tc.denied && (tx.serviceWrites != 0 || tx.priceWrites != 0) {
				t.Fatal("denied provider caused writes")
			}
			if tc.serviceID > 0 && tx.serviceWrites != 0 {
				t.Fatal("existing service was recreated")
			}
		})
	}
}
