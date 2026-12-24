---
name: ai-video-consistency-guard
description: Keep characters, props, environments, palette and lighting identical across every shot of an AI/3D-generated Reel, manage seeds and reference images, and detect/remove flicker and temporal incoherence. Use whenever a video has more than one generated shot of the same place or object, when AI image/video generators or Blender plates are reused across shots, or when a render shows flicker, popping or drifting colours.
---
# ai-video-consistency-guard

## Trigger
- Two or more shots share a location, prop, character or light rig.
- Any generated sequence (AI video, Blender, procedural) before final export.
- User reports "flicker", "يرجف", "الألوان بتتغير", or objects changing between shots.

## Inputs → Outputs
- In: shotlist.json, plates, rendered MP4.
- Out: `lock.json` (palette hex, light rig id, prop list with texture paths, seeds, camera lens per location), `flicker_report.txt`.

## Rules
1. **One scene file per location.** Variants (blanket on/off, dawn/night) are flags in the same builder, never rebuilt from scratch → geometry stays identical.
2. **Seeds:** every random generator gets a fixed seed recorded in lock.json (`np.random.default_rng(seed)`, `random.seed`). Particle layers reuse the same seed across shots of one location.
3. **Palette lock:** max 3 light colours per location; grade parameters are global, not per-shot.
4. **Props:** textures come from files (`tex/*.png`), not regenerated. Same prop = same file.
5. **Reference management (AI generators):** keep `refs/<entity>.png` front/side; prompts always include the entity's fixed descriptor string from lock.json.
6. **Flicker:** run `scripts/flicker_check.py final.mp4` → frames whose mean-luma jump > 4 % that are not on a cut are flagged. Fix: temporal smoothing of the source of variation (light flicker functions should be sums of sines < 10 % amplitude, never random per frame); for AI clips use `tmix=frames=3` only on flagged ranges.
7. Lantern/candle flicker must modulate the *image* multiplicatively by ≤ 8 %, applied identically to shadows.

## Failure modes
- Different hot-spot detection per variant plate → shadows jump. Compute anchors from the base plate only.
- Crossfading two plates with different exposure → visible pumping. Match exposure (same AgX settings) before render.
- Grain regenerated with a new seed each frame at full res → boiling noise; cycle 6 pre-made grain frames.
