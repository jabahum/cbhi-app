package repository_test

import (
	"context"
	"errors"
	"os"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

func TestGroupOrganisationScope(t *testing.T) {
	if os.Getenv("CBHI_INTEGRATION_TESTS") != "1" {
		t.Skip("set CBHI_INTEGRATION_TESTS=1")
	}
	ctx := context.Background()
	db, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close(ctx)

	_, err = db.Exec(ctx, `
		CREATE TEMP TABLE organisation_unit_hierrachy (
			id bigint, parent_id bigint, org_unit_name text, hierarchy_level int,
			is_current boolean DEFAULT TRUE, status text DEFAULT 'ACTIVE'
		);
		CREATE TEMP TABLE user_organization (
			user_id bigint, organisation_unit_id bigint, status text DEFAULT 'ACTIVE',
			effective_from date DEFAULT CURRENT_DATE, effective_to date
		);
		CREATE TEMP TABLE "group" (
			id bigint, uuid uuid DEFAULT gen_random_uuid(), group_number text, group_name text, group_type_id bigint,
			registration_date date, registration_number text, phone_number text, email text,
			status text DEFAULT 'ACTIVE', created_at timestamp DEFAULT now(), created_by text DEFAULT 'test',
			updated_at timestamp DEFAULT now(), updated_by text, is_current boolean DEFAULT TRUE,
			total_members bigint, male_members bigint, female_members bigint,
			organisation_unit_id bigint, facility_group_sequence bigint
		);
		CREATE TEMP TABLE group_type (id bigint, type_name text, type_code text, is_current boolean, status text);
		CREATE TEMP TABLE group_address (
			id bigint, group_id bigint, country text, sub_region text, district text, county text,
			subcounty text, parish text, village text, is_primary boolean, effective_start_date date
		);
		CREATE TEMP TABLE policy (id bigint, name text);
		CREATE TEMP TABLE group_enrollment (id bigint, group_id bigint, policy_id bigint, start_date date, end_date date);
		CREATE TEMP TABLE group_enrollment_copayment (group_enrollment_id bigint, service_type text, copayment_amount numeric);
		CREATE TEMP TABLE group_premium_invoice (id bigint, group_enrollment_id bigint, total_premium_amount numeric);
		CREATE TEMP TABLE group_premium_payment (id bigint, group_premium_invoice_id bigint, payment_date date);
		CREATE TEMP TABLE group_premium_payment_allocation (group_premium_payment_id bigint, amount_applied numeric);
		INSERT INTO group_type VALUES (1, 'Community', 'COMMUNITY', TRUE, 'ACTIVE');
		INSERT INTO organisation_unit_hierrachy (id, parent_id, org_unit_name, hierarchy_level) VALUES
			(1, NULL, 'Assigned', 5), (2, 1, 'Child facility', 6), (3, NULL, 'Other facility', 6);
		INSERT INTO user_organization (user_id, organisation_unit_id, effective_to) VALUES
			(7, 1, NULL), (7, 3, CURRENT_DATE - 1), (8, 2, NULL);
		INSERT INTO "group" (id, group_number, group_name, group_type_id, organisation_unit_id) VALUES
			(1, 'G1', 'Assigned group', 1, 1), (2, 'G2', 'Child group', 1, 2),
			(3, 'G3', 'Outside group', 1, 3), (4, 'G4', 'Unassigned group', 1, NULL);
	`)
	if err != nil {
		t.Fatal(err)
	}

	groups := repository.NewGroupRepository(db)
	for _, tc := range []struct {
		userID int64
		want   []int64
	}{{7, []int64{1, 2}}, {8, []int64{2}}, {9, nil}} {
		items, total, err := groups.List(ctx, tc.userID, model.ListQuery{Page: 1, PageSize: 10})
		if err != nil || len(items) != len(tc.want) || total != int64(len(tc.want)) {
			t.Fatalf("user %d: got groups %v (total %d), want IDs %v, error %v", tc.userID, items, total, tc.want, err)
		}
		for i, item := range items {
			if item.ID != tc.want[i] {
				t.Fatalf("user %d: got group %d, want %d", tc.userID, item.ID, tc.want[i])
			}
		}
	}

	outside := &model.Group{ID: 3, GroupName: "Changed", Status: "ACTIVE", IsCurrent: true}
	if _, err := groups.Update(ctx, 7, outside, "Community"); !errors.Is(err, repository.ErrGroupOrTypeNotFound) {
		t.Fatalf("out-of-scope update: %v", err)
	}
	inside := &model.Group{ID: 2, GroupName: "Changed", Status: "ACTIVE", IsCurrent: true}
	if updated, err := groups.Update(ctx, 7, inside, "Community"); err != nil || updated.GroupName != inside.GroupName {
		t.Fatalf("in-scope update: %v, %v", updated, err)
	}

	deleter := repository.NewSoftDeleteRepository(db)
	if err := deleter.Delete(ctx, "groups", int64(3), 7); !errors.Is(err, repository.ErrDeleteNotFound) {
		t.Fatalf("out-of-scope delete: %v", err)
	}
	if err := deleter.Delete(ctx, "groups", int64(2), 7); err != nil {
		t.Fatalf("in-scope delete: %v", err)
	}
}
