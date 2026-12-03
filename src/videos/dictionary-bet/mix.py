"""Render the original score and timed Foley for The dictionary bet."""
import json
import math
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d, minimum_filter1d

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / "out/dictionary-bet"
PUBLIC = ROOT / "public/dictionary-bet"
sys.path.insert(0, str(ROOT / "templates/audio"))

from dsp import bp, dbg, fades, integrated, ns, pan, place, read_wav, rng, st, true_peak, tt, write_wav
from instruments import brush, glock, m2f, pluck, vibes
from sfx_gen import chain_groan, clink, creak, push_thump, rattle, whoosh, wood_crack


def timeline():
    source = """
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (mod, path) => {
  const {outputText} = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, esModuleInterop: true}
  });
  mod._compile(outputText, path);
};
const {cue, flips, coinPours, flashFrames, shots, FPS, frames} = require('./src/videos/dictionary-bet/story.ts');
console.log(JSON.stringify({cue, flips, coinPours, flashFrames, shots, FPS, frames}));
"""
    return json.loads(subprocess.check_output(["node", "-e", source], cwd=ROOT))


def motor(duration, random, ramp_time=.66):
    time = tt(duration)
    ramp = np.clip(time / ramp_time, 0, 1) ** .7
    frequency = 33 + ramp * 27 + 2.2 * np.sin(time * 4)
    phase = 2 * np.pi * np.cumsum(frequency) / 48000
    air = bp(random.normal(size=len(time)), 110, 580)
    signal = .30 * np.sin(phase) + .19 * np.sin(phase * 2) + .11 * np.sin(phase * 3) + .16 * air
    return fades(signal * (.44 + .56 * ramp), .13, .32)


def score(seconds, cue, random):
    stem = np.zeros((2, ns(seconds)))
    beat = .435
    roots = (43, 48, 45, 50, 43, 47, 48, 50)
    phrases = (
        ((.5, 67), (1.25, 70), (2, 74), (3.1, 69)),
        ((.75, 72), (1.7, 76), (3, 74), (3.5, 72)),
        ((.5, 69), (1.5, 72), (2.2, 76), (3.2, 77)),
        ((0, 74), (1.25, 69), (2.5, 66)),
    )
    for bar in range(math.ceil(seconds / (4 * beat))):
        start = .10 + bar * 4 * beat
        for i in range(4):
            pitch = roots[bar % len(roots)] + (7 if i % 2 else 0)
            bass = pluck(m2f(pitch), vel=.68, dur=.38, r=random, bright=.19)
            place(stem, pan(bass, -.16), start + i * beat, .39)
            if i % 2:
                place(stem, pan(brush(vel=.37, dur=.22, r=random), .33), start + i * beat, .12)
        for note_time, pitch in phrases[bar % len(phrases)]:
            bell = vibes(m2f(pitch), vel=.42, r=random, dur=.59, trem_depth=.15)
            place(stem, pan(bell, .23), start + note_time * beat, .21)

    tucked = np.ones(stem.shape[-1])
    tucked[ns(cue["tow"]):ns(cue["youSee"])] = .63
    tucked[ns(cue["collect"]):] = .34
    grid = np.arange(0, stem.shape[-1], 240)
    stem *= np.interp(np.arange(stem.shape[-1]), grid, gaussian_filter1d(tucked[grid], 7.2))
    return fades(stem, .08, .16)


def effects(seconds, cue, flips, pours, random):
    stem = np.zeros((2, ns(seconds)))
    for i, (start, end) in enumerate(flips):
        paper = whoosh(.17 if i < 4 else .218, random, f_lo=630, f_hi=3400, tail=.32)
        place(stem, pan(paper, .23 if i % 2 else -.25), start + (end - start) * .45, .13)
    for i in range(12):
        coin = clink(random, f0=900 + random.uniform(0, 530), dur=.18)
        pour = pours[i * 2 + i % 2]
        stereo = random.uniform(-.12, .12) + (-.22 if pour["side"] == 0 else .20)
        place(stem, pan(coin, stereo), pour["land"], .20)
    place(stem, pan(creak(.48, random), .24), cue["yank"] + .07, .21)
    place(stem, pan(push_thump(random), .19), cue["shin"], .38)
    place(stem, pan(creak(max(.38, cue["floor"] - cue["tip"]), random), -.13), cue["tip"] - .12, .37)
    place(stem, st(wood_crack(random)), cue["tableImpact"], .60)
    place(stem, pan(rattle(.42, random, density=21), -.25), cue["tableImpact"] + .05, .26)
    runtime = cue["tow"] - cue["trucks"] - .04
    place(stem, pan(motor(runtime, random), -.46), cue["trucks"] + .03, .39)
    place(stem, pan(motor(runtime - .10, random), .40), cue["trucks"] + .07, .35)
    hiss_duration = max(.20, cue["tow"] - cue["smoke"])
    hiss = whoosh(hiss_duration, random, f_lo=920, f_hi=4200, tail=.37)
    place(stem, pan(hiss, .25), cue["smoke"] - .05, .24)
    pull = max(.55, cue["lift"] - cue["tow"] + .48)
    place(stem, pan(motor(pull, random, .56), .32), cue["tow"] + .18, .32)
    place(stem, pan(chain_groan(max(.50, pull - .32), random), .04), cue["tow"] + .42, .19)
    for key, stereo in [("press", -.14), ("harder", .18), ("hundreds", 0)]:
        place(stem, pan(whoosh(.50, random, f_lo=330, f_hi=2600), stereo), cue[key] - .05, .18)
    place(stem, pan(push_thump(random), .21), cue["collect"] - .26, .24)
    place(stem, pan(rattle(.51, random, density=24), -.25), cue["collect"] - .08, .18)
    place(stem, pan(creak(.34, random), .16), cue["offer"] + .10, .16)
    place(stem, pan(clink(random, f0=1040, dur=.14), .22), cue["fork"] + .07, .16)
    place(stem, pan(glock(m2f(79), .50, random, dur=.42), .25), cue["fork"] + .06, .13)
    place(stem, pan(creak(.42, random), .28), cue["drag"] + .06, .30)
    place(stem, pan(creak(.38, random), -.16), cue["both"] + .15, .23)
    place(stem, pan(push_thump(random), -.11), cue["floor"], .35)
    return stem


def main():
    data = timeline()
    cue = data["cue"]
    seconds = data["frames"] / data["FPS"]
    random = rng(94011)
    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    voice, sample_rate = read_wav(str(HERE / "voice/voice.wav"))
    if sample_rate != 48000 or voice.shape[-1] > ns(seconds) + ns(.035):
        raise ValueError("Voice does not fit the 48 kHz picture timeline")
    spoken = np.zeros((2, ns(seconds)))
    place(spoken, st(voice.reshape(-1)), 0)
    backing = score(seconds, cue, random)
    foley = effects(seconds, cue, data["flips"], data["coinPours"], random)
    voice_level = integrated(spoken)
    backing *= dbg(voice_level - 18 - integrated(backing) + 3)
    foley *= dbg(voice_level - 10 - integrated(foley) - 6)
    grid = np.arange(0, spoken.shape[-1], 240)
    levels = np.add.reduceat(np.abs(spoken[0]), grid) / 240
    voice_env = np.interp(np.arange(spoken.shape[-1]), grid, gaussian_filter1d(levels, 9.4))
    backing *= 1 - .31 * np.clip(voice_env * 19, 0, 1)
    master = spoken + backing + foley
    master *= dbg(-14 - integrated(master))
    limit = dbg(-1.4)
    bound = np.minimum(1, limit / np.maximum(np.max(np.abs(master), axis=0), 1e-8))
    master *= np.minimum(bound, gaussian_filter1d(minimum_filter1d(bound, 2 * ns(.006) + 1), ns(.003)))
    master *= dbg(min(0, -1.2 - true_peak(master)))
    for name, track, directory in [
        ("mix", master, PUBLIC), ("stem_music", backing, OUT),
        ("stem_sfx", foley, OUT), ("stem_voice", spoken, OUT),
    ]:
        write_wav(str(directory / (name + ".wav")), track)
    cues = ["# Sound cues", "", "| Time | Cue |", "| --- | --- |"]
    for key, label in [
        ("page", "Page flips"), ("gold", "Coins land in the tray"), ("shin", "First table impact"),
        ("floor", "Books and table hit the floor"), ("trucks", "Pickup engines"),
        ("smoke", "Tires lose grip"), ("tow", "Winch and cable strain"),
        ("press", "Pressure arrows"), ("collect", "Gold scooped up"), ("fork", "Fork placed on table"),
    ]:
        cues.append(f"| {cue[key]:06.2f} s | {label} |")
    (HERE / "cues.md").write_text("\n".join(cues) + "\n")
    print(f"{seconds:.3f}s, {integrated(master):.2f} LUFS, {true_peak(master):.2f} dBTP")


if __name__ == "__main__":
    main()
