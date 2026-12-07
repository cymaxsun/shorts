#!/usr/bin/env python3
"""Place warm whoosh peaks at the center of the major camera glides."""
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
src = (ROOT / "direction.ts").read_text()
constants = {name: float(value) for name, value in re.findall(
    r"export const (\w+) = ([\d.]+);", src
)}
num = r"-?\d*\.?\d+"
xyz = rf"\[{num}, {num}, {num}\]"
pattern = rf"shot\((\w+|{num}), ({xyz}), ({xyz}), {num}, \{{([^}}]*)\}}\)"
shots = []
for raw_at, raw_position, raw_look, options in re.findall(pattern, src):
    at = constants[raw_at] if raw_at in constants else float(raw_at)
    position = tuple(map(float, re.findall(num, raw_position)))
    look = tuple(map(float, re.findall(num, raw_look)))
    duration = re.search(r"dur: (\d+)", options)
    shots.append((at, position, look, "cut: true" in options, int(duration[1]) if duration else 33))

major = {2.41, 4.88, 10.83, 14.64, 16.17, 20.80, 25.89, 39.36, 47.11, 54.29}
sfx = []
for prev, cur in zip(shots, shots[1:]):
    at, pos, look, cut, duration = cur
    if cut or at not in major:
        continue
    travel = math.dist(prev[1], pos) + .60 * math.dist(prev[2], look)
    fast = travel > 2.8
    sound, peak = ("whoosh_fast", .43) if fast else ("whoosh_air", .28)
    gain = -23 + min(7, travel * 1.35)
    pan = max(-.45, min(.45, (look[0] - prev[2][0]) * .18))
    sfx.append({
        "sound": f"sfx:{sound}", "at_s": round(at + duration / constants["FPS"] / 2 - peak, 3),
        "gain_db": round(gain, 1), "pan": round(pan, 2), "fade_in": .05,
        "fade_out": .20, "af": "lowpass=f=3400", "tag": "camera_whoosh",
    })

spec_path = ROOT / "mix_spec.json"
spec = json.loads(spec_path.read_text())
kept = [cue for cue in spec["sfx"] if cue.get("tag") != "camera_whoosh"]
spec["sfx"] = sorted(kept + sfx, key=lambda cue: cue["at_s"])
spec_path.write_text(json.dumps(spec, indent=2) + "\n")
print(f"{len(sfx)} camera whooshes")
