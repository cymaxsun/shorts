"""Build the narration, score, and flush Foley from the composition's cues."""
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
OUT = ROOT / "out/fake-flush"
PUBLIC = ROOT / "public/fake-flush"
sys.path.insert(0, str(ROOT / "templates/audio"))

from dsp import (
    SR, bp, colored, curve, dbg, fades, hp, integrated, lp, modal, ns, pan, peq,
    phase, place, read_wav, resbank, rng, shape, st, tt, write_wav,
)
from instruments import brush, glock, m2f, pluck
from sfx_gen import stroll_step


def picture():
    script = """
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (mod, filename) => {
  const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, esModuleInterop: true}
  }).outputText;
  mod._compile(output, filename);
};
const {EV, FAKE_RUSH_LENGTH, HOOK_RUSH_LENGTH, FLASH_AT, FPS, FRAMES, GLIDES, SHOTS} = require("./src/videos/fake-flush/story.ts");
console.log(JSON.stringify({EV, FAKE_RUSH_LENGTH, HOOK_RUSH_LENGTH, FLASH_AT, FPS, FRAMES, GLIDES, SHOTS}));
"""
    return json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT))


def score(length, events, random):
    """3-act Rick-style comedic score: quirky opening -> rhythmic flashback -> tense escalation -> bright 1988 reveal."""
    music = np.zeros((2, length))
    beat = .44
    roots_quirky = [45, 48, 43, 41, 45, 48, 43, 40]   # Am / C / G / F
    roots_tense = [45, 46, 45, 40, 41, 40, 45, 40]    # Am / Bb / Am / E (problem escalation)
    roots_bright = [48, 53, 55, 48, 50, 55, 48, 55]   # C / F / G / C (Otohime invention resolve!)
    phrases_quirky = [
        [(0, 69), (1.35, 72), (2.50, 76)],
        [(.5, 74), (2.05, 67), (3.00, 72)],
        [(0, 67), (1.45, 71), (3.05, 74)],
        [(.20, 72), (1.20, 69), (2.50, 65)],
    ]
    phrases_bright = [
        [(0, 72), (1.0, 76), (2.0, 79), (3.0, 84)],
        [(0, 77), (1.0, 76), (2.0, 74), (3.0, 79)],
        [(0, 74), (1.0, 79), (2.0, 83), (3.0, 79)],
        [(0, 76), (1.5, 79), (2.5, 84)],
    ]
    for bar in range(int(length / ns(beat * 4)) + 1):
        start = .26 + bar * beat * 4
        tense = events["shortage"] - .25 <= start < events["release"] - .30
        bright = start >= events["release"] - .30
        past = start >= events["past"] - .20
        roots = roots_bright if bright else roots_tense if tense else roots_quirky
        root = roots[bar % len(roots)]
        if tense:
            # Driving double-time staccato tension during water shortages & office escalation
            for step in range(8):
                pitch = root + (12 if step % 2 else 0)
                lvl = .46 if step % 2 == 0 else .26
                place(music, pan(pluck(m2f(pitch), r=random, dur=.20, bright=.52), -.20 if step % 2 == 0 else .18),
                      start + step * .5 * beat, lvl)
            for b_off in [1.0, 3.0]:
                place(music, pan(brush(r=random, vel=.34, dur=.16), .34), start + b_off * beat, .19)
        else:
            for offset, pitch, level in [(0, root, .52), (1.95, root + 7, .34), (3.00, root + 12, .22)]:
                place(music, pan(pluck(m2f(pitch), r=random, dur=.36, bright=.44 if bright else .38), -.22),
                      start + offset * beat, level)
            phr = phrases_bright[bar % len(phrases_bright)] if bright else phrases_quirky[bar % len(phrases_quirky)]
            for offset, pitch in phr:
                place(music, pan(pluck(m2f(pitch), r=random, dur=.42, bright=.68 if bright else .58), .22),
                      start + offset * beat, .32 if bright else .28)
            if past or bright or bar % 2 == 1:
                place(music, pan(brush(r=random, vel=.30, dur=.20), .36), start + 1.0 * beat, .13)
                place(music, pan(brush(r=random, vel=.34, dur=.20), -.34), start + 3.0 * beat, .16)
    # Bright double-chime sparkle on "Otohime" reveal!
    place(music, pan(glock(m2f(79), .38, random, dur=.55), -.14), events["device"] - .08, .24)
    place(music, pan(glock(m2f(84), .44, random, dur=.75), .14), events["device"] + .06, .30)
    place(music, pan(glock(m2f(88), .36, random, dur=.65), .02), events["device"] + .20, .20)
    return fades(music, .14, .34)


def layer(track, sound, start, gain):
    first = ns(start)
    last = min(len(track), first + len(sound))
    if first < last:
        track[first:last] += gain * sound[:last - first]


def flush(duration, random):
    """Organic porcelain toilet flush: low bowl resonance, pink water rush, lively bubbles, siphon gulp, refill."""
    t = tt(duration)
    n = len(t)
    variation = np.interp(t, np.linspace(0, duration, max(16, int(duration * 22))),
                          random.uniform(.70, 1.28, max(16, int(duration * 22))))
    surge = curve(n, [(0, 0), (.09, .78), (.28, 1.0), (.62, .84), (.94, .54), (1.26, .16), (1.68, 0)])
    # Pink-sloped water turbulence avoids the harsh white-noise static character.
    sheets = .58 * bp(colored(n, random, .75), 260, 5600)
    bowl_src = bp(colored(n, random, 1.05), 85, 860)
    bowl = .95 * bowl_src + .55 * resbank(bowl_src, [(230, 2.0, .50), (490, 2.4, .36), (1040, 2.8, .22)])
    water = (sheets + bowl) * variation * surge

    for start in [.28, .37, .45, .52, .61, .68, .77, .85, .93, 1.02, 1.12, 1.24]:
        if start >= duration - .10:
            break
        pitch = random.uniform(170, 480)
        local = tt(.14)
        chirp = np.sin(phase(pitch * (1.42 - .78 * np.exp(-local * 36))))
        grain = bp(colored(len(local), random, .6), max(95, pitch * .68), pitch * 2.5)
        bubble = (.48 * chirp + .52 * grain) * np.exp(-local * random.uniform(22, 38))
        layer(water, fades(bubble, .008, .03), start + random.uniform(-.018, .018), random.uniform(.18, .36))

    siphon = curve(n, [(0, 0), (.66, 0), (.88, 1.0), (1.10, .72), (1.24, .18), (1.40, 0)])
    inhale = .86 * bp(colored(n, random, 1.1), 95, 420) * siphon
    refill = bp(colored(n, random, .7), 950, 5200)
    refill *= curve(n, [(0, 0), (1.02, 0), (1.26, .24), (1.62, .20), (2.06, .08), (2.32, 0)])
    return fades(water + inhale + refill, .016, .22)


def speaker_flush(duration, random):
    """Fake flush built from a real water-rush source filtered through a small wall-mounted Otohime speaker."""
    # Synthesize a rich continuous water-rush source (overlapping real flush surges with bubbles)
    # so it unmistakably sounds like recorded running water — never harsh white-noise static.
    n = ns(duration)
    source = np.zeros(n)
    seg_dur = 1.65
    step = 0.72
    t_pos = 0.0
    while t_pos < duration:
        # Take the mid-surge water section of a real flush (skipping the empty refill tail)
        chunk = flush(seg_dur, random)
        body = fades(chunk[ns(.12):ns(1.08)], .14, .20)
        layer(source, body, t_pos, 1.0)
        t_pos += step

    t = tt(duration)
    env = curve(n, [(0, 0), (.07, .92), (.32, 1.0), (max(.5, duration - .35), .78), (duration, .08)])
    # Small plastic wall-speaker playback response: no sub-bass (<420 Hz), rolled off above 3.1 kHz,
    # slight box resonance around 980 Hz, gentle soft-limiting.
    boxed = hp(source, 420, order=3)
    boxed = lp(boxed, 3100, order=3)
    boxed = peq(boxed, 980, 3.6, 1.6)
    boxed = peq(boxed, 2100, 1.8, 1.4)
    boxed = boxed / (np.max(np.abs(boxed)) + 1e-9)
    boxed = np.tanh(1.15 * boxed) * env
    return fades(boxed, .014, .22)


def glide_whoosh(dur, random, f_lo=135, f_hi=920, width=0.95, air=0.05):
    """Symmetric, warm, velvety air sweep synced to Rick's Clips smooth Bezier ease-in-out camera glides."""
    n = ns(dur)
    nz = colored(n, random, 1.15)
    t = np.arange(n) / SR
    u = np.clip(t / max(dur, 1e-6), 0.0, 1.0)
    bell = np.sin(np.pi * u) ** 2.1

    def fc(T):
        tu = np.clip(T / max(dur, 1e-6), 0.0, 1.0)
        return f_lo + (f_hi - f_lo) * (np.sin(np.pi * tu) ** 1.6)

    body = shape(
        nz,
        lambda T, F: np.exp(-0.5 * (np.log2(np.maximum(F[:, None], 25.0) / fc(T)[None, :]) / width) ** 2),
        1024, 256,
    )
    shimmer = air * bp(colored(n, random, .55), 1400, 3600) * (bell ** 1.5)
    return fades(body * bell + shimmer, .025, .045)


def hard_room(audio, side):
    """Short asymmetric tile reflections with a softer, darker tail."""
    image = pan(audio, side)
    reflected = bp(audio, 220, 4200)
    for delay, gain, echo_side in [(.014, .29, -.48), (.030, .18, .43), (.052, .12, -.27),
                                   (.079, .068, .32), (.109, .045, -.45)]:
        skip = ns(delay)
        if skip < len(reflected):
            image[:, skip:] += pan(reflected[:-skip], echo_side) * gain
    return image


def room_tone(duration, random):
    """Quiet tiled-restroom ventilation/ambience bed so cues live in a real space."""
    n = ns(duration)
    air = bp(colored(n, random, 1.25), 95, 820)
    hiss = bp(colored(n, random, .9), 900, 2400) * .16
    return fades(air + hiss, .20, .30)


def click(random, duration=.14):
    t = tt(duration)
    impulse = bp(random.standard_normal(len(t)), 325, 6200) * np.exp(-t * 39)
    latch = .36 * np.sin(2 * np.pi * 433 * t) * np.exp(-t * 55)
    return fades(impulse * .5 + latch, .002, .05)


def mechanism(random, latch=False):
    duration = .26 if latch else .19
    t = tt(duration)
    snap = .66 * bp(random.standard_normal(len(t)), 460, 7900) * np.exp(-t * 140)
    metal = modal(duration, [(335, .20, .026), (1198, .16, .049), (2483, .095, .025)], random, .025)
    handle = modal(.11, [(185, .29, .025), (615, .12, .018), (1842, .072, .011)], random)
    if latch:
        layer(snap, handle, .044, .9)
        layer(snap, click(random, .11), .084, .35)
    else:
        layer(snap, handle, .038, .68)
    return fades(snap + metal, .001, .044)


def basin_laps(duration, random):
    t = tt(duration)
    air = bp(colored(len(t), random, .9), 125, 1800)
    lap = bp(colored(len(t), random, .6), 505, 3400)
    wash = np.maximum(0, .32 + .58 * np.sin(t * 4.8 - .4) + .11 * np.sin(t * 11.3)) ** 1.8
    return fades(.31 * air + .71 * lap * wash, .21, .44)


def master(track):
    track *= dbg(-14 - integrated(track))
    # A short look-ahead keeps the latch and running water below the AAC ceiling.
    upsampled = resample_poly(track, 4, 1, axis=-1)
    peaks = np.abs(upsampled).reshape(2, -1, 4).max(axis=(0, 2))
    gain = np.minimum(1, dbg(-1.35) / np.maximum(peaks, 1e-9))
    lookahead = minimum_filter1d(gain, 2 * ns(.006) + 1)
    return track * np.minimum(gain, gaussian_filter1d(lookahead, ns(.003)))


def main():
    meta = picture()
    ev = meta["EV"]
    glides = meta["GLIDES"]
    length = ns(meta["FRAMES"] / meta["FPS"])
    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    random = rng(1988)
    sound, rate = read_wav(str(HERE / "voice/voice.wav"))
    if rate != 48000:
        raise ValueError("The narration must use 48 kHz")
    voice = np.zeros((2, length))
    place(voice, st(sound), 0)
    bed = score(length, ev, random)
    level = integrated(voice)
    bed *= dbg(level - 15 - integrated(bed) + 3)

    word_track = json.loads((HERE / "voice/words.json").read_text())
    activity = np.zeros(length // 240 + 2)
    for word in word_track:
        activity[max(0, int((word["s"] - .05) * 200)):int((word["e"] + .09) * 200)] = 1
    bed *= dbg(-3.2 * np.interp(np.arange(length) / 240, np.arange(len(activity)),
                               gaussian_filter1d(activity, 10)))
    # Gently dip music during the opening fake-flush reveal so the sensor, whoosh, and speaker rush pop clearly.
    bed[:, :ns(ev["question"])] *= .76
    t_sec = np.arange(length) / SR
    hook_dip = 1.0 - 0.36 * np.exp(-0.5 * ((t_sec - (ev["fake"] + .45)) / .95) ** 2)
    bed *= hook_dip[None, :]

    effects = np.zeros_like(voice)
    cues = []

    def effect(name, time, audio, peak, side=0, tile_room=False):
        localized = hard_room(audio, side) if tile_room else pan(audio, side)
        place(effects, localized, time, dbg(peak - 6) / max(1e-6, np.max(np.abs(localized))))
        cues.append((time, name))

    # Subtle continuous restroom ambience during restroom sections (opening, flashback, ending)
    for amb_name, a0, a1 in [
        ("Modern restroom ambience (opening)", 0.0, ev["past"]),
        ("Vintage restroom ambience", ev["oldStall"], ev["shortage"]),
        ("Modern restroom ambience (ending)", ev["privacy"], length / SR),
    ]:
        if a1 > a0 + .3:
            amb = room_tone(a1 - a0, random)
            effect(amb_name, a0, amb, -31.0, 0.0, False)

    # Reuse the realistic wall-speaker flush recording across scenes.
    playback = speaker_flush(meta["FAKE_RUSH_LENGTH"], rng(8))
    hook_sensor_time = ev["fake"] - .42  # 1.10s: matches HOOK_SENSOR_TIME in world.ts
    opening = fades(playback[:ns(meta["HOOK_RUSH_LENGTH"])], .015, .24)
    effect("First fake flush through the wall speaker", hook_sensor_time + .02, opening, -10.0, .36, True)
    for name, onset, end, gain, side in [
        ("The wave replays the speaker", ev["wave"], ev["question"], -9.5, .36),
        ("Product demonstration", ev["playback"] - .35, ev["privacy"], -9.2, .17),
        ("Modern stall playback", ev["privacy"] + .39, ev["real"] - .12, -10.5, .26),
    ]:
        take = playback[:ns(max(.25, end - onset))]
        effect(name, onset, fades(take, .015, .20), gain, side, True)

    sensor = fades(modal(.18, [(1140, .55, .037), (1600, .23, .027), (2290, .11, .014)], random), .006, .05)
    effect("Sensor confirmation", hook_sensor_time - .03, sensor, -12.0, .36, True)
    effect("Sensor confirmation on replay", ev["wave"] - .03, sensor, -14.5, .36, True)
    effect("Workshop prototype sensor demo", ev["playback"] - .37, sensor, -13.0, .18, True)
    effect("Sensor confirmation (ending)", ev["privacy"] + .36, sensor, -14.5, .34, True)

    # Velvety symmetric camera-glide whooshes synced 1:1 with GLIDES in story.ts.
    glide_specs = [
        ("hookToBowl", "Camera glide to still bowl", -8.0, -.16, 130, 1020),
        ("hookBackUp", "Camera glide back to stall", -15.5, .14, 145, 760),
        ("hookLookDown", "Camera tilt down to bowl", -10.5, -.14, 130, 940),
        ("earlyFlush", "Camera glide to early flush", -13.0, -.12, 135, 840),
        ("coverPan", "Camera glide past stall divider", -10.0, .22, 125, 920),
        ("againFlush", "Camera glide to second flush", -13.5, -.12, 140, 800),
        ("benchToBox", "Camera glide across workshop bench", -11.0, .20, 130, 880),
        ("boxClose", "Camera push into speaker", -15.5, .05, 150, 740),
        ("realFlush", "Camera glide to real flush", -12.0, -.14, 130, 880),
    ]
    for key, label, peak_db, side, f_lo, f_hi in glide_specs:
        g = glides[key]
        dur = max(.35, (g["end"] - g["start"]) * .92)
        onset = g["start"] + (g["end"] - g["start"] - dur) * .5
        effect(label, onset, glide_whoosh(dur, random, f_lo=f_lo, f_hi=f_hi, air=.08), peak_db, side, False)

    for beat in [.43, .66, .88, 1.10, 1.33, 1.62]:
        effect("Hall footsteps", ev["past"] + beat, stroll_step(random, scuff=.33), -18.5, .14, True)
    effect("The restroom door opens", ev["past"] + 1.12, mechanism(random), -13, .31, True)

    effect("Stall latch and partition rattle", ev["latch"], mechanism(random, latch=True), -4, .40, True)
    for name, onset in [("First real flush in the flashback", ev["early"]),
                        ("Second real flush in the flashback", ev["again"]),
                        ("Real flush in the modern stall", ev["real"])]:
        effect("Flush lever", onset - .021, mechanism(random), -6.5, -.24, True)
        duration = min(2.32, length / 48000 - onset - .027)
        effect(name, onset + .027, flush(duration, random), -3.5, -.18, True)
    muffled = bp(flush(2.30, random), 116, 1210)
    effect("Water heard from outside the stall", ev["cover"], muffled, -14.5, -.34, True)
    effect("Wind and small waves against the reservoir steps", ev["shortage"],
           basin_laps(ev["multiply"] - ev["shortage"], random), -20, .22)
    for index in range(5):
        effect("Office keyboard", ev["multiply"] + .12 + index * .19, click(random, .06), -28, -.44)
    for index in range(3):
        t_stall = ev["stalls"] + index * .24
        side = (index - 1) * .42
        effect("Occupancy latch snap", t_stall, mechanism(random, latch=True), -11.5, side, True)
        effect("Simultaneous stall flush", t_stall + .05, bp(flush(1.35, random), 140, 1650), -11.0 + index * .6, side, True)
    effect("A measuring column drains", ev["drain"], bp(flush(1.45, random), 480, 4200), -14.5, -.08)

    mix = master(voice + bed + effects)
    for name, track in [("narration", voice), ("music", bed), ("sfx", effects)]:
        write_wav(str(OUT / f"stem_{name}.wav"), track)
    write_wav(str(PUBLIC / "mix.wav"), mix)
    write_wav(str(OUT / "mix.wav"), mix)

    lines = ["# Sound cues", ""]
    lines.extend(f"- {time:.2f} s · {name}" for time, name in sorted(cues))
    (HERE / "cues.md").write_text("\n".join(lines) + "\n")
    starts = [math.ceil(shot["start"] * meta["FPS"] - 1e-7) for shot in meta["SHOTS"]]
    shots = [{"id": shot["id"], "a": start, "b": end}
             for shot, start, end in zip(meta["SHOTS"], starts, starts[1:] + [meta["FRAMES"]])]
    analysis = {"shots": shots, "flash": [meta["FLASH_AT"], meta["FLASH_AT"] + 4]}
    (OUT / "shots.json").write_text(json.dumps(analysis, indent=2) + "\n")
    print(f"Mix: {length / 48000:.3f}s, {integrated(mix):.2f} LUFS, {len(cues)} sound cues")


if __name__ == "__main__":
    main()
