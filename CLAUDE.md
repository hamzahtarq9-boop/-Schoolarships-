# Noor wa Sakina — video production rules
- Brand & content rules: `noor_assets/MY_CREATIVE_IDENTITY.md` (overrides everything else). Replies to the user in Levantine Arabic.
- For EVERY new Reel, follow the 3D cinematic pipeline in `.claude/skills/README.md`, in order:
  reels-3d-cinema-director → ai-video-consistency-guard → vertical-pacing-retention-editor → 3d-compositing-color-grade → kinetic-3d-captions → sfx-foley-spatial-mixer → upscale-frame-interpolation.
- New container: `pip install opencv-python-headless numpy scipy pillow librosa soundfile bpy` (see noor_assets/SETUP.md). Fonts and logo are in `noor_assets/`.
- Persist every project's scripts to `noor_assets/projects/<pNN_name>/` and push; never leave work only in the scratchpad. Don't commit MP4s.
- QC before delivery: flicker_check.py, safezone_check.py on stills, loudness −14 LUFS, contact sheet of the final file.
- Approved recurring character: `noor_assets/character/CHARACTER.md` — reuse it (same face) in every reel that shows a person.
