# lib/provenance.sh — tick provenance (launchd vs manual)
#
# Detect whether the current invocation is launchd-driven (RunAtLoad or
# StartInterval tick) or a manual run. launchd sets XPC_SERVICE_NAME in
# the inherited environment; manual shells do not. Result is exported so
# child log lines and the heartbeat.last.json summary tag correctly.

# Detect tick provenance: are we launchd-driven (RunAtLoad or StartInterval)
# or a manual invocation? If parent is launchd, XPC_SERVICE_NAME is set.
TICK_KIND="manual"
if [ -n "$XPC_SERVICE_NAME" ]; then
  TICK_KIND="launchd"
fi
export TICK_KIND