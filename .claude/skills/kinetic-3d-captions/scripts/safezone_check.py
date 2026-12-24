#!/usr/bin/env python3
"""safezone_check.py STILL.png [OUT.jpg] — overlays IG Reels / Shorts / TikTok UI zones (red) and the text-safe box (green)."""
import sys, cv2
im = cv2.imread(sys.argv[1]); im = cv2.resize(im, (1080, 1920)); ov = im.copy()
for (x0, y0, x1, y1) in [(0, 1500, 1080, 1920), (950, 1000, 1080, 1700), (0, 0, 1080, 130)]:
    cv2.rectangle(ov, (x0, y0), (x1, y1), (0, 0, 255), -1)
im = cv2.addWeighted(ov, 0.35, im, 0.65, 0); cv2.rectangle(im, (60, 230), (1020, 1500), (0, 255, 0), 3)
out = sys.argv[2] if len(sys.argv) > 2 else sys.argv[1].rsplit('.', 1)[0] + '_safe.jpg'; cv2.imwrite(out, im); print(out)
