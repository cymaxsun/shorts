# Animated shorts

For all animated story shorts in this repo, use the [`stick-3d-short`](.agents/skills/stick-3d-short/SKILL.md) skill. It uses our shared V2 stack:
- `src/lib/stick2d/` — 2D hand-drawn stick-figure characters (`StickActor`, 11 bespoke outfits, 18 expressions including `teeth_grin` & `awkward`, pure-white `#fdfbfc` faces with smooth Gaussian-feathered far-edge wrap shadow, smooth cylindrical pill-torso sheen + twin hair-crown highlights, continuous idle micro-bobbing, hair/hats/accessories/props, `reachWorld`, `cardShade` + real cast shadows).
- `src/lib/smooth3d/` — smooth curved beveled 3D props (`RoundedBoxGeometry` / `LatheGeometry`), painted stylized materials, `StylizedRig` lighting, volumetric shafts, and `useRemotionThreeSync`.
- `src/lib/camera/`, `src/lib/vfx/`, `src/lib/captions/` — sharp zero-blur ease-in-out glides (24–36f), capped 5–8% hold push-ins, 7-frame impact kicks, grounded physical VFX (no floating `?`/`!`/anger icons), and locked `70.3%` all-white 1–2 word kinetic captions.
- `scripts/score_synth.py` + `assets/audio/soundfonts/` — custom sparse, dry, minor/modal FluidSynth scores (`GeneralUser-GS.sf2`, `"mix_profile": "minimal"`) using multi-sampled upright bass, marimba, vibraphone, pizzicato, nylon/koto, celesta, flute, and light woodblock/rim percussion.
- `scripts/audio_master.py` + `assets/audio/starter/` — broadcast vocal EQ, audible voice-ducked music (`~9–15 dB` below voice), warm low-mid glide whooshes + stereo Mixkit SFX, and `-14 LUFS` mastering.
- Reference compositions: `FakeFlushV2` (`src/videos/fake-flush-v2/`) for full narrative acting, continuous camera takes, locked captions, and minimal FluidSynth scoring; `UpgradeShowcase` (`src/videos/upgrade-showcase/UpgradeShowcase.tsx`) for kit wiring.

- `references/` contains private style research (`references/ricks-clips/ANALYSIS.md`, 19 60-frame contact sheets under `references/ricks-clips/sheets/` [1,140 frames], 152 hi-res `540×960` comparison frames under `references/ricks-clips/frames/`, and `references/ricks-clips/frames_index.json`). Use it to study visual/script technique and run side-by-side visual comparisons while keeping scripts, characters, voices, and shots original.
- Run `npm ci`, then `npm run typecheck` or `npm run studio` as needed. Create a separate composition for each new short.
