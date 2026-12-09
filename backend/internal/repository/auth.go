package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/moh-uganda/cbhi/backend/internal/model"
)

var ErrInvalidCredentials = errors.New("invalid credentials")

type AuthRepository struct {
	db DBTX
}

func NewAuthRepository(db DBTX) *AuthRepository { return &AuthRepository{db: db} }

// IsActiveSession applies the login rule (current, enabled, status active) and
// checks that the session is neither revoked nor past its absolute expiry.
func (r *AuthRepository) IsActiveSession(ctx context.Context, userID int64, sessionID string) (bool, error) {
	if sessionID == "" {
		return false, nil
	}
	var active bool
	err := r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM "user" u
		JOIN user_session s ON s.user_id = u.id
		WHERE u.id = $1 AND s.id::text = $2 AND s.revoked_at IS NULL AND s.expires_at > CURRENT_TIMESTAMP
		AND u.is_current = TRUE AND u.is_active = TRUE AND LOWER(u.status) = 'active')`, userID, sessionID).Scan(&active)
	if err != nil {
		return false, fmt.Errorf("check active session: %w", err)
	}
	return active, nil
}

// CreateSession starts a session and removes the user's sessions that ended over 30 days ago.
func (r *AuthRepository) CreateSession(ctx context.Context, userID int64, expiresAt time.Time) (string, error) {
	if _, err := r.db.Exec(ctx, `DELETE FROM user_session WHERE user_id = $1
		AND COALESCE(revoked_at, expires_at) < CURRENT_TIMESTAMP - INTERVAL '30 days'`, userID); err != nil {
		return "", fmt.Errorf("remove old sessions: %w", err)
	}
	var id string
	if err := r.db.QueryRow(ctx, `INSERT INTO user_session (user_id, expires_at) VALUES ($1, $2) RETURNING id::text`,
		userID, expiresAt).Scan(&id); err != nil {
		return "", fmt.Errorf("create session: %w", err)
	}
	return id, nil
}

// SessionExpiry returns when an active session ends; ok is false if it was revoked or has ended.
func (r *AuthRepository) SessionExpiry(ctx context.Context, userID int64, sessionID string) (expiresAt time.Time, ok bool, err error) {
	err = r.db.QueryRow(ctx, `SELECT expires_at FROM user_session
		WHERE user_id = $1 AND id::text = $2 AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP`,
		userID, sessionID).Scan(&expiresAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return time.Time{}, false, nil
	}
	if err != nil {
		return time.Time{}, false, fmt.Errorf("load session: %w", err)
	}
	return expiresAt, true, nil
}

// RevokeUserSessions ends every active session of the user with that UUID.
func (r *AuthRepository) RevokeUserSessions(ctx context.Context, userUUID pgtype.UUID, revokedBy int64, reason string) (int64, error) {
	result, err := r.db.Exec(ctx, `UPDATE user_session
		SET revoked_at = CURRENT_TIMESTAMP, revoked_by = $2, revoke_reason = $3
		WHERE user_id = (SELECT id FROM "user" WHERE uuid = $1)
		AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP`, userUUID, revokedBy, reason)
	if err != nil {
		return 0, fmt.Errorf("revoke user sessions: %w", err)
	}
	return result.RowsAffected(), nil
}

// RevokeSessions ends the user's active sessions, all of them when sessionID is
// empty, otherwise only that one (or every other one when exceptSession is true).
func (r *AuthRepository) RevokeSessions(ctx context.Context, userID int64, sessionID string, exceptSession bool, revokedBy int64, reason string) (int64, error) {
	result, err := r.db.Exec(ctx, `UPDATE user_session
		SET revoked_at = CURRENT_TIMESTAMP, revoked_by = $3, revoke_reason = $4
		WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP
		AND ($2 = '' OR (id::text = $2) <> $5)`, userID, sessionID, revokedBy, reason, exceptSession)
	if err != nil {
		return 0, fmt.Errorf("revoke sessions: %w", err)
	}
	return result.RowsAffected(), nil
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
		WHERE role.is_current=TRUE AND ` + selectableRoleCodes + ` AND user_role.user_id = $1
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
