#!/usr/bin/env python3
"""flicker_check.py VIDEO [threshold=0.04] — lists frames with large mean-luma jumps that are not scene cuts."""
import sys, cv2, numpy as np
cap = cv2.VideoCapture(sys.argv[1]); thr = float(sys.argv[2]) if len(sys.argv) > 2 else 0.04
fps = cap.get(cv2.CAP_PROP_FPS) or 30; prev = None; prevh = None; i = 0; bad = []
while True:
    ok, f = cap.read()
    if not ok: break
    g = cv2.cvtColor(cv2.resize(f, (135, 240)), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    h = cv2.calcHist([g], [0], None, [32], [0, 1]).ravel(); h /= h.sum() + 1e-9
    if prev is not None:
        dl = abs(g.mean() - prev.mean()); cut = 0.5 * np.abs(h - prevh).sum() > 0.35
        if dl > thr and not cut: bad.append((i, i / fps, dl))
    prev, prevh, i = g, h, i + 1
print(f'frames={i} flagged={len(bad)}')
for fi, t, d in bad[:50]: print(f'  frame {fi} t={t:.2f}s dluma={d:.3f}')
