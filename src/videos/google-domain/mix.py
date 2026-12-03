"""Synthesize the score and Foley at the animation cues and publish the 48 kHz mix."""
import json
import math
from pathlib import Path
import re
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter1d, minimum_filter1d

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "templates/audio"))

import dsp
import instruments as inst
import sfx_gen as foley

WORDS = json.loads((HERE / "voice/words.json").read_text())
TOKENS = [re.sub(r"[^a-z0-9]", "", row["word"].lower()) for row in WORDS]
FPS = 30
FRAMES = math.ceil((WORDS[-1]["e"] + .10) * FPS)
SAMPLES = dsp.ns(FRAMES / FPS)
RNG = dsp.rng(5989)

def cue(phrase):
    pattern = phrase.split()
    index = next(i for i in range(len(TOKENS)) if TOKENS[i:i+len(pattern)] == pattern)
    return WORDS[index]["s"]


def score():
    stereo = np.zeros((2, SAMPLES))
    beat = 60 / 138
    roots = [45, 45, 50, 43, 45, 48, 41, 43]
    for bar in range(math.ceil(SAMPLES / dsp.SR / (4 * beat))):
        start = bar * 4 * beat
        root = roots[bar % len(roots)]
        for pulse, interval in [(0, 0), (1.45, 7), (2.50, 0), (3.5, 12)]:
            note = inst.pluck(inst.m2f(root + interval), .38, RNG, .47, .24, .16)
            dsp.place(stereo, dsp.pan(note, -.20), start + pulse * beat, .58)
        melody = [(0.5, 19), (1.15, 14), (2, 17), (3, 14)] if bar % 2 else [(0.7, 12), (2.1, 15), (2.8, 19)]
        for pulse, interval in melody:
            note = inst.vibes(inst.m2f(root + interval), .33, RNG, .55, .24)
            dsp.place(stereo, dsp.pan(note, .19), start + pulse * beat, .38)
        for pulse in [1, 3]:
            dsp.place(stereo, dsp.pan(inst.brush(.18, RNG, .19), .29), start + pulse * beat, .28)

    times = np.arange(SAMPLES) / dsp.SR
    cancel = cue("cancels the order")
    tail = cue("twelve thousand")
    hush = np.interp(times, [cancel-.24,cancel-.06,cancel+.48,cancel+1.07,tail-.16,tail-.01],
                      [1,.12,.14,1,1,.26])
    return dsp.fades(stereo * hush, .027, .25)


def sfx():
    stereo = np.zeros((2, SAMPLES))

    def add(t, sound, level, pan=0):
        dsp.place(stereo, dsp.norm_to(dsp.pan(sound, pan), level), t)

    def fizz(duration):
        time = dsp.tt(duration)
        return dsp.fades(dsp.bp(RNG.standard_normal(len(time)), 840, 3900) * np.sin(np.pi*time/duration)**2, .02, .04)

    add(cue("google dot com for")-.025, foley.rattle(.46,RNG,density=36,heavy=False), -16, -.10)
    add(cue("google dot com for")-.025, foley.clink(RNG,f0=660,dur=.31,bright=.52), -18, -.07)
    add(cue("twelve dollars google was")-.045, inst.musicbox(inst.m2f(79), .55, RNG, .28), -18, .16)
    add(cue("its one twenty")-.075, fizz(.18), -22, -.16)
    add(cue("available")-.049, inst.glock(inst.m2f(76), .48, RNG, .26), -21, .12)
    for i,(phrase,offset) in enumerate([("the cart takes it",.028),("charged twelve",-.056),("owner about a minute",-.05)]):
        add(cue(phrase)+offset, dsp.lp(foley.hammer_hit(RNG,.20),2800), -14, -.23+i*.21)
        add(cue(phrase)+offset+.046, inst.musicbox(inst.m2f(68+i*3), .44, RNG, .28), -21, .14)
    add(cue("cancels the order")-.56, fizz(.48), -14, .22)
    add(cue("cancels the order")-.06, dsp.lp(foley.hammer_hit(RNG,.24),1120), -16, .14)
    add(cue("its already a souvenir")-.06, fizz(.29), -22, -.12)
    for i in range(5):
        add(cue("you see a domain")+.72+i*.47, dsp.lp(foley.hammer_hit(RNG,.11),690), -27, -.22+i*.05)
    add(cue("street number")-.055, inst.glock(inst.m2f(77), .39, RNG, .40), -23, .12)
    add(cue("started treating him")-.055, fizz(.26), -23, -.12)
    add(cue("six thousand and six")-.060, inst.glock(inst.m2f(76), .59, RNG, .50), -14, .17)
    add(cue("squint at the digits")-.06, foley.clink(RNG,f0=1200,dur=.21,bright=.45), -21)
    add(cue("education charity")-.25, fizz(.39), -21, .13)
    for i,midi in enumerate([72,76,81]):
        add(cue("doubles it")-.052+i*.09, inst.glock(inst.m2f(midi), .54, RNG, .43), -18, i*.10)
    add(cue("twelve thousand")-.05, dsp.lp(foley.hammer_hit(RNG,.24),1700), -16)
    return stereo * dsp.dbg(-6)


def main():
    out = ROOT / "out/google-domain"
    public = ROOT / "public/google-domain"
    out.mkdir(parents=True,exist_ok=True)
    public.mkdir(parents=True,exist_ok=True)
    dry, rate = dsp.read_wav(str(HERE / "voice/voice.wav"))
    if rate != dsp.SR:
        raise ValueError("Narration must be 48 kHz")
    voice = dsp.st(dry)[:,:SAMPLES]
    voice = dsp.fades(voice,.007,.015)
    speaking = np.zeros(SAMPLES)
    for word in WORDS:
        speaking[max(0,dsp.ns(word["s"]-.035)):dsp.ns(word["e"]+.09)] = 1
    duck = gaussian_filter1d(speaking[::48],33)
    gain = 10**(-3*np.interp(np.arange(SAMPLES),np.arange(len(duck))*48,duck)/20)
    music = dsp.norm_to(score(),dsp.integrated(voice)-12,"integrated") * gain * dsp.dbg(3)
    effects = sfx()
    mix = voice + music + effects
    normalize = dsp.dbg(-14-dsp.integrated(mix))
    mix *= normalize
    ceiling = np.minimum(1,dsp.dbg(-2.1)/np.maximum(.001,maximum_filter1d(np.abs(mix).max(0),dsp.ns(.012))))
    ceiling = minimum_filter1d(ceiling,dsp.ns(.006))
    mix *= gaussian_filter1d(ceiling[::12],18).repeat(12)[:SAMPLES]
    for name,stem in [("voice",voice),("music",music),("sfx",effects)]:
        dsp.write_wav(str(out/f"stem_{name}.wav"),stem*normalize)
    dsp.write_wav(str(public/"mix.wav"),mix)
    print(f"{FRAMES} frames, {FRAMES/FPS:.3f}s, {dsp.integrated(mix):.1f} LUFS, {dsp.true_peak(mix):.1f} dBTP")


if __name__ == "__main__":
    main()
