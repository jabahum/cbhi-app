package service

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/moh-uganda/cbhi/backend/internal/model"
)

var ErrInvalidToken = errors.New("invalid access token")

type tokenClaims struct {
	Subject  string   `json:"sub"`
	UserID   int64    `json:"uid"`
	Username string   `json:"username"`
	Roles    []string `json:"roles"`
	Session  string   `json:"sid,omitempty"`
	Issuer   string   `json:"iss"`
	IssuedAt int64    `json:"iat"`
	Expires  int64    `json:"exp"`
}

type TokenManager struct {
	secret        []byte
	ttl           time.Duration
	sessionMaxAge time.Duration
	now           func() time.Time
}

// DefaultSessionMaxAge is how long a sign-in lasts, however often its token is renewed.
const DefaultSessionMaxAge = 12 * time.Hour

func NewTokenManager(secret string, ttl time.Duration) *TokenManager {
	return &TokenManager{secret: []byte(secret), ttl: ttl, sessionMaxAge: DefaultSessionMaxAge, now: time.Now}
}

// WithSessionMaxAge sets the absolute session lifetime.
func (m *TokenManager) WithSessionMaxAge(age time.Duration) *TokenManager {
	m.sessionMaxAge = age
	return m
}

func (m *TokenManager) Issue(principal model.Principal) (string, error) {
	now := m.now()
	expires := now.Add(m.ttl)
	if !principal.SessionExpiresAt.IsZero() && principal.SessionExpiresAt.Before(expires) {
		expires = principal.SessionExpiresAt
	}
	header, _ := json.Marshal(map[string]string{"alg": "HS256", "typ": "JWT"})
	claims, err := json.Marshal(tokenClaims{
		Subject: principal.UserUUID, UserID: principal.UserID,
		Username: principal.Username, Roles: principal.Roles, Session: principal.SessionID,
		Issuer: "cbhi-api", IssuedAt: now.Unix(), Expires: expires.Unix(),
	})
	if err != nil {
		return "", fmt.Errorf("encode token claims: %w", err)
	}
	unsigned := encodeTokenPart(header) + "." + encodeTokenPart(claims)
	return unsigned + "." + encodeTokenPart(m.sign(unsigned)), nil
}

func (m *TokenManager) Verify(token string) (model.Principal, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return model.Principal{}, ErrInvalidToken
	}
	unsigned := parts[0] + "." + parts[1]
	signature, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil || !hmac.Equal(signature, m.sign(unsigned)) {
		return model.Principal{}, ErrInvalidToken
	}
	headerBytes, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return model.Principal{}, ErrInvalidToken
	}
	var header struct {
		Algorithm string `json:"alg"`
	}
	if json.Unmarshal(headerBytes, &header) != nil || header.Algorithm != "HS256" {
		return model.Principal{}, ErrInvalidToken
	}
	claimsBytes, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return model.Principal{}, ErrInvalidToken
	}
	var claims tokenClaims
	if json.Unmarshal(claimsBytes, &claims) != nil || claims.Issuer != "cbhi-api" ||
		claims.Subject == "" || claims.UserID <= 0 || claims.Expires <= m.now().Unix() {
		return model.Principal{}, ErrInvalidToken
	}
	return model.Principal{
		UserID: claims.UserID, UserUUID: claims.Subject,
		Username: claims.Username, Roles: claims.Roles, SessionID: claims.Session,
	}, nil
}

func (m *TokenManager) sign(value string) []byte {
	mac := hmac.New(sha256.New, m.secret)
	_, _ = mac.Write([]byte(value))
	return mac.Sum(nil)
}

func encodeTokenPart(value []byte) string { return base64.RawURLEncoding.EncodeToString(value) }

func (m *TokenManager) TTL() time.Duration { return m.ttl }

// expiresIn is the token lifetime in seconds, shortened when the session ends sooner.
func (m *TokenManager) expiresIn(sessionExpiresAt time.Time) int64 {
	left := m.ttl
	if until := sessionExpiresAt.Sub(m.now()); until < left {
		left = until
	}
	return int64(left.Seconds())
}
