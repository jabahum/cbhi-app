package model

import "time"

type PolicyMember struct {
	GroupEnrollmentID       *int64             `json:"group_enrollment_id,omitempty"`
	EnrollmentUserID        int64              `json:"-"`
	DependantsCovered       int                `json:"dependants_covered"`
	Payment                 *EnrollmentPayment `json:"payment,omitempty"`
	ID                      int64              `json:"id"`
	MemberID                int64              `json:"member_id"`
	MemberNumber            string             `json:"member_number"`
	RelationshipType        *int64             `json:"relationship_type,omitempty"`
	PrincipalPolicyMemberID *int64             `json:"principal_policy_member_id,omitempty"`
	IsPrincipal             bool               `json:"is_principal"`
	EffectiveDate           time.Time          `json:"effective_date"`
	ExpiryDate              *time.Time         `json:"expiry_date,omitempty"`
	Status                  string             `json:"status"`
	PolicyID                int64              `json:"policy_id"`
	CreatedAt               time.Time          `json:"created_at"`
	CreatedBy               string             `json:"created_by"`
	PolicyCode              string             `json:"policy_code,omitempty"`
	SchemeName              string             `json:"scheme_name,omitempty"`
}

type PrincipalPolicyMember struct {
	GroupEnrollmentID *int64 `json:"group_enrollment_id,omitempty"`
	PolicyMemberID    int64  `json:"policy_member_id"`
	MemberID          int64  `json:"member_id"`
	MemberNumber      string `json:"member_number"`
	MemberName        string `json:"member_name"`
}

type RelationshipType struct {
	ID          int64  `json:"id"`
	Code        string `json:"code"`
	Description string `json:"description"`
	Status      string `json:"status"`
}
