"""Map a local Whisper transcript to the approved narration's spelling and punctuation."""
import argparse
import itertools
import json
from pathlib import Path
import re
import shutil

HERE = Path(__file__).resolve().parent

ALIASES = {
    "otoheim": "otohime",
}


def token(value):
    return re.sub(r"[^a-z0-9']", "", value.lower().replace("’", "'"))


def canonical(value):
    bare = token(value)
    return ALIASES.get(bare, bare)


def load_recognized(path):
    data = json.loads(path.read_text())
    if "segments" in data:
        return [word for segment in data["segments"] for word in segment["words"]]

    words = []
    for segment in data["transcription"]:
        current = None
        for item in segment["tokens"]:
            text = item["text"]
            if text.startswith("[_") or not text.strip():
                continue
            start = item["offsets"]["from"] / 1000
            end = item["offsets"]["to"] / 1000
            if current is None or text.startswith(" "):
                current = {"word": text.strip(), "start": start, "end": end}
                words.append(current)
            else:
                current["word"] += text
                if token(text):
                    current["end"] = max(current["end"], end)
    return words


def aligned_words(expected, received):
    pointer = 0
    for word, next_word in itertools.zip_longest(expected, expected[1:]):
        if pointer >= len(received):
            raise ValueError(f"The recording ended before {word!r}")
        heard = received[pointer]
        actual, wanted = canonical(heard["word"]), canonical(word)
        if wanted == "nineteen" and actual == "1988":
            midpoint = heard["start"] + .48 * (heard["end"] - heard["start"])
            yield {"word": word, "s": heard["start"], "e": midpoint}
            received[pointer] = {"word": "eighty-eight", "start": midpoint, "end": heard["end"]}
            continue
        count = 1
        if actual != wanted:
            for width in (2, 3, 4):
                nearby = received[pointer:pointer + width]
                joined = "".join(token(item["word"]) for item in nearby)
                if len(nearby) == width and canonical(joined) == wanted:
                    count = width
                    break
            else:
                raise ValueError(f"At {heard['start']:.2f}s, expected {word!r}, heard {heard['word']!r} before {next_word!r}")
        yield {"word": word, "s": heard["start"], "e": received[pointer + count - 1]["end"]}
        pointer += count
    if pointer != len(received):
        raise ValueError(f"Unexpected words at the end of the recording: {received[pointer:]}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("transcript", type=Path)
    parser.add_argument("audio", type=Path)
    args = parser.parse_args()
    expected = (HERE / "narration.txt").read_text().split()
    words = list(aligned_words(expected, load_recognized(args.transcript)))
    words[0]["s"] = max(.048, words[0]["s"])
    for index, item in enumerate(words):
        item["s"] = round(item["s"], 3)
        ending = round(max(item["e"], item["s"] + .04), 3)
        if index + 1 < len(words):
            ending = min(ending, words[index + 1]["s"])
        if ending <= item["s"]:
            raise ValueError(f"No audible duration assigned to {item['word']!r} near {item['s']:.2f}s")
        item["e"] = ending
    shutil.copyfile(args.audio, HERE / "voice.wav")
    (HERE / "words.json").write_text(json.dumps(words, indent=2) + "\n")
    print(f"{len(words)} spoken words, narration ends at {words[-1]['e']:.2f}s")


if __name__ == "__main__":
    main()
