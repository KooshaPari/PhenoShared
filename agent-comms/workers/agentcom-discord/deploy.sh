#!/usr/bin/env bash
# deploy.sh — Deploy agentcom-discord bridge worker
#
# Idempotent. Re-running updates the worker to the latest code and re-registers
# the Cloudflare route.
#
# Pre-conditions:
#   - cd /Users/kooshapari/CodeProjects/Phenotype/repos/harness-ops/agent-comms/workers/agentcom-discord
#   - wrangler login already done (or CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID env vars set)
#   - DISCORD_BRIDGE_HMAC_SECRET in ~/.config/agent-comms/bridge.env (mode 0600)
#   - DISCORD_WEBHOOK_URL in ~/.config/agent-comms/bridge.env (mode 0600)
#
# What this does:
#   1. Read bridge.env (refuses non-0600 perms).
#   2. Set DISCORD_BRIDGE_HMAC_SECRET and DISCORD_WEBHOOK_URL as Worker secrets.
#   3. Deploy the worker (wrangler deploy).
#   4. Add route bridge.kooshapari.com/discord/send on the kooshapari.com zone.
#   5. Print a one-time HMAC example for testing (using a fresh test secret
#      that the operator can discard; never echoes the real secret).

set -euo pipefail

ZONE_ID=6c9edab581e9c7b8fdb6a83adc6878ea
ROUTE_HOST=bridge.kooshapari.com
ROUTE_PATTERN="${ROUTE_HOST}/discord/send"

BRIDGE_ENV="${BRIDGE_ENV_FILE:-$HOME/.config/agent-comms/bridge.env}"
if [ ! -f "$BRIDGE_ENV" ]; then
  echo "ERROR: $BRIDGE_ENV not found" >&2
  echo "Create with:  touch $BRIDGE_ENV && chmod 600 $BRIDGE_ENV" >&2
  echo "Then add:    DISCORD_BRIDGE_HMAC_SECRET=<random 32+ chars>" >&2
  echo "             DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/..." >&2
  exit 1
fi
if [ "$(uname)" = "Darwin" ]; then
  ENV_PERMS=$(stat -f '%Lp' "$BRIDGE_ENV")
else
  ENV_PERMS=$(stat -c '%a' "$BRIDGE_ENV")
fi
case "$ENV_PERMS" in
  600|400) ;;
  *) echo "ERROR: $BRIDGE_ENV is mode $ENV_PERMS; must be 600" >&2
     exit 1 ;;
esac

# shellcheck disable=SC1090
source "$BRIDGE_ENV"
: "${DISCORD_BRIDGE_HMAC_SECRET:?DISCORD_BRIDGE_HMAC_SECRET must be set in $BRIDGE_ENV}"
: "${DISCORD_WEBHOOK_URL:?DISCORD_WEBHOOK_URL must be set in $BRIDGE_ENV}"

echo "==> (1/5) Setting DISCORD_BRIDGE_HMAC_SECRET as worker secret"
echo "$DISCORD_BRIDGE_HMAC_SECRET" | wrangler secret put DISCORD_BRIDGE_HMAC_SECRET --name agentcom-discord

echo "==> (2/5) Setting DISCORD_WEBHOOK_URL as worker secret"
echo "$DISCORD_WEBHOOK_URL" | wrangler secret put DISCORD_WEBHOOK_URL --name agentcom-discord

echo "==> (3/5) Deploying worker"
wrangler deploy --name agentcom-discord

echo "==> (4/5) Adding route ${ROUTE_PATTERN} on kooshapari.com"
curl -sS -X POST "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/workers/routes" \
  -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN must be set}" \
  -H "Content-Type: application/json" \
  -d "{\"pattern\":\"${ROUTE_PATTERN}\",\"script\":\"agentcom-discord\"}" | jq .

echo "==> (5/5) Done."
echo "Worker URL:     https://${ROUTE_HOST}/discord/send"
echo "Health check:   https://${ROUTE_HOST}/health"
echo ""
echo "Trigger URL and HMAC secret are vault-only. Use the per-agent bridge.env"
echo "entries in the vault to send signed POSTs from herdr panes."
echo ""
echo "To remove:"
echo "  curl -X DELETE 'https://api.cloudflare.com/client/v4/zones/$ZONE_ID/workers/routes/<route-id>' -H 'Authorization: Bearer \$CLOUDFLARE_API_TOKEN'"
echo "  wrangler delete agentcom-discord"
