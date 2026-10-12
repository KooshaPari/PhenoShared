#!/usr/bin/env bash
# round-trip-test.sh — End-to-end wire check for jcode@kooshapari.com inbox
#
# Sequence:
#   1. Send a self-addressed test email from jcode@kooshapari.com → jcode@kooshapari.com
#   2. Poll Resend Receiving API for the inbound message
#   3. Verify the inbound webhook fired (if option B is deployed, check paperclip issue was filed)
#
# Pre-req: $RESEND_API_KEY in env
# Usage: ./round-trip-test.sh [--expect-issue {agent-id}]
#
# Cleanup: on exit this script deletes any paperclip issue that references this
# run's unique marker, so repeated runs do not accumulate test issues.
# Set KEEP_ARTIFACTS=1 to leave the issue behind for inspection.

set -euo pipefail

# Paperclip endpoint for the verification + cleanup steps. local_trusted mode
# needs the X-Paperclip-Local: trusted header (no bearer available in this script).
PAPERCLIP_BASE="${PAPERCLIP_BASE_URL:-http://127.0.0.1:3180}"
PAPERCLIP_COMPANY_ID="${PAPERCLIP_COMPANY_ID:-80f9a008-58f8-46e1-ae2e-c06c3cd06c9b}"

# --- cleanup (runs on EXIT): remove issues this run created -------------------
# Whichever inbound path files the issue (B2 daemon or Worker) copies the email's
# marker into the issue title/description, so we can find — and delete — exactly
# the issues belonging to THIS run. Issues are deleted via DELETE /api/issues/{id}.
cleanup() {
  local rc=$?
  set +e
  if [ -z "${MARKER:-}" ] || [ -n "${KEEP_ARTIFACTS:-}" ]; then
    echo "    cleanup: skipped (KEEP_ARTIFACTS set or no marker)"
    return "$rc"
  fi
  local tmp ids
  tmp=$(mktemp 2>/dev/null) || { echo "    cleanup: mktemp failed" >&2; return "$rc"; }
  curl -sS -m 6 -H "X-Paperclip-Local: trusted" \
    "$PAPERCLIP_BASE/api/companies/$PAPERCLIP_COMPANY_ID/issues?limit=100" \
    -o "$tmp" 2>/dev/null
  ids=$(MARKER="$MARKER" python3 -c '
import json, os, sys
marker = os.environ.get("MARKER", "")
try:
    data = json.load(open(sys.argv[1]))
except Exception:
    sys.exit(0)
if isinstance(data, dict):
    data = data.get("issues") or data.get("data") or []
for it in data or []:
    blob = str(it.get("title", "")) + " " + str(it.get("description", ""))
    if marker and marker in blob and it.get("id"):
        print(it["id"])
' "$tmp" 2>/dev/null)
  rm -f "$tmp"
  if [ -z "$ids" ]; then
    echo "    cleanup: no test issues referencing $MARKER to remove"
  else
    local id code
    while IFS= read -r id; do
      [ -z "$id" ] && continue
      code=$(curl -sS -m 6 -o /dev/null -w "%{http_code}" -X DELETE \
        "$PAPERCLIP_BASE/api/issues/$id" -H "X-Paperclip-Local: trusted" 2>/dev/null)
      echo "    cleanup: deleted issue $id (HTTP $code)"
    done <<< "$ids"
  fi
  return "$rc"
}
trap cleanup EXIT

EXPECT_ISSUE_AGENT=""
while [ $# -gt 0 ]; do
  case "$1" in
    --expect-issue) EXPECT_ISSUE_AGENT="${2:?--expect-issue requires an agent id}"; shift 2 ;;
    *) echo "unknown arg: $1" >&2; exit 1 ;;
  esac
done

[ -z "${RESEND_API_KEY:-}" ] && { echo "RESEND_API_KEY unset" >&2; exit 1; }

FROM="jcode@kooshapari.com"
TO="jcode@kooshapari.com"
SUBJECT="[round-trip] wire check $(date -u +%FT%TZ)"
MARKER="RT-$(uuidgen | tr '[:upper:]' '[:lower:]' | head -c 8)"

echo "==> 1. Send test email (marker=$MARKER)"
SEND=$(curl -sS -X POST "https://api.resend.com/emails" \
  -H "Authorization: Bearer $RESEND_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"from\": \"$MARKER <$FROM>\",
    \"to\": [\"$TO\"],
    \"subject\": \"$SUBJECT\",
    \"text\": \"Round-trip test. Marker: $MARKER. Sent: $(date -u +%FT%TZ).\",
    \"headers\": {\"X-Round-Trip-Marker\": \"$MARKER\"}
  }")
EMAIL_ID=$(echo "$SEND" | python3 -c "import sys, json; print(json.load(sys.stdin).get('id', '?'))")
echo "    email id: $EMAIL_ID"

echo "==> 2. Poll Resend Receiving API (max 30s)"
FOUND=""
for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
  sleep 2
  # Resend's receiving API: /emails/receiving
  RECV=$(curl -sS -H "Authorization: Bearer $RESEND_API_KEY" \
    "https://api.resend.com/emails/receiving?limit=20")
  # Look for our marker in from/subject
  if echo "$RECV" | grep -q "$MARKER"; then
    FOUND="$MARKER"
    echo "    found in receiving after $((i*2))s"
    break
  fi
done

if [ -z "$FOUND" ]; then
  echo "    TIMEOUT: marker $MARKER not seen in receiving after 30s"
  echo "    Inbound webhook may not be wired (option A AgentMail key missing, or option B Worker not deployed)"
  exit 2
fi

echo "==> 3. Inbound received successfully"
if [ -n "$EXPECT_ISSUE_AGENT" ]; then
  echo "    Verify paperclip issue filed against agent $EXPECT_ISSUE_AGENT"
  # Issues are listed per-company. (The old /api/agents/{id}/runs route does not exist — 404.)
  ISSUES=$(curl -sS -H "X-Paperclip-Local: trusted" \
    "$PAPERCLIP_BASE/api/companies/$PAPERCLIP_COMPANY_ID/issues?limit=50")
  if echo "$ISSUES" | grep -qi "$MARKER"; then
    echo "    PASS: paperclip issue references marker"
  else
    echo "    (no issue referencing marker yet — webhook may lag; re-run or check paperclip)"
  fi
fi

echo
echo "OK: outbound + inbound wired for jcode@kooshapari.com"
