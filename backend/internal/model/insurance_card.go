package model

import "time"

type InsuranceCard struct {
	MemberNumber  string
	InsuredName   string
	PrincipalName string
	SchemeName    string
	PackageName   string
	EffectiveDate time.Time
	ExpiryDate    *time.Time
}
