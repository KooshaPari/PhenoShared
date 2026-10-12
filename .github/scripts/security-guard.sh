#!/usr/bin/env bash
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

if command -v ggshield >/dev/null 2>&1; then
  GGSHIELD=(ggshield)
elif command -v uvx >/dev/null 2>&1; then
  GGSHIELD=(uvx ggshield)
elif command -v uv >/dev/null 2>&1; then
  GGSHIELD=(uv tool run ggshield)
else
  echo "ERROR: ggshield not installed. Install with: pipx install ggshield or uv tool install ggshield" >&2
  exit 1
fi

echo "[security-guard] Running ggshield secret scan"
if [ "${GITHUB_ACTIONS:-false}" = "true" ]; then
  if [ -z "${GITGUARDIAN_API_KEY:-}" ]; then
    echo "ERROR: GITGUARDIAN_API_KEY is required for the CI secret scan" >&2
    exit 1
  fi
  "${GGSHIELD[@]}" secret scan ci --fail-on-server-error
else
  "${GGSHIELD[@]}" secret scan pre-commit
fi

if command -v codespell >/dev/null 2>&1; then
  changed_files=$(git diff --cached --name-only --diff-filter=ACM || true)
  if [ -z "${changed_files}" ]; then
    changed_files=$(git diff --name-only HEAD~1..HEAD 2>/dev/null || true)
  fi

  if [ -n "${changed_files}" ]; then
    echo "[security-guard] Running optional codespell fast pass"
    echo "${changed_files}" |       grep -E '\.(md|txt|py|ts|tsx|js|go|rs|kt|java|yaml|yml)$' |       xargs -r codespell -q 2 -L "hte,teh" || true
  fi
fi
