#!/usr/bin/env python3
"""
Sampled Studio MIDI Score Engine for Stick-3D Animated Shorts.
Renders warm, humanized, story-matched acoustic/cozy instrument scores via FluidSynth
and multi-sampled SoundFonts (MuseScore General HQ / GeneralUser GS) into 48 kHz stereo WAVs
ready to drop directly into scripts/audio_master.py.

Usage:
  .venv/bin/python scripts/score_synth.py score_spec.json out/score.wav
  .venv/bin/python scripts/score_synth.py --list-instruments
"""
from __future__ import annotations

import argparse
import json
import math
import random
import subprocess
import tempfile
from pathlib import Path
from typing import Any

import mido

REPO = Path(__file__).resolve().parents[1]
SOUNDFONT_DIR = REPO / "assets" / "audio" / "soundfonts"
SOUNDFONTS = {
    "musescore": SOUNDFONT_DIR / "MuseScore_General.sf3",
    "generaluser": SOUNDFONT_DIR / "GeneralUser-GS.sf2",
}

# Curated house instrument palette (General MIDI program numbers, 0-indexed)
# Matched to the cozy storybook acoustic/lounge palette: Rhodes, celesta/glockenspiel,
# upright bass, pizzicato strings, accordion, marimba, koto, nylon guitar, flute, brush drums.
INSTRUMENT_PRESETS: dict[str, dict[str, Any]] = {
    "piano":        {"program": 0,   "pan": 58, "vol": 96,  "reverb": 42, "chorus": 10},
    "epiano":       {"program": 4,   "pan": 50, "vol": 102, "reverb": 48, "chorus": 26},
    "celesta":      {"program": 8,   "pan": 76, "vol": 86,  "reverb": 62, "chorus": 18},
    "glockenspiel": {"program": 9,   "pan": 82, "vol": 74,  "reverb": 65, "chorus": 12},
    "music_box":    {"program": 10,  "pan": 78, "vol": 80,  "reverb": 60, "chorus": 16},
    "vibraphone":   {"program": 11,  "pan": 72, "vol": 92,  "reverb": 56, "chorus": 24},
    "marimba":      {"program": 12,  "pan": 74, "vol": 94,  "reverb": 40, "chorus": 8},
    "accordion":    {"program": 21,  "pan": 42, "vol": 84,  "reverb": 46, "chorus": 18},
    "harmonica":    {"program": 22,  "pan": 44, "vol": 82,  "reverb": 48, "chorus": 14},
    "nylon":        {"program": 24,  "pan": 46, "vol": 94,  "reverb": 44, "chorus": 10},
    "upright_bass": {"program": 32,  "pan": 64, "vol": 106, "reverb": 20, "chorus": 0},
    "finger_bass":  {"program": 33,  "pan": 64, "vol": 102, "reverb": 18, "chorus": 4},
    "pizzicato":    {"program": 45,  "pan": 80, "vol": 96,  "reverb": 44, "chorus": 8},
    "harp":         {"program": 46,  "pan": 48, "vol": 88,  "reverb": 58, "chorus": 14},
    "strings":      {"program": 48,  "pan": 60, "vol": 76,  "reverb": 64, "chorus": 22},
    "warm_strings": {"program": 49,  "pan": 62, "vol": 74,  "reverb": 68, "chorus": 24},
    "clarinet":     {"program": 71,  "pan": 44, "vol": 82,  "reverb": 48, "chorus": 10},
    "flute":        {"program": 73,  "pan": 54, "vol": 84,  "reverb": 56, "chorus": 12},
    "kalimba":      {"program": 108, "pan": 76, "vol": 90,  "reverb": 46, "chorus": 10},
    "koto":         {"program": 107, "pan": 40, "vol": 88,  "reverb": 52, "chorus": 12},
    "shamisen":     {"program": 106, "pan": 42, "vol": 86,  "reverb": 42, "chorus": 8},
    "drums":        {"program": 40,  "pan": 64, "vol": 78,  "reverb": 32, "chorus": 0, "is_drum": True},
}

NOTE_SEMITONES = {
    "C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "Fb": 4, "E#": 5,
    "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11, "Cb": 11,
}

CHORD_INTERVALS: dict[str, list[int]] = {
    "":      [0, 4, 7],
    "maj":   [0, 4, 7],
    "m":     [0, 3, 7],
    "min":   [0, 3, 7],
    "dim":   [0, 3, 6],
    "aug":   [0, 4, 8],
    "sus2":  [0, 2, 7],
    "sus4":  [0, 5, 7],
    "5":     [0, 7],
    "6":     [0, 4, 7, 9],
    "m6":    [0, 3, 7, 9],
    "6/9":   [0, 4, 7, 9, 14],
    "7":     [0, 4, 7, 10],
    "maj7":  [0, 4, 7, 11],
    "m7":    [0, 3, 7, 10],
    "m7b5":  [0, 3, 6, 10],
    "dim7":  [0, 3, 6, 9],
    "9":     [0, 4, 7, 10, 14],
    "maj9":  [0, 4, 7, 11, 14],
    "m9":    [0, 3, 7, 10, 14],
    "add9":  [0, 4, 7, 14],
    "madd9": [0, 3, 7, 14],
    "7sus4": [0, 5, 7, 10],
}

DRUM_NOTES = {
    "kick": 36,
    "rim": 37,
    "snare": 38,
    "brush_tap": 38,
    "brush_swirl": 40,
    "hat_closed": 42,
    "hat_pedal": 44,
    "hat_open": 46,
    "ride": 51,
    "tambourine": 54,
    "wood_hi": 76,
    "wood_lo": 77,
    "triangle": 81,
    "shaker": 82,
    "cabasa": 69,
}


def parse_note(token: str | int) -> int:
    """Convert 'C4', 'F#5', 'Bb3', or MIDI integer to MIDI note number."""
    if isinstance(token, int):
        return token
    s = token.strip()
    if s in DRUM_NOTES:
        return DRUM_NOTES[s]
    if len(s) >= 2 and s[1] in ("#", "b"):
        pc, oct_s = s[:2], s[2:]
    else:
        pc, oct_s = s[:1], s[1:]
    return 12 * (int(oct_s) + 1) + NOTE_SEMITONES[pc]


def parse_chord(symbol: str, octave: int = 4) -> tuple[int, list[int]]:
    """Parse chord like 'Dm9', 'G13'->'G9', 'Fmaj7/A' into (bass_midi, voicing_midis)."""
    sym = symbol.strip()
    bass_override = None
    if "/" in sym and not sym.endswith("6/9"):
        sym, bass_str = sym.rsplit("/", 1)
        bass_override = NOTE_SEMITONES[bass_str.strip()]
    if len(sym) >= 2 and sym[1] in ("#", "b"):
        root_s, qual = sym[:2], sym[2:]
    else:
        root_s, qual = sym[:1], sym[1:]
    root_pc = NOTE_SEMITONES[root_s]
    intervals = CHORD_INTERVALS.get(qual)
    if intervals is None:
        raise ValueError(f"Unknown chord quality in '{symbol}' (qual='{qual}')")
    base = 12 * (octave + 1) + root_pc
    notes = [base + iv for iv in intervals]
    # Keep upper voicing comfortably within C4..A5 for warm comping
    voicing = []
    for n in notes:
        while n > 77:
            n -= 12
        while n < 55:
            n += 12
        voicing.append(n)
    voicing = sorted(set(voicing))
    bass_pc = bass_override if bass_override is not None else root_pc
    bass_midi = 12 * 3 + bass_pc  # C2..B2 range (36..47)
    if bass_midi > 48:
        bass_midi -= 12
    if bass_midi < 34:
        bass_midi += 12
    return bass_midi, voicing


class NoteEvent:
    __slots__ = ("ch", "note", "vel", "start_beat", "dur_beats")

    def __init__(self, ch: int, note: int, vel: int, start_beat: float, dur_beats: float):
        self.ch = ch
        self.note = max(0, min(127, int(note)))
        self.vel = max(1, min(127, int(vel)))
        self.start_beat = float(start_beat)
        self.dur_beats = max(0.05, float(dur_beats))


def apply_swing(beat: float, swing: float) -> float:
    """Apply subtle 8th-note swing (0.0 = straight, 0.16 = gentle lounge swing)."""
    if swing <= 0.0:
        return beat
    frac = beat - math.floor(beat)
    # Shift off-beat 8ths (around 0.5) forward smoothly
    if 0.35 <= frac <= 0.65:
        dist = 1.0 - abs(frac - 0.5) / 0.15
        return beat + swing * 0.5 * dist
    return beat


def render_pattern(
    pattern_name: str,
    ch: int,
    bar_start: float,
    beats_per_bar: float,
    chord_sym: str,
    octave: int,
    vel_scale: float,
    rng: random.Random,
    events: list[NoteEvent],
) -> None:
    """Expand high-level musical arrangement patterns for one bar."""
    bass_n, voicing = parse_chord(chord_sym, octave=octave)
    fifth = bass_n + 7 if bass_n + 7 <= 52 else bass_n - 5

    def v(base: int) -> int:
        return max(12, min(122, int(round(base * vel_scale + rng.randint(-4, 4)))))

    if pattern_name == "rhodes_cozy":
        # Rolled warm 7th/9th chord on beat 1 + gentle syncopated push on beat 2.5
        for idx, n in enumerate(voicing):
            events.append(NoteEvent(ch, n, v(68 - idx * 3), bar_start + idx * 0.032, 1.85))
        if beats_per_bar >= 4:
            for idx, n in enumerate(voicing):
                events.append(NoteEvent(ch, n, v(54 - idx * 2), bar_start + 2.5 + idx * 0.024, 1.35))

    elif pattern_name == "rhodes_pad":
        # Lush sustained rolled chord for reflective / tension moments
        for idx, n in enumerate(voicing):
            events.append(NoteEvent(ch, n, v(64 - idx * 2), bar_start + idx * 0.045, beats_per_bar - 0.12))

    elif pattern_name == "rhodes_bouncy":
        # Bouncy Animal-Crossing / Nintendo lounge comp: 1, 2.5, 3.5
        hits = [(0.0, 1.15, 70), (1.5, 0.75, 52), (2.5, 1.25, 62)] if beats_per_bar >= 4 else [(0.0, 1.5, 68), (2.0, 0.85, 52)]
        for off, dur, vel in hits:
            for idx, n in enumerate(voicing):
                events.append(NoteEvent(ch, n, v(vel - idx * 2), bar_start + off + idx * 0.025, dur))

    elif pattern_name == "bass_cozy":
        # Warm upright bass: root on 1, fifth/approach on 2.5 & 3.5
        events.append(NoteEvent(ch, bass_n, v(84), bar_start + 0.0, 1.35))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, fifth, v(66), bar_start + 1.5, 0.85))
            events.append(NoteEvent(ch, bass_n, v(76), bar_start + 2.5, 0.95))
            events.append(NoteEvent(ch, fifth, v(58), bar_start + 3.5, 0.42))
        else:
            events.append(NoteEvent(ch, fifth, v(64), bar_start + 2.0, 0.85))

    elif pattern_name == "bass_pulse":
        # Gentle heartbeat root-fifth pulse for tension/escalation
        events.append(NoteEvent(ch, bass_n, v(82), bar_start + 0.0, 0.90))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, bass_n, v(64), bar_start + 1.0, 0.65))
            events.append(NoteEvent(ch, fifth, v(74), bar_start + 2.0, 0.90))
            events.append(NoteEvent(ch, bass_n, v(60), bar_start + 3.0, 0.65))

    elif pattern_name == "bass_whole":
        # Deep sustained upright root for spacious tension
        events.append(NoteEvent(ch, bass_n, v(80), bar_start + 0.0, beats_per_bar - 0.15))

    elif pattern_name == "pizz_curious":
        # Nimble, tiptoeing pizzicato arpeggio (classic explainer curiosity bounce)
        seq = [voicing[0], voicing[-1], voicing[min(1, len(voicing)-1)], voicing[min(2, len(voicing)-1)]]
        steps = [(0.0, 0, 74), (0.5, 2, 56), (1.0, 1, 66), (2.0, 0, 70), (2.5, 3, 58), (3.0, 2, 62), (3.5, 1, 52)]
        for off, si, vel in steps:
            if off < beats_per_bar:
                events.append(NoteEvent(ch, seq[si % len(seq)], v(vel), bar_start + off, 0.34))

    elif pattern_name == "pizz_sneak":
        # Tiptoe staccato pizzicato on offbeats for sneaky/awkward beats
        steps = [(0.0, 0, 76), (1.0, 1, 62), (1.5, 2, 54), (2.0, 0, 72), (3.0, -1, 66)]
        for off, idx, vel in steps:
            if off < beats_per_bar:
                events.append(NoteEvent(ch, voicing[idx % len(voicing)], v(vel), bar_start + off, 0.28))

    elif pattern_name == "celesta_sparkle":
        # Delicate high celesta/glockenspiel sparkle accents (never cluttered!)
        hi = [n + 12 for n in voicing if n + 12 <= 96] or [n for n in voicing]
        events.append(NoteEvent(ch, hi[-1], v(62), bar_start + 0.5, 0.65))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, hi[0], v(52), bar_start + 2.0, 0.55))
            events.append(NoteEvent(ch, hi[min(1, len(hi)-1)], v(58), bar_start + 3.5, 0.70))

    elif pattern_name == "koto_accent":
        # Delicate Japanese koto plucks highlighting chord tones on key beats
        hi = [n for n in voicing]
        events.append(NoteEvent(ch, hi[0], v(72), bar_start + 0.0, 0.85))
        events.append(NoteEvent(ch, hi[-1], v(64), bar_start + 1.5, 0.65))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, hi[min(1, len(hi)-1)], v(68), bar_start + 2.5, 0.75))
            events.append(NoteEvent(ch, hi[-1] + 12 if hi[-1] + 12 <= 92 else hi[-1], v(58), bar_start + 3.0, 0.80))

    elif pattern_name == "nylon_bossa":
        # Gentle nylon guitar cozy plucking
        events.append(NoteEvent(ch, bass_n + 12, v(68), bar_start + 0.0, 0.75))
        for idx, n in enumerate(voicing[:3]):
            events.append(NoteEvent(ch, n, v(58), bar_start + 0.5 + idx * 0.02, 0.45))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, bass_n + 12, v(62), bar_start + 2.0, 0.75))
            for idx, n in enumerate(voicing[:3]):
                events.append(NoteEvent(ch, n, v(54), bar_start + 2.5 + idx * 0.02, 0.55))
                events.append(NoteEvent(ch, n, v(48), bar_start + 3.5 + idx * 0.02, 0.40))

    elif pattern_name == "accordion_sigh":
        # Soft sustained accordion chord pad (gentle nostalgic storybook feel)
        for idx, n in enumerate(voicing[:3]):
            events.append(NoteEvent(ch, n, v(56 - idx * 3), bar_start + 0.0, beats_per_bar - 0.2))

    elif pattern_name == "strings_tension":
        # Soft warm strings pad for dramatic stakes
        for idx, n in enumerate(voicing):
            events.append(NoteEvent(ch, n, v(58 - idx * 2), bar_start + 0.0, beats_per_bar - 0.08))

    elif pattern_name == "drums_light":
        # Ultra-light cozy percussion: soft shaker + woodblock + gentle rim/brush (zero harsh kit!)
        for i in range(int(beats_per_bar * 2)):
            off = i * 0.5
            events.append(NoteEvent(ch, DRUM_NOTES["shaker"], v(34 if i % 2 == 0 else 22), bar_start + off, 0.2))
        events.append(NoteEvent(ch, DRUM_NOTES["kick"], v(44), bar_start + 0.0, 0.25))
        events.append(NoteEvent(ch, DRUM_NOTES["wood_lo"], v(48), bar_start + 1.0, 0.2))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, DRUM_NOTES["kick"], v(38), bar_start + 2.5, 0.25))
            events.append(NoteEvent(ch, DRUM_NOTES["wood_hi"], v(44), bar_start + 3.0, 0.2))
            events.append(NoteEvent(ch, DRUM_NOTES["rim"], v(36), bar_start + 3.5, 0.2))

    elif pattern_name == "drums_tick":
        # Minimal ticking woodblock + shaker pulse for suspense/problem beats
        for b in range(int(beats_per_bar)):
            note = DRUM_NOTES["wood_hi"] if b % 2 == 0 else DRUM_NOTES["wood_lo"]
            events.append(NoteEvent(ch, note, v(46 if b == 0 else 34), bar_start + b, 0.2))
            events.append(NoteEvent(ch, DRUM_NOTES["shaker"], v(22), bar_start + b + 0.5, 0.15))

    elif pattern_name == "bass_minimal":
        # Slow, unhurried upright bass with tons of open air (Rick's signature minimal groove)
        events.append(NoteEvent(ch, bass_n, v(82), bar_start + 0.0, 1.45))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, fifth, v(66), bar_start + 2.5, 0.95))
            if rng.random() < 0.45:
                events.append(NoteEvent(ch, bass_n + 2, v(52), bar_start + 3.5, 0.38))

    elif pattern_name == "pizz_minimal":
        # Crisp, dry 2-3 note offbeat pizzicato taps with lots of space
        events.append(NoteEvent(ch, voicing[0], v(68), bar_start + 1.0, 0.25))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, voicing[-1], v(60), bar_start + 2.5, 0.25))
            events.append(NoteEvent(ch, voicing[min(1, len(voicing)-1)], v(54), bar_start + 3.0, 0.22))

    elif pattern_name == "marimba_pulse":
        # Dry, wooden miniature clockwork pulse (only 3-4 quiet taps per bar)
        events.append(NoteEvent(ch, voicing[0], v(62), bar_start + 0.5, 0.30))
        events.append(NoteEvent(ch, voicing[min(1, len(voicing)-1)], v(56), bar_start + 1.5, 0.30))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, voicing[-1], v(60), bar_start + 3.0, 0.35))

    elif pattern_name == "nylon_sparse":
        # Ultra-sparse 2-note plucked acoustic/koto punctuation (never strumming)
        events.append(NoteEvent(ch, voicing[0], v(66), bar_start + 0.0, 0.75))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, voicing[-1], v(58), bar_start + 2.0, 0.65))

    elif pattern_name == "drums_minimal":
        # Ultra-restrained dry miniature ticks (zero constant shaker!)
        events.append(NoteEvent(ch, DRUM_NOTES["wood_lo"], v(44), bar_start + 1.0, 0.15))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, DRUM_NOTES["rim"], v(36), bar_start + 3.0, 0.15))
            if rng.random() < 0.5:
                events.append(NoteEvent(ch, DRUM_NOTES["wood_hi"], v(34), bar_start + 3.5, 0.12))

    elif pattern_name == "drums_brush":
        # Warm lounge brush groove for upbeat reveal/payoff
        events.append(NoteEvent(ch, DRUM_NOTES["kick"], v(50), bar_start + 0.0, 0.25))
        events.append(NoteEvent(ch, DRUM_NOTES["brush_tap"], v(46), bar_start + 1.0, 0.2))
        events.append(NoteEvent(ch, DRUM_NOTES["shaker"], v(30), bar_start + 0.5, 0.2))
        events.append(NoteEvent(ch, DRUM_NOTES["shaker"], v(26), bar_start + 1.5, 0.2))
        if beats_per_bar >= 4:
            events.append(NoteEvent(ch, DRUM_NOTES["kick"], v(42), bar_start + 2.5, 0.25))
            events.append(NoteEvent(ch, DRUM_NOTES["brush_tap"], v(48), bar_start + 3.0, 0.2))
            events.append(NoteEvent(ch, DRUM_NOTES["wood_hi"], v(38), bar_start + 2.0, 0.2))
            events.append(NoteEvent(ch, DRUM_NOTES["shaker"], v(30), bar_start + 2.5, 0.2))
            events.append(NoteEvent(ch, DRUM_NOTES["shaker"], v(24), bar_start + 3.5, 0.2))
    else:
        raise ValueError(f"Unknown pattern: {pattern_name}")


def build_midi(spec: dict[str, Any], midi_path: Path) -> float:
    """Compile JSON score spec into a humanized multi-channel MIDI file. Returns total duration (s)."""
    bpm = float(spec.get("bpm", 104.0))
    beats_per_bar = float(spec.get("beats_per_bar", 4.0))
    swing = float(spec.get("swing", 0.08))
    humanize_ms = float(spec.get("humanize_ms", 11.0))
    rng = random.Random(int(spec.get("seed", 42)))

    tpq = 480
    mid = mido.MidiFile(ticks_per_beat=tpq)
    tempo_track = mido.MidiTrack()
    tempo_track.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(bpm), time=0))
    mid.tracks.append(tempo_track)

    # Allocate MIDI channels (skip channel 9 which is GM percussion)
    inst_cfg: dict[str, dict[str, Any]] = spec.get("instruments", {})
    chan_map: dict[str, int] = {}
    next_ch = 0

    for name, custom in inst_cfg.items():
        preset_name = custom.get("preset", name) if isinstance(custom, dict) else str(custom)
        base = dict(INSTRUMENT_PRESETS.get(preset_name, INSTRUMENT_PRESETS["epiano"]))
        if isinstance(custom, dict):
            base.update(custom)
        if base.get("is_drum") or name == "drums":
            ch = 9
        else:
            if next_ch == 9:
                next_ch += 1
            if next_ch > 15:
                raise ValueError("Maximum 15 melodic channels supported in MIDI")
            ch = next_ch
            next_ch += 1
        chan_map[name] = ch

        # Write initial channel program & CC setup onto tempo_track at t=0
        if "bank" in base:
            tempo_track.append(mido.Message("control_change", channel=ch, control=0, value=int(base["bank"]), time=0))
        tempo_track.append(mido.Message("program_change", channel=ch, program=int(base["program"]), time=0))
        tempo_track.append(mido.Message("control_change", channel=ch, control=7, value=int(base.get("vol", 96)), time=0))
        tempo_track.append(mido.Message("control_change", channel=ch, control=10, value=int(base.get("pan", 64)), time=0))
        tempo_track.append(mido.Message("control_change", channel=ch, control=91, value=int(base.get("reverb", 45)), time=0))
        tempo_track.append(mido.Message("control_change", channel=ch, control=93, value=int(base.get("chorus", 14)), time=0))

    events: list[NoteEvent] = []
    cur_bar = 0.0
    max_beat = 0.0

    for sec in spec.get("sections", []):
        if "start_bar" in sec:
            cur_bar = float(sec["start_bar"])
        sec_bars = float(sec.get("bars", len(sec.get("chords", [])) or 4))
        chords: list[str] = sec.get("chords", [])
        sec_swing = float(sec.get("swing", swing))
        sec_gain = float(sec.get("gain", 1.0))

        # 1. Expand bar-level accompaniment patterns
        patterns: dict[str, Any] = sec.get("patterns", {})
        sec_start_beat = cur_bar * beats_per_bar
        sec_end_beat = (cur_bar + sec_bars) * beats_per_bar
        if chords:
            num_bars = int(math.ceil(sec_bars))
            for b_idx in range(num_bars):
                chord_sym = chords[b_idx % len(chords)]
                bar_beat = (cur_bar + b_idx) * beats_per_bar
                rem_beats = min(beats_per_bar, sec_end_beat - bar_beat)
                if rem_beats <= 0.1:
                    break
                for inst_name, p_cfg in patterns.items():
                    if inst_name not in chan_map:
                        raise ValueError(f"Pattern references undeclared instrument: {inst_name}")
                    if isinstance(p_cfg, str):
                        pname, octv, vscale = p_cfg, 4, 1.0
                    else:
                        pname = p_cfg["pattern"]
                        octv = int(p_cfg.get("octave", 4))
                        vscale = float(p_cfg.get("vel", 1.0))
                    render_pattern(
                        pname,
                        chan_map[inst_name],
                        bar_beat,
                        rem_beats,
                        chord_sym,
                        octv,
                        vscale * sec_gain,
                        rng,
                        events,
                    )

        # 2. Add explicit melodic / motif notes (beat relative to section start!)
        for inst_name, note_list in sec.get("melodies", {}).items():
            if inst_name not in chan_map:
                raise ValueError(f"Melody references undeclared instrument: {inst_name}")
            ch = chan_map[inst_name]
            for item in note_list:
                # Item format: [beat_offset, "E5", dur_beats, vel] or {"beat": ..., "note": ..., "dur": ..., "vel": ...}
                if isinstance(item, list):
                    b_off, tok, dur = float(item[0]), item[1], float(item[2])
                    vel = int(item[3]) if len(item) > 3 else 78
                else:
                    b_off, tok, dur = float(item["beat"]), item["note"], float(item["dur"])
                    vel = int(item.get("vel", 78))
                notes = tok if isinstance(tok, list) else [tok]
                for idx, n_tok in enumerate(notes):
                    midi_n = parse_note(n_tok)
                    vel_h = max(12, min(124, int(round(vel * sec_gain + rng.randint(-4, 4)))))
                    events.append(NoteEvent(ch, midi_n, vel_h, sec_start_beat + b_off + idx * 0.02, dur))

        cur_bar += sec_bars
        max_beat = max(max_beat, cur_bar * beats_per_bar)

    # Convert NoteEvents -> absolute ticks with swing + micro-timing humanization
    sec_per_beat = 60.0 / bpm
    jitter_beats = (humanize_ms / 1000.0) / sec_per_beat
    raw_msgs: list[tuple[int, int, mido.Message]] = []  # (tick, order, msg)

    for ev in events:
        swung = apply_swing(ev.start_beat, swing)
        jitter = rng.uniform(-jitter_beats, jitter_beats) if ev.start_beat > 0.02 else 0.0
        t_on = max(0, int(round((swung + jitter) * tpq)))
        t_off = max(t_on + 24, int(round((swung + ev.dur_beats + jitter * 0.5) * tpq)))
        raw_msgs.append((t_on, 1, mido.Message("note_on", channel=ev.ch, note=ev.note, velocity=ev.vel, time=0)))
        raw_msgs.append((t_off, 0, mido.Message("note_off", channel=ev.ch, note=ev.note, velocity=0, time=0)))

    raw_msgs.sort(key=lambda x: (x[0], x[1]))

    note_track = mido.MidiTrack()
    last_tick = 0
    for tick, _, msg in raw_msgs:
        msg.time = tick - last_tick
        note_track.append(msg)
        last_tick = tick
    note_track.append(mido.MetaMessage("end_of_track", time=tpq * 2))
    mid.tracks.append(note_track)
    mid.save(str(midi_path))

    total_s = max(float(spec.get("duration_s", 0.0)), (max_beat + 2.0) * sec_per_beat)
    return total_s


def render_score(spec_path: Path, out_wav: Path) -> None:
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    sf_key = spec.get("soundfont", "musescore")
    sf_path = SOUNDFONTS.get(sf_key, Path(sf_key))
    if not sf_path.is_absolute():
        sf_path = REPO / sf_path
    if not sf_path.exists():
        raise FileNotFoundError(f"SoundFont not found: {sf_path}")

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="score_synth_") as td:
        midi_path = Path(td) / "score.mid"
        raw_wav = Path(td) / "raw.wav"
        total_s = build_midi(spec, midi_path)

        # Render via FluidSynth with warm studio hall reverb and stereo polish
        gain = float(spec.get("synth_gain", 0.72))
        reverb_room = float(spec.get("reverb_room", 0.60))
        reverb_damp = float(spec.get("reverb_damp", 0.45))
        reverb_level = float(spec.get("reverb_level", 0.42))
        cmd = [
            "fluidsynth",
            "-ni",
            "-F", str(raw_wav),
            "-r", "48000",
            "-g", f"{gain:.3f}",
            "-R", "1",
            "-C", "1",
            "-o", f"synth.reverb.room-size={reverb_room:.2f}",
            "-o", f"synth.reverb.damp={reverb_damp:.2f}",
            "-o", "synth.reverb.width=0.85",
            "-o", f"synth.reverb.level={reverb_level:.2f}",
            "-o", "synth.chorus.level=0.30",
            "-o", "synth.polyphony=256",
            str(sf_path),
            str(midi_path),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

        # Clean studio bus EQ:
        # 'minimal' (default, Rick-matched): clears 250Hz chord mud, lifts crisp 1.8-5kHz bell/pluck detail
        # 'warm': lusher low-mid Rhodes/lounge profile
        target_dur = float(spec.get("duration_s", total_s))
        fade_out = float(spec.get("fade_out_s", 0.6))
        mix_profile = spec.get("mix_profile", "minimal")
        if mix_profile == "warm":
            af_parts = [
                "highpass=f=50",
                "equalizer=f=170:t=q:w=1.0:g=1.6",
                "equalizer=f=2400:t=q:w=1.1:g=-2.2",
                "treble=g=1.4:f=9500",
                "acompressor=threshold=-20dB:ratio=2.2:attack=18:release=180:makeup=1.5",
                "loudnorm=I=-18:TP=-2.0:LRA=9",
            ]
        else:
            af_parts = [
                "highpass=f=55",
                "equalizer=f=260:t=q:w=1.0:g=-3.5",
                "equalizer=f=1800:t=q:w=1.0:g=2.2",
                "equalizer=f=3600:t=q:w=1.1:g=2.8",
                "treble=g=2.0:f=8500",
                "acompressor=threshold=-22dB:ratio=1.8:attack=25:release=200:makeup=1.0",
                "loudnorm=I=-18:TP=-2.0:LRA=11",
            ]
        if fade_out > 0 and target_dur > fade_out:
            af_parts.append(f"afade=t=out:st={target_dur - fade_out:.3f}:d={fade_out:.3f}")

        ff_cmd = [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(raw_wav),
            "-t", f"{target_dur:.4f}",
            "-af", ",".join(af_parts),
            "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
            str(out_wav),
        ]
        subprocess.run(ff_cmd, check=True)
        print(f"Rendered studio score ({sf_path.name}, {spec.get('bpm', 104)} BPM, {target_dur:.2f}s) -> {out_wav}")


def main() -> None:
    ap = argparse.ArgumentParser(description="Sampled Studio MIDI Score Engine (FluidSynth)")
    ap.add_argument("spec", nargs="?", help="Path to score_spec.json")
    ap.add_argument("output", nargs="?", help="Output 48kHz stereo WAV path")
    ap.add_argument("--list-instruments", action="store_true", help="List available instrument presets and patterns")
    args = ap.parse_args()

    if args.list_instruments:
        print("=== SOUNDFONTS ===")
        for k, p in SOUNDFONTS.items():
            print(f"  {k:14s} -> {p.name} ({'OK' if p.exists() else 'MISSING'})")
        print("\n=== INSTRUMENT PRESETS ===")
        for k, cfg in INSTRUMENT_PRESETS.items():
            print(f"  {k:14s}  GM={cfg['program']:3d}  pan={cfg['pan']:2d}  vol={cfg['vol']:3d}")
        print("\n=== ACCOMPANIMENT PATTERNS ===")
        print("  rhodes_cozy, rhodes_pad, rhodes_bouncy, bass_cozy, bass_pulse, bass_whole,")
        print("  pizz_curious, pizz_sneak, celesta_sparkle, koto_accent, nylon_bossa,")
        print("  accordion_sigh, strings_tension, drums_light, drums_tick, drums_brush")
        return

    if not args.spec or not args.output:
        ap.error("Provide <score_spec.json> and <output.wav>, or --list-instruments")
    render_score(Path(args.spec), Path(args.output))


if __name__ == "__main__":
    main()
