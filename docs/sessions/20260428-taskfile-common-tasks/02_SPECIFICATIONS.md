# Specifications

## Taskfile.yml Root Task Commands

### Language Detection

The root `Taskfile.yml` detects available languages and tools at parse time using `sh`-compatible conditionals:

```yaml
version: '3'

vars:
  PYTHON_DETECTED: '{{.MY_GIT_DIR}}/pyproject.toml'
  DOCS_DETECTED: '{{.MY_GIT_DIR}}/docs/package.json'
  IS_PYTHON: '{{and (fileExists .PYTHON_DETECTED) (ne .PYTHON_DETECTED "")}}'
  IS_DOCS: '{{and (fileExists .DOCS_DETECTED) (ne .DOCS_DETECTED "")}}'
```

### Task Definitions

#### build

```yaml
build:
  desc: Build Python package and docs app
  cmds:
    - task: build:python
      silent: true
      condition: { vars: { IS_PYTHON: "true" } }
    - task: build:docs
      silent: true
      condition: { vars: { IS_DOCS: "true" } }
```

**Sub-commands:**

```yaml
build:python:
  desc: Build Python package with uv
  internal: true
  dir: "{{.MY_GIT_DIR}}"
  env:
    UV_CACHE_DIR: "${UV_CACHE_DIR:-${TMPDIR:-/tmp}/parpour-uv-cache}"
  cmds:
    - uv pip install --quiet --quiet --no-build-isolation hatch
    - mkdir -p dist/
    - uv build
```

```yaml
build:docs:
  desc: Build VitePress docs app
  internal: true
  dir: "{{.MY_GIT_DIR}}/docs"
  cmds:
    - bun run build
```

#### test

```yaml
test:
  desc: Run tests for detected language targets
  cmds:
    - task: test:python
      silent: true
      condition: { vars: { IS_PYTHON: "true" } }
    - task: test:docs
      silent: true
      condition: { vars: { IS_DOCS: "true" } }
```

**Sub-commands:**

```yaml
test:python:
  desc: Run Python tests with uv + pytest
  internal: true
  dir: "{{.MY_GIT_DIR}}"
  env:
    UV_CACHE_DIR: "${UV_CACHE_DIR:-${TMPDIR:-/tmp}/parpour-uv-cache}"
  cmds:
    - uv pip install --quiet --quiet -e .
    - pytest tests/ -v --tb=short
```

```yaml
test:docs:
  desc: Run docs app tests
  internal: true
  dir: "{{.MY_GIT_DIR}}/docs"
  cmds:
    - bun run test
```

#### lint

```yaml
lint:
  desc: Run linters for detected language targets
  cmds:
    - task: lint:python
      silent: true
      condition: { vars: { IS_PYTHON: "true" } }
```

**Sub-command:**

```yaml
lint:python:
  desc: Run Ruff linter on Python source
  internal: true
  dir: "{{.MY_GIT_DIR}}"
  cmds:
    - ruff check src/ tests/
```

#### clean

```yaml
clean:
  desc: Remove build artifacts and caches for all targets
  cmds:
    - task: clean:python
      silent: true
      condition: { vars: { IS_PYTHON: "true" } }
    - task: clean:docs
      silent: true
      condition: { vars: { IS_DOCS: "true" } }
    - rm -rf coverage/
```

**Sub-commands:**

```yaml
clean:python:
  desc: Remove Python build artifacts
  internal: true
  dir: "{{.MY_GIT_DIR}}"
  cmds:
    - rm -rf dist/ build/ *.egg-info/
    - find . -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
    - find . -type f -name "*.pyc" -delete 2>/dev/null || true
```

```yaml
clean:docs:
  desc: Remove docs build artifacts
  internal: true
  dir: "{{.MY_GIT_DIR}}/docs"
  cmds:
    - rm -rf .vitepress/dist .vitepress/cache
```

### .gitignore Entries

The following entries must be present in the repo root `.gitignore`:

```
dist/
build/
*.egg-info/
__pycache__/
*.pyc
.coverage
.pytest_cache/
.vitepress/dist/
.vitepress/cache/
coverage/
```

Note: `.uv-cache/` is intentionally NOT added if `UV_CACHE_DIR` is overridden into the repo root, as that would ignore a cache directory an operator intentionally placed there.
