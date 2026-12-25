# voice untouched + whoosh on each cut + sub impact on «عبد سوء» + soft riser into end card. 48k stereo, 25.8 s
import numpy as np, soundfile as sf, scipy.signal as ss
SR = 48000; DUR = 25.8; N = int(SR * DUR)
v, sr = sf.read('aud.wav'); v = v if v.ndim == 1 else v.mean(1)
out = np.zeros((N, 2)); n = min(len(v), N); out[:n, 0] += v[:n]; out[:n, 1] += v[:n]
rng = np.random.default_rng(30)
def add(sig, t, g, wide=True):
    i = int(t * SR); j = min(N, i + len(sig)); s = sig[:j - i] * g
    out[i:j, 0] += s; out[i + (120 if wide else 0):j, 1] += s[:len(s) - (120 if wide else 0)]
def whoosh(d=0.38):
    x = rng.normal(0, 1, int(SR * d)); t = np.linspace(0, 1, len(x))
    f = 500 + 3000 * t ** 1.5; y = np.zeros_like(x); zi = None
    for k in range(0, len(x), 480):
        sos = ss.butter(2, [max(80, f[k] * 0.6), min(20000, f[k] * 1.4)], 'band', fs=SR, output='sos'); y[k:k + 480] = ss.sosfilt(sos, x[k:k + 480])
    return y * np.sin(np.pi * t) ** 2 / (np.abs(y).max() + 1e-9)
def impact():
    t = np.arange(int(SR * 0.9)) / SR; return np.sin(2 * np.pi * (55 - 15 * t) * t) * np.exp(-t / 0.35) + rng.normal(0, 1, len(t)) * np.exp(-t / 0.03) * 0.3
for c in (2.0, 4.6, 6.4, 10.1, 11.1, 14.22, 18.25, 19.5, 20.5, 22.83): add(whoosh(), c - 0.22, 0.09)
add(impact(), 21.2, 0.45, False)
# clock tick under «لسه وقتها/فاضل نص ساعة»
for k in np.arange(6.5, 10.0, 0.5): add(np.sin(2 * np.pi * 2200 * np.arange(1200) / SR) * np.exp(-np.arange(1200) / 150), k, 0.05)
out = np.clip(out, -1, 1); sf.write('mix.wav', out.astype(np.float32), SR); print('mix ok', len(out) / SR)
