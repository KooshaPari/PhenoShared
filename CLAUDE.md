# 4sgm - Production Project

> **Status**: Active production.

## Project Type

- **Classification**: Production
- **Language**: Python (FastAPI)
- **Runtime**: uv + ruff

## Key Commands

```bash
task check     # Full check
task test      # Run tests
task lint      # Lint
task format    # Format
```

## Structure

```
4sgm/
├── 4sgm/           # Main source
├── backend/        # API server
├── cli.py          # CLI entry
└── tests/          # Tests
```

## Dependencies

See `pyproject.toml` and `Brewfile`.
