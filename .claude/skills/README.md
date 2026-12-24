# 3D Cinematic Reels pipeline (9:16, 1080×1920): skill map
Order of hand-off (each skill writes into one project folder `work/<project>/`):

| # | Skill | Reads | Writes |
|---|---|---|---|
| 1 | reels-3d-cinema-director | brief, audio, reference video | `shotlist.json`, `plates/*.png` (Blender), `look.json` |
| 2 | ai-video-consistency-guard | shotlist, plates, frames | `lock.json` (seeds, palette, props), flicker report |
| 3 | vertical-pacing-retention-editor | shotlist, `audio/pauses.json` | `edl.json` (cuts, J/L, ramps, hook) |
| 4 | 3d-compositing-color-grade | plates/frames, look.json | graded frames / `grade.py` params |
| 5 | kinetic-3d-captions | transcript, edl, shotlist camera | caption layer in compositor |
| 6 | sfx-foley-spatial-mixer | voice, edl | `mix.wav` (-14 LUFS, TP ≤ -1.0) |
| 7 | upscale-frame-interpolation | rendered MP4 | final MP4 (+ optional 60 fps) |

Brand rules always come from `noor_assets/MY_CREATIVE_IDENTITY.md` and override these skills where they conflict.
Environment reinstall: `pip install opencv-python-headless numpy scipy pillow librosa soundfile bpy`, fonts in `noor_assets/fonts/`.
Worked end-to-end example: `reels-3d-cinema-director/examples/brief_9x16.md`. Reference implementation: `noor_assets/projects/p29_qiyam/`.
