#!/usr/bin/env python3
"""
Broadcast Audio Mastering & SFX Engine for Stick-3D Shorts (48 kHz stereo, -14 LUFS target).
Replaces muddy MIDI synth mixes with real commercial music tracks, crisp Mixkit SFX,
broadcast vocal EQ (de-mud 310 Hz + presence 3.4 kHz + air 9.5 kHz), voice-triggered
smooth sidechain ducking, stereo panning, and automated 6-band spectral telemetry.

Usage:
  .venv/bin/python scripts/audio_master.py mix_spec.json out/mix.wav
  .venv/bin/python scripts/audio_master.py --list-assets
"""
from __future__ import annotations

import argparse
import json
import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d

REPO = Path(__file__).resolve().parents[1]
STARTER = REPO / "assets" / "audio" / "starter"
SR = 48000

# Convenient short aliases for every starter music track & Mixkit SFX
MUSIC_ALIASES: dict[str, str] = {
    # Mixkit
    "quirky_comical": "music/mixkit/quirky_comical.mp3",
    "quirky_kidding": "music/mixkit/quirky_kidding_around.mp3",
    "quirky_secret_garden": "music/mixkit/quirky_secret_garden.mp3",
    "funny_happy": "music/mixkit/funny_feeling_happy.mp3",
    "jazz_upbeat": "music/mixkit/jazz_upbeat_jazz.mp3",
    "jazz_latin": "music/mixkit/jazz_latin_lovers.mp3",
    "jazz_dream": "music/mixkit/jazz_beautiful_dream.mp3",
    "cinematic_fright": "music/mixkit/cinematic_fright_night.mp3",
    "cinematic_descent": "music/mixkit/cinematic_silent_descent.mp3",
    "cinematic_vastness": "music/mixkit/cinematic_vastness.mp3",
    # Incompetech (Kevin MacLeod)
    "sneaky_snitch": "music/incompetech/quirky_sneaky_snitch.mp3",
    "investigations": "music/incompetech/heist_investigations.mp3",
    "hidden_agenda": "music/incompetech/mischievous_hidden_agenda.mp3",
    "marty_plan": "music/incompetech/comedy_marty_gots_a_plan.mp3",
    "quirky_dog": "music/incompetech/explainer_quirky_dog.mp3",
    "batty_mcfaddin": "music/incompetech/ragtime_batty_mcfaddin.mp3",
    "the_complex": "music/incompetech/suspense_the_complex.mp3",
    "five_armies": "music/incompetech/adventure_five_armies.mp3",
}

SFX_ALIASES: dict[str, str] = {
    # Whooshes / Transitions
    "whoosh_fast": "sfx/mixkit/whoosh/whoosh_fast_transition.mp3",
    "whoosh_cinematic": "sfx/mixkit/whoosh/whoosh_cinematic_fast.mp3",
    "whoosh_air": "sfx/mixkit/whoosh/whoosh_air.mp3",
    # Pops & UI reveals
    "pop_bubble": "sfx/mixkit/pops/pop_bubble_alert.mp3",
    "pop_light": "sfx/mixkit/pops/pop_explainer_light.mp3",
    "pop_click": "sfx/mixkit/pops/pop_hard_click.mp3",
    "bell_ding": "sfx/mixkit/pops/bell_achievement_ding.mp3",
    # Comedy & twists
    "vinyl_scratch": "sfx/mixkit/comedy/record_vinyl_scratch.mp3",
    "vinyl_slow": "sfx/mixkit/comedy/vinyl_record_slow_down.mp3",
    "sad_trombone": "sfx/mixkit/comedy/sad_trombone.mp3",
    "cartoon_whistle": "sfx/mixkit/comedy/cartoon_toy_whistle.mp3",
    # Impacts & Risers
    "impact_big": "sfx/mixkit/impacts/impact_big_cinematic.mp3",
    "impact_whoosh": "sfx/mixkit/impacts/impact_whoosh_deep.mp3",
    "impact_wood": "sfx/mixkit/impacts/impact_wood_slam.mp3",
    "punch_hit": "sfx/mixkit/impacts/punch_hit.mp3",
    "glass_shatter": "sfx/mixkit/impacts/glass_shatter.mp3",
    "explosion": "sfx/mixkit/impacts/explosion_hit.mp3",
    "explosion_metal": "sfx/mixkit/impacts/explosion_metal_impact.mp3",
    "riser": "sfx/mixkit/risers/cinematic_riser.mp3",
    # Foley & Crowds
    "toilet_flush": "sfx/mixkit/foley/toilet_flush.mp3",
    "toilet_creak": "sfx/mixkit/foley/toilet_door_creak.mp3",
    "door_knock": "sfx/mixkit/foley/door_wood_knock.mp3",
    "door_slide": "sfx/mixkit/foley/door_heavy_sliding.mp3",
    "money_coins": "sfx/mixkit/foley/money_coins.mp3",
    "crowd_laugh": "sfx/mixkit/crowds/crowd_laugh.mp3",
    "crowd_cheer": "sfx/mixkit/crowds/crowd_cheer.mp3",
}


def db(val_db: float) -> float:
    return 10.0 ** (val_db / 20.0)


def resolve_asset(ref: str, kind: str) -> Path:
    clean = ref
    if clean.startswith("music:"):
        clean, kind = clean[6:], "music"
    elif clean.startswith("sfx:"):
        clean, kind = clean[4:], "sfx"

    table = MUSIC_ALIASES if kind == "music" else SFX_ALIASES
    if clean in table:
        p = STARTER / table[clean]
        if p.exists():
            return p
    p = Path(clean)
    if not p.is_absolute():
        for base in (REPO, STARTER):
            cand = base / p
            if cand.exists():
                return cand
    if p.exists():
        return p
    raise FileNotFoundError(f"Audio asset not found ({kind}): {ref}")


def decode_ffmpeg(path: Path, af: str | None = None, offset_s: float = 0.0, dur_s: float | None = None) -> np.ndarray:
    """Decode any audio file via FFmpeg into float32 stereo [N, 2] at 48 kHz."""
    cmd = ["ffmpeg", "-v", "error"]
    if offset_s > 0:
        cmd += ["-ss", f"{offset_s:.4f}"]
    cmd += ["-i", str(path)]
    if dur_s is not None:
        cmd += ["-t", f"{dur_s:.4f}"]
    if af:
        cmd += ["-af", af]
    cmd += ["-ar", str(SR), "-ac", "2", "-f", "f32le", "-"]
    raw = subprocess.check_output(cmd)
    arr = np.frombuffer(raw, dtype=np.float32)
    if len(arr) < 2:
        return np.zeros((0, 2), dtype=np.float32)
    return arr.reshape(-1, 2).copy()


def apply_pan(stereo: np.ndarray, pan: float) -> np.ndarray:
    """Equal-power pan (-1 = left, 0 = center, +1 = right)."""
    if abs(pan) < 1e-3 or len(stereo) == 0:
        return stereo
    p = max(-1.0, min(1.0, pan))
    ang = (p + 1.0) * (math.pi * 0.25)
    mono = 0.5 * (stereo[:, 0] + stereo[:, 1])
    out = np.empty_like(stereo)
    out[:, 0] = mono * math.cos(ang) * math.sqrt(2.0)
    out[:, 1] = mono * math.sin(ang) * math.sqrt(2.0)
    return out


def fade_edges(buf: np.ndarray, fade_in_s: float, fade_out_s: float) -> np.ndarray:
    n = len(buf)
    fi = min(n, int(round(fade_in_s * SR)))
    fo = min(n, int(round(fade_out_s * SR)))
    if fi > 1:
        ramp = np.linspace(0.0, 1.0, fi, dtype=np.float32)[:, None]
        buf[:fi] *= ramp
    if fo > 1:
        ramp = np.linspace(1.0, 0.0, fo, dtype=np.float32)[:, None]
        buf[n - fo:] *= ramp
    return buf


def add_into(dst: np.ndarray, src: np.ndarray, start_s: float, gain_db: float = 0.0) -> None:
    i0 = int(round(start_s * SR))
    if i0 >= len(dst) or len(src) == 0:
        return
    src_i0 = 0
    if i0 < 0:
        src_i0 = -i0
        i0 = 0
    n = min(len(dst) - i0, len(src) - src_i0)
    if n <= 0:
        return
    dst[i0 : i0 + n] += src[src_i0 : src_i0 + n] * db(gain_db)


def compute_voice_duck_curve(voice: np.ndarray, duck_db: float = -10.5) -> np.ndarray:
    """Smooth lookahead sidechain gain curve (1.0 in pauses, duck_db during speech)."""
    if len(voice) == 0 or np.max(np.abs(voice)) < 1e-4:
        return np.ones((len(voice), 1), dtype=np.float32)
    mono = np.abs(0.5 * (voice[:, 0] + voice[:, 1]))
    # Fast RMS detector (25ms window)
    rms = np.sqrt(uniform_filter1d(mono * mono, size=int(0.025 * SR)))
    active = (rms > 0.018).astype(np.float32)
    # Lookahead dilation so music ducks 45ms BEFORE consonants hit, releases smoothly over 240ms
    lookahead = int(0.045 * SR)
    if lookahead < len(active):
        shifted = np.concatenate([active[lookahead:], np.zeros(lookahead, dtype=np.float32)])
        active = np.maximum(active, shifted)
    # Smooth asymmetric attack/release envelope
    env = uniform_filter1d(active, size=int(0.18 * SR))
    env = np.clip(env * 1.45, 0.0, 1.0)
    duck_lin = db(duck_db)
    gain = 1.0 - env * (1.0 - duck_lin)
    return gain.astype(np.float32)[:, None]


def measure_bands_and_lufs(wav_path: Path) -> dict[str, Any]:
    """Compute exact 6-band spectral percentages + integrated LUFS matching our forensic audit."""
    sr, data = wavfile.read(wav_path)
    x = data.astype(np.float64) / 32768.0
    mono = x.mean(axis=1) if x.ndim == 2 else x
    peak_dbfs = 20.0 * math.log10(max(1e-9, float(np.max(np.abs(x)))))
    # Welch-style averaged power spectrum over 4096-sample Hann windows
    win = np.hanning(4096)
    step = 2048
    psd = np.zeros(2049, dtype=np.float64)
    cnt = 0
    for i in range(0, max(1, len(mono) - 4096), step):
        seg = mono[i : i + 4096]
        if len(seg) < 4096:
            seg = np.pad(seg, (0, 4096 - len(seg)))
        spec = np.fft.rfft(seg * win)
        psd += (spec.real ** 2 + spec.imag ** 2)
        cnt += 1
    psd /= max(1, cnt)
    freqs = np.fft.rfftfreq(4096, 1.0 / sr)
    total = float(np.sum(psd[(freqs >= 20) & (freqs <= 18000)])) + 1e-12

    def band_pct(lo: float, hi: float) -> float:
        return round(100.0 * float(np.sum(psd[(freqs >= lo) & (freqs < hi)])) / total, 2)

    # Measure integrated LUFS via FFmpeg loudnorm
    cmd = ["ffmpeg", "-v", "info", "-i", str(wav_path), "-af", "loudnorm=print_format=json", "-f", "null", "-"]
    p = subprocess.run(cmd, capture_output=True, text=True)
    lufs = None
    stderr = p.stderr
    j_start = stderr.rfind("{")
    j_end = stderr.rfind("}")
    if j_start != -1 and j_end > j_start:
        try:
            info = json.loads(stderr[j_start : j_end + 1])
            lufs = float(info.get("input_i", 0.0))
        except Exception:
            pass

    return {
        "lufs": lufs,
        "peak_dbfs": round(peak_dbfs, 2),
        "bands_pct": {
            "sub_20_80": band_pct(20, 80),
            "bass_80_250": band_pct(80, 250),
            "lowmid_250_800": band_pct(250, 800),
            "mid_800_3500": band_pct(800, 3500),
            "pres_3500_8000": band_pct(3500, 8000),
            "air_8k_18k": band_pct(8000, 18000),
        },
    }


def render_mix(spec: dict[str, Any], out_wav: Path) -> dict[str, Any]:
    dur_s = float(spec["duration_s"])
    total_n = int(round(dur_s * SR))
    target_lufs = float(spec.get("target_lufs", -14.0))

    voice_bus = np.zeros((total_n, 2), dtype=np.float32)
    music_bus = np.zeros((total_n, 2), dtype=np.float32)
    sfx_bus = np.zeros((total_n, 2), dtype=np.float32)

    # 1. Broadcast Voice Bus (high-pass 85Hz, de-mud -3dB@310Hz, presence +3.2dB@3.4kHz, air +4.2dB@9.5kHz, 4:1 comp)
    voice_af = (
        "highpass=f=85,"
        "equalizer=f=310:t=q:w=1.2:g=-3.0,"
        "equalizer=f=3400:t=q:w=1.1:g=3.2,"
        "treble=f=9500:g=4.2,"
        "acompressor=threshold=-18dB:ratio=4:attack=5:release=60:makeup=3"
    )
    if spec.get("voice"):
        v = spec["voice"]
        v_path = resolve_asset(v["path"], "voice")
        v_buf = decode_ffmpeg(v_path, af=voice_af, offset_s=float(v.get("offset_s", 0.0)))
        add_into(voice_bus, v_buf, float(v.get("start_s", 0.0)), float(v.get("gain_db", 0.0)))

    # 2. Music Bed Bus (musical warmth + vocal pocket dip + crisp sheen so bass & air shine!)
    music_af = (
        "highpass=f=38,"
        "equalizer=f=120:t=q:w=1.0:g=1.8,"
        "equalizer=f=1800:t=q:w=1.1:g=-2.5,"
        "treble=f=9500:g=2.5"
    )
    for cue in spec.get("music", []):
        m_path = resolve_asset(cue["track"], "music")
        c_start = float(cue.get("start_s", 0.0))
        c_end = float(cue.get("end_s", dur_s))
        c_dur = max(0.05, c_end - c_start)
        m_buf = decode_ffmpeg(m_path, af=music_af, offset_s=float(cue.get("offset_s", 0.0)), dur_s=c_dur)
        # Loop cleanly if track is shorter than requested segment
        if len(m_buf) > 0 and len(m_buf) < int(round(c_dur * SR)):
            reps = int(math.ceil(c_dur * SR / len(m_buf)))
            m_buf = np.tile(m_buf, (reps, 1))[: int(round(c_dur * SR))]
        fade_edges(m_buf, float(cue.get("fade_in", 0.15)), float(cue.get("fade_out", 0.25)))
        add_into(music_bus, m_buf, c_start, float(cue.get("gain_db", -5.0)))

    # Smooth voice-triggered sidechain ducking on the music bed
    duck_db = float(spec.get("duck_db", -10.5))
    if np.max(np.abs(voice_bus)) > 1e-4:
        music_bus *= compute_voice_duck_curve(voice_bus, duck_db=duck_db)

    # 3. Beat-Synced Stereo SFX Bus (bright crisp top-end shelf + equal-power pan)
    sfx_af = "highpass=f=60,treble=f=9500:g=2.2"
    for cue in spec.get("sfx", []):
        s_path = resolve_asset(cue["sound"], "sfx")
        trim_s = cue.get("trim_s")
        s_buf = decode_ffmpeg(
            s_path,
            af=f"{sfx_af},{cue['af']}" if cue.get("af") else sfx_af,
            offset_s=float(cue.get("offset_s", 0.0)),
            dur_s=float(trim_s) if trim_s is not None else None,
        )
        fade_edges(s_buf, float(cue.get("fade_in", 0.005)), float(cue.get("fade_out", 0.04)))
        s_buf = apply_pan(s_buf, float(cue.get("pan", 0.0)))
        add_into(sfx_bus, s_buf, float(cue["at_s"]), float(cue.get("gain_db", -3.0)))

    # 4. Sum buses + soft headroom safety + FFmpeg two-pass loudnorm to exact target LUFS (-14 LUFS)
    mix = voice_bus + music_bus + sfx_bus
    # Gentle soft-clip before loudness pass if transient peaks > 0.98
    peak = float(np.max(np.abs(mix)))
    if peak > 0.98:
        mix = np.tanh(mix / max(1.0, peak * 1.05)) * 0.96

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        raw_path = Path(tmp.name)
    try:
        wavfile.write(raw_path, SR, np.clip(mix * 32767.0, -32768, 32767).astype(np.int16))
        # Pass 1: measure true integrated loudness
        p1 = subprocess.run(
            [
                "ffmpeg", "-v", "info", "-i", str(raw_path),
                "-af", f"loudnorm=I={target_lufs}:TP=-1.0:LRA=7:print_format=json",
                "-f", "null", "-",
            ],
            capture_output=True, text=True, check=True,
        )
        js, je = p1.stderr.rfind("{"), p1.stderr.rfind("}")
        m = json.loads(p1.stderr[js : je + 1])
        # Pass 2: exact linear loudness normalization + true-peak ceiling -1.0 dBTP
        af2 = (
            f"loudnorm=I={target_lufs}:TP=-1.0:LRA=7:linear=true:"
            f"measured_I={m['input_i']}:measured_LRA={m['input_lra']}:"
            f"measured_TP={m['input_tp']}:measured_thresh={m['input_thresh']}:"
            f"offset={m['target_offset']}"
        )
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", str(raw_path), "-af", af2, "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", str(out_wav)],
            check=True,
        )
    finally:
        raw_path.unlink(missing_ok=True)

    return measure_bands_and_lufs(out_wav)


def main() -> None:
    ap = argparse.ArgumentParser(description="Broadcast audio mastering & SFX engine for Stick-3D shorts.")
    ap.add_argument("spec", nargs="?", help="Path to JSON mix spec")
    ap.add_argument("output", nargs="?", help="Output 48kHz stereo WAV path")
    ap.add_argument("--list-assets", action="store_true", help="List all available music and SFX aliases")
    args = ap.parse_args()

    if args.list_assets:
        print("=== MUSIC ALIASES (music:<name>) ===")
        for k, v in sorted(MUSIC_ALIASES.items()):
            print(f"  {k:22s} -> {v}")
        print("\n=== SFX ALIASES (sfx:<name>) ===")
        for k, v in sorted(SFX_ALIASES.items()):
            print(f"  {k:22s} -> {v}")
        return

    if not args.spec or not args.output:
        ap.error("Provide <spec.json> <output.wav> or --list-assets")

    spec = json.loads(Path(args.spec).read_text())
    stats = render_mix(spec, Path(args.output))
    print(f"Mastered {args.output} ({spec['duration_s']}s @ {SR}Hz stereo)")
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
