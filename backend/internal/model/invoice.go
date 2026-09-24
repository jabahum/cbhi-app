package model

type EncounterInvoice struct {
	Encounter EncounterDetails
	Lines     []ServiceUtilization
}
