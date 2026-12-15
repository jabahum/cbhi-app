package repository

import "testing"

func TestServiceCostSplit(t *testing.T) {
	for _, tc := range []struct{ total, coverage, covered, topUp float64 }{
		{10000, 50, 5000, 5000},
		{10000, 100, 10000, 0},
		{10000, 0, 0, 10000},
		{10000, 75, 7500, 2500},
		{10000, 12.5, 1250, 8750},
		{99.99, 50, 50, 49.99},
	} {
		covered, topUp := serviceCostSplit(tc.total, tc.coverage)
		if covered != tc.covered || topUp != tc.topUp {
			t.Errorf("%+v: got covered %v, top-up %v", tc, covered, topUp)
		}
	}
}
