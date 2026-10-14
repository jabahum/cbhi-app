package config

import (
	"errors"
	"os"
	"time"
)

type Config struct {
	Environment    string
	HTTPAddr       string
	DatabaseURL    string
	JWTSecret      string
	AccessTokenTTL time.Duration
}

func Load() (Config, error) {
	cfg := Config{
		Environment: envOrDefault("APP_ENV", "development"),
		HTTPAddr:    envOrDefault("HTTP_ADDR", ":8080"),
		DatabaseURL: os.Getenv("DATABASE_URL"),
		JWTSecret:   os.Getenv("JWT_SECRET"),
	}
	if cfg.DatabaseURL == "" {
		return Config{}, errors.New("DATABASE_URL is required")
	}
	if len(cfg.JWTSecret) < 32 {
		return Config{}, errors.New("JWT_SECRET must be at least 32 characters")
	}
	if cfg.Environment == "production" && (cfg.JWTSecret == "development-only-change-this-secret" || cfg.JWTSecret == "REPLACE_WITH_OUTPUT_OF_OPENSSL_RAND_HEX_32") {
		return Config{}, errors.New("JWT_SECRET must be a unique production secret")
	}
	ttl, err := time.ParseDuration(envOrDefault("ACCESS_TOKEN_TTL", "15m"))
	if err != nil || ttl <= 0 {
		return Config{}, errors.New("ACCESS_TOKEN_TTL must be a positive duration")
	}
	cfg.AccessTokenTTL = ttl
	return cfg, nil
}

func envOrDefault(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
