package repository

import "context"

func DashboardHierarchy(ctx context.Context, db DBTX, userID int64) ([]OrganisationUnit, error) {
	rows, err := db.Query(ctx, assignedOrganisationHierarchy+`, ancestors(id) AS (
 SELECT id FROM accessible UNION SELECT unit.parent_id FROM organisation_unit_hierrachy unit
 JOIN ancestors ON ancestors.id=unit.id WHERE unit.parent_id IS NOT NULL
 ) SELECT unit.id, unit.org_unit_uid, unit.org_unit_name, unit.hierarchy_level, unit.parent_id
 FROM organisation_unit_hierrachy unit JOIN ancestors ON ancestors.id=unit.id
 WHERE unit.is_current=TRUE AND unit.status='ACTIVE' ORDER BY unit.hierarchy_level,unit.org_unit_name`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	units := make([]OrganisationUnit, 0)
	for rows.Next() {
		var unit OrganisationUnit
		if err := rows.Scan(&unit.ID, &unit.UID, &unit.Name, &unit.Level, &unit.ParentID); err != nil {
			return nil, err
		}
		units = append(units, unit)
	}
	return units, rows.Err()
}

type DashboardUnit struct {
	UnitID       int64   `json:"unit_id"`
	Enrolled     int64   `json:"enrolled"`
	Active       int64   `json:"active"`
	Users        int64   `json:"service_users"`
	Premiums     float64 `json:"premiums"`
	ServiceCosts float64 `json:"service_costs"`
	Cohort       int64   `json:"cohort"`
	Retained     int64   `json:"retained"`
	Trend        []byte  `json:"-"`
}

// Aggregate within the same assigned hierarchy used by member access. Members
// enrolled in multiple schemes are attributed to their latest active enrollment.
func Dashboard(ctx context.Context, db DBTX, userID int64, start, end string) ([]DashboardUnit, error) {
	rows, err := db.Query(ctx, assignedOrganisationHierarchy+`, scoped_enrollments AS (
 SELECT pm.*, s.organisation_unit_id AS unit_id, p.status AS policy_status, p.effective_date AS policy_start, p.expiry_date AS policy_end
 FROM policy_member pm JOIN policy p ON p.id=pm.policy_id AND p.is_current=TRUE
 JOIN scheme s ON s.id=p.scheme_id AND s.is_current=TRUE
 JOIN accessible a ON a.id=s.organisation_unit_id WHERE pm.is_current=TRUE
), enrolled AS (
 SELECT DISTINCT ON (m.id) m.id, m.status, pm.unit_id,
 (SELECT MIN(effective_date) FROM scoped_enrollments WHERE member_id=m.id) AS first_date,
 (LOWER(m.status)='active' AND NOT m.deceased AND LOWER(pm.status)='active' AND (pm.expiry_date IS NULL OR pm.expiry_date >= $3::date)
 AND LOWER(pm.policy_status)='active' AND pm.policy_start <= $3::date AND (pm.policy_end IS NULL OR pm.policy_end >= $3::date)) AS active,
 EXISTS(SELECT 1 FROM scoped_enrollments previous WHERE previous.member_id=m.id AND previous.effective_date < $2::date AND (previous.expiry_date IS NULL OR previous.expiry_date >= $2::date-1)) AS cohort
 FROM member m JOIN scoped_enrollments pm ON pm.member_id=m.id
 WHERE m.is_current=TRUE AND pm.effective_date<=$3::date
 ORDER BY m.id, (LOWER(pm.status)='active' AND (pm.expiry_date IS NULL OR pm.expiry_date >= $3::date) AND LOWER(pm.policy_status)='active' AND pm.policy_start<=$3::date AND (pm.policy_end IS NULL OR pm.policy_end >= $3::date)) DESC, pm.effective_date DESC, pm.id DESC
), usage AS (
 SELECT e.id, SUM(u.covered_amount) AS cost
 FROM enrolled e JOIN scoped_enrollments pm ON pm.member_id=e.id
 JOIN service_encounter encounter ON encounter.policy_member_id=pm.id AND encounter.is_current=TRUE AND encounter.status='COMPLETED'
 JOIN service_utilization u ON u.encounter_id=encounter.id AND u.is_current=TRUE AND u.status<>'CANCELLED'
 WHERE u.service_date BETWEEN $2::date AND $3::date GROUP BY e.id
), payments AS (
 SELECT pm.member_id, SUM(pay.payment_amount) AS amount
 FROM premium_payment pay JOIN premium_invoice invoice ON invoice.id=pay.premium_invoice_id
 JOIN scoped_enrollments pm ON pm.id=invoice.principal_policy_member_id
 WHERE pay.payment_status='COMPLETED' AND pay.payment_date >= $2::date AND pay.payment_date < $3::date+1
 GROUP BY pm.member_id
)
 SELECT e.unit_id, COUNT(*), COUNT(*) FILTER (WHERE e.active),
 COUNT(*) FILTER (WHERE e.active AND usage.id IS NOT NULL),
 COALESCE(SUM(payments.amount),0), COALESCE(SUM(usage.cost),0),
 COUNT(*) FILTER (WHERE e.cohort), COUNT(*) FILTER (WHERE e.cohort AND e.active),
 (SELECT COALESCE(json_agg(months),'[]'::json) FROM (
 SELECT to_char(month,'YYYY-MM') AS month,
 (SELECT COUNT(*) FROM enrolled m WHERE m.unit_id=e.unit_id AND m.first_date < month+INTERVAL '1 month' AND m.first_date<=$3::date) AS enrolled
 FROM generate_series(date_trunc('month',$2::date),date_trunc('month',$3::date),INTERVAL '1 month') month
 ORDER BY month) months)
 FROM enrolled e LEFT JOIN usage ON usage.id=e.id LEFT JOIN payments ON payments.member_id=e.id
 GROUP BY e.unit_id ORDER BY e.unit_id`, userID, start, end)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := make([]DashboardUnit, 0)
	for rows.Next() {
		var item DashboardUnit
		if err := rows.Scan(&item.UnitID, &item.Enrolled, &item.Active, &item.Users, &item.Premiums, &item.ServiceCosts, &item.Cohort, &item.Retained, &item.Trend); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}
