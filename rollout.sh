#!/usr/bin/env bash
# rollout.sh - push this kit to the fleet hosts and run install.sh there.
#
# Transport is `hc exec` (the same channel `hc machine add` created), so no ssh keys or scp are needed.
# Hosts that are asleep are polled; the script exits once every host succeeded or attempts run out.
#
# Usage: ./rollout.sh [--attempts N] [--sleep SECONDS] [--hosts mac,nixos]
set -uo pipefail

KIT_DIR="$(cd "$(dirname "$0")" && pwd)"
ATTEMPTS=8
SLEEP=300
HOSTS="mac,nixos"
for arg in "$@"; do
  case "$arg" in
    --attempts=*) ATTEMPTS="${arg#*=}" ;;
    --sleep=*)    SLEEP="${arg#*=}" ;;
    --hosts=*)    HOSTS="${arg#*=}" ;;
  esac
done

log() { printf '%s %s\n' "$(date +%H:%M:%S)" "$*"; }

reachable() { hc exec --on "$1" --timeout 15 "uname -s" >/dev/null 2>&1; }

push_kit() {
  local host="$1"
  log "packing kit for $host"
  tar -czf /tmp/herdr-fleet-kit.tgz -C "$(dirname "$KIT_DIR")" "$(basename "$KIT_DIR")" || return 1
  log "streaming kit to $host"
  hc exec --on "$host" --timeout 120 -i "mkdir -p \$HOME && tar -xzf - -C \$HOME" < /tmp/herdr-fleet-kit.tgz || return 1
}

install_on() {
  local host="$1"
  local flags="--tui-only"
  [ "$host" = "mac" ] && flags="--with-app"
  log "installing on $host ($flags)"
  # install, then verify: a non-zero verify means the host is not actually ready, so the host stays pending.
  hc exec --on "$host" --timeout 900 "cd \$HOME/$(basename "$KIT_DIR") && bash install.sh $flags && bash verify.sh" || return 1
}

declare -A DONE
for attempt in $(seq 1 "$ATTEMPTS"); do
  remaining=0
  IFS=',' read -ra list <<< "$HOSTS"
  for h in "${list[@]}"; do
    [ "${DONE[$h]:-0}" = "1" ] && continue
    if ! reachable "$h"; then
      log "$h unreachable (attempt $attempt/$ATTEMPTS)"
      remaining=$((remaining+1))
      continue
    fi
    if push_kit "$h" && install_on "$h"; then
      log "$h OK"
      DONE[$h]=1
    else
      log "$h FAILED (see output above)"
      remaining=$((remaining+1))
    fi
  done
  [ "$remaining" -eq 0 ] && { log "all hosts done"; exit 0; }
  [ "$attempt" -lt "$ATTEMPTS" ] && { log "sleeping ${SLEEP}s"; sleep "$SLEEP"; }
done

log "gave up with unreachable hosts:"
for h in "${!DONE[@]}"; do :; done
IFS=',' read -ra list <<< "$HOSTS"
for h in "${list[@]}"; do
  [ "${DONE[$h]:-0}" = "1" ] || log "  pending: $h"
done
exit 3
