"""Map the Mike take's local Whisper timestamps to the approved script."""
import json
from pathlib import Path
import re
import shutil
import sys
import wave

HERE = Path(__file__).resolve().parent


def tokenize(word):
    return re.sub(r"[^a-z0-9']", "", word.lower())


def main():
    source = Path(sys.argv[1])
    approved = (HERE.parent / "SCRIPT.md").read_text().split("## Narration\n\n")[1].split("\n\n## Visual beats")[0].split()
    transcript = json.loads(source.with_suffix(".json").read_text())
    actual = []
    for segment in transcript["segments"]:
        for entry in segment["words"]:
            token = tokenize(entry["word"])
            start, end = entry["start"], entry["end"]
            if token == "2015":
                middle = start + (end - start) * .38
                actual.extend([("twenty", start, middle), ("fifteen", middle, end)])
            else:
                actual.append((token, start, end))

    index = 0
    words = []
    for word in approved:
        token, start, end = actual[index]
        index += 1
        if word == "one-minute":
            next_token, _, end = actual[index]
            token += next_token
            index += 1
        if token != tokenize(word):
            raise ValueError(f"Unexpected spoken word near {start:.2f}s: {token!r}, expected {word!r}")
        words.append({"word": word, "s": round(start, 3), "e": round(end, 3)})

    if index != len(actual):
        raise ValueError("Unmatched words at the end of the take")
    for a, b in zip(words, words[1:]):
        if a["s"] >= b["s"]:
            raise ValueError(f"Non-increasing word timings: {a} {b}")
    with wave.open(str(source)) as reader:
        duration = reader.getnframes()/reader.getframerate()
    if not (55 <= duration <= 70 and words[-1]["e"] <= duration):
        raise ValueError(f"Unexpected narration length: {duration}s")
    shutil.copyfile(source, HERE / "voice.wav")
    (HERE / "words.json").write_text(json.dumps(words, indent=2) + "\n")
    print(f"{len(words)} words, {duration:.3f} seconds, last word {words[-1]['e']:.2f}s")


if __name__ == "__main__":
    main()
