#!/usr/bin/env bash
# discord-send.sh — Sign and POST a Discord message via the agentcom-discord Worker.
#
# Usage:
#   ./discord-send.sh "Hello from VP-Eng"
#   ./discord-send.sh --content "Hello" --thread-name "tick-58"
#   echo "Hello" | ./discord-send.sh --stdin
#   ./discord-send.sh --content "Hello" --embed-color 0x00ff00 --embed-title "tick-58"
#
# Pre-conditions:
#   - ~/.config/agent-comms/bridge.env (mode 0600) with:
#       DISCORD_BRIDGE_URL=https://bridge.kooshapari.com/discord/send
#       DISCORD_BRIDGE_HMAC_SECRET=<32+ random chars>
#   - The secrets were delivered via vault link, NEVER paste them in chat.
#
# What this does:
#   1. Read bridge.env (refuses non-0600 perms, same guard as deploy.sh).
#   2. Build the JSON body from flags / stdin.
#   3. Sign with HMAC-SHA256 over the exact byte sequence we'll POST.
#   4. POST with X-Bridge-Signature: sha256=<hex>.
#   5. Print the Worker response (JSON, including discord_status).
#
# This is a CLI companion to the agentcom-discord Worker, not a daemon.
# Each herdr pane that wants to notify the operator runs this as needed.

set -euo pipefail

usage() {
  cat <<EOF
Usage: $(basename "$0") [flags]
  --content TEXT         message text
  --stdin                read message body from stdin (overrides --content)
  --thread-name NAME     optional thread name (Discord will create one)
  --username NAME        override webhook username
  --embed                add an embed (use with --embed-* flags)
  --embed-color HEX      embed color (e.g. 0x00ff00)
  --embed-title TEXT     embed title
  --embed-url URL        embed title URL
  --embed-desc TEXT      embed description
  --dry-run              print the signed request without sending
  -h, --help             show this help
EOF
  exit "${1:-0}"
}

# --- argument parsing (env check deferred so --help works without bridge.env) --

content=""
thread_name=""
username=""
st=0
for_embed=0
embed_color=""
embed_title=""
embed_url=""
embed_desc=""
dry_run=0

positional=()
while [ $# -gt 0 ]; do
  case "$1" in
    --content) content="$2"; shift 2 ;;
    --stdin) st=1; shift ;;
    --thread-name) thread_name="$2"; shift 2 ;;
    --username) username="$2"; shift 2 ;;
    --embed) for_embed=1; shift ;;
    --embed-color) embed_color="$2"; shift 2 ;;
    --embed-title) embed_title="$2"; shift 2 ;;
    --embed-url) embed_url="$2"; shift 2 ;;
    --embed-desc) embed_desc="$2"; shift 2 ;;
    --dry-run) dry_run=1; shift ;;
    -h|--help) usage 0 ;;
    --) shift; while [ $# -gt 0 ]; do positional+=("$1"); shift; done ;;
    -*) echo "ERROR: unknown flag: $1" >&2; usage 1 ;;
    *) positional+=("$1"); shift ;;
  esac
done

if [ $st -eq 1 ]; then
  content=$(cat)
fi
if [ -z "$content" ] && [ "${#positional[@]}" -gt 0 ]; then
  content="${positional[*]}"
fi
if [ -z "$content" ] && [ $for_embed -eq 0 ]; then
  echo "ERROR: no message content (use --content, --stdin, or a positional arg)" >&2
  usage 1
fi

# --- env (loaded only when actually needed) ----------------------------------

BRIDGE_ENV="${BRIDGE_ENV_FILE:-$HOME/.config/agent-comms/bridge.env}"
if [ ! -f "$BRIDGE_ENV" ]; then
  echo "ERROR: $BRIDGE_ENV not found" >&2
  echo "Create with:  touch $BRIDGE_ENV && chmod 600 $BRIDGE_ENV" >&2
  echo "Then add:    DISCORD_BRIDGE_URL=https://bridge.kooshapari.com/discord/send" >&2
  echo "             DISCORD_BRIDGE_HMAC_SECRET=<32+ random chars>" >&2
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
: "${DISCORD_BRIDGE_URL:?DISCORD_BRIDGE_URL must be set in $BRIDGE_ENV}"
: "${DISCORD_BRIDGE_HMAC_SECRET:?DISCORD_BRIDGE_HMAC_SECRET must be set in $BRIDGE_ENV}"

# --- build JSON body (use python for safe escaping) -------------------------

if ! command -v python3 >/dev/null 2>&1; then
  echo "ERROR: python3 is required to build the JSON body" >&2
  exit 1
fi

body=$(CONTENT="$content" THREAD_NAME="$thread_name" USERNAME="$username" \
       FOR_EMBED=$for_embed EMBED_COLOR="$embed_color" EMBED_TITLE="$embed_title" \
       EMBED_URL="$embed_url" EMBED_DESC="$embed_desc" \
       python3 -c '
import json, os, sys
out = {}
c = os.environ.get("CONTENT") or ""
if c: out["content"] = c
tn = os.environ.get("THREAD_NAME") or ""
if tn: out["thread_name"] = tn
un = os.environ.get("USERNAME") or ""
if un: out["username"] = un
if os.environ.get("FOR_EMBED") == "1":
    e = {}
    col = os.environ.get("EMBED_COLOR") or ""
    if col: e["color"] = int(col, 16) if col.startswith("0x") else int(col, 16)
    et = os.environ.get("EMBED_TITLE") or ""
    if et: e["title"] = et
    eu = os.environ.get("EMBED_URL") or ""
    if eu: e["url"] = eu
    ed = os.environ.get("EMBED_DESC") or ""
    if ed: e["description"] = ed
    if e: out["embeds"] = [e]
sys.stdout.write(json.dumps(out, ensure_ascii=False))
')

# --- sign body --------------------------------------------------------------

# Bytes are passed verbatim to HMAC. We use openssl for the HMAC.
hex_sig=$(printf '%s' "$body" | openssl dgst -sha256 -hmac "$DISCORD_BRIDGE_HMAC_SECRET" -binary | xxd -p -c 256)
signature="sha256=$hex_sig"

# --- send or dry-run -------------------------------------------------------

if [ $dry_run -eq 1 ]; then
  printf 'POST %s\n' "$DISCORD_BRIDGE_URL"
  printf 'X-Bridge-Signature: %s\n' "$signature"
  printf 'Content-Type: application/json\n'
  printf '\n%s\n' "$body"
  exit 0
fi

http_code=$(curl -sS -o /tmp/discord-send-resp.json -w '%{http_code}' \
  -X POST "$DISCORD_BRIDGE_URL" \
  -H "Content-Type: application/json" \
  -H "X-Bridge-Signature: $signature" \
  --data-binary "$body")

cat /tmp/discord-send-resp.json
echo ""
echo "HTTP $http_code"
rm -f /tmp/discord-send-resp.json
exit $(( http_code >= 400 ? 1 : 0 ))
