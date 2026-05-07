# Known Issues

## UV Cache Isolation Under Restricted Worktrees

**Issue:** If `TMPDIR` itself is restricted or on a read-only filesystem, the fallback `${TMPDIR:-/tmp}/parpour-uv-cache` will also fail.

**Workaround:** Operators on restricted environments should set `UV_CACHE_DIR` to an explicit writable path before invoking tasks. The task env block does not create the directory; `uv` requires it to exist and be writable.

**Example:**
```bash
mkdir -p ~/parpour-uv-cache && UV_CACHE_DIR=~/parpour-uv-cache task build:python
```

## `.uv-cache/` vs `UV_CACHE_DIR`

The `.uv-cache/` directory in the repo root (if it exists) is **not** ignored by git. If an operator sets `UV_CACHE_DIR=.uv-cache/` for local caching, the directory will be tracked by git if `.gitignore` does not include it. The current `.gitignore` does not include `.uv-cache/` because:

1. Including it could ignore a deliberately placed local cache.
2. The primary cache strategy is the `${TMPDIR}` fallback.

If an operator wants repo-local uv caching, they must manually add `.uv-cache/` to `.gitignore` and commit that change. This is an opt-in behavior, not the default.

## `task lint` Has No Docs Target

The repo's `docs/package.json` does not define a lint script, so `task lint` only invokes `ruff` for Python. If a docs lint script is added to `docs/package.json` in the future, a corresponding `lint:docs` task should be added to `Taskfile.yml` and wired into the `lint` composite task.

## No Parallel Execution

The current `Taskfile.yml` executes sub-tasks sequentially within each composite task. For large repos, `task build` could be parallelized by running `build:python` and `build:docs` concurrently using `&` and `wait`. This was not implemented in the initial version to keep the taskfile simple and predictable. Parallelization can be added as a follow-up when build times become a bottleneck.

## `task --list` Shows Internal Tasks

Internal sub-tasks (`build:python`, `build:docs`, etc.) appear in `task --list` output even though they are marked `internal: true`. This is by design in Taskfile v3 — `internal` only prevents them from being called directly by name without the parent, but they remain visible in the task list. Operators are expected to use the top-level tasks (`build`, `test`, `lint`, `clean`) rather than the sub-tasks directly.

## Testcontainers Not Included in Taskfile

`task test:python` installs the package and runs pytest directly against the source tree. Integration tests that require a PostgreSQL instance via testcontainers are not yet wired into the taskfile because testcontainer lifecycle (start, stop, cleanup) is more complex than a single command. Future work may add a `test:integration` task that manages the testcontainer lifecycle. Unit tests that do not require a database continue to work as-is.
