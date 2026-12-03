"""Mix the narration, original score, and Foley against the locked shot times."""
import json
from pathlib import Path
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter1d, minimum_filter1d
from scipy.signal import resample_poly

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "templates/audio"))

from dsp import SR, bp, dbg, fades, integrated, ns, pan, place, read_wav, rng, st, true_peak, tt, write_wav
from instruments import glock, m2f, pad, pluck
from sfx_gen import bird_chirps, stroll_step, whoosh

CUES = json.loads((HERE / "timing.json").read_text())
TRACKS = ROOT / "public/holding-hands-add-on"
LENGTH = round(np.ceil(CUES["end"] * 30) / 30 * SR)


def stereo():
    return np.zeros((2, LENGTH))


def click(r, rising=True):
    t = tt(.12)
    body = np.sin(2 * np.pi * (790 if rising else 390) * t) * np.exp(-56 * t)
    tip = bp(r.normal(size=len(t)), 1420, 2600) * np.exp(-92 * t)
    return fades(body * .61 + tip * .39, .005, .04)


def score(r):
    music = stereo()
    chords = [(55, 62, 71), (52, 59, 67), (48, 55, 64), (50, 57, 69)]
    beat = .62
    for start, end, offset in [(0, CUES["almost"], 0), (CUES["returnPark"] + .29, CUES["payment"], 2)]:
        part = stereo()
        for bar, when in enumerate(np.arange(start + .06, end, beat * 4)):
            chord = chords[(bar + offset) % len(chords)]
            place(part, st(pad([m2f(n) for n in chord], 2.3, r=r, warm=1240, att=.18, rel=.55)), when, .53)
            for i, pitch in enumerate([chord[0], chord[1], chord[2], chord[1] + 12, chord[2]]):
                onset = when + (0, .62, 1.04, 1.57, 2.04)[i]
                if onset < end:
                    place(part, pan(pluck(m2f(pitch), r=r, dur=.53, bright=.38), -.23 + i * .11), onset, .26 - i * .025)
        lo, hi = ns(start), ns(end)
        music[:, lo:hi] += fades(part[:, lo:hi], .10, .055 if start == 0 else .26)
    for i, when in enumerate(np.arange(CUES["booking"] + .21, CUES["movie"] - .15, .79)):
        pitch = [57, 64, 60, 64, 55, 62, 59, 62][i % 8]
        place(music, pan(pluck(m2f(pitch), r=r, dur=.39, bright=.29), .11), when, .14)
    return music


def effects(r):
    foley = stereo()
    for start, end in [(0, CUES["almost"] - .16), (CUES["walking"], CUES["firstMove"] + .13)]:
        for i, when in enumerate(np.arange(start + .08, end, .35)):
            place(foley, pan(stroll_step(r, scuff=.42), (-.23, .19)[i % 2]), when, .23)
    for a, b in [(0, CUES["almost"]), (CUES["returnPark"], CUES["payment"])]:
        place(foley, st(fades(bird_chirps(b - a, r, density=.32), .12, .14)), a, .13)
    place(foley, pan(whoosh(.34, r, f_lo=540, f_hi=3400), -.24), CUES["sleeve"] - .20, .11)
    place(foley, pan(whoosh(.5, r, f_lo=440, f_hi=2400), .19), CUES["booking"] - .13, .23)
    place(foley, st(click(r)), CUES["select"], .30)
    place(foley, st(click(r, False)), CUES["consent"], .30)
    place(foley, pan(whoosh(.44, r, f_lo=440, f_hi=2300), -.14), CUES["returnPark"] - .08, .17)
    place(foley, st(click(r)), CUES["tap"], .41)
    place(foley, pan(glock(m2f(81), .54, r, dur=.37), .12), CUES["tap"] + .012, .17)
    return foley


def main():
    r = rng(411)
    narration = stereo()
    recorded, sample_rate = read_wav(str(HERE / "voice/voice.wav"))
    if sample_rate != SR or recorded.shape[0] != 1 or recorded.shape[1] > LENGTH:
        raise ValueError("Expected mono 48 kHz narration within the composition duration")
    place(narration, recorded, 0)
    narration *= dbg(-15 - integrated(narration))
    activity = gaussian_filter1d(maximum_filter1d(np.max(np.abs(narration), axis=0), ns(.105)), ns(.037))
    duck = 1 - .49 * np.clip(activity * 7.2, 0, 1)
    music = score(r) * dbg(3) * duck
    music *= dbg(-26 - integrated(music))
    foley = effects(r) * dbg(-6)
    mix = narration + music + foley
    mix *= dbg(-14 - integrated(mix))
    oversampled = resample_poly(mix, 4, 1, axis=-1)
    peaks = np.abs(oversampled).reshape(2, -1, 4).max(axis=(0, 2))
    ceiling = -1.2
    bound = np.minimum(1, dbg(ceiling) / np.maximum(peaks, 1e-9))
    lookahead = minimum_filter1d(bound, 2 * ns(.008) + 1)
    mix *= np.minimum(bound, gaussian_filter1d(lookahead, ns(.004)))
    mix *= dbg(min(0, ceiling - true_peak(mix)))
    TRACKS.mkdir(parents=True, exist_ok=True)
    write_wav(str(TRACKS / "mix.wav"), mix, bits=16)
    print(f"{LENGTH / SR:.2f}s, {integrated(mix):.1f} LUFS, {true_peak(mix):.1f} dBTP")


if __name__ == "__main__":
    main()
