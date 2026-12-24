---
name: reels-3d-cinema-director
description: Plan and build 3D cinematic scenes for a vertical 9:16 Reel — shot list, camera blocking, focal lengths, depth of field, lighting continuity, and Blender (bpy, Cycles) plate renders. Use at the start of any Reel/Short/TikTok that should look like a 3D cinematic scene, or when the user asks for "3D", "Blender", "cinematic", "فخم" scenes, or sends a reference animation to match.
---
# reels-3d-cinema-director

## Trigger
- New 9:16 video where visuals are built (not filmed), and the user wants a 3D/cinematic look.
- A reference video is supplied "same animation / same moves".
- Not for: editing the user's own camera footage only (use pacing + grade skills directly).

## Inputs → Outputs
- In: audio (voice/recitation), transcript with timestamps, reference contact sheet, brand file.
- Out: `shotlist.json` (schema below), `plates/<shot>.png` at 1080×1920, `look.json` (palette, key/fill ratios, LUT).

## Procedure
1. Contact sheet of the reference at 2 fps (`scripts/contact_sheet.py ref.mp4 out.jpg`), then caption crops to read the text.
2. One shot per spoken sentence; the shot must *show the meaning*, not restate words.
3. Write `shotlist.json`: `[{id, t0, t1, plate, lens_mm, cam_from, cam_to, focus_m, fstop, key, fill, rim, move, fx[]}]`.
4. Build plates with `scripts/blender_plate.py` (functions: `mat`, `box`, `cyl`, `sphere`, `light`, `cam`, `world`). Test at `res_scale 0.3, samples 20` (≈5 s each) → inspect → final at `1.0, 64` (≈2–3 min each on 4 CPU, no GPU).
5. Animate in 2.5D in the compositor (Ken Burns 1.00→1.10, parallax layers, particle fx). Full 3D animation is only worth it for ≤ 3 s hero moves (CPU cost ≈ 25 s/frame at full res).

## Concrete rules
- Lenses: establishing 24–28 mm; interior medium 30–35 mm; detail/macro 40–50 mm. Never > 55 mm in 9:16 (flattens).
- DoF: f/2.8 interiors, focus on the subject named in the sentence; f/5.6+ for exteriors/cities.
- Camera height: eye level 1.4–1.6 m for interiors; low 0.4–0.6 m for "humble/sacred" props (prayer mat, lantern); high 7–14 m for "the whole town/ummah".
- Moves: dolly-in 8–12 % over the shot; one move per shot; never reverse direction between adjacent shots.
- Lighting continuity: one motivated warm key (lantern/candle 1800–2200 K, `(1.0,0.62,0.28)`), one cool fill (moon `(0.45,0.6,1.0)`), key:fill 4:1 at night. Exposure (AgX) 0.5–0.7 for night. Same light rig across all shots of one location.
- Characters: use the approved character in `noor_assets/character/CHARACTER.md` (consistent face, reference images, prompt descriptor). Never depict prophets/angels/Allah.
- Vertical composition: subject in the middle third (y 700–1450); top 230–700 kept calm for captions.

## Failure modes → fix
- Scene renders black: AgX + low light → raise fill area light (5–10 W, size 3 m) before raising exposure.
- "Daylight" look at night: exposure > 1.0 or fill too warm → exposure 0.55, fill bluish.
- Floor/plank textures look like tiles: brick texture scale ≥ 9, mortar 0.002.
- Render time explodes: many tiny emissive spheres (stars) → do stars in 2D.
- Composition collides with captions: move camera target down, not the text.
