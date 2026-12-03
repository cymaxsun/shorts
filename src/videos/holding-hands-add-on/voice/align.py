"""Match the approved text to a local Whisper word transcript and update shot cues."""
import argparse
from difflib import SequenceMatcher
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent


def token(word):
    return re.sub(r"[^a-z0-9']", "", word.lower().replace("’", "'"))


def transcript_words(path):
    data = json.loads(path.read_text())
    for segment in data["segments"]:
        for word in segment["words"]:
            text = word["word"].strip()
            start, end = word["start"], word["end"]
            if token(text) == "5500":
                middle = start + (end - start) * .52
                yield "fiftyfive", start, middle
                yield "hundred", middle, end
            else:
                yield token(text), start, end


def align(expected, spoken):
    keys = [token(word) for word in expected]
    matcher = SequenceMatcher(a=keys, b=[word[0] for word in spoken], autojunk=False)
    if matcher.ratio() < .92:
        raise ValueError(f"Voice differs from the approved script ({matcher.ratio():.0%} match)")
    times = []
    for kind, a, b, c, d in matcher.get_opcodes():
        if a == b:
            continue
        if kind == "equal":
            times.extend((s, e) for _, s, e in spoken[c:d])
            continue
        start = spoken[c][1] if c < len(spoken) else spoken[-1][2]
        end = spoken[d-1][2] if c != d else start
        if end - start < .05:
            start = max(0, spoken[c-1][2] - .04) if c else 0
            end = max(end, start + .09 * (b-a))
        print("Review", " ".join(expected[a:b]), "against", " ".join(row[0] for row in spoken[c:d]))
        bounds = [start + i / (b-a) * (end-start) for i in range(b-a + 1)]
        times.extend(zip(bounds, bounds[1:]))
    result = []
    for i, (word, (start, end)) in enumerate(zip(expected, times)):
        start = max(.055, start, result[-1]["s"] + .035 if result else 0)
        next_onset = times[i + 1][0] if i + 1 < len(times) else end + .04
        end = max(start + .045, min(end, next_onset))
        result.append({"word": word, "s": round(start, 3), "e": round(end, 3)})
    return result


def cues(words, audio_duration):
    text = [token(word["word"]) for word in words]

    def find(phrase, which="s"):
        target = [token(word) for word in phrase.split()]
        for i in range(len(text) - len(target) + 1):
            if text[i:i + len(target)] == target:
                return words[i if which == "s" else i + len(target) - 1][which]
        raise ValueError(f"Could not find cue: {phrase}")

    select = find("The fee is for the day") - .06
    booking = find("Back up to the night before") - .11
    first_move = find("He made the first move")
    pay = find("PayPal")
    pay_end = find("PayPal", "e")
    result = {
        "holdHands": find("to hold hands with a girl") + .18,
        "sleeve": find("off his sleeve", "e") - .18,
        "almost": min(booking - .65, find("just a petal", "e") - .12),
        "booking": booking,
        "listed": find("so does holding hands") - .06,
        "select": select,
        "condition": find("There's a condition") - .05,
        "movie": find("if you've got a movie planned") - .06,
        "popcorn": find("the popcorn") + .11,
        "consent": find("She also has to say yes") - .10,
        "returnPark": find("So he asks her") - .08,
        "yes": find("She says yes") + .32,
        "walking": find("They keep walking") + .10,
        "acrossPark": find("And from across the park") + .26,
        "firstMove": first_move,
        "payment": pay - .21,
        "tap": pay + (pay_end - pay) * .55,
        "end": max(audio_duration, pay_end + .22),
    }
    if list(result.values()) != sorted(result.values()):
        raise ValueError(f"Shot cues overlap: {result}")
    return {k: round(v, 3) for k, v in result.items()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("transcript", type=Path)
    parser.add_argument("duration", type=float, help="Duration of the final narration WAV in seconds")
    args = parser.parse_args()
    expected = (HERE / "narration.txt").read_text().split()
    spoken = list(transcript_words(args.transcript))
    aligned = align(expected, spoken)
    shot_times = cues(aligned, args.duration)
    frame_count = round(shot_times["end"] * 30)
    print(f"Aligned {len(aligned)} words and {len(shot_times)} cues over about {frame_count} frames.")
    (HERE / "words.json").write_text(json.dumps(aligned, indent=2) + "\n")
    (HERE.parent / "timing.json").write_text(json.dumps(shot_times, indent=2) + "\n")


if __name__ == "__main__":
    main()
