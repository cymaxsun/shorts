"""Synthesize the lab's score and effects against the locked picture cues."""

import json
import math
from pathlib import Path
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter1d, minimum_filter1d


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "templates/audio"))

import dsp
import instruments as inst
import sfx_gen as foley


TIMING = json.loads((HERE / "timing.json").read_text())
WORDS = json.loads((HERE / "voice/words.json").read_text())
FPS = TIMING["fps"]
SAMPLES = dsp.ns(TIMING["frames"] / FPS)
RANDOM = dsp.rng(41723)


def cue(name):
    return TIMING["cues"][name] / FPS


def score():
    out = np.zeros((2, SAMPLES))
    beat = 60 / 128
    # A spare pizzicato pattern leaves space for the delivery and the room sounds.
    progression = [50, 50, 46, 48, 50, 53, 46, 45]
    for bar in range(math.ceil(SAMPLES / dsp.SR / (4 * beat))):
        start = 4 * beat * bar
        root = progression[bar % len(progression)]
        for pulse, offset in [(0, 0), (1.5, 7), (2.5, 0), (3.5, 12)]:
            note = inst.pluck(inst.m2f(root + offset), .65, RANDOM, .34, .23, .20)
            dsp.place(out, dsp.pan(note, -.14), start + beat * pulse, .54)
        melody = [(1, 19), (2.25, 14), (3, 17)] if bar % 2 else [(1, 17), (2.5, 19)]
        for pulse, offset in melody:
            note = inst.musicbox(inst.m2f(root + offset), .5, RANDOM, .33)
            dsp.place(out, dsp.pan(note, .22), start + beat * pulse, .40)
        for pulse in [1, 3]:
            dsp.place(out, dsp.pan(inst.brush(.16, RANDOM, .16), .24), start + beat * pulse, .19)

    time = np.arange(SAMPLES) / dsp.SR
    door, reply, sign = cue("empty"), cue("yesterday"), cue("sign")
    dynamics = np.interp(time, [door - .2, door, door + .29, reply - .2, reply + .25, sign, sign + .52],
                         [1, .19, .16, .16, .86, .86, .57])
    return dsp.fades(out * dynamics, .028, .32)


def buzzer(duration):
    time = dsp.tt(duration)
    carrier = np.sin(2 * np.pi * 202 * time) + .37 * np.sin(2 * np.pi * 607 * time)
    vibration = .78 + .22 * np.sin(2 * np.pi * 51 * time)
    return dsp.fades(carrier * vibration, .008, .049)


def scrape(duration, center):
    time = dsp.tt(duration)
    noise = dsp.bp(RANDOM.standard_normal(len(time)), center * .61, center * 2.7)
    pressure = np.sin(np.pi * time / duration) ** 1.08
    edge = .56 + .34 * np.sin(time * 55 + 2.1 * np.sin(time * 24))
    return dsp.fades(noise * pressure * edge, .029, .035)


def effects():
    out = np.zeros((2, SAMPLES))

    def add(time, sound, level, pan=0):
        dsp.place(out, dsp.norm_to(dsp.pan(sound, pan), level), time)

    for event in ("hookRung", "stepRung"):
        add(cue(event) - .040, foley.hammer_hit(RANDOM, .48), -19, -.26)
    add(cue("hookGuards") - .45, foley.creak(.32, RANDOM, rough=.16, noise=.05), -26, .37)
    add(cue("hookGuards") - .21, buzzer(.21), -22, .35)
    add(cue("setup") - .085, foley.whoosh(.23, RANDOM, f_lo=550, f_hi=2520), -22)
    add(cue("cash") + .53, inst.glock(inst.m2f(81), .4, RANDOM, .42), -26, -.18)
    add(cue("buzzer") - .035, buzzer(.34), -16, .32)
    add(cue("buzzer") + .41, buzzer(.19), -22, .32)

    for i in range(6):
        add(cue("escort") + .055 + i * .24, foley.stroll_step(RANDOM, .62), -25 - i * .6, .03 + i * .075)
    add(cue("arrival") - .03, foley.creak(.35, RANDOM, rough=.16, noise=.08), -27, .36)
    for i in range(3):
        add(cue("arrival") + i * .24, foley.stroll_step(RANDOM, .76), -28, .26 - i * .09)
    for i, pan in enumerate([-.41, -.16, .08, .31]):
        time = cue("slide") + i * .055
        add(time, scrape(.42 + i * .025, 440 + 77 * i), -23, pan)
        add(time + .44, foley.stroll_step(RANDOM, .2), -25, pan)

    add(cue("relay") + .29, foley.stroll_step(RANDOM, .58), -29, .33)
    add(cue("relay") + .52, foley.stroll_step(RANDOM, .72), -29, .32)
    add(cue("move") -.035, scrape(.29, 690), -21, .27)
    for i, pan in enumerate([-.36, -.09, .13, .37]):
        add(cue("grab") - .028 + (i - 1) * .029, foley.hammer_hit(RANDOM, .36), -24, pan)
    add(cue("empty") + .10, dsp.modal(1.65, [(120, 1, .8), (239, .24, .47)], RANDOM), -36, .23)
    add(cue("returnChair") + .66, scrape(.42, 550), -25, .25)
    for i in range(5):
        add(cue("keepOff") - .55 + i * .145, scrape(.13, 1260 - 42 * i), -29, .12)
    add(cue("sign") + .25, scrape(.19, 960), -27, -.22)
    add(cue("sign") + .51, foley.hammer_hit(RANDOM, .28), -27, -.16)
    return out * dsp.dbg(-6)


def main():
    out = ROOT / "out/the-ladder-experiment/audio"
    public = ROOT / "public/the-ladder-experiment"
    out.mkdir(parents=True, exist_ok=True)
    public.mkdir(parents=True, exist_ok=True)

    dry, rate = dsp.read_wav(str(HERE / "voice/voice.wav"))
    if rate != dsp.SR:
        raise ValueError("Expected 48 kHz narration")
    voice = np.zeros((2, SAMPLES))
    dsp.place(voice, dsp.fades(dsp.st(dry), .007, .03), 0)

    speaking = np.zeros(SAMPLES)
    for word in WORDS:
        speaking[max(0, dsp.ns(word["s"] - .035)):dsp.ns(word["e"] + .065)] = 1
    envelope = gaussian_filter1d(speaking[::48], 34)
    duck = dsp.dbg(-3.7 * np.interp(np.arange(SAMPLES), np.arange(len(envelope)) * 48, envelope))
    music = dsp.norm_to(score(), dsp.integrated(voice) - 12, "integrated") * duck * dsp.dbg(3)
    sfx = effects()
    combined = voice + music + sfx
    normalization = dsp.dbg(-14 - dsp.integrated(combined))
    combined *= normalization

    lookahead = maximum_filter1d(np.abs(combined).max(0), dsp.ns(.009))
    ceiling = np.minimum(1, dsp.dbg(-2.2) / np.maximum(.0001, lookahead))
    ceiling = minimum_filter1d(ceiling, dsp.ns(.009))
    combined *= gaussian_filter1d(ceiling[::12], 12).repeat(12)[:SAMPLES]
    for name, stem in [("voice", voice), ("music", music), ("sfx", sfx)]:
        dsp.write_wav(str(out / f"stem_{name}.wav"), stem * normalization)
    dsp.write_wav(str(public / "mix.wav"), combined)
    print(f"{SAMPLES / dsp.SR:.3f}s · {dsp.integrated(combined):.1f} LUFS · {dsp.true_peak(combined):.1f} dBTP")


if __name__ == "__main__":
    main()
