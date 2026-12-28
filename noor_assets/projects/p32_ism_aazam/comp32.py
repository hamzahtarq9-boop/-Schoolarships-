#!/usr/bin/env python3
# P32 — دعاء الاسم الأعظم. Emerald + gold. Approved character (العبد القائم). Voice: original narration.
import sys, math, functools, subprocess
import numpy as np, cv2
sys.path.insert(0, '/tmp/claude-0/s/165850043902/scratchpad/p31'); sys.argv_ = sys.argv
import comp31 as C
from comp31 import W, H, FPS, seg, ease, eout, back, over, shadow_of, word, camz, GOLDc, IVc, SG, A
D = '/tmp/claude-0/s/165850043902/scratchpad/p32'; CH = '/home/user/-Schoolarships-/noor_assets/character/'
EMER = np.array([0.02, 0.07, 0.055], np.float32)
@functools.lru_cache(maxsize=8)
def cut(n):
    a = cv2.imread(f'{D}/cut/{n}.png', -1).astype(np.float32) / 255; return np.dstack([a[..., :3][..., ::-1], a[..., 3]])
@functools.lru_cache(maxsize=8)
def plate(n, sig=22):
    b = cv2.imread(CH + n + '.jpg').astype(np.float32)[..., ::-1] / 255; b = cv2.GaussianBlur(b, (0, 0), sig)
    return np.ascontiguousarray(b * 0.55 * np.array([0.8, 1.0, 0.95], np.float32))
def bgplate(n, z, dx=0, dy=0, dark=1.0):
    img = camz(plate(n).copy(), z, 540 + dx, 960 + dy); return img * dark
def figure(img, n, scale, cx, by, alpha=1.0, light=1.0):
    f = cut(n); f = cv2.resize(f, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_LINEAR)
    if light != 1.0: f = f.copy(); f[..., :3] = np.clip(f[..., :3] * light, 0, 1)
    x = cx - f.shape[1] / 2; y = by - f.shape[0]
    over(img, shadow_of(f, 24, 0.5), x + 18, y + 22, alpha); over(img, f, x, y, alpha)
def radial(cx, cy, rx, ry, sc=4):
    yy, xx = np.mgrid[0:H:sc, 0:W:sc].astype(np.float32); return cv2.resize(np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)), (W, H))
@functools.lru_cache(maxsize=1)
def rays_mask():
    yy, xx = np.mgrid[0:H // 4, 0:W // 4].astype(np.float32); ang = np.arctan2(xx - W / 8, yy + 40)
    r = np.zeros_like(ang); rng = np.random.default_rng(2)
    for k in range(14): r += np.exp(-((ang - rng.uniform(-0.6, 0.6)) / rng.uniform(0.01, 0.05)) ** 2) * rng.uniform(0.4, 1)
    r *= np.exp(-yy / (H / 4 * 0.75)); return cv2.resize(cv2.GaussianBlur(r, (0, 0), 2), (W, H))
def rays(img, k, t):
    if k <= 0: return
    m = rays_mask() * (0.85 + 0.15 * math.sin(t * 2)); img += m[..., None] * np.array([1.0, 0.85, 0.55], np.float32) * 0.55 * k
R = np.random.default_rng(32); DUST = np.stack([R.uniform(0, W, 70), R.uniform(0, H, 70), R.uniform(1.5, 4, 70), R.uniform(0.2, 1, 70)], 1)
def dust(img, t, k=1.0):
    lay = np.zeros((H, W), np.float32)
    for x, y, r, s in DUST: cv2.circle(lay, (int((x + 25 * t * s) % W), int((y + 60 * t * s) % H)), int(r), s, -1, cv2.LINE_AA)
    img += cv2.GaussianBlur(lay, (0, 0), 1.2)[..., None] * np.array([1.0, 0.9, 0.7], np.float32) * 0.5 * k
def stamp(img, s, cx, cy, size, col, t, t0, t1):
    """oath word: lands heavy, like a seal"""
    if t < t0 or t > t1 + 0.15: return
    k = seg(t, t0, t0 + 0.16); im = C.txt(s, size, col, 900); sc = 1.7 - 0.7 * eout(k)
    im2 = cv2.resize(im, None, fx=sc, fy=sc); a = min(1, k * 3) * (1 - seg(t, t1, t1 + 0.15))
    g = im2.copy(); g[..., 3] = cv2.GaussianBlur(g[..., 3], (0, 0), 18) * 0.5 * (1 + 2 * (1 - seg(t, t0 + 0.16, t0 + 0.5)))
    over(img, g, cx - g.shape[1] / 2, cy - g.shape[0] / 2, a); over(img, shadow_of(im2, 10, 0.6), cx - im2.shape[1] / 2 + 6, cy - im2.shape[0] / 2 + 12, a)
    over(img, im2, cx - im2.shape[1] / 2, cy - im2.shape[0] / 2, a)
# ---------------- shots. EDL against source narration
def h1(u, d):   # الرسول حلف
    lit = ease(seg(u, 0.0, 0.7)); img = bgplate('close', 1.08 + 0.03 * u, 0, -40, 0.35 + 0.4 * lit)
    img += radial(200, 1300, 420, 520)[..., None] * np.array([1.0, 0.6, 0.25], np.float32) * 0.18 * lit
    figure(img, 'close', 1.0 + 0.03 * u / d, 560, 2330, 1.0, 0.45 + 0.6 * lit)
    imp = seg(u, 0.85, 0.87) * (1 - seg(u, 0.87, 1.1)); img += imp * 0.08
    sh = int(math.sin(u * 70) * 10 * (1 - seg(u, 0.87, 1.1))) if u > 0.87 else 0
    img = camz(img, 1.0 + 0.04 * u / d, 540, 900)
    word(img, 'الرسول', 540, 300, 84, IVc, u, 0.2, d, 500, 'rise')
    stamp(img, 'حَلَف', 540 + sh, 470, 230, GOLDc, u, 0.85, d)
    return img
def h2(u, d):   # لو أي شخص يقول هذا الدعاء، ربّي رح يستجيب له
    k = seg(u, 0, d); img = bgplate('dua', 1.15 - 0.05 * k, -30 * k, -60, 0.8)
    rk = ease(seg(u, 2.0, 2.9)); rays(img, rk, u)
    img += radial(540, 700, 500, 600)[..., None] * np.array([1.0, 0.8, 0.45], np.float32) * 0.12 * rk
    figure(img, 'dua', 1.08 + 0.05 * k, 540 + 20 * k, 2280, 1.0, 1.0 + 0.25 * rk); dust(img, u, 0.6 + rk)
    img = camz(img, 1.0 + 0.04 * k, 540, 1000)
    word(img, 'لو أيّ شخص يقول', 540, 330, 88, IVc, u, 0.05, 0.8, 600, 'rise')
    word(img, 'هذا الدعاء', 540, 380, 150, GOLDc, u, 0.85, 1.95, 900, 'pop', glow=0.4)
    word(img, 'ربّي رح', 540, 300, 80, IVc, u, 2.05, d, 500, 'rise')
    word(img, 'يستجيب له', 540, 450, 140, GOLDc, u, 2.3, d, 900, 'rise', glow=0.5)
    img += ease(seg(u, d - 0.2, d)) ** 2 * np.array([1.0, 0.88, 0.6], np.float32) * 0.8
    return img
EDL = [(0.0, 1.45, 'h1'), (1.45, 4.95, 'h2')]   # source in/out (hook)
SH = dict(h1=h1, h2=h2)
t = 0; SEGS = []
for a, b, n in EDL: SEGS.append((t, t + b - a, a, n)); t += b - a
DUR = t; LOGO = None
def frame(fo):
    global LOGO
    tt = fo / FPS; s = [x for x in SEGS if x[0] <= tt < x[1]]; s = s[0] if s else SEGS[-1]; a, b, src, n = s
    img = SH[n](tt - a, b - a)
    img = np.clip(img, 0, 4); img = SG.halation(SG.bloom(img, 0.85, 18, 0.12), 0.8, 14, 0.12); img = SG.vignette(img, 0.5)
    if LOGO is None: LOGO = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (140, 140), interpolation=cv2.INTER_AREA)
    over(img, LOGO, W - 246, 108, 0.85 * seg(tt, 0, 0.5))
    return (np.clip(SG.grain(img, fo, 0.018), 0, 1) * 255 + .5).astype(np.uint8)
def encode(a, b, path):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', path], stdin=subprocess.PIPE)
    for fi in range(a, b): p.stdin.write(frame(fi).tobytes())
    p.stdin.close(); p.wait()
if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        ts = [float(x) for x in sys.argv[2].split(',')]; ims = [cv2.resize(frame(int(x * FPS)), (270, 480)) for x in ts]
        for im, x in zip(ims, ts): cv2.putText(im, f'{x:.1f}', (6, 22), 0, 0.7, (255, 255, 0), 2)
        cv2.imwrite(D + '/stills.jpg', np.hstack(ims)[..., ::-1])
    elif sys.argv[1] == 'part': encode(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
