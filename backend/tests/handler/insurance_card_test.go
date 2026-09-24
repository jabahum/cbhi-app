package handler_test

import (
	"context"
	"github.com/jackc/pgx/v5"
	"github.com/moh-uganda/cbhi/backend/internal/handler"
	"github.com/moh-uganda/cbhi/backend/internal/middleware"
	"github.com/moh-uganda/cbhi/backend/internal/model"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type cardReader struct {
	user, member, policy int64
	err                  error
}

func (s *cardReader) InsuranceCard(_ context.Context, user, member, policy int64) (*model.InsuranceCard, error) {
	s.user = user
	s.member = member
	s.policy = policy
	return &model.InsuranceCard{MemberNumber: "TEST-001-A", InsuredName: "Insured Person", PrincipalName: "Principal Person", SchemeName: "Test Scheme", PackageName: "Test Package"}, s.err
}
func TestInsuranceCardDownload(t *testing.T) {
	for _, missing := range []bool{false, true} {
		s := &cardReader{}
		if missing {
			s.err = pgx.ErrNoRows
		}
		h := handler.NewWithInsuranceCardReader(s)
		r := httptest.NewRequest("GET", "/api/v1/members/2/insurance-card?policy_id=3&user_id=99", nil)
		r.SetPathValue("id", "2")
		r.Header.Set("Authorization", "Bearer test")
		w := httptest.NewRecorder()
		middleware.Authenticate(schemeTokenStub{})(http.HandlerFunc(h.DownloadInsuranceCard)).ServeHTTP(w, r)
		if s.user != 7 || s.member != 2 || s.policy != 3 {
			t.Fatalf("incorrect scope: %+v", s)
		}
		if missing {
			if w.Code != 404 {
				t.Fatal(w.Code)
			}
			continue
		}
		if w.Code != 200 || w.Header().Get("Content-Type") != "application/pdf" || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("bad download: %d %v", w.Code, w.Header())
		}
		for _, value := range []string{"%PDF-1.4", "TEST-001-A", "Insured Person", "Principal Person", "Test Scheme", "Test Package"} {
			if !strings.Contains(w.Body.String(), value) {
				t.Fatalf("missing card content %q", value)
			}
		}
	}
}
