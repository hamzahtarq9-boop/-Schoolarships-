import sys, numpy as np, soundfile as sf
sys.argv = ['x', 'info']; import comp32 as P
x, sr = sf.read('aud.wav'); N = int(P.DUR * sr) + sr // 10; out = np.zeros(N)
for a, b, src, n in P.SEGS:
    if src is None: continue
    seg = x[int(src * sr):int((src + b - a) * sr)].copy(); f = int(0.03 * sr); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    i = int(a * sr); out[i:i + len(seg)] += seg[:N - i]
t = np.arange(int(0.45 * sr)) / sr; thud = np.sin(2 * np.pi * 52 * t) * np.exp(-t * 9) + np.sin(2 * np.pi * 95 * t) * np.exp(-t * 16) * 0.4
i = int(0.85 * sr); out[i:i + len(thud)] += thud * 0.12
sf.write('mix_full.wav', np.stack([out, out], 1).astype(np.float32), sr); print('ok', N / sr)
