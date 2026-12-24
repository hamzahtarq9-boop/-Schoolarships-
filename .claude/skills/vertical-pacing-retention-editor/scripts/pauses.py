#!/usr/bin/env python3
"""pauses.py AUDIO.wav [min_ms=160] [drop_db=20] — voice pauses as JSON [[start,end],...] using band-passed RMS."""
import sys, json, numpy as np, soundfile as sf, scipy.signal as ss
x, sr = sf.read(sys.argv[1]); x = x.mean(1) if x.ndim > 1 else x
mn = float(sys.argv[2]) / 1000 if len(sys.argv) > 2 else 0.16; drop = float(sys.argv[3]) if len(sys.argv) > 3 else 20
x = ss.sosfilt(ss.butter(4, [200, 3500], 'band', fs=sr, output='sos'), x)
h = sr // 50; e = np.array([np.sqrt((x[i:i + h] ** 2).mean()) for i in range(0, len(x) - h, h)])
db = 20 * np.log10(e + 1e-6); q = db < np.percentile(db, 90) - drop; out = []; s = None
for i, b in enumerate(list(q) + [False]):
    if b and s is None: s = i
    if not b and s is not None:
        if (i - s) / 50 >= mn: out.append([round(s / 50, 2), round(i / 50, 2)])
        s = None
print(json.dumps(out))
