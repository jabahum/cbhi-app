package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
)

type OrganisationRepository struct{ db DBTX }

func NewOrganisationRepository(db DBTX) *OrganisationRepository {
	return &OrganisationRepository{db: db}
}

func (r *OrganisationRepository) List(ctx context.Context) ([]model.Organisation, error) {
	items, _, err := r.ListPage(ctx, model.ListQuery{Page: 1, PageSize: 1_000_000}, "")
	return items, err
}

// ListPage returns one page of organisations by name, and how many match. Search matches the
// name, code or registration number; typeName (empty for any) matches the organisation type.
func (r *OrganisationRepository) ListPage(ctx context.Context, query model.ListQuery, typeName string) ([]model.Organisation, int64, error) {
	rows, err := r.db.Query(ctx, `SELECT organization.id, organization.code, organization.name,
		organization.type_id, organisation_type.name, organization.parent, organization.location,
		organization.registration_number, organization.tax_identificationo_number,
		organization.phone_number, organization.email, organization.registration_date,
		organization.created_by, organization.created_at`+pageColumns+`
		FROM organization JOIN organisation_type ON organisation_type.id = organization.type_id
		WHERE organization.is_current=TRUE
		AND ($1 = '' OR organization.name ILIKE '%' || $1 || '%' OR organization.code ILIKE '%' || $1 || '%'
			OR COALESCE(organization.registration_number, '') ILIKE '%' || $1 || '%')
		AND ($2 = '' OR LOWER(organisation_type.name) = LOWER($2))
		ORDER BY organization.name, organization.id LIMIT $3 OFFSET $4`, query.Search, typeName, query.PageSize, query.Offset())
	if err != nil {
		return nil, 0, fmt.Errorf("list organisations: %w", err)
	}
	defer rows.Close()
	items := make([]model.Organisation, 0)
	var total int64
	for rows.Next() {
		var item model.Organisation
		if err := scanOrganisation(countingScanner{rows, &total}, &item); err != nil {
			return nil, 0, fmt.Errorf("scan organisation: %w", err)
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, fmt.Errorf("iterate organisations: %w", err)
	}
	return items, total, nil
}

func (r *OrganisationRepository) Create(ctx context.Context, item *model.Organisation) (*model.Organisation, error) {
	created := &model.Organisation{}
	err := scanOrganisation(r.db.QueryRow(ctx, `WITH inserted AS (
	INSERT INTO organization (
		code, name, type_id, parent, location, registration_number,
		tax_identificationo_number, phone_number, email, registration_date, created_by
	) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
	RETURNING id, code, name, type_id, parent, location, registration_number,
		tax_identificationo_number, phone_number, email, registration_date,
		created_by, created_at
	)
	SELECT inserted.id, inserted.code, inserted.name, inserted.type_id,
		organisation_type.name, inserted.parent, inserted.location,
		inserted.registration_number, inserted.tax_identificationo_number,
		inserted.phone_number, inserted.email, inserted.registration_date,
		inserted.created_by, inserted.created_at
	FROM inserted JOIN organisation_type ON organisation_type.id = inserted.type_id`, item.Code, item.Name, item.TypeID,
		item.ParentID, item.LocationID, item.RegistrationNumber,
		item.TaxIdentificationNumber, item.PhoneNumber, item.Email,
		item.RegistrationDate, item.CreatedBy), created)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, errors.New("organisation type not found")
	}
	if err != nil {
		return nil, fmt.Errorf("create organisation: %w", err)
	}
	return created, nil
}

func (r *OrganisationRepository) ListTypes(ctx context.Context) ([]model.OrganisationType, error) {
	rows, err := r.db.Query(ctx, `SELECT id, code, name FROM organisation_type WHERE is_current=TRUE ORDER BY name`)
	if err != nil {
		return nil, fmt.Errorf("list organisation types: %w", err)
	}
	defer rows.Close()
	items := make([]model.OrganisationType, 0)
	for rows.Next() {
		var item model.OrganisationType
		if err := rows.Scan(&item.ID, &item.Code, &item.Name); err != nil {
			return nil, fmt.Errorf("scan organisation type: %w", err)
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

func scanOrganisation(row rowScanner, item *model.Organisation) error {
	return row.Scan(&item.ID, &item.Code, &item.Name, &item.TypeID, &item.TypeName,
		&item.ParentID, &item.LocationID, &item.RegistrationNumber,
		&item.TaxIdentificationNumber, &item.PhoneNumber, &item.Email,
		&item.RegistrationDate, &item.CreatedBy, &item.CreatedAt)
}
