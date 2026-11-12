package model

import (
	"encoding/json"
	"errors"
	"regexp"
	"strings"
	"time"
)

var ErrInvalidEnrollmentPayment = errors.New("payment requires a receipt number, payment date, non-negative amount (up to two decimal places), payment method and payer")
var ErrInvalidCoveredDependants = errors.New("dependants_covered must be a non-negative integer")
var paymentAmountPattern = regexp.MustCompile(`^\d{1,12}(\.\d{1,2})?$`)

// EnrollmentPayment records money received; audit and status are set by the server.
type EnrollmentPayment struct {
	TotalAmountPayable json.Number `json:"total_amount_payable"`
	DependantsCovered  int         `json:"dependants_covered"`
	ReceiptNumber      string      `json:"receipt_number"`
	PaymentReference   string      `json:"payment_reference"`
	PaymentDate        string      `json:"payment_date"`
	PaymentAmount      json.Number `json:"payment_amount"`
	PaymentMethod      string      `json:"payment_method"`
	PaidBy             string      `json:"paid_by"`
}

func (p *EnrollmentPayment) Validate() error {
	if p == nil {
		return ErrInvalidEnrollmentPayment
	}
	p.ReceiptNumber = strings.TrimSpace(p.ReceiptNumber)
	p.PaymentReference = strings.TrimSpace(p.PaymentReference)
	p.PaymentMethod = strings.TrimSpace(p.PaymentMethod)
	p.PaidBy = strings.TrimSpace(p.PaidBy)
	_, err := time.Parse("2006-01-02T15:04", p.PaymentDate)
	if p.DependantsCovered < 0 || p.DependantsCovered > 2147483647 {
		return ErrInvalidCoveredDependants
	}
	if !paymentAmountPattern.MatchString(p.TotalAmountPayable.String()) || err != nil || p.ReceiptNumber == "" || len(p.ReceiptNumber) > 255 || len(p.PaymentReference) > 255 || p.PaymentMethod == "" || len(p.PaymentMethod) > 100 || p.PaidBy == "" || len(p.PaidBy) > 255 || !paymentAmountPattern.MatchString(p.PaymentAmount.String()) {
		return ErrInvalidEnrollmentPayment
	}
	return nil
}
