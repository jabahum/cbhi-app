package model

// Role is a selectable system access role.
type Role struct {
	ID       int64  `json:"id"`
	RoleName string `json:"role_name"`
}

// RoleSchemeAdministrator grants access to scheme configuration and user management.
const RoleSchemeAdministrator = "Scheme Administrator"
