package model

import "time"

type AdministrativeCost struct {
	ID                 int64     `json:"id"`
	OrganisationUnitID int64     `json:"organisation_unit_id"`
	OrganisationName   string    `json:"organisation_name"`
	Month              string    `json:"month"`
	Amount             float64   `json:"amount"`
	UpdatedAt          time.Time `json:"updated_at"`
}
