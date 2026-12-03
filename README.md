# Animated Shorts

Vertical animated story shorts (`1080×1920` / `1440×2560`, `30 fps`) built with Three.js inside Remotion: 2D hand-drawn stick-figure characters in stylized 3D sets, continuous ease-in-out camera motion, grounded VFX, locked kinetic captions, FluidSynth scores, and `-14 LUFS` mastered audio.

## Architecture

| Path | Purpose |
| --- | --- |
| `.agents/skills/stick-3d-short/SKILL.md` | Default V2 production skill and quality targets |
| `AGENTS.md` | Repo-level agent instructions |
| `src/lib/pbr3d/` | CC0 Poly Haven HDRI reflections, PBR normal/roughness textures, glTF props/foliage, instanced 3D grass & ballast |
| `src/lib/stick2d/` | 2D hand-drawn stick-figure actors (`StickActor`, outfits, expressions, lip-sync, `cardShade`) |
| `src/lib/smooth3d/` | Beveled/curved 3D prop helpers, volumetric shafts, `StylizedRig`, Remotion/Three sync |
| `scripts/fetch_polyhaven.py` | Downloads CC0 Poly Haven HDRIs, 1K PBR textures, and glTF models into `public/assets/pbr/` |
| `src/lib/camera/` | Ease-in-out camera glides, capped hold push-ins, impact kicks, punch-ins, DOF focus |
| `src/lib/vfx/` | Grounded physical VFX (`ComicParticles`, `ImpactRing`, `SpeedLines`, `FlashOverlay`) |
| `src/lib/captions/` | Locked `70.3%` 1–2 word kinetic captions (`buildCaptionChunks`, `KineticCaptions`) |
| `src/videos/` | Individual short compositions (`FakeFlushV2` and `UpgradeShowcase` are the V2 references) |
| `scripts/score_synth.py` | FluidSynth MIDI score renderer (`assets/audio/soundfonts/GeneralUser-GS.sf2`) |
| `scripts/audio_master.py` | Declarative JSON audio mixer, vocal EQ, music ducking, and `-14 LUFS` mastering |
| `scripts/omnivoice_narration.py` | Local narration generator using OmniVoice |
| `references/` | Private style research (`ANALYSIS.md`, 1,140 contact-sheet frames in `sheets/`, 152 hi-res `540×960` comparison frames in `frames/`, transcripts) |

## Setup

Install Node dependencies, fetch CC0 Poly Haven PBR assets (`public/assets/pbr/`), and verify types:

```sh
npm ci
python3 scripts/fetch_polyhaven.py
npm run typecheck
npm run studio
```

Set up Python for audio synthesis, mastering, and QA (requires `ffmpeg` and `fluidsynth`):

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

## Local Narration (OmniVoice)

On Apple Silicon, use Python 3.11 and FFmpeg. OmniVoice uses its own venv and caches model files in `.cache/omnivoice/`:

```sh
python3.11 -m venv .venv-omnivoice
.venv-omnivoice/bin/python -m pip install -r requirements-omnivoice.txt
.venv-omnivoice/bin/python scripts/omnivoice_narration.py narration.txt out/voice.wav
```

## Audio & Rendering

Render a FluidSynth score and master the final audio mix:

```sh
.venv/bin/python scripts/score_synth.py src/videos/<name>/score_spec.json out/<name>/score.wav
.venv/bin/python scripts/audio_master.py src/videos/<name>/mix_spec.json public/<name>/mix.wav
```

Render a composition:

```sh
npx remotion render src/index.tsx <CompId> out/<name>/<name>.mp4 --codec h264 --crf 16 --gl=angle --concurrency=4
```

## License

Code and docs are MIT (see `LICENSE`). Reference material under `references/` is private study material only.
