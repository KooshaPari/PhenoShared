#!/usr/bin/env bash
# deploy.sh — Deploy agentcom-inbox worker
#
# Idempotent. Re-running updates the worker to the latest code.
# Requires: wrangler, RESEND_API_KEY, CLOUDFLARE_API_TOKEN (+ CLOUDFLARE_ACCOUNT_ID) or interactive login
#
# Pre-conditions:
#   - `cd /Users/kooshapari/CodeProjects/agent-comms/workers/agentcom-inbox`
#   - `wrangler login` already done (or CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID env vars set)
#
# What this does:
#   1. Set RESEND_API_KEY as a Worker secret
#   2. Deploy worker (non-secret vars PAPERCLIP_BASE_URL / PAPERCLIP_COMPANY_ID /
#      CATCHALL_AGENT_ID / AGENT_ALIASES / OWNER_NOTIFY_ENABLED come from wrangler.toml [vars];
#      wrangler 4.x has NO `wrangler vars set` command)
#   3. Add route inbox.kooshapari.com/* -> this worker on the kooshapari.com zone
#   4. Register a Resend webhook pointing at https://inbox.kooshapari.com/webhook
#   5. Save the webhook secret (one-time) to ~/.config/agent-comms/resend-webhook.env (mode 0600)
#   6. Save the webhook secret as a Worker secret
#   7. Print the verification steps
#
# Run from: /Users/kooshapari/CodeProjects/agent-comms/workers/agentcom-inbox

set -euo pipefail

ZONE_ID=6c9edab581e9c7b8fdb6a83adc6878ea
COMPANY_ID=80f9a008-58f8-46e1-ae2e-c06c3cd06c9b
# StaffSWE-Jcode — canonical agent id (verified live 2026-10-11 against /api/companies/.../agents).
# See ~/herdr-wiring.md for the full agent registry. (A prior bogus value
# `e3f72882-cb97-4df0-87c0-87265a4ba6b1` did NOT exist in the company and has been removed.)
JCODE_AGENT=e3f72882-a333-4e89-acab-0220ef6f37bd
HERMES_AGENT=1c25d0df-b74e-484f-b506-a2d1bc0703de
VP_AGENT=3fcfc012-6f39-4907-bc0e-516ba6bd3779
INSTINCT_AGENT=02cb2f92-98de-42e3-a0fe-fceca155a42a
CODEX_AGENT=225cc631-cc50-4c36-b9dc-7d17982dfebe
KCODE_AGENT=9767adde-27c5-410b-9c4c-d14860f105c0
WINREMOTE_AGENT=dd70da9c-3b19-4b32-b2ac-4e2b2286401f
ENG_GENERAL_AGENT=83e1628c-5b94-4c45-bc42-a9ea99ebd41c
ENG_SPECIALIST_AGENT=0788488c-2c8c-45b7-8a3d-58bce98116fa

# Source Resend key. Refuse to source a secret file that is readable by
# group/other (must be mode 600 or 400) — the start script already chmods its
# config dir; this deploys secrets, so it must not read a loose file.
RESEND_ENV="${RESEND_ENV_FILE:-$HOME/.config/agent-comms/resend.env}"
if [ ! -f "$RESEND_ENV" ]; then
  echo "ERROR: $RESEND_ENV not found" >&2
  exit 1
fi
if [ "$(uname)" = "Darwin" ]; then
  RESEND_ENV_PERMS=$(stat -f '%Lp' "$RESEND_ENV")
else
  RESEND_ENV_PERMS=$(stat -c '%a' "$RESEND_ENV")
fi
case "$RESEND_ENV_PERMS" in
  600|400) ;;
  *) echo "ERROR: $RESEND_ENV is mode $RESEND_ENV_PERMS; must be 600 (run: chmod 600 $RESEND_ENV)" >&2
     exit 1 ;;
esac
# shellcheck disable=SC1090
source "$RESEND_ENV"
: "${RESEND_API_KEY:?RESEND_API_KEY must be set in $RESEND_ENV}"

# Guard: wrangler.toml [vars] must carry the CATCHALL id; refuse to deploy if it drifted.
if ! grep -q "CATCHALL_AGENT_ID = \"$JCODE_AGENT\"" wrangler.toml; then
  echo "ERROR: wrangler.toml CATCHALL_AGENT_ID does not match $JCODE_AGENT" >&2
  echo "       Fix wrangler.toml [vars] before deploying." >&2
  exit 1
fi

echo "==> (1/7) Setting RESEND_API_KEY as worker secret"
echo "$RESEND_API_KEY" | wrangler secret put RESEND_API_KEY --name agentcom-inbox

echo "==> (2/7) Deploying worker (vars come from wrangler.toml [vars])"
wrangler deploy --name agentcom-inbox

echo "==> (3/7) Adding route inbox.kooshapari.com/* on kooshapari.com"
curl -sS -X POST "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/workers/routes" \
  -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN must be set}" \
  -H "Content-Type: application/json" \
  -d "{\"pattern\":\"inbox.kooshapari.com/*\",\"script\":\"agentcom-inbox\"}" | jq .

echo "==> (4/7) Registering Resend webhook"
WEBHOOK_RESP=$(curl -sS -X POST "https://api.resend.com/webhooks" \
  -H "Authorization: Bearer $RESEND_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://inbox.kooshapari.com/webhook","events":["email.received"],"description":"agentcom-inbox"}')
echo "$WEBHOOK_RESP" | jq .

WEBHOOK_SECRET=$(echo "$WEBHOOK_RESP" | jq -r '.secret // .data.secret // empty')
WEBHOOK_ID=$(echo "$WEBHOOK_RESP" | jq -r '.id // .data.id // empty')

if [ -z "$WEBHOOK_SECRET" ]; then
  echo "ERROR: Resend did not return a webhook secret. Response was:"
  echo "$WEBHOOK_RESP"
  exit 1
fi

echo "==> (5/7) Saving webhook secret to ~/.config/agent-comms/resend-webhook.env (mode 0600)"
mkdir -p ~/.config/agent-comms
{
  echo "RESEND_WEBHOOK_ID=$WEBHOOK_ID"
  echo "RESEND_WEBHOOK_SECRET=$WEBHOOK_SECRET"
} > ~/.config/agent-comms/resend-webhook.env
chmod 600 ~/.config/agent-comms/resend-webhook.env
echo "Webhook ID and secret saved. (One-time read; not echoed.)"

echo "==> (6/7) Setting RESEND_WEBHOOK_SECRET as worker secret"
echo "$WEBHOOK_SECRET" | wrangler secret put RESEND_WEBHOOK_SECRET --name agentcom-inbox

echo "==> (7/7) Done. Test by sending an email to jcode@kooshapari.com"
echo "Worker URL: https://inbox.kooshapari.com/health"
echo "Paperclip will receive the message as an issue assigned to the matching agent."
echo ""
echo "Canonical agent id: $JCODE_AGENT (CATCHALL)  company: $COMPANY_ID"
echo "Alias map (see wrangler.toml [vars] AGENT_ALIASES):"
echo "  jcode=$JCODE_AGENT hermes=$HERMES_AGENT vp=$VP_AGENT instinct=$INSTINCT_AGENT"
echo "  codex=$CODEX_AGENT kcode=$KCODE_AGENT winremote=$WINREMOTE_AGENT"
echo "  engineer-general=$ENG_GENERAL_AGENT engineer-specialist=$ENG_SPECIALIST_AGENT"
echo ""
echo "To remove:"
echo "  curl -X DELETE 'https://api.resend.com/webhooks/$WEBHOOK_ID' -H 'Authorization: Bearer \$RESEND_API_KEY'"
echo "  wrangler delete agentcom-inbox"
echo "  curl -X DELETE 'https://api.cloudflare.com/client/v4/zones/$ZONE_ID/workers/routes/<route-id>' -H 'Authorization: Bearer \$CLOUDFLARE_API_TOKEN'"
