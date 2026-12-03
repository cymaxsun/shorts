"""Score, Foley, and final stereo mix for the statistics short."""
import json
import math
from pathlib import Path
import re
import sys

import numpy as np
from scipy import ndimage

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "templates" / "audio"))

import dsp
import instruments as inst
import sfx_gen as foley

WORDS = json.loads((HERE / "voice" / "words.json").read_text())
FPS = 30
FRAMES = math.ceil((WORDS[-1]["e"] + .74) * FPS)
DURATION = FRAMES / FPS
SAMPLES = dsp.ns(DURATION)
RNG = dsp.rng(649)
OUT = ROOT / "out" / "im-actually-cursed"
PUBLIC = ROOT / "public" / "im-actually-cursed"


def cue(phrase, offset=0):
    tokens = [re.sub(r"[^a-z0-9']", "", word["word"].lower()) for word in WORDS]
    query = phrase.split()
    index = next(i for i in range(len(tokens)) if tokens[i:i + len(query)] == query)
    return WORDS[index + offset]["s"]


def music():
    out = np.zeros((2, SAMPLES))
    tempo = .4918
    roots = [45, 48, 41, 43, 45, 46, 48, 43]
    for bar in range(math.ceil(DURATION / (tempo * 4))):
        t = bar * tempo * 4
        root = roots[bar % len(roots)]
        for beat, shift in [(0, 0), (1.54, 7), (2.48, 0)]:
            note = inst.pluck(inst.m2f(root + shift), .54, RNG, .42, .23, .19)
            dsp.place(out, dsp.pan(note, -.17), t + beat * tempo, .47)
        for beat, shift in [(0.46, 14), (1., 17), (2.27, 12), (3.25, 19)] if bar % 2 == 0 else [(1.22, 14), (2.72, 12)]:
            note = inst.vibes(inst.m2f(root + shift), .35, RNG, .71, .29)
            dsp.place(out, dsp.pan(note, .21), t + beat * tempo, .32)
        for beat in [1, 3]:
            dsp.place(out, dsp.pan(inst.brush(.26, RNG, .16), .30), t + beat * tempo, .26)
    queen = cue("a queen of course", 1)
    time = np.arange(SAMPLES) / dsp.SR
    hush = np.interp(time, [queen-.32, queen-.06, queen+.51, queen+.96], [1,.08,.08,1])
    return dsp.fades(out * hush, .10, .65)


def effects():
    out = np.zeros((2, SAMPLES))

    def add(t, sound, loudness, pan=0):
        dsp.place(out, dsp.norm_to(dsp.pan(sound, pan), loudness), t)

    def paper(dur):
        time = dsp.tt(dur)
        noise = dsp.bp(RNG.standard_normal(len(time)), 880, 3400)
        envelope = np.sin(np.pi * time / dur) ** 1.1
        return dsp.fades(noise * envelope, .012, .05)

    add(cue("forty ways")-.18, paper(.23), -22, .14)
    roll = cue("you roll three dice")
    add(roll+.08, foley.rattle(.68, RNG, density=24, heavy=False), -23, -.21)
    for i in range(3):
        t = cue("six six six", i)-.045
        add(t, foley.clink(RNG, f0=860+170*i, dur=.13, bright=.3)
            + dsp.lp(foley.hammer_hit(RNG,.25)[:dsp.ns(.13)],1600)*.35, -18, (i-1)*.22)
    add(cue("six six six", 2)+.1, inst.timpani(inst.m2f(42), .3, RNG, .49), -25, -.11)
    add(cue("you slide the whole")-.17, foley.creak(.54, RNG, rate0=74, rate1=62), -24, -.28)
    for t in [cue("you ask him to deal"), cue("shuffle twice")-.13]:
        add(t, paper(.40), -18, .24)
    for phrase in ["a five a six", "a six a seven", "a seven and an eight", "and an eight"]:
        add(cue(phrase, 2 if phrase == "and an eight" else 1)-.035, paper(.13), -21, .12)
    add(cue("you lift the last")+.06, paper(.52), -24, -.12)
    q = cue("a queen of course", 1)
    add(q-.012, foley.wood_crack(RNG)[:dsp.ns(.16)], -19, .04)
    add(q+.08, inst.pluck(inst.m2f(45), .43, RNG, .55, .30, .24), -21, .03)
    add(cue("spread out the cards"), paper(.49), -23, .10)
    add(cue("other forty",1)+.18, dsp.lp(foley.hammer_hit(RNG,.34),1150), -19, .22)
    for i in range(3):
        add(cue("two four one",i)-.08, foley.clink(RNG,f0=720+i*50,dur=.10,bright=.32), -22, .18+i*.08)
    add(cue("one in two hundred"), inst.musicbox(inst.m2f(74), .36, RNG, .45), -23, .02)
    add(cue("queen onto the pile",1)+.025, paper(.18), -22, .09)
    add(cue("you fish it back out",1)+.07, paper(.28), -23, -.18)
    add(cue("that's just cope")+.06, dsp.lp(foley.clink(RNG,f0=1150,dur=.11,bright=.28),1900), -27, .26)
    return out * dsp.dbg(-6)


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    PUBLIC.mkdir(parents=True,exist_ok=True)
    dry, rate = dsp.read_wav(str(HERE / "voice" / "voice.wav"))
    if rate != dsp.SR:
        raise ValueError("Use the 48 kHz narration track")
    voice = np.zeros((2,SAMPLES))
    voice[:, :min(SAMPLES,dry.shape[1])] = dsp.st(dry)[:, :SAMPLES]
    voice = dsp.fades(voice,.008,.07)

    speaking = np.zeros(SAMPLES)
    for word in WORDS:
        speaking[max(0,dsp.ns(word["s"]-.03)):min(SAMPLES,dsp.ns(word["e"]+.09))] = 1
    duck = ndimage.gaussian_filter1d(speaking[::48],34)
    gain = 10 ** (-3.2*np.interp(np.arange(SAMPLES), np.arange(len(duck))*48, duck)/20)
    accompaniment = dsp.norm_to(music(),dsp.integrated(voice)-13,"integrated") * dsp.dbg(3) * gain
    sfx = effects()
    combined = voice + accompaniment + sfx
    normalize = dsp.dbg(-14-dsp.integrated(combined))
    combined *= normalize
    peaks = ndimage.maximum_filter1d(np.max(np.abs(combined),axis=0),dsp.ns(.011),mode="nearest")
    ceiling = np.minimum(1,dsp.dbg(-2.4)/np.maximum(peaks,.001))
    ceiling = ndimage.minimum_filter1d(ceiling,dsp.ns(.005),mode="nearest")
    combined *= ndimage.gaussian_filter1d(ceiling[::12],18).repeat(12)[:SAMPLES]
    for name, samples in {"voice":voice, "music":accompaniment, "sfx":sfx}.items():
        dsp.write_wav(str(OUT / f"stem_{name}.wav"),samples*normalize)
    dsp.write_wav(str(PUBLIC / "mix.wav"),combined)
    print(f"{FRAMES} frames, {DURATION:.3f}s, {dsp.integrated(combined):.1f} LUFS, {dsp.true_peak(combined):.1f} dBTP")


if __name__ == "__main__":
    main()
