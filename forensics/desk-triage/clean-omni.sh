#!/bin/bash
D=/var/lib/containers/storage/volumes/omniroute-data/_data
L=/root/clean-omni.log
: > "$L"
df -h / | tail -1 | sed 's/^/BEFORE /' >> "$L"

# safety: live DB must exist
if [ ! -f "$D/storage.sqlite" ]; then echo "ABORT: live storage.sqlite missing" >> "$L"; exit 1; fi
echo "live DB present: $(ls -lh "$D/storage.sqlite" | awk '{print $5}')" >> "$L"

# 1. stale named copies (never touch storage.sqlite / -wal / -shm)
echo "== stale named copies ==" >> "$L"
for f in "$D"/storage.sqlite.wedged-* "$D"/storage.sqlite.migrated-v3851-attempt2-* "$D"/storage.sqlite.v3851-promoted-* "$D"/storage.sqlite.probe-failed-*; do
  [ -e "$f" ] || continue
  echo "DEL $(basename "$f") $(du -m "$f" | cut -f1)MB" >> "$L"
  rm -f "$f"
done

# 2. db_backups: keep the single newest, delete the rest
echo "== db_backups (keep newest) ==" >> "$L"
KEEP=$(ls -1t "$D"/db_backups/*.sqlite 2>/dev/null | head -1)
echo "KEEP $(basename "${KEEP:-none}")" >> "$L"
for f in "$D"/db_backups/*.sqlite; do
  [ -e "$f" ] || continue
  [ "$f" = "$KEEP" ] && continue
  echo "DEL $(basename "$f")" >> "$L"
  rm -f "$f"
done

df -h / | tail -1 | sed 's/^/AFTER  /' >> "$L"
echo DONE >> "$L"
