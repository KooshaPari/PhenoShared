#!/usr/bin/env bash
# deploy.sh - Deploy the relay-forwarder worker
#
# Idempotent. Re-running updates the worker to the code in this directory.
# Requires: wrangler (authenticated), and the secrets available from local stores.
#
# IMPORTANT: this script does NOT create or modify the Resend webhook.
#   A live webhook already points at https://relay-forwarder.kooshapari.workers.dev.
#   Registering a second one would double-deliver every inbound message.
#
# What this does:
#   1. Verify the source body matches its recorded baseline (refuses on drift)
#   2. Set RESEND_KEY and WEBHOOK_SECRET as Worker secrets (never echoed)
#   3. Deploy
#   4. Verify the route answers and that a forged signature is rejected
#
# Run from: agent-comms/workers/relay-forwarder

set -euo pipefail

WORKER=relay-forwarder
BASELINE_SHA=d38ea459481ed3c22923c3375d78a1eb4257bf7f85f65ccd45549fb86c3d74a2
URL=https://relay-forwarder.kooshapari.workers.dev

# --- (1) source integrity ---------------------------------------------------
if command -v shasum >/dev/null 2>&1; then
  ACTUAL_SHA=$(shasum -a 256 relay-forwarder.js | awk '{print $1}')
else
  ACTUAL_SHA=$(sha256sum relay-forwarder.js | awk '{print $1}')
fi
if [ "$ACTUAL_SHA" != "$BASELINE_SHA" ]; then
  echo "ERROR: relay-forwarder.js has changed from the recovered baseline." >&2
  echo "  expected $BASELINE_SHA" >&2
  echo "  actual   $ACTUAL_SHA" >&2
  echo "If the change is intentional, update BASELINE_SHA and the README provenance table." >&2
  exit 1
fi
node --check relay-forwarder.js
echo "==> source verified against baseline"

# --- secret sources ---------------------------------------------------------
# Resend key: the shared agent-comms store.
RESEND_ENV="${RESEND_ENV_FILE:-$HOME/.config/agent-comms/resend.env}"
if [ ! -f "$RESEND_ENV" ]; then
  echo "ERROR: $RESEND_ENV not found" >&2
  exit 1
fi
if [ "$(uname)" = "Darwin" ]; then
  PERMS=$(stat -f '%Lp' "$RESEND_ENV")
else
  PERMS=$(stat -c '%a' "$RESEND_ENV")
fi
case "$PERMS" in
  600|400) ;;
  *) echo "ERROR: $RESEND_ENV is mode $PERMS; must be 600 (chmod 600 $RESEND_ENV)" >&2
     exit 1 ;;
esac
# shellcheck disable=SC1090
source "$RESEND_ENV"
: "${RESEND_API_KEY:?RESEND_API_KEY must be set in $RESEND_ENV}"

# Webhook signing secret: whatever store holds it on this host.
WEBHOOK_ENV="${WEBHOOK_ENV_FILE:-$HOME/.config/agent-comms/resend-webhook.env}"
if [ -f "$WEBHOOK_ENV" ]; then
  # shellcheck disable=SC1090
  source "$WEBHOOK_ENV"
fi
WEBHOOK_VALUE="${RESEND_WEBHOOK_SECRET:-${WEBHOOK_SECRET:-}}"
if [ -z "$WEBHOOK_VALUE" ]; then
  echo "WARNING: no webhook signing secret found in $WEBHOOK_ENV." >&2
  echo "         Leaving the existing WEBHOOK_SECRET binding untouched." >&2
fi

# --- (2) secrets ------------------------------------------------------------
echo "==> (2/4) setting RESEND_KEY"
printf '%s' "$RESEND_API_KEY" | wrangler secret put RESEND_KEY --name "$WORKER" >/dev/null
if [ -n "$WEBHOOK_VALUE" ]; then
  echo "==> setting WEBHOOK_SECRET"
  printf '%s' "$WEBHOOK_VALUE" | wrangler secret put WEBHOOK_SECRET --name "$WORKER" >/dev/null
fi

# --- (3) deploy -------------------------------------------------------------
echo "==> (3/4) deploying"
wrangler deploy --name "$WORKER"

# --- (4) verify -------------------------------------------------------------
echo "==> (4/4) verifying"
CODE_GET=$(curl -s -o /dev/null -w '%{http_code}' "$URL")
echo "    GET  $URL -> $CODE_GET (200 expected)"
CODE_BAD=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$URL" \
  -H 'Content-Type: application/json' \
  -d '{"type":"email.received","data":{"email_id":"deploy-check"}}')
echo "    POST forged signature -> $CODE_BAD (401 expected)"

if [ "$CODE_GET" != "200" ]; then
  echo "ERROR: route is not answering 200" >&2
  exit 1
fi
if [ "$CODE_BAD" != "401" ]; then
  echo "WARNING: forged signature was not rejected with 401 (got $CODE_BAD)." >&2
  echo "         Check the WEBHOOK_SECRET binding." >&2
fi

echo
echo "Deployed. The webhook was not touched."
echo "Rollback: wrangler rollback --name $WORKER"
echo "Queue note: relay-retry retention/delivery-delay are queue settings, not code."
