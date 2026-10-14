package config

import "testing"

func TestProductionRejectsExampleSecrets(t *testing.T) {
	t.Setenv("APP_ENV", "production")
	t.Setenv("DATABASE_URL", "postgres://example/database")
	for _, secret := range []string{"development-only-change-this-secret", "REPLACE_WITH_OUTPUT_OF_OPENSSL_RAND_HEX_32"} {
		t.Setenv("JWT_SECRET", secret)
		if _, err := Load(); err == nil {
			t.Fatalf("accepted example secret %q", secret)
		}
	}
	t.Setenv("JWT_SECRET", "unique-production-secret-with-32-characters")
	if _, err := Load(); err != nil {
		t.Fatal(err)
	}
}
