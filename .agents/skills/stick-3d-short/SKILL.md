---
name: stick-3d-short
description: Create or revise vertical animated story shorts with hand-drawn stick figures in stylized 3D sets, using the shared V2 camera, effects, captions, and audio tools. Use by default for all animated story shorts in this repo.
---

# Stick-3D Animated Story Shorts (V2/PBR Pipeline)

Build original 55–67 s vertical shorts (`1080 × 1920`, `30 fps`, exported at `1080 × 1920` or `1440 × 2560`) combining **2D hand-drawn dark-inked stick-figure characters** with **rich, sunlit PBR 3D environments** (HDRI sky reflections, real CC0 PBR normal/roughness textures, Blender-grade glTF props/foliage, and instanced 3D grass/debris), continuous ease-in-out camera choreography, grounded VFX, locked all-white captions, and broadcast-mastered audio (`-14 LUFS`).

- **Core aesthetic rule (verified side-by-side against reference frames):** The signature visual magic is **tactile, sunlit PBR 3D world + flat 2D hand-drawn black-outlined stick figures**. Pair **`src/lib/stick2d/`** actors with **`src/lib/pbr3d/`** (`MeshStandardMaterial` / `MeshPhysicalMaterial` + Poly Haven HDRI `envMap` + real PBR maps + Blender-grade glTF props/trees + `InstancedMesh` grass/gravel) and **omit heavy `InkPass` cartoon outlines on the 3D world** so the inked 2D stickmen pop cleanly off the scene. **Never** use 3D sphere/balloon characters, blocky/faceted low-poly Kenney cubes, or lollipop `SphereGeometry` trees.
- **Hero vehicles & creatures:** When the environment is Blender-grade PBR, primitive Three.js ovals/tubes or UV-pinched lofted noses immediately look toy-like beside real trees and PBR textures. Source real modeled CC0/CC-BY `.glb`/`.gltf` hero assets (or build multi-piece PBR geometry with separate non-pinched nose caps, recessed glossy glass windows, metallic trim, and glowing headlights).
- **Reference implementations:** Use `BulletTrainPbrTest` (`src/videos/bullet-train-beak/PbrTest.tsx`) for the PBR world + HDRI + Poly Haven glTF + `InstancedMesh` grass/ballast + 2D `StickActor` stack; `FakeFlushV2` (`src/videos/fake-flush-v2/`) for continuous one-take camera moves, locked captions, and minimal FluidSynth scoring.
- **Rule of reuse:** Build on `src/lib/pbr3d/`, `src/lib/stick2d/`, `src/lib/smooth3d/`, `src/lib/camera/`, `src/lib/vfx/`, `src/lib/captions/`, `scripts/fetch_polyhaven.py`, `scripts/score_synth.py`, and `scripts/audio_master.py` rather than legacy `templates/bridge/toon.ts` potato cards, flat `twoTone(MeshLambertMaterial)` plastic worlds, blocky Kenney `.glb`s, or raw numpy synths.
- **Originality & privacy:** Keep scripts, characters, and shots original. Keep any local reference clips strictly private and omit reference channel names from scripts, narration, and metadata.

---

## Shared Stack (Use These First)

| Layer | Module | What it gives you |
| --- | --- | --- |
| **PBR 3D Worlds & Assets** | `src/lib/pbr3d/` + `scripts/fetch_polyhaven.py` | **Default world renderer:** `usePbrAssets` (Remotion `delayRender`-safe preloader), `buildEnvMap` (`PMREMGenerator` + Poly Haven `.hdr` sky reflections), `loadPbrBundle` (real 1K CC0 diffuse + `normalMap` + `roughnessMap` materials in `public/assets/pbr/textures/`), `placePbrModel` (Blender-grade CC0 glTF trees, shrubs, ferns, boulders, tea sets, desk lamps, books, clocks in `public/assets/pbr/models/` with native PBR & foliage alpha preserved), plus single-draw-call `addInstancedGrass` & `addInstancedBallastStones`. |
| **2D Stick Cast** | `src/lib/stick2d/` | `StickActor` (750×1250 Retina Canvas2D card with `cardShade` lighting, alpha-cutout real cast shadows, ground contact blob, `reachWorld` 3D-to-2D hand reach), sleek proportions (`adult.a = 104`, `4.5u` thick-thin dark-plum ink), **pure-white `#fdfbfc` faces with smooth Gaussian-feathered far-edge shadow crescent** (`drawGlossyHeadFill`: `blur(14px)` contour-offset wrap — zero hard cel steps, zero gray midtones), **twin curved hair-crown highlight streaks** (`drawHairGloss`) and **smooth Gaussian-feathered cylindrical pill-torso sheen + shadow wrap** (`drawTorsoGloss`, `blur(10–11px)`), **continuous multi-harmonic idle bobbing/sway + living arm float**, 11 bespoke outfits, **18 expressions** (including `teeth_grin`, `awkward`, white-sclera darting eyes `white_side`/`white_worry`, unobstructed high hairlines, lifted mustaches, `coverEars`) + lip-sync visemes + 4-frame blinks, 6 hair styles, 10 hats, accessories, and 8 hand-held 2D props. |
| **Smooth 3D Helpers** | `src/lib/smooth3d/` | `rbox` (`RoundedBoxGeometry` bevels), 64-segment `LatheGeometry` props, `addLightShaft` volumetric beams, `StylizedRig` (when needed for stylized rooms), and `useRemotionThreeSync`. |
| **Director Camera** | `src/lib/camera/` | `evaluateCamera`, `applyCamera`, `flashOpacityAt` — symmetric ease-in-out glides (zero motion blur), capped hold-creep (zero frozen holds), 7-frame sign-flipping impact kicks, comedic punch-in FOV zooms, dutch tilts, 4-frame flash cuts, and exact `focusDist` for `LensBlur`. |
| **Grounded VFX** | `src/lib/vfx/` | `ComicParticles` for steam, splashes, sparkles, bills, and dust; `ImpactRing` only for physical impacts or sound propagation; `SpeedLines` for fast motion; `FlashOverlay` for transitions; `ComicCallout` only for essential viewer info. **Never** use floating `?`, `!`, anger-vein icons, or gratuitous rings around ordinary actions. |
| **Captions** | `src/lib/captions/` | `buildCaptionChunks` (strict **1–2 word** punch chunks, `maxWords: 2, maxChars: 14`, auto pause clearing, `soloWords` for single-word punch timing) + `KineticCaptions` (**100% pure white `#ffffff`** by default, crisp `11px #0d0d12` black stroke + soft drop shadow, snappy 2-frame pop `0.93 → 1.03 → 1.00`, **globally locked at `topPct: 70.3`** and `fontSize: 80`). |
| **Studio Score** | `scripts/score_synth.py` + `assets/audio/soundfonts/` | Custom story-matched MIDI scores rendered through **FluidSynth + `GeneralUser-GS.sf2`** (`"soundfont": "generaluser"`, `"mix_profile": "minimal"`) using multi-sampled upright bass, marimba, vibraphone, pizzicato, nylon guitar, koto, celesta, flute, and light brushed/woodblock percussion (`--list-instruments` shows presets & patterns). |
| **Broadcast Audio** | `scripts/audio_master.py` | Declarative JSON cue-sheet mixer combining your custom `score_synth.py` music stem + Mixkit SFX from `assets/audio/starter/` (`--list-assets` shows all aliases), broadcast vocal EQ (HPF 85 Hz, de-mud -3 dB @ 310 Hz, presence +3.2 dB @ 3.4 kHz, air +4.2 dB @ 9.5 kHz, 4:1 comp), lookahead voice-triggered music sidechain ducking, stereo SFX panning, two-pass `-14 LUFS` normalization, and 6-band spectral audit. |

---

## Production Pipeline & Measured Quality Targets

### 1. Topic Selection, Script & Story Structure (`src/videos/<name>/SCRIPT.md`)
- **Choose the story structure before writing the opening.** Read the [hook and story archetype guide](../../../references/ricks-clips/HOOKS.md) when drafting or revising narration. Match the opener to what the ending resolves. An engineering fix, a loophole, an experiment, and a mystery create different reasons to keep watching.
- **Opening (first 3–5 s as a drafting target).** State one specific action, result, rule, or contradiction in plain spoken language. Show the relevant person, object, or action as the line lands. Use the next line for new evidence, an immediate consequence, a comparison, or a concrete constraint. Read both lines aloud over the first visual beats before locking narration.
- **Escalate the question you opened.** A skeptic, a failed attempt, and a household analogy are options when the story earns them. Reveal the premise or working rule as soon as viewers need it. Save the resolved outcome, hidden cause, or changed meaning for the beat that makes it matter. Aim for 3–4 distinct visual beats in the opening 15 seconds, using continuous reveals when they share a stage.
- **Keep claims supportable.** Put verified factual sources and any dramatization notes at the top of `SCRIPT.md`. Scope the opening claim to the study, service, event, or fictional setup it describes. End on the result, proof, choice, or callback that resolves the opening.
- **Length and pacing.** Use **55–67 s** as the default production target. At the usual **3.5–3.8 words/s**, about **200–245 words** is a starting range. A simple reveal can finish sooner. Start narration at frame 1–4 and let the final beat end the short.

### 2. Narration Voice & Word Timings (`src/videos/<name>/voice/`)
- **Default (Eleven v4 via the ElevenLabs REST API):** Run `python3 scripts/elevenlabs_narration.py <narration.txt> src/videos/<name>/voice/voice.wav`. The script uses `eleven_v4`, reads `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` from `.env`, and writes 48 kHz mono `voice.wav` and aligned `words.json` via `/with-timestamps`. Confirm the project's voice preset when a specific voice is requested.
- **Fallback (local OmniVoice):** If ElevenLabs is unavailable or the user asks for local TTS, use `.venv-omnivoice/bin/python scripts/omnivoice_narration.py` (`out/omnivoice/ricks-clips/voice-prompt.pt` or `out/omnivoice/mike/` references).
- Verify/hand-check `voice/words.json` word timestamps before locking shot timings.

### 3. Camera Grammar, Shot Variety & Editing (`src/videos/<name>/direction.ts` / `story.ts`)
- **Stage the action around the performer.** On the opening line, put the character in frame and show the hand, foot, or tool doing the work. Follow that movement to its visible consequence. During an explanation, stay in the scene and let the character handle or inspect the thing being explained. Move in and out with the camera as needed.
- **Zero motion blur on normal camera moves:** Never add directional/tilt blur shaders to pans, tilts, or push-ins — every normal camera glide stays razor sharp.
- **Signature smooth ease-in-out glides:** Connect in-room reveals with a **symmetric ease-in-out** (`bezier(0.42, 0, 0.58, 1)` or quintic smootherstep) over **~24–36 frames** (~0.8–1.2 s), not jerky 14-frame snaps.
- **Continuous camera choreography over hard cuts (critical):** Never chop a single 3D stage (a meeting room, a tunnel cutaway, a diving bird, a test-day portal) into 3–4 rapid hard cuts. **Reserve hard cuts strictly for location or time transitions (~8–14 hard cuts/min max, not 20–30+ cuts/min).** Connect adjacent beats on the same stage with continuous tracking dollies, crane-downs, or whip-pans (e.g., boss covering ears → whip-pan to tunnel exit → whip-pan back to boss stunned).
- **Single continuous action timelines:** Never reset or fork an object's motion curve across a shot boundary (which causes visible double-action teleports such as a bird diving twice). Animate each hero motion along one continuous curve and move the camera smoothly alongside it.
- **Capped hold push-ins (never frozen, never crowding the lens):** Never leave a static camera hold ≥ 4 frames, **and cap every hold push-in at ~5–8% max** (`~0.11–0.16%/f` starting near each glide's settle). Avoid unbounded 25–56% zooms over long holds and preserve comfortable framing breathing room on close-ups.
- **Motion cadence & shot variety:**
  - Target **median frame-to-frame RGB delta `~4.5–8.0`** (`~45–60%` of frames `>6 dRGB`), **`~10–18` abrupt visual transitions per minute**, and **14–22 distinct visual beats per 60 s** driven primarily by continuous glides and tracking shots. Avoid locked-off static holds (`<2.5 dRGB`) or slideshow hard-cut clustering (`22+/min`).
  - **Never repeat the same hero framing or overhead visual gag twice** when a fresh angle advances the joke (save big overhead shots for the peak scale beat; vary repeated actions — e.g., second flush via lever close-up → stall-exit latch flip + door opening).
- **Beat timing & VFX restraint (`CAM_KEYS`, `CAM_KICKS`, `CAM_PUNCHES`, `FLASH_FRAMES`):**
  - Land character reactions, eye/head turns, and action effects **0–3 frames before** the spoken punch word (and trigger a character's downward glance *before* the camera pans to follow it).
  - **No floating `?`, `!`, anger-vein icons, or gratuitous concentric circles/rings.** Show confusion, shock, and anger through expression, gaze, head tilt, pose, and timing.
  - Tie comic effects strictly to physical scene action (flush splash, sound rings on an actual speaker, steam, dust, bills) and use brief punch-ins, 7-frame sign-flipping impact kicks, or music dips to punctuate reveals.

### 4. World Lighting, PBR Set Richness & Character Acting (`src/videos/<name>/`)
- **PBR world + HDRI reflections (default for rich reference-grade sets):**
  - Load a CC0 HDRI sky (`citrus_orchard_puresky_1k.hdr` via `src/lib/pbr3d/` `usePbrAssets` + `buildEnvMap`) onto `scene.environment` so metallic rails, vehicles, glass, porcelain, and water reflect real sky/sun highlights.
  - Use `MeshStandardMaterial` / `MeshPhysicalMaterial` with real CC0 Poly Haven diffuse + `normalMap` + `roughnessMap` textures (`public/assets/pbr/textures/`), Blender-grade Poly Haven glTF trees/foliage/rocks/desk clutter (`public/assets/pbr/models/`), and `InstancedMesh` 3D grass/gravel (`addInstancedGrass`, `addInstancedBallastStones`).
  - **Skies are painted, not photographic.** Keep the HDRI for reflections only and draw the visible sky with `createStylizedSky` (`src/lib/pbr3d/sky.ts`): saturated gradient presets (`SKY_PRESETS.night` deep blue with dot stars + moon, `dawn` pastel pink/violet, `day` bright blue with soft streaky clouds). Copy the returned horizon colour into `scene.fog` so distant ground melts into the sky without a seam.
  - Target finished-frame **median luma `0.38–0.50`** (sweet spot `~0.45`) and **median saturation `0.40–0.49`**. Avoid flat, evenly over-lit interiors (`>0.60` luma) and plastic unlit Lambert worlds.
- **Set density, physical grounding & sightlines:**
  - Populate rooms with real storytelling clutter (tea sets, books, lamps, clocks, framed blueprints, plants) and foreground depth.
  - **Physical grounding & character continuity:** Never stand flat sheets of paper vertically on their thin edge without a hand holding them or a tabletop easel; never leave a character standing in two incompatible locations across adjacent cuts (teleporting from outside into a kitchen); verify foreground props (desk lamps, catenary poles, sketch boards) never slice across hero faces, captions, or camera lenses.
  - Build technical cutaways as **physically lit 3D interior cross-sections** (tangible pipes, chambers, workbench lighting, crisp shockwave arcs constrained inside bores) rather than flat dark-navy schematic voids or opaque overlapping spheres.
- **2D stick character shading, micro-motion & acting (`StickActor`):**
  - **Pure-white faces + smooth Gaussian-feathered shading:** Never tint or darken the main face to a gray/porcelain midtone (even `#dcdbe6`/`#eceaf0` reads muddy gray under scene light). Keep **faces crisp pure white (`#fdfbfc`)** across the main face with a **smooth Gaussian-feathered (`blur(14px)`) far-edge shadow crescent** (`drawGlossyHeadFill`) — zero hard cel-step lines, and never use legacy `shadedFill`. Pair with **smooth Gaussian-feathered (`blur(10–11px)`) cylindrical pill-torso sheen + far-side shadow wrap** (`drawTorsoGloss`) and **twin curved hair-crown highlight streaks** (`drawHairGloss`), letting `cardShade` carry natural warm/cool room-light tinting.
  - **Continuous micro-movements & physical acting (zero mannequin rooms):** Always pass `t: time` every frame so multi-harmonic head/torso bobbing, subtle sway, 4-frame blinks, and living arm float stay active. When narration describes a specific physical action (*"covers his ears"*, *"the room loses it"*), animate the literal posture (`coverEars: true`, laughing heads thrown back + shaking shoulders + pointing arms)—never leave characters sitting stiffly with neutral mouths.
  - **Layers & opaque VFX DOF contract:** Keep every `StickActor`, cloud, light shaft, and VFX sprite on layer `NOINK` (`3`), and **always call `cam.layers.enable(NOINK)`** in PBR scenes so `StickActor`s render cleanly on top of the PBR world. Opaque cutout 2D VFX sprites in 3D (`depthWrite: true`) must use `transparent: false, alphaTest: 0.5` with clean scale-out — never fade `opacity < 1` on `depthWrite: true` cutouts.
- **Composer & headless render contract:**
  - **PBR world composer (default):** `<EffectComposer multisampling={4}>`: `LensBlur.pre` → `LensBlur.main` → `BloomEffect` (threshold `1.05`, intensity `~0.25–0.30`) → `ToneMappingEffect (ACES_FILMIC)` — **omit `InkPass` on PBR worlds** so only the 2D `StickActor`s carry crisp hand-drawn outlines. *(Only include `InkPass` when intentionally building a stylized toon-outlined scene.)*
  - Pass `gl={{ antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance" }}` and `shadows="percentage"` to `<ThreeCanvas>`, and call `useRemotionThreeSync(frame)` inside the R3F scene component (plus `usePbrAssets` for `delayRender` gating) so headless Chromium never captures an empty background before WebGL/assets commit.

### 5. Locked Captions (`src/lib/captions/`)
- **Never override `topPct` per shot.** Lock `<KineticCaptions chunks={captions} topPct={70.3} fontSize={80} />` consistently across the entire video so the caption baseline stays rock-steady at the lower-middle safe zone (`70.3%` from top, anchored via `position: "absolute", top: "${topPct}%"` — never CSS `padding-top: %`, which computes against width).
- Use `buildCaptionChunks(words, { maxWords: 2, maxChars: 14, soloWords: [...] })` for a snappy **1–2 word** rhythm (~1.5–1.8 words/chunk).
- Keep all captions **100% pure white (`#ffffff`)** with crisp black outline (`11px #0d0d12`) and soft drop shadow — omit `accentColor` / yellow keyword highlights unless explicitly requested.
- Normalize spoken years/numbers (`"nineteen"` + `"eighty-eight,"` → `"1988,"`, `"two"` + `"hundred"` → `"200"`), keep short articles attached to their following noun (`"a quarter"`, `"a teacup"`, `"a splash"` — never strand dangling articles like `"windows a"` or `"without a"`), and avoid solo sub-200 ms function-word flashes.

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
  - Sync **warm, low-mid whooshes** 1:1 with camera glides (peaking at mid-glide, never harsh high-frequency hiss). Generate them from the camera keys rather than by hand (see `src/videos/frozen-orchard/whooshes.py`: gain scales with camera travel, a per-cue `"af": "lowpass=f=3400"` keeps them warm, and long continuous flights get one `whoosh_cinematic`).
  - For diegetic speaker/phone/radio sounds, band-limit a real recorded source through a small-speaker EQ rather than using raw white noise.
  - Keep music **clearly audible (`~9–15 dB` below voice)** in normal scenes (typically `music` gain around `-8 dB` with `duck_db: -5.0`), and **program a clean `1.0–1.5 s` music dropout** (voice + subtle ambient air/foley only) on silence, twist, or shock reveals before swelling back for the finale — never run one unvarying loop wall-to-wall or bury the bed `-20 to -40 dB` under narration.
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
4. **Mandatory motion-video QA (never sign off on stills alone):** Export a compact review MP4 (`ffmpeg -i out/<name>/<name>.mp4 -vf "scale=360:640,fps=15" -c:v libx264 -crf 26 -c:a aac -b:a 96k out/<name>/review_watch.mp4`) plus a dense 1-fps contact sheet, and **watch the actual MP4 in motion (`read_file`)** to catch double-action teleports, character continuity jumps, empty climax frames, stiff reactions, or choppy cut clusters that static keyframes miss. Also run `.venv/bin/python templates/scripts/short_qa.py out/<name>/<name>.mp4 out/<name>/qa shots.json` if a shot list exists, and clean up temporary `_bundle` folders.
