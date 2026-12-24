---
name: upscale-frame-interpolation
description: Final technical pass for Reels — upscale low-resolution sources to 1080×1920, optical-flow frame interpolation to 60 fps where motion needs it, artifact cleanup (deblock, denoise), halo-free sharpening, and Instagram/Shorts/TikTok export presets with verification. Use when a source is below 1080p, motion stutters, AI clips show compression artifacts, or at the export step of any Reel.
---
# upscale-frame-interpolation

## Trigger
- Source < 1080×1920, or the user says "الجودة قليلة".
- Stuttery slow camera moves, AI clips at 24 fps or less.
- Every final export.

## Rules
- **Prefer native rendering** at 1080×1920: rebuild visuals instead of upscaling when possible (brand rule: high quality regardless of source).
- **Upscale:** `scale=1080:1920:flags=lanczos` then `unsharp=5:5:0.6:5:5:0.0` (luma only → no colour halos). Never sharpen > 0.8.
- **Cleanup before upscale:** `hqdn3d=1.5:1.5:6:6` for noisy AI clips; `deblock` / `pp=ha|va` for blocky sources.
- **Interpolation:** `scripts/interp60.sh` (minterpolate mci/aobmc/bidir). Use only for slow, smooth motion (camera pushes, particles). Never on shots with fast occlusion, text animation or hard cuts → do it per segment, not on the whole video. Export stays 30 fps unless the whole piece is interpolated.
- **Export preset:** `scripts/export_ig.sh IN OUT` → H.264 High, CRF 16, preset slow, maxrate 20M, yuv420p, AAC 320k 48 kHz, +faststart.
- **QC (mandatory):** ffprobe size/fps/duration, contact sheet of the FINAL file, loudness check (−14 ±0.5 LUFS).

## Failure modes
- Warping/"jelly" artifacts from minterpolate → shorten to the slow segment or fall back to `framerate=60` (blend).
- File > 250 MB for IG → CRF 18.
- Colour shift after export → explicit `-colorspace bt709 -color_primaries bt709 -color_trc bt709`.
