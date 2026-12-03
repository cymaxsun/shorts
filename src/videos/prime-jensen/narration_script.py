"""Read the take and visual cue groups from the episode script."""

import re
from pathlib import Path

HERE = Path(__file__).resolve().parent


def read_takes():
    takes = {}
    keys = set()
    for take, beat, text in re.findall(r"^\| (\w+) \| (\w+) \| (.*?) \|$", (HERE / "SCRIPT.md").read_text(), re.M):
        if (take, beat) == ("Take", "Beat"):
            continue
        if beat in keys:
            raise ValueError(f"Duplicate narration cue: {beat}")
        keys.add(beat)
        takes.setdefault(take, []).append((beat, text))
    if not takes:
        raise ValueError("No narrator takes found in SCRIPT.md")
    return takes
