package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
)

type SchemeRepository struct{ db DBTX }

// ErrSchemeLimitReached: below national level an organisation unit holds one scheme.
var ErrSchemeLimitReached = errors.New("this organisation already has a scheme; only national-level users can add another scheme to it")

// nationalUser is true when the user has an active assignment at national level (hierarchy level 1).
const nationalUser = `EXISTS (SELECT 1 FROM user_organization membership
 JOIN organisation_unit_hierrachy unit ON unit.id = membership.organisation_unit_id
 WHERE membership.user_id = $1 AND membership.status = 'ACTIVE'
 AND membership.effective_from <= CURRENT_DATE
 AND (membership.effective_to IS NULL OR membership.effective_to >= CURRENT_DATE)
 AND unit.is_current = TRUE AND unit.hierarchy_level = 1)`

// ensureSchemeAllowed locks the organisation unit, so concurrent registrations
// are checked one at a time, and rejects a second scheme for a unit unless the
// user works at national level.
func ensureSchemeAllowed(ctx context.Context, tx DBTX, userID *int64, unitID, excludeSchemeID int64) error {
	var user int64
	if userID != nil {
		user = *userID
	}
	var national, taken bool
	err := tx.QueryRow(ctx, `SELECT `+nationalUser+`,
		EXISTS (SELECT 1 FROM scheme WHERE organisation_unit_id = $2 AND is_current = TRUE AND id <> $3)
		FROM organisation_unit_hierrachy WHERE id = $2 FOR UPDATE`, user, unitID, excludeSchemeID).Scan(&national, &taken)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil // An unknown unit is rejected by the insert itself.
	}
	if err != nil {
		return fmt.Errorf("check organisation scheme limit: %w", err)
	}
	if taken && !national {
		return ErrSchemeLimitReached
	}
	return nil
}

func NewSchemeRepository(db DBTX) *SchemeRepository { return &SchemeRepository{db: db} }

const schemeColumns = `scheme.id, scheme.scheme_code, scheme.name, scheme.scheme_type,
	scheme.description, scheme.registration_number, scheme.start_date, scheme.end_date,
	scheme.status, scheme.is_active, scheme.created_at, scheme.created_by,
	scheme.organisation_unit_id, organisation_unit_hierrachy.org_unit_name`

// Direct organisation scope for scheme changes and related operations.
const schemeOrganisationUnits = `WITH accessible(id) AS (
 SELECT DISTINCT unit.id
 FROM user_organization membership
 JOIN organisation_unit_hierrachy unit ON unit.id = membership.organisation_unit_id
 WHERE membership.user_id = $1 AND membership.status = 'ACTIVE'
 AND membership.effective_from <= CURRENT_DATE
 AND (membership.effective_to IS NULL OR membership.effective_to >= CURRENT_DATE)
 AND unit.is_current=TRUE AND unit.status = 'ACTIVE'
) `

func (r *SchemeRepository) List(ctx context.Context, userID int64) ([]model.Scheme, error) {
	items, _, err := r.ListPage(ctx, userID, model.ListQuery{Page: 1, PageSize: 1_000_000})
	return items, err
}

// ListPage returns one page of the schemes in the user's units, by name, and how many match.
// Search matches the scheme name or code or its unit's name; Status matches exactly.
func (r *SchemeRepository) ListPage(ctx context.Context, userID int64, query model.ListQuery) ([]model.Scheme, int64, error) {
	rows, err := r.db.Query(ctx, AssignedOrganisationHierarchy+`SELECT `+schemeColumns+pageColumns+` FROM scheme
        JOIN accessible ON accessible.id = scheme.organisation_unit_id
		JOIN organisation_unit_hierrachy ON organisation_unit_hierrachy.id = scheme.organisation_unit_id
		WHERE scheme.is_current=TRUE
		AND ($2 = '' OR scheme.name ILIKE '%' || $2 || '%' OR scheme.scheme_code ILIKE '%' || $2 || '%'
			OR organisation_unit_hierrachy.org_unit_name ILIKE '%' || $2 || '%')
		AND ($3 = '' OR LOWER(scheme.status) = LOWER($3))
		ORDER BY scheme.name, scheme.id LIMIT $4 OFFSET $5`, userID, query.Search, query.Status, query.PageSize, query.Offset())
	if err != nil {
		return nil, 0, fmt.Errorf("list schemes: %w", err)
	}
	defer rows.Close()
	items := make([]model.Scheme, 0)
	var total int64
	for rows.Next() {
		item, err := scanScheme(countingScanner{rows, &total})
		if err != nil {
			return nil, 0, fmt.Errorf("scan scheme: %w", err)
		}
		items = append(items, *item)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, fmt.Errorf("iterate schemes: %w", err)
	}
	return items, total, nil
}

// Create registers a scheme. Packages given with it are created in the same
// transaction: if any of them fails, the scheme is not registered either.
func (r *SchemeRepository) Create(ctx context.Context, item *model.Scheme) (*model.Scheme, error) {
	beginner, ok := r.db.(transactionBeginner)
	if !ok {
		return nil, errors.New("scheme creation requires transaction support")
	}
	tx, err := beginner.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin scheme transaction: %w", err)
	}
	defer tx.Rollback(ctx)
	if err := ensureSchemeAllowed(ctx, tx, item.CreatedBy, item.OrganisationID, 0); err != nil {
		return nil, err
	}
	created, err := createSchemeIn(ctx, tx, item)
	if err != nil {
		return nil, err
	}
	for i := range item.Packages {
		pkg := item.Packages[i]
		pkg.SchemeID = created.ID
		saved, err := createPolicyIn(ctx, tx, &pkg)
		if err != nil {
			return nil, &PackageError{Index: i, Code: pkg.PolicyCode, Err: err}
		}
		created.Packages = append(created.Packages, *saved)
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit scheme: %w", err)
	}
	return created, nil
}

// PackageError names the package that stopped a scheme from being registered.
type PackageError struct {
	Index int
	Code  string
	Err   error
}

func (e *PackageError) Error() string {
	return fmt.Sprintf("package %d (%s): %v", e.Index+1, e.Code, e.Err)
}
func (e *PackageError) Unwrap() error { return e.Err }

func createSchemeIn(ctx context.Context, db DBTX, item *model.Scheme) (*model.Scheme, error) {
	created, err := scanScheme(db.QueryRow(ctx, `WITH inserted AS (
		INSERT INTO scheme (scheme_code, name, scheme_type, description,
			registration_number, start_date, end_date, status, is_active,
			created_by, organisation_unit_id)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
		RETURNING id, scheme_code, name, scheme_type, description,
			registration_number, start_date, end_date, status, is_active,
			created_at, created_by, organisation_unit_id
	)
	SELECT inserted.id, inserted.scheme_code, inserted.name, inserted.scheme_type,
		inserted.description, inserted.registration_number, inserted.start_date,
		inserted.end_date, inserted.status, inserted.is_active, inserted.created_at,
		inserted.created_by, inserted.organisation_unit_id, organisation_unit_hierrachy.org_unit_name
	FROM inserted JOIN organisation_unit_hierrachy ON organisation_unit_hierrachy.id = inserted.organisation_unit_id`,
		item.SchemeCode, item.Name, item.SchemeType, item.Description,
		item.RegistrationNumber, item.StartDate, item.EndDate, item.Status,
		item.IsActive, item.CreatedBy, item.OrganisationID))
	if err != nil {
		return nil, fmt.Errorf("create scheme: %w", err)
	}
	return created, nil
}

func scanScheme(row rowScanner) (*model.Scheme, error) {
	var item model.Scheme
	err := row.Scan(&item.ID, &item.SchemeCode, &item.Name, &item.SchemeType,
		&item.Description, &item.RegistrationNumber, &item.StartDate, &item.EndDate,
		&item.Status, &item.IsActive, &item.CreatedAt, &item.CreatedBy,
		&item.OrganisationID, &item.OrganisationName)
	return &item, err
}

// ListOrganisationUnits lists the units a scheme can be registered under. Below
// national level, a unit that already has a scheme cannot take another one.
func (r *SchemeRepository) ListOrganisationUnits(ctx context.Context, userID int64) ([]OrganisationUnit, error) {
	units, err := NewOrganisationRepository(r.db).listUnits(ctx, userID, false)
	if err != nil || len(units) == 0 {
		return units, err
	}
	var national bool
	if err := r.db.QueryRow(ctx, `SELECT `+nationalUser, userID).Scan(&national); err != nil {
		return nil, fmt.Errorf("check national assignment: %w", err)
	}
	if national {
		return units, nil
	}
	ids := make([]int64, len(units))
	for i, unit := range units {
		ids[i] = unit.ID
	}
	rows, err := r.db.Query(ctx, `SELECT DISTINCT organisation_unit_id FROM scheme
		WHERE is_current = TRUE AND organisation_unit_id = ANY($1)`, ids)
	if err != nil {
		return nil, fmt.Errorf("list organisations with schemes: %w", err)
	}
	defer rows.Close()
	taken := make(map[int64]bool)
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			return nil, fmt.Errorf("scan organisation with scheme: %w", err)
		}
		taken[id] = true
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate organisations with schemes: %w", err)
	}
	for i := range units {
		if taken[units[i].ID] {
			units[i].Selectable = false
		}
	}
	return units, nil
}

func (r *SchemeRepository) CanAccessOrganisation(ctx context.Context, userID, unitID int64) (bool, error) {
	var allowed bool
	err := r.db.QueryRow(ctx, AssignedOrganisationHierarchy+`SELECT EXISTS(SELECT 1 FROM accessible WHERE id = $2)`, userID, unitID).Scan(&allowed)
	return allowed, err
}

// Update checks the existing scheme scope in the same statement as the write.
func (r *SchemeRepository) Update(ctx context.Context, userID int64, item *model.Scheme) (*model.Scheme, error) {
	beginner, ok := r.db.(transactionBeginner)
	if !ok {
		return nil, errors.New("scheme update requires transaction support")
	}
	tx, err := beginner.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin scheme update: %w", err)
	}
	defer tx.Rollback(ctx)
	// Moving a scheme to another unit follows the same one-scheme rule as registering one.
	var currentUnit int64
	if err := tx.QueryRow(ctx, `SELECT organisation_unit_id FROM scheme WHERE id = $1 AND is_current = TRUE`, item.ID).Scan(&currentUnit); err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, fmt.Errorf("load scheme organisation: %w", err)
	}
	if currentUnit != item.OrganisationID {
		if err := ensureSchemeAllowed(ctx, tx, &userID, item.OrganisationID, item.ID); err != nil {
			return nil, err
		}
	}
	updated, err := scanScheme(tx.QueryRow(ctx, schemeOrganisationUnits+`, changed AS (
 UPDATE scheme SET scheme_code=$3, name=$4, scheme_type=$5, description=$6,
 registration_number=$7, start_date=$8, end_date=$9, status=$10, is_active=$11,
 organisation_unit_id=$12
 WHERE is_current=TRUE AND id=$2 AND organisation_unit_id IN (SELECT id FROM accessible)
 AND $12 IN (SELECT id FROM accessible)
 RETURNING *
 ) SELECT `+schemeColumns+` FROM changed AS scheme
 JOIN organisation_unit_hierrachy ON organisation_unit_hierrachy.id=scheme.organisation_unit_id`,
		userID, item.ID, item.SchemeCode, item.Name, item.SchemeType, item.Description,
		item.RegistrationNumber, item.StartDate, item.EndDate, item.Status, item.IsActive, item.OrganisationID))
	if err != nil {
		return nil, fmt.Errorf("update scheme: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit scheme update: %w", err)
	}
	return updated, nil
}
