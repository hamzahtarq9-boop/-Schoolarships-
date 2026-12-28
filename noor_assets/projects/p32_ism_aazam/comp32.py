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

# ---- night sky / stars / moon
@functools.lru_cache(maxsize=1)
def starfield():
    rng = np.random.default_rng(7); n = 900; P = np.stack([rng.uniform(-200, W + 200, n), rng.uniform(-200, H + 200, n), rng.uniform(0.6, 2.6, n) ** 2 / 2, rng.uniform(0.3, 1, n), rng.uniform(0, 6.28, n)], 1)
    yy, xx = np.mgrid[0:H // 8, 0:W // 8].astype(np.float32); r2 = np.random.default_rng(3).random((H // 64 + 2, W // 64 + 2)).astype(np.float32)
    neb = cv2.resize(cv2.resize(r2, (W // 8, H // 8), interpolation=cv2.INTER_CUBIC), (W, H)); return P, np.clip(neb, 0, 1)
def sky(t, conv=0.0, cx=540, cy=900, k=1.0):
    img = np.empty((H, W, 3), np.float32); img[:] = np.array([0.008, 0.02, 0.03]); P, neb = starfield()
    yy = np.linspace(0, 1, H)[:, None, None]; img += (0.02 + 0.05 * yy) * np.array([0.2, 0.9, 0.7], np.float32) * neb[..., None] * 0.9
    lay = np.zeros((H // 2, W // 2), np.float32)
    for x, y, r, b, ph in P:
        dx, dy = x - cx, y - cy; rr = math.hypot(dx, dy); an = math.atan2(dy, dx) + conv * 2.2 * (1 - rr / 2400)
        rr *= (1 - conv * min(1, 0.6 + rr / 1800)); x2 = cx + math.cos(an) * rr + 6 * t; y2 = cy + math.sin(an) * rr
        cv2.circle(lay, (int(x2 / 2), int(y2 / 2)), max(1, int(r / 2)), float(b * (0.7 + 0.3 * math.sin(t * 3 + ph))), -1, cv2.LINE_AA)
    lay = cv2.resize(lay, (W, H)); lay = lay + cv2.GaussianBlur(lay, (0, 0), 4) * 1.5
    img += lay[..., None] * np.array([1.0, 0.95, 0.85], np.float32) * 0.9 * k; return img
def moon(img, cx, cy, r, k=1.0):
    m = np.zeros((H, W), np.float32); cv2.circle(m, (int(cx), int(cy)), int(r), 1, -1, cv2.LINE_AA); cv2.circle(m, (int(cx + r * 0.45), int(cy - r * 0.25)), int(r * 0.92), 0, -1, cv2.LINE_AA)
    g = cv2.GaussianBlur(m, (0, 0), r * 0.6); img += (m[..., None] * np.array([1.0, 0.9, 0.7]) * 1.1 + g[..., None] * np.array([1.0, 0.8, 0.5]) * 0.5) * k
@functools.lru_cache(maxsize=1)
def dome_plate():
    a = cv2.imread(D + '/plates/dome.png', -1).astype(np.float32) / 255; return np.dstack([a[..., :3][..., ::-1], a[..., 3]])
def calm(img, s, cx, cy, size, col, u, t0, t1, glow=0.4, w=800):
    word(img, s, cx, cy, size, col, u, t0, t1, w, 'rise', glow=glow)
# ---- dua
def d1(u, d):   # اللهم إني أسألك
    img = bgplate('dua', 1.12, 0, -60, 0.6); img += radial(540, 1100, 500, 600)[..., None] * np.array([1, .75, .4], np.float32) * 0.1
    figure(img, 'dua', 1.08, 560, 2280); dust(img, u + 5, 0.6); img = camz(img, 1.1 + 0.25 * ease(u / d), 560, 1150)
    calm(img, 'اللهمّ إنّي', 540, 330, 110, IVc, u, 0.05, d, 0.2, 700); calm(img, 'أسألك', 540, 500, 190, GOLDc, u, 0.75, d, 0.5, 900); return img
def d2(u, d):   # بأنّي أشهد أنّك أنت الله
    img = bgplate('close', 1.1, 0, -40, 0.5); lk = ease(seg(u, 1.3, 2.0)); rays(img, lk * 0.7, u)
    figure(img, 'close', 1.0 + 0.04 * u / d, 560, 2330, 1.0, 0.85 + 0.3 * lk); dust(img, u + 9, 0.5 + lk)
    img = camz(img, 1.0 + 0.05 * u / d, 540, 1000)
    calm(img, 'بأنّي أشهد أنّك', 540, 300, 96, IVc, u, 0.05, 1.3, 0.1, 600); calm(img, 'أنت الله', 540, 440, 220, GOLDc, u, 1.35, d, 0.6, 900); return img
def d3(u, d):   # لا إله إلا أنت
    img = sky(u + 20); img = camz(img, 1.0 + 0.05 * u / d, 540, 960)
    calm(img, 'لا إله', 540, 820, 200, IVc, u, 0.05, d, 0.3, 800); calm(img, 'إلا أنت', 540, 1080, 230, GOLDc, u, 0.75, d, 0.6, 900); return img
def d4(u, d):   # الأحد الصمد
    img = sky(u + 22, k=0.5); mk = ease(seg(u, 0, 0.6)); moon(img, 720, 560 + 30 * (1 - mk), 120, mk); img = camz(img, 1.0 + 0.04 * u / d, 540, 700 - 60 * u)
    calm(img, 'الأحد', 540, 1050, 260, GOLDc, u, 0.05, d, 0.6, 900); calm(img, 'الصمد', 540, 1330, 180, IVc, u, 0.7, d, 0.3, 800); return img
def d5(u, d):   # الذي لم يلد ولم يولد
    img = sky(u + 24, 0.05 * u / d); moon(img, 760, 380, 80, 0.7); img = camz(img, 1.02 + 0.04 * u / d, 540, 960)
    calm(img, 'الذي لم يلِد', 540, 860, 170, IVc, u, 0.05, d, 0.3, 800); calm(img, 'ولم يولَد', 540, 1100, 190, GOLDc, u, 1.25, d, 0.5, 900); return img
def d6(u, d):   # ولم يكن له كفوًا أحد — the whole sky gathers into one light
    cv_ = ease(seg(u, 0.3, d)) ** 1.5 * 0.97; img = sky(u + 26, cv_, 540, 960)
    img += radial(540, 960, 60 + 300 * cv_, 60 + 300 * cv_)[..., None] * np.array([1, .85, .55], np.float32) * 0.6 * cv_
    img = camz(img, 1.0 + 0.06 * u / d, 540, 960)
    calm(img, 'ولم يكن له كفوًا', 540, 520, 112, IVc, u, 0.05, d, 0.2, 700); calm(img, 'أحد', 540, 1360, 300, GOLDc, u, 1.4, d, 0.7, 900); return img
# ---- the oath
def dome_shot(u, d, total_u=None):
    img = sky(u + 30, k=0.8); moon(img, 860, 640, 60, 0.8); p = dome_plate(); z = 1.25 + 0.12 * u / 3.5
    p2 = cv2.resize(p, None, fx=z, fy=z); over(img, p2, 540 - p2.shape[1] / 2, 1500 - p2.shape[0] * 0.62 - 40 * u)
    yy = np.linspace(0, 1, H)[:, None]; fog = np.clip((yy - 0.5) / 0.12, 0, 1) ** 1.1; img = img * (1 - fog[..., None]) + fog[..., None] * np.array([0.015, 0.03, 0.03], np.float32)
    img += radial(540, 1200, 600, 300)[..., None] * np.array([1, .7, .35], np.float32) * 0.08; dust(img, u + 30, 0.4)
    return camz(img, 1.0 + 0.03 * u, 540, 960)
def o1(u, d):   # قال الرسول: والذي نفسي بيده
    img = dome_shot(u, d); calm(img, 'قال الرسول ﷺ'.replace(' ﷺ', ''), 540, 300, 90, IVc, u, 0.05, 0.95, 0.1, 600)
    calm(img, 'والذي نفسي بيده', 540, 380, 104, GOLDc, u, 1.05, d + 0.5, 0.5, 900); return img
def hold(u, d): return o1(u + 3.0, 3.0) * (1 - 0.35 * ease(seg(u, 0, d)))
def o2(u, d):   # لقد سأل الله باسمه الأعظم
    img = bgplate('sujud', 1.1, 0, 0, 0.45); rk = ease(seg(u, 0.9, 1.6)); rays(img, 0.4 + 0.8 * rk, u)
    figure(img, 'sujud', 1.25, 560, 1900, 1.0, 0.9 + 0.3 * rk); dust(img, u + 40, 1.0); img = camz(img, 1.0 + 0.05 * u / d, 540, 1300)
    calm(img, 'لقد سأل الله', 540, 330, 110, IVc, u, 0.05, d, 0.2, 700); calm(img, 'باسمه', 540, 470, 110, IVc, u, 0.9, d, 0.2, 700)
    stamp(img, 'الأعظم', 540, 680, 210, GOLDc, u, 1.25, d); return img
def o3(u, d):   # الذي إذا سُئل به أعطى
    img = bgplate('dua', 1.12, 0, -60, 0.7); rk = ease(seg(u, 1.0, 1.6)); rays(img, 0.5 + 0.9 * rk, u)
    figure(img, 'dua', 1.08, 560, 2280, 1.0, 1.0 + 0.3 * rk); dust(img, u + 50, 1.0 + rk); img = camz(img, 1.02 + 0.05 * u / d, 540, 1000)
    calm(img, 'الذي إذا سُئل به', 540, 320, 100, IVc, u, 0.05, d, 0.2, 700); calm(img, 'أعطى', 540, 560, 230, GOLDc, u, 1.2, d, 0.7, 900); return img
def o4(u, d):   # وإذا دُعي به أجاب
    img = bgplate('close', 1.1, 0, -40, 0.6); rk = ease(seg(u, 0.9, 1.6)); rays(img, 0.6 + 0.9 * rk, u)
    figure(img, 'close', 1.0 + 0.04 * u / d, 560, 2480, 1.0, 1.0 + 0.25 * rk); dust(img, u + 60, 1.2)
    img = camz(img, 1.0 + 0.05 * u / d, 540, 1000)
    calm(img, 'وإذا دُعي به', 540, 300, 100, IVc, u, 0.05, d, 0.2, 700); stamp(img, 'أجاب', 540, 520, 240, GOLDc, u, 1.0, d)
    img += ease(seg(u, d - 0.25, d)) ** 2 * np.array([1.0, 0.9, 0.65], np.float32) * 0.7; return img
# ---- call to share
R2 = np.random.default_rng(9); ORB = np.stack([R2.uniform(0, 6.28, 40), R2.uniform(0.5, 1.2, 40), R2.uniform(6, 16, 40), R2.uniform(0, 0.8, 40)], 1)
def orbs(img, u, k):
    lay = np.zeros((H, W), np.float32)
    for a, sp, r, dl in ORB:
        q = max(0.0, u - dl) * sp; x = 540 + math.cos(a) * q * 520; y = 1150 + math.sin(a) * q * 700
        if q > 0: cv2.circle(lay, (int(x), int(y)), int(r), 1.0, -1, cv2.LINE_AA)
    lay = cv2.GaussianBlur(lay, (0, 0), 3) + cv2.GaussianBlur(lay, (0, 0), 16) * 2; img += lay[..., None] * np.array([1, .8, .45], np.float32) * 0.6 * k
def c1(u, d):   # الدالّ على الخير كفاعله
    img = sky(u + 70, k=0.5); img += radial(540, 1250, 520, 520)[..., None] * np.array([0.1, 0.5, 0.35], np.float32) * 0.35
    figure(img, 'stand', 0.85, 540, 2150, 1.0, 0.9); img = camz(img, 1.0 + 0.04 * u / d, 540, 1100)
    calm(img, 'الدالّ على الخير', 540, 330, 130, IVc, u, 0.05, d, 0.3, 800); calm(img, 'كفاعله', 540, 520, 210, GOLDc, u, 1.2, d, 0.6, 900); return img
def c2(u, d):   # فأرسل المقطع لأهلك وأصدقائك
    img = sky(u + 72, k=0.5); figure(img, 'stand', 0.85, 540, 2150, 1.0, 0.9 + 0.3 * seg(u, 0.4, 1)); orbs(img, u, 1.0)
    img = camz(img, 1.04 + 0.04 * u / d, 540, 1100)
    calm(img, 'فأرسل المقطع', 540, 330, 118, GOLDc, u, 0.05, d, 0.5, 900); calm(img, 'لأهلك وأصدقائك', 540, 520, 110, IVc, u, 1.0, d, 0.2, 700); return img
def c3(u, d):   # ممكن ربّي يستجيب دعاءهم بسببك ويحظيك بالأجر
    img = sky(u + 75, k=0.7); orbs(img, u + 2.5, 0.8); img = camz(img, 1.02 + 0.05 * u / d, 540, 960)
    calm(img, 'ممكن ربّي يستجيب', 540, 700, 110, IVc, u, 0.05, 2.45, 0.2, 700); calm(img, 'دعاءهم بسببك', 540, 900, 118, GOLDc, u, 0.95, 2.45, 0.5, 900)
    calm(img, 'ويحظيك', 540, 820, 120, IVc, u, 2.55, d + 0.3, 0.2, 700); calm(img, 'بالأجر', 540, 1050, 260, GOLDc, u, 2.75, d + 0.3, 0.7, 900); return img
def endc(u, d):
    img = sky(u + 80, k=0.5); img += radial(540, 900, 500, 500)[..., None] * np.array([0.1, 0.45, 0.32], np.float32) * 0.4
    lg = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (360, 360), interpolation=cv2.INTER_AREA)
    k = ease(seg(u, 0, 0.6)); over(img, lg, 360, 560 + 20 * (1 - k), k)
    calm(img, 'نور وسكينة', 540, 1050, 110, GOLDc, u, 0.2, d + 1, 0.3, 800)
    calm(img, 'رواه أبو داود والترمذي وابن ماجه — صحيح', 540, 1190, 44, IVc, u, 0.4, d + 1, 0, 400)
    from PIL import Image, ImageDraw, ImageFont
    f = ImageFont.truetype(A + 'fonts/CormorantGaramond[wght].ttf', 58); im = Image.new('RGBA', (600, 100), (0, 0, 0, 0)); ImageDraw.Draw(im).text((300, 50), '@noor.wasakina', font=f, fill=IVc + (255,), anchor='mm')
    over(img, np.asarray(im, np.float32) / 255, 240, 1270, ease(seg(u, 0.6, 1.0))); return camz(img, 1.0 + 0.03 * u / d, 540, 960)
EDL = [(0.0, 1.45, 'h1'), (1.45, 4.95, 'h2'),
       (15.6, 17.45, 'd1'), (17.45, 19.95, 'd2'), (19.95, 21.95, 'd3'), (21.95, 23.45, 'd4'), (23.45, 25.95, 'd5'), (25.95, 28.45, 'd6'),
       (28.45, 31.45, 'o1'), (None, 0.55, 'hold'), (31.45, 33.95, 'o2'), (33.95, 36.45, 'o3'), (36.45, 39.1, 'o4'),
       (7.0, 9.45, 'c1'), (9.45, 11.95, 'c2'), (11.95, 15.55, 'c3'), (None, 2.6, 'endc')]
SH = dict(h1=h1, h2=h2, d1=d1, d2=d2, d3=d3, d4=d4, d5=d5, d6=d6, o1=o1, hold=hold, o2=o2, o3=o3, o4=o4, c1=c1, c2=c2, c3=c3, endc=endc)
# snap source cut points to the quietest 20 ms within ±0.2 s
import soundfile as _sf
_x, _sr = _sf.read(D + '/aud.wav'); _h = _sr // 50
def snap(t):
    best, bt = 9, t
    for k in range(-10, 11):
        c = t + k * 0.02; i = int(c * _sr); e = float(np.sqrt((_x[max(0, i - _h // 2):i + _h // 2] ** 2).mean()))
        if e < best: best, bt = e, c
    return round(bt, 3)
EDL = [((snap(a) if a > 0.1 else a), snap(b), n) if a is not None else (a, b, n) for a, b, n in EDL]
t = 0; SEGS = []
for a, b, n in EDL:
    dd = (b - a) if a is not None else b; SEGS.append((t, t + dd, a, n)); t += dd
DUR = t; LOGO = None
def frame(fo):
    global LOGO
    tt = fo / FPS; s = [x for x in SEGS if x[0] <= tt < x[1]]; s = s[0] if s else SEGS[-1]; a, b, src, n = s
    img = SH[n](tt - a, b - a)
    img = np.clip(img, 0, 4); img = SG.halation(SG.bloom(img, 0.85, 18, 0.12), 0.8, 14, 0.12); img = SG.vignette(img, 0.5)
    if LOGO is None: LOGO = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (140, 140), interpolation=cv2.INTER_AREA)
    if n != 'endc': over(img, LOGO, W - 246, 108, 0.85 * seg(tt, 0, 0.5))
    bw = int(W * tt / DUR); img[150:156, :bw] = img[150:156, :bw] * 0.2 + np.array([0.93, 0.75, 0.41]) * 0.8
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
        while len(ims) % 10: ims.append(np.zeros_like(ims[0]))
        cv2.imwrite(D + '/stills.jpg', np.vstack([np.hstack(ims[i:i + 10]) for i in range(0, len(ims), 10)])[..., ::-1])
    elif sys.argv[1] == 'info': print(DUR, int(DUR * FPS), [(round(a, 2), n, src) for a, b, src, n in SEGS])
    elif sys.argv[1] == 'part': encode(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
