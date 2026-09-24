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
	Issuer   string   `json:"iss"`
	IssuedAt int64    `json:"iat"`
	Expires  int64    `json:"exp"`
}

type TokenManager struct {
	secret []byte
	ttl    time.Duration
	now    func() time.Time
}

func NewTokenManager(secret string, ttl time.Duration) *TokenManager {
	return &TokenManager{secret: []byte(secret), ttl: ttl, now: time.Now}
}

func (m *TokenManager) Issue(principal model.Principal) (string, error) {
	now := m.now()
	header, _ := json.Marshal(map[string]string{"alg": "HS256", "typ": "JWT"})
	claims, err := json.Marshal(tokenClaims{
		Subject: principal.UserUUID, UserID: principal.UserID,
		Username: principal.Username, Roles: principal.Roles, Issuer: "cbhi-api",
		IssuedAt: now.Unix(), Expires: now.Add(m.ttl).Unix(),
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
		Username: claims.Username, Roles: claims.Roles,
	}, nil
}

func (m *TokenManager) sign(value string) []byte {
	mac := hmac.New(sha256.New, m.secret)
	_, _ = mac.Write([]byte(value))
	return mac.Sum(nil)
}

func encodeTokenPart(value []byte) string { return base64.RawURLEncoding.EncodeToString(value) }

func (m *TokenManager) TTL() time.Duration { return m.ttl }
