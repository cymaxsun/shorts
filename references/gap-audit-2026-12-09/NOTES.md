# Gap audit: our shorts vs Rick's Clips and WinkLore (Dec 9, 2026)

**Ours:** `v-style-ski-jump`, `upside-down-cryo-pod`, `agloe-paper-town` (relit), `hammered-golf-balls`.
**References:** Rick's Clips (`references/ricks-clips/`, mainly #21, #19, #26, #17, #34) and the 6 WinkLore shorts (`out/refs/winklore/`).
**Method:** sampled frames, motion strips and per-video pixel stats. Nobody watched the full shorts with sound, so this covers the look only, not pacing or audio.

Images in this folder show ours on the top row and the references on the bottom row:
- `faces_compare.jpg`: character close-ups (expressions, costumes, head shading)
- `light_compare.jpg`: wide set shots (lighting, shadows, set dressing)
- `motion_compare.jpg`: 2.4 s strips. From top to bottom: WinkLore's sheriff, Rick's banquet and emperor, Agloe, and the Ski Jump skier

## 1. Lighting and shadows (biggest gap)

Whole-video stats are about the same for both, so turning up the color grade won't close the gap:

| | Mean brightness | Contrast (p90−p10) | Saturation |
|---|---:|---:|---:|
| Ours | 97–144 | 92–145 | 15–36 |
| WinkLore | 93–116 | 102–158 | 20–33 |
| Rick | 91–126 | 102–153 | 18–32 |

The difference is **local**: in their shots, light comes from things you can see.

- **Our characters don't react to the light in the set.** Each card is emissive, with one flat tint per shot (`scripts/blender_card.py` `CardTint`). The drawn shading always assumes a light from the upper left: shots pass `light=-2.25` / `-2.2`, which isn't tied to the scene's key light. In WinkLore's sheriff shot, the face is lit warm by the campfire and cool by the moon. In Rick's night scene, the lantern lights the guard from below. Our golf shop owner looks the same as he would on a white background.
- **The head shading is almost invisible.** It's a blurred crescent at 27% opacity (`src/lib/stick2d/draw.ts` `drawGlossyHeadFill`). Theirs is a clear gradient from the lit side to the shadow side, and their hats and clothes are lit too.
- **We have no lit pools, haze, glow or particles.** Theirs have firelight on the floor, light through windows, god rays, glow on lamps and fire, embers, snow and dust, plus heavy background blur on close-ups. Our recent `render_eevee.py` scripts have no volumetrics, glare/bloom or vignette, and almost no particles.
- **Shadows:** they show cast shadows on floors and walls. Ours mostly get a soft blob under the feet. `add_shadow_double` helps in Ski Jump but is only used in a few shots.

## 2. Expressions

We have 18 `StickExpr` values and switch between them correctly. Theirs go further and are framed bigger:
- **More detail on the face:** tongue out, bags under the eyes, tears from laughing, sweat drops, smug closed eyes, and many eyebrow shapes. Rick's emperor goes from crying with laughter to a frown to a sneer within about a second.
- **Closer shots:** the head often fills 50–60% of the frame width. Ours mostly sit in medium shots, so expressions are hard to read on a phone.

## 3. Costumes

We have 12 generic `StickOutfitStyle` values plus hats. Theirs are built for the period, from layers: a scarf over a vest with buttons, a hat with a sewn patch, a tricorn with a cockade, epaulettes, embroidered roundels, sashes, wigs, and visible fabric folds and shading. Agloe's plaid jacket is our closest match. Most of our characters are still one colored pill with a tie.

## 4. Small movements

- In Rick's banquet shot, a guest falls backward off the bench laughing. The acting is physical comedy, not just a face swap.
- In ours, the body holds still and only the expression changes. The Ski Jump skier's frames barely change across 2.4 s.
- What we're missing: a head tilt or bob on stressed words, small shifts in weight, hands doing something with a prop, and holding before a big reaction.
- WinkLore is fairly still too, so this ranks below lighting. The gap is mostly Rick's acting.

## 5. Set design

- **Theirs is dense, hand-painted clutter:** garlic and herbs hanging, shelves full of jars, worn edges, painted skies, and a lit background behind every close-up.
- **Ours has clean low-poly objects and big empty areas:** golf's flat grass planes, Ski Jump's bare snow, and Agloe's clip-art city skyline (the weakest set).
- Cryo Pod is our densest set.

## Suggested order to fix

1. **Shade characters with the scene light:** feed the key-light direction into `light` on each frame, add a second rim or fill color, and make the head and torso shading much stronger.
2. **Add mood to every set:** one key light from a visible source, plus haze, glow and floating particles, and blur the background on close-ups.
3. **Add face pieces and tighter shots:** tongue, eye bags, tears and sweat, more eyebrow shapes, and more close-up framing.
4. **Make outfits from layered pieces** (scarf, vest, sash, patch) instead of adding more whole outfit styles.
5. **Add idle movement** (head bob on stressed words, weight shifts), and give each short one big physical reaction.
