package model

import "time"

type EncounterDetails struct {
	ServiceEncounter
	MemberID     int64  `json:"member_id"`
	MemberNumber string `json:"member_number"`
	MemberName   string `json:"member_name"`
	PolicyID     int64  `json:"policy_id"`
	PolicyCode   string `json:"policy_code"`
	PolicyName   string `json:"policy_name"`
}

type ServiceUtilization struct {
	ID                  int64     `json:"id"`
	EncounterID         int64     `json:"encounter_id"`
	ServiceID           int64     `json:"service_id"`
	PolicyServiceID     *int64    `json:"policy_service_id,omitempty"`
	ServiceCode         string    `json:"service_code"`
	ServiceType         string    `json:"service_type"`
	ServiceName         string    `json:"service_name"`
	ServiceDate         time.Time `json:"service_date"`
	Quantity            float64   `json:"quantity"`
	UnitAmount          float64   `json:"unit_amount"`
	TotalAmount         float64   `json:"total_amount"`
	CoveragePercentage  float64   `json:"coverage_percentage"`
	CoveredAmount       float64   `json:"covered_amount"`
	MemberAmount        float64   `json:"member_amount"`
	AuthorizationNumber *string   `json:"authorization_number,omitempty"`
	Status              string    `json:"status"`
	Notes               *string   `json:"notes,omitempty"`
	CreatedAt           time.Time `json:"created_at"`
	CreatedBy           string    `json:"created_by"`
}

type RecordUtilization struct {
	EncounterID         int64
	PolicyServiceID     int64
	Quantity            float64
	UnitAmount          float64
	AuthorizationNumber *string
	Notes               *string
	CreatedBy           string
}
