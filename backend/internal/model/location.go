package model

import (
	"time"

	"github.com/jackc/pgx/v5/pgtype"
)

type Location struct {
	ID        int64       `json:"id"`
	UUID      pgtype.UUID `json:"uuid"`
	Code      string      `json:"code"`
	Country   string      `json:"country"`
	SubRegion *string     `json:"sub_region,omitempty"`
	District  *string     `json:"district,omitempty"`
	County    *string     `json:"county,omitempty"`
	SubCounty *string     `json:"subcounty,omitempty"`
	Division  *string     `json:"division,omitempty"`
	Parish    *string     `json:"parish,omitempty"`
	Village   *string     `json:"village,omitempty"`
	CreatedBy string      `json:"created_by"`
	CreatedAt time.Time   `json:"created_at"`
	UpdatedBy *string     `json:"updated_by,omitempty"`
	UpdatedAt time.Time   `json:"updated_at"`
}

// ListQuery asks for one page of a list, with an optional free-text search and status filter.
type ListQuery struct {
	Page, PageSize int
	Search, Status string
}

// Offset is the number of rows before the requested page.
func (q ListQuery) Offset() int { return (q.Page - 1) * q.PageSize }
