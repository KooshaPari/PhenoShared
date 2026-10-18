# lib/plane_digest.sh — hourly per-plane evidence-cell digest
#
# Appends ONE `plane_digest` line per hour to $LOG_DIR/heartbeat.log, derived
# from the existing 600s heartbeat. There is deliberately NO hourly launchd
# job (spec §0.4: `rg -i 'hourly|3600|StartCalendarInterval'` over
# harness-ops/ returns zero hits) — the digest fires from the last heartbeat of
# each clock hour and is idempotent within that hour via a marker file.
#
# Evidence-cell contract (`etc/planes/<plane>.json`):
#   - lanes_total is a LIVE `herdr api snapshot` census. NEVER hardcoded, never
#     inferred from an item file or a previous digest. A pane that vanished
#     leaves the denominator; that is the whole point (Session B found
#     "24 visible task agents" unreproducible against a live 30-pane census).
#   - The four dimensions NEVER collapse: Implementation / Usability /
#     Validation / Assurance are counted separately.
#   - Counts are COUNTS. A percentage is a fabrication here, and a `0` for an
#     unmeasured quantity is a fabricated measurement, so unknowns render `?`.
#   - Every non-`?` cell carries its source in $PLANE_EVIDENCE_REFS as
#     `dim=CELL@source`.
#
# Ordering note: this module must be sourced AFTER lib/herdr_api.sh (it reuses
# the snapshot already loaded in the parent shell) and AFTER lib/summary.sh
# (it reads heartbeat.last.json for the degraded/stale verdict).

# Idempotency marker for the current clock hour. Returns 0 when this hour's
# digest has ALREADY been emitted, so the caller can skip without writing.
plane_digest_hour_emitted() {
  local marker="$STATE_DIR/plane_digest_last_hour"
  local hour; hour=$(date -u +%Y%m%dT%H)
  if [ -f "$marker" ] && [ "$(cat "$marker" 2>/dev/null)" = "$hour" ]; then
    return 0
  fi
  return 1
}

# Stamp the emitted hour AFTER a successful line write.
_plane_digest_stamp_hour() {
  local marker="$STATE_DIR/plane_digest_last_hour"
  local hour; hour=$(date -u +%Y%m%dT%H)
  printf '%s' "$hour" > "$marker.tmp" && mv "$marker.tmp" "$marker"
}

# Build the digest payload. Prints a single JSON object on stdout; the caller
# renders the log line from it. Every field carries either an int (measured) or
# the literal "?" (unknown). NOTHING here can raise into the caller: the whole
# body runs under `set -uo pipefail` with no unbound reads, and the caller
# wraps this in a subshell with `|| true` semantics anyway.
plane_digest_build() {
  local plane_cfg="$1"
  [ -f "$plane_cfg" ] || { echo '{}'; return 1; }

  # Expose the census + item-dir context the python builder reads from env.
  # HERDR_UP / HERDR_SNAPSHOT are the PARENT-shell values from the live tick
  # (lib/herdr_api.sh); we forward them so the digest uses THIS tick's
  # snapshot rather than paying for a second `herdr api snapshot`.
  export PLANE_CFG="$plane_cfg"
  export PLANE_ITEM_DIR="$ITEM_DIR"
  export PLANE_LOG_DIR="$LOG_DIR"
  export PLANE_STATE_DIR="$STATE_DIR"
  export PLANE_HERDR_UP="${HERDR_UP:-false}"
  export PLANE_HERDR_SNAPSHOT="${HERDR_SNAPSHOT:-}"
  export PLANE_NOW="$(date -u +%s)"
  export PLANE_TS="$(date -u +%FT%TZ)"
  export PLANE_TICK_KIND="${TICK_KIND:-manual}"
  export PLANE_GH_TIMEOUT="${PLANE_GH_TIMEOUT:-20}"

  python3 "$LIB_DIR/plane_digest_build.py"
}

# Render the payload as the canonical one-line digest and append it via the
# project's own `log()` so the format matches every other heartbeat line
# (env.sh:44-46). Prints the emitted line on stdout.
plane_digest_emit() {
  local payload="$1"
  local line
  line=$(printf '%s' "$payload" | python3 "$LIB_DIR/plane_digest_render.py") || {
    echo "plane_digest render failed; no line emitted" >&2
    return 1
  }
  [ -n "$line" ] || { echo "plane_digest render produced empty line" >&2; return 1; }
  # log() appends to heartbeat.log AND tees to stdout with the same
  # `<ts> [heartbeat] ` prefix, so pass the body only.
  log "plane_digest $line"
  _plane_digest_stamp_hour
  return 0
}

# Acquire the digest singleton lock, mirroring lock.sh's proven shape: the
# lock is an EMPTY directory and the owner record lives BESIDE it. Writing an
# owner file INSIDE the lock dir would make `rmdir` fail on release and wedge
# the lock forever -- a real bug caught during validation.
#
# Unlike lock.sh this never removes a lock whose owner is provably alive; a
# stale lock from a killed process IS recovered, because a digest that can
# never run again is a silent reporting outage.
_plane_digest_lock() {
  local dlock="$LOCK_DIR/plane_digest.lock.d"
  local owner_file="$LOCK_DIR/plane_digest.lock.owner"
  if mkdir "$dlock" 2>/dev/null; then
    printf 'pid=%s\nkind=plane_digest\nacquired_at=%s\n' "$$" "$(date -u +%FT%TZ)" > "$owner_file"
    printf '%s' "$dlock"
    return 0
  fi
  local owner_pid; owner_pid=$(awk -F= '/^pid=/{print $2; exit}' "$owner_file" 2>/dev/null || echo "")
  if [ -n "$owner_pid" ] && kill -0 "$owner_pid" 2>/dev/null; then
    return 1  # owner alive: leave the lock alone
  fi
  log "plane_digest_lock_stale owner_pid=${owner_pid:-none} recovered=true"
  rmdir "$dlock" 2>/dev/null && rm -f "$owner_file"
  if mkdir "$dlock" 2>/dev/null; then
    printf 'pid=%s\nkind=plane_digest\nacquired_at=%s\n' "$$" "$(date -u +%FT%TZ)" > "$owner_file"
    printf '%s' "$dlock"
    return 0
  fi
  return 1
}

_plane_digest_unlock() {
  rm -f "$LOCK_DIR/plane_digest.lock.owner"
  rmdir "$LOCK_DIR/plane_digest.lock.d" 2>/dev/null
  return 0
}

# Record a build failure as a machine-readable payload. Encoded with a real
# JSON encoder rather than string interpolation: the error text routinely
# contains double quotes and backslashes (python tracebacks do), and
# interpolating those raw produced a state file that would not parse -- found
# by injecting a failure during validation.
_plane_digest_write_failure() {
  local detail="${1:-build_failed}"
  {
    printf '{"ts":"%s","plane":"access-comms","failed":true,"error":' "$(date -u +%FT%TZ)"
    printf '%s' "$detail" | python3 -c 'import json,sys; sys.stdout.write(json.dumps(sys.stdin.read()))'
    printf '}\n'
  } > "$STATE_DIR/plane_digest.last.json.tmp" 2>/dev/null || return 0
  # Validate before the atomic publish, exactly like summary.sh does.
  python3 -c "import json,sys; json.load(open(sys.argv[1]))" "$STATE_DIR/plane_digest.last.json.tmp" 2>/dev/null \
    || { log "plane_digest_error plane=access-comms stage=failure_record detail=invalid_json"; return 0; }
  mv "$STATE_DIR/plane_digest.last.json.tmp" "$STATE_DIR/plane_digest.last.json" 2>/dev/null
  return 0
}

# Public entrypoint. Idempotent within the clock hour; never throws.
# A digest failure is recorded to the state dir and SWALLOWED so a broken
# digest can never stop the heartbeat (hard requirement).
plane_digest_maybe_emit() {
  local plane_cfg="${1:-$REPO_DIR/etc/planes/access-comms.json}"
  local payload err dlock
  if plane_digest_hour_emitted; then
    return 0
  fi
  # Own singleton lock. The heartbeat tick holds a DIFFERENT lock
  # (heartbeat.lock.d), so this does not contend with a live tick; it only
  # prevents two concurrent digests from double-writing the hour.
  dlock=$(_plane_digest_lock) || {
    log "plane_digest_skip plane=access-comms reason=digest_lock_held"
    return 0
  }
  # Re-check under the lock: another digest may have won the race.
  if plane_digest_hour_emitted; then
    _plane_digest_unlock
    return 0
  fi
  if ! payload=$(plane_digest_build "$plane_cfg" 2>"$STATE_DIR/plane_digest.err"); then
    err=$(cat "$STATE_DIR/plane_digest.err" 2>/dev/null | tail -3 | tr '\n' ';')
    _plane_digest_write_failure "$err"
    log "plane_digest_error plane=access-comms stage=build detail=${err:-unknown}"
    _plane_digest_unlock
    return 0
  fi
  if ! plane_digest_emit "$payload"; then
    log "plane_digest_error plane=access-comms stage=emit detail=render_failed"
    _plane_digest_unlock
    return 0
  fi
  # Machine-readable mirror, same tmp-validate-mv discipline as summary.sh.
  printf '%s\n' "$payload" > "$STATE_DIR/plane_digest.last.json.tmp" 2>/dev/null \
    && python3 -c "import json,sys; json.load(open(sys.argv[1]))" "$STATE_DIR/plane_digest.last.json.tmp" 2>/dev/null \
    && mv "$STATE_DIR/plane_digest.last.json.tmp" "$STATE_DIR/plane_digest.last.json" 2>/dev/null
  _plane_digest_unlock
  return 0
}