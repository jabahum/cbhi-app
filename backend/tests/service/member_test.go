package service_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
	"github.com/moh-uganda/cbhi/backend/internal/service"
)

type memberRepositoryStub struct {
	called bool
}

func (*memberRepositoryStub) List(context.Context) ([]model.Member, error) {
	return []model.Member{}, nil
}
func (*memberRepositoryStub) Search(context.Context, repository.MemberSearchFilters) ([]model.Member, int64, error) {
	return []model.Member{}, 0, nil
}
func (*memberRepositoryStub) FindByID(context.Context, int64) (*model.Member, error) { return nil, nil }

func (s *memberRepositoryStub) Register(_ context.Context, registration *model.MemberRegistration) (*model.Member, error) {
	s.called = true
	return &registration.Member, nil
}

func TestMemberServiceRegisterValidatesRelationship(t *testing.T) {
	t.Parallel()

	repository := &memberRepositoryStub{}
	memberService := service.NewMemberService(repository)
	_, err := memberService.Register(context.Background(), &model.MemberRegistration{
		Member: model.Member{
			Number: "MEM-002", FirstName: "Jane", LastName: "Doe",
			DateOfBirth: time.Now(), Status: "active", CreatedBy: "admin",
		},
		Address: model.MemberAddress{
			AddressTypeCode: "HOME", Status: "active",
			EffectiveStartDate: time.Now(),
		},
		Relationship: &model.MemberRelationship{
			RelationshipTypeCode: "CHILD", Status: "active", EffectiveFrom: time.Now(),
		},
	})

	if !errors.Is(err, service.ErrInvalidMemberRegistration) {
		t.Fatalf("expected ErrInvalidMemberRegistration, got %v", err)
	}
	if repository.called {
		t.Fatal("repository should not be called for invalid registration")
	}
}
