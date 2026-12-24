# Example brief: «The lantern that stayed on» — 9:16, 20 s, 3D cinematic
Audio: 20 s voice (no Quran). Mood: moody volumetric night, slow dolly-in, crisp foley, tracked title.

## 1 reels-3d-cinema-director → shotlist.json
| id | t | plate | lens | move | light |
|---|---|---|---|---|---|
| S1 | 0.0–3.0 | town_close (snowy house, one lit window) | 26 mm, f/5.6 | dolly-in 1.00→1.12 to window | moon fill + window key |
| S2 | 3.0–8.5 | room_wide (lantern + prayer mat) | 30 mm, f/2.8, focus 2.6 m | dolly-in 1.00→1.10 | lantern key 4:1 |
| S3 | 8.5–14.0 | lantern_macro | 45 mm, f/2.8, focus 0.9 m | push 1.00→1.08 + rack focus to mat | same rig |
| S4 | 14.0–20.0 | town_wide (single window beam) | 28 mm, f/8 | pull-out 1.10→1.00 | beam = 2D volumetric |
Plates rendered by `blender_plate.py` (test 0.3/20 → final 1.0/64).

## 2 ai-video-consistency-guard → lock.json
`{"palette":{"key":"#FF9E47","fill":"#7399FF","bg":"#08160F"},"rig":"lantern_v1","props":{"lantern":"hex brass","rug":"tex/rug.png"},"seed":29}` · `flicker_check.py` on the render: max Δluma between non-cut frames < 4 %.

## 3 vertical-pacing-retention-editor → edl.json
Hook 0–3 s: frame-1 punch + pinned bilingual hook «تترك دفا فراشك الليلة؟». Cuts land on pauses from `pauses.py` (± 2 frames). S2→S3 is a J-cut (S3 room tone starts 0.4 s early). 0.25–0.45 s crossfades; gold flash only on the climax word.

## 4 3d-compositing-color-grade
`grade.py`: warm highlights / cool shadows, halation r=18 px 0.25, bloom threshold 0.8, grain σ 0.018, vignette 0.55. Same params for all shots (from look.json).

## 5 kinetic-3d-captions
Arabic (Amiri Bold 68, cream, keyword light gold) above English (Cormorant Italic 40, sand), y 360/470, word-by-word reveal over 75 % of the phrase; title «الفانوس» tracked to the lantern in S3 with the shot's Ken Burns matrix; `safezone_check.py` on 4 stills.

## 6 sfx-foley-spatial-mixer
Room tone −42 dB, wind outside (bp 180–900 Hz) in S1/S4, cloth rustle, lantern hum; whoosh 0.2 s before each cut; voice ducking 6 dB; `master_lufs.sh in.mp4 out.mp4` → −14 LUFS, TP −1.2.

## 7 upscale-frame-interpolation
Rendered natively at 1080×1920/30 → no upscale. 60 fps only for the S3 macro push (`interp60.sh`), then `export_ig.sh` (H.264 CRF 16, yuv420p, AAC 320k, faststart). QC: contact sheet of the FINAL file.
