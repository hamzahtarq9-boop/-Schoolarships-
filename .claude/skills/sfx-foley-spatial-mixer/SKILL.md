---
name: sfx-foley-spatial-mixer
description: Design and mix sound for a Reel — whooshes, impacts, sub-bass drops, foley (cloth, water, steps), 3D room tone and ambience, dialogue ducking/sidechain, stereo width, and loudness normalisation to -14 LUFS with true peak ≤ -1 dBTP. Use when adding SFX/ambience to a voice, mastering the audio of any Reel, or when the user asks for "مؤثرات", sound design, or louder/cleaner audio.
---
# sfx-foley-spatial-mixer

## Trigger
Every Reel at the audio stage; any request about SFX, music bed, loudness or ducking.

## Hard rules (brand)
- **No SFX and no music over Quran recitation.** Mute beds during verses; pads only after the verse ends.
- The original voice is never altered (no pitch/time edits); only gain, gentle HP at 60 Hz if rumble.
- When the user wants "no music": ambience/foley only, no tonal instruments.

## Inputs → Outputs
- In: voice WAV 48 kHz, edl.json (cut times), list of SFX moments.
- Out: `mix.wav` (stereo 48 kHz) and the muxed MP4 via `scripts/master_lufs.sh`.

## Concrete mix spec
| Element | Level vs voice | Notes |
|---|---|---|
| Room tone | −40 to −45 dB | band 120–900 Hz noise, constant per location |
| Wind/rain ambience | −24 to −30 dB | slow AM 0.15–0.35 Hz; J-cut 0.4 s before outdoor shots |
| Whoosh | −20 dB | 0.3–0.4 s, sweep 500→3500 Hz, peaks 0.2 s before the cut |
| Impact / sub drop | −12 dB | 45–60 Hz sine, decay 0.35–0.45 s, only on climax words |
| Foley | −22 dB | cloth: bp 900–5000 Hz noise; water drip: 900 Hz chirp, 50 ms decay |
| Shimmer | −30 dB | 1318/1760/2349 Hz, decay 0.9 s, reveals only |
- **Ducking:** envelope of voice (1st-order LP 6 Hz), reduce beds by up to 50–55 % when voice is present.
- **Spatial:** decorrelate SFX between channels with a 2.5 ms (120 samples) offset; keep voice centred.
- **Master:** `master_lufs.sh` = two-pass `loudnorm I=-14 TP=-1.2 LRA=11`, AAC 320k 48 kHz.

## Failure modes
- Integrated loudness lands at −15/−16 → use the two-pass script (single pass under-shoots on short files).
- Clicks at edits → 30–40 ms fades on every cut.
- SFX masking words → move the SFX into the nearest pause from `pauses.py`.
