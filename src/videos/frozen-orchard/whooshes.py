#!/usr/bin/env python3
"""Generate camera-glide whoosh cues for Frozen Orchard and write them into mix_spec.json.

Each eased glide in direction.ts gets a warm whoosh whose loudest moment lands at mid-glide, scaled by how far
the camera travels. The window flight gets the long cinematic whoosh. Times are mapped from the authored
timeline to the recording timeline through VOICE_CUES.
"""
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
src = (ROOT / "direction.ts").read_text()
FPS = 30

cues = [tuple(map(float, m)) for m in re.findall(r"\[(\d+\.\d+), (\d+\.\d+)\]", src.split("VOICE_CUES")[1])]


def to_recording(authored: float) -> float:
    for (a0, r0), (a1, r1) in zip(cues, cues[1:]):
        if authored <= a1:
            return r0 + (r1 - r0) * (authored - a0) / (a1 - a0)
    return cues[-1][1]


num = r"(-?\d*\.?\d+)"
v3 = rf"\[{num}, {num}, {num}\]"
shots = []
for m in re.finditer(rf"shot\({num}, {v3}, {v3}, {num}(?:, \{{([^}}]*)\}})?\)", src):
    at = float(m.group(1))
    pos = tuple(float(m.group(i)) for i in (2, 3, 4))
    look = tuple(float(m.group(i)) for i in (5, 6, 7))
    opts = m.group(9) or ""
    dur = re.search(r"dur: (\d+)", opts)
    shots.append({"at": at, "pos": pos, "look": look, "cut": "cut: true" in opts, "dur": int(dur.group(1)) if dur else 33})

flight = (float(re.search(r"FLIGHT_START = ([\d.]+)", src).group(1)), float(re.search(r"FLIGHT_END = ([\d.]+)", src).group(1)))

PEAK = {"whoosh_air": 0.28, "whoosh_fast": 0.43, "whoosh_cinematic": 0.61}
sfx = []
for prev, cur in zip(shots, shots[1:]):
    if cur["cut"]:
        continue
    travel = math.dist(prev["pos"], cur["pos"]) + 0.6 * math.dist(prev["look"], cur["look"])
    if travel < 0.45:
        continue
    mid = to_recording(cur["at"] + cur["dur"] / FPS / 2)
    big = travel > 2.2
    sound = "whoosh_fast" if big else "whoosh_air"
    gain = -24.5 + min(6.0, (travel - 0.45) * 2.2)
    pan = max(-0.45, min(0.45, (cur["look"][0] - prev["look"][0]) * 0.18))
    sfx.append({"sound": f"sfx:{sound}", "at_s": round(mid - PEAK[sound], 3), "gain_db": round(gain, 1),
                "pan": round(pan, 2), "fade_in": 0.05, "fade_out": 0.2, "af": "lowpass=f=3400", "tag": "camera_whoosh"})

start, end = map(to_recording, flight)
# The window pass is the fastest moment of the flight, a little past its middle.
sfx.append({"sound": "sfx:whoosh_cinematic", "at_s": round(start + (end - start) * 0.55 - PEAK["whoosh_cinematic"], 3),
            "trim_s": 2.2, "gain_db": -15.5, "pan": 0.12, "fade_in": 0.05, "fade_out": 0.6, "af": "lowpass=f=4200",
            "tag": "camera_whoosh"})

spec_path = ROOT / "mix_spec.json"
spec = json.loads(spec_path.read_text())
kept = [c for c in spec["sfx"] if c.get("tag") != "camera_whoosh" and c["sound"] != "sfx:whoosh_air"]
spec["sfx"] = sorted(kept + sfx, key=lambda c: c["at_s"])
spec_path.write_text(json.dumps(spec, indent=2) + "\n")
for c in sfx:
    print(f'{c["at_s"]:7.3f}  {c["sound"]:22s} {c["gain_db"]:6.1f} dB  pan {c["pan"]:+.2f}')
print(len(sfx), "camera whooshes")
