#!/usr/bin/env bash
# Upside-Down Cryo Pod: Blender EEVEE facility + 2D StickActor cards, finished in Remotion.
#
#   render.sh playblast                       360x640 @ 15 fps draft -> out/upside-down-cryo-pod/playblast.mp4
#   render.sh master [--samples N] [--high]   1080x1920 @ 30 fps     -> public/upside-down-cryo-pod/eevee-render.mp4
#   render.sh still 45 440 1035 [--res 540x960]   single frames (0-based) -> out/upside-down-cryo-pod/eevee-stills/
#   render.sh merge                           PNG ranges (--png --frames A-B on any machine) -> eevee-render.mp4
# Add --skip-cards to reuse the card/screen PNGs already in public/upside-down-cryo-pod/{cards,screens}.
# Then finish: npx remotion render src/index.tsx UpsideDownCryoPod out/upside-down-cryo-pod/upside-down-cryo-pod.mp4
set -euo pipefail
MODE="${1:-playblast}"
shift || true
EXTRA=("$@")
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
DIR="$ROOT/src/videos/upside-down-cryo-pod"
PUB="$ROOT/public/upside-down-cryo-pod"
SCRIPT="$DIR/render_eevee.py"
cd "$ROOT"

if [ -z "${BLENDER:-}" ]; then
  for c in "$(command -v blender || true)" /opt/homebrew/bin/blender /Applications/Blender.app/Contents/MacOS/Blender \
           "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"; do
    if [ -n "$c" ] && [ -x "$c" ]; then BLENDER="$c"; break; fi
  done
fi
[ -n "${BLENDER:-}" ] || { echo "Blender 5.3 not found: set BLENDER=/path/to/blender" >&2; exit 1; }
has() { local f; for f in "${EXTRA[@]:-}"; do [ "$f" = "$1" ] && return 0; done; return 1; }
blend() { "$BLENDER" --background --python "$SCRIPT" -- "$@" 2>&1 | grep -E "TRACK_WRITTEN|SCENE_BUILT|RENDER_ARGS|RENDER_DONE|STILL_DONE|MERGE_DONE|Error|Traceback|line [0-9]+" || true; }

if [ "$MODE" = "merge" ]; then blend --merge; exit 0; fi

# 0. direction.ts is the single source of truth for timing + camera: dump it for Blender.
mkdir -p "$PUB"
./node_modules/.bin/esbuild "$DIR/direction.ts" --bundle --platform=node --format=cjs --log-level=error | node -e '
const m = {exports: {}};
new Function("exports", "require", "module", require("fs").readFileSync(0, "utf8"))(m.exports, require, m);
const d = m.exports;
if (d.cameraWarnings.length) console.error("camera warnings:", d.cameraWarnings);
require("fs").writeFileSync(process.argv[1], JSON.stringify({
  fps: d.CRYO_FPS, frames: d.CRYO_FRAMES, duration: d.CRYO_DURATION_S, beats: d.BEATS,
  camKeys: d.CAM_KEYS, camKicks: d.CAM_KICKS, camPunches: d.CAM_PUNCHES,
}));' "$PUB/direction.json"

# 1. Camera + per-actor card pose tracks + screen spans.
blend --plan

# 2. Draw the 2D cards and in-set screens as alpha PNG sequences (bundle once to avoid 8x webpack builds).
if ! has --skip-cards; then
  BUNDLE_DIR="$ROOT/out/upside-down-cryo-pod/_card_bundle"
  trap 'rm -rf "$BUNDLE_DIR"' EXIT
  rm -rf "$BUNDLE_DIR"
  npx remotion bundle src/index.tsx --out-dir "$BUNDLE_DIR" --log=error
  seq() {  # seq <composition> <out dir> <prefix> <props json>
    rm -rf "$2" && mkdir -p "$2"
    npx remotion render "$BUNDLE_DIR" "$1" "$2" --sequence --image-format=png --log=error --props="$4"
    local i=1 f
    for f in $(ls "$2"/*.png | sort); do mv "$f" "$2/$(printf '%s_%04d.png' "$3" "$i")"; i=$((i + 1)); done
  }
  for a in visitor harness patient doctor tech cutaway; do
    seq CryoCard "$PUB/cards/$a" card "{\"trackSrc\":\"upside-down-cryo-pod/cards/$a.json\"}"
  done
  for k in ecg head; do
    props=$(node -e 'const s=require(process.argv[1])[process.argv[2]];console.log(JSON.stringify({kind:process.argv[2],from:s.from,count:s.count}))' "$PUB/screens.json" "$k")
    seq CryoScreen "$PUB/screens/$k" screen "$props"
  done
fi

# 3. EEVEE render.
ARGS=()
if [ "$MODE" = "still" ]; then
  FR=()
  for f in "${EXTRA[@]:-}"; do [[ "$f" =~ ^[0-9]+$ ]] && FR+=("$f"); done
  ARGS=(--still "$(IFS=,; echo "${FR[*]}")")
  for ((i = 0; i < ${#EXTRA[@]}; i++)); do
    [ "${EXTRA[$i]}" = "--res" ] && ARGS+=(--res "${EXTRA[$((i + 1))]}")
  done
else
  ARGS=("--$MODE")
  for f in "${EXTRA[@]:-}"; do [ -n "$f" ] && [ "$f" != "--skip-cards" ] && ARGS+=("$f"); done
fi
blend "${ARGS[@]}"
