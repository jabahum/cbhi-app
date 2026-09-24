package service_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/service"
)

type groupRepositoryStub struct {
	called bool
}

func (s *groupRepositoryStub) Register(_ context.Context, registration *model.GroupRegistration) (*model.Group, error) {
	s.called = true
	return &registration.Group, nil
}

func TestGroupServiceRegisterValidatesDates(t *testing.T) {
	t.Parallel()

	repository := &groupRepositoryStub{}
	groupService := service.NewGroupService(repository)
	start := time.Now()
	end := start.Add(-time.Hour)
	_, err := groupService.Register(context.Background(), &model.GroupRegistration{
		GroupType: "Community Group",
		Group: model.Group{
			GroupNumber: "GRP-001", GroupName: "Bukoto Traders",
			Status: "active", CreatedBy: "admin",
		},
		Address: model.GroupAddress{
			Status: "active", EffectiveStartDate: start, EffectiveEndDate: &end,
		},
	})

	if !errors.Is(err, service.ErrInvalidGroupRegistration) {
		t.Fatalf("expected ErrInvalidGroupRegistration, got %v", err)
	}
	if repository.called {
		t.Fatal("repository should not be called for invalid registration")
	}
}
