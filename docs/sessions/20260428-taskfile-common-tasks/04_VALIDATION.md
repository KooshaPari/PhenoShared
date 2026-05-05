# Validation

## Pre-commit Validation Checklist

Run each command from the repo root (`/Users/kooshapari/CodeProjects/Phenotype/repos/Parpoura/`):

### Taskfile Parsing

```bash
task --list
```

**Expected output:** Lists `build`, `test`, `lint`, `clean` at the top level, with sub-tasks (`build:python`, `build:docs`, `test:python`, etc.) shown as internal.

### Python Detection (when `pyproject.toml` exists)

```bash
task build:python
```

**Expected output:** `mkdir -p dist/` runs, then `uv build` completes with a wheel/sdist in `dist/`.

### Docs Detection (when `docs/package.json` exists)

```bash
task build:docs
```

**Expected output:** `bun run build` runs inside `docs/` and produces output in `docs/.vitepress/dist/`.

### Full Build

```bash
task build
```

**Expected output:** Both `build:python` and `build:docs` execute (or silently skip if targets are missing).

### Test Execution

```bash
task test
```

**Expected output:** `pytest tests/ -v --tb=short` runs inside the repo root (Python tests). Docs tests run via `bun run test` in `docs/`.

### Lint (Python only — no JS lint script defined)

```bash
task lint
```

**Expected output:** `ruff check src/ tests/` runs. No `npm` or JS linter invocation.

### Clean

```bash
task clean
ls dist/ build/ *.egg-info/ coverage/ 2>&1 | grep -v "No such"
```

**Expected output:** All listed directories/files are absent or cause "No such file or directory" errors. `coverage/` is also removed.

### UV Cache Isolation

```bash
UV_CACHE_DIR=/tmp/test-uv-cache task build:python
ls /tmp/test-uv-cache
```

**Expected output:** Cache directory is populated at the specified path, not in the worktree or home directory.

### `dist/` Pre-creation

```bash
rm -rf dist/ && task build:python 2>&1
```

**Expected output:** No "No such file or directory" error from `uv build` referencing `dist/`.

## Git Status Validation

After all changes are in place:

```bash
git status --short
```

**Expected dirty files:**
- `Taskfile.yml` (new file)
- `docs/package.json` (scripts updated)
- `.gitignore` (artifacts added)

No other files should be modified by this session's work.
