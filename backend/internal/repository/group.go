package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
)

var ErrGroupTypeNotFound = errors.New("group type not found")

type GroupRepository struct {
	db DBTX
}

func NewGroupRepository(db DBTX) *GroupRepository {
	return &GroupRepository{db: db}
}

func (r *GroupRepository) List(ctx context.Context) ([]model.Group, error) {
	rows, err := r.db.Query(ctx, `SELECT id, uuid, group_number, group_name, group_type_id,
		registration_date, registration_number, phone_number, email, status,
		created_at, created_by, updated_at, updated_by, is_current, total_members, male_members, female_members
		FROM "group" WHERE is_current=TRUE ORDER BY group_name, id`)
	if err != nil {
		return nil, fmt.Errorf("list groups: %w", err)
	}
	defer rows.Close()
	groups := make([]model.Group, 0)
	for rows.Next() {
		group, err := scanGroup(rows)
		if err != nil {
			return nil, fmt.Errorf("scan group: %w", err)
		}
		groups = append(groups, *group)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate groups: %w", err)
	}
	return groups, nil
}

func (r *GroupRepository) Update(ctx context.Context, group *model.Group, groupType string) (*model.Group, error) {
	updated, err := scanGroup(r.db.QueryRow(ctx, `UPDATE "group" SET
		group_number = $2, group_name = $3,
		group_type_id = (SELECT id FROM group_type WHERE is_current=TRUE AND type_name = $4),
		registration_date = $5, registration_number = $6, phone_number = $7,
		email = $8, status = $9, updated_by = $10, updated_at = CURRENT_TIMESTAMP,
		total_members = COALESCE($12, total_members),
		male_members = CASE WHEN $12::integer IS NULL THEN male_members ELSE $13 END,
		female_members = CASE WHEN $12::integer IS NULL THEN female_members ELSE $14 END,
		is_current = $11 WHERE id = $1 AND is_current=TRUE
		RETURNING id, uuid, group_number, group_name, group_type_id,
		registration_date, registration_number, phone_number, email, status,
		created_at, created_by, updated_at, updated_by, is_current, total_members, male_members, female_members`,
		group.ID, group.GroupNumber, group.GroupName, groupType,
		group.RegistrationDate, group.RegistrationNumber, group.PhoneNumber,
		group.Email, group.Status, group.UpdatedBy, group.IsCurrent, group.TotalMembers, group.MaleMembers, group.FemaleMembers))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, errors.New("group not found")
	}
	if err != nil {
		return nil, fmt.Errorf("update group: %w", err)
	}
	return updated, nil
}

func (r *GroupRepository) Register(ctx context.Context, registration *model.GroupRegistration) (*model.Group, error) {
	beginner, ok := r.db.(transactionBeginner)
	if !ok {
		return nil, errors.New("register group: database does not support transactions")
	}
	tx, err := beginner.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin group registration transaction: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var groupTypeID int64
	if err := tx.QueryRow(ctx,
		`SELECT id FROM group_type WHERE is_current=TRUE AND type_name = $1`, registration.GroupType,
	).Scan(&groupTypeID); errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrGroupTypeNotFound
	} else if err != nil {
		return nil, fmt.Errorf("find group type: %w", err)
	}

	g := &registration.Group
	const createGroupQuery = `
		INSERT INTO "group" (
			group_number, group_name, group_type_id, registration_date,
			registration_number, phone_number, email, status, created_by,
			updated_by, is_current, total_members, male_members, female_members
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
		RETURNING id, uuid, group_number, group_name, group_type_id,
			registration_date, registration_number, phone_number, email, status,
			created_at, created_by, updated_at, updated_by, is_current, total_members, male_members, female_members`
	g.GroupTypeID = groupTypeID
	created, err := scanGroup(tx.QueryRow(ctx, createGroupQuery,
		g.GroupNumber, g.GroupName, groupTypeID, g.RegistrationDate,
		g.RegistrationNumber, g.PhoneNumber, g.Email, g.Status, g.CreatedBy,
		g.UpdatedBy, g.IsCurrent, g.TotalMembers, g.MaleMembers, g.FemaleMembers,
	))
	if err != nil {
		return nil, fmt.Errorf("create group: %w", err)
	}

	a := registration.Address
	const createAddressQuery = `
		INSERT INTO group_address (
			group_id, country, sub_region, district, county, subcounty, parish,
			village, plot_number, postal_address, latitude, longitude, is_primary,
			status, effective_start_date, effective_end_date, created_by
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
			$13, $14, $15, $16, $17)`
	if _, err := tx.Exec(ctx, createAddressQuery,
		created.ID, a.Country, a.SubRegion, a.District, a.County, a.SubCounty,
		a.Parish, a.Village, a.PlotNumber, a.PostalAddress, a.Latitude,
		a.Longitude, a.IsPrimary, a.Status, a.EffectiveStartDate,
		a.EffectiveEndDate, g.CreatedBy,
	); err != nil {
		return nil, fmt.Errorf("create group address: %w", err)
	}

	groupMembers := NewGroupMemberRepository(tx)
	for i := range registration.Members {
		assignment := &registration.Members[i]
		assignment.GroupNumber = created.GroupNumber
		if _, err := groupMembers.Assign(ctx, assignment); err != nil {
			return nil, fmt.Errorf("assign member %q to registered group: %w", assignment.MemberNumber, err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit group registration transaction: %w", err)
	}
	return created, nil
}

func scanGroup(row rowScanner) (*model.Group, error) {
	var group model.Group
	if err := row.Scan(
		&group.ID, &group.UUID, &group.GroupNumber, &group.GroupName,
		&group.GroupTypeID, &group.RegistrationDate, &group.RegistrationNumber,
		&group.PhoneNumber, &group.Email, &group.Status, &group.CreatedAt,
		&group.CreatedBy, &group.UpdatedAt, &group.UpdatedBy, &group.IsCurrent, &group.TotalMembers, &group.MaleMembers, &group.FemaleMembers,
	); err != nil {
		return nil, err
	}
	return &group, nil
}
