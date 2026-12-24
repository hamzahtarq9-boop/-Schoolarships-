---
name: kinetic-3d-captions
description: Create kinetic captions and titles for vertical Reels — word-by-word reveals, perspective/camera-tracked 3D titles that move with the shot, bilingual Arabic (RTL, shaped with raqm) over English (LTR), keyword highlighting, and safe-zone compliance for Instagram Reels, YouTube Shorts and TikTok UI. Use whenever on-screen text, subtitles, hooks, titles or CTAs are added to a 9:16 video.
---
# kinetic-3d-captions

## Trigger
Any on-screen text in a vertical video: subtitles, hook, title cards, CTA end card.

## Inputs → Outputs
- In: transcript with timestamps (phrase level minimum), keyword list, edl, per-shot camera matrix (Ken Burns 2×3) when tracking.
- Out: caption layer rendered by `scripts/captions.py` (`ar_line`, `en_line`, `backing`, `tracked`) inside the compositor.

## Typography (brand)
- Arabic: Amiri Bold 64–76 px, cream `#F8F0DE`, keywords light gold `#FFE2A0` with glow σ 12. Titles/CTAs: Aref Ruqaa Bold 90–230 px.
- English: Cormorant Garamond Italic wght 600, 38–48 px, sand `#D6CEBA`, directly under the Arabic.
- Arabic-Indic digits in Arabic lines; Latin handles (@noor.wasakina) rendered in Cormorant separately.
- Use full words «صلّى الله عليه وسلّم» if ﷺ does not render in the chosen size; never leave a box glyph.

## Motion
- Word-by-word: each word fades + slides up 18 px in 0.35 s; the line completes by 75 % of the phrase duration.
- Climax word: Ruqaa 150–180 px, gold, glow, synced gold flash ≤ 0.6 s.
- **Tracked 3D title:** apply the same 2×3 camera matrix as the plate (`tracked(base, sprite, M, x, y)`) so the word sits on the object; optional perspective via `cv2.getPerspectiveTransform` from 4 points of the plate's plane.

## Safe zones (1080×1920)
- Text only in y 230–1500, x 60–1020; avoid x > 950 for y 1000–1700 (action buttons) and y > 1500 (caption/username UI). Progress bar y 150, logo top-right at (W−176, 178).
- Verify with `scripts/safezone_check.py still.png` (draws the forbidden zones in red).

## Failure modes
- Reversed/disconnected Arabic → font not loaded with `layout_engine=ImageFont.Layout.RAQM` or direction not 'rtl'.
- Lines overlap with tashkeel → line pitch ≥ 1.45 × font size.
- Text unreadable on bright plate → `backing()` soft ellipse 0.55.
