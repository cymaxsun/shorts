"""Synthesize the Aqua-Line score and effects, and mix them under the Mike take."""
import json
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "templates" / "audio"))

import dsp
import instruments as inst
import sfx_gen as fx

OUT = ROOT / "out" / "aqua-line" / "rebuild"
PUBLIC = ROOT / "public" / "aqua-line"
DURATION = 1841 / 30
SAMPLES = dsp.ns(DURATION)
BEAT = 60 / 133
RNG = dsp.rng(1827)


def score():
    result = np.zeros((2, SAMPLES))
    roots = [45, 48, 43, 50, 45, 41, 48, 43]
    motif = [(0, 0), (1, 7), (1.5, 12), (2.5, 9), (3.25, 7)]
    for bar_no in range(36):
        start = bar_no * BEAT * 4 + .052
        if start >= DURATION:
            break
        root = roots[bar_no % len(roots)]
        underwater = 17.5 <= start <= 40.70
        soft = 6.8 <= start < 9.5
        bass = root - (5 if root >= 50 else 0)
        for beat, pitch in [(0, bass), (2, bass + 7)]:
            note = inst.pluck(inst.m2f(pitch), .50, RNG, .48, .26)
            dsp.place(result, dsp.pan(note, -.10), start + beat * BEAT, .54)
        for beat in [1, 3]:
            note = inst.brush(.27 if soft else .37, RNG, .18)
            dsp.place(result, dsp.pan(note, .24), start + beat * BEAT, .32)
        for beat, offset in motif if bar_no % 2 == 0 else [(0.5, 7), (1.75, 5), (3, 0)]:
            pitch = inst.m2f(root + 12 + offset)
            if underwater:
                note = inst.vibes(pitch, .32, RNG, .8, .44)
            elif soft or start >= 54.6:
                note = inst.musicbox(pitch, .37, RNG, .63)
            else:
                note = inst.pluck(pitch, .32, RNG, .57, .28, .21)
            dsp.place(result, dsp.pan(note, .28 if bar_no % 2 else -.25), start + beat * BEAT, .42)
        if bar_no % 2 == 1:
            bed = inst.pad([inst.m2f(root + i) for i in [0, 7, 12, 16]], BEAT * 3.15, .20, RNG, .20, .5)
            dsp.place(result, bed, start + .17, .22)
    for sp in [.125, 42.9, 60.71]:
        dsp.place(result, dsp.pan(inst.glock(inst.m2f(76), .24, RNG, .8), .09), sp, .36)
    return dsp.fades(result, .12, .19)


def effects():
    result = np.zeros((2, SAMPLES))

    def cue(time, sound, reference_lufs, position=0):
        dsp.place(result, dsp.norm_to(dsp.pan(sound, position), reference_lufs), time)

    def engine(duration, start, end):
        t = dsp.tt(duration)
        hz = start + (end - start) * dsp.ramp(len(t), "cos")
        p = dsp.phase(hz)
        signal = sum(np.sin(p * k) / k ** 1.35 for k in range(1, 8))
        signal = signal * .18 + dsp.lp(RNG.normal(0, .55, len(t)), 579)
        return dsp.fades(signal, .18, .41)

    def horn(duration):
        t = dsp.tt(duration)
        return dsp.fades(np.sin(2*np.pi*81*t) + .35*np.sin(2*np.pi*162*t) + .16*np.sin(2*np.pi*240*t), .16, .35)

    cue(.12, horn(1.19), -21, -.24)
    cue(.76, fx.whoosh(.93, RNG, peak=.24, f_lo=156, f_hi=1290), -22)
    for when, p in [(4.41, -.28), (7.02, .12), (42.55, -.28), (48.65, .31), (54.69, -.25)]:
        cue(when, engine(1.48, 86, 58), -22, p)
    cue(8.08, fx.whoosh(1.10, RNG, peak=.29, f_lo=102, f_hi=1230), -24, -.18)
    cue(9.79, horn(1.24), -22, .20)
    cue(12.40, fx.whoosh(2.26, RNG, peak=.65, f_lo=138, f_hi=2370), -19, -.14)
    cue(18.23, fx.chain_groan(1.17, RNG, .45, .72), -24, -.22)
    cue(20.05, fx.clink(RNG, f0=1180, dur=.15), -24, -.33)
    cue(24.70, engine(3.72, 37, 81), -19, -.10)
    for when in [25.69, 26.22, 26.81, 27.26]:
        cue(when, fx.hammer_hit(RNG, .56), -22, .19)
    cue(28.06, fx.whoosh(2.24, RNG, peak=.25, f_lo=155, f_hi=770), -23, .29)
    cue(30.69, fx.bubbles(2.40, RNG, 47, f_lo=190, f_hi=720), -22, .25)
    for when in [34.55, 35.53]:
        cue(when, fx.chain_groan(1.24, RNG, .43, .73), -23, -.13)
    cue(38.06, fx.hammer_hit(RNG,.84), -20, .11)
    cue(39.51, engine(1.13, 47, 72), -23, -.10)
    for when in [1.4, 10.65, 45.55, 52.51]:
        bed = dsp.fades(fx.water_bed(2.7, RNG, close=.6), .3, .33)
        dsp.place(result, dsp.norm_to(dsp.st(bed), -31, "integrated"), when)
    cue(43.10, fx.whoosh(.70, RNG, peak=.25, f_lo=520, f_hi=2190), -21, .12)
    cue(60.17, fx.clink(RNG, f0=890, dur=.18), -24, .19)
    return result * dsp.dbg(-6)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    dry, rate = dsp.read_wav(str(HERE / "voice" / "voice.wav"))
    if rate != dsp.SR or dry.shape[1] > SAMPLES:
        raise ValueError("The narration must be 48 kHz and fit the picture.")
    voice = np.zeros((2, SAMPLES))
    voice[:, :dry.shape[1]] = dsp.st(dry)
    words = json.loads((HERE / "voice" / "words.json").read_text())
    speaking = np.zeros(SAMPLES)
    for word in words:
        lo = max(0, dsp.ns(word["s"] - .045))
        hi = min(SAMPLES, dsp.ns(word["e"] + .125))
        speaking[lo:hi] = 1
    duck = ndimage.gaussian_filter1d(speaking[::48], 35)
    gain = 10 ** (-3 * np.interp(np.arange(SAMPLES), np.arange(len(duck)) * 48, duck) / 20)
    music = dsp.norm_to(score(), dsp.integrated(voice) - 13, "integrated") * dsp.dbg(3) * gain
    sfx = effects()
    combined = voice + music + sfx
    normalize = dsp.dbg(-14 - dsp.integrated(combined))
    combined *= normalize

    peaks = ndimage.maximum_filter1d(np.max(np.abs(combined), axis=0), dsp.ns(.011), mode="nearest")
    limited = np.minimum(1, dsp.dbg(-1.5) / np.maximum(peaks, .001))
    limited = ndimage.minimum_filter1d(limited, dsp.ns(.005), mode="nearest")
    combined *= ndimage.gaussian_filter1d(limited[::12], 18).repeat(12)[:SAMPLES]
    for name, samples in {"voice":voice, "music":music, "sfx":sfx}.items():
        dsp.write_wav(str(OUT / f"stem_{name}.wav"), samples * normalize)
    dsp.write_wav(str(PUBLIC / "mix.wav"), combined)
    print(f"{SAMPLES} samples at {dsp.SR} Hz, {dsp.integrated(combined):.1f} LUFS, {dsp.true_peak(combined):.1f} dBTP")


if __name__ == "__main__":
    main()
