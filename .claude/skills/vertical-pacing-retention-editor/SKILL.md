---
name: vertical-pacing-retention-editor
description: Edit the timing of a vertical Reel for retention — 0–3 s hook framing, beat/pause-synced cuts, J and L cuts, speed ramps, scene length budget, and loop-friendly endings. Use when deciding where cuts go, how long each shot lasts, how the first 3 seconds look, or when a Reel feels slow, rushed, or loses viewers.
---
# vertical-pacing-retention-editor

## Trigger
Any 9:16 edit once the audio is fixed; also when trimming long audio to ~60 s.

## Inputs → Outputs
- In: voice audio, transcript with timestamps, shotlist.
- Out: `pauses.json` (from `scripts/pauses.py`), `edl.json` `[{shot, in, out, transition, ramp}]`.

## Rules
- **Hook (0–3 s):** frame 1 is a punch (brightness lift 0.4 → 0 within 2 frames), motion from frame 1, pinned hook text Arabic + English, inside y 230–1500. The hook states the payoff or a question, never a greeting.
- **Cut placement:** on sentence boundaries from transcript; snap to the nearest pause from `pauses.py` within ±0.15 s; else on a syllable onset. Never cut mid-word.
- **Shot length:** 1.5–6 s. > 6 s needs an internal event (pose change, light change, rack focus, particle burst).
- **J-cut:** next shot's ambience starts 0.3–0.5 s before the picture cut when moving indoors↔outdoors. **L-cut:** a reverb tail or room tone carries 0.3 s past the cut on emotional lines.
- **Transitions:** crossfade 0.25–0.45 s by default; flash (≤ 0.6 s, gold) only on the single climax line; no wipes/spins.
- **Speed ramps:** only on generated motion (particles, camera) — ease 1.0 → 0.4 → 1.0 around the key word; never time-stretch the voice.
- **Retention beats:** a visual change at least every 2.5 s in the first 10 s; a reveal at ~40–60 % of the runtime; CTA end card 3–5 s, loop-friendly fade.
- **Trimming long audio to ~60 s:** keep the opening and the key lines, cut only at pauses with 30–40 ms fades.

## Failure modes
- Pause detector finds few pauses (music bed under voice) → use caption timing from the reference and the band-passed RMS (200–3500 Hz) at a lower threshold.
- Hook text over a bright area → add the soft dark ellipse backing (alpha 0.55).
