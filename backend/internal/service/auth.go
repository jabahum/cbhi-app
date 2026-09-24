package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/moh-uganda/cbhi/backend/internal/model"
	"github.com/moh-uganda/cbhi/backend/internal/repository"
	"golang.org/x/crypto/bcrypt"
)

var ErrAuthenticationFailed = errors.New("invalid username/email or password")

type AuthRepository interface {
	FindUserByIdentifier(context.Context, string) (*model.User, error)
	ListActiveRoleNames(context.Context, int64) ([]string, error)
}

type AuthService struct {
	users  AuthRepository
	tokens *TokenManager
}

func NewAuthService(users AuthRepository, tokens *TokenManager) *AuthService {
	return &AuthService{users: users, tokens: tokens}
}

func (s *AuthService) Login(ctx context.Context, identifier, password string) (*model.LoginResult, error) {
	identifier = strings.TrimSpace(identifier)
	if identifier == "" || password == "" {
		return nil, ErrAuthenticationFailed
	}
	user, err := s.users.FindUserByIdentifier(ctx, identifier)
	if errors.Is(err, repository.ErrInvalidCredentials) {
		return nil, ErrAuthenticationFailed
	}
	if err != nil {
		return nil, fmt.Errorf("authenticate user: %w", err)
	}
	if !user.IsActive || !strings.EqualFold(user.Status, "active") ||
		bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)) != nil {
		return nil, ErrAuthenticationFailed
	}
	roles, err := s.users.ListActiveRoleNames(ctx, user.ID)
	if err != nil {
		return nil, fmt.Errorf("load user roles: %w", err)
	}
	principal := model.Principal{
		UserID: user.ID, UserUUID: formatUUID(user.UUID.Bytes),
		Username: user.Username, Roles: roles,
	}
	token, err := s.tokens.Issue(principal)
	if err != nil {
		return nil, err
	}
	return &model.LoginResult{
		AccessToken: token, TokenType: "Bearer",
		ExpiresIn: int64(s.tokens.TTL().Seconds()), User: principal,
	}, nil
}

func formatUUID(value [16]byte) string {
	return fmt.Sprintf("%x-%x-%x-%x-%x", value[0:4], value[4:6], value[6:8], value[8:10], value[10:16])
}
