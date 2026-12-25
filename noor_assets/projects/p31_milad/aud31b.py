# full mix: voice segments per EDL; nasheed ducked + swelling, silent from the pause before the Quran to end of Quran; foley only on screen events (never over Quran)
import numpy as np, soundfile as sf, scipy.signal as ss, sys
sys.argv = ['x', 'info']; import comp31b as P
SR = 48000; N = int(P.DUR * SR) + SR // 10
v, _ = sf.read('aud.wav'); out_v = np.zeros(N)
for a, b, src, n in P.SEGS:
    if src is None: continue
    x = v[int(src * SR):int((src + b - a) * SR)].copy(); f = int(0.012 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    i = int(a * SR); out_v[i:i + len(x)] += x[:N - i]
m, _ = sf.read('music.wav'); m = np.tile(m, (2, 1))[:N]
env = ss.filtfilt(*ss.butter(1, 6 / (SR / 2)), np.abs(out_v)); env /= env.max() + 1e-9
tt = np.arange(N) / SR; q0 = P.MUSIC_END; q1 = [s for s in P.SEGS if s[3] == 'end'][0][0]
swell = 0.6 + 0.6 * np.clip(tt / q0, 0, 1)
gate = np.clip(tt / 0.8, 0, 1) * np.clip((q0 - tt) / 0.35, 0, 1) + np.clip((tt - q1) / 0.6, 0, 1) * 0.8
duck = 1 - 0.55 * np.clip(env * 3, 0, 1)
vr = np.sqrt((out_v[:int(q0 * SR)] ** 2).mean()); mr = np.sqrt((m ** 2).mean())
g = 10 ** (-15 / 20) * vr / mr
out = np.stack([out_v, out_v], 1) + m * (g * swell * gate * duck)[:, None]
rng = np.random.default_rng(31)
def noise(d, f0, f1, shape=1.5):
    x = rng.normal(0, 1, int(SR * d)); y = ss.sosfilt(ss.butter(2, [f0, f1], 'band', fs=SR, output='sos'), x); t = np.linspace(0, 1, len(y))
    return y * np.sin(np.pi * t) ** shape / (np.abs(y).max() + 1e-9)
def strike():
    y = noise(0.35, 1500, 9000, 0.6); y *= np.exp(-np.linspace(0, 6, len(y))); return y
def splat():
    t = np.arange(int(0.4 * SR)) / SR; thump = np.sin(2 * np.pi * 70 * t) * np.exp(-t * 18); return thump * 0.8 + noise(0.4, 300, 3000, 0.4) * np.exp(-t * 10) * 0.6
def add(sig, t, gdb, pan=0.0):
    if t >= q0: return
    i = int(t * SR); j = min(N, i + len(sig)); g = 10 ** (gdb / 20) * vr * 6
    out[i:j, 0] += sig[:j - i] * g * (1 - pan); out[i:j, 1] += sig[:j - i] * g * (1 + pan)
S = {n: a for a, b, s, n in P.SEGS}
add(noise(0.55, 900, 6000), 1.2, -16, -0.4); add(noise(0.35, 600, 4000), 4.08, -14); add(noise(0.6, 300, 2500), 5.95, -16)
add(strike(), S['s2'] + 0.25, -10, 0.3); add(noise(0.5, 200, 1200), S['s2'] + 1.0, -14)
add(noise(0.25, 200, 2000), S['s3'] + 2.55, -12, 0.5)
add(splat(), S['s4'] + 1.0, -8)
add(noise(0.4, 400, 3000, 1.0), S['s6'] + 0.45, -12)
sf.write('mix_full.wav', np.clip(out, -1, 1).astype(np.float32), SR); print('ok', N / SR, q0, q1)
