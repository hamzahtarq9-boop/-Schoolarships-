import sys, numpy as np, soundfile as sf, scipy.signal as ss
sys.argv = ['x', 'info']; import comp33 as P
x, sr = sf.read('aud.wav'); N = int(P.DUR * sr) + sr // 10; out = np.zeros((N, 2)); rng = np.random.default_rng(33)
for a, b, src, n in P.SEGS:
    if src is None: continue
    seg = x[int(src * sr):int((src + b - a) * sr)].copy(); f = int(0.03 * sr); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    i = int(a * sr); j = min(N, i + len(seg)); out[i:j] += seg[:j - i, None]
def tick():
    t = np.arange(int(0.05 * sr)) / sr; return (np.sin(2 * np.pi * 2400 * t) * 0.6 + rng.normal(0, 1, len(t)) * 0.4) * np.exp(-t * 160)
def band(d, f0, f1): return ss.sosfilt(ss.butter(2, [f0, f1], 'band', fs=sr, output='sos'), rng.normal(0, 1, int(d * sr)))
def rip():
    y = band(0.55, 800, 7000); n = len(y); env = np.clip(np.linspace(0, 1, n) * 6, 0, 1) * np.exp(-np.linspace(0, 3, n)) * (0.6 + 0.4 * (rng.random(n) > 0.7)); return y / np.abs(y).max() * env
def sand(d):
    y = band(d, 2500, 9000) * (0.5 + 0.5 * (rng.random(int(d * sr)) > 0.5)); n = len(y); env = np.clip(np.linspace(0, 1, n) * 8, 0, 1) * np.clip(np.linspace(1, 0, n) * 8, 0, 1); return y / np.abs(y).max() * env
def add(sig, t, g, pan=0):
    i = int(t * sr); j = min(N, i + len(sig)); out[i:j, 0] += sig[:j - i] * g * (1 - pan); out[i:j, 1] += sig[:j - i] * g * (1 + pan)
S = {n: a for a, b, s, n in P.SEGS}
for k in range(3): add(tick(), 0.05 + k * 1.0, 0.05, 0.2)
add(rip(), S['s2'] + 1.2, 0.08, -0.3)
add(sand(S['hold'] - S['s5']), S['s5'], 0.012, 0.15)
sf.write('mix_full.wav', np.clip(out, -1, 1).astype(np.float32), sr); print('ok', N / sr)
