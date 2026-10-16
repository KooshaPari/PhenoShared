# lib/lock.sh — singleton tick lock with owner-liveness check
#
# Acquire a single-tick lock (mkdir on $LOCK_DIR/heartbeat.lock.d). If the
# lock is already held, identify the owner via $LOCK_DIR/heartbeat.lock.owner,
# probe its liveness with `kill -0`, and ONLY remove the lock if the owner
# is provably dead. Live owners are left alone and a skip is logged.
#
# Returns 0 if this caller now holds the lock; otherwise calls `exit 0`
# to short-circuit the tick (lock holders must not double-tick).

LOCK="$LOCK_DIR/heartbeat.lock"
LOCK_OWNER_FILE="$LOCK_DIR/heartbeat.lock.owner"

# Acquire singleton lock (one heartbeat tick at a time). Per rabbit 01:34Z:
# log skip not swallowed; verify lock owner liveness before considering a
# lock stale. Do NOT remove a lock whose owner is alive.
if ! mkdir "$LOCK.d" 2>/dev/null; then
  # Lock held. Try to identify owner.
  owner_pid=""
  owner_kind="unknown"
  if [ -f "$LOCK_OWNER_FILE" ]; then
    owner_pid=$(awk -F= '/^pid=/{print $2; exit}' "$LOCK_OWNER_FILE" 2>/dev/null || true)
    owner_kind=$(awk -F= '/^kind=/{print $2; exit}' "$LOCK_OWNER_FILE" 2>/dev/null || true)
  fi
  owner_alive="unknown"
  if [ -n "$owner_pid" ] && kill -0 "$owner_pid" 2>/dev/null; then
    owner_alive="true"
  elif [ -n "$owner_pid" ]; then
    owner_alive="false"
  fi
  skip_ts=$(date -u +%FT%TZ)
  skip_msg="WARN lock_skip ts=$skip_ts owner_pid=${owner_pid:-none} owner_kind=${owner_kind:-none} owner_alive=$owner_alive path=$LOCK.d"
  printf '%s [heartbeat] %s\n' "$skip_ts" "$skip_msg" | tee -a "$LOG_DIR/heartbeat.log" >> "$LOG_DIR/lock-events.log"
  # Per rabbit: do NOT remove a lock whose owner is alive. If owner is dead,
  # we may safely remove it (but record the removal).
  if [ "$owner_alive" = "false" ]; then
    printf '%s [heartbeat] WARN stale_lock_detected owner_pid=%s removed=true\n' "$skip_ts" "$owner_pid" | tee -a "$LOG_DIR/heartbeat.log" >> "$LOG_DIR/lock-events.log"
    rmdir "$LOCK.d" 2>/dev/null && rm -f "$LOCK_OWNER_FILE"
    if mkdir "$LOCK.d" 2>/dev/null; then
      printf 'pid=%s\nkind=%s\nacquired_at=%s\n' "$$" "stale_recovered" "$(date -u +%FT%TZ)" > "$LOCK_OWNER_FILE"
      trap 'rmdir "$LOCK.d" 2>/dev/null && rm -f "$LOCK_OWNER_FILE"' EXIT
    else
      exit 0
    fi
  else
    exit 0
  fi
else
  printf 'pid=%s\nkind=%s\nacquired_at=%s\n' "$$" "fresh" "$(date -u +%FT%TZ)" > "$LOCK_OWNER_FILE"
  trap 'rmdir "$LOCK.d" 2>/dev/null && rm -f "$LOCK_OWNER_FILE"' EXIT
fi