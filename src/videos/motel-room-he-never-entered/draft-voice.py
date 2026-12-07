"""Generate the two rough voice tracks and their picture edit from the scripts."""

import argparse
import json
import re
import subprocess
import tempfile
from pathlib import Path


HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[2] / "public" / HERE.name
SAMPLE_RATE = 24000
VARIANTS = {
    "motel": ("SCRIPT.md", ("lobby", "site", "site", "door", "ticket", "drive", "gas", "gas", "lobby", "lobby", "counter", "site", "cash", "cash", "cash", "key", "key")),
    "pov": ("SCRIPT_POV.md", ("door", "ticket", "drive", "gas", "gas", "lobby", "counter", "site", "cash", "cash")),
}


def build(variant, script, shots, temp):
    narration = (HERE / script).read_text().split("## Narration\n", 1)[1].split("\n## ", 1)[0]
    sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z])", narration.strip())
    frames = bytearray()
    cuts, words = [], []

    for index, (shot, sentence) in enumerate(zip(shots, sentences, strict=True)):
        output = temp / f"{variant}-{index}.aiff"
        subprocess.run(["say", "-v", "Daniel", "-r", "183", "-o", str(output), sentence], check=True)
        raw = subprocess.check_output([
            "ffmpeg", "-v", "error", "-i", str(output), "-ar", str(SAMPLE_RATE), "-ac", "1",
            "-f", "s16le", "pipe:1",
        ])
        start = len(frames) / (2 * SAMPLE_RATE)
        if not cuts or cuts[-1]["shot"] != shot:
            cuts.append({"shot": shot, "start": start})
        frames.extend(raw)
        frames.extend(bytes(round(0.11 * SAMPLE_RATE) * 2))

        tokens = sentence.split()
        weights = [max(2, len(re.sub(r"[^\w]", "", word)) ** 0.75) for word in tokens]
        span = max(0.1, len(raw) / (2 * SAMPLE_RATE) - 0.16)
        cursor = start
        for word, weight in zip(tokens, weights, strict=True):
            end = cursor + span * weight / sum(weights)
            words.append({"word": word, "start": round(cursor, 3), "end": round(end, 3)})
            cursor = end

    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SAMPLE_RATE), "-ac", "1",
        "-i", "pipe:0", "-af", "volume=1.3,alimiter=limit=0.8", "-codec:a", "libmp3lame",
        "-b:a", "96k", str(PUBLIC / f"draft-{variant}.mp3"),
    ], input=bytes(frames), check=True)
    return {"seconds": len(frames) / (2 * SAMPLE_RATE), "cuts": cuts, "words": words}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("variant", nargs="?", choices=VARIANTS)
    variant = parser.parse_args().variant

    timing_path = HERE / "draft-timing.json"
    timing = json.loads(timing_path.read_text()) if timing_path.exists() else {}
    selected = (variant,) if variant else VARIANTS
    PUBLIC.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as directory:
        for key in selected:
            timing[key] = build(key, *VARIANTS[key], Path(directory))
    timing_path.write_text(json.dumps(timing, indent=2) + "\n")
