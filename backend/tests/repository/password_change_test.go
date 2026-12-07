package repository_test

import (
	"context"
	"os"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

// The auth service finds ChangePassword by type assertion; keep it on the repository it is given.
var _ interface {
	ChangePassword(context.Context, int64, string, string, string) error
} = (*repository.AuthRepository)(nil)

func TestPasswordChangeClearsRequirement(t *testing.T) {
	if os.Getenv("CBHI_INTEGRATION_TESTS") != "1" {
		t.Skip("set CBHI_INTEGRATION_TESTS=1 and DATABASE_URL")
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
	if _, err = tx.Exec(ctx, `
 CREATE TEMP TABLE "user"(id bigint, password_hash text, status text, is_active boolean, is_current boolean, must_change_password boolean, updated_by text, updated_at timestamp);
 INSERT INTO "user" VALUES (1,'old','ACTIVE',TRUE,TRUE,TRUE,NULL,NULL),(2,'old','INACTIVE',TRUE,TRUE,TRUE,NULL,NULL);`); err != nil {
		t.Fatal(err)
	}
	auth := repository.NewAuthRepository(tx)
	if active, mustChange, err := auth.AccountState(ctx, 1); err != nil || !active || !mustChange {
		t.Fatalf("new account: active=%v mustChange=%v err=%v", active, mustChange, err)
	}
	if active, mustChange, err := auth.AccountState(ctx, 2); err != nil || active || mustChange {
		t.Fatalf("inactive account: active=%v mustChange=%v err=%v", active, mustChange, err)
	}
	if err := auth.ChangePassword(ctx, 1, "old", "new", "user"); err != nil {
		t.Fatal(err)
	}
	if active, mustChange, err := auth.AccountState(ctx, 1); err != nil || !active || mustChange {
		t.Fatalf("after change: active=%v mustChange=%v err=%v", active, mustChange, err)
	}
}
