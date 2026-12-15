package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
)

var ErrGroupTypeNotFound = errors.New("group type not found")
var ErrGroupOrTypeNotFound = errors.New("group or selectable group type not found")
var ErrGroupFacilityRequired = errors.New("an active facility assignment is required to register a group")

const groupColumns = `id, uuid, group_number, group_name, group_type_id,
	registration_date, registration_number, phone_number, email, status,
	created_at, created_by, updated_at, updated_by, is_current, total_members, male_members, female_members,
	organisation_unit_id, (SELECT unit.org_unit_name FROM organisation_unit_hierrachy unit WHERE unit.id = "group".organisation_unit_id), facility_group_sequence,
	(SELECT json_build_object('country', address.country, 'sub_region', address.sub_region, 'district', address.district,
		'county', address.county, 'subcounty', address.subcounty, 'parish', address.parish, 'village', address.village)
		FROM group_address address WHERE address.group_id = "group".id
		ORDER BY address.is_primary DESC, address.effective_start_date DESC, address.id DESC LIMIT 1),
	(SELECT json_build_object('id', enrollment.id, 'policy_id', enrollment.policy_id,
		'package_name', package.name, 'total_premium_amount', invoice.total_premium_amount,
		'paid_as_of', CASE WHEN invoice.id IS NOT NULL THEN CURRENT_DATE END,
		'amount_paid', CASE WHEN invoice.id IS NOT NULL THEN COALESCE((
			SELECT SUM(allocation.amount_applied)
			FROM group_premium_payment payment
			JOIN group_premium_payment_allocation allocation ON allocation.group_premium_payment_id = payment.id
			WHERE payment.group_premium_invoice_id = invoice.id AND payment.payment_date <= CURRENT_DATE
		), 0) END,
		'start_date', enrollment.start_date, 'end_date', enrollment.end_date,
		'copayments', COALESCE((SELECT json_agg(json_build_object('service_type', copayment.service_type,
			'copayment_amount', copayment.copayment_amount) ORDER BY copayment.service_type)
			FROM group_enrollment_copayment copayment WHERE copayment.group_enrollment_id = enrollment.id), '[]'::json))
		FROM group_enrollment enrollment
		JOIN policy package ON package.id = enrollment.policy_id
		LEFT JOIN group_premium_invoice invoice ON invoice.group_enrollment_id = enrollment.id
		WHERE enrollment.group_id = "group".id
		ORDER BY enrollment.start_date DESC, enrollment.id DESC LIMIT 1)`

type GroupRepository struct {
	db DBTX
}

func NewGroupRepository(db DBTX) *GroupRepository {
	return &GroupRepository{db: db}
}

// List returns one page of the groups in the user's units, by name, and how many match.
// Search matches the group name, group number or registration number; Status matches exactly.
func (r *GroupRepository) List(ctx context.Context, userID int64, query model.ListQuery) ([]model.Group, int64, error) {
	rows, err := r.db.Query(ctx, AssignedOrganisationHierarchy+`SELECT `+groupColumns+pageColumns+` FROM "group"
		WHERE is_current=TRUE AND organisation_unit_id IN (SELECT id FROM accessible)
		AND ($2 = '' OR group_name ILIKE '%' || $2 || '%' OR group_number ILIKE '%' || $2 || '%'
			OR COALESCE(registration_number, '') ILIKE '%' || $2 || '%')
		AND ($3 = '' OR LOWER(status) = LOWER($3))
		ORDER BY group_name, id LIMIT $4 OFFSET $5`, userID, query.Search, query.Status, query.PageSize, query.Offset())
	if err != nil {
		return nil, 0, fmt.Errorf("list groups: %w", err)
	}
	defer rows.Close()
	groups := make([]model.Group, 0)
	var total int64
	for rows.Next() {
		group, err := scanGroup(countingScanner{rows, &total})
		if err != nil {
			return nil, 0, fmt.Errorf("scan group: %w", err)
		}
		groups = append(groups, *group)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, fmt.Errorf("iterate groups: %w", err)
	}
	return groups, total, nil
}

func (r *GroupRepository) Update(ctx context.Context, userID int64, group *model.Group, groupType string) (*model.Group, error) {
	updated, err := scanGroup(r.db.QueryRow(ctx, AssignedOrganisationHierarchy+`UPDATE "group" SET
		group_name = $2,
		group_type_id = selected_type_id,
		registration_date = $4, registration_number = $5, phone_number = $6,
		email = $7, status = $8, updated_by = $9, updated_at = CURRENT_TIMESTAMP,
		total_members = COALESCE($11, total_members),
		male_members = CASE WHEN $14 THEN $12 ELSE male_members END,
		female_members = CASE WHEN $15 THEN $13 ELSE female_members END,
		is_current = $10
		FROM (SELECT (SELECT id FROM group_type WHERE `+selectableGroupType+` AND type_name = $3) AS selected_type_id) selected
		WHERE id = $16 AND is_current=TRUE AND selected_type_id IS NOT NULL
		AND organisation_unit_id IN (SELECT id FROM accessible)
		RETURNING `+groupColumns,
		userID, group.GroupName, groupType,
		group.RegistrationDate, group.RegistrationNumber, group.PhoneNumber,
		group.Email, group.Status, group.UpdatedBy, group.IsCurrent, group.TotalMembers, group.MaleMembers, group.FemaleMembers,
		group.MaleMembersSubmitted || group.MaleMembers != nil, group.FemaleMembersSubmitted || group.FemaleMembers != nil, group.ID))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrGroupOrTypeNotFound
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
		`SELECT id FROM group_type WHERE `+selectableGroupType+` AND type_name = $1`, registration.GroupType,
	).Scan(&groupTypeID); errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrGroupTypeNotFound
	} else if err != nil {
		return nil, fmt.Errorf("find group type: %w", err)
	}

	var facilityID int64
	if err := tx.QueryRow(ctx, `SELECT unit.id FROM user_organization membership
		JOIN organisation_unit_hierrachy unit ON unit.id = membership.organisation_unit_id
		WHERE membership.user_id = $1 AND membership.status = 'ACTIVE'
			AND membership.effective_from <= CURRENT_DATE
			AND (membership.effective_to IS NULL OR membership.effective_to >= CURRENT_DATE)
			AND unit.is_current = TRUE AND unit.status = 'ACTIVE' AND unit.hierarchy_level = 6
		ORDER BY membership.is_primary DESC, membership.effective_from DESC, membership.id DESC LIMIT 1
		FOR SHARE OF membership, unit`, registration.UserID).Scan(&facilityID); errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrGroupFacilityRequired
	} else if err != nil {
		return nil, fmt.Errorf("find group registration facility: %w", err)
	}

	var sequence int64
	if err := tx.QueryRow(ctx, `INSERT INTO facility_group_counter (organisation_unit_id, last_number)
		VALUES ($1, 1)
		ON CONFLICT (organisation_unit_id) DO UPDATE SET last_number = facility_group_counter.last_number + 1
		RETURNING last_number`, facilityID).Scan(&sequence); err != nil {
		return nil, fmt.Errorf("allocate facility group number: %w", err)
	}

	// Member assignment APIs use the globally unique group_number as a lookup key.
	g := &registration.Group
	const createGroupQuery = `
		INSERT INTO "group" (
			group_number, group_name, group_type_id, registration_date,
			registration_number, phone_number, email, status, created_by,
			updated_by, is_current, total_members, male_members, female_members, organisation_unit_id, facility_group_sequence
		) VALUES (REPLACE(gen_random_uuid()::text, '-', ''), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
		RETURNING ` + groupColumns
	g.GroupTypeID = groupTypeID
	created, err := scanGroup(tx.QueryRow(ctx, createGroupQuery,
		g.GroupName, groupTypeID, g.RegistrationDate,
		g.RegistrationNumber, g.PhoneNumber, g.Email, g.Status, g.CreatedBy,
		g.UpdatedBy, g.IsCurrent, g.TotalMembers, g.MaleMembers, g.FemaleMembers, facilityID, sequence,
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

	if enrollment := registration.Enrollment; enrollment != nil {
		created.Enrollment, err = insertGroupEnrollment(ctx, tx, created.ID, registration.UserID, g.CreatedBy, enrollment)
		if err != nil {
			return nil, err
		}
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
	var sequence *int64
	if err := row.Scan(
		&group.ID, &group.UUID, &group.GroupNumber, &group.GroupName,
		&group.GroupTypeID, &group.RegistrationDate, &group.RegistrationNumber,
		&group.PhoneNumber, &group.Email, &group.Status, &group.CreatedAt,
		&group.CreatedBy, &group.UpdatedAt, &group.UpdatedBy, &group.IsCurrent, &group.TotalMembers, &group.MaleMembers, &group.FemaleMembers,
		&group.OrganisationUnitID, &group.FacilityName, &sequence, &group.Address, &group.Enrollment,
	); err != nil {
		return nil, err
	}
	group.FacilityGroupNumber = group.GroupNumber
	if sequence != nil {
		group.FacilityGroupNumber = fmt.Sprintf("GRP-%04d", *sequence)
	}
	return &group, nil
}
