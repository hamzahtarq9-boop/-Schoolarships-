# voice on top; nasheed bed ducked under voice (muted later during Quran); real-sounding paper foley only when the card moves
import sys, numpy as np, soundfile as sf, scipy.signal as ss
SR = 48000; T0, T1 = float(sys.argv[1]), float(sys.argv[2]); N = int(SR * (T1 - T0))
v, _ = sf.read('aud.wav'); v = v[int(T0 * SR):int(T0 * SR) + N]; v = np.pad(v, (0, N - len(v)))
m, _ = sf.read('music.wav'); m = m[:N] if len(m) >= N else np.pad(m, ((0, N - len(m)), (0, 0)))
env = np.abs(v); b, a = ss.butter(1, 6 / (SR / 2)); env = ss.filtfilt(b, a, env); env = env / (env.max() + 1e-9)
duck = 1 - 0.55 * np.clip(env * 3, 0, 1)
mg = 10 ** (-17 / 20) / (np.sqrt((m ** 2).mean()) + 1e-9) * 10 ** (-0 / 20) * np.sqrt((v ** 2).mean() + 1e-9)
fade = np.clip(np.arange(N) / (SR * 0.8), 0, 1)
out = np.stack([v, v], 1) + m * (mg * duck * fade)[:, None]
rng = np.random.default_rng(31)
def paper(d, f0, f1):
    x = rng.normal(0, 1, int(SR * d)); y = ss.sosfilt(ss.butter(2, [f0, f1], 'band', fs=SR, output='sos'), x)
    t = np.linspace(0, 1, len(y)); return y * np.sin(np.pi * t) ** 1.5 / (np.abs(y).max() + 1e-9)
def add(sig, t, g):
    i = int((t - T0) * SR)
    if i < 0 or i >= N: return
    j = min(N, i + len(sig)); out[i:j, 0] += sig[:j - i] * g; out[i + 100:j, 1] += sig[:j - i - 100] * g
add(paper(0.55, 900, 6000), 1.2, 0.07)     # card glides in
add(paper(0.35, 600, 4000), 4.08, 0.09)    # card opens
add(paper(0.6, 300, 2500), 5.95, 0.06)     # dive into the card
sf.write(sys.argv[3], np.clip(out, -1, 1).astype(np.float32), SR); print('ok')
