#!/usr/bin/env bash
# Paperclip health probe.
#
# Why this exists: Paperclip ran for five days, answered /health, and was still
# effectively broken -- health replies took 1.4-3.5s and DB-backed routes timed
# out at 6s. Nothing noticed, because "the process is up" and "/health returns
# 200" both stayed true the whole time. A restart took health to ~0.02s.
#
# A 200 is therefore not the signal. LATENCY is. This probe fails when health is
# slower than the threshold, which is the state that precedes user-visible
# breakage.
#
# Read-only by default. --restart additionally restarts the service when the
# probe fails; that is OFF unless asked, because restarting a live service is a
# judgement call, not a default.
#
#   ./scripts/paperclip-health.sh              # probe, exit 1 if unhealthy
#   ./scripts/paperclip-health.sh --restart    # probe, and restart on failure
#
# Exit: 0 healthy, 1 unhealthy.

set -uo pipefail

URL="${PAPERCLIP_URL:-http://127.0.0.1:3180}"
LABEL="${PAPERCLIP_LABEL:-ing.paperclip.paperclipai}"
# 2.0s: comfortably above the ~0.02-0.4s a healthy instance shows, and well
# below the multi-second state where DB routes start timing out.
THRESHOLD="${PAPERCLIP_HEALTH_THRESHOLD:-2.0}"
LOG="${PAPERCLIP_HEALTH_LOG:-$HOME/.config/agent-comms/paperclip-health.log}"

DO_RESTART=0
[ "${1:-}" = "--restart" ] && DO_RESTART=1

mkdir -p "$(dirname "$LOG")"
log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >> "$LOG"; }

read -r code secs < <(curl -s -o /dev/null -w '%{http_code} %{time_total}' --max-time 10 "$URL/health" 2>/dev/null)
code="${code:-000}"
secs="${secs:-0}"

if [ "$code" != "200" ]; then
  msg="unhealthy: health HTTP $code after ${secs}s"
  echo "$msg"; log "$msg"
  healthy=0
elif awk -v s="$secs" -v t="$THRESHOLD" 'BEGIN{exit !(s<=t)}'; then
  msg="healthy: 200 in ${secs}s (threshold ${THRESHOLD}s)"
  echo "$msg"; log "$msg"
  healthy=1
else
  msg="degraded: 200 but ${secs}s exceeds ${THRESHOLD}s; DB-backed routes likely time out"
  echo "$msg"; log "$msg"
  healthy=0
fi

if [ "$healthy" = "0" ] && [ "$DO_RESTART" = "1" ]; then
  if launchctl list 2>/dev/null | grep -q "$LABEL"; then
    echo "restarting $LABEL"
    log "restarting $LABEL"
    launchctl kickstart -k "gui/$(id -u)/$LABEL" || { log "restart FAILED"; exit 1; }
    # Paperclip took ~115s to listen again on this host, so do not sample early.
    for _ in $(seq 1 30); do
      sleep 5
      c=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$URL/health" 2>/dev/null)
      [ "$c" = "200" ] && { echo "recovered: 200"; log "recovered: 200"; exit 0; }
    done
    echo "did NOT recover within 150s"; log "did NOT recover within 150s"
    exit 1
  fi
  echo "label $LABEL not loaded; cannot restart"
  exit 1
fi

[ "$healthy" = "1" ] && exit 0
exit 1
