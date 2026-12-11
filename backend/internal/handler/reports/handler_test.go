package reports

import (
	"testing"
	"time"
)

func TestReportingPeriodUsesKampalaDate(t *testing.T) {
	now := time.Date(2026, time.December, 10, 21, 30, 0, 0, time.UTC)
	if !validReportingPeriod("2026-12-01", "2026-12-11", now) {
		t.Fatal("December 11 is already today in Kampala")
	}
	if validReportingPeriod("2026-12-01", "2026-12-12", now) {
		t.Fatal("December 12 is still in the future in Kampala")
	}
}
