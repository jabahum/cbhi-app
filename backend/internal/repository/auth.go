package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/model"
)

var ErrInvalidCredentials = errors.New("invalid credentials")

type AuthRepository struct {
	db DBTX
}

func NewAuthRepository(db DBTX) *AuthRepository { return &AuthRepository{db: db} }

// AccountState applies the login rule (current, enabled and status active) and
// reports whether the user must still replace their initial password.
func (r *AuthRepository) AccountState(ctx context.Context, userID int64) (active, mustChangePassword bool, err error) {
	err = r.db.QueryRow(ctx, `SELECT COUNT(*) > 0, COALESCE(BOOL_OR(must_change_password), FALSE) FROM "user"
		WHERE id = $1 AND is_current = TRUE AND is_active = TRUE AND LOWER(status) = 'active'`, userID).Scan(&active, &mustChangePassword)
	if err != nil {
		return false, false, fmt.Errorf("check active account: %w", err)
	}
	return active, mustChangePassword, nil
}

func (r *AuthRepository) FindUserByIdentifier(ctx context.Context, identifier string) (*model.User, error) {
	query := `SELECT ` + userColumns + `
		FROM "user"
		WHERE is_current=TRUE AND (LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1))`
	user, err := scanUser(r.db.QueryRow(ctx, query, strings.TrimSpace(identifier)))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrInvalidCredentials
	}
	if err != nil {
		return nil, fmt.Errorf("find authentication user: %w", err)
	}
	return user, nil
}

// ListActiveRoleCodes returns the stable codes of the user's current roles.
// These are carried in access tokens and used for authorization checks.
func (r *AuthRepository) ListActiveRoleCodes(ctx context.Context, userID int64) ([]string, error) {
	const query = `
		SELECT DISTINCT role.role_code
		FROM user_role
		JOIN role ON role.id = user_role.role_id
		WHERE role.is_current=TRUE AND user_role.user_id = $1
			AND user_role.effective_start_date <= CURRENT_TIMESTAMP
			AND (user_role.effective_end_date IS NULL OR user_role.effective_end_date > CURRENT_TIMESTAMP)
		ORDER BY role.role_code`
	rows, err := r.db.Query(ctx, query, userID)
	if err != nil {
		return nil, fmt.Errorf("list active user roles: %w", err)
	}
	defer rows.Close()

	roles := make([]string, 0)
	for rows.Next() {
		var role string
		if err := rows.Scan(&role); err != nil {
			return nil, fmt.Errorf("scan active user role: %w", err)
		}
		roles = append(roles, role)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate active user roles: %w", err)
	}
	return roles, nil
}

// ChangePassword uses the previous hash to reject concurrent password changes
// and clears the initial password requirement.
func (r *AuthRepository) ChangePassword(ctx context.Context, userID int64, previousHash, nextHash, username string) error {
	result, err := r.db.Exec(ctx, `UPDATE "user" SET password_hash = $1, must_change_password = FALSE, updated_by = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND password_hash = $4 AND is_active = TRUE AND LOWER(status) = 'active'`, nextHash, username, userID, previousHash)
	if err != nil {
		return fmt.Errorf("change password: %w", err)
	}
	if result.RowsAffected() != 1 {
		return ErrInvalidCredentials
	}
	return nil
}
