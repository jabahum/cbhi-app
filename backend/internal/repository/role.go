package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/moh-uganda/cbhi/backend/internal/model"
)

const selectableRoleCodes = "role_code IN ('" + model.RoleSchemeAdministrator + "', '" + model.RoleSchemeUser + "')"
const findSelectableRole = `SELECT id FROM role WHERE is_current=TRUE AND role_name = $1 AND ` + selectableRoleCodes

type RoleRepository struct{ db DBTX }

func NewRoleRepository(db DBTX) *RoleRepository { return &RoleRepository{db: db} }

func (r *RoleRepository) List(ctx context.Context) ([]model.Role, error) {
	const query = `SELECT id, role_code, role_name, description FROM role WHERE is_current=TRUE AND ` + selectableRoleCodes + ` ORDER BY role_name`
	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("list roles: %w", err)
	}
	defer rows.Close()
	roles := make([]model.Role, 0)
	for rows.Next() {
		var role model.Role
		if err := rows.Scan(&role.ID, &role.RoleCode, &role.RoleName, &role.Description); err != nil {
			return nil, fmt.Errorf("scan role: %w", err)
		}
		roles = append(roles, role)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate roles: %w", err)
	}
	return roles, nil
}

func (r *RoleRepository) ListActiveByUser(ctx context.Context) (map[int64][]string, error) {
	const query = `SELECT user_role.user_id, role.role_name FROM user_role JOIN role ON role.id = user_role.role_id WHERE role.is_current=TRUE AND ` + selectableRoleCodes + ` AND user_role.effective_start_date <= CURRENT_TIMESTAMP AND (user_role.effective_end_date IS NULL OR user_role.effective_end_date > CURRENT_TIMESTAMP) ORDER BY user_role.user_id, user_role.is_primary DESC, role.role_name`
	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("list active roles by user: %w", err)
	}
	defer rows.Close()
	result := make(map[int64][]string)
	for rows.Next() {
		var userID int64
		var roleName string
		if err := rows.Scan(&userID, &roleName); err != nil {
			return nil, fmt.Errorf("scan active user role: %w", err)
		}
		result[userID] = append(result[userID], roleName)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate active user roles: %w", err)
	}
	return result, nil
}

func (r *RoleRepository) AssignPrimary(ctx context.Context, userUUID pgtype.UUID, roleName, assignedBy string) error {
	beginner, ok := r.db.(transactionBeginner)
	if !ok {
		return errors.New("assign role: database does not support transactions")
	}
	tx, err := beginner.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin role assignment: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if err := setAuditActor(ctx, tx); err != nil {
		return err
	}

	var userID, roleID int64
	if err := tx.QueryRow(ctx, `SELECT id FROM "user" WHERE is_current=TRUE AND uuid = $1 FOR UPDATE`, userUUID).Scan(&userID); errors.Is(err, pgx.ErrNoRows) {
		return ErrUserNotFound
	} else if err != nil {
		return fmt.Errorf("find user for role assignment: %w", err)
	}
	if err := tx.QueryRow(ctx, findSelectableRole, roleName).Scan(&roleID); errors.Is(err, pgx.ErrNoRows) {
		return ErrRoleNotFound
	} else if err != nil {
		return fmt.Errorf("find assigned role: %w", err)
	}

	const replaceRole = `
  WITH expired AS (
   UPDATE user_role SET effective_end_date = GREATEST(effective_start_date, statement_timestamp())
   WHERE user_id = $1 AND (effective_end_date IS NULL OR effective_end_date > statement_timestamp())
  )
  INSERT INTO user_role (user_id, role_id, effective_start_date, is_primary, assigned_at, assigned_by)
  VALUES ($1, $2, statement_timestamp(), TRUE, statement_timestamp(), $3)`
	if _, err := tx.Exec(ctx, replaceRole, userID, roleID, assignedBy); err != nil {
		return fmt.Errorf("replace user role: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit role assignment: %w", err)
	}
	return nil
}

var (
	ErrDuplicateRole     = errors.New("a role with this name already exists")
	ErrInvalidRoleName   = errors.New("role_name is required and must be at most 100 characters")
	ErrPrivilegeNotFound = errors.New("one or more privileges were not found")
	ErrPrivilegeNotHeld  = errors.New("you can only grant privileges that one of your roles grants")
)

// A grant row in effect now; the alias is grant_row.
const currentGrant = `grant_row.effective_start_date <= CURRENT_TIMESTAMP
 AND (grant_row.effective_end_date IS NULL OR grant_row.effective_end_date > CURRENT_TIMESTAMP)`

const findRole = `SELECT EXISTS (SELECT 1 FROM role WHERE id = $1 AND is_current = TRUE AND ` + selectableRoleCodes + `)`

// ListPrivileges returns the active privileges roles can grant.
func (r *RoleRepository) ListPrivileges(ctx context.Context) ([]model.Privilege, error) {
	rows, err := r.db.Query(ctx, `SELECT id, privilege_code, privilege_name, description FROM privilege WHERE UPPER(status) = 'ACTIVE' ORDER BY privilege_code`)
	if err != nil {
		return nil, fmt.Errorf("list privileges: %w", err)
	}
	defer rows.Close()
	items := make([]model.Privilege, 0)
	for rows.Next() {
		var item model.Privilege
		if err := rows.Scan(&item.ID, &item.Code, &item.Name, &item.Description); err != nil {
			return nil, fmt.Errorf("scan privilege: %w", err)
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

// RolePrivileges returns the codes of the active privileges a selectable role grants now.
func (r *RoleRepository) RolePrivileges(ctx context.Context, roleID int64) ([]string, error) {
	var exists bool
	if err := r.db.QueryRow(ctx, findRole, roleID).Scan(&exists); err != nil {
		return nil, fmt.Errorf("find role: %w", err)
	}
	if !exists {
		return nil, ErrRoleNotFound
	}
	rows, err := r.db.Query(ctx, `SELECT DISTINCT privilege.privilege_code FROM role_privilege grant_row
 JOIN privilege ON privilege.id = grant_row.privilege_id AND UPPER(privilege.status) = 'ACTIVE'
 WHERE grant_row.role_id = $1 AND `+currentGrant+` ORDER BY privilege.privilege_code`, roleID)
	if err != nil {
		return nil, fmt.Errorf("list role privileges: %w", err)
	}
	defer rows.Close()
	codes := make([]string, 0)
	for rows.Next() {
		var code string
		if err := rows.Scan(&code); err != nil {
			return nil, fmt.Errorf("scan role privilege: %w", err)
		}
		codes = append(codes, code)
	}
	return codes, rows.Err()
}

// UpdateRole changes a selectable role's name and description; its code is fixed.
func (r *RoleRepository) UpdateRole(ctx context.Context, role model.Role, updatedBy string) (*model.Role, error) {
	role.RoleName = strings.TrimSpace(role.RoleName)
	if role.RoleName == "" || len(role.RoleName) > 100 {
		return nil, ErrInvalidRoleName
	}
	if role.Description != nil {
		if trimmed := strings.TrimSpace(*role.Description); trimmed == "" {
			role.Description = nil
		} else {
			role.Description = &trimmed
		}
	}
	beginner, ok := r.db.(transactionBeginner)
	if !ok {
		return nil, errors.New("update role: database does not support transactions")
	}
	tx, err := beginner.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin role update: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if err := setAuditActor(ctx, tx); err != nil {
		return nil, err
	}
	updated := role
	err = tx.QueryRow(ctx, `UPDATE role SET role_name = $2::text, description = $3::text, updated_by = $4::text, updated_at = CURRENT_TIMESTAMP
 WHERE id = $1 AND is_current = TRUE AND `+selectableRoleCodes+`
 AND NOT EXISTS (SELECT 1 FROM role other WHERE other.is_current = TRUE AND other.id <> $1 AND LOWER(other.role_name) = LOWER($2::text))
 RETURNING role_code`, role.ID, role.RoleName, role.Description, updatedBy).Scan(&updated.RoleCode)
	if errors.Is(err, pgx.ErrNoRows) {
		var exists bool
		if err := tx.QueryRow(ctx, findRole, role.ID).Scan(&exists); err != nil {
			return nil, fmt.Errorf("find role: %w", err)
		}
		if exists {
			return nil, ErrDuplicateRole
		}
		return nil, ErrRoleNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("update role: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit role update: %w", err)
	}
	return &updated, nil
}

// ReplaceRolePrivileges sets the privileges a role grants. A privilege the role does not already grant can only be
// added by a user whose own active roles grant it; keeping or removing one is always allowed.
func (r *RoleRepository) ReplaceRolePrivileges(ctx context.Context, roleID int64, codes []string, actorID int64, actor string) error {
	beginner, ok := r.db.(transactionBeginner)
	if !ok {
		return errors.New("replace role privileges: database does not support transactions")
	}
	tx, err := beginner.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin role privilege replacement: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if err := setAuditActor(ctx, tx); err != nil {
		return err
	}
	var exists bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM role WHERE id = $1 AND is_current = TRUE AND `+selectableRoleCodes+` FOR UPDATE)`, roleID).Scan(&exists); err != nil {
		return fmt.Errorf("find role: %w", err)
	}
	if !exists {
		return ErrRoleNotFound
	}
	var unknown int
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM unnest($1::text[]) AS wanted(code)
 WHERE NOT EXISTS (SELECT 1 FROM privilege WHERE privilege.privilege_code = wanted.code AND UPPER(privilege.status) = 'ACTIVE')`, codes).Scan(&unknown); err != nil {
		return fmt.Errorf("check privileges: %w", err)
	}
	if unknown > 0 {
		return ErrPrivilegeNotFound
	}
	var notHeld int
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM privilege WHERE privilege.privilege_code = ANY ($2::text[])
 AND NOT EXISTS (SELECT 1 FROM role_privilege grant_row WHERE grant_row.role_id = $1 AND grant_row.privilege_id = privilege.id AND `+currentGrant+`)
 AND NOT EXISTS (SELECT 1 FROM user_role assignment
  JOIN role held ON held.id = assignment.role_id AND held.is_current = TRUE
  JOIN role_privilege grant_row ON grant_row.role_id = held.id AND grant_row.privilege_id = privilege.id
  WHERE assignment.user_id = $3 AND assignment.effective_start_date <= CURRENT_TIMESTAMP
  AND (assignment.effective_end_date IS NULL OR assignment.effective_end_date > CURRENT_TIMESTAMP) AND `+currentGrant+`)`, roleID, codes, actorID).Scan(&notHeld); err != nil {
		return fmt.Errorf("check held privileges: %w", err)
	}
	if notHeld > 0 {
		return ErrPrivilegeNotHeld
	}
	if _, err := tx.Exec(ctx, `UPDATE role_privilege grant_row SET effective_end_date = CURRENT_TIMESTAMP, updated_by = $3, updated_at = CURRENT_TIMESTAMP
 WHERE grant_row.role_id = $1 AND `+currentGrant+` AND grant_row.privilege_id NOT IN (SELECT id FROM privilege WHERE privilege_code = ANY ($2::text[]))`, roleID, codes, actor); err != nil {
		return fmt.Errorf("end role privileges: %w", err)
	}
	if _, err := tx.Exec(ctx, `INSERT INTO role_privilege (role_id, privilege_id, effective_start_date, created_by)
 SELECT $1, privilege.id, CURRENT_TIMESTAMP, $3 FROM privilege WHERE privilege.privilege_code = ANY ($2::text[])
 AND NOT EXISTS (SELECT 1 FROM role_privilege grant_row WHERE grant_row.role_id = $1 AND grant_row.privilege_id = privilege.id AND `+currentGrant+`)`, roleID, codes, actor); err != nil {
		return fmt.Errorf("grant role privileges: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit role privileges: %w", err)
	}
	return nil
}
