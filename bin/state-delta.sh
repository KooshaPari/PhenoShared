#!/usr/bin/env bash
# state-delta.sh — one-line state delta, changes only, every 30 minutes.
#
# Prints ONLY what changed since the previous run. If nothing changed, it
# prints "no change". This is deliberately not a dashboard: the operator asked
# for a delta, and a repeated full state dump trains people to ignore it.
#
# State file: $JCODE_SCRATCH_DIR/state-delta.last
#
# Usage:
#   state-delta.sh          # print the delta since last run, and record it
#   state-delta.sh --now    # print current state without recording (peek)
set -uo pipefail

SCRATCH="${JCODE_SCRATCH_DIR:-$HOME/.jcode/scratch}"
STATE="$SCRATCH/state-delta.last"
mkdir -p "$SCRATCH" 2>/dev/null || true

# --- collect current state -------------------------------------------------
load1=$(uptime | sed 's/.*load averages: \([0-9.]*\).*/\1/')
disk=$(df -g /System/Volumes/Data 2>/dev/null | awk 'NR==2{print $4}')
procs=$(ps -Ax 2>/dev/null | wc -l | tr -d ' ')
rustc=$(ps -Ax 2>/dev/null | grep -c '[r]ustc')
cargo=$(ps -Ax 2>/dev/null | grep -c '[c]argo')
tick=$(grep tick_complete "$HOME/.config/herdr-watch/logs/heartbeat.launchd.out.log" 2>/dev/null | tail -1)
tick_ts=$(printf '%s' "$tick" | cut -c1-20)
tick_items=$(printf '%s' "$tick" | grep -o 'items_total=[0-9]*' | cut -d= -f2)
tick_err=$(printf '%s' "$tick" | grep -o 'errors=[0-9]*' | cut -d= -f2)
tick_dur=$(printf '%s' "$tick" | grep -o 'duration=[0-9]*s' | cut -d= -f2)
pc_ok=0
for i in 1 2 3; do
  c=$(timeout 8 curl -s -o /dev/null -w '%{http_code}' -m 6 http://127.0.0.1:3180/api/health 2>/dev/null)
  [ "$c" = "200" ] && pc_ok=$((pc_ok + 1))
done
sysmond=$(pgrep -x sysmond | head -1)
sys_state="none"
if [ -n "$sysmond" ]; then
  t1=$(ps -o time= -p "$sysmond" 2>/dev/null | tr -d ' ')
  sleep 6
  t2=$(ps -o time= -p "$sysmond" 2>/dev/null | tr -d ' ')
  [ "$t1" != "$t2" ] && sys_state="spinning" || sys_state="idle"
fi

CUR="load=$load1 disk=${disk}GiB procs=$procs rustc=$rustc cargo=$cargo tick=$tick_ts items=$tick_items err=$tick_err dur=$tick_dur paperclip=$pc_ok/3 sysmond=$sys_state"

if [ "${1:-}" = "--now" ]; then
  echo "STATE $CUR"
  exit 0
fi

PREV=""
[ -f "$STATE" ] && PREV=$(cat "$STATE" 2>/dev/null)

if [ -z "$PREV" ]; then
  echo "STATE $CUR"
  printf '%s' "$CUR" > "$STATE"
  exit 0
fi

if [ "$PREV" = "$CUR" ]; then
  echo "DELTA no change"
  exit 0
fi

# Field-by-field diff, changes only.
echo "DELTA"
old_kv="$PREV"; new_kv="$CUR"
for key in load disk procs rustc cargo tick items err dur paperclip sysmond; do
  o=$(printf '%s' "$old_kv" | tr ' ' '\n' | grep "^$key=" | head -1 | cut -d= -f2-)
  n=$(printf '%s' "$new_kv" | tr ' ' '\n' | grep "^$key=" | head -1 | cut -d= -f2-)
  if [ "$o" != "$n" ]; then
    printf '  %-10s %s -> %s\n' "$key" "${o:-none}" "${n:-none}"
  fi
done
printf '%s' "$CUR" > "$STATE"
