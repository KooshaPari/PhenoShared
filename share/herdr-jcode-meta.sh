#!/bin/sh
# herdr-jcode-meta.sh - display-only metadata bridge from jcode to Herdr.
# Never reports lifecycle state; jcode's own reporter owns that.
# Gates on the Herdr env so it no-ops outside a Herdr pane.
set -u

[ "${HERDR_ENV:-}" = "1" ] || exit 0
[ -n "${HERDR_SOCKET_PATH:-}" ] || exit 0
[ -n "${HERDR_PANE_ID:-}" ] || exit 0
[ "${JCODE_HOOKS_DISABLED:-}" = "1" ] && exit 0

herdr="${HERDR_BIN_PATH:-herdr}"
pane="$HERDR_PANE_ID"
seq=$(( $(date +%s) * 1000000 ))

case "${JCODE_HOOK_EVENT:-}" in
  turn_start|pre_tool)       state=working ;;
  turn_end)                  if [ "${JCODE_HOOK_STATUS:-}" = "error" ]; then state=blocked; else state=idle; fi ;;
  session_start|session_end) state=idle ;;
  *) exit 0 ;;
esac

"$herdr" pane report-metadata "$pane" \
  --source user:jcode-meta --agent jcode --seq "$seq" \
  --token "model=${JCODE_HOOK_MODEL:-jcode}" \
  --token "repo=$(basename "${JCODE_HOOK_CWD:-.}")" \
  --ttl-ms 3600000 >/dev/null 2>&1

[ "${JCODE_HERDR_HOOK_REPORT:-0}" = "1" ] || exit 0

set -- pane report-agent "$pane" \
  --source jcode-hook --agent jcode --state "$state" --seq "$seq"
[ -n "${JCODE_HOOK_SESSION_ID:-}" ] && set -- "$@" --agent-session-id "$JCODE_HOOK_SESSION_ID"
[ "$state" = "blocked" ] && set -- "$@" --message "jcode turn failed"
"$herdr" "$@" >/dev/null 2>&1

exit 0
