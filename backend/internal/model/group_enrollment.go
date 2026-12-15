package model

import (
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"
)

var groupCopaymentAmountPattern = regexp.MustCompile(`^\d{1,10}(\.\d{1,2})?$`)

type GroupEnrollment struct {
	PackageName        string                  `json:"package_name,omitempty"`
	TotalPremiumAmount json.Number             `json:"total_premium_amount,omitempty"`
	AmountPaid         json.Number             `json:"amount_paid,omitempty"`
	PaidAsOf           string                  `json:"paid_as_of,omitempty"`
	ID                 int64                   `json:"id,omitempty"`
	PolicyID           int64                   `json:"policy_id"`
	StartDate          string                  `json:"start_date"`
	EndDate            string                  `json:"end_date"`
	Copayments         []GroupCopayment        `json:"copayments"`
	Premium            *GroupEnrollmentPremium `json:"premium,omitempty"`
}

type GroupCopayment struct {
	ServiceType string      `json:"service_type"`
	Amount      json.Number `json:"copayment_amount"`
}

func (e GroupEnrollment) Validate() error {
	start, startErr := time.Parse(time.DateOnly, e.StartDate)
	end, endErr := time.Parse(time.DateOnly, e.EndDate)
	if e.PolicyID <= 0 || startErr != nil || endErr != nil || end.Before(start) {
		return errors.New("select a package and enter valid enrollment dates with the end on or after the start")
	}
	seen := make(map[string]bool)
	for _, copayment := range e.Copayments {
		if (copayment.ServiceType != "IPD" && copayment.ServiceType != "OPD") ||
			seen[copayment.ServiceType] || !groupCopaymentAmountPattern.MatchString(copayment.Amount.String()) {
			return errors.New("enter one nonnegative copayment amount below UGX 10 billion with up to two decimal places per IPD or OPD service type")
		}
		seen[copayment.ServiceType] = true
	}
	if e.Premium != nil {
		if _, err := e.Premium.Schedule(start, end); err != nil {
			return err
		}
		if e.Premium.InitialPayment != nil {
			if err := e.Premium.InitialPayment.Validate(); err != nil {
				return err
			}
			total, _ := groupAmountCents(e.Premium.QuotedAmount)
			paid, _ := groupAmountCents(e.Premium.InitialPayment.AmountReceived)
			switch e.Premium.PaymentType {
			case "FULL":
				if paid != total {
					return errors.New("a full payment must equal the total premium")
				}
			case "PARTIAL":
				if paid >= total {
					return errors.New("a partial payment must be less than the total premium")
				}
			case "": // Earlier clients submitted the amount without a payment type.
			default:
				return errors.New("select full payment or partial payment")
			}
		} else if e.Premium.PaymentType != "" {
			return errors.New("enter the payment details for the selected payment type")
		}
	}
	return nil
}

type GroupEnrollmentPremium struct {
	PaymentType      string               `json:"payment_type,omitempty"`
	PaymentFrequency string               `json:"payment_frequency"`
	QuotedAmount     json.Number          `json:"quoted_amount"`
	InitialPayment   *GroupPremiumPayment `json:"initial_payment,omitempty"`
}

func groupPaymentInterval(frequency string) (int, bool) {
	switch frequency {
	case "FULL":
		return 0, true
	case "MONTHLY":
		return 1, true
	case "QUARTERLY":
		return 3, true
	case "SEMI_ANNUALLY":
		return 6, true
	case "ANNUALLY":
		return 12, true
	default:
		return 0, false
	}
}

func groupDueDate(start time.Time, months int) time.Time {
	month := time.Date(start.Year(), start.Month()+time.Month(months), 1, 0, 0, 0, 0, time.UTC)
	lastDay := month.AddDate(0, 1, -1).Day()
	return month.AddDate(0, 0, min(start.Day(), lastDay)-1)
}

func (p GroupEnrollmentPremium) Schedule(start, end time.Time) (GroupPremiumSchedule, error) {
	schedule := GroupPremiumSchedule{PaymentFrequency: p.PaymentFrequency, TotalPremium: p.QuotedAmount}
	total, valid := groupAmountCents(p.QuotedAmount)
	interval, validFrequency := groupPaymentInterval(p.PaymentFrequency)
	if !valid || !validFrequency {
		return schedule, errors.New("select a payment frequency for a package with a positive premium")
	}
	count := 1
	if interval > 0 {
		for count <= 400 && !groupDueDate(start, count*interval).After(end) {
			count++
		}
	}
	if count > 400 || total < int64(count) {
		return schedule, errors.New("the package premium cannot be split across the selected installment dates")
	}
	for i := 0; i < count; i++ {
		amount := total / int64(count)
		if int64(i) < total%int64(count) {
			amount++
		}
		schedule.Installments = append(schedule.Installments, GroupPremiumInstallment{
			DueDate:   groupDueDate(start, i*interval).Format(time.DateOnly),
			AmountDue: json.Number(fmt.Sprintf("%d.%02d", amount/100, amount%100)),
		})
	}
	return schedule, nil
}

type GroupPremiumSchedule struct {
	PaymentFrequency   string                    `json:"payment_frequency"`
	InitialPaymentType string                    `json:"initial_payment_type,omitempty"`
	InitialPayment     *GroupPremiumPayment      `json:"initial_payment,omitempty"`
	TotalPremium       json.Number               `json:"total_premium_amount"`
	Installments       []GroupPremiumInstallment `json:"installments"`
}

type GroupPremiumInstallment struct {
	DueDate    string      `json:"due_date"`
	AmountDue  json.Number `json:"amount_due"`
	AmountPaid json.Number `json:"amount_paid,omitempty"`
}

type GroupPremiumPayment struct {
	ReceiptNumber    string      `json:"receipt_number"`
	PaymentReference string      `json:"payment_reference"`
	PaymentDate      string      `json:"payment_date"`
	PaymentMethod    string      `json:"payment_method"`
	AmountReceived   json.Number `json:"amount_received"`
}

func groupAmountCents(amount json.Number) (int64, bool) {
	value := amount.String()
	if !paymentAmountPattern.MatchString(value) {
		return 0, false
	}
	whole, fraction, _ := strings.Cut(value, ".")
	units, _ := strconv.ParseInt(whole, 10, 64)
	cents, _ := strconv.ParseInt((fraction + "00")[:2], 10, 64)
	return units*100 + cents, units > 0 || cents > 0
}

func (s GroupPremiumSchedule) Validate() error {
	interval, validFrequency := groupPaymentInterval(s.PaymentFrequency)
	if !validFrequency ||
		len(s.Installments) == 0 || len(s.Installments) > 400 ||
		(s.PaymentFrequency == "FULL" && len(s.Installments) != 1) {
		return errors.New("select a payment frequency and provide the installment schedule")
	}
	total, valid := groupAmountCents(s.TotalPremium)
	if !valid {
		return errors.New("enter a positive total group premium with up to two decimal places")
	}
	var sum int64
	var first time.Time
	for i, item := range s.Installments {
		date, err := time.Parse(time.DateOnly, item.DueDate)
		amount, valid := groupAmountCents(item.AmountDue)
		if err != nil || !valid {
			return errors.New("each installment needs a valid date and a positive amount with up to two decimal places")
		}
		if i == 0 {
			first = date
		} else {
			expected := groupDueDate(first, i*interval)
			if !date.Equal(expected) {
				return errors.New("installment dates must follow the selected frequency from the first due date")
			}
		}
		sum += amount
	}
	if sum != total {
		return errors.New("installment amounts must add up to the total group premium")
	}
	return nil
}

func (p *GroupPremiumPayment) Validate() error {
	p.ReceiptNumber = strings.TrimSpace(p.ReceiptNumber)
	p.PaymentReference = strings.TrimSpace(p.PaymentReference)
	p.PaymentMethod = strings.ToUpper(strings.TrimSpace(p.PaymentMethod))
	switch p.PaymentMethod {
	case "CASH", "MOBILE_MONEY", "BANK_TRANSFER", "CARD", "CHEQUE":
	default:
		return errors.New("choose a valid payment method")
	}
	_, valid := groupAmountCents(p.AmountReceived)
	_, err := time.Parse(time.DateOnly, p.PaymentDate)
	if !valid || err != nil || p.ReceiptNumber == "" || p.PaymentMethod == "" ||
		len(p.ReceiptNumber) > 255 || len(p.PaymentReference) > 255 || len(p.PaymentMethod) > 100 {
		return errors.New("enter a receipt number, payment date, payment method and a positive amount with up to two decimal places")
	}
	return nil
}
