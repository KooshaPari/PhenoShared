# Implementation

## Root Taskfile.yml Creation

A `Taskfile.yml` was placed at the repo root (`/Users/kooshapari/CodeProjects/Phenotype/repos/Parpoura/Taskfile.yml`). It provides a unified task runner interface that adapts to the languages and tools present in the working copy, without requiring the operator to know which build system each subdirectory uses.

## Key Implementation Decisions

### `dist/` Pre-creation Before `uv build`

`uv build` writes to `dist/` by default. If the directory does not exist and `uv` attempts to replace a path under `/private/tmp/.../dist/parpour-0.1.0.tar.gz`, hatchling can fail. The `build:python` task includes `mkdir -p dist/` before `uv build` to guarantee the output directory is present.

### `UV_CACHE_DIR` Defaulting to `${TMPDIR}`

When the operator has not set `UV_CACHE_DIR` in their environment, the task sets it to `${TMPDIR:-/tmp}/parpour-uv-cache`. This prevents two failure modes:

1. A restricted worktree (e.g., on a sandboxed filesystem) may not be able to read the operator's home-directory uv cache, causing permission errors.
2. If a repo-local `.uv-cache/` is present and inadvertently included in source distributions, it can contaminate published packages.

The `${TMPDIR:-/tmp}/` prefix ensures the cache lives outside the worktree. Operators who want to use their own cache can set `UV_CACHE_DIR` externally; the task env block respects it via parameter expansion order.

### Docs Package Scripts: `npm` -> `bun`

The `docs/package.json` scripts were updated from `npm run ...` to `bun run ...` to maintain tooling consistency:

| Before | After |
|--------|-------|
| `"build": "npm run ...` | `"build": "bun run ...` |
| `"test": "npm test"` | `"test": "bun test"` |

This ensures that `task build:docs` and `task test:docs` invoke the same runtime that the docs app's lockfile (`bun.lock`) was generated against.

### `coverage/` Directory in `task clean`

The root `task clean` removes `coverage/` because the repo contains both Python coverage reports and VitePress documentation targets. `coverage/` is a common output directory for both pytest-cov and Node.js coverage tools, so it must be cleaned regardless of which language target ran tests.

### Language-Aware Task Invocation

Each composite task (`build`, `test`, `lint`) uses Taskfile's `condition` with `silent: true` on sub-tasks to suppress "task not found" errors when a language target is not detected. The `IS_PYTHON` and `IS_DOCS` boolean variables are computed at parse time from `fileExists` checks on `pyproject.toml` and `docs/package.json`.

## File Changes

- Created: `Taskfile.yml` (root)
- Modified: `docs/package.json` (scripts: `npm` -> `bun`)
- Modified: `.gitignore` (dist/, build/, *.egg-info/, __pycache__/, *.pyc, .pytest_cache/, .vitepress/, coverage/)
