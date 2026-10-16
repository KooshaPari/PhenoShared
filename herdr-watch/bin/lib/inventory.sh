# lib/inventory.sh — per-item inventory helpers
#
# Helpers that resolve inventory details for a tick item:
#  - parent_pane_for:        walk the 3 group configs to find a member's parent pane
#  - scan_authorized_tasks:  find ~/.jcode/scratch/herdr-watch/ files referencing a pane
#  - write_state:            atomic per-item JSON writer (tmp + rename)

# Look up parent pane id for a given pane_id by reading all 3 group configs.
parent_pane_for() {
  local pid="$1"
  for g in exec staffswe engineers; do
    local cfg="$CONFIG_DIR/$g.json"
    [ -f "$cfg" ] || continue
    local parent
    parent=$(python3 -c "
import json
d=json.load(open('$cfg'))
for m in d.get('members',[]):
    if m.get('pane_id')=='$pid' and m.get('parent'):
        print(m.get('parent'))
        sys.exit(0)" 2>/dev/null)
    [ -n "$parent" ] && { echo "$parent"; return; }
  done
}

# Scan ~/.jcode/scratch/herdr-watch/ for authorized task files referencing a
# given pane id. Returns "task_id:source_path" lines.
scan_authorized_tasks() {
  local pid="$1"
  local dir="${HERDR_WATCH_AUTH_SCAN_DIR:-$HOME/.jcode/scratch/herdr-watch}"
  [ -d "$dir" ] || { echo ""; return; }
  grep -rlE "$pid" "$dir" 2>/dev/null | head -5 | while read -r f; do
    echo "${f##*/}:$f"
  done
}

# Write per-item state atomically (tmp + rename)
write_state() {
  local id="$1" content="$2"
  local tmp="$ITEM_DIR/$id.json.tmp"
  printf '%s\n' "$content" > "$tmp"
  mv "$tmp" "$ITEM_DIR/$id.json"
}