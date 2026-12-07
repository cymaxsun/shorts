"""Generate coherent, natural-decay stereo ambiences and physical foley stems
for 'The Motel Room He Never Entered' (48 kHz stereo WAVs).

Usage:
  .venv/bin/python src/videos/motel-room-he-never-entered/flight_foley.py out/motel-doorway/flight
"""

from __future__ import annotations

import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, resample_poly, sosfilt, sosfiltfilt

RATE = 48_000
REPO = Path(__file__).resolve().parents[3]
ASSETS = REPO / "assets" / "audio"


def load_audio(rel_path: str) -> np.ndarray:
    """Decode an audio asset into float64 stereo [N, 2] at 48 kHz."""
    path = ASSETS / rel_path
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ar", str(RATE), "-ac", "2", "-f", "f32le", "-"]
    )
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)


def pink_noise(rng: np.random.Generator, n: int) -> np.ndarray:
    """Smooth 1/f pink noise via FFT spectral shaping (zero sine artifacts)."""
    w = rng.standard_normal(n)
    spec = np.fft.rfft(w)
    freqs = np.fft.rfftfreq(n, 1.0 / RATE)
    scale = 1.0 / np.maximum(freqs, 18.0) ** 0.55
    scale[0] = 0.0
    out = np.fft.irfft(spec * scale, n=n)
    return out / (np.std(out) + 1e-12)


def brown_noise(rng: np.random.Generator, n: int) -> np.ndarray:
    """Smooth 1/f^2 brownian noise for deep velvety rumble & air beds."""
    w = rng.standard_normal(n)
    spec = np.fft.rfft(w)
    freqs = np.fft.rfftfreq(n, 1.0 / RATE)
    scale = 1.0 / np.maximum(freqs, 22.0) ** 1.05
    scale[0] = 0.0
    out = np.fft.irfft(spec * scale, n=n)
    return out / (np.std(out) + 1e-12)


def filt(x: np.ndarray, kind: str, cutoff, order: int = 3) -> np.ndarray:
    sos = butter(order, cutoff, btype=kind, fs=RATE, output="sos")
    if x.ndim == 2:
        return np.column_stack((sosfilt(sos, x[:, 0]), sosfilt(sos, x[:, 1])))
    return sosfilt(sos, x)


def filt_zero(x: np.ndarray, kind: str, cutoff, order: int = 3) -> np.ndarray:
    sos = butter(order, cutoff, btype=kind, fs=RATE, output="sos")
    if x.ndim == 2:
        return np.column_stack((sosfiltfilt(sos, x[:, 0]), sosfiltfilt(sos, x[:, 1])))
    return sosfiltfilt(sos, x)


def env_pts(t: np.ndarray, pts: list[tuple[float, float]]) -> np.ndarray:
    return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])


def cos_fade(buf: np.ndarray, fi_s: float, fo_s: float) -> np.ndarray:
    """Smooth raised-cosine fade-in / fade-out (never abrupt linear corners)."""
    out = buf.copy()
    n = len(out)
    fi = min(n, int(round(fi_s * RATE)))
    fo = min(n, int(round(fo_s * RATE)))
    if fi > 1:
        r = 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, fi)))
        out[:fi] *= r[:, None] if out.ndim == 2 else r
    if fo > 1:
        r = 0.5 * (1.0 + np.cos(np.linspace(0.0, np.pi, fo)))
        out[n - fo :] *= r[:, None] if out.ndim == 2 else r
    return out


def pan_mono(mono: np.ndarray, pan: float | np.ndarray) -> np.ndarray:
    """Equal-power pan (-1 left .. +1 right), supports scalar or time-varying curve."""
    p = np.clip(pan, -1.0, 1.0)
    ang = (p + 1.0) * (math.pi * 0.25)
    return np.column_stack((mono * np.cos(ang), mono * np.sin(ang))) * math.sqrt(2.0)


def mix_in(dst: np.ndarray, src: np.ndarray, at_s: float, gain: float = 1.0) -> None:
    i0 = int(round(at_s * RATE))
    if i0 >= len(dst) or len(src) == 0:
        return
    s0 = 0
    if i0 < 0:
        s0 = -i0
        i0 = 0
    n = min(len(dst) - i0, len(src) - s0)
    if n > 0:
        dst[i0 : i0 + n] += src[s0 : s0 + n] * gain


def extract_slice(buf: np.ndarray, start_s: float, end_s: float, fi_s: float = 0.015, fo_s: float = 0.08) -> np.ndarray:
    i0 = max(0, int(round(start_s * RATE)))
    i1 = min(len(buf), int(round(end_s * RATE)))
    return cos_fade(buf[i0:i1], fi_s, fo_s)


def loop_crossfade(src: np.ndarray, dur_s: float, xfade_s: float = 0.75) -> np.ndarray:
    """Seamlessly tile a short real ambience clip to dur_s with equal-power overlap crossfades."""
    target_n = int(round(dur_s * RATE))
    # Trim edges slightly so we loop the steady core
    core = src[int(0.18 * RATE) : max(int(0.8 * RATE), len(src) - int(0.28 * RATE))]
    n_core = len(core)
    xf = min(int(round(xfade_s * RATE)), n_core // 3)
    step = n_core - xf
    out = np.zeros((target_n + n_core, 2), dtype=np.float64)
    w_in = np.sin(np.linspace(0.0, math.pi * 0.5, xf))[:, None]
    w_out = np.cos(np.linspace(0.0, math.pi * 0.5, xf))[:, None]
    pos = 0
    idx = 0
    while pos < target_n:
        chunk = core.copy()
        # Alternate L/R on odd tiles for natural organic non-repeating stereo evolution
        if idx % 2 == 1:
            chunk = chunk[:, ::-1]
        if idx > 0:
            chunk[:xf] *= w_in
            out[pos : pos + xf] *= w_out
        end = min(len(out), pos + n_core)
        out[pos:end] += chunk[: end - pos]
        pos += step
        idx += 1
    return out[:target_n]


def resample_pitch(buf: np.ndarray, speed: float) -> np.ndarray:
    """High-quality pitch/speed shift (>1 = faster/higher, <1 = slower/lower)."""
    up = 100
    down = max(10, int(round(100 * speed)))
    if buf.ndim == 2:
        l = resample_poly(buf[:, 0], up, down)
        r = resample_poly(buf[:, 1], up, down)
        return np.column_stack((l, r))
    return resample_poly(buf, up, down)


def add_room_tail(stereo: np.ndarray, rng: np.random.Generator, decay_s: float = 0.28, wet: float = 0.16, lp_hz: float = 2800.0) -> np.ndarray:
    """Short natural room early-reflections + diffused tail via FFT convolution."""
    ir_n = int(round(decay_s * RATE))
    t = np.arange(ir_n, dtype=np.float64) / RATE
    env = np.exp(-t / (decay_s * 0.28))
    ir_l = filt(rng.standard_normal(ir_n), "lowpass", lp_hz, 2) * env
    ir_r = filt(rng.standard_normal(ir_n), "lowpass", lp_hz, 2) * env
    # Subtle early reflections
    for d_ms, amp in [(9, 0.35), (17, 0.24), (29, 0.16)]:
        k = int(d_ms * RATE / 1000)
        if k < ir_n:
            ir_l[k] += amp
            ir_r[min(ir_n - 1, k + 35)] += amp * 0.92
    ir_l /= np.sqrt(np.sum(ir_l**2)) + 1e-9
    ir_r /= np.sqrt(np.sum(ir_r**2)) + 1e-9
    n_fft = 1 << (len(stereo) + ir_n - 1).bit_length()
    wl = np.fft.irfft(np.fft.rfft(stereo[:, 0], n_fft) * np.fft.rfft(ir_l, n_fft), n_fft)[: len(stereo)]
    wr = np.fft.irfft(np.fft.rfft(stereo[:, 1], n_fft) * np.fft.rfft(ir_r, n_fft), n_fft)[: len(stereo)]
    return stereo * (1.0 - wet * 0.3) + np.column_stack((wl, wr)) * wet


def write_wav(dest: Path, name: str, stereo: np.ndarray, target_peak: float = 0.72) -> None:
    peak = float(np.max(np.abs(stereo))) + 1e-12
    norm = stereo * (target_peak / peak)
    wavfile.write(dest / f"{name}.wav", RATE, np.clip(norm * 32767.0, -32768, 32767).astype(np.int16))


def main() -> None:
    dest = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / "out/motel-doorway/flight"
    dest.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(4091)

    # Load real source assets once
    steps_hard = load_audio("foley/golf/steps_grass.mp3")     # crisp shoe steps on tile/pavement
    steps_gravel = load_audio("foley/golf/steps_stones.mp3")  # crunchy boots on gravel
    wind_bed = load_audio("generated/mountain_wind_bed.wav")  # organic wind/outdoor air bed
    coins_raw = load_audio("starter/sfx/mixkit/foley/money_coins.mp3")
    door_slide = load_audio("starter/sfx/mixkit/foley/door_heavy_sliding.mp3")
    thud_wood = load_audio("foley/golf/hammer_bench_thud.wav")
    steel_hits = [load_audio(f"foley/golf/hammer_steel_{i}.wav") for i in (1, 2, 3, 4)]

    # Helper to build micro-metallic mechanical clicks from real steel hits (no musical ring)
    def metal_click(idx: int, speed: float, dur_s: float, hp: float = 1600.0, lp: float = 6500.0) -> np.ndarray:
        raw = resample_pitch(steel_hits[idx % len(steel_hits)], speed)
        # Keep only the crisp initial impact, damped rapidly so there is zero bell tone
        n = min(len(raw), int(round(dur_s * RATE)))
        t = np.arange(n, dtype=np.float64) / RATE
        seg = raw[:n] * np.exp(-t / (dur_s * 0.22))[:, None]
        seg = filt(seg, "bandpass", (hp, lp), 2)
        return cos_fade(seg, 0.002, min(0.015, dur_s * 0.3))

    # =========================================================================
    # 1. ambience-porch-room.wav (0.00 - 5.95 s)
    #    Night porch outdoor air (0.0-2.85s) crossfading smoothly into quiet
    #    bedroom/desk room tone (2.15-5.95s)
    # =========================================================================
    dur = 5.95
    n = int(round(dur * RATE))
    t = np.arange(n, dtype=np.float64) / RATE
    porch_air = loop_crossfade(wind_bed, dur, 0.65)
    porch_air = filt(porch_air, "bandpass", (55.0, 560.0), 2)
    # Subtle soft exterior breathiness
    night_breeze = np.column_stack((
        filt(pink_noise(rng, n), "bandpass", (220.0, 1100.0), 2),
        filt(pink_noise(rng, n), "bandpass", (240.0, 1180.0), 2),
    )) * (0.14 * (0.85 + 0.15 * np.sin(2 * math.pi * 0.27 * t)))[:, None]
    porch_bed = (porch_air * 1.4 + night_breeze) * env_pts(t, [(0.0, 0.0), (0.28, 1.0), (2.15, 0.95), (2.95, 0.0), (dur, 0.0)])[:, None]

    # Quiet warm interior room tone for ticket desk (2.10-5.95s)
    room_l = filt(brown_noise(rng, n), "bandpass", (55.0, 420.0), 2) * 0.55 + filt(pink_noise(rng, n), "bandpass", (320.0, 1400.0), 2) * 0.12
    room_r = filt(brown_noise(rng, n), "bandpass", (55.0, 430.0), 2) * 0.55 + filt(pink_noise(rng, n), "bandpass", (340.0, 1450.0), 2) * 0.12
    room_bed = np.column_stack((room_l, room_r)) * env_pts(t, [(0.0, 0.0), (2.10, 0.0), (2.85, 0.72), (5.20, 0.72), (dur, 0.0)])[:, None]
    write_wav(dest, "ambience-porch-room", porch_bed + room_bed, target_peak=0.65)

    # =========================================================================
    # 2. foley-porch-door.wav (0.00 - 1.85 s)
    #    Soft wooden door unlatch + muted wood door swing (0.02-0.78s) +
    #    2 complete cautious footsteps on porch (0.22s, 0.78s) with full decay
    # =========================================================================
    dur = 1.85
    buf = np.zeros((int(round(dur * RATE)), 2), dtype=np.float64)
    # Soft latch click at 0.03s (wooden + tiny damped metallic latch)
    latch_w = cos_fade(filt(thud_wood[: int(0.12 * RATE)], "bandpass", (140.0, 1300.0), 2), 0.003, 0.05)
    mix_in(buf, pan_mono(latch_w.mean(axis=1), -0.22), 0.02, 0.22)
    mix_in(buf, pan_mono(metal_click(0, 2.5, 0.040, 1500, 4800).mean(axis=1), -0.24), 0.025, 0.24)
    # Muted wooden door swing friction (using smooth middle of door_heavy_sliding, filtered warm, zero slam)
    swing = extract_slice(door_slide, 0.34, 1.04, fi_s=0.06, fo_s=0.22)
    swing = filt(swing, "bandpass", (95.0, 1350.0), 2)
    mix_in(buf, pan_mono(swing.mean(axis=1), -0.25), 0.045, 0.28)
    # Two complete porch footsteps (from clean step valleys in steps_grass.mp3: step1 0.08-0.50, step2 0.72-1.14)
    st1 = filt(extract_slice(steps_hard, 0.08, 0.52, fi_s=0.015, fo_s=0.10), "lowpass", 2400.0, 2)
    st2 = filt(extract_slice(steps_hard, 0.72, 1.18, fi_s=0.015, fo_s=0.12), "lowpass", 2200.0, 2)
    mix_in(buf, pan_mono(st1.mean(axis=1), 0.14), 0.24, 0.38)
    mix_in(buf, pan_mono(st2.mean(axis=1), 0.08), 0.76, 0.34)
    buf = add_room_tail(buf, rng, decay_s=0.30, wet=0.15, lp_hz=2000.0)
    write_wav(dest, "foley-porch-door", cos_fade(buf, 0.008, 0.12), target_peak=0.72)

    # =========================================================================
    # 3. foley-ticket-slide.wav (1.25 s, placed at 4.85 s -> active 4.92-5.65 s)
    #    Realistic dry cardstock boarding-pass sliding across wooden desk
    # =========================================================================
    dur = 1.25
    n = int(round(dur * RATE))
    t = np.arange(n, dtype=np.float64) / RATE
    # Dry tactile cardstock friction on wood (crisp, short, zero wind-whoosh)
    slide_env = env_pts(t, [(0.0, 0.0), (0.08, 0.0), (0.14, 0.72), (0.28, 1.0), (0.46, 0.55), (0.60, 0.14), (0.76, 0.0), (dur, 0.0)])
    # Subtle micro-grain modulation of paper fibers
    grain = 1.0 + 0.26 * filt(rng.standard_normal(n), "bandpass", (22.0, 85.0), 2)
    paper_body = filt(pink_noise(rng, n), "bandpass", (1100.0, 4200.0), 3) * 0.55
    paper_crisp = filt(rng.standard_normal(n), "bandpass", (3200.0, 6800.0), 3) * 0.22
    wood_touch = filt(brown_noise(rng, n), "bandpass", (220.0, 680.0), 2) * 0.24
    mono = (paper_body + paper_crisp + wood_touch) * slide_env * np.clip(grain, 0.45, 1.55)
    # Tiny soft finger-touch transient at start of pull (0.09s)
    touch = filt(thud_wood[: int(0.07 * RATE)].mean(axis=1), "bandpass", (260.0, 1800.0), 2)
    pan_curve = env_pts(t, [(0.0, -0.04), (0.62, -0.32), (dur, -0.34)])
    stereo = pan_mono(mono, pan_curve)
    mix_in(stereo, pan_mono(cos_fade(touch, 0.004, 0.025), -0.06), 0.08, 0.24)
    stereo = add_room_tail(stereo, rng, decay_s=0.20, wet=0.10, lp_hz=2600.0)
    write_wav(dest, "foley-ticket-slide", cos_fade(stereo, 0.01, 0.12), target_peak=0.70)

    # =========================================================================
    # 4. cabin-rumble.wav (2.15 s, placed at 5.15 s -> covers 5.15-7.30 s)
    #    ZERO sine waves! Pressurized jet fuselage rumble + overhead cabin air
    # =========================================================================
    dur = 2.15
    n = int(round(dur * RATE))
    t = np.arange(n, dtype=np.float64) / RATE
    # Smooth build as plane rolls down runway (5.76-6.73s -> local 0.61-1.58s),
    # crossfading smoothly out over 6.78-7.30s into exterior runway-pass.wav
    cabin_env = env_pts(t, [(0.0, 0.0), (0.35, 0.42), (0.75, 0.62), (1.35, 0.92), (1.68, 1.0), (dur, 0.0)])
    # Low pressurized hull roar (pure filtered brown + pink turbulence, no tonal buzz)
    hull_l = filt(brown_noise(rng, n), "bandpass", (42.0, 195.0), 3) * 0.78
    hull_r = filt(brown_noise(rng, n), "bandpass", (44.0, 205.0), 3) * 0.78
    # Soft cabin ventilation air hiss (warm, muffled)
    vent_l = filt(pink_noise(rng, n), "bandpass", (420.0, 1350.0), 3) * 0.18
    vent_r = filt(pink_noise(rng, n), "bandpass", (440.0, 1400.0), 3) * 0.18
    # Mid-low rolling vibration building under acceleration
    accel = env_pts(t, [(0.0, 0.2), (0.65, 0.35), (1.60, 1.0), (dur, 0.6)])
    roll_l = filt(pink_noise(rng, n), "bandpass", (140.0, 420.0), 3) * 0.34 * accel
    roll_r = filt(pink_noise(rng, n), "bandpass", (145.0, 435.0), 3) * 0.34 * accel
    cabin = np.column_stack((hull_l + vent_l + roll_l, hull_r + vent_r + roll_r)) * cabin_env[:, None]
    write_wav(dest, "cabin-rumble", cos_fade(cabin, 0.22, 0.42), target_peak=0.72)

    # =========================================================================
    # 5. runway-pass.wav (2.40 s, placed at 6.50 s -> covers 6.50-8.90 s)
    #    ZERO sine waves! Realistic exterior jet takeoff + Doppler climb wash
    # =========================================================================
    dur = 2.40
    n = int(round(dur * RATE))
    t = np.arange(n, dtype=np.float64) / RATE
    # Crossfades in from cabin (6.50-7.00s), peaks at lift-off/climb (7.25-7.65s -> local 0.75-1.15s),
    # then recedes smoothly into the highway drive (8.05-8.90s -> local 1.55-2.40s)
    rush_env = env_pts(t, [(0.0, 0.0), (0.38, 0.58), (0.78, 0.96), (1.08, 1.0), (1.48, 0.62), (1.92, 0.24), (dur, 0.0)])
    # Three broadband turbulent jet bands crossfaded over time to simulate natural Doppler departure
    hi_wash = filt(pink_noise(rng, n), "bandpass", (650.0, 2100.0), 3) * env_pts(t, [(0.0, 0.5), (0.85, 1.0), (1.45, 0.35), (dur, 0.05)])
    mid_roar = filt(pink_noise(rng, n), "bandpass", (220.0, 820.0), 3) * env_pts(t, [(0.0, 0.6), (0.95, 1.0), (1.70, 0.45), (dur, 0.15)])
    low_thrust = filt(brown_noise(rng, n), "bandpass", (48.0, 240.0), 3) * env_pts(t, [(0.0, 0.7), (1.10, 1.0), (1.85, 0.65), (dur, 0.20)])
    # Realistic slow turbulent flutter in jet exhaust
    turb = 1.0 + 0.16 * filt(rng.standard_normal(n), "bandpass", (3.5, 14.0), 2)
    jet_mono = (low_thrust * 0.78 + mid_roar * 0.52 + hi_wash * 0.24) * np.clip(turb, 0.65, 1.35)
    # Stereo wide air diffuse layer
    air_l = filt(pink_noise(rng, n), "bandpass", (160.0, 1100.0), 2) * 0.16
    air_r = filt(pink_noise(rng, n), "bandpass", (170.0, 1150.0), 2) * 0.16
    pan_curve = env_pts(t, [(0.0, -0.32), (0.95, 0.02), (1.85, 0.30), (dur, 0.36)])
    runway = (pan_mono(jet_mono, pan_curve) + np.column_stack((air_l, air_r))) * rush_env[:, None]
    write_wav(dest, "runway-pass", cos_fade(runway, 0.25, 0.55), target_peak=0.72)

    # =========================================================================
    # 6. ambience-road-gas.wav (11.80 s, placed at 8.05 s -> covers 8.05-19.85 s)
    #    Continuous coherent arc:
    #      8.05-12.82s (local 0.00-4.77s): Night highway tire roll decelerating to stop at 12.82s
    #     12.82-14.25s (local 4.77-6.20s): Quiet night gas station + gentle engine off at 13.4s
    #     14.20-15.85s (local 6.15-7.80s): Enclosed quiet car interior hush (for ignition attempts)
    #     15.75-19.85s (local 7.70-11.80s): Night gas-station forecourt exterior air
    # =========================================================================
    dur = 11.80
    n = int(round(dur * RATE))
    t = np.arange(n, dtype=np.float64) / RATE
    # Speed curve of sedan (cruising 8.20-11.30s, decelerating smoothly to stop at 12.82s = local 4.77s)
    speed = env_pts(t, [(0.0, 0.0), (0.45, 0.85), (1.00, 1.0), (3.15, 0.95), (4.10, 0.45), (4.65, 0.12), (4.80, 0.0), (dur, 0.0)])
    # Tire-on-asphalt road texture (2 bands so high tire hiss drops out faster as car brakes)
    road_lo = filt(brown_noise(rng, n), "bandpass", (55.0, 260.0), 3) * (0.72 * speed)
    road_mid = filt(pink_noise(rng, n), "bandpass", (240.0, 880.0), 3) * (0.34 * (speed ** 1.4))
    road_hiss = filt(pink_noise(rng, n), "bandpass", (850.0, 2000.0), 3) * (0.10 * (speed ** 2.0))
    # Subtle soft tire/suspension deceleration settle as car stops (local 4.35-4.82s = 12.40-12.87s)
    brake_env = env_pts(t, [(4.15, 0.0), (4.48, 0.35), (4.76, 0.25), (4.92, 0.0)])
    brake_grit = filt(pink_noise(rng, n), "bandpass", (140.0, 620.0), 2) * brake_env * 0.22
    # Gentle low car idle (local 4.65-5.35s = 12.70-13.40s) + quiet shutoff settle
    idle_env = env_pts(t, [(4.40, 0.0), (4.75, 0.28), (5.25, 0.24), (5.42, 0.0)])
    idle_rumble = filt(brown_noise(rng, n), "bandpass", (42.0, 125.0), 3) * idle_env * 0.55
    car_mono = road_lo + road_mid + road_hiss + brake_grit + idle_rumble
    car_pan = env_pts(t, [(0.0, -0.22), (2.40, 0.0), (4.77, 0.08), (dur, 0.08)])
    car_stereo = pan_mono(car_mono, car_pan)
    # Soft damped engine shutoff thud at 13.38s (local 5.33s)
    shutoff = cos_fade(filt(thud_wood[: int(0.16 * RATE)], "lowpass", 280.0, 2), 0.008, 0.09)
    mix_in(car_stereo, shutoff, 5.32, 0.22)

    # Night exterior air at gas station (4.40-6.30s and 7.60-11.80s)
    ext_air = loop_crossfade(wind_bed, dur, 0.70)
    ext_air = filt(ext_air, "bandpass", (55.0, 680.0), 2)
    ext_env = env_pts(t, [
        (0.0, 0.22), (3.8, 0.25), (4.8, 0.42), (6.00, 0.42),
        (6.35, 0.08), (7.55, 0.08), (7.95, 0.48), (11.00, 0.45), (dur, 0.0),
    ])
    # Enclosed quiet car cabin interior hush during ignition close-up (local 6.05-7.85s = 14.10-15.90s)
    cab_l = filt(brown_noise(rng, n), "bandpass", (48.0, 320.0), 2) * 0.30
    cab_r = filt(brown_noise(rng, n), "bandpass", (50.0, 330.0), 2) * 0.30
    cab_env = env_pts(t, [(5.95, 0.0), (6.30, 0.72), (7.55, 0.72), (7.95, 0.0)])
    road_gas = car_stereo + ext_air * ext_env[:, None] + np.column_stack((cab_l, cab_r)) * cab_env[:, None]
    write_wav(dest, "ambience-road-gas", cos_fade(road_gas, 0.35, 0.60), target_peak=0.72)

    # =========================================================================
    # 7. foley-ignition-key.wav (1.75 s, placed at 14.22 s -> 14.22-15.97 s)
    #    Realistic brass car key in a jammed metal ignition cylinder:
    #      0.06s (14.28s): key slides into cylinder
    #      0.38-0.72s (14.60-14.94s): Attempt 1 twist bind + mechanical lock clack at 14.75s
    #      0.86-1.15s (15.08-15.37s): Attempt 2 tighter jam clack at 15.20s
    #      1.24-1.56s (15.46-15.78s): key withdraws from lock
    # =========================================================================
    dur = 1.75
    buf = np.zeros((int(round(dur * RATE)), 2), dtype=np.float64)
    # Key slide-in (tiny subtle metallic glide + latch stop)
    n_sl = int(0.09 * RATE)
    ts = np.arange(n_sl, dtype=np.float64) / RATE
    scrape = filt(rng.standard_normal(n_sl), "bandpass", (2600.0, 6200.0), 3) * env_pts(ts, [(0, 0), (0.025, 0.7), (0.07, 0.35), (0.09, 0)])
    mix_in(buf, pan_mono(scrape, 0.08), 0.07, 0.055)
    mix_in(buf, pan_mono(metal_click(0, 2.8, 0.040, 1800, 6200).mean(axis=1), 0.10), 0.15, 0.50)

    # Attempt 1: key twists against jammed tumblers (14.62-14.90s, peak 14.75s = local 0.53s)
    mix_in(buf, pan_mono(metal_click(1, 2.5, 0.045, 1600, 5800).mean(axis=1), 0.10), 0.46, 0.45)
    mix_in(buf, pan_mono(metal_click(2, 2.1, 0.060, 1200, 5600).mean(axis=1), 0.12), 0.525, 0.92)
    # Dull steering-column mechanical stop thud right on peak twist (0.53s)
    col_thud = cos_fade(filt(thud_wood[: int(0.09 * RATE)].mean(axis=1), "bandpass", (140.0, 950.0), 2), 0.002, 0.05)
    mix_in(buf, pan_mono(col_thud, 0.10), 0.528, 0.34)
    # Spring-back jiggle (0.64s)
    mix_in(buf, pan_mono(metal_click(3, 3.0, 0.038, 2000, 6500).mean(axis=1), 0.09), 0.64, 0.42)

    # Attempt 2: second frustrated twist (15.08-15.36s, peak 15.20s = local 0.98s)
    mix_in(buf, pan_mono(metal_click(0, 2.6, 0.042, 1700, 5900).mean(axis=1), 0.08), 0.92, 0.40)
    mix_in(buf, pan_mono(metal_click(1, 2.2, 0.055, 1300, 5700).mean(axis=1), 0.10), 0.975, 0.80)
    mix_in(buf, pan_mono(col_thud, 0.09), 0.978, 0.26)
    mix_in(buf, pan_mono(metal_click(2, 3.1, 0.035, 2200, 6600).mean(axis=1), 0.08), 1.07, 0.36)

    # Key pull-out (15.44-15.72s = local 1.22-1.50s)
    mix_in(buf, pan_mono(metal_click(3, 2.9, 0.040, 2100, 6400).mean(axis=1), 0.06), 1.24, 0.36)
    mix_in(buf, pan_mono(scrape * 0.6, 0.04), 1.26, 0.045)
    buf = add_room_tail(buf, rng, decay_s=0.14, wet=0.10, lp_hz=2400.0)
    write_wav(dest, "foley-ignition-key", cos_fade(buf, 0.01, 0.12), target_peak=0.72)

    # =========================================================================
    # 8. foley-forecourt.wav (3.80 s, placed at 15.75 s -> 15.75-19.55 s)
    #    Tow driver steps up (15.85-16.65s), single car key handoff clink (16.82s),
    #    both walk off toward tow truck (18.30-19.35s)
    # =========================================================================
    dur = 3.80
    buf = np.zeros((int(round(dur * RATE)), 2), dtype=np.float64)
    # Tow driver approaching on asphalt (complete steps from steps_grass.mp3)
    s_a = filt(extract_slice(steps_hard, 1.28, 1.72, 0.015, 0.10), "lowpass", 2300.0, 2)
    s_b = filt(extract_slice(steps_hard, 1.88, 2.32, 0.015, 0.10), "lowpass", 2300.0, 2)
    s_c = filt(extract_slice(steps_hard, 2.44, 2.86, 0.015, 0.10), "lowpass", 2100.0, 2)
    mix_in(buf, pan_mono(s_a.mean(axis=1), 0.30), 0.12, 0.32)
    mix_in(buf, pan_mono(s_b.mean(axis=1), 0.22), 0.56, 0.36)
    mix_in(buf, pan_mono(s_c.mean(axis=1), 0.14), 0.92, 0.26)
    # Single brass car key + ring handoff at 16.85s (local 1.10s) — natural short metallic ring
    mix_in(buf, pan_mono(metal_click(2, 2.7, 0.075, 2200, 7200).mean(axis=1), 0.04), 1.09, 0.46)
    mix_in(buf, pan_mono(metal_click(0, 3.1, 0.065, 2500, 7600).mean(axis=1), 0.06), 1.145, 0.34)
    # Receding steps as they walk away (18.28-19.35s = local 2.53-3.60s)
    s_d = filt(extract_slice(steps_hard, 3.00, 3.44, 0.015, 0.10), "lowpass", 2100.0, 2)
    s_e = filt(extract_slice(steps_hard, 3.56, 4.02, 0.015, 0.12), "lowpass", 1900.0, 2)
    s_f = filt(extract_slice(steps_hard, 0.08, 0.52, 0.015, 0.12), "lowpass", 1700.0, 2)
    mix_in(buf, pan_mono(s_d.mean(axis=1), -0.08), 2.55, 0.30)
    mix_in(buf, pan_mono(s_e.mean(axis=1), -0.22), 2.98, 0.24)
    mix_in(buf, pan_mono(s_f.mean(axis=1), -0.36), 3.36, 0.16)
    buf = add_room_tail(buf, rng, decay_s=0.26, wet=0.14, lp_hz=1900.0)
    write_wav(dest, "foley-forecourt", cos_fade(buf, 0.01, 0.18), target_peak=0.72)

    # =========================================================================
    # 9. ambience-lobby.wav (8.25 s, placed at 19.10 s -> covers 19.10-27.35 s)
    #    Motel lobby interior air: slightly band-limited CCTV stillness + muffled
    #    pacing footsteps on 5 visits (19.27-22.50s), opening smoothly into full
    #    quiet motel lobby room tone (22.50-26.84s) decaying into morning
    # =========================================================================
    dur = 8.25
    n = int(round(dur * RATE))
    t = np.arange(n, dtype=np.float64) / RATE
    # Base quiet motel lobby ventilation/room tone
    lob_l = filt(brown_noise(rng, n), "bandpass", (52.0, 380.0), 2) * 0.55 + filt(pink_noise(rng, n), "bandpass", (350.0, 1500.0), 2) * 0.14
    lob_r = filt(brown_noise(rng, n), "bandpass", (54.0, 390.0), 2) * 0.55 + filt(pink_noise(rng, n), "bandpass", (360.0, 1550.0), 2) * 0.14
    lobby_bed = np.column_stack((lob_l, lob_r)) * env_pts(t, [(0.0, 0.0), (0.45, 0.72), (3.30, 0.75), (3.60, 0.92), (7.50, 0.85), (dur, 0.0)])[:, None]
    # Subtle muffled CCTV pacing steps across the 5 visits (19.28, 19.91, 20.54, 21.17, 21.80 -> local 0.18, 0.81, 1.44, 2.07, 2.70)
    cctv_steps = np.zeros_like(lobby_bed)
    step_clips = [
        extract_slice(steps_hard, 0.08, 0.48, 0.015, 0.09),
        extract_slice(steps_hard, 0.72, 1.12, 0.015, 0.09),
        extract_slice(steps_hard, 1.28, 1.68, 0.015, 0.09),
        extract_slice(steps_hard, 1.88, 2.28, 0.015, 0.09),
    ]
    for visit in range(5):
        base = 0.22 + visit * 0.63
        pan_v = -0.20 if visit % 2 == 0 else -0.10
        s1 = filt(step_clips[visit % 4], "bandpass", (280.0, 2100.0), 2)
        s2 = filt(step_clips[(visit + 1) % 4], "bandpass", (280.0, 2100.0), 2)
        mix_in(cctv_steps, pan_mono(s1.mean(axis=1), pan_v), base, 0.17)
        mix_in(cctv_steps, pan_mono(s2.mean(axis=1), pan_v * 0.6), base + 0.28, 0.14)
    cctv_steps = add_room_tail(cctv_steps, rng, decay_s=0.35, wet=0.22, lp_hz=1800.0)
    write_wav(dest, "ambience-lobby", cos_fade(lobby_bed + cctv_steps, 0.30, 0.55), target_peak=0.68)

    # =========================================================================
    # 10. foley-lobby-counter.wav (4.65 s, placed at 22.50 s -> 22.50-27.15 s)
    #     - Approach steps (22.62, 23.04s -> local 0.12, 0.54s)
    #     - Motel room key sliding on wood counter (23.42-24.00s -> local 0.92-1.50s)
    #     - Change placed on counter at 24.07s (local 1.54-2.25s, UN-CHOPPED natural settle!)
    #     - Room key picked up at 24.38-24.66s (local 1.88-2.16s, panned left vs coins right!)
    #     - Receding footsteps leaving without change (24.84-26.25s -> local 2.34-3.75s)
    #     - Soft distant lobby door closing behind him (26.40-26.98s -> local 3.90-4.48s)
    # =========================================================================
    dur = 4.65
    buf = np.zeros((int(round(dur * RATE)), 2), dtype=np.float64)
    # Approach steps on lobby tile
    mix_in(buf, pan_mono(filt(step_clips[0], "lowpass", 3000.0, 2).mean(axis=1), -0.26), 0.12, 0.34)
    mix_in(buf, pan_mono(filt(step_clips[1], "lowpass", 2800.0, 2).mean(axis=1), -0.14), 0.54, 0.30)

    # Clerk slides room key + plastic fob across wooden counter (23.48-23.95s -> local 0.98-1.45s)
    n_k = int(0.42 * RATE)
    tk = np.arange(n_k, dtype=np.float64) / RATE
    k_env = env_pts(tk, [(0, 0), (0.05, 0.50), (0.20, 0.85), (0.34, 0.35), (0.42, 0)])
    k_slide = (filt(pink_noise(rng, n_k), "bandpass", (340.0, 1850.0), 3) * 0.55 +
               filt(brown_noise(rng, n_k), "bandpass", (140.0, 480.0), 2) * 0.45) * k_env
    k_pan = env_pts(tk, [(0, 0.18), (0.42, 0.02)])
    mix_in(buf, pan_mono(k_slide, k_pan), 0.98, 0.055)
    # Soft wood/plastic fob + brass settle at end of slide (23.94s -> local 1.44s)
    mix_in(buf, pan_mono(metal_click(1, 2.9, 0.045, 1900, 6000).mean(axis=1), 0.02), 1.43, 0.24)

    # CHANGE PLACED ON WOODEN COUNTER AT 24.07s (local 1.57s) — FULL NATURAL DECAY!
    # Soft wooden counter touch right as coins hit
    wood_tap = cos_fade(filt(thud_wood[: int(0.10 * RATE)].mean(axis=1), "bandpass", (120.0, 1200.0), 2), 0.003, 0.05)
    mix_in(buf, pan_mono(wood_tap, 0.16), 1.54, 0.24)
    # Extract the clean final 4-coin cluster from money_coins.mp3 (0.38s -> 1.02s = full natural decay to 0!)
    coins_settle = extract_slice(coins_raw, 0.39, 1.02, fi_s=0.012, fo_s=0.06)
    coins_settle = filt(coins_settle, "bandpass", (380.0, 5600.0), 2)
    mix_in(buf, pan_mono(coins_settle.mean(axis=1), 0.16), 1.53, 0.62)

    # HE TAKES THE ROOM KEY (24.38-24.66s -> local 1.88-2.16s), panned slightly left for stereo separation
    mix_in(buf, pan_mono(wood_tap * 0.65, -0.08), 1.88, 0.18)
    mix_in(buf, pan_mono(metal_click(3, 2.7, 0.065, 2000, 6800).mean(axis=1), -0.09), 1.91, 0.42)
    mix_in(buf, pan_mono(metal_click(0, 3.2, 0.050, 2400, 7200).mean(axis=1), -0.11), 1.97, 0.26)

    # Walks out without his change: 3 natural receding footsteps panning left (24.85-26.25s -> local 2.35-3.75s)
    mix_in(buf, pan_mono(filt(step_clips[2], "lowpass", 2800.0, 2).mean(axis=1), -0.14), 2.35, 0.32)
    mix_in(buf, pan_mono(filt(step_clips[3], "lowpass", 2400.0, 2).mean(axis=1), -0.26), 2.82, 0.25)
    mix_in(buf, pan_mono(filt(step_clips[0], "lowpass", 2000.0, 2).mean(axis=1), -0.38), 3.28, 0.18)
    mix_in(buf, pan_mono(filt(step_clips[1], "lowpass", 1700.0, 2).mean(axis=1), -0.46), 3.70, 0.12)

    # Distant soft lobby door latch closing as scene dissolves to next morning (26.40s -> local 3.90s)
    door_close = cos_fade(filt(thud_wood[: int(0.22 * RATE)].mean(axis=1), "bandpass", (65.0, 680.0), 2), 0.008, 0.12)
    mix_in(buf, pan_mono(door_close, -0.42), 3.92, 0.28)
    mix_in(buf, pan_mono(metal_click(1, 2.3, 0.045, 1100, 3600).mean(axis=1), -0.42), 3.94, 0.14)

    buf = add_room_tail(buf, rng, decay_s=0.32, wet=0.18, lp_hz=2400.0)
    write_wav(dest, "foley-lobby-counter", cos_fade(buf, 0.01, 0.16), target_peak=0.72)

    # =========================================================================
    # 11. ambience-morning-site.wav (11.75 s, placed at 26.60 s -> 26.60-38.35 s)
    #     Seamless continuous dawn construction-site air bed across the entire
    #     final act — gently hushing (never silent!) for the hair clue at 35.2s
    # =========================================================================
    dur = 11.75
    n = int(round(dur * RATE))
    t = np.arange(n, dtype=np.float64) / RATE
    morn = loop_crossfade(wind_bed, dur, 0.85)
    morn = filt(morn, "bandpass", (55.0, 1450.0), 2)
    # Gentle slow natural dawn breeze swell + subtle calm hush during hair close-up (local 8.6-11.5s = 35.2-38.1s)
    breeze_mod = 0.82 + 0.18 * np.sin(2 * math.pi * 0.17 * t + 0.6)
    morn_env = env_pts(t, [
        (0.0, 0.0), (0.65, 0.92), (5.5, 0.95), (7.6, 0.88),
        (8.65, 0.64), (11.48, 0.58), (dur, 0.0),
    ])
    # Subtle soft open-sky air sheen
    air_l = filt(pink_noise(rng, n), "bandpass", (320.0, 1900.0), 2) * 0.09
    air_r = filt(pink_noise(rng, n), "bandpass", (340.0, 1980.0), 2) * 0.09
    morning_bed = (morn * 1.15 + np.column_stack((air_l, air_r))) * (morn_env * breeze_mod)[:, None]
    write_wav(dest, "ambience-morning-site", cos_fade(morning_bed, 0.45, 0.24), target_peak=0.68)

    # =========================================================================
    # 12. foley-site-discovery.wav (8.50 s, placed at 26.88 s -> 26.88-35.38 s)
    #     - Worker 1 & 2 complete gravel boots approaching and stopping (26.95-28.75s)
    #     - Worker 2 backing away on gravel (29.90-31.30s)
    #     - Scattered cash bills gently fluttering in morning breeze (32.55-34.30s)
    # =========================================================================
    dur = 8.50
    buf = np.zeros((int(round(dur * RATE)), 2), dtype=np.float64)
    # Clean individual gravel boot steps from valley-to-valley in steps_stones.mp3:
    # (peaks at 2.76, 3.32, 3.84, 4.40, 4.92 -> valleys at 2.66, 3.08, 3.66, 4.24, 4.76, 5.18)
    g1 = filt(extract_slice(steps_gravel, 2.66, 3.08, 0.02, 0.09), "bandpass", (120.0, 3800.0), 2)
    g2 = filt(extract_slice(steps_gravel, 3.08, 3.64, 0.02, 0.10), "bandpass", (120.0, 3800.0), 2)
    g3 = filt(extract_slice(steps_gravel, 3.66, 4.22, 0.02, 0.10), "bandpass", (120.0, 3600.0), 2)
    g4 = filt(extract_slice(steps_gravel, 4.24, 4.74, 0.02, 0.10), "bandpass", (120.0, 3600.0), 2)
    g5 = filt(extract_slice(steps_gravel, 4.76, 5.20, 0.02, 0.10), "bandpass", (120.0, 3400.0), 2)

    # Worker 1 stepping forward on left (26.96, 27.46, 27.98 -> local 0.08, 0.58, 1.10)
    mix_in(buf, pan_mono(g1.mean(axis=1), -0.26), 0.08, 0.34)
    mix_in(buf, pan_mono(g2.mean(axis=1), -0.22), 0.58, 0.38)
    mix_in(buf, pan_mono(g3.mean(axis=1), -0.18), 1.10, 0.30)
    # Worker 2 stepping in on right, stopping at 28.70s (27.32, 27.84, 28.36 -> local 0.44, 0.96, 1.48)
    mix_in(buf, pan_mono(g4.mean(axis=1), 0.28), 0.44, 0.28)
    mix_in(buf, pan_mono(g5.mean(axis=1), 0.24), 0.96, 0.30)
    mix_in(buf, pan_mono(g1.mean(axis=1), 0.20), 1.48, 0.22)

    # Worker 2 backing away across gravel (29.90-31.25s -> local 3.02-4.37s)
    mix_in(buf, pan_mono(g3.mean(axis=1), 0.26), 3.04, 0.24)
    mix_in(buf, pan_mono(g4.mean(axis=1), 0.34), 3.54, 0.19)
    mix_in(buf, pan_mono(g5.mean(axis=1), 0.40), 4.00, 0.13)

    # Scattered paper bills rustling softly in the morning breeze (32.57-34.10s -> local 5.69-7.22s)
    # Subtle, dry, crisp paper-corner flicks (zero shaker hiss!)
    for off, pan_b, amp_b, dur_b in [
        (5.72, -0.18, 0.032, 0.14),
        (6.02, 0.12, 0.038, 0.16),
        (6.38, -0.06, 0.030, 0.13),
        (6.82, 0.20, 0.026, 0.15),
    ]:
        nb = int(dur_b * RATE)
        tb = np.arange(nb, dtype=np.float64) / RATE
        benv = np.sin(math.pi * tb / dur_b) ** 1.8 * (0.7 + 0.3 * np.sin(2 * math.pi * 19.0 * tb))
        crisp = filt(rng.standard_normal(nb), "bandpass", (2200.0, 5800.0), 3) * benv
        body = filt(pink_noise(rng, nb), "bandpass", (700.0, 2200.0), 3) * benv * 0.45
        mix_in(buf, pan_mono(crisp + body, pan_b), off, amp_b)

    buf = add_room_tail(buf, rng, decay_s=0.22, wet=0.10, lp_hz=2200.0)
    write_wav(dest, "foley-site-discovery", cos_fade(buf, 0.01, 0.20), target_peak=0.72)

    print(f"Generated 12 stereo 48kHz ambience/foley stems in {dest}")


if __name__ == "__main__":
    main()
