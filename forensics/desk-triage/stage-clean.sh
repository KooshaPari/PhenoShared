#!/bin/bash
L=/root/stage-clean.log
: > "$L"
used() { df -BG / | tail -1 | awk '{print $3}' | tr -d 'G'; }
log() { echo "$(date +%H:%M:%S) $*" >> "$L"; }
log "START used=$(used)G"
TARGET=180

stage() {
  local name="$1"; shift
  [ "$(used)" -le "$TARGET" ] && { log "TARGET MET ($(used)G) - skipping rest"; return 1; }
  log "== $name =="
  for p in "$@"; do
    [ -e "$p" ] || { log "  skip (absent) $p"; continue; }
    log "  removing $p"
    rm -rf "$p" 2>>"$L"
    log "  -> used=$(used)G"
  done
  return 0
}

# 1. build outputs
stage "targets/node_modules" \
  /home/kooshapari/herdr-pr8-validation-0dcf4eb/target \
  /home/kooshapari/builds/jcode-mode/target \
  /home/kcode-run/kcode-check/target \
  /root/tracera-fw/target /root/jcode/target /root/tracera-1166/target \
  /root/phinbox-qualification-a8b41cae/target /root/builds/wt-kcode-macbuild/target \
  /root/builds/cov-ac3cbe4d/target /root/builds/wt-kcode-pr173/target \
  /root/builds/jcode-provider-identity/target

# 2. disposable srv
stage "omni-test" /srv/omni-test

# 3. agent homes
stage "kcode-run" /home/kcode-run
stage "kcode-run2" /home/kcode-run2
stage "ghrunner" /home/ghrunner
stage "tracera-run" /home/tracera-run

# 4. heavy toolchains/caches in main home
stage "models+mambaforge+rustup" \
  /home/kooshapari/models /home/kooshapari/mambaforge /home/kooshapari/.rustup

log "FINAL used=$(used)G"
echo DONE >> "$L"
