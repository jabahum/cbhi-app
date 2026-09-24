package service_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/service"
)

type groupMemberRepositoryStub struct {
	called bool
}

func (s *groupMemberRepositoryStub) Assign(_ context.Context, assignment *model.GroupMemberAssignment) (*model.GroupMember, error) {
	s.called = true
	return &assignment.GroupMember, nil
}

func TestGroupMemberServiceRejectsInvalidDates(t *testing.T) {
	t.Parallel()

	repository := &groupMemberRepositoryStub{}
	groupMemberService := service.NewGroupMemberService(repository)
	joinDate := time.Now()
	exitDate := joinDate.AddDate(0, 0, -1)
	_, err := groupMemberService.Assign(context.Background(), &model.GroupMemberAssignment{
		GroupNumber: "GRP-001", MemberNumber: "MEM-001",
		GroupMember: model.GroupMember{JoinDate: joinDate, ExitDate: &exitDate, CreatedBy: "admin"},
	})

	if !errors.Is(err, service.ErrInvalidGroupMember) {
		t.Fatalf("expected ErrInvalidGroupMember, got %v", err)
	}
	if repository.called {
		t.Fatal("repository should not be called for invalid assignment")
	}
}
