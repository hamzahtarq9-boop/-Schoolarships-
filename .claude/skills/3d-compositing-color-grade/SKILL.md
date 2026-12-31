---
name: 3d-compositing-color-grade
description: Composite and colour-grade 3D/AI plates into a cohesive cinematic look — scene-linear/AgX or ACES/Log to Rec.709 conversion, volumetric light shafts, bloom, halation, film grain, shadow tinting, vignette and LUT matching across shots. Use when plates or clips look flat, mismatched, too clean/CG, or when the user asks for a cinematic grade or a specific LUT.
---
# 3d-compositing-color-grade

## Trigger
Every 3D/AI-generated Reel before captions; any request for "cinematic", "film look", LUT, or matching two sources.

## Inputs → Outputs
- In: plates/frames (sRGB PNG from Blender AgX, or Log footage), look.json.
- Out: graded frames (in-memory in the compositor) or an ffmpeg filter chain; optional `.cube` LUT.

## Pipeline order (do not reorder)
1. **Transform:** Blender renders with AgX (Medium High Contrast) → already display-referred sRGB/Rec.709. For Log/ACES footage use `ffmpeg -vf lut3d=<camera_to_709>.cube` first.
2. **Exposure / white balance** per location (never per shot).
3. **Volumetrics (2D):** light shafts = blurred polygon from the source, additive, 0.3–0.55 strength, σ 25–35 px.
4. **Bloom:** threshold 0.8 luma, σ 20 px, add 0.15–0.25.
5. **Halation:** red-orange glow from highlights, σ 14–20 px, 0.2–0.3 (gives film feel to lanterns/windows).
6. **Split-tone:** highlights +R −B 4–5 %, shadows +B 1 % (`grade()` in `scripts/grade.py`).
7. **Vignette** 0.5–0.6, elliptical for 9:16.
8. **Grain** σ 0.016–0.02 at half resolution, 6 cycled frames.
9. **LUT matching:** `ffmpeg -i a.mp4 -vf lut3d=look.cube` for external clips; check by comparing mean RGB of a neutral patch (< 3 % difference).

## Rules
- Text and logo are composited **after** grade/vignette, never graded.
- Never put text on a highlight without the dark soft backing.
- Glow discipline: no halo disks larger than 30 % of frame width.

## Failure modes
- Washed-out frame after bloom → threshold too low; raise to 0.85.
- Banding in dark gradients → keep float32 until the final 8-bit conversion; grain before quantisation.
- Shots don't match → one global grade; differences come from plates, fix in Blender exposure.

## Compliance checklist (skill-doctor, P34)
- Text after grade: queue every `word()/stamp()/quran()` call during the shot (`TEXTQ`) and replay it after `bloom → halation → split_tone → vignette` (see `noor_assets/projects/p34_rajab/comp34.py`, `frame()`).
- `split_tone()` is part of the chain; don't skip it.
- Check large radial glows: radius ≤ 0.3 × W (324 px).
