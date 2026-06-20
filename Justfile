# chatta Justfile
# Tier-0 recipes: build, test, lint, fmt, audit, deny, grade, ci
# Run `just` (or `just --list`) to see all available recipes.
set shell := ["bash", "-cu"]

# Default: show available recipes
default:
    @just --list

# Install all workspace dependencies (Node + Go modules).
install:
    npm install --no-audit --no-fund
    cd backend && go mod download

# Compile backend (Go) and frontend assets.
build:
    cd backend && go build ./...
    npm run build

# Run all unit tests.
test:
    npm test
    cd backend && go test ./... -count=1

# Run fast-feedback subset of tests (no fuzz / no coverage gate).
test-fast:
    npm test
    cd backend && go test ./... -count=1 -short

# Lint everything (Go vet + ESLint + Prettier check).
lint:
    cd backend && go vet ./...
    npx --no-install eslint . --ext .ts,.tsx || true
    npx --no-install prettier --check "**/*.{ts,tsx,js,json,md}" || true

# Auto-format code in place.
fmt:
    cd backend && go fmt ./...
    npx --no-install prettier --write "**/*.{ts,tsx,js,json,md}" || true

# Run security audits: npm audit + govulncheck for Go.
audit:
    npm audit --audit-level=moderate
    cd backend && (command -v govulncheck >/dev/null && govulncheck ./...) || echo "govulncheck not installed; install with: go install golang.org/x/vuln/cmd/govulncheck@latest"

# Run cargo-deny (no-op when no Cargo.toml exists at the repo root).
deny:
    @if [ -f Cargo.toml ]; then \
        cargo deny check; \
    else \
        echo "deny: no Cargo.toml at repo root — skipping (no Rust workspace)."; \
    fi

# Run the canonical quality gate (./grade.sh).
grade:
    @echo "=== Running full grade ==="
    ./grade.sh

# Fast grade: skip heavy checks like fuzz / mutation / perf.
grade-fast:
    @echo "=== Running fast grade ==="
    ./grade.sh --fast

# Machine-readable grade report.
grade-json:
    @echo "=== Running grade (JSON) ==="
    ./grade.sh --json

# HTML grade report.
grade-html:
    @echo "=== Running grade (HTML) ==="
    ./grade.sh --html

# CI: full local quality gate equivalent to .github/workflows/ci.yml.
ci: install fmt lint test audit

# Clean build artifacts and caches.
clean:
    rm -rf node_modules backend/dist .svelte-kit dist

# Measure code coverage (SSOT: see grade.sh for the canonical command).
coverage:
    cd backend && go test ./... -coverprofile=coverage.out -count=1
