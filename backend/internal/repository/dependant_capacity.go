package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
)

// ErrDependantLimitReached means a principal's premium already covers as many
// active dependants as its dependants_covered allows.
var ErrDependantLimitReached = errors.New("the principal's premium covers no more dependants")

// countedDependant is true for an enrolment that uses one of its principal's
// covered dependant places: a current, active, unexpired dependant.
const countedDependant = `is_current=TRUE AND is_principal=FALSE AND LOWER(status)='active'
	AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)`

// reserveDependantPlace checks that the principal enrolment has a free covered
// dependant place, not counting the enrolment excludeID (0 for a new one). It
// locks the principal row, so concurrent enrolments under the same principal
// are serialised and cannot both take the last place. It must run in the
// transaction that writes the dependant.
func reserveDependantPlace(ctx context.Context, tx pgx.Tx, principalID, excludeID int64) error {
	var covered int
	err := tx.QueryRow(ctx, `SELECT dependants_covered FROM policy_member
		WHERE is_current=TRUE AND is_principal=TRUE AND id = $1 FOR UPDATE`, principalID).Scan(&covered)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrInvalidPrincipalPolicyMember
	}
	if err != nil {
		return fmt.Errorf("lock principal enrollment: %w", err)
	}
	var enrolled int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM policy_member
		WHERE `+countedDependant+` AND principal_policy_member_id = $1 AND id <> $2`, principalID, excludeID).Scan(&enrolled); err != nil {
		return fmt.Errorf("count principal dependants: %w", err)
	}
	if enrolled >= covered {
		return fmt.Errorf("%w: it covers %d and %d already enrolled", ErrDependantLimitReached, covered, enrolled)
	}
	return nil
}

func isActiveStatus(status string) bool {
	return strings.EqualFold(strings.TrimSpace(status), "active")
}
