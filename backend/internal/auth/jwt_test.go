package auth

import (
	"fmt"
	"os"
	"testing"
	"testing/quick"
)

// TestInitJWT tests JWT initialization with required env var.
// Traces to: FR-CHATTA-002
func TestInitJWT(t *testing.T) {
	// Save original env
	original := os.Getenv("JWT_SECRET")
	defer func() {
		if original != "" {
			os.Setenv("JWT_SECRET", original)
		} else {
			os.Unsetenv("JWT_SECRET")
		}
	}()

	// Test missing env var
	os.Unsetenv("JWT_SECRET")
	err := InitJWT()
	if err == nil {
		t.Error("Expected error when JWT_SECRET is not set, got nil")
	}

	// Test with valid env var
	os.Setenv("JWT_SECRET", "test-secret-key-12345")
	err = InitJWT()
	if err != nil {
		t.Errorf("InitJWT failed with valid env var: %v", err)
	}

	// Verify token generation works
	token, err := GenerateToken("testuser")
	if err != nil {
		t.Errorf("GenerateToken failed: %v", err)
	}
	if token == "" {
		t.Error("GenerateToken returned empty token")
	}

	// Verify token validation works
	username, err := VerifyToken(token)
	if err != nil {
		t.Errorf("VerifyToken failed: %v", err)
	}
	if username != "testuser" {
		t.Errorf("Expected username 'testuser', got '%s'", username)
	}
}

// TestGenerateAndVerifyToken tests token generation and verification.
// Traces to: FR-CHATTA-002
func TestGenerateAndVerifyToken(t *testing.T) {
	os.Setenv("JWT_SECRET", "test-secret-key-12345")
	InitJWT()

	username := "alice"
	token, err := GenerateToken(username)
	if err != nil {
		t.Fatalf("GenerateToken failed: %v", err)
	}

	verified, err := VerifyToken(token)
	if err != nil {
		t.Fatalf("VerifyToken failed: %v", err)
	}

	if verified != username {
		t.Errorf("Expected '%s', got '%s'", username, verified)
	}
}

// TestInvalidToken tests invalid token rejection.
// Traces to: FR-CHATTA-002
func TestInvalidToken(t *testing.T) {
	os.Setenv("JWT_SECRET", "test-secret-key-12345")
	InitJWT()

	_, err := VerifyToken("invalid.token.string")
	if err == nil {
		t.Error("Expected error for invalid token, got nil")
	}
}

// ExampleGenerateToken demonstrates generating and verifying a JWT token.
// This is a doc-test (Example function) for the primary public functions.
func ExampleGenerateToken() {
	os.Setenv("JWT_SECRET", "example-secret-key")
	InitJWT()

	token, err := GenerateToken("alice")
	if err != nil {
		return
	}

	username, err := VerifyToken(token)
	if err != nil {
		return
	}
	fmt.Println(username)
	// Output: alice
}

// TestVerifyToken_EdgeCases is a table-driven unit test covering edge cases
// for JWT token verification, the primary business logic in this package.
func TestVerifyToken_EdgeCases(t *testing.T) {
	tests := []struct {
		name    string
		token   string
		wantErr bool
	}{
		{"empty token", "", true},
		{"malformed token (no dots)", "invalidtoken", true},
		{"garbage base64", "xxxxxxxx.yyyyyyyy.zzzzzzzz", true},
		{"single part", "aaaaa", true},
		{"two parts", "header.payload", true},
		{"not-a-jwt", "not.a.token.at.all.with.dots", true},
	}

	os.Setenv("JWT_SECRET", "test-edge-case-secret")
	InitJWT()

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := VerifyToken(tt.token)
			if (err != nil) != tt.wantErr {
				t.Errorf("VerifyToken(%q) error = %v, wantErr = %v", tt.token, err, tt.wantErr)
			}
		})
	}
}

// TestGenerateVerifyToken_Roundtrip uses property-based testing (testing/quick)
// to verify that GenerateToken + VerifyToken is a roundtrip for any valid input.
// Traces to: FR-CHATTA-002
func TestGenerateVerifyToken_Roundtrip(t *testing.T) {
	f := func(username string) bool {
		if username == "" {
			// empty usernames are not valid; skip in property test
			return true
		}
		os.Setenv("JWT_SECRET", "quickcheck-test-secret")
		InitJWT()

		token, err := GenerateToken(username)
		if err != nil {
			return false
		}

		verified, err := VerifyToken(token)
		if err != nil {
			return false
		}
		return verified == username
	}

	if err := quick.Check(f, nil); err != nil {
		t.Error(err)
	}
}

// FuzzVerifyToken is a fuzz test for VerifyToken to ensure it handles any
// arbitrary input string without panicking or producing invalid results.
// Traces to: FR-CHATTA-002
func FuzzVerifyToken(f *testing.F) {
	// Seed corpus
	seeds := []string{
		"",
		"invalid",
		"header.payload.signature",
		"aaaa.bbbb.cccc",
		"eyJ.eyJ.eyJ",
	}
	for _, s := range seeds {
		f.Add(s)
	}

	os.Setenv("JWT_SECRET", "fuzz-verify-secret")
	InitJWT()

	f.Fuzz(func(t *testing.T, token string) {
		// VerifyToken must not panic for any input
		username, err := VerifyToken(token)
		if err == nil && username == "" {
			t.Error("VerifyToken returned empty username without error")
		}
	})
}
