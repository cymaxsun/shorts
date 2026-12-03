"""Fit the approved narration text to local Whisper timestamps and trim long gaps."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import wave

HERE = Path(__file__).resolve().parent
NUMBERS = {
    "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six",
    "7": "seven", "8": "eight", "9": "nine", "4s": "fours", "9s": "nines", "40": "forty",
}
DIGITS_216 = ["two", "hundred", "and", "sixteen"]


def text_token(text):
    return re.sub(r"[^a-z0-9']", "", text.lower().replace("’", "'"))


def spoken_words(transcript):
    whisper = json.loads(transcript.read_text())
    words = [(text_token(x["word"]), x["start"], x["end"])
             for line in whisper["segments"] for x in line["words"]]
    for i, (token, start, end) in enumerate(words):
        if token == "216":
            bounds = [start + (end - start) * x for x in [0, .20, .50, .65, 1]]
            yield from zip(DIGITS_216, bounds, bounds[1:])
        elif token == "could" and i+1 < len(words) and words[i+1][0] == "have":
            yield "could've", start, words[i+1][2]
        elif token == "have" and i and words[i-1][0] == "could":
            continue
        else:
            yield NUMBERS.get(token, token), start, end


def silences(source):
    result = subprocess.run([
        "ffmpeg", "-nostats", "-i", str(source), "-af", "silencedetect=noise=-39dB:d=0.22",
        "-f", "null", "-"
    ], capture_output=True, check=True, text=True)
    values = [float(value) for value in re.findall(r"silence_(?:start|end): ([0-9.]+)", result.stderr)]
    return list(zip(values[::2], values[1::2]))


def tighten(source, target, gaps):
    with wave.open(str(source), "rb") as wav:
        params, audio = wav.getparams(), wav.readframes(wav.getnframes())
    scale = params.sampwidth * params.nchannels
    end_last = 0
    chunks = []
    removals = []
    for a, b in gaps:
        if b - a < .31:
            continue
        start = round((a + .12) * params.framerate)
        end = round((b - .12) * params.framerate)
        chunks.append(audio[scale * end_last:scale * start])
        removals.append((start / params.framerate, end / params.framerate))
        end_last = end
    chunks.append(audio[scale * end_last:])
    with wave.open(str(target), "wb") as wav:
        wav.setparams(params)
        wav.writeframes(b"".join(chunks))
    return removals


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("transcript", type=Path)
    parser.add_argument("raw_voice", type=Path)
    args = parser.parse_args()
    expected = (HERE / "narration.txt").read_text().split()
    spoken = list(spoken_words(args.transcript))
    if [text_token(word) for word in expected] != [item[0] for item in spoken]:
        raise ValueError("Whisper did not match the approved narration")
    gaps = silences(args.raw_voice)
    removals = tighten(args.raw_voice, HERE / "voice.wav", gaps)

    def adjusted(t):
        return t - sum(max(0, min(t, b) - a) for a, b in removals)

    result = []
    for word, (_, start, end) in zip(expected, spoken):
        for a, b in gaps:
            # Whisper can assign the preceding silence to the first word of a phrase.
            if a - .32 < start < b - .07 and end >= b - .043:
                start = b - .035
                break
        start = adjusted(start)
        end = adjusted(end)
        result.append({"word": word, "s": round(start, 3), "e": round(max(end, start+.05), 3)})
    (HERE / "words.json").write_text(json.dumps(result, indent=2) + "\n")
    print(f"{len(result)} aligned words, last at {result[-1]['e']:.3f}s, removed {sum(b-a for a,b in removals):.2f}s of quiet")


if __name__ == "__main__":
    main()
