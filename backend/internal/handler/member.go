package handler

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
	"github.com/moh-uganda/cbhi/backend/internal/service"
)

type memberRelationshipRequest struct {
	RelatedMemberNumber  string  `json:"related_member_number"`
	RelationshipTypeCode string  `json:"relationship_type_code"`
	IsDependent          *bool   `json:"is_dependent"`
	EffectiveFrom        string  `json:"effective_from"`
	EffectiveTo          *string `json:"effective_to"`
	Status               string  `json:"status"`
	IsCurrent            *bool   `json:"is_current"`
}

type registerMemberRequest struct {
	Number               string  `json:"number"`
	NationalIDNumber     *string `json:"national_id_number"`
	FirstName            string  `json:"first_name"`
	LastName             string  `json:"last_name"`
	Gender               *string `json:"gender"`
	Nationality          *string `json:"nationality"`
	DateOfBirth          string  `json:"date_of_birth"`
	Deceased             *bool   `json:"deceased"`
	DateOfDeath          *string `json:"date_of_death"`
	PrimaryPhoneNumber   *string `json:"primary_phone_number"`
	AlternatePhoneNumber *string `json:"alternate_phone_number"`
	Email                *string `json:"email"`
	Occupation           *string `json:"occupation"`
	LevelOfEducation     *string `json:"level_of_education"`
	PhotoURL             *string `json:"photo_url"`
	BiometricID          *string `json:"biometric_id"`
	Status               string  `json:"status"`
	IsCurrent            *bool   `json:"is_current"`
	CreatedBy            string  `json:"created_by"`
	Address              struct {
		Country            *string  `json:"country"`
		SubRegion          *string  `json:"sub_region"`
		District           *string  `json:"district"`
		County             *string  `json:"county"`
		SubCounty          *string  `json:"subcounty"`
		Parish             *string  `json:"parish"`
		Village            *string  `json:"village"`
		AddressTypeCode    string   `json:"address_type_code"`
		PlotNumber         *string  `json:"plot_number"`
		PostalAddress      *string  `json:"postal_address"`
		Latitude           *float64 `json:"latitude"`
		Longitude          *float64 `json:"longitude"`
		IsPrimary          *bool    `json:"is_primary"`
		Status             string   `json:"status"`
		EffectiveStartDate string   `json:"effective_start_date"`
		EffectiveEndDate   *string  `json:"effective_end_date"`
	} `json:"address"`
	Relationship     *memberRelationshipRequest `json:"relationship"`
	GroupAssignment  *assignGroupMemberRequest  `json:"group_assignment"`
	PolicyEnrollment *enrollPolicyMemberRequest `json:"policy_enrollment"`
	// Dependants are registered with this member, under their package, in one transaction.
	Dependants []memberDependantRequest `json:"dependants"`
}

// memberDependantRequest is a new dependant: their own details plus their
// relationship to the principal. The package comes from the principal.
type memberDependantRequest struct {
	registerMemberRequest
	RelationshipType int64 `json:"relationship_type"`
}

type updateMemberRequest struct {
	Number               string                `json:"number"`
	NationalIDNumber     *string               `json:"national_id_number"`
	FirstName            string                `json:"first_name"`
	LastName             string                `json:"last_name"`
	Gender               *string               `json:"gender"`
	Nationality          *string               `json:"nationality"`
	DateOfBirth          string                `json:"date_of_birth"`
	Deceased             *bool                 `json:"deceased"`
	DateOfDeath          *string               `json:"date_of_death"`
	PrimaryPhoneNumber   *string               `json:"primary_phone_number"`
	AlternatePhoneNumber *string               `json:"alternate_phone_number"`
	Email                *string               `json:"email"`
	Occupation           *string               `json:"occupation"`
	LevelOfEducation     *string               `json:"level_of_education"`
	PhotoURL             *string               `json:"photo_url"`
	BiometricID          *string               `json:"biometric_id"`
	Status               string                `json:"status"`
	IsCurrent            *bool                 `json:"is_current"`
	UpdatedBy            string                `json:"updated_by"`
	Address              *memberAddressDetails `json:"address"`
	GroupAssignment      *memberGroupDetails   `json:"group_assignment"`
	// PolicyEnrollment creates the member's enrollment, or updates it when id is set.
	PolicyEnrollment *memberEnrollmentRequest `json:"policy_enrollment"`
	Dependants       *memberDependantChanges  `json:"dependants"`
}

type memberEnrollmentRequest struct {
	ID int64 `json:"id"`
	enrollPolicyMemberRequest
	// DependantsCovered changes how many dependants an existing principal enrollment covers.
	DependantsCovered *int `json:"dependants_covered"`
}

// memberDependantChanges adds new dependants and ends the enrollments listed
// in Remove (dependants' policy_member ids) under the member's principal enrollment.
type memberDependantChanges struct {
	Add    []memberDependantRequest `json:"add"`
	Remove []int64                  `json:"remove"`
}

// UpdateMember saves the member's details, address, group, package enrollment
// and dependant changes in one transaction: if any part fails, nothing is saved.
func (h *Handler) UpdateMember(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "member id must be a positive integer"})
		return
	}
	var request updateMemberRequest
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&request); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}
	dateOfBirth, err := parseDate(request.DateOfBirth)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "date_of_birth must use YYYY-MM-DD"})
		return
	}
	dateOfDeath, err := parseOptionalDate(request.DateOfDeath)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "date_of_death must use YYYY-MM-DD"})
		return
	}
	updatedBy, ok := actor(w, r)
	if !ok {
		return
	}
	enrollingUser, _ := middleware.PrincipalFromContext(r.Context())
	var enrollment *model.PolicyMember
	if request.PolicyEnrollment != nil {
		if enrollment, err = parseEnrollment(&request.PolicyEnrollment.enrollPolicyMemberRequest, updatedBy, request.PolicyEnrollment.ID == 0); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		enrollment.ID = request.PolicyEnrollment.ID
		if !h.requireEnrollmentPolicy(w, r, enrollment.PolicyID) {
			return
		}
		enrollment.EnrollmentUserID = enrollingUser.UserID
	}
	var addDependants []model.MemberRegistration
	var removeDependants []int64
	if changes := request.Dependants; changes != nil {
		if addDependants, err = parseDependants(changes.Add, updatedBy, enrollingUser.UserID); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		seen := make(map[int64]bool)
		for _, dependantID := range changes.Remove {
			if dependantID <= 0 {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "dependants.remove must list enrollment ids"})
				return
			}
			if !seen[dependantID] {
				seen[dependantID] = true
				removeDependants = append(removeDependants, dependantID)
			}
		}
	}
	if h.db == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "member store is unavailable"})
		return
	}

	ctx := r.Context()
	tx, err := h.db.Begin(ctx)
	if err != nil {
		slog.Error("begin member update transaction", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to update member"})
		return
	}
	defer func() { _ = tx.Rollback(ctx) }()
	members := service.NewMemberService(repository.NewMemberRepository(tx))
	policyMembers := repository.NewPolicyMemberRepository(tx)
	fail := func(step string, err error) {
		if writeMemberSaveError(w, err) {
			return
		}
		slog.Error(step, "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to update member; no changes were saved"})
	}

	updated, err := members.Update(ctx, &model.Member{
		ID: id, Number: request.Number, NationalIDNumber: request.NationalIDNumber,
		FirstName: request.FirstName, LastName: request.LastName, Gender: request.Gender, Nationality: request.Nationality,
		DateOfBirth: dateOfBirth, Deceased: boolValue(request.Deceased, false), DateOfDeath: dateOfDeath,
		PrimaryPhoneNumber: request.PrimaryPhoneNumber, AlternatePhoneNumber: request.AlternatePhoneNumber,
		Email: request.Email, Occupation: request.Occupation, LevelOfEducation: request.LevelOfEducation,
		PhotoURL: request.PhotoURL, BiometricID: request.BiometricID, Status: request.Status,
		IsCurrent: boolValue(request.IsCurrent, true), UpdatedBy: &updatedBy,
	})
	if err != nil {
		fail("update member", err)
		return
	}
	if request.Address != nil || request.GroupAssignment != nil {
		if err := updateMemberRegistrationDetails(ctx, tx, id, request.Address, request.GroupAssignment, updatedBy); err != nil {
			fail("update member registration details", err)
			return
		}
	}

	var principalID int64
	if enrollment != nil {
		var saved *model.PolicyMember
		if enrollment.ID > 0 {
			saved, err = policyMembers.Update(ctx, enrollment, updatedBy)
		} else {
			enrollment.MemberID = id
			saved, err = policyMembers.Enroll(ctx, enrollment)
		}
		if err == nil && saved.MemberID != id {
			err = repository.ErrPolicyMemberNotFound
		}
		if err != nil {
			fail("save member enrollment", err)
			return
		}
		if saved.IsPrincipal {
			principalID = saved.ID
		}
		if covered := request.PolicyEnrollment.DependantsCovered; covered != nil && enrollment.ID > 0 {
			if !saved.IsPrincipal {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "only a principal member's enrollment covers dependants; no changes were saved"})
				return
			}
			if err := policyMembers.SetDependantsCovered(ctx, saved.ID, *covered, updatedBy); err != nil {
				fail("update covered dependants", err)
				return
			}
		}
	}

	if len(addDependants) > 0 || len(removeDependants) > 0 {
		if principalID == 0 && enrollment == nil {
			var policyID int64
			err := tx.QueryRow(ctx, `SELECT id, policy_id FROM policy_member
				WHERE member_id = $1 AND is_current = TRUE AND is_principal = TRUE AND LOWER(status) = 'active'
				ORDER BY effective_date DESC, id DESC LIMIT 1`, id).Scan(&principalID, &policyID)
			if err != nil && !errors.Is(err, pgx.ErrNoRows) {
				fail("find principal enrollment", err)
				return
			}
			if principalID > 0 && !h.requireEnrollmentPolicy(w, r, policyID) {
				return
			}
		}
		if principalID == 0 {
			fail("change dependants", repository.ErrDependantsNeedPrincipal)
			return
		}
		if len(removeDependants) > 0 {
			// Removing a dependant ends their enrollment; the member record is kept.
			tag, err := tx.Exec(ctx, `UPDATE policy_member SET status = 'inactive', updated_by = $3, updated_at = CURRENT_TIMESTAMP
				WHERE id = ANY($1) AND principal_policy_member_id = $2 AND is_current = TRUE AND is_principal = FALSE`,
				removeDependants, principalID, updatedBy)
			if err != nil {
				fail("remove dependants", err)
				return
			}
			if tag.RowsAffected() != int64(len(removeDependants)) {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "a dependant to remove is not linked to this member; no changes were saved"})
				return
			}
		}
		if len(addDependants) > 0 {
			if _, err := members.RegisterDependants(ctx, principalID, updatedBy, addDependants); err != nil {
				fail("add dependants", err)
				return
			}
		}
	}

	// Checked last so lowering the number and removing dependants can happen in one save.
	if principalID > 0 && request.PolicyEnrollment != nil && request.PolicyEnrollment.DependantsCovered != nil {
		if err := policyMembers.EnsureDependantsFitCover(ctx, principalID); err != nil {
			fail("check covered dependants", err)
			return
		}
	}

	if err := tx.Commit(ctx); err != nil {
		slog.Error("commit member update", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to update member; no changes were saved"})
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func (h *Handler) ListMemberDependants(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "member id must be a positive integer"})
		return
	}
	dependants, err := h.dependants.ListDependants(r.Context(), id)
	if err != nil {
		slog.Error("list member dependants", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to list member dependants"})
		return
	}
	writeJSON(w, http.StatusOK, dependants)
}

func (h *Handler) RegisterMember(w http.ResponseWriter, r *http.Request) {
	var request registerMemberRequest
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&request); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}
	if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "request body must contain one JSON object"})
		return
	}
	var ok bool
	if request.CreatedBy, ok = actor(w, r); !ok {
		return
	}
	registration, err := parseMemberRegistration(request)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	// Group coverage is checked against the organisations of the user enrolling the member.
	principal, _ := middleware.PrincipalFromContext(r.Context())
	if registration.PolicyEnrollment != nil {
		if !h.requireEnrollmentPolicy(w, r, registration.PolicyEnrollment.PolicyID) {
			return
		}
		registration.PolicyEnrollment.EnrollmentUserID = principal.UserID
	}
	if len(request.Dependants) > 0 {
		if registration.PolicyEnrollment == nil || !registration.PolicyEnrollment.IsPrincipal {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "dependants can only be added when the member is enrolled on a package as a principal"})
			return
		}
		if registration.Dependants, err = parseDependants(request.Dependants, request.CreatedBy, principal.UserID); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
	}

	member, err := h.members.Register(r.Context(), registration)
	if writeMemberSaveError(w, err) {
		return
	}
	if err != nil {
		slog.Error("register member", "error", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to register member"})
		return
	}
	writeJSON(w, http.StatusCreated, member)
}

// parseMemberRegistration converts a registration request into the model. Its
// errors are messages for the client.
func parseMemberRegistration(request registerMemberRequest) (*model.MemberRegistration, error) {
	dateOfBirth, err := parseDate(request.DateOfBirth)
	if err != nil {
		return nil, errors.New("date_of_birth must use YYYY-MM-DD")
	}
	dateOfDeath, err := parseOptionalDate(request.DateOfDeath)
	if err != nil {
		return nil, errors.New("date_of_death must use YYYY-MM-DD")
	}
	effectiveStart, err := parseTimestamp(request.Address.EffectiveStartDate)
	if err != nil {
		return nil, errors.New("address.effective_start_date must use RFC3339")
	}
	addressEnd, err := parseOptionalTimestamp(request.Address.EffectiveEndDate)
	if err != nil {
		return nil, errors.New("address.effective_end_date must use RFC3339")
	}
	var relationship *model.MemberRelationship
	if request.Relationship != nil {
		effectiveFrom, err := parseTimestamp(request.Relationship.EffectiveFrom)
		if err != nil {
			return nil, errors.New("relationship.effective_from must use RFC3339")
		}
		relationshipEnd, err := parseOptionalTimestamp(request.Relationship.EffectiveTo)
		if err != nil {
			return nil, errors.New("relationship.effective_to must use RFC3339")
		}
		relationship = &model.MemberRelationship{
			RelatedMemberNumber:  request.Relationship.RelatedMemberNumber,
			RelationshipTypeCode: request.Relationship.RelationshipTypeCode,
			IsDependent:          boolValue(request.Relationship.IsDependent, false),
			EffectiveFrom:        effectiveFrom, EffectiveTo: relationshipEnd,
			Status:    request.Relationship.Status,
			IsCurrent: boolValue(request.Relationship.IsCurrent, true),
		}
	}
	var groupAssignment *model.GroupMemberAssignment
	if request.GroupAssignment != nil {
		groupAssignment, err = parseGroupMemberAssignment(*request.GroupAssignment, request.CreatedBy)
		if err != nil {
			return nil, err
		}
		groupAssignment.MemberNumber = request.Number
	}
	var policyEnrollment *model.PolicyMember
	if request.PolicyEnrollment != nil {
		if policyEnrollment, err = parseEnrollment(request.PolicyEnrollment, request.CreatedBy, true); err != nil {
			return nil, err
		}
	}

	return &model.MemberRegistration{
		Member: model.Member{
			Number: request.Number, NationalIDNumber: request.NationalIDNumber,
			FirstName: request.FirstName, LastName: request.LastName, Gender: request.Gender, Nationality: request.Nationality,
			DateOfBirth: dateOfBirth, Deceased: boolValue(request.Deceased, false), DateOfDeath: dateOfDeath,
			PrimaryPhoneNumber: request.PrimaryPhoneNumber, AlternatePhoneNumber: request.AlternatePhoneNumber,
			Email: request.Email, Occupation: request.Occupation, LevelOfEducation: request.LevelOfEducation,
			PhotoURL: request.PhotoURL, BiometricID: request.BiometricID, Status: request.Status,
			IsCurrent: boolValue(request.IsCurrent, true), CreatedBy: request.CreatedBy,
		},
		Address: model.MemberAddress{
			Country: request.Address.Country, SubRegion: request.Address.SubRegion,
			District: request.Address.District, County: request.Address.County,
			SubCounty: request.Address.SubCounty, Parish: request.Address.Parish,
			Village: request.Address.Village, AddressTypeCode: request.Address.AddressTypeCode,
			PlotNumber: request.Address.PlotNumber, PostalAddress: request.Address.PostalAddress,
			Latitude: request.Address.Latitude, Longitude: request.Address.Longitude,
			IsPrimary: boolValue(request.Address.IsPrimary, true), Status: request.Address.Status,
			EffectiveStartDate: effectiveStart, EffectiveEndDate: addressEnd,
		},
		Relationship:     relationship,
		GroupAssignment:  groupAssignment,
		PolicyEnrollment: policyEnrollment,
	}, nil
}

// parseEnrollment checks a package enrollment request. A new principal
// enrollment must carry its premium payment; an update never records one.
func parseEnrollment(enrollment *enrollPolicyMemberRequest, actor string, isNew bool) (*model.PolicyMember, error) {
	if enrollment.PolicyID <= 0 || strings.TrimSpace(enrollment.Status) == "" {
		return nil, errors.New("policy_enrollment.policy_id and status are required")
	}
	isPrincipal := boolValue(enrollment.IsPrincipal, false)
	if isPrincipal {
		enrollment.RelationshipType = nil
		enrollment.PrincipalPolicyMemberID = nil
	} else if enrollment.RelationshipType == nil || enrollment.PrincipalPolicyMemberID == nil {
		return nil, errors.New("policy_enrollment principal and relationship type are required for a dependant")
	}
	effectiveDate, err := parseDate(enrollment.EffectiveDate)
	if err != nil {
		return nil, errors.New("policy_enrollment.effective_date must use YYYY-MM-DD")
	}
	expiryDate, err := parseOptionalDate(enrollment.ExpiryDate)
	if err != nil || (expiryDate != nil && expiryDate.Before(effectiveDate)) {
		return nil, errors.New("policy_enrollment.expiry_date must use YYYY-MM-DD and not precede effective_date")
	}
	// A self-funded principal pays when enrolled. Group-funded members are paid
	// for by their group, and dependants by their principal's premium.
	payment := enrollment.Payment
	selfFunded := isPrincipal && enrollment.GroupEnrollmentID == nil
	switch {
	case !selfFunded && payment != nil:
		return nil, errors.New("group-funded members and dependants do not submit member payments")
	case selfFunded && isNew:
		if err := payment.Validate(); err != nil {
			return nil, err
		}
	case !isNew:
		payment = nil
	}
	return &model.PolicyMember{GroupEnrollmentID: enrollment.GroupEnrollmentID, Payment: payment, RelationshipType: enrollment.RelationshipType, PrincipalPolicyMemberID: enrollment.PrincipalPolicyMemberID, IsPrincipal: isPrincipal, EffectiveDate: effectiveDate, ExpiryDate: expiryDate, Status: strings.TrimSpace(enrollment.Status), PolicyID: enrollment.PolicyID, CreatedBy: actor}, nil
}

// parseDependants converts dependants captured with their principal. Each one
// is enrolled under the principal's package, so it only gives a relationship.
func parseDependants(requests []memberDependantRequest, actor string, enrollmentUserID int64) ([]model.MemberRegistration, error) {
	dependants := make([]model.MemberRegistration, 0, len(requests))
	for i := range requests {
		request := requests[i]
		if request.PolicyEnrollment != nil || len(request.Dependants) > 0 {
			return nil, fmt.Errorf("dependant %d: a dependant takes the principal's package and cannot have dependants", i+1)
		}
		if request.RelationshipType <= 0 {
			return nil, fmt.Errorf("dependant %d: relationship_type is required", i+1)
		}
		request.CreatedBy = actor
		registration, err := parseMemberRegistration(request.registerMemberRequest)
		if err != nil {
			return nil, fmt.Errorf("dependant %d: %w", i+1, err)
		}
		relationship := request.RelationshipType
		registration.PolicyEnrollment = &model.PolicyMember{RelationshipType: &relationship, EnrollmentUserID: enrollmentUserID, CreatedBy: actor}
		dependants = append(dependants, *registration)
	}
	return dependants, nil
}

// writeMemberSaveError writes the client error for a failed member save and
// reports whether it did. Unknown errors are left to the caller.
func writeMemberSaveError(w http.ResponseWriter, err error) bool {
	if err == nil {
		return false
	}
	var dependant *repository.DependantError
	if errors.As(err, &dependant) {
		status, message, _, ok := memberSaveError(dependant.Err)
		if !ok {
			return false
		}
		writeJSON(w, status, map[string]string{"error": fmt.Sprintf("Dependant %d (%s): %s", dependant.Index+1, dependant.Name, message)})
		return true
	}
	status, message, field, ok := memberSaveError(err)
	if !ok {
		return false
	}
	if field != "" {
		writeFieldError(w, status, field, message)
	} else {
		writeJSON(w, status, map[string]string{"error": message})
	}
	return true
}

func memberSaveError(err error) (status int, message, field string, ok bool) {
	var fieldErr *service.FieldError
	switch {
	case errors.As(err, &fieldErr):
		return http.StatusBadRequest, err.Error(), fieldErr.Field, true
	case errors.Is(err, service.ErrInvalidMemberRegistration):
		return http.StatusBadRequest, err.Error(), "", true
	case errors.Is(err, repository.ErrDuplicateNationalID):
		return http.StatusConflict, repository.ErrDuplicateNationalID.Error(), "national_id_number", true
	case errors.Is(err, repository.ErrDuplicateReceipt), errors.Is(err, repository.ErrDependantLimitReached),
		errors.Is(err, repository.ErrPolicyMemberAlreadyExists), errors.Is(err, repository.ErrPrincipalHasDependants):
		return http.StatusConflict, rootMessage(err), "", true
	case errors.Is(err, repository.ErrGroupPremiumUnpaid), errors.Is(err, repository.ErrInvalidGroupCoverage):
		return http.StatusUnprocessableEntity, rootMessage(err), "", true
	case errors.Is(err, model.ErrInvalidCoveredDependants), errors.Is(err, model.ErrInvalidEnrollmentPayment),
		errors.Is(err, model.ErrInvalidEnrollmentPaymentStatus), errors.Is(err, repository.ErrEnrollmentPremiumUnavailable),
		errors.Is(err, repository.ErrEnrollmentOverpayment), errors.Is(err, repository.ErrInvalidPrincipalPolicyMember),
		errors.Is(err, repository.ErrDependantsNeedPrincipal), errors.Is(err, repository.ErrDependantRelationshipRequired),
		errors.Is(err, repository.ErrGroupNotFound):
		return http.StatusBadRequest, rootMessage(err), "", true
	case errors.Is(err, repository.ErrPolicyMemberNotFound), errors.Is(err, repository.ErrMemberNotFound):
		return http.StatusNotFound, rootMessage(err), "", true
	}
	if message, found := memberLookupError(err); found {
		return http.StatusBadRequest, message, "", true
	}
	return 0, "", "", false
}

// rootMessage drops the "register member: ..." style prefixes that wrapping adds.
func rootMessage(err error) string {
	message := err.Error()
	for _, prefix := range []string{"register member: ", "register dependants: ", "update member: "} {
		message = strings.TrimPrefix(message, prefix)
	}
	return message
}

func parseDate(value string) (time.Time, error)      { return time.Parse("2006-01-02", value) }
func parseTimestamp(value string) (time.Time, error) { return time.Parse(time.RFC3339, value) }

func parseOptionalDate(value *string) (*time.Time, error) {
	if value == nil {
		return nil, nil
	}
	parsed, err := parseDate(*value)
	return &parsed, err
}

func parseOptionalTimestamp(value *string) (*time.Time, error) {
	if value == nil {
		return nil, nil
	}
	parsed, err := parseTimestamp(*value)
	return &parsed, err
}

func boolValue(value *bool, fallback bool) bool {
	if value == nil {
		return fallback
	}
	return *value
}

func memberLookupError(err error) (string, bool) {
	switch {
	case errors.Is(err, repository.ErrAddressTypeNotFound):
		return "address type not found", true
	case errors.Is(err, repository.ErrRelatedMemberNotFound):
		return "related member not found", true
	case errors.Is(err, repository.ErrRelationshipTypeNotFound):
		return "relationship type not found", true
	case errors.Is(err, repository.ErrInvalidPrincipalPolicyMember):
		return "selected principal is not an active principal member of this package", true
	default:
		return "", false
	}
}
