#!/usr/bin/env python3
"""Generate deterministic cryo-lab foley, camera glide whooshes, and mix_spec.json."""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[2]
FOLEY_DIR = REPO / "out" / "upside-down-cryo-pod" / "foley"
FOLEY_DIR.mkdir(parents=True, exist_ok=True)
SR = 48000


def write_wav(path: Path, mono: np.ndarray) -> None:
    clipped = np.tanh(mono * 1.05) * 0.96
    wavfile.write(path, SR, (clipped * 32767.0).astype(np.int16))


def bp(sig: np.ndarray, lo: float, hi: float, order: int = 3) -> np.ndarray:
    sos = butter(order, [lo, hi], btype="bandpass", fs=SR, output="sos")
    return sosfilt(sos, sig)


def lp(sig: np.ndarray, cutoff: float, order: int = 3) -> np.ndarray:
    sos = butter(order, cutoff, btype="lowpass", fs=SR, output="sos")
    return sosfilt(sos, sig)


def norm_peak(sig: np.ndarray, target: float = 0.85) -> np.ndarray:
    pk = float(np.max(np.abs(sig)))
    return sig if pk < 1e-7 else sig * (target / pk)


def add_fade(sig: np.ndarray, fi_s: float = 0.02, fo_s: float = 0.05) -> np.ndarray:
    fi = min(len(sig) // 2, int(round(fi_s * SR)))
    fo = min(len(sig) // 2, int(round(fo_s * SR)))
    if fi > 0:
        sig[:fi] *= np.linspace(0.0, 1.0, fi)
    if fo > 0:
        sig[-fo:] *= np.linspace(1.0, 0.0, fo)
    return sig


def gen_cryo_lab_bed(dur_s: float = 61.2) -> Path:
    rng = np.random.default_rng(707)
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    air = norm_peak(bp(rng.standard_normal(n), 90, 1400), 1.0)
    hum = 0.25 * np.sin(2 * math.pi * 110.0 * t) + 0.14 * np.sin(2 * math.pi * 165.0 * t)
    bed = 0.42 * air + 0.18 * hum
    # Gentle lift during 42.5-46.0s music dropout so room air reads cleanly
    lift = 1.0 + 0.45 * np.exp(-0.5 * ((t - 43.9) / 1.4) ** 2)
    bed *= lift
    add_fade(bed, 0.08, 0.15)
    out = FOLEY_DIR / "cryo_lab_bed.wav"
    write_wav(out, bed * 0.25)
    return out


def gen_pod_hum() -> Path:
    dur_s = 3.35
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    sig = 0.38 * np.sin(2 * math.pi * 138.0 * t) + 0.22 * np.sin(2 * math.pi * 207.0 * t)
    sig += 0.14 * np.sin(2 * math.pi * 415.0 * t) * (0.5 + 0.5 * np.sin(2 * math.pi * 1.4 * t))
    sig = add_fade(lp(sig, 1200), 0.12, 0.28)
    out = FOLEY_DIR / "pod_hum.wav"
    write_wav(out, norm_peak(sig, 0.65))
    return out


def gen_hoist_flip() -> Path:
    dur_s = 1.05
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(112)
    sig = np.zeros(n, dtype=np.float64)
    # Gantry chain ratchet clicks across flip
    for ci in range(7):
        ct = 0.06 + ci * 0.115
        mask = (t >= ct) & (t < ct + 0.045)
        lt = t[mask] - ct
        click = bp(rng.standard_normal(len(lt)), 700, 2600) + 0.5 * np.sin(2 * math.pi * 620.0 * lt)
        sig[mask] += 0.45 * click * np.exp(-lt * 55.0)
    # Servo harness groaning sweep
    sig += 0.35 * bp(np.sin(2 * math.pi * (160.0 + 95.0 * np.sin(math.pi * t / dur_s)) * t), 140, 1100)
    out = FOLEY_DIR / "hoist_flip.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.80), 0.03, 0.10))
    return out


def gen_steel_thermos_clang() -> Path:
    dur_s = 1.35
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)
    # Hollow brushed stainless steel knock + modal ring
    for freq, amp, decay in ((148.0, 0.55, 6.5), (292.0, 0.48, 5.2), (518.0, 0.32, 7.0), (885.0, 0.18, 9.5)):
        sig += amp * np.sin(2 * math.pi * freq * t) * np.exp(-t * decay)
    sig *= np.minimum(1.0, t / 0.004)
    out = FOLEY_DIR / "steel_thermos_clang.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.85), 0.002, 0.15))
    return out


def gen_ecg_monitor() -> Path:
    # Covers 11.2s..17.4s (relative time 0..6.2s, placed at at_s = 11.2)
    dur_s = 6.2
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)

    # Normal heartbeat pips before flatline (flatline at 15.88s -> rel 4.68s)
    for beat_rel in (0.45, 1.30, 2.15, 3.00, 3.85):
        mask = (t >= beat_rel) & (t < beat_rel + 0.11)
        lt = t[mask] - beat_rel
        env = np.sin(math.pi * lt / 0.11) ** 0.7
        sig[mask] += 0.55 * env * np.sin(2 * math.pi * 1046.5 * lt)

    # Continuous flatline tone at rel 4.68..5.95s
    f0, f1 = 4.68, 5.95
    fmask = (t >= f0) & (t < f1)
    ft = t[fmask] - f0
    fenv = np.minimum(1.0, ft / 0.03) * np.minimum(1.0, (f1 - f0 - ft) / 0.25)
    sig[fmask] += 0.48 * fenv * np.sin(2 * math.pi * 880.0 * ft)

    out = FOLEY_DIR / "ecg_beeps_flatline.wav"
    write_wav(out, sig)
    return out


def gen_clipboard_step() -> Path:
    dur_s = 0.55
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(218)
    sig = np.zeros(n, dtype=np.float64)
    # Crisp mechanical pen click (rel 0.03) + muted clinical shoe step (rel 0.25)
    c_mask = (t >= 0.03) & (t < 0.07)
    clt = t[c_mask] - 0.03
    sig[c_mask] += 0.7 * np.sin(2 * math.pi * 1850.0 * clt) * np.exp(-clt * 140.0)
    s_mask = (t >= 0.24) & (t < 0.44)
    slt = t[s_mask] - 0.24
    sig[s_mask] += 0.65 * bp(rng.standard_normal(len(slt)), 140, 820) * np.exp(-slt * 18.0)
    out = FOLEY_DIR / "clipboard_step.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.78), 0.002, 0.05))
    return out


def gen_strawberry_freeze_crackle() -> Path:
    dur_s = 1.25
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(314)
    sig = bp(rng.standard_normal(n), 1100, 3400) * (0.14 + 0.16 * (t / dur_s))
    # Crisp freezing frost snaps
    for pt in (0.12, 0.34, 0.58, 0.78, 0.96, 1.12):
        mask = (t >= pt) & (t < pt + 0.055)
        lt = t[mask] - pt
        burst = bp(rng.standard_normal(len(lt)), 1500, 3600) + 0.35 * np.sin(2 * math.pi * 2400.0 * lt)
        sig[mask] += burst * np.exp(-lt * 65.0)
    out = FOLEY_DIR / "strawberry_freeze.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.80), 0.04, 0.08))
    return out


def gen_strawberry_mush_collapse() -> Path:
    """Hero wet organic squish + cell-wall collapse into soggy strawberry mush."""
    dur_s = 1.05
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(420)
    sig = np.zeros(n, dtype=np.float64)

    # Descending soft sub-thump (185 Hz -> 62 Hz) as the frozen berry gives way onto dish
    freq = 185.0 * np.exp(-t * 4.8) + 62.0
    phase = np.cumsum(2 * math.pi * freq / SR)
    sig += 0.55 * np.sin(phase) * np.exp(-t * 5.2)

    # Wet glossy band-passed squelches & bubbling pulp impulses across 0.06..0.72s
    for qi in range(18):
        qt = 0.04 + (qi ** 1.12) * 0.034
        if qt > 0.82:
            break
        qdur = 0.065 + rng.uniform(0.0, 0.035)
        mask = (t >= qt) & (t < qt + qdur)
        lt = t[mask] - qt
        f_res = rng.uniform(340.0, 1480.0)
        sq = bp(rng.standard_normal(len(lt)), 280, 1750) * np.exp(-lt * 26.0)
        bub = 0.42 * np.sin(2 * math.pi * (f_res * (1.0 - 0.35 * lt / qdur)) * lt) * np.exp(-lt * 32.0)
        sig[mask] += (sq + bub) * (1.05 - 0.55 * qt)

    # Gentle porcelain/steel dish tap settle right at end (0.52s)
    dmask = (t >= 0.48) & (t < 0.74)
    dlt = t[dmask] - 0.48
    sig[dmask] += 0.16 * np.sin(2 * math.pi * 410.0 * dlt) * np.exp(-dlt * 16.0)

    out = FOLEY_DIR / "strawberry_mush_collapse.wav"
    write_wav(out, add_fade(norm_peak(lp(sig, 2600), 0.90), 0.008, 0.12))
    return out


def gen_blood_drain() -> Path:
    dur_s = 1.35
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(515)
    flow = bp(rng.standard_normal(n), 240, 1350) * (0.45 + 0.55 * np.sin(math.pi * t / dur_s))
    # Suction slurps / glugs in fluid drain tube
    for gi in range(9):
        gt = 0.12 + gi * 0.125
        mask = (t >= gt) & (t < gt + 0.085)
        lt = t[mask] - gt
        f0 = 380.0 - gi * 22.0
        sig_glug = np.sin(2 * math.pi * (f0 - 110.0 * lt / 0.085) * lt) * np.sin(math.pi * lt / 0.085)
        flow[mask] += 0.42 * sig_glug
    out = FOLEY_DIR / "blood_drain.wav"
    write_wav(out, add_fade(norm_peak(lp(flow, 1900), 0.80), 0.04, 0.12))
    return out


def gen_antifreeze_pump() -> Path:
    dur_s = 2.45
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(616)
    # 3.8 Hz peristaltic roller pulses + pressurized fluid rush
    pulse = 0.35 + 0.65 * np.maximum(0.0, np.sin(2 * math.pi * 3.8 * t)) ** 2
    fluid = bp(rng.standard_normal(n), 320, 2100) * pulse
    motor = 0.25 * np.sin(2 * math.pi * 152.0 * t) * (0.75 + 0.25 * pulse)
    sig = fluid + motor
    out = FOLEY_DIR / "antifreeze_pump.wav"
    write_wav(out, add_fade(norm_peak(lp(sig, 2500), 0.78), 0.08, 0.18))
    return out


def gen_vitrify_glass_chime() -> Path:
    # 26.55..28.95s: analog gauge sweep ticks + crisp solid glass ping at rel 1.70s (world 28.25s)
    dur_s = 2.40
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)
    for ti in range(8):
        tt = 0.10 + ti * 0.18
        mask = (t >= tt) & (t < tt + 0.03)
        lt = t[mask] - tt
        sig[mask] += 0.28 * np.sin(2 * math.pi * (1200.0 + ti * 70.0) * lt) * np.exp(-lt * 95.0)
    # Solid vitrified glass crystalline chime right on "solid glass"
    gt = 1.70
    gmask = t >= gt
    glt = t[gmask] - gt
    sig[gmask] += (
        0.58 * np.sin(2 * math.pi * 1568.0 * glt) * np.exp(-glt * 3.8)
        + 0.36 * np.sin(2 * math.pi * 2349.3 * glt) * np.exp(-glt * 5.2)
    )
    out = FOLEY_DIR / "vitrify_glass_chime.wav"
    write_wav(out, add_fade(norm_peak(lp(sig, 3600), 0.82), 0.03, 0.16))
    return out


def gen_ln2_lower_splash() -> Path:
    dur_s = 2.60
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(717)
    # Crane whirr (0..1.4s) + immersion cryogenic sizzle (1.35..2.6s)
    crane = 0.24 * np.sin(2 * math.pi * 210.0 * t) * np.exp(-np.maximum(0.0, t - 1.2) * 3.0)
    sizzle = bp(rng.standard_normal(n), 750, 3200) * np.exp(-0.5 * ((t - 1.68) / 0.38) ** 2)
    sig = crane + 0.85 * sizzle
    out = FOLEY_DIR / "ln2_lower_splash.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.82), 0.06, 0.22))
    return out


def gen_breaker_clack() -> Path:
    # Starts 33.60s (dur 1.35s): rel 0.06s 3-prong plug sway clink + rel 0.82s (34.42s) heavy breaker OFF clack
    dur_s = 1.35
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(818)
    sig = np.zeros(n, dtype=np.float64)
    # Brass prong sway light metallic tap at rel 0.06s
    m1 = (t >= 0.06) & (t < 0.24)
    lt1 = t[m1] - 0.06
    sig[m1] += 0.28 * np.sin(2 * math.pi * 2180.0 * lt1) * np.exp(-lt1 * 28.0)
    # Heavy spring-loaded electrical disconnect switch CLACK at rel 0.82s
    for offset, tone_f, amp in ((0.82, 420.0, 0.85), (0.855, 290.0, 0.95)):
        m2 = (t >= offset) & (t < offset + 0.18)
        lt2 = t[m2] - offset
        snap = bp(rng.standard_normal(len(lt2)), 450, 3000) * np.exp(-lt2 * 65.0)
        thud = amp * np.sin(2 * math.pi * tone_f * lt2) * np.exp(-lt2 * 38.0)
        sig[m2] += snap + thud
    out = FOLEY_DIR / "breaker_clack.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.90), 0.005, 0.12))
    return out


def gen_vacuum_wall_thump() -> Path:
    dur_s = 0.65
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    sig = 0.65 * np.sin(2 * math.pi * 118.0 * t) * np.exp(-t * 14.0) + 0.35 * np.sin(2 * math.pi * 246.0 * t) * np.exp(-t * 18.0)
    out = FOLEY_DIR / "vacuum_wall_thump.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.84), 0.003, 0.10))
    return out


def gen_ln2_hiss() -> Path:
    # Covers 29.8s..55.0s (dur 25.2s, placed at at_s = 29.8) with soft simmering micro-bubble pops
    dur_s = 25.2
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(909)
    hiss = norm_peak(bp(rng.standard_normal(n), 820, 3400), 1.0)
    simmer = np.zeros(n, dtype=np.float64)
    # Deterministic simmering nitrogen bubble pops across 25s
    for bi in range(140):
        bt = rng.uniform(0.1, dur_s - 0.15)
        b_idx = int(bt * SR)
        blen = int(0.032 * SR)
        lt = np.arange(blen, dtype=np.float64) / SR
        f_b = rng.uniform(460.0, 1850.0)
        simmer[b_idx : b_idx + blen] += 0.35 * np.sin(2 * math.pi * f_b * lt) * np.exp(-lt * 110.0)

    # Modulate around lowering (rel 0.6..2.4), valve top-off (rel 11.4..13.4), and boil-off dropout (rel 13.4..19.5)
    env = 0.24 * np.ones_like(t)
    env += 0.55 * np.exp(-0.5 * ((t - 1.5) / 0.9) ** 2)
    env += 0.65 * np.exp(-0.5 * ((t - 12.2) / 0.9) ** 2)
    env += 0.50 * np.exp(-0.5 * ((t - 15.2) / 1.8) ** 2)
    add_fade(env, 0.3, 0.8)

    out = FOLEY_DIR / "ln2_cryo_hiss.wav"
    write_wav(out, lp((hiss * 0.68 + simmer * 0.48) * env * 0.48, 3300))
    return out


def gen_valve_refill() -> Path:
    dur_s = 1.95
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(1024)
    # Metallic brass valve turn creak (0..0.65s) + pressurized LN2 rush (0.45..1.90s)
    creak = 0.32 * np.sin(2 * math.pi * (480.0 + 120.0 * np.sin(2 * math.pi * 2.5 * t)) * t) * np.exp(-np.maximum(0.0, t - 0.55) * 8.0)
    rush = bp(rng.standard_normal(n), 450, 2900) * np.exp(-0.5 * ((t - 1.15) / 0.45) ** 2)
    out = FOLEY_DIR / "valve_refill.wav"
    write_wav(out, add_fade(norm_peak(creak + 0.85 * rush, 0.82), 0.04, 0.16))
    return out


def gen_thaw_crack() -> Path:
    dur_s = 0.85
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(1133)
    sig = np.zeros(n, dtype=np.float64)
    for pt, f_b in ((0.06, 980.0), (0.24, 1340.0), (0.48, 760.0)):
        m = (t >= pt) & (t < pt + 0.07)
        lt = t[m] - pt
        sig[m] += (0.5 * bp(rng.standard_normal(len(lt)), 700, 2400) + 0.4 * np.sin(2 * math.pi * f_b * lt)) * np.exp(-lt * 42.0)
    out = FOLEY_DIR / "thaw_crack.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.78), 0.01, 0.08))
    return out


def gen_ice_fracture() -> Path:
    """Crystals bursting out of the frozen berry: dense crunchy ice cracks (low-mid, dry), not glass."""
    dur_s = 0.9
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(2035)
    sig = np.zeros(n)
    # Main split: a woody-icy snap with a short low body.
    m = t < 0.12
    sig[m] += bp(rng.standard_normal(m.sum()), 600, 4200) * np.exp(-t[m] * 55.0) * 1.2
    sig += 0.45 * np.sin(2 * math.pi * 140.0 * t) * np.exp(-t * 28.0)
    # Crunch tail: many tiny crystal fractures thinning out.
    for i in range(46):
        pt = 0.02 + (i / 46) ** 1.6 * 0.70 + rng.uniform(0, 0.015)
        mm = (t >= pt) & (t < pt + 0.03)
        lt = t[mm] - pt
        sig[mm] += bp(rng.standard_normal(mm.sum()), 900, 5200) * np.exp(-lt * 140.0) * (0.75 - 0.6 * pt)
    out = FOLEY_DIR / "ice_fracture.wav"
    write_wav(out, add_fade(norm_peak(lp(sig, 6000), 0.88), 0.002, 0.10))
    return out


def gen_strawberry_thaw_slump() -> Path:
    """The ice melts and the shredded fruit sags: soft wet give, a slow sag, meltwater drips. Gentle, not a squelch."""
    dur_s = 1.4
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(611)
    sig = np.zeros(n)
    # Thawing ice: faint high tinkles at the start.
    for pt in (0.02, 0.07, 0.15, 0.22):
        mm = (t >= pt) & (t < pt + 0.06)
        lt = t[mm] - pt
        sig[mm] += 0.18 * np.sin(2 * math.pi * rng.uniform(2600, 3600) * lt) * np.exp(-lt * 60.0)
    # Soft sag: low, slow, damp (band-limited noise swell + low sine settle).
    swell = np.exp(-0.5 * ((t - 0.42) / 0.16) ** 2)
    sig += 0.55 * lp(rng.standard_normal(n), 420) * swell
    sig += 0.30 * np.sin(2 * math.pi * (95.0 - 30.0 * t) * t) * swell
    # Two or three soft wet settles.
    for pt, k in ((0.30, 0.5), (0.52, 0.35), (0.70, 0.22)):
        mm = (t >= pt) & (t < pt + 0.12)
        lt = t[mm] - pt
        sig[mm] += k * bp(rng.standard_normal(mm.sum()), 180, 900) * np.exp(-lt * 22.0)
    # Meltwater drips into the puddle.
    for pt in (0.86, 1.04, 1.25):
        mm = (t >= pt) & (t < pt + 0.08)
        lt = t[mm] - pt
        f0 = rng.uniform(900, 1300)
        sig[mm] += 0.32 * np.sin(2 * math.pi * f0 * (1 + 2.5 * lt) * lt) * np.exp(-lt * 45.0)
    out = FOLEY_DIR / "strawberry_thaw_slump.wav"
    write_wav(out, add_fade(norm_peak(lp(sig, 4500), 0.80), 0.01, 0.15))
    return out


def gen_vein_interior() -> Path:
    """Inside the vessel: muffled pulse + flow that thins and stops as the blood drains, then a cold glassy hush."""
    dur_s = 7.1
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(1907)
    drain = np.clip((t - 0.55) / 1.2, 0.0, 1.0)  # starts ~23.35 s when this cue sits at 22.80 s
    flow = lp(rng.standard_normal(n), 260) * (0.55 * (1 - drain) + 0.12)
    beat = np.zeros(n)
    for pt in np.arange(0.05, 1.9, 0.78):
        for off, k in ((0.0, 1.0), (0.17, 0.6)):
            mm = (t >= pt + off) & (t < pt + off + 0.2)
            lt = t[mm] - pt - off
            beat[mm] += k * np.sin(2 * math.pi * 52.0 * lt) * np.exp(-lt * 18.0)
    beat *= np.clip(1.0 - (t - 0.6) / 1.1, 0.0, 1.0)
    cold = bp(rng.standard_normal(n), 2500, 7000) * 0.08 * np.clip((t - 2.8) / 1.5, 0.0, 1.0) * np.clip((6.9 - t) / 0.6, 0.0, 1.0)
    sig = 0.75 * beat + flow + cold
    out = FOLEY_DIR / "vein_interior.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.80), 0.06, 0.40))
    return out


def gen_cold_sweep() -> Path:
    """Cooling to -320F: a descending airy sweep with fine frost crackle."""
    dur_s = 1.8
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(320)
    noise = rng.standard_normal(n)
    out_sig = np.zeros(n)
    for i in range(0, n, 2400):
        seg = slice(i, min(n, i + 2400))
        c = 5200.0 * math.exp(-(i / SR) * 1.6) + 500.0
        out_sig[seg] = bp(noise[seg], c * 0.7, min(c * 1.4, 20000.0))
    env = np.sin(math.pi * np.clip(t / dur_s, 0, 1)) ** 1.5
    crackle = bp(rng.standard_normal(n), 3000, 8000) * (rng.random(n) > 0.997) * 2.0
    sig = out_sig * env * 0.6 + crackle * env
    out = FOLEY_DIR / "cold_sweep.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.75), 0.05, 0.3))
    return out


def gen_iris_frost() -> Path:
    """Head reveal: a short mechanical iris slide + a breath of cold vapor."""
    dur_s = 0.9
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(80000)
    slide = bp(rng.standard_normal(n), 1200, 3800) * np.exp(-0.5 * ((t - 0.18) / 0.10) ** 2) * 0.6
    clunk = 0.5 * np.sin(2 * math.pi * 180.0 * t) * np.exp(-np.clip(t - 0.42, 0, None) * 30.0) * (t >= 0.42)
    hiss = bp(rng.standard_normal(n), 3000, 9000) * np.clip((t - 0.35) / 0.1, 0, 1) * np.exp(-np.clip(t - 0.45, 0, None) * 5.0) * 0.35
    sig = slide + clunk + hiss
    out = FOLEY_DIR / "iris_frost.wav"
    write_wav(out, add_fade(norm_peak(sig, 0.8), 0.01, 0.12))
    return out


def main() -> None:
    bed = gen_cryo_lab_bed()
    pod_hum = gen_pod_hum()
    hoist_flip = gen_hoist_flip()
    thermos_clang = gen_steel_thermos_clang()
    ecg = gen_ecg_monitor()
    clipboard_step = gen_clipboard_step()
    berry_freeze = gen_strawberry_freeze_crackle()
    blood_drain = gen_blood_drain()
    af_pump = gen_antifreeze_pump()
    glass_chime = gen_vitrify_glass_chime()
    ln2_lower = gen_ln2_lower_splash()
    breaker_clack = gen_breaker_clack()
    wall_thump = gen_vacuum_wall_thump()
    hiss = gen_ln2_hiss()
    valve_refill = gen_valve_refill()
    thaw_crack = gen_thaw_crack()
    ice_fracture = gen_ice_fracture()
    berry_thaw = gen_strawberry_thaw_slump()
    vein = gen_vein_interior()
    cold_sweep = gen_cold_sweep()
    iris = gen_iris_frost()

    # Warm low-mid camera glide whooshes synced to major bay travels
    whoosh_cues = [
        ("sfx:whoosh_air", 3.15, -21.5, -0.15, 0.70),
        ("sfx:whoosh_fast", 10.95, -20.0, 0.20, 0.85),
        ("sfx:whoosh_air", 17.45, -21.0, 0.15, 0.75),
        ("sfx:whoosh_fast", 22.62, -19.5, 0.0, 0.80),
        ("sfx:whoosh_fast", 29.75, -19.5, 0.25, 0.85),
        ("sfx:whoosh_air", 32.60, -21.5, -0.25, 0.60),
        ("sfx:whoosh_air", 38.10, -22.0, 0.15, 0.70),
        ("sfx:whoosh_air", 54.65, -21.0, 0.12, 0.75),
    ]

    rel = lambda p: str(p.relative_to(REPO))
    sfx = [
        {"sound": rel(bed), "at_s": 0.0, "gain_db": -22.5, "pan": 0.0, "af": "lowpass=f=1800", "tag": "room_bed"},
        {"sound": rel(pod_hum), "at_s": 0.10, "gain_db": -23.5, "pan": -0.05, "tag": "pod_hum"},
        {"sound": rel(hoist_flip), "at_s": 3.95, "gain_db": -19.5, "pan": -0.08, "tag": "hoist_flip"},
        {"sound": "sfx:impact_whoosh", "at_s": 4.22, "trim_s": 0.85, "gain_db": -18.5, "pan": -0.08, "af": "lowpass=f=3100", "tag": "flip_impact"},
        {"sound": rel(thermos_clang), "at_s": 7.80, "gain_db": -18.5, "pan": 0.10, "tag": "thermos_clang"},
        {"sound": rel(ecg), "at_s": 11.20, "gain_db": -21.0, "pan": 0.18, "af": "lowpass=f=3600", "tag": "ecg"},
        {"sound": rel(clipboard_step), "at_s": 16.12, "gain_db": -21.0, "pan": -0.15, "tag": "clipboard_step"},
        {"sound": rel(berry_freeze), "at_s": 19.15, "gain_db": -19.0, "pan": -0.14, "tag": "berry_freeze"},
        {"sound": rel(ice_fracture), "at_s": 20.30, "gain_db": -18.5, "pan": -0.12, "tag": "ice_fracture"},
        {"sound": rel(berry_thaw), "at_s": 21.40, "gain_db": -18.0, "pan": -0.10, "tag": "strawberry_thaw_slump"},
        {"sound": rel(vein), "at_s": 22.78, "gain_db": -17.5, "pan": 0.0, "tag": "vein_interior"},
        {"sound": rel(blood_drain), "at_s": 23.35, "gain_db": -20.0, "pan": 0.10, "af": "lowpass=f=2200", "tag": "blood_drain"},
        {"sound": rel(af_pump), "at_s": 24.25, "gain_db": -20.0, "pan": -0.08, "tag": "antifreeze_pump"},
        {"sound": rel(cold_sweep), "at_s": 25.45, "gain_db": -20.0, "pan": 0.0, "tag": "cold_sweep"},
        {"sound": rel(glass_chime), "at_s": 28.30, "gain_db": -18.0, "pan": 0.10, "tag": "vitrify_glass_chime"},
        {"sound": rel(ln2_lower), "at_s": 30.05, "gain_db": -18.5, "pan": 0.08, "tag": "ln2_lower"},
        {"sound": rel(hiss), "at_s": 29.80, "gain_db": -20.5, "pan": 0.08, "af": "lowpass=f=3200", "tag": "ln2_hiss"},
        {"sound": rel(breaker_clack), "at_s": 33.60, "gain_db": -17.0, "pan": -0.18, "tag": "breaker_clack"},
        {"sound": rel(wall_thump), "at_s": 35.60, "gain_db": -19.0, "pan": 0.12, "tag": "vacuum_wall_thump"},
        {"sound": rel(valve_refill), "at_s": 41.15, "gain_db": -17.8, "pan": 0.22, "tag": "valve_refill"},
        {"sound": rel(thaw_crack), "at_s": 48.70, "gain_db": -21.0, "pan": -0.10, "tag": "thaw_crack"},
        {"sound": "sfx:pop_light", "at_s": 55.35, "trim_s": 0.35, "gain_db": -21.5, "pan": 0.10, "af": "highpass=f=260,lowpass=f=3800", "tag": "tier_pop"},
        {"sound": rel(iris), "at_s": 59.62, "gain_db": -18.0, "pan": 0.0, "tag": "head_reveal_iris"},
    ]

    for sound, at_s, gain_db, pan, trim_s in whoosh_cues:
        sfx.append({
            "sound": sound,
            "at_s": at_s,
            "trim_s": trim_s,
            "gain_db": gain_db,
            "pan": pan,
            "fade_in": 0.05,
            "fade_out": 0.18,
            "af": "lowpass=f=3400",
            "tag": "camera_whoosh",
        })

    spec = {
        "duration_s": 61.033333,
        "target_lufs": -14.1,
        "duck_db": -5.0,
        "voice": {
            "path": "src/videos/upside-down-cryo-pod/voice/voice.wav",
            "gain_db": 0.0,
        },
        "music": [
            {
                "track": "out/upside-down-cryo-pod/score.wav",
                "start_s": 0.0,
                "end_s": 43.20,
                "offset_s": 0.0,
                "gain_db": -8.0,
                "fade_in": 0.10,
                "fade_out": 0.32,
            },
            {
                "track": "out/upside-down-cryo-pod/score.wav",
                "start_s": 44.55,
                "end_s": 61.033333,
                "offset_s": 44.55,
                "gain_db": -7.4,
                "fade_in": 0.42,
                "fade_out": 0.16,
            },
        ],
        "sfx": sorted(sfx, key=lambda c: c["at_s"]),
    }

    out_json = ROOT / "mix_spec.json"
    out_json.write_text(json.dumps(spec, indent=2) + "\n", encoding="utf-8")
    print("Wrote", out_json)


if __name__ == "__main__":
    main()
