# Airlock — AGENTS.md

## Project Overview

Airlock is a **coordination daemon for AI agents** that runs locally
and exposes a lock + state + queue API over MCP. Five agents can
share one repository without stomping on each other. The daemon is
written in Go, persists state in SQLite, and ships with a web UI
(`airlock-web/`) for inspection.

| Aspect | Value |
|---|---|
| Language stack | Go 1.x (`go.mod`), HTML/JS for `airlock-web/` |
| Storage | SQLite (file-backed, atomic via WAL) |
| Transport | Local HTTP + MCP |
| Audience | Multi-agent CI/CD pipelines, parallel agent workflows |
| Daemon | Long-running cross-platform binary (`airlock`) |

## Workspace Layout

```
airlock/
├── airlock-web/             # Web UI for inspecting locks + queues
├── internal/                # Go packages (private to the binary)
├── integrations/            # Drop-in integrations for popular agent frameworks
├── legacy/                  # Deprecated experiments kept for historical reference
├── docs/                    # User + operator docs
├── Dockerfile               # Container image build
├── main.go / main_test.go   # Daemon entrypoint + smoke test
├── server.json               # MCP server manifest
├── go.mod / go.sum          # Go module manifest
├── CHANGELOG.md             # Release notes
├── CONTRIBUTING.md          # Contribution policy
├── README.md                # User-facing readme
└── SECURITY.md              # Security policy
```

## Branch Discipline

- `main` is protected; all changes flow through PRs.
- Branch naming: `feat/`, `fix/`, `chore/`, `docs/`, `refactor/`.
- Database migrations must include a forward- and back-compat
  SQLite statement; the daemon must hot-reload them.

## Conventions

- Go code follows the standard `internal/` package pattern; public
  packages live at the repo root.
- All daemon endpoints are RESTful JSON over HTTP; no gRPC, no
  WebSocket (the WebSocket `airlock-web/` uses is browser-only).
- Lock IDs are opaque strings; do not parse them.

## Quality Gates

- `go build ./...`
- `go test ./...`
- `gofmt -l` (no diff) + `go vet ./...`
- `golangci-lint run` (configured in `.golangci.yml` if present)

## Key Commands

- `go run .` — run the daemon locally
- `curl http://localhost:7351/v1/locks` — list active locks
- `airlock-web/` — `npm install && npm run dev` for the UI

## Important Notes

- The daemon is **single-writer** (SQLite WAL). Do not deploy
  multiple replicas against the same database file; use the
  federation hooks in `integrations/` instead.
- Locks have a default TTL; if an agent crashes mid-hold, the lock
  expires automatically. Do not store the only copy of an artifact
  in a lock.
- The legacy/ directory is deprecated; do not import from there.

## Cross-references

- Parent context: `/Users/<REDACTED>/CodeProjects/Phenotype/repos/_cockpit/audit-airlock.json`
- Backlog: `X-DOCS-032` (closes "Missing AGENTS.md" gap from
  `_cockpit/XREPO_BACKLOG.json`).
- Phenotype root: `/Users/<REDACTED>/CodeProjects/Phenotype/repos/CLAUDE.md`.
