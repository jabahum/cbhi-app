package model

// UserRole contains the values needed when assigning a role to a user.
type UserRole struct {
	RoleName       string
	OrganizationID *int64
	IsPrimary      bool
	AssignedBy     string
}
