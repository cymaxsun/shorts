#!/usr/bin/env bash
# Watchmaker's Bench: EEVEE set + 2D StickActor card.
#
#   render.sh playblast                     360x640 @ 15 fps draft  -> out/blender-workbench/eevee-playblast.mp4
#   render.sh master [--high] [--samples N] 1080x1920 @ 30 fps     -> public/blender-workbench/eevee-render.mp4
#
# Split a master across machines (macOS, Linux, or Windows Git Bash; same Blender 5.3 everywhere):
#   mac:  render.sh master --png --frames 1-120             # also draws the card PNGs
#   pc:   render.sh master --png --frames 121-240           # draws its own cards (or copy card/ and add --skip-cards)
#   copy the pc's out/blender-workbench/frames/*.png into the mac's folder, then:
#   mac:  render.sh merge                                    # PNG frames -> eevee-render.mp4
# then finish as usual: npx remotion render src/index.tsx BlenderEeveeWorkbench out/blender-workbench/eevee-demo.mp4
set -euo pipefail
MODE="${1:-playblast}"
shift || true
EXTRA=("$@")
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
SCRIPT="$ROOT/src/videos/blender-workbench/render_eevee.py"
CARD_DIR="$ROOT/public/blender-workbench/card"
cd "$ROOT"

# Blender: $BLENDER, else `blender` on PATH, else the usual macOS / Windows install paths.
if [ -z "${BLENDER:-}" ]; then
  for c in "$(command -v blender || true)" /opt/homebrew/bin/blender /Applications/Blender.app/Contents/MacOS/Blender \
           "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; do
    if [ -n "$c" ] && [ -x "$c" ]; then BLENDER="$c"; break; fi
  done
fi
[ -n "${BLENDER:-}" ] || { echo "Blender 5.3 not found: set BLENDER=/path/to/blender" >&2; exit 1; }
has() { local f; for f in "${EXTRA[@]:-}"; do [ "$f" = "$1" ] && return 0; done; return 1; }

if [ "$MODE" = "merge" ]; then
  "$BLENDER" --background --python "$SCRIPT" -- --merge 2>&1 | grep -E "MERGE_DONE|missing|Error|Traceback"
  exit 0
fi

# 1. Camera + per-frame card pose track (hand/feet projected through the Blender camera).
"$BLENDER" --background --python "$SCRIPT" -- --plan 2>&1 | grep -E "TRACK_WRITTEN|Error|Traceback" || true

# 2. Draw the 2D character frames with the shared stick2d renderer (alpha PNGs). Deterministic, so any machine
#    can draw them; --skip-cards reuses a card/ folder copied from another machine.
if ! has --skip-cards; then
  rm -rf "$CARD_DIR" && mkdir -p "$CARD_DIR"
  npx remotion render src/index.tsx BlenderWorkbenchCard "$CARD_DIR" --sequence --image-format=png --log=error
  i=1
  for f in $(ls "$CARD_DIR"/*.png | sort); do
    mv "$f" "$CARD_DIR/$(printf 'card_%04d.png' "$i")"
    i=$((i + 1))
  done
fi

# 3. EEVEE render of the set with the card in it (--skip-cards is ours, not Blender's).
ARGS=("--$MODE")
for f in "${EXTRA[@]:-}"; do [ -n "$f" ] && [ "$f" != "--skip-cards" ] && ARGS+=("$f"); done
"$BLENDER" --background --python "$SCRIPT" -- "${ARGS[@]}" 2>&1 | grep -E "RENDER_ARGS|RENDER_DONE|Error|Traceback"
