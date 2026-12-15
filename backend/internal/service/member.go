package service

import (
	"context"
	"errors"
	"fmt"
	"net/mail"
	"regexp"
	"strings"

	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
)

var ErrInvalidMemberRegistration = errors.New("invalid member registration")
var ugandaPhonePattern = regexp.MustCompile(`^(?:0[2-7][0-9]{8}|\+?256[2-7][0-9]{8})$`)

type MemberRegistrar interface {
	Register(context.Context, *model.MemberRegistration) (*model.Member, error)
	List(context.Context) ([]model.Member, error)
	FindByID(context.Context, int64) (*model.Member, error)
	Search(context.Context, repository.MemberSearchFilters) ([]model.Member, int64, error)
}

type MemberUpdater interface {
	Update(context.Context, *model.Member) (*model.Member, error)
}

type MemberSearchFilters struct {
	model.ListQuery
	UserID      int64
	Name        *string
	PhoneNumber *string
	NIN         *string
	Number      string
}

func (s *MemberService) List(ctx context.Context) ([]model.Member, error) {
	members, _, err := s.Search(ctx, MemberSearchFilters{ListQuery: model.ListQuery{Page: 1, PageSize: 100}})
	return members, err
}

func (s *MemberService) Search(ctx context.Context, filters MemberSearchFilters) ([]model.Member, int64, error) {
	members, total, err := s.members.Search(ctx, repository.MemberSearchFilters{
		ListQuery: filters.ListQuery, UserID: filters.UserID, Name: filters.Name, PhoneNumber: filters.PhoneNumber,
		NIN: filters.NIN, Number: filters.Number,
	})
	if err != nil {
		return nil, 0, fmt.Errorf("list members: %w", err)
	}
	return members, total, nil
}

func (s *MemberService) GetByID(ctx context.Context, id int64) (*model.Member, error) {
	if id <= 0 {
		return nil, invalidMemberRegistration("member ID must be greater than zero")
	}
	member, err := s.members.FindByID(ctx, id)
	if err != nil {
		return nil, fmt.Errorf("get member: %w", err)
	}
	return member, nil
}

func (s *MemberService) Update(ctx context.Context, member *model.Member) (*model.Member, error) {
	if member == nil {
		return nil, invalidMemberRegistration("member is required")
	}
	member.Number = strings.TrimSpace(member.Number)
	member.FirstName = strings.TrimSpace(member.FirstName)
	member.LastName = strings.TrimSpace(member.LastName)
	member.Status = strings.TrimSpace(member.Status)
	if member.ID <= 0 || member.FirstName == "" || member.LastName == "" || member.DateOfBirth.IsZero() || member.Status == "" || member.UpdatedBy == nil || strings.TrimSpace(*member.UpdatedBy) == "" {
		return nil, invalidMemberRegistration("member id, first name, last name, date of birth, status and updated_by are required")
	}
	updatedBy := strings.TrimSpace(*member.UpdatedBy)
	member.UpdatedBy = &updatedBy
	member.NationalIDNumber = normalizeOptionalNationalID(member.NationalIDNumber)
	member.PrimaryPhoneNumber = normalizeOptionalPhone(member.PrimaryPhoneNumber)
	member.AlternatePhoneNumber = normalizeOptionalPhone(member.AlternatePhoneNumber)
	if err := normalizeMemberEmail(member); err != nil {
		return nil, err
	}
	updater, ok := s.members.(MemberUpdater)
	if !ok {
		return nil, errors.New("update member: repository does not support updates")
	}
	updated, err := updater.Update(ctx, member)
	if err != nil {
		return nil, fmt.Errorf("update member: %w", err)
	}
	return updated, nil
}

type MemberService struct {
	members MemberRegistrar
}

func NewMemberService(members MemberRegistrar) *MemberService {
	return &MemberService{members: members}
}

func (s *MemberService) Register(ctx context.Context, registration *model.MemberRegistration) (*model.Member, error) {
	if registration == nil {
		return nil, invalidMemberRegistration("registration is required")
	}
	if err := normalizeRegistration(registration); err != nil {
		return nil, err
	}
	if len(registration.Dependants) > 0 {
		if registration.PolicyEnrollment == nil || !registration.PolicyEnrollment.IsPrincipal {
			return nil, invalidMemberRegistration("dependants can only be added when the member is enrolled on a package as a principal")
		}
		if err := validateDependants(registration.Dependants, registration.Member.CreatedBy); err != nil {
			return nil, err
		}
	}

	member, err := s.members.Register(ctx, registration)
	if err != nil {
		return nil, fmt.Errorf("register member: %w", err)
	}
	return member, nil
}

// DependantRegistrar adds dependants under an existing principal enrollment.
type DependantRegistrar interface {
	RegisterDependants(context.Context, int64, []model.MemberRegistration) ([]model.Member, error)
}

// RegisterDependants validates new dependants and enrolls them under the
// principal enrollment, all in one transaction.
func (s *MemberService) RegisterDependants(ctx context.Context, principalPolicyMemberID int64, createdBy string, dependants []model.MemberRegistration) ([]model.Member, error) {
	if principalPolicyMemberID <= 0 {
		return nil, invalidMemberRegistration("a principal enrollment is required to add dependants")
	}
	if err := validateDependants(dependants, createdBy); err != nil {
		return nil, err
	}
	registrar, ok := s.members.(DependantRegistrar)
	if !ok {
		return nil, errors.New("register dependants: repository does not support dependants")
	}
	created, err := registrar.RegisterDependants(ctx, principalPolicyMemberID, dependants)
	if err != nil {
		return nil, fmt.Errorf("register dependants: %w", err)
	}
	return created, nil
}

// validateDependants applies the member registration rules to each dependant.
// Their package, dates and status come from the principal's enrollment, so
// only the relationship to the principal is checked here.
func validateDependants(dependants []model.MemberRegistration, createdBy string) error {
	for i := range dependants {
		dependant := &dependants[i]
		if strings.TrimSpace(dependant.Member.CreatedBy) == "" {
			dependant.Member.CreatedBy = createdBy
		}
		label := fmt.Sprintf("dependant %d", i+1)
		if name := strings.TrimSpace(dependant.Member.FirstName + " " + dependant.Member.LastName); name != "" {
			label += " (" + name + ")"
		}
		enrollment := dependant.PolicyEnrollment
		switch {
		case len(dependant.Dependants) > 0:
			return invalidMemberRegistration(label + ": a dependant cannot have dependants")
		case enrollment == nil || enrollment.RelationshipType == nil || *enrollment.RelationshipType <= 0:
			return invalidMemberRegistration(label + ": relationship to the principal is required")
		case enrollment.Payment != nil:
			return invalidMemberRegistration(label + ": dependants are covered by the principal member's premium")
		}
		dependant.PolicyEnrollment = nil
		err := normalizeRegistration(dependant)
		dependant.PolicyEnrollment = enrollment
		if err != nil {
			var field *FieldError
			detail := strings.TrimPrefix(err.Error(), ErrInvalidMemberRegistration.Error()+": ")
			if errors.As(err, &field) {
				detail = field.Message
			}
			return invalidMemberRegistration(label + ": " + detail)
		}
		enrollment.CreatedBy = dependant.Member.CreatedBy
	}
	return nil
}

// normalizeRegistration trims a registration and checks its required fields.
func normalizeRegistration(registration *model.MemberRegistration) error {
	m := &registration.Member
	a := &registration.Address
	m.Number = strings.TrimSpace(m.Number)
	m.FirstName = strings.TrimSpace(m.FirstName)
	m.LastName = strings.TrimSpace(m.LastName)
	m.Status = strings.TrimSpace(m.Status)
	m.CreatedBy = strings.TrimSpace(m.CreatedBy)
	m.NationalIDNumber = normalizeOptionalNationalID(m.NationalIDNumber)
	m.PrimaryPhoneNumber = normalizeOptionalPhone(m.PrimaryPhoneNumber)
	m.AlternatePhoneNumber = normalizeOptionalPhone(m.AlternatePhoneNumber)
	a.Village = trimOptionalString(a.Village)
	a.Country = trimOptionalString(a.Country)
	a.SubRegion = trimOptionalString(a.SubRegion)
	a.District = trimOptionalString(a.District)
	a.County = trimOptionalString(a.County)
	a.SubCounty = trimOptionalString(a.SubCounty)
	a.Parish = trimOptionalString(a.Parish)
	a.AddressTypeCode = strings.TrimSpace(a.AddressTypeCode)
	a.Status = strings.TrimSpace(a.Status)
	if registration.Relationship != nil {
		r := registration.Relationship
		r.RelatedMemberNumber = strings.TrimSpace(r.RelatedMemberNumber)
		r.RelationshipTypeCode = strings.TrimSpace(r.RelationshipTypeCode)
		r.Status = strings.TrimSpace(r.Status)
	}

	switch {
	case m.FirstName == "":
		return invalidMemberRegistration("first_name is required")
	case m.LastName == "":
		return invalidMemberRegistration("last_name is required")
	case m.DateOfBirth.IsZero():
		return invalidMemberRegistration("date_of_birth is required")
	case m.Status == "":
		return invalidMemberRegistration("status is required")
	case m.CreatedBy == "":
		return invalidMemberRegistration("created_by is required")
	case m.PrimaryPhoneNumber != nil && *m.PrimaryPhoneNumber != "" && !ugandaPhonePattern.MatchString(*m.PrimaryPhoneNumber):
		return fieldError(ErrInvalidMemberRegistration, "primary_phone_number", "primary_phone_number must be a valid Ugandan phone number")
	case m.AlternatePhoneNumber != nil && *m.AlternatePhoneNumber != "" && !ugandaPhonePattern.MatchString(*m.AlternatePhoneNumber):
		return fieldError(ErrInvalidMemberRegistration, "alternate_phone_number", "alternate_phone_number must be a valid Ugandan phone number")
	case a.AddressTypeCode == "":
		return invalidMemberRegistration("address_type_code is required")
	case a.Status == "":
		return invalidMemberRegistration("address status is required")
	case a.EffectiveStartDate.IsZero():
		return invalidMemberRegistration("address effective_start_date is required")
	}
	if r := registration.Relationship; r != nil {
		switch {
		case r.RelatedMemberNumber == "":
			return invalidMemberRegistration("related_member_number is required")
		case r.RelationshipTypeCode == "":
			return invalidMemberRegistration("relationship_type_code is required")
		case r.Status == "":
			return invalidMemberRegistration("relationship status is required")
		case r.EffectiveFrom.IsZero():
			return invalidMemberRegistration("relationship effective_from is required")
		}
	}
	if assignment := registration.GroupAssignment; assignment != nil {
		assignment.GroupNumber = strings.TrimSpace(assignment.GroupNumber)
		assignment.GroupMember.CreatedBy = strings.TrimSpace(assignment.GroupMember.CreatedBy)
		if assignment.GroupMember.CreatedBy == "" {
			assignment.GroupMember.CreatedBy = m.CreatedBy
		}
		switch {
		case assignment.GroupNumber == "":
			return invalidMemberRegistration("group_assignment.group_number is required")
		case assignment.GroupMember.JoinDate.IsZero():
			return invalidMemberRegistration("group_assignment.join_date is required")
		case assignment.GroupMember.ExitDate != nil && assignment.GroupMember.ExitDate.Before(assignment.GroupMember.JoinDate):
			return invalidMemberRegistration("group_assignment.exit_date cannot precede join_date")
		}
	}
	if enrollment := registration.PolicyEnrollment; enrollment != nil {
		enrollment.Status = strings.TrimSpace(enrollment.Status)
		enrollment.CreatedBy = strings.TrimSpace(enrollment.CreatedBy)
		switch {
		case enrollment.PolicyID <= 0:
			return invalidMemberRegistration("policy_enrollment.policy_id is required")
		case enrollment.EffectiveDate.IsZero():
			return invalidMemberRegistration("policy_enrollment.effective_date is required")
		case enrollment.ExpiryDate != nil && enrollment.ExpiryDate.Before(enrollment.EffectiveDate):
			return invalidMemberRegistration("policy_enrollment.expiry_date cannot precede effective_date")
		case enrollment.Status == "":
			return invalidMemberRegistration("policy_enrollment.status is required")
		case enrollment.CreatedBy == "":
			enrollment.CreatedBy = m.CreatedBy
		}
		if !enrollment.IsPrincipal && (enrollment.RelationshipType == nil || enrollment.PrincipalPolicyMemberID == nil) {
			return invalidMemberRegistration("policy_enrollment principal and relationship type are required for a dependant")
		}
	}
	return nil
}

func invalidMemberRegistration(message string) error {
	return fmt.Errorf("%w: %s", ErrInvalidMemberRegistration, message)
}

func trimOptionalString(value *string) *string {
	if value == nil {
		return nil
	}
	trimmed := strings.TrimSpace(*value)
	return &trimmed
}

var (
	localUgandaPhone  = regexp.MustCompile(`^0[2-7][0-9]{8}$`)
	unprefixedUgPhone = regexp.MustCompile(`^256[2-7][0-9]{8}$`)
)

// normalizeOptionalPhone strips separators and converts Ugandan numbers to
// E.164: a leading 0 or a bare 256 country code becomes +256.
func normalizeOptionalPhone(value *string) *string {
	if value == nil {
		return nil
	}
	normalized := strings.NewReplacer(" ", "", "-", "", "(", "", ")", "", ".", "").Replace(strings.TrimSpace(*value))
	switch {
	case localUgandaPhone.MatchString(normalized):
		normalized = "+256" + normalized[1:]
	case unprefixedUgPhone.MatchString(normalized):
		normalized = "+" + normalized
	}
	return &normalized
}

func normalizeOptionalNationalID(value *string) *string {
	if value == nil {
		return nil
	}
	nationalID := strings.ToUpper(strings.TrimSpace(*value))
	return &nationalID
}

// normalizeMemberEmail lowercases an optional email and rejects malformed ones.
func normalizeMemberEmail(member *model.Member) error {
	if member.Email == nil || strings.TrimSpace(*member.Email) == "" {
		return nil
	}
	email := strings.ToLower(strings.TrimSpace(*member.Email))
	address, err := mail.ParseAddress(email)
	if err != nil || address.Address != email {
		return fieldError(ErrInvalidMemberRegistration, "email", "email is invalid")
	}
	member.Email = &email
	return nil
}
