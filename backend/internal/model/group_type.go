package model

import (
	"time"

	"github.com/jackc/pgx/v5/pgtype"
)

type GroupType struct {
	ID          int64       `json:"id"`
	UUID        pgtype.UUID `json:"uuid"`
	TypeCode    string      `json:"type_code"`
	TypeName    string      `json:"type_name"`
	Description *string     `json:"description,omitempty"`
	Status      string      `json:"status"`
	CreatedAt   time.Time   `json:"created_at"`
	CreatedBy   string      `json:"created_by"`
	UpdatedAt   time.Time   `json:"updated_at"`
	UpdatedBy   *string     `json:"updated_by,omitempty"`
}

type GroupTypeSearchFilters struct {
	Search *string
	Status *string
}
