# voice untouched + light, non-musical ambience: winter wind, cloth rustle, water drips, soft shimmer on «أشهدكم»
import numpy as np, soundfile as sf, scipy.signal as ss
SR = 48000; DUR = 63.6; N = int(SR * DUR); r = np.random.default_rng(29)
v, sr = sf.read('../ref18/aud48.wav', dtype='float32'); assert sr == SR
mix = np.zeros((N, 2), np.float32); L = min(N, len(v)); mix[:L] = v[:L]
fx = np.zeros(N, np.float32)
def tt(d): return np.arange(int(d * SR)) / SR
def bp(x, lo, hi): return ss.sosfilt(ss.butter(2, [lo, hi], 'band', fs=SR, output='sos'), x).astype(np.float32)
def put(sig, t, g):
    i = int(t * SR); j = min(N, i + len(sig)); fx[i:j] += sig[:j - i] * g
def wind(d):
    t = tt(d); n = r.normal(0, 1, len(t)).astype(np.float32)
    w = bp(n, 180, 900) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.18 * t + 1) ** 2)
    return w * np.clip(t / 1.5, 0, 1) * np.clip((d - t) / 1.5, 0, 1)
put(wind(10.5), 0.0, 0.10); put(wind(4.5), 25.2, 0.08); put(wind(5.0), 48.3, 0.07); put(wind(4.6), 59.0, 0.08)
t = tt(0.9); put(bp(r.normal(0, 1, len(t)), 900, 5000) * np.sin(np.pi * t / 0.9) ** 2 * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * t)), 17.1, 0.05)   # quilt rustle
for k in range(6):   # water drips
    t = tt(0.25); f = 900 + r.uniform(-150, 250)
    put((np.sin(2 * np.pi * f * t * (1 + 0.8 * t)) * np.exp(-t / 0.05)).astype(np.float32), 29.6 + k * 0.42, 0.05)
t = tt(2.5); sh = sum(np.sin(2 * np.pi * f * t) for f in (1318.5, 1760, 2349)) * np.exp(-t / 0.9) * np.minimum(1, t / 0.02)
put(sh.astype(np.float32), 50.45, 0.018)
env = ss.sosfilt(ss.butter(1, 6, 'low', fs=SR, output='sos'), np.abs(mix[:, 0]))
fx *= 1 - 0.5 * np.clip(env / 0.06, 0, 1)
mix[:, 0] += fx; mix[:, 1] += np.roll(fx, 120)
mix *= 0.95 / np.abs(mix).max(); sf.write('mix.wav', mix, SR); print('ok')
