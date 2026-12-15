package model

import "time"

// MemberEligibility describes the cover available to a member on a specific date.
type MemberEligibility struct {
	MemberID          int64            `json:"member_id"`
	MemberNumber      string           `json:"member_number"`
	MemberName        string           `json:"member_name"`
	AsOfDate          time.Time        `json:"as_of_date"`
	Eligible          bool             `json:"eligible"`
	Reason            string           `json:"reason"`
	HasEncounterToday bool             `json:"has_encounter_today"`
	EncounterActive   bool             `json:"encounter_active"`
	Policies          []EligiblePolicy `json:"policies"`
}

type EligiblePolicy struct {
	GroupCopayments []GroupCopayment        `json:"group_copayments,omitempty"`
	ID              int64                   `json:"id"`
	PolicyCode      string                  `json:"policy_code"`
	Name            string                  `json:"name"`
	EffectiveDate   time.Time               `json:"effective_date"`
	ExpiryDate      *time.Time              `json:"expiry_date,omitempty"`
	Services        []EligiblePolicyService `json:"services"`
}

type EligiblePolicyService struct {
	PolicyServiceID       int64    `json:"policy_service_id"`
	ServiceID             int64    `json:"service_id"`
	ServiceCode           string   `json:"service_code"`
	ServiceType           string   `json:"service_type"`
	ServiceName           string   `json:"service_name"`
	Description           *string  `json:"description,omitempty"`
	CoveragePercentage    float64  `json:"coverage_percentage"`
	ServiceCost           *float64 `json:"service_cost"`
	TopUpAmount           *float64 `json:"top_up_amount"`
	QuantityLimit         *int     `json:"quantity_limit,omitempty"`
	AmountLimit           *float64 `json:"amount_limit,omitempty"`
	RequiresAuthorization bool     `json:"requires_authorization"`
	WaitingPeriodDays     int      `json:"waiting_period_days"`
}
