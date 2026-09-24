package model

import "time"

type ServiceEncounter struct {
	ID              int64      `json:"id"`
	EncounterNumber string     `json:"encounter_number"`
	PolicyMemberID  int64      `json:"policy_member_id"`
	ProviderID      int64      `json:"provider_id"`
	ProviderName    string     `json:"provider_name"`
	EncounterType   string     `json:"encounter_type"`
	EncounterDate   time.Time  `json:"encounter_date"`
	StartedAt       time.Time  `json:"started_at"`
	CompletedAt     *time.Time `json:"completed_at,omitempty"`
	Status          string     `json:"status"`
	Notes           *string    `json:"notes,omitempty"`
	CreatedAt       time.Time  `json:"created_at"`
	CreatedBy       string     `json:"created_by"`
}

type StartEncounter struct {
	MemberNumber  string
	PolicyID      int64
	EncounterType string
	Notes         *string
	CreatedBy     string
}
