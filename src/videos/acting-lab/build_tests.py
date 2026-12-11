"""Before/after acting tests for the ActingLab composition (example: Tsunami Data Center's "you").

Takes an existing card track (preset `expr` acting), builds the same frames with an acting script, and writes
public/acting-lab/<name>.json for:

    npx remotion render src/index.tsx ActingLab out/acting-lab/<name>.mp4 --props='{"labSrc":"acting-lab/<name>.json"}' --gl=angle

    python3 src/videos/acting-lab/build_tests.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))
from acting import Words, beat, script  # noqa: E402

PUB = ROOT / "public"
OUT = PUB / "acting-lab"


def strip_presets(track: dict) -> dict:
    """The track with preset acting removed (expr/blink), so the acting script drives face and body."""
    frames = [{k: v for k, v in f.items() if k not in ("expr", "blink", "sweat", "talk")} for f in track["frames"]]
    return {**track, "frames": frames}


def build(name: str, short: str, actor: str, acting: dict, words: Words, t0: float, t1: float, *,
          focus_y: float, zoom: float = 1.3) -> None:
    track = json.loads((PUB / short / "cards" / f"{actor}.json").read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{name}.track.json").write_text(json.dumps({**strip_presets(track), "acting": acting}, separators=(",", ":")))
    lab = {
        "fps": track["fps"], "start": t0, "end": t1, "audio": f"{short}/mix.wav",
        "tScale": 1.0, "tOffset": words.offset,
        "words": [w for w in words.words if t0 - 0.5 <= w["start"] < t1],
        "zoom": zoom, "focusY": focus_y,
        "panels": [
            {"label": "BEFORE: presets", "trackSrc": f"{short}/cards/{actor}.json"},
            {"label": "AFTER: acting", "trackSrc": f"acting-lab/{name}.track.json"},
        ],
    }
    (OUT / f"{name}.json").write_text(json.dumps(lab, indent=1))
    print(f"wrote {OUT / name}.json  ({t1 - t0:.1f}s, {len(acting['beats'])} beats)")


# Tsunami Data Center: render_eevee.py poses "you" in story time = voice time + 2.65 s after the hook cut.
W = Words(ROOT / "src/videos/tsunami-data-center/voice/words.json", offset=2.65)

# ---- A: "Now the door holds, but water starts gurgling up through the toilet and the shower drain. So you jam a
#      rubber plug in every drain and sit on the toilet lid. But outside, the water piles up against the house, and
#      the front wall starts to bow. So you open the garage door and let the flood pour through the ground floor,
#      because water inside pushes back against water outside."
bathroom = script(
    beat(15.0, "smug", headTilt=-4),
    beat(W.at("holds,"), "proud", body="nod"),
    beat(W.at("but", after=16.0), "blank", gaze=(0.6, 0.0), body="double_take", headTilt=0),
    beat(W.at("gurgling"), "disgust", body="recoil"),
    beat(W.at("toilet", after=17.5), "grimace", body="tremble"),
    beat(W.at("shower"), "grimace", gaze=(0.6, 0.3)),
    beat(W.at("jam"), "strain"),
    beat(W.at("plug", after=20.0), "focused", gaze=(0.2, 0.6)),
    beat(W.at("every", after=20.5), "determined", body="nod"),
    beat(W.at("sit"), "smug", body="nod", headTilt=-5),
    beat(W.at("lid."), "shock", body="pop"),
    beat(W.at("lid.") + 0.42, "strain", headTilt=4),
    beat(W.at("But", after=22.5), "worried", gaze=(-0.6, -0.1), headTilt=0),
    beat(W.at("piles"), "nervous", gaze=(-0.5, -0.3)),
    beat(W.at("wall", after=25.0), "scared", gaze=(-0.4, -0.2)),
    beat(W.at("bow."), "scared", mod={"eyeSize": 1.45, "pupil": 0.6}, body="recoil"),
    beat(W.at("So", after=26.5), "thinking", gaze=(0.4, -0.8), body="hold"),
    beat(W.at("garage"), "determined", body="nod"),
    beat(W.at("flood", after=28.0), "scheming"),
    beat(W.at("pour"), "scheming", body="chuckle"),
    beat(W.at("because"), "smug", arms={"left": "point_up"}, headTilt=-4),
    beat(W.at("pushes"), "smug", mod={"brow": [{"y": 7, "arch": 2}, None]}, body="nod"),
    beat(W.at("outside.", after=31.5), "proud", body="nod", arms={"left": "rest"}),
    accents=W.stressed(15.0, 32.7),
)
build("tsunami-bathroom", "tsunami-data-center", "you", bathroom, W, 15.0, 32.7, focus_y=470)

# ---- B (payoff): "And from up there, you realize no wall on Earth can hold back the ocean. So you climb back down,
#      drag out the couch, and build an AI data center in your living room."
payoff = script(
    beat(46.4, "determined"),
    beat(W.at("there,", after=46.0), "impressed", gaze=(0.0, -0.3)),
    beat(W.at("realize"), "blank", body="hold"),
    beat(W.at("wall", after=48.0), "sad", body="sigh"),
    beat(W.at("ocean."), "exhausted", body="slump"),
    beat(W.at("So", after=50.0), "thinking", gaze=(0.5, -0.7), lookDown=0.0),
    beat(W.at("down,", after=50.5), "scheming"),
    beat(W.at("drag"), "strain"),
    beat(W.at("couch,"), "determined", body="nod"),
    beat(W.at("build", after=52.5), "scheming", body="lean_in"),
    beat(W.at("AI"), "smug", mod={"brow": [{"y": 7, "arch": 2}, None]}),
    beat(W.at("data", after=53.0), "proud", body="nod"),
    beat(W.at("living"), "cheeky", body="chuckle"),
    accents=W.stressed(46.4, 55.0),
)
build("tsunami-payoff", "tsunami-data-center", "you", payoff, W, 46.4, 55.0, focus_y=470)
