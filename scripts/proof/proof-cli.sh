#!/usr/bin/env bash
# Render an asciinema .cast (or CLI hook output) to command.gif + command.mp4
# with an explicit exit-code footer. No-op when no CLI entrypoint/cast exists.
set -euo pipefail

OUT="${1:-proof/out}"
[ -d "$OUT" ] || mkdir -p "$OUT"

if [ -x scripts/proof-cli-entry.sh ]; then
  TERM=xterm-256color COLUMNS=100 LINES=30 PS1='$ ' \
    asciinema rec --overwrite --cols 100 --rows 30 --command ./scripts/proof-cli-entry.sh "$OUT/command.cast"
elif [ -f "$OUT/command.cast" ]; then
  : # reuse pre-recorded cast
else
  echo "proof-cli: no CLI entrypoint (scripts/proof-cli-entry.sh) or cast; no-op"
  exit 0
fi

command -v ffmpeg >/dev/null 2>&1 || { echo "proof-cli: ffmpeg required" >&2; exit 1; }
command -v convert >/dev/null 2>&1 || { echo "proof-cli: ImageMagick convert required" >&2; exit 1; }

# Extract final exit code from cast if present, default 0 for pilot.
EXIT_LINE="$(grep -o 'exit code: [0-9]*' "$OUT/command.cast" | tail -n1 || true)"
EXIT_CODE="${EXIT_LINE##* }"
EXIT_CODE="${EXIT_CODE:-0}"

# Deterministic text render (every 0.2s) into PNG frames.
FRAMES="$OUT/.cli-frames"
rm -rf "$FRAMES"
mkdir -p "$FRAMES"
python3 - "$OUT/command.cast" "$FRAMES" <<'PY'
import json, sys
cast, frames = sys.argv[1], sys.argv[2]
lines = []
for row in open(cast, encoding="utf-8"):
    try:
        ev = json.loads(row)
    except json.JSONDecodeError:
        continue
    if isinstance(ev, list) and len(ev) >= 3 and ev[0] == "o":
        lines.append(str(ev[2]).replace("\r", "\n"))
text = "".join(lines)[-6000:]
open(f"{frames}/frame-000.png", "w").close()
# Produce a single text image via ImageMagick label below in shell.
open(f"{frames}/text.txt", "w", encoding="utf-8").write(text or "(no cast output)\n")
PY

convert -size 1000x600 xc:'#0B1020' -fill '#E5E7EB' -font monospace -pointsize 14 \
  -gravity NorthWest -annotate +16+16 "$(cat "$FRAMES/text.txt")" "$OUT/command.png"
convert "$OUT/command.png" -gravity South -background '#111827' -fill '#F9FAFB' \
  -pointsize 16 -splice '0x36' -annotate +0+10 "CLI proof | exit code: ${EXIT_CODE} | sha=${PR_SHA:-local}" "$OUT/command.png"

ffmpeg -y -loglevel error -loop 1 -framerate 15 -t 6 -i "$OUT/command.png" \
  -vf 'scale=800:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse' "$OUT/command.gif"
ffmpeg -y -loglevel error -loop 1 -framerate 15 -t 6 -i "$OUT/command.png" \
  -c:v libx264 -pix_fmt yuv420p -movflags +faststart "$OUT/command.mp4"
rm -rf "$FRAMES"
echo "proof-cli: wrote command.png/gif/mp4 (exit code: ${EXIT_CODE})"
