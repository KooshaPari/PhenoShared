#!/usr/bin/env bash
# Uniform footer bar + callout overlay for proof frames, plus palette-based GIF.
# Usage: annotate.sh <proof-dir> [label] [sha]
set -euo pipefail

DIR="${1:?usage: annotate.sh <proof-dir> [label] [sha]}"
LABEL="${2:-AFTER}"
SHA="${3:-${PR_SHA:-local}}"
[ -d "$DIR" ] || { echo "annotate: missing dir $DIR" >&2; exit 1; }

command -v convert >/dev/null 2>&1 || { echo "annotate: ImageMagick convert required" >&2; exit 1; }
command -v ffmpeg >/dev/null 2>&1 || { echo "annotate: ffmpeg required" >&2; exit 1; }

footer() {
  local src="$1" dst="$2" note="${3:-}"
  [ -f "$src" ] || return 0
  local w h
  w=$(identify -format '%w' "$src"[0] 2>/dev/null || echo 1000)
  h=$(identify -format '%h' "$src"[0] 2>/dev/null || echo 600)
  local text="${LABEL} | ${note:-PR proof} | sha=${SHA:0:12}"
  convert "$src"[0] -gravity South -background '#111827' -fill '#F9FAFB' \
    -pointsize 16 -splice "0x36" -annotate +0+10 "$text" "$dst"
}

shopt -s nullglob
for f in "$DIR"/*.png; do
  case "$(basename "$f")" in
    *.annotated.png) continue ;;
  esac
  footer "$f" "${f%.png}.annotated.png" "$(basename "$f")"
  mv "${f%.png}.annotated.png" "$f"
done

# GIF assembly: cap ~10s, 800px wide, 15fps, palettegen/paletteuse.
for raw in "$DIR"/*.webm "$DIR"/raw-*.gif; do
  [ -f "$raw" ] || continue
  base="$(basename "$raw")"
  base="${base%.*}"
  out="$DIR/${base%.raw}.gif"
  palette="$DIR/.palette.png"
  ffmpeg -y -loglevel error -i "$raw" -t 10 \
    -vf "fps=15,scale=800:-1:flags=lanczos,palettegen" "$palette"
  ffmpeg -y -loglevel error -i "$raw" -i "$palette" -t 10 \
    -lavfi "fps=15,scale=800:-1:flags=lanczos[x];[x][1:v]paletteuse" "$out"
  rm -f "$palette"
done

# Transcode WebM to universally playable MP4 (yuv420p).
for webm in "$DIR"/*.webm; do
  [ -f "$webm" ] || continue
  ffmpeg -y -loglevel error -i "$webm" -c:v libx264 -pix_fmt yuv420p -movflags +faststart "${webm%.webm}.mp4"
done

echo "annotate: processed $DIR"
