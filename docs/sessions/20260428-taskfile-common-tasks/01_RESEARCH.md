# Research

## Repo signals

- `pyproject.toml` defines the Python package, dev dependencies, Ruff, pytest, and mypy.
- `docs/package.json` defines the docs site scripts and tests.
- `docs/bun.lock` is present, which makes Bun the natural package runner for the docs app.

## Decisions

- Keep `build` and `test` language-aware by checking for `pyproject.toml` and `docs/package.json`.
- Keep `lint` focused on the available Python linter, since the repo does not define a JS lint script.
- Update the docs package scripts from `npm run ...` to `bun run ...` so task execution is internally consistent.
