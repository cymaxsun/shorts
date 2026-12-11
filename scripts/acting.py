"""Write acting beats against narration word timings (for `BlenderCardActor.set_acting`).

    from acting import Words, beat, script
    W = Words("src/videos/<short>/voice/words.json")
    tech = script(
        beat(W.at("You"), "unimpressed", gaze=(0.4, -0.5)),          # glances up at the tank
        beat(W.at("Technicians"), "proud", body="nod", headTilt=-5),
        beat(W.at("top", after=41.0), "strain", arms={"right": "raise"}),
        beat(W.at("week."), "exhausted", body="sigh"),
        accents=W.stressed(40.5, 43.5),
    )
    actor.set_acting(tech)

A beat lands on the word it is keyed to; `lead` (default 2 frames at 30 fps) starts it slightly before the
word, the way animators lead a reaction. Faces are names from `src/lib/stick2d/face.ts` (`FACES`) or patches
({"brow": [{"y": 4}, None], "mouth": {"corner": [0, 0.9]}}); `mod` patches a named face.
Body takes: hold, nod, shake, recoil, slump, lean_back, laugh, chuckle, shrug, lean_in, pop, tremble, sigh,
double_take. Arm poses add point_up, chin, palm_out, both_up; hands: dot, point, fist, palm, thumb.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Mapping, Sequence

LEAD = 2 / 30


class Words:
    def __init__(self, path: str | Path, *, offset: float = 0.0):
        """`offset` shifts word times onto the track's clock, e.g. a short whose render script works in story
        time = voice time + 2.65 s after a re-cut hook."""
        self.offset = offset
        self.words: list[dict[str, Any]] = [
            {**w, "start": round(w["start"] + offset, 3), "end": round(w["end"] + offset, 3)}
            for w in json.loads(Path(path).read_text())
        ]

    @staticmethod
    def _norm(w: str) -> str:
        return re.sub(r"[^a-z0-9']", "", w.lower())

    def find(self, word: str, *, after: float = 0.0, nth: int = 1) -> dict[str, Any]:
        """The nth occurrence of `word` (punctuation ignored) starting at or after `after` seconds."""
        key, n = self._norm(word), 0
        for w in self.words:
            if w["start"] >= after - 1e-6 and self._norm(w["word"]) == key:
                n += 1
                if n == nth:
                    return w
        raise KeyError(f"word {word!r} (nth={nth}) not found after {after}s")

    def at(self, word: str, *, after: float = 0.0, nth: int = 1, lead: float = LEAD) -> float:
        """Start time of a word, minus a small lead."""
        return round(self.find(word, after=after, nth=nth)["start"] - lead, 3)

    def end(self, word: str, *, after: float = 0.0, nth: int = 1) -> float:
        return round(self.find(word, after=after, nth=nth)["end"], 3)

    def stressed(self, t0: float, t1: float, *, min_len: int = 5) -> list[float]:
        """Rough stress times between t0 and t1: content words (>= min_len letters, numbers, or words before
        punctuation). Hand-edit the list when a line needs different emphasis."""
        out = []
        for w in self.words:
            if not (t0 <= w["start"] < t1):
                continue
            raw = w["word"]
            core = self._norm(raw)
            if len(core) >= min_len or any(c.isdigit() for c in core) or re.search(r"[.,!?;:]$", raw):
                out.append(round(w["start"], 3))
        return out


def beat(t: float, face: str | Mapping[str, Any] | None = None, **kw: Any) -> dict[str, Any]:
    """One acting beat. Keyword args: mod, gaze, body, arms, hands, headTilt, tilt, lookDown, talk, snap."""
    b: dict[str, Any] = {"t": round(float(t), 3)}
    if face is not None:
        b["face"] = face
    for k, v in kw.items():
        if v is None:
            continue
        b[k] = list(v) if isinstance(v, tuple) else v
    return b


def script(*beats: Mapping[str, Any], accents: Sequence[float] = (), blinks: bool = True, darts: bool = True) -> dict[str, Any]:
    ordered = sorted(beats, key=lambda b: b["t"])
    out: dict[str, Any] = {"beats": ordered}
    if accents:
        out["accents"] = [round(a, 3) for a in accents]
    if not blinks:
        out["blinks"] = False
    if not darts:
        out["darts"] = False
    return out
