package repository

import (
	"context"
	"fmt"
	"strconv"
	"strings"
)

func enrollmentMemberNumber(ctx context.Context, db DBTX, schemeCode string, enrollmentID int64, principalID, relationshipType *int64) (string, error) {
	if principalID == nil {
		return fmt.Sprintf("%s-%06d-01", schemeCode, enrollmentID), nil
	}
	if _, err := db.Exec(ctx, `SELECT 1 FROM policy_member WHERE id=$1 FOR UPDATE`, *principalID); err != nil {
		return "", err
	}
	stem := fmt.Sprintf("%s-%06d", schemeCode, *principalID)
	used := map[int]bool{1: true}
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
			used[memberSuffixPosition(parts[len(parts)-1])] = true
		}
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return "", err
	}
	spouse := false
	if relationshipType != nil {
		var code, description string
		if err := db.QueryRow(ctx, `SELECT code, description FROM relationship_type WHERE id=$1`, *relationshipType).Scan(&code, &description); err != nil {
			return "", err
		}
		spouse = strings.Contains(strings.ToLower(code+" "+description), "spous")
	}
	return stem + "-" + nextMemberSuffix(used, spouse), nil
}

func nextMemberSuffix(used map[int]bool, spouse bool) string {
	if spouse && !used[2] {
		return "02"
	}
	for position := 3; ; position++ {
		if !used[position] {
			return fmt.Sprintf("%02d", position)
		}
	}
}

// Treat legacy letter suffixes as occupied positions in the numeric sequence.
func memberSuffixPosition(suffix string) int {
	if position, err := strconv.Atoi(suffix); err == nil {
		return position
	}
	position := 0
	for _, letter := range suffix {
		if letter < 'A' || letter > 'Z' {
			return 0
		}
		position = position*26 + int(letter-'A') + 1
	}
	return position
}
