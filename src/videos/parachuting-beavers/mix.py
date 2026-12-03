"""Build the short's score and Foley at the same cues as the Remotion cut."""
import json
import math
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d, minimum_filter1d
from scipy.signal import resample_poly

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / "out/parachuting-beavers"
PUBLIC = ROOT / "public/parachuting-beavers"
sys.path.insert(0, str(ROOT / "templates/audio"))

from dsp import bp, dbg, fades, integrated, ns, pan, place, read_wav, rng, st, true_peak, tt, write_wav
from instruments import brush, fife, glock, m2f, pluck
from sfx_gen import bird_chirps, flag_flutter, hammer_hit, rattle, stroll_step, water_bed, whoosh


def picture():
    script = """
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {compilerOptions: {
    module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022
  }}).outputText;
  module._compile(output, filename);
};
const {EV, FPS, FRAMES} = require('./src/videos/parachuting-beavers/story.ts');
console.log(JSON.stringify({EV, FPS, FRAMES}));
"""
    return json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT))


def motor(duration, r):
    t = tt(duration)
    phase = 2 * np.pi * (41 * t + 1.6 * np.sin(t * 1.34))
    air = bp(r.standard_normal(len(t)), 85, 650)
    return fades(.38 * np.sin(phase) + .21 * np.sin(phase * 2) + .12 * np.sin(phase * 3) + .08 * air,
                 .08, .33)


def snort(r):
    t = tt(.47)
    noise = bp(r.standard_normal(len(t)), 200, 1350)
    body = np.sin(2 * np.pi * (127 * t - 53 * t * t))
    roll = .62 + .38 * np.sin(t * 108)
    return fades((.63 * noise + .37 * body) * roll * np.exp(-5.4 * t), .035, .10)


def score(length, duration, ev, r):
    stem = np.zeros((2, length))
    beat = .445
    roots = [45, 41, 48, 43, 45, 41, 43, 40]
    tune = [
        [(0, 69), (.75, 72), (1.5, 76), (2.5, 74), (3.25, 72)],
        [(0, 69), (1.5, 72), (2.25, 77), (3.0, 76)],
        [(0, 67), (.75, 72), (1.75, 76), (2.75, 79)],
        [(0, 74), (1.25, 71), (2.25, 67), (3.5, 71)],
    ]
    for bar in range(math.ceil(duration / (4 * beat))):
        start = .12 + bar * 4 * beat
        root = roots[bar % len(roots)]
        for count in range(4):
            pitch = root if count % 2 == 0 else root + 7
            place(stem, pan(pluck(m2f(pitch), r=r, dur=.32, bright=.39), -.17),
                  start + count * beat, .46 if count % 2 == 0 else .29)
            if count % 2:
                place(stem, pan(brush(r=r, vel=.35, dur=.22), .31), start + count * beat, .14)
        for count, pitch in tune[bar % len(tune)]:
            onset = start + count * beat
            place(stem, pan(pluck(m2f(pitch), r=r, dur=.52, bright=.63), .32), onset, .34)
            if bar % 4 == 2:
                place(stem, pan(fife(m2f(pitch), .14, vel=.45, r=r), -.29), onset + .02, .075)
    entrance = ev["flash"] / 30
    stem[:, :ns(entrance)] *= .18
    stem[:, ns(ev["liveDrop"]):ns(ev["inflates"])] *= .53
    end = ns(ev["branch"] + .35)
    stem[:, end:] *= np.linspace(1, .15, length - end)
    place(stem, pan(glock(m2f(81), .56, r, dur=.71), .14), ev["finish"], .23)
    return fades(stem, .09, .12)


def master(track):
    track *= dbg(-14 - integrated(track))
    oversampled = resample_poly(track, 4, 1, axis=-1)
    peaks = np.abs(oversampled).reshape(2, -1, 4).max(axis=(0, 2))
    ceiling = -1.2
    bound = np.minimum(1, dbg(ceiling) / np.maximum(peaks, 1e-9))
    lookahead = minimum_filter1d(bound, 2 * ns(.008) + 1)
    track *= np.minimum(bound, gaussian_filter1d(lookahead, ns(.004)))
    track *= dbg(min(0, ceiling - true_peak(track)))
    return track


def main():
    data = picture()
    ev = data["EV"]
    duration = data["FRAMES"] / data["FPS"]
    length = ns(duration)
    r = rng(1948)
    OUT.mkdir(exist_ok=True, parents=True)
    PUBLIC.mkdir(exist_ok=True, parents=True)
    voice, sample_rate = read_wav(str(HERE / "voice/voice.wav"))
    if sample_rate != 48000:
        raise ValueError("The narration must be 48 kHz")
    narration = np.zeros((2, length))
    place(narration, st(voice), 0)
    voice_lufs = integrated(narration)

    music = score(length, duration, ev, r)
    music *= dbg(voice_lufs - 13 - integrated(music) + 3)
    words = json.loads((HERE / "voice/words.json").read_text())
    speaking = np.zeros(math.ceil(duration * 200) + 1)
    for word in words:
        speaking[max(0, int((word["s"] - .06) * 200)):int((word["e"] + .09) * 200)] = 1
    envelope = gaussian_filter1d(speaking, 12)
    music *= dbg(-2.8 * np.interp(np.arange(length) / 240, np.arange(len(envelope)), envelope))

    sfx = np.zeros_like(narration)
    cues = []

    def effect(name, time, sound, peak, side=0):
        sound = np.asarray(sound)
        gain = dbg(peak - 6) / max(np.max(np.abs(sound)), 1e-6)
        place(sfx, pan(sound, side) if sound.ndim == 1 else sound, time, gain)
        cues.append((round(time, 3), name))

    effect("Cabin engine", 0, motor(ev["flash"] / data["FPS"] + .04, r), -9, -.12)
    effect("Box slides and drops", ev["hookDrop"] - .21, whoosh(.58, r, peak=.23), -7, -.15)
    effect("Opening flash", ev["flash"] / data["FPS"] - .04, whoosh(.30, r, peak=.045, f_hi=3200), -13)
    effect("Floodwater", ev["flood"] - .75, water_bed(2.05, r, close=.35), -24)
    effect("Creekside birds", ev["elmo"], bird_chirps(3.0, r, density=.73), -27, .4)
    effect("Truck passes", ev["truck"] - .06, motor(ev["horse"] - ev["truck"] + .09, r), -15, -.25)
    for i in range(5):
        effect("Packhorse hoof", ev["horse"] + .11 + i * .43, stroll_step(r, .62), -16, (-1) ** i * .24)
    effect("Packhorse snort", ev["horseReact"] + .06, snort(r), -10, .28)
    effect("Test plane", ev["dummy"] - .34, motor(1.4, r), -14)
    effect("Dummy crate", ev["dummy"] - .06, whoosh(.63, r, peak=.12), -11, -.14)
    effect("Crate lid closes", ev["liveDrop"] - .54, hammer_hit(r, .65), -11, .12)
    effect("First live drop", ev["liveDrop"] - .06, whoosh(.98, r, peak=.13, tail=.43), -7)
    effect("Parachute snaps open", ev["inflates"] - .025, flag_flutter(.45, r), -8, -.12)
    for k in ["lands", "repeatA", "repeatB"]:
        effect("Crate touches down", ev[k], hammer_hit(r, .7), -6)
    effect("Box swings open", ev["lid"], rattle(.32, r, density=37, heavy=True), -12, .18)
    for offset in [.09, .28, .47, .69]:
        effect("Geronimo walks out", ev["walk"] + offset, stroll_step(r, .39), -20, .19)
    for k in ["retrieve", "collect"]:
        effect("Crew approaches", ev[k] + .43, stroll_step(r, .75), -17, -.37)
    effect("Geronimo climbs in", ev["climbs"] + .31, rattle(.33, r, density=23), -16, .05)
    effect("Canopy slackens", ev["slack"], flag_flutter(.51, r), -16, -.22)
    effect("Relocation flight", ev["fleet"], motor(ev["fleetDrop"] - ev["fleet"] + 1, r), -17, -.31)
    effect("Backcountry birds", ev["release"], bird_chirps(ev["dam"] - ev["release"], r, density=.8), -26, .28)
    effect("Creek at the dam", ev["dam"], water_bed(duration - ev["dam"], r, close=.55), -24, .12)
    effect("Last branch lands", ev["finish"], hammer_hit(r, .39), -12, -.13)

    mixed = master(narration + music + fades(sfx, .015, .13))
    write_wav(str(PUBLIC / "mix.wav"), mixed)
    for name, track in [("voice", narration), ("music", music), ("sfx", sfx)]:
        write_wav(str(OUT / f"stem_{name}.wav"), track)
    lufs = integrated(mixed)
    dbtp = true_peak(mixed)
    cue_text = "\n".join(f"| {time:.3f} | {name} |" for time, name in sorted(cues))
    (HERE / "cues.md").write_text(
        f"# Sound cues\n\n48 kHz stereo. {duration:.3f} seconds. "
        f"{lufs:.1f} LUFS integrated and {dbtp:.1f} dBTP.\n\n"
        "The score uses the bridge mix's +3 dB music gain and -6 dB effects gain. "
        "Narration uses its source level before the master gain.\n\n"
        f"| Seconds | Sound |\n| --- | --- |\n{cue_text}\n"
    )
    print(f"{duration:.3f}s, {lufs:.1f} LUFS, {dbtp:.1f} dBTP")


if __name__ == "__main__":
    main()
