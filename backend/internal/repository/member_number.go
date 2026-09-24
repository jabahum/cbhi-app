package repository

import (
	"context"
	"fmt"
	"strings"
)

func enrollmentMemberNumber(ctx context.Context, db DBTX, schemeCode string, enrollmentID int64, principalID, relationshipType *int64) (string, error) {
	if principalID == nil {
		return fmt.Sprintf("%s-%06d-A", schemeCode, enrollmentID), nil
	}
	if _, err := db.Exec(ctx, `SELECT 1 FROM policy_member WHERE id=$1 FOR UPDATE`, *principalID); err != nil {
		return "", err
	}
	stem := fmt.Sprintf("%s-%06d", schemeCode, *principalID)
	used := map[string]bool{"A": true}
	rows, err := db.Query(ctx, `SELECT COALESCE(member.number, '') FROM policy_member JOIN member ON member.id=policy_member.member_id WHERE policy_member.id=$1 OR policy_member.principal_policy_member_id=$1`, *principalID)
	if err != nil {
		return "", err
	}
	for rows.Next() {
		var number string
		if err := rows.Scan(&number); err != nil {
			rows.Close()
			return "", err
		}
		parts := strings.Split(number, "-")
		if len(parts) > 0 {
			used[parts[len(parts)-1]] = true
		}
	}
	rows.Close()
	spouse := false
	if relationshipType != nil {
		var code, description string
		if err := db.QueryRow(ctx, `SELECT code, description FROM relationship_type WHERE id=$1`, *relationshipType).Scan(&code, &description); err != nil {
			return "", err
		}
		spouse = strings.Contains(strings.ToLower(code+" "+description), "spous")
	}
	suffix := ""
	if spouse && !used["B"] {
		suffix = "B"
	}
	for index := 2; suffix == ""; index++ {
		candidate := alphabeticSuffix(index)
		if !used[candidate] {
			suffix = candidate
		}
	}
	return stem + "-" + suffix, nil
}

func alphabeticSuffix(index int) string {
	result := ""
	for index >= 0 {
		result = string(rune('A'+index%26)) + result
		index = index/26 - 1
	}
	return result
}
