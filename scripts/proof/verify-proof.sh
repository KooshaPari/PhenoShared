#!/usr/bin/env bash
# Fail closed when expected proof evidence is missing; writes proof-comment.md.
# Usage: verify-proof.sh <changes-output-file> [proof-dir] [run-url]
set -euo pipefail

CHANGES="${1:?usage: verify-proof.sh <changes-output-file> [proof-dir] [run-url]}"
DIR="${2:-proof/out}"
RUN_URL="${3:-${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY:-local}/actions/runs/${GITHUB_RUN_ID:-0}}"
SHA="${PR_SHA:-${GITHUB_SHA:-local}}"

[ -f "$CHANGES" ] || { echo "verify-proof: missing changes file $CHANGES" >&2; exit 1; }
get() { grep -E "^${1}=" "$CHANGES" | head -n1 | cut -d= -f2- || true; }
UI="$(get ui)"; BACKEND="$(get backend)"; CLI="$(get cli)"

missing=()
require() { [ -s "$DIR/$1" ] || missing+=("$1"); }

if [ "$UI" = true ]; then
  for f in before.png after.png flow.gif flow.mp4; do require "$f"; done
fi
if [ "$BACKEND" = true ]; then
  for f in request-response.png session.gif timing.png; do require "$f"; done
fi
if [ "$CLI" = true ]; then
  for f in command.gif command.mp4; do require "$f"; done
fi

if [ "${#missing[@]}" -gt 0 ]; then
  printf 'verify-proof: FAIL missing evidence: %s\n' "${missing[*]}" >&2
  exit 1
fi

{
  echo "## Visual Proof (head \`${SHA:0:12}\`)"
  echo
  echo "Proof generated from PR head SHA; no app checkout needed."
  echo
  if [ "$UI" = true ]; then
    echo "### UI"
    echo 'BEFORE:'
    echo '![](./proof/out/before.png)'
    echo 'AFTER:'
    echo '![](./proof/out/after.png)'
    echo 'FLOW GIF:'
    echo '![](./proof/out/flow.gif)'
    echo
  fi
  if [ "$BACKEND" = true ]; then
    echo "### Backend / API"
    echo '![](./proof/out/request-response.png)'
    echo '![](./proof/out/timing.png)'
    echo 'Session GIF:'
    echo '![](./proof/out/session.gif)'
    echo
  fi
  if [ "$CLI" = true ]; then
    echo "### CLI"
    echo '![](./proof/out/command.gif)'
    echo
  fi
  echo "Full video / cast artifacts: ${RUN_URL}"
  echo
  echo "<!-- evidence: $(printf '%s ' "${missing[@]:-none}") -->"
} > proof-comment.md

echo "verify-proof: PASS (ui=$UI backend=$BACKEND cli=$CLI)"
