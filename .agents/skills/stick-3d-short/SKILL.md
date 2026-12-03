---
name: stick-3d-short
description: Create or revise vertical animated story shorts with hand-drawn stick figures in stylized 3D sets, using the shared V2 camera, effects, captions, and audio tools. Use by default for all animated story shorts in this repo.
---

# Stick-3D Animated Story Shorts (V2 Pipeline)

Build original 55–67 s vertical shorts (`1080 × 1920`, `30 fps`, exported at `1080 × 1920` or `1440 × 2560`) combining **2D hand-drawn stick-figure characters** with **smooth, curved, richly lit 3D environments**, continuous ease-in-out camera motion, physically grounded VFX, locked all-white captions, and broadcast-mastered audio (`-14 LUFS`).

- **Core aesthetic rule:** Always pair **2D flat hand-drawn stick-figure characters** (`src/lib/stick2d/`) with **smooth, curved, richly textured 3D sets & props** (`src/lib/smooth3d/`). **Never** use 3D sphere/balloon characters or blocky/faceted low-poly Kenney cubes.
- **Reference implementations:** Use `FakeFlushV2` (`src/videos/fake-flush-v2/`) for full narrative acting, continuous camera takes, locked captions, and minimal FluidSynth scoring, and `UpgradeShowcase` (`src/videos/upgrade-showcase/UpgradeShowcase.tsx`) for shared kit wiring.
- **Rule of reuse:** Always build on the shared libraries under `src/lib/`, `scripts/score_synth.py`, and `scripts/audio_master.py` rather than copying legacy `templates/bridge/toon.ts` potato cards, raw `BoxGeometry` sets, goofy stock cartoon music, or raw numpy `templates/audio/instruments.py` synths.
- **Originality & privacy:** Keep scripts, characters, and shots original. Keep any local reference clips strictly private and omit reference channel names from scripts, narration, and metadata.

---

## Shared Stack (Use These First)

| Layer | Module | What it gives you |
| --- | --- | --- |
| **2D Stick Cast** | `src/lib/stick2d/` | `StickActor` (750×1250 Retina Canvas2D card with `cardShade` lighting, alpha-cutout real cast shadows, ground contact blob, `reachWorld` 3D-to-2D hand reach), sleek proportions (`adult.a = 104`, `4.5u` thick-thin dark-plum ink), **pure-white `#fdfbfc` faces with smooth Gaussian-feathered far-edge shadow crescent** (`drawGlossyHeadFill`: `blur(14px)` contour-offset wrap — zero hard cel steps, zero gray midtones), **twin curved hair-crown highlight streaks** (`drawHairGloss`) and **smooth Gaussian-feathered cylindrical pill-torso sheen + shadow wrap** (`drawTorsoGloss`, `blur(10–11px)`), **continuous multi-harmonic idle bobbing/sway + living arm float**, 11 bespoke outfits, **18 expressions** (including `teeth_grin`, `awkward`, white-sclera darting eyes `white_side`/`white_worry`, unobstructed high hairlines, lifted mustaches) + lip-sync visemes + 4-frame blinks, 6 hair styles, 10 hats, accessories, and 8 hand-held 2D props. |
| **Smooth 3D Sets** | `src/lib/smooth3d/` | `rbox` (`RoundedBoxGeometry` bevels), 64-segment `LatheGeometry` ceramics/glass, `matteToon`, `enamelToon`, `tileSurface`, `checkerFloorMat`, `woodPlankMat`, `brickWallMat`, `asphaltRoadMat`, `windowVistaMat`, `paintedSignMat`, smooth curved props, `StylizedRig` (`day` / `golden` / `interior_warm` / `interior_cool` / `night`), `addLightShaft`, and `useRemotionThreeSync`. |
| **Director Camera** | `src/lib/camera/` | `evaluateCamera`, `applyCamera`, `flashOpacityAt` — symmetric ease-in-out glides (zero motion blur), capped hold-creep (zero frozen holds), 7-frame sign-flipping impact kicks, comedic punch-in FOV zooms, dutch tilts, 4-frame flash cuts, and exact `focusDist` for `LensBlur`. |
| **Grounded VFX** | `src/lib/vfx/` | `ComicParticles` for steam, splashes, sparkles, bills, and dust; `ImpactRing` only for physical impacts or sound propagation; `SpeedLines` for fast motion; `FlashOverlay` for transitions; `ComicCallout` only for essential viewer info. **Never** use floating `?`, `!`, anger-vein icons, or gratuitous rings around ordinary actions. |
| **Captions** | `src/lib/captions/` | `buildCaptionChunks` (strict **1–2 word** punch chunks, `maxWords: 2, maxChars: 14`, auto pause clearing, `soloWords` for single-word punch timing) + `KineticCaptions` (**100% pure white `#ffffff`** by default, crisp `11px #0d0d12` black stroke + soft drop shadow, snappy 2-frame pop `0.93 → 1.03 → 1.00`, **globally locked at `topPct: 70.3`** and `fontSize: 80`). |
| **Studio Score** | `scripts/score_synth.py` + `assets/audio/soundfonts/` | Custom story-matched MIDI scores rendered through **FluidSynth + `GeneralUser-GS.sf2`** (`"soundfont": "generaluser"`, `"mix_profile": "minimal"`) using multi-sampled upright bass, marimba, vibraphone, pizzicato, nylon guitar, koto, celesta, flute, and light brushed/woodblock percussion (`--list-instruments` shows presets & patterns). |
| **Broadcast Audio** | `scripts/audio_master.py` | Declarative JSON cue-sheet mixer combining your custom `score_synth.py` music stem + Mixkit SFX from `assets/audio/starter/` (`--list-assets` shows all aliases), broadcast vocal EQ (HPF 85 Hz, de-mud -3 dB @ 310 Hz, presence +3.2 dB @ 3.4 kHz, air +4.2 dB @ 9.5 kHz, 4:1 comp), lookahead voice-triggered music sidechain ducking, stereo SFX panning, two-pass `-14 LUFS` normalization, and 6-band spectral audit. |

---

## Production Pipeline & Measured Quality Targets

### 1. Topic Selection, Script & Story Structure (`src/videos/<name>/SCRIPT.md`)
- **Topic filter:** Prioritize grounded, real-world *"Wait, that actually happened / works?!"* stories — **Historical Engineering & Hidden Physics**, **System Loopholes & Bizarre Real Laws**, and **Brain/Psychology Glitches & Experiments** dramatically outperform pure fiction (~5–7× reach) and dry explainers.
- **Length & pacing sweet spot:** Target **55–67 s** (`~200–245 words` at **`3.5–3.8 words/s`**, benchmark median `3.67 w/s`). Do **not** drift past `67–68 s` (sharp retention cliff) or cut below `48 s`. Start narration at frame 1–4 (no intro, no logo, no outro).
- **Hook (0–4 s):** Drop straight into an **absurd concrete physical action** (*"He sawed gaps into a railroad every 39 feet."*) or **blunt paradox** (*"Gambling is illegal in Japan, yet there's a gambling hall on almost every street."*) with immediate visual prop proof. **Never** open with a textbook question (*"How do painkillers know where the pain is?"*), *"Did you know..."*, or dry setup.
- **Front-load visual escalation (first 15 s):** Advance through **3–4 distinct visual beats or locations** in the opening 15 seconds (or motivated continuous camera reveals inside an active opening room) rather than camping statically on one view or repeating the same proof beat twice before introducing stakes.
- **The Emotional Debt Loop (5-beat arc):**
  1. **Hook (0–4 s):** Absurd concrete action or paradox stated as fact (10–16 words) with immediate prop proof.
  2. **Visible Skeptic (by ~12 s):** Introduce a laughing boss, admiral, rival, or crowd openly mocking the protagonist — creates emotional debt viewers stay to see paid off.
  3. **Double-Down False Failure & Complications (~15–35 s):** Show the hero's idea looking genuinely foolish or the rival winning *first*, then stack 2–4 rising visual gags carried by physical props and reacting bystanders.
  4. **`"You see,"` Pivot + 1-Sentence Household Analogy (~35–52 s):** Explain the real physics/psychology mechanism using one everyday object everyone has touched (ketchup packet notch, blowing on soup, syringe plunger, falling phone) paired with a **physically lit 3D interior cutaway**.
  5. **Abrupt Ironic Callback Payoff:** End sharply on the final word and active visual prop — zero summary sentence, zero CTA, zero outro.
- Include verified factual sources at the top of `SCRIPT.md`.

### 2. Narration Voice & Word Timings (`src/videos/<name>/voice/`)
- Use ElevenLabs (if the user supplies an API key/voice) OR local OmniVoice (`out/omnivoice/ricks-clips/voice-prompt.pt` or `out/omnivoice/mike/` references via `.venv-omnivoice/bin/python scripts/omnivoice_narration.py`).
- Assemble 48 kHz mono WAV at `src/videos/<name>/voice/voice.wav` and verify/hand-check `voice/words.json` word timestamps before locking shot timings.

### 3. Camera Grammar, Shot Variety & Editing (`src/videos/<name>/direction.ts` / `story.ts`)
- **Zero motion blur on normal camera moves:** Never add directional/tilt blur shaders to pans, tilts, or push-ins — every normal camera glide stays razor sharp.
- **Signature smooth ease-in-out glides:** Connect in-room reveals with a **symmetric ease-in-out** (`bezier(0.42, 0, 0.58, 1)` or quintic smootherstep) over **~24–36 frames** (~0.8–1.2 s), not jerky 14-frame snaps.
- **Motivated continuous takes inside one room:** When adjacent beats share a room (e.g., character waves hand at sensor → lowers eyes and tilts head toward bowl → camera follows their gaze), connect them with motivated ease-in-out moves in **one continuous take** rather than jump cuts. Reserve hard cuts for changes in time, place, or visual scale.
- **Capped hold push-ins (never frozen, never crowding the lens):** Never leave a static camera hold ≥ 4 frames, **and cap every hold push-in at ~5–8% max** (`~0.11–0.16%/f` starting near each glide's settle). Avoid unbounded 25–56% zooms over long holds and preserve comfortable framing breathing room on close-ups.
- **Motion cadence & shot variety:**
  - Target **median frame-to-frame RGB delta `~4.5–8.0`** (`~45–60%` of frames `>6 dRGB`), **`~14–20` abrupt visual transitions per minute**, and **16–24 distinct visual setups per 60 s** (~2.5–3.5 s average). Avoid locked-off static holds (`<2.5 dRGB`) punctuated by `<1.5 s` rapid hard-cut clustering (`30+/min`).
  - **Never repeat the same hero framing or overhead visual gag twice** when a fresh angle advances the joke (save big overhead shots for the peak scale beat; vary repeated actions — e.g., second flush via lever close-up → stall-exit latch flip + door opening).
- **Beat timing & VFX restraint (`CAM_KEYS`, `CAM_KICKS`, `CAM_PUNCHES`, `FLASH_FRAMES`):**
  - Land character reactions, eye/head turns, and action effects **0–3 frames before** the spoken punch word (and trigger a character's downward glance *before* the camera pans to follow it).
  - **No floating `?`, `!`, anger-vein icons, or gratuitous concentric circles/rings.** Show confusion, shock, and anger through expression, gaze, head tilt, pose, and timing.
  - Tie comic effects strictly to physical scene action (flush splash, sound rings on an actual speaker, steam, dust, bills) and use brief punch-ins, 7-frame sign-flipping impact kicks, or music dips to punctuate reveals.

### 4. World Lighting, Set Density & Character Acting (`src/videos/<name>/`)
- **Lighting & tonal targets:**
  - Target finished-frame **median luma `0.38–0.50`** (sweet spot `~0.45`) and **median saturation `0.40–0.49`**. Avoid flat, evenly over-lit interiors (`>0.60` luma).
  - Give directional key lights, crisp cast floor/wall shadows, glossy floor/ceramic/water reflections, and practical lights (lamps, screens, window shafts) real compositional weight.
- **Set density, physical clearance & lit 3D cutaways:**
  - Build smooth, curved, softly beveled sets with `src/lib/smooth3d/`. Populate rooms with grounded storytelling clutter (signage, posters, foreground overlapping props like mugs/desks) and vary background props/poses rather than cloning identical layouts.
  - **Verify geometry clearance & sightlines:** Check every swinging door so it never clips into fixtures behind it, verify reaching hands align with levers/buttons, and confirm pulled-back camera positions are never occluded by closed doors or walls.
  - Build technical cutaways as **physically lit 3D interior cross-sections** (tangible pipes, speaker cones, PCBs, metallic chambers, directional light) rather than flat dark-navy schematic voids with vector overlays.
- **2D stick character shading, micro-motion & acting (`StickActor`):**
  - **Pure-white faces + smooth Gaussian-feathered shading:** Never tint or darken the main face to a gray/porcelain midtone (even `#dcdbe6`/`#eceaf0` reads muddy gray under scene light). Keep **faces crisp pure white (`#fdfbfc`)** across the main face with a **smooth Gaussian-feathered (`blur(14px)`) far-edge shadow crescent** (`drawGlossyHeadFill`) — zero hard cel-step lines, and never use legacy `shadedFill` (whose wide radius pushes the shadow off the head edge). Pair with **smooth Gaussian-feathered (`blur(10–11px)`) cylindrical pill-torso sheen + far-side shadow wrap** (`drawTorsoGloss`) and **twin curved hair-crown highlight streaks** (`drawHairGloss`), letting `cardShade` carry natural warm/cool room-light tinting.
  - **Continuous micro-movements (zero frozen holds):** Always pass `t: time` every frame so multi-harmonic head/torso bobbing, subtle sway, 4-frame blinks, and living arm float stay active (`min 2-frame dRGB > 0`, never dead-frozen).
  - **Readability, acting & cast variety:** Keep hairlines above eyebrows (`bob` bangs `~0.21*HH`), mustaches lifted cleanly above mouths, and closed dark-plum outer outlines on rounded `teeth_grin` mouths. Choreograph **multi-stage acting arcs** on any hold `>2.5 s` (e.g., relaxed → startled `shock` glance → white-sclera `skeptical` side-eye → `awkward` forced `teeth_grin` + tie/prop fidget) and animate background bystanders reacting. Default to a grounded, varied cast (predominantly male everymen/workers/engineers with mixed supporting roles unless the story calls for otherwise).
  - **Layers & opaque VFX DOF contract:** Keep every `StickActor`, cloud, light shaft, and VFX sprite on layer `NOINK` (`3`). Opaque cutout 2D VFX sprites in 3D (`depthWrite: true`) must use `transparent: false, alphaTest: 0.5` with clean scale-out — never fade `opacity < 1` on `depthWrite: true` cutouts, or they turn into dark boxes against the sky in `LensBlur`.
- **Lighting sync & headless render contract:**
  - Sync lighting every frame with `StylizedRig.apply(mood, cam, focus, scene)` so `twoTone()` world shadows, `cardShade()` character tint/gradients, sky gradient, and fog stay unified.
  - Composer order in `<EffectComposer multisampling={4}>`: `InkPass` → `LensBlur.pre` → `LensBlur.main` → `BloomEffect` (threshold `1.0`) → `ToneMappingEffect (NEUTRAL)` → `GradeEffect`.
  - Pass `gl={{ antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance" }}` and `shadows="percentage"` to `<ThreeCanvas>`, and call `useRemotionThreeSync(frame)` inside the R3F scene component so headless Chromium never captures an empty background before WebGL commits.

### 5. Locked Captions (`src/lib/captions/`)
- **Never override `topPct` per shot.** Lock `<KineticCaptions chunks={captions} topPct={70.3} fontSize={80} />` consistently across the entire video so the caption baseline stays rock-steady at the lower-middle safe zone (`70.3%` from top, anchored via `position: "absolute", top: "${topPct}%"` — never CSS `padding-top: %`, which computes against width).
- Use `buildCaptionChunks(words, { maxWords: 2, maxChars: 14, soloWords: [...] })` for a snappy **1–2 word** rhythm (~1.5–1.8 words/chunk).
- Keep all captions **100% pure white (`#ffffff`)** with crisp black outline (`11px #0d0d12`) and soft drop shadow — omit `accentColor` / yellow keyword highlights unless explicitly requested.
- Normalize spoken years (`"nineteen"` + `"eighty-eight,"` → `"1988,"`) and avoid stranding short function words (`"the"`, `"a"`, `"their"`) on solo sub-200 ms frames.

### 6. Studio Score, SFX & Mastered Audio Mix (`score_spec.json` + `mix_spec.json` → `public/<name>/mix.wav`)
- **Custom sampled FluidSynth score (never goofy stock cartoon music or raw numpy synths):**
  - Write `src/videos/<name>/score_spec.json` aligned to story beats using `"soundfont": "generaluser"` (`GeneralUser-GS.sf2`) and `"mix_profile": "minimal"`.
  - **Target vibe:** **Deadpan, curious, sparse minor/modal** (e.g., D minor / A minor / Dorian at `94–104 BPM`, **~70% open air**, dry reverb `reverb_level ~0.25–0.32`). Build a dry miniature-clockwork pocket: warm `upright_bass` + muted `marimba` / `vibraphone` / `pizzicato` + sparse 2–3 note `nylon` / `koto` / `flute` / `celesta` motifs + minimal woodblock/rim ticks (`drums_minimal` / `drums_tick`).
  - **Avoid:** Cheerful major-9th hotel-lobby jazz chords, nonstop Rhodes strumming, lush string swells, syrupy wet reverb, or continuous 8th-note shakers/drums.
  - Render with:
    ```sh
    .venv/bin/python scripts/score_synth.py src/videos/<name>/score_spec.json out/<name>/score.wav
    ```
    *(Run `.venv/bin/python scripts/score_synth.py --list-instruments` to see SoundFonts, presets, and patterns.)*
- **SFX, diegetic filtering & mix levels:**
  - Run `.venv/bin/python scripts/audio_master.py --list-assets` to pick Mixkit SFX aliases.
  - Sync **warm, low-mid whooshes** 1:1 with camera glides (peaking at mid-glide, never harsh high-frequency hiss).
  - For diegetic speaker/phone/radio sounds, band-limit a real recorded source through a small-speaker EQ rather than using raw white noise.
  - Keep music **clearly audible (`~9–15 dB` below voice)** in normal scenes (typically `music` gain around `-8 dB` with `duck_db: -5.0`, dipping deeper only during exposed foley beats) — never bury the bed `-20 to -40 dB` under narration.
  - Target score/mix spectral balance: clear `140–400 Hz` chord mud and keep crisp `400 Hz–5 kHz` wooden/plucked clarity (`mid ~30–40%`, `hi ~6.5–9%`, `air_8k_18k ≥ 1.5%`).
- **Mandatory multimodal audio A/B check:** Before locking the score or final mix, export a short `.mp3` and **listen to it (`read_file`) side-by-side against a clean reference stem** (never judge a score in isolation — busy or cheesy tracks can sound "clean" alone until A/B'd).
- **Master & verify telemetry:**
  ```sh
  .venv/bin/python scripts/audio_master.py src/videos/<name>/mix_spec.json public/<name>/mix.wav
  ```
  - Integrated loudness: **`-14.1 ± 0.4 LUFS`**
  - Loudness range (LRA): **`~1.8–2.6 LU`**
  - True peak: **`-1.5 to -2.5 dBTP`** (strictly `≤ -1.0 dBTP`)
  - Silences `>150 ms`: **`0`** (continuous living music/room bed)
  - Bright top-end: **`air_8k_18k ≥ 1.5%`**.

### 7. Visual Verification & Final Export
1. Run `npm run typecheck` (must exit `0`).
2. Bundle once and render representative keyframes (`--gl=angle`): hook, close-up reaction, gaze-follow/pan beat, action/reach beat, door/prop clearance beat, bystander/crowd hold, cutaway, and finale. **Visually inspect every still** for:
   - **Captions:** rock-steady `70.3%` vertical alignment across every shot, strictly 1–2 words, pure white, crisp black outline, no clipped margins.
   - **Faces & body shading:** crisp pure-white `#fdfbfc` faces with smooth Gaussian-feathered far-edge wrap shadow (zero gray faces, zero stepped cel lines), unobstructed eyebrows (never buried in bangs), lifted mustaches, closed outer outlines on `teeth_grin`, and smooth cylindrical torso sheen + twin hair-crown highlights.
   - **Sets, clearance & VFX:** smooth curved props, crisp cast/contact shadows, balanced interior luma (`0.38–0.50`, not washed out), zero clipping doors or occluded pulled-back cameras, zero floating `?`/`!`/anger-vein icons or gratuitous rings, opaque cutout VFX sharp in DOF (`transparent: false, alphaTest: 0.5, depthWrite: true`).
3. Render final video:
   ```sh
   npx remotion render src/index.tsx <CompId> out/<name>/<name>.mp4 --codec h264 --crf 16 --gl=angle --concurrency=4
   ```
   *(For 1440×2560 2K YouTube master export, pass `--scale 1.3333333333333333` — do not truncate to `1.3333`, which causes a non-integer height error.)*
4. Spot-check rendered video metrics (frame-to-frame motion floor `>0` on held shots, capped push-ins, luma/saturation balance, audio loudness & zero dead-air gaps), run `.venv/bin/python templates/scripts/short_qa.py out/<name>/<name>.mp4 out/<name>/qa shots.json` if a shot list exists, and clean up temporary `_bundle` folders.
