"""Time the recorded takes and build the caption track and sound mix."""

import argparse
import difflib
import json
import re
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

from narration_script import HERE, read_takes

PUBLIC = HERE.parents[2] / "public" / "jensen"
RATE = 48_000
FPS = 30
TAKE_GAPS = {"setup": 0.16, "seduction": 0.24, "payoff": 0.70}


def speech(source):
    if not source.is_file():
        raise FileNotFoundError(f"Missing narrator take: {source}")
    pcm = subprocess.check_output([
        "ffmpeg", "-loglevel", "error", "-i", str(source), "-af",
        "highpass=f=75,acompressor=threshold=0.08:ratio=3:attack=5:release=75",
        "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-",
    ])
    samples = np.frombuffer(pcm, dtype="<f4")
    audible = np.flatnonzero(np.abs(samples) > 0.003)
    if not len(audible):
        raise RuntimeError(f"The speech take has no audio: {source}")
    start = max(0, audible[0] - int(0.015 * RATE))
    end = min(len(samples), audible[-1] + int(0.05 * RATE))
    samples = samples[start:end]
    return (samples * (0.64 / np.max(np.abs(samples)))).astype(np.float32)


def caption_words(line, start, duration):
    # Estimate word boundaries before optional alignment to the dry track.
    words = line.split()
    weights = []
    for word in words:
        count = len(re.findall(r"[aeiouy]+", word.lower()))
        pause = 0.62 if word.endswith(".") else 0
        weights.append(0.65 + 0.47 * max(1, count) + pause)
    points = np.r_[0, np.cumsum(weights)] / sum(weights) * duration + start
    return [
        {"text": word, "startMs": round(points[i] * 1000),
         "endMs": round(points[i + 1] * 1000), "timestampMs": None, "confidence": None}
        for i, word in enumerate(words)
    ]


def refine_captions(captions, spans, alignment):
    transcript = json.loads(alignment.read_text())
    observed = [word for segment in transcript["segments"] for word in segment["words"]]
    def normalize(text):
        token = re.sub(r"[^a-z0-9]", "", text.lower())
        return {"0": "zero", "1": "one", "2": "two", "195": "ninetyfive"}.get(token, token)
    matcher = difflib.SequenceMatcher(
        a=[normalize(word["text"]) for word in captions],
        b=[normalize(word["word"]) for word in observed],
        autojunk=False,
    )
    anchors = {}
    for a, b, size in matcher.get_matching_blocks():
        for offset in range(size):
            anchors[a + offset] = observed[b + offset]

    for start_index, end_index in spans:
        words = captions[start_index:end_index]
        start, end = words[0]["startMs"], words[-1]["endMs"]
        estimated = [start]
        aligned = [start]
        for index in range(start_index + 1, end_index):
            match = anchors.get(index)
            if match is None:
                continue
            actual = round(match["start"] * 1000)
            expected = captions[index]["startMs"]
            if aligned[-1] < actual < end:
                estimated.append(expected)
                aligned.append(actual)
        estimated.append(end)
        aligned.append(end)
        for word in words:
            for key in ("startMs", "endMs"):
                word[key] = round(np.interp(word[key], estimated, aligned))


def write_wave(path, samples):
    with wave.open(str(path), "wb") as output:
        channels = 1 if samples.ndim == 1 else samples.shape[1]
        output.setparams((channels, 2, RATE, 0, "NONE", "not compressed"))
        output.writeframes(np.round(np.clip(samples, -0.96, 0.96) * 32767).astype("<i2").tobytes())


def air_sweep(duration, rng):
    """Pull a dark band of noise up into a brief, bright cutoff."""
    t = np.arange(round(duration * RATE)) / RATE
    progress = t / duration
    noise = rng.standard_normal(len(t))
    sweep = np.zeros_like(t)
    for center, bounds in zip([0.0, 0.36, 0.71, 1.0],
                              [(240, 670), (580, 1450), (1200, 3100), (2600, 5800)]):
        filtered = sosfilt(butter(2, bounds, btype="bandpass", fs=RATE, output="sos"), noise)
        weight = np.maximum(0, 1 - np.abs(progress - center) / 0.41)
        sweep += weight * filtered / np.std(filtered)
    engine = np.sin(2 * np.pi * np.cumsum(96 + 167 * progress ** 2) / RATE)
    cutoff = np.clip((duration - t) / 0.012, 0, 1)
    return (sweep + 0.30 * engine) * progress ** 2.25 * cutoff


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--narrator-takes", type=Path, required=True, help="Directory of continuous narrator takes")
    parser.add_argument("--dry-voice", type=Path, help="Optional dry voice WAV for alignment")
    parser.add_argument("--alignment", type=Path, help="Whisper word timestamps from the dry voice")
    args = parser.parse_args()
    at = 0.07
    cue_indices = {}
    captions = []
    spans = []
    takes = []
    for take, lines in read_takes().items():
        samples = speech(args.narrator_takes / f"{take}.wav")
        length = len(samples) / RATE
        takes.append((at, samples))
        start_index = len(captions)
        cue_index = start_index
        for cue, line in lines:
            cue_indices[cue] = cue_index
            cue_index += len(line.split())
        captions.extend(caption_words(" ".join(line for _, line in lines), at, length))
        spans.append((start_index, len(captions)))
        at += length + TAKE_GAPS[take]
    if args.alignment:
        refine_captions(captions, spans, args.alignment)
    beats = {key: captions[index]["startMs"] / 1000 for key, index in cue_indices.items()}
    spoken = {
        "press": captions[cue_indices["send"] + 2]["startMs"] / 1000,
        "cheer": next(word["startMs"] / 1000 for word in captions if word["text"] == "holy"),
        "reveal": beats["zero"],
    }
    gpu = next(word["startMs"] / 1000 for word in captions if word["text"] == "NVIDIA,")
    charm = next(word["startMs"] / 1000 for word in captions if word["text"] == "thing")

    frames = int(np.ceil(at * FPS))
    total = frames / FPS
    time = np.arange(round(total * RATE)) / RATE
    mix = np.zeros((len(time), 2), dtype=np.float32)
    rng = np.random.default_rng(8)
    effects_rng = np.random.default_rng(916)
    intro_cut = np.ceil(beats["intro"] * FPS) / FPS
    intro_sweep = 0.54

    def lay(start, mono, pan=0):
        index = round(start * RATE)
        length = min(len(mono), len(mix) - index)
        mix[index:index + length] += mono[:length, None] * np.array([1 - pan, 1 + pan])

    music = np.zeros_like(time)
    # An original sparse synth bed, cut off just as the second number is revealed.
    for index, start in enumerate(np.arange(0, beats["zero"] - 0.55, 0.41)):
        t = np.arange(round(0.62 * RATE)) / RATE
        note = [55, 55, 82.41, 65.41, 55, 73.42, 82.41, 65.41][index % 8]
        sound = (np.sin(2*np.pi*note*t) + 0.27*np.sin(4*np.pi*note*t)) * np.exp(-6*t)
        sound *= np.minimum(1, t * 42) * np.minimum(1, (0.62 - t) * 28)
        end = min(len(time), int(start * RATE) + len(t))
        start_sample = int(start * RATE)
        music[start_sample:end] += sound[:end - start_sample] * 0.052
    music *= np.clip((beats["zero"] - 0.13 - time) * 9, 0, 1)
    hallway = np.clip((time - beats["escape"]) * 4, 0, 1) * np.clip((beats["result"] - time) * 4, 0, 1)
    music += hallway * (np.sin(2*np.pi*55*time) + 0.28*np.sin(2*np.pi*110*time)) * 0.031
    duck_in = np.clip((time - (intro_cut - intro_sweep)) / 0.17, 0, 1)
    duck_out = np.clip((intro_cut + 0.18 - time) / 0.18, 0, 1)
    music *= 10 ** (-4.5 * duck_in * duck_out / 20)
    lay(0, music)

    def blip(start, frequency, duration, volume, pan=0):
        t = np.arange(round(duration * RATE)) / RATE
        envelope = np.minimum(t * 140, 1) * np.exp(-5.5 * t / duration)
        sound = np.sin(2*np.pi*frequency*t) + 0.18*np.sin(2*np.pi*frequency*2*t)
        lay(start, sound * envelope * volume, pan)

    suction = air_sweep(intro_sweep, effects_rng)
    lay(intro_cut - intro_sweep, suction * (0.24 / np.max(np.abs(suction))), 0.04)
    impact_time = np.arange(round(RATE * 0.23)) / RATE
    impact = np.sin(2 * np.pi * (49 * impact_time + 2.5 * (1 - np.exp(-19 * impact_time))))
    impact *= np.minimum(1, impact_time * 260) * np.exp(-21 * impact_time)
    lay(intro_cut, impact * 0.155)

    gpu_air = air_sweep(0.19, effects_rng)
    lay(gpu, gpu_air * (0.071 / np.max(np.abs(gpu_air))), 0.23)
    for i, note in enumerate([146.83, 220, 293.66]):
        blip(gpu + i * 0.076, note, 0.42, 0.035, 0.25)
    for i, note in enumerate([392, 523.25, 659.25]):
        blip(charm + 0.42 + i * 0.079, note, 0.46, 0.032, 0.22)
    press = spoken["press"]
    click_time = np.arange(round(RATE * 0.041)) / RATE
    switch_noise = effects_rng.standard_normal(len(click_time))
    switch_noise = sosfilt(butter(2, [1700, 6800], btype="bandpass", fs=RATE, output="sos"), switch_noise)
    lay(press, switch_noise * np.exp(-135 * click_time) * 0.11, 0.10)
    for i, note in enumerate([440, 554, 659, 880]):
        blip(press + i * 0.075, note, 0.46, 0.075)
    for _ in range(75):
        t = np.arange(round(RATE * 0.095)) / RATE
        noise = rng.normal(0, 1, len(t)) * np.exp(-44 * t) * np.minimum(1, t * 360)
        clap = noise * rng.uniform(0.018, 0.047)
        offset = rng.uniform(0, max(0.2, beats["zero"] - spoken["cheer"] - 0.22))
        lay(spoken["cheer"] + offset, clap, rng.uniform(-0.6, 0.6))
    reveal_time = np.arange(round(RATE * 0.41)) / RATE
    reveal_note = 69 * reveal_time + 2.9 * (1 - np.exp(-14 * reveal_time))
    reveal_hit = (np.sin(2*np.pi*reveal_note) + 0.22*np.sin(4*np.pi*reveal_note))
    reveal_hit *= np.minimum(1, reveal_time * 150) * np.exp(-12 * reveal_time)
    lay(spoken["reveal"], reveal_hit * 0.137)
    footsteps = [0.22, 0.56, 0.90, 1.24] + [
        beats["escape"] + offset
        for offset in np.arange(0.12, beats["result"] - beats["escape"] - 0.05, 0.37)
    ]
    for start in footsteps:
        t = np.arange(round(RATE * 0.085)) / RATE
        noise = rng.normal(0, 1, len(t))
        lay(start, (0.49*noise + np.sin(2*np.pi*91*t)) * np.exp(-59*t) * 0.044, -0.13)
    for i, note in enumerate([277.18, 207.65, 164.81]):
        blip(beats["result"] + 0.12 + i * 0.11, note, 0.59, 0.095)
    dry = np.zeros(len(time), dtype=np.float32)
    for start, samples in takes:
        lay(start, samples)
        index = round(start * RATE)
        dry[index:index + len(samples)] += samples
    if args.dry_voice:
        args.dry_voice.parent.mkdir(parents=True, exist_ok=True)
        write_wave(args.dry_voice, dry)

    PUBLIC.mkdir(parents=True, exist_ok=True)
    write_wave(PUBLIC / "prime-jensen-narrator-cut.wav", mix)
    (HERE / "timing.json").write_text(json.dumps(
        {"frames": frames, "beats": beats, "spoken": spoken, "captions": captions}, indent=2,
    ) + "\n")
    print(f"{frames} frames at {FPS} fps, {total:.2f}s. {beats}")


if __name__ == "__main__":
    main()
