package repository

import "context"

// CanAccessMember matches the current-member and organisation scope of Search.
// A lookup supplies either a numeric ID or a member number, never a caller's user ID.
func (r *MemberRepository) CanAccessMember(ctx context.Context, userID, memberID int64, memberNumber string) (bool, error) {
	var allowed bool
	err := r.db.QueryRow(ctx, assignedOrganisationHierarchy+`SELECT EXISTS (
 SELECT 1 FROM member
 JOIN policy_member pm ON pm.member_id=member.id AND LOWER(pm.status)='active'
 JOIN policy p ON p.id=pm.policy_id
 JOIN scheme s ON s.id=p.scheme_id
 JOIN accessible ON accessible.id=s.organisation_unit_id
 WHERE member.is_current=TRUE AND pm.is_current=TRUE AND p.is_current=TRUE AND s.is_current=TRUE
 AND (( $2::bigint > 0 AND member.id=$2) OR ($2::bigint=0 AND $3::text<>'' AND member.number=$3))
 )`, userID, memberID, memberNumber).Scan(&allowed)
	return allowed, err
}
