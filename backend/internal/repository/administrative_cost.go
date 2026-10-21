package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
)

var ErrAdministrativeCostOrganisation = errors.New("an active primary organisation assignment is required")

type AdministrativeCostRepository struct{ db DBTX }

func NewAdministrativeCostRepository(db DBTX) *AdministrativeCostRepository {
	return &AdministrativeCostRepository{db: db}
}

func (r *AdministrativeCostRepository) List(ctx context.Context, userID int64) ([]model.AdministrativeCost, error) {
	rows, err := r.db.Query(ctx, accessibleOrganisationUnits+`
 SELECT cost.id, cost.organisation_unit_id, unit.org_unit_name, to_char(cost.month,'YYYY-MM'), cost.amount, cost.updated_at
 FROM administrative_cost cost JOIN accessible scope ON scope.id=cost.organisation_unit_id
 JOIN organisation_unit_hierrachy unit ON unit.id=cost.organisation_unit_id
 ORDER BY cost.month DESC, unit.org_unit_name, cost.id`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	costs := make([]model.AdministrativeCost, 0)
	for rows.Next() {
		var cost model.AdministrativeCost
		if err := rows.Scan(&cost.ID, &cost.OrganisationUnitID, &cost.OrganisationName, &cost.Month, &cost.Amount, &cost.UpdatedAt); err != nil {
			return nil, err
		}
		costs = append(costs, cost)
	}
	return costs, rows.Err()
}

func (r *AdministrativeCostRepository) Save(ctx context.Context, userID int64, month string, amount float64) (*model.AdministrativeCost, error) {
	var cost model.AdministrativeCost
	err := r.db.QueryRow(ctx, `WITH organisation AS (
 SELECT unit.id, unit.org_unit_name FROM user_organization membership
 JOIN organisation_unit_hierrachy unit ON unit.id=membership.organisation_unit_id
 WHERE membership.user_id=$1 AND membership.status='ACTIVE'
 AND membership.effective_from<=CURRENT_DATE
 AND (membership.effective_to IS NULL OR membership.effective_to>=CURRENT_DATE)
 AND unit.is_current=TRUE AND unit.status='ACTIVE'
 ORDER BY membership.is_primary DESC, membership.effective_from DESC, membership.id DESC LIMIT 1
 ), saved AS (
 INSERT INTO administrative_cost(organisation_unit_id,month,amount,created_by,updated_by)
 SELECT id, $2::date, $3, $1, $1 FROM organisation
 ON CONFLICT(organisation_unit_id,month) DO UPDATE SET amount=EXCLUDED.amount,updated_by=EXCLUDED.updated_by,updated_at=CURRENT_TIMESTAMP
 RETURNING id,organisation_unit_id,month,amount,updated_at
 ) SELECT saved.id,saved.organisation_unit_id,organisation.org_unit_name,to_char(saved.month,'YYYY-MM'),saved.amount,saved.updated_at
 FROM saved JOIN organisation ON organisation.id=saved.organisation_unit_id`, userID, month+"-01", amount).Scan(&cost.ID, &cost.OrganisationUnitID, &cost.OrganisationName, &cost.Month, &cost.Amount, &cost.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrAdministrativeCostOrganisation
	}
	if err != nil {
		return nil, err
	}
	return &cost, nil
}
