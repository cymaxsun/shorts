"""Use the recorded take's word timestamps for the approved narration and captions."""

import difflib
import json
import math
from pathlib import Path
import re
import shutil
import sys
import wave


HERE = Path(__file__).resolve().parent
FPS = 30
CUE_PHRASES = {
    "hookRung": "rung up the ladder",
    "hookTurn": "before two guards",
    "hookGuards": "guards come for him",
    "setup": "a lab puts",
    "cash": "there's five hundred",
    "step": "one of them steps",
    "stepRung": "rung a buzzer",
    "buzzer": "a buzzer goes",
    "escort": "two guards walk",
    "arrival": "a woman comes",
    "seat": "and takes his seat",
    "spots": "she spots the money",
    "blockade": "before she can",
    "slide": "slide their chairs",
    "warningFirst": "they took the last guy",
    "relay": "the next morning",
    "asks": "the new guy asks",
    "transfer": "she tells him",
    "friday": "by friday",
    "move": "moves a chair",
    "fourHands": "four hands grab",
    "grab": "grab it don't",
    "warning": "don't they'll take",
    "empty": "who will",
    "looks": "everybody looks at the door",
    "yesterday": "the guy who spoke up",
    "returnChair": "the newcomer puts",
    "write": "then he makes",
    "keepOff": "keep off he asks",
    "sign": "they settle on",
    "payoff": "he figures somebody",
}


def token(word):
    return re.sub(r"[^a-z0-9']", "", word.lower().replace("’", "'"))


def transcript_words(transcription):
    result = []
    for segment in transcription["segments"]:
        for entry in segment["words"]:
            word = token(entry["word"])
            start, end = entry["start"], entry["end"]
            if word == "500":
                middle = start + (end - start) * .42
                result.extend([("five", start, middle), ("hundred", middle, end)])
            elif word:
                result.append((word, start, end))
    return result


def dump(path, content):
    path.write_text(json.dumps(content, indent=2) + "\n")


def main():
    audio = Path(sys.argv[1])
    transcript = json.loads(Path(sys.argv[2]).read_text())
    approved = (HERE / "narration.txt").read_text().split()
    original = [token(word) for word in approved]
    spoken = transcript_words(transcript)
    detected = [entry[0] for entry in spoken]
    if original != detected:
        for tag, a, b, c, d in difflib.SequenceMatcher(None, original, detected, autojunk=False).get_opcodes():
            if tag != "equal":
                time = spoken[min(c, len(spoken) - 1)][1]
                print(f"{time:.2f}s {tag}: expected {original[a:b]}, heard {detected[c:d]}", file=sys.stderr)
        raise SystemExit("Narration needs review before alignment.")

    with wave.open(str(audio)) as reader:
        if reader.getframerate() != 48000 or reader.getnchannels() != 1:
            raise ValueError("Expected 48 kHz mono narration")
        duration = reader.getnframes() / reader.getframerate()

    words = []
    for i, ((_, start, end), word) in enumerate(zip(spoken, approved)):
        if i:
            start = max(start, words[-1]["s"] + .012)
        end = min(duration, max(start + .012, end))
        words.append({"word": word, "s": round(start, 3), "e": round(end, 3)})
    if words[-1]["s"] >= words[-1]["e"]:
        raise ValueError("Alignment runs past the narration")
    # Keep the quiet tail of the closing syllable from the recorded take.
    words[-1]["e"] = round(min(duration, words[-1]["e"] + .115), 3)

    groups = [part.strip() for part in re.split(r"[\n|]", (HERE / "captionGroups.txt").read_text()) if part.strip()]
    if " ".join(groups).split() != [word.replace('"', '') for word in approved]:
        raise ValueError("Caption groups diverge from the approved narration")
    captions = []
    cursor = 0
    for group in groups:
        count = len(group.split())
        if not 1 <= count <= 3:
            raise ValueError(f"Invalid caption length: {group!r}")
        start, end = words[cursor]["s"], words[cursor + count - 1]["e"]
        cursor += count
        if cursor < len(words):
            next_start = words[cursor]["s"]
            end = next_start if next_start - end <= .16 else end + .035
        captions.append({"text": group, "startMs": round(start * 1000), "endMs": round(end * 1000),
                         "timestampMs": round(start * 1000), "confidence": None})

    cues = {}
    for name, phrase in CUE_PHRASES.items():
        targets = phrase.split()
        indices = [i for i in range(len(original)) if original[i:i + len(targets)] == targets]
        if len(indices) != 1:
            raise ValueError(f"Expected one cue for {name} at {phrase!r}, found {len(indices)}")
        cues[name] = round(words[indices[0]]["s"] * FPS)
    frames = math.ceil((words[-1]["e"] + .12) * FPS)
    shutil.copyfile(audio, HERE / "voice.wav")
    dump(HERE / "words.json", words)
    dump(HERE / "captions.json", captions)
    dump(HERE.parent / "timing.json", {"fps": FPS, "frames": frames, "cues": cues})
    print(f"{len(words)} words, {len(captions)} captions, {duration:.3f}s narration, {frames} frames")


if __name__ == "__main__":
    main()
