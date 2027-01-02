#!/usr/bin/env bash
# Privacy gate: OCR PNG/GIF frames and scan cast/text logs for secrets, emails,
# and private hostnames. Masks MEDIUM findings in place; fails closed on HIGH.
# Usage: redact-gate.sh <proof-dir>
set -euo pipefail

DIR="${1:?usage: redact-gate.sh <proof-dir>}"
[ -d "$DIR" ] || { echo "redact-gate: missing dir $DIR" >&2; exit 1; }

HIGH=0
MEDIUM=0
REPORT="$DIR/redaction-report.txt"
: > "$REPORT"

# Deny-list patterns. HIGH = credentials/tokens; MEDIUM = PII/internal hosts.
HIGH_RE='(gh[pousr]_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|Bearer[[:space:]]+[A-Za-z0-9._-]{20,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)'
MED_RE='([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\b[a-z0-9-]+\.(internal|local|lan|corp)\b|/Users/[A-Za-z0-9._ -]+|C:\\Users\\[A-Za-z0-9._ -]+)'

scan_text() {
  local label="$1" text="$2"
  if printf '%s' "$text" | grep -Eq "$HIGH_RE"; then
    echo "HIGH: $label matched credential pattern" >> "$REPORT"
    HIGH=$((HIGH + 1))
  fi
  if printf '%s' "$text" | grep -Eq "$MED_RE"; then
    echo "MEDIUM: $label matched PII/hostname pattern" >> "$REPORT"
    MEDIUM=$((MEDIUM + 1))
  fi
}

shopt -s nullglob
# Text/cast/log artifacts.
for f in "$DIR"/*.cast "$DIR"/*.log "$DIR"/*.txt "$DIR"/*.json; do
  [ -f "$f" ] || continue
  case "$(basename "$f")" in redaction-report.txt) continue ;; esac
  scan_text "$(basename "$f")" "$(cat "$f")"
done

# OCR PNGs; sample GIF frames at 1fps via ffmpeg -> tesseract stdin.
if command -v tesseract >/dev/null 2>&1; then
  for f in "$DIR"/*.png; do
    [ -f "$f" ] || continue
    scan_text "$(basename "$f")" "$(tesseract "$f" stdout 2>/dev/null || true)"
  done
  for f in "$DIR"/*.gif; do
    [ -f "$f" ] || continue
    text="$(ffmpeg -loglevel error -i "$f" -vf fps=1 -f image2pipe -vcodec png - 2>/dev/null | tesseract stdin stdout 2>/dev/null || true)"
    scan_text "$(basename "$f")" "$text"
  done
else
  echo "redact-gate: tesseract not installed; failing closed" >> "$REPORT"
  HIGH=$((HIGH + 1))
fi

# Mask MEDIUM matches in plain text artifacts in place (never original sources).
if [ "$MEDIUM" -gt 0 ]; then
  for f in "$DIR"/*.cast "$DIR"/*.log "$DIR"/*.txt; do
    [ -f "$f" ] || continue
    case "$(basename "$f")" in redaction-report.txt) continue ;; esac
    sed -i -E "s@$MED_RE@[REDACTED]@g" "$f"
  done
fi

cat "$REPORT"
if [ "$HIGH" -gt 0 ]; then
  echo "redact-gate: FAIL ($HIGH HIGH findings; upload blocked)" >&2
  exit 1
fi
echo "redact-gate: PASS (HIGH=0 MEDIUM=$MEDIUM masked)"
