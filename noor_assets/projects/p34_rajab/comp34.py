#!/usr/bin/env python3
# P34 — ليلة رأس السنة · ليلة جمعة · رجب. Voice: original (Noureddine Iouiri). Visuals: ours.
import sys, math, functools, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, '/tmp/claude-0/s/165850043902/scratchpad/p31'); sys.path.insert(0, '/tmp/claude-0/s/165850043902/scratchpad/p32')
_argv = sys.argv; sys.argv = ['x', 'none']
import comp31 as C, comp32 as Q
sys.argv = _argv
from comp31 import W, H, FPS, seg, ease, eout, back, over, shadow_of, word, camz, GOLDc, IVc, SG, A
D = '/tmp/claude-0/s/165850043902/scratchpad/p34'; P33 = '/tmp/claude-0/s/165850043902/scratchpad/p33'; CH = '/home/user/-Schoolarships-/noor_assets/character/'
radial, figure, rays, dust, sky, moon = Q.radial, Q.figure, Q.rays, Q.dust, Q.sky, Q.moon
RED = (226, 60, 66)
TEXTQ = []   # text is queued and composited AFTER the grade (3d-compositing-color-grade rule)
def word(img, *a, **k): TEXTQ.append((C.word, a, k))
def stamp(img, *a, **k): TEXTQ.append((Q.stamp, a, k))
import comp31b; _quran = comp31b.quran
def _q(img, *a, **k): TEXTQ.append((_quran, a, k))
comp31b.quran = _q
# ---------------- fireworks (particle bursts with gravity, trails and glow)
PAL = [(1.0, 0.25, 0.3), (1.0, 0.78, 0.35), (1.0, 0.45, 0.8), (1.0, 0.95, 0.8), (0.95, 0.3, 0.2)]
def bursts(seed, n, area, t0=0.0, t1=60.0):
    r = np.random.default_rng(seed); out = []
    for i in range(n):
        out.append((r.uniform(t0, t1), r.uniform(*area[0]), r.uniform(*area[1]), r.uniform(160, 330), PAL[r.integers(len(PAL))], int(r.integers(50, 90)), r.integers(1 << 30)))
    return out
@functools.lru_cache(maxsize=64)
def _dirs(n, s):
    r = np.random.default_rng(s); a = r.uniform(0, 2 * np.pi, n); sp = r.uniform(0.55, 1.0, n); return np.cos(a) * sp, np.sin(a) * sp
def fireworks(t, B, scale=1.0, k=1.0, shape=(H, W)):
    lay = np.zeros((shape[0] // 2, shape[1] // 2, 3), np.float32)
    for (ts, x, y, R, col, n, s) in B:
        u = t - ts
        if u < -0.6 or u > 2.2: continue
        if u < 0:  # rising rocket
            yy = y + (-u) * 900; cv2.circle(lay, (int(x / 2), int(yy / 2)), 2, (1.0, 0.85, 0.6), -1, cv2.LINE_AA); continue
        dx, dy = _dirs(n, s); e = 1 - math.exp(-u * 3.2); rr = R * scale * e; fade = max(0, 1 - u / 2.0) ** 1.4
        for k2 in range(n):
            px, py = x + dx[k2] * rr, y + dy[k2] * rr + 110 * u * u
            qx, qy = x + dx[k2] * rr * 0.82, y + dy[k2] * rr * 0.82 + 110 * (u * 0.9) ** 2
            cv2.line(lay, (int(qx / 2), int(qy / 2)), (int(px / 2), int(py / 2)), tuple(c * fade for c in col), 2, cv2.LINE_AA)
        if u < 0.15: cv2.circle(lay, (int(x / 2), int(y / 2)), int(14 * (1 - u / 0.15)), (0.6, 0.5, 0.4), -1, cv2.LINE_AA)
    glow = cv2.GaussianBlur(lay, (0, 0), 6) * 1.6 + cv2.GaussianBlur(lay, (0, 0), 22) * 1.2
    return cv2.resize(lay + glow, (shape[1], shape[0])) * k
# ---------------- city skyline
@functools.lru_cache(maxsize=4)
def skyline(seed, base, h0, h1, dark):
    r = np.random.default_rng(seed); m = np.zeros((H, W), np.float32); win = np.zeros((H, W), np.float32); x = -20
    while x < W + 20:
        w = int(r.uniform(60, 150)); h = int(r.uniform(h0, h1)); top = base - h; cv2.rectangle(m, (x, top), (x + w, H), 1, -1)
        if r.random() < 0.15: cv2.rectangle(m, (x + w // 2 - 10, top - 160), (x + w // 2 + 10, top), 1, -1); cv2.circle(m, (x + w // 2, top - 165), 16, 1, -1)
        if r.random() < 0.12: cv2.ellipse(m, (x + w // 2, top), (w // 2 - 4, w // 2 - 8), 0, 180, 360, 1, -1)
        for wy in range(top + 18, H, 34):
            for wx in range(x + 10, x + w - 14, 26):
                if r.random() < 0.28: cv2.rectangle(win, (wx, wy), (wx + 9, wy + 14), r.uniform(0.4, 1), -1)
        x += w + int(r.uniform(-10, 8))
    return m, win * m, dark
def city(img, t, k=1.0, red=0.0):
    for seed, base, h0, h1, dark, par in ((5, 1500, 140, 420, 0.05, 6), (6, 1640, 120, 380, 0.025, 14)):
        m, win, dk = skyline(seed, base, h0, h1, dark); sh = int(t * par)
        m = np.roll(m, -sh, 1); win = np.roll(win, -sh, 1)
        img[:] = img * (1 - m[..., None]) + m[..., None] * np.array([dk, dk * 1.1, dk * 1.6], np.float32)
        img += win[..., None] * np.array([1.0, 0.72, 0.38], np.float32) * 0.55 * k
    img += radial(540, 1500, 700, 260)[..., None] * np.array([1, 0.35 + 0.3 * (1 - red), 0.25], np.float32) * 0.18 * k
def night_sky(t, k=1.0):
    img = sky(t, k=0.55); img *= 0.9; img += radial(540, 1450, 800, 520)[..., None] * np.array([0.35, 0.18, 0.4], np.float32) * 0.25 * k; return img
B_MAIN = bursts(1, 70, ((120, 960), (250, 900)))
B_RED = [(ts, x, y, R * 1.2, (1.0, 0.2, 0.22) if i % 2 else (1.0, 0.5, 0.2), n, s) for i, (ts, x, y, R, col, n, s) in enumerate(bursts(2, 90, ((60, 1020), (200, 1100))))]
# ---------------- room plates with fireworks through the window
WIN = {'stand': (650, 960), 'sujud': (600, 980), 'close': (760, 1150), 'dua': (700, 1000)}
@functools.lru_cache(maxsize=4)
def room_mask(n):
    im = cv2.imread(CH + n + '.jpg'); b, g, r = [im[..., i].astype(int) for i in range(3)]; v = im.max(2)
    m = ((b > r + 20) & (v > 45)).astype(np.float32); x0, y1 = WIN[n]; m[:, :x0] = 0; m[y1:] = 0
    cut = cv2.imread(f'/tmp/claude-0/s/165850043902/scratchpad/p32/cut/{n}.png', -1) if n != 'dua' else None
    if cut is not None: m *= (1 - cut[..., 3] / 255.0)
    return cv2.GaussianBlur(m, (0, 0), 2)
@functools.lru_cache(maxsize=4)
def room(n):
    return cv2.imread(CH + n + '.jpg').astype(np.float32)[..., ::-1] / 255
def room_shot(n, t, z, cy, B, fk=1.0):
    img = room(n).copy(); m = room_mask(n); fw = fireworks(t, B, 0.6)
    img += fw * m[..., None] * 1.3 * fk
    flash = float(np.clip(fw.mean() * 9, 0, 0.6)); img += radial(900, 500, 500, 700)[..., None] * np.array([1, .45, .5], np.float32) * 0.15 * flash * fk
    dust(img, t, 0.6); return camz(img, z, 540, cy)
B_WIN = bursts(3, 60, ((700, 1060), (80, 760)))
# ---------------- calendar
@functools.lru_cache(maxsize=3)
def cal(kind):
    p = cv2.imread(f'{P33}/plates/{"cal26" if kind == 0 else "cal27"}.png', -1).astype(np.float32) / 255; p = np.dstack([p[..., :3][..., ::-1], p[..., 3]])
    ys, xs = np.where(p[..., 3] > 0.02); p = p[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy(); h, w = p.shape[:2]
    im = Image.fromarray((np.clip(p, 0, 1) * 255).astype(np.uint8), 'RGBA'); dr = ImageDraw.Draw(im)
    def ar(s, size, wght, col, y):
        f = C.F(size, wght); l, t, r, b = f.getbbox(s, direction='rtl', language='ar'); dr.text((w / 2 - (r - l) / 2 - l, y - (b - t) / 2 - t), s, font=f, fill=col, direction='rtl', language='ar')
    if kind == 0: ar('ديسمبر 2026', int(h * 0.07), 600, (245, 236, 220, 255), h * 0.085); ar('31', int(h * 0.4), 900, (40, 32, 30, 255), h * 0.5)
    else: ar('ليلة الجمعة', int(h * 0.07), 700, (40, 30, 20, 255), h * 0.085); ar('رجب', int(h * 0.3), 900, (150, 20, 30, 255), h * 0.47); ar('شهر حرام', int(h * 0.09), 700, (150, 110, 40, 255), h * 0.78)
    return np.asarray(im, np.float32) / 255
# ---------------- globe
@functools.lru_cache(maxsize=1)
def globe():
    a = cv2.imread(D + '/plates/globe.png', -1).astype(np.float32) / 255; return np.dstack([a[..., :3][..., ::-1] * 1.4, a[..., 3]])
GR = np.random.default_rng(8); GPTS = [(GR.uniform(0, 2 * np.pi), GR.uniform(0, 0.92) ** 0.6, GR.uniform(0, 2.8)) for _ in range(90)]
# ---------------- coins
CR = np.random.default_rng(12); COINS = np.stack([CR.uniform(-160, 160, 40), CR.uniform(0, 1.2, 40), CR.uniform(-1, 1, 40), CR.uniform(18, 34, 40), CR.uniform(0, 6.28, 40)], 1)
def coins(img, u, cx, cy, k):
    for x, dl, vx, r, ph in COINS:
        q = u - dl
        if q < 0: continue
        px = cx + x + vx * 120 * q; py = cy + 40 + 260 * q * q * 2.2; sq = abs(math.cos(q * 6 + ph))
        if py > H + 50: continue
        col = (0.95, 0.72, 0.3) if sq > 0.4 else (0.7, 0.5, 0.2); a = max(0, 1 - q / 1.8) * k
        m = np.zeros((int(r * 2 + 6), int(r * 2 + 6)), np.float32); cv2.ellipse(m, (int(r + 3), int(r + 3)), (int(r), max(2, int(r * sq))), 0, 0, 360, 1, -1, cv2.LINE_AA)
        spr = np.dstack([np.ones_like(m)[..., None] * np.array(col, np.float32), m]); over(img, spr, px - r, py - r, a)
# ---------------- shards
SR_ = np.random.default_rng(21); SH_ = [(SR_.uniform(0, 2 * np.pi), SR_.uniform(300, 1100), SR_.uniform(10, 40), SR_.uniform(0, 6.28)) for _ in range(70)]
def shards(img, u, cx, cy, k):
    lay = np.zeros((H, W), np.float32)
    for a, sp, sz, ph in SH_:
        x = cx + math.cos(a) * sp * u; y = cy + math.sin(a) * sp * u + 500 * u * u; rot = ph + u * 8
        pts = np.array([[x + math.cos(rot + i * 2.1) * sz * (1 + 0.5 * (i % 2)), y + math.sin(rot + i * 2.1) * sz] for i in range(3)], np.int32)
        cv2.fillPoly(lay, [pts], 1.0, cv2.LINE_AA)
    lay = lay * max(0, 1 - u / 1.6) * k; img += (lay[..., None] * np.array([0.75, 0.85, 1.0]) + cv2.GaussianBlur(lay, (0, 0), 8)[..., None] * np.array([0.5, 0.6, 1.0]) * 0.8).astype(np.float32)
# ---------------- crowd of party lights rushing past
LR = np.random.default_rng(31); LIGHTS = np.stack([LR.uniform(0, W, 120), LR.uniform(0, H, 120), LR.uniform(8, 40, 120), LR.uniform(0.5, 1.5, 120), LR.integers(0, 5, 120)], 1)
def party(img, u, k=1.0, dirn=1):
    lay = np.zeros((H // 2, W // 2, 3), np.float32)
    for x, y, r, sp, ci in LIGHTS:
        xx = (x + dirn * u * 700 * sp) % (W + 200) - 100; c = PAL[int(ci)]
        cv2.line(lay, (int(xx / 2), int(y / 2)), (int((xx - dirn * 60 * sp) / 2), int(y / 2)), c, max(1, int(r / 4)), cv2.LINE_AA)
    img += cv2.resize(cv2.GaussianBlur(lay, (0, 0), 7), (W, H)) * 0.9 * k
@functools.lru_cache(maxsize=1)
def facade():
    img = np.zeros((H, W, 3), np.float32); img[:] = np.array([0.05, 0.045, 0.06]); r = np.random.default_rng(4)
    for y in range(60, H, 300):
        for x in (80, 420, 760):
            lit = r.random() < 0.5; cv2.rectangle(img, (x, y), (x + 240, y + 190), (0.9, 0.62, 0.3) if lit else (0.02, 0.025, 0.04), -1)
            cv2.rectangle(img, (x - 14, y + 190), (x + 254, y + 206), (0.12, 0.1, 0.1), -1); cv2.rectangle(img, (x, y), (x + 240, y + 190), (0.1, 0.08, 0.07), 6)
    tex = Q.starfield()[1]; img *= (0.75 + 0.5 * tex[..., None]); return img
OBJ = [(0.2, 520, 1, 70), (0.6, 600, -1, 50), (1.0, 480, 1, 60), (1.5, 560, -1, 80), (2.1, 500, 1, 55), (2.7, 620, -1, 65)]
def dawn(u, k):
    yy = np.linspace(0, 1, H)[:, None, None]; top = np.array([0.02, 0.03, 0.07], np.float32); hor = np.array([0.95, 0.55, 0.22], np.float32)
    g = np.clip((yy - 0.35) / 0.5, 0, 1) ** 1.6; img = (top * (1 - g) + hor * g * (0.35 + 0.65 * k)).astype(np.float32) * np.ones((1, W, 1), np.float32)
    img += radial(540, 1650 - 120 * k, 300, 220)[..., None] * np.array([1, .7, .35], np.float32) * (0.4 + 0.6 * k); return img
# ======================= shots (u = seconds into shot, d = shot length, t = absolute time)
def A1(u, d, t):   # ليلة راس السنة في شهر حرام
    img = night_sky(t, 1.3) * 1.3; img += fireworks(t, B_MAIN, 1.3, 1.4); city(img, t, 1.3)
    cv2.rectangle(img, (0, 1730), (W, H), (0.035, 0.03, 0.04), -1); cv2.rectangle(img, (0, 1722), (W, 1738), (0.16, 0.12, 0.1), -1)
    figure(img, 'stand', 0.62, 540, 1745, 1.0, 0.8); img = camz(img, 1.0 + 0.05 * u / d, 540, 1100)
    word(img, 'ليلة راس السنة', 540, 330, 110, IVc, u, 0.3, 1.45, 800, 'rise')
    word(img, 'في شهر حرام', 540, 330, 130, GOLDc, u, 1.5, d, 900, 'pop', glow=0.4); return img
def A2(u, d, t):   # في ليلة جمعة… وده صعب — the page flips
    img = night_sky(t, 0.7); img += fireworks(t, B_MAIN, 0.8, 0.5); flip = ease(seg(u, 0.45, 0.95))
    a, b = cal(0), cal(1); sc = 600 / a.shape[1]; a = cv2.resize(a, None, fx=sc, fy=sc); b = cv2.resize(b, None, fx=sc, fy=sc); x0, y0 = 540 - a.shape[1] / 2, 1060 - a.shape[0] / 2
    over(img, shadow_of(b, 26, 0.7), x0 + 20, y0 + 30); over(img, b, x0, y0)
    if flip < 1:   # page lifts up and over the top (squash in y around the rings)
        hh = max(2, int(a.shape[0] * abs(math.cos(flip * math.pi)))); pg = cv2.resize(a if flip < 0.5 else a[::-1] * np.array([0.7, 0.7, 0.7, 1], np.float32), (a.shape[1], hh))
        yy = y0 if flip < 0.5 else y0 - hh; over(img, pg, x0, yy, 1.0 - ease(seg(flip, 0.6, 1.0)))
    img = camz(img, 1.0 + 0.06 * u / d, 540, 1000)
    word(img, 'في ليلة جمعة', 540, 330, 130, GOLDc, u, 0.35, d, 900, 'pop', glow=0.4)
    word(img, 'وده صعب', 540, 1760, 110, IVc, u, 1.25, d, 700, 'rise'); return img
def B(u, d, t):   # وشهر رجب ده مميز
    img = night_sky(t, 0.7); b = cal(1); sc = (600 + 70 * u / d) / b.shape[1]; b = cv2.resize(b, None, fx=sc, fy=sc)
    img += radial(540, 1000, 500, 600)[..., None] * np.array([1, .75, .4], np.float32) * 0.2
    over(img, shadow_of(b, 26, 0.7), 540 - b.shape[1] / 2 + 20, 1000 - b.shape[0] / 2 + 30); over(img, b, 540 - b.shape[1] / 2, 1000 - b.shape[0] / 2); dust(img, t, 0.8)
    word(img, 'وشهر رجب', 540, 330, 120, IVc, u, 0.05, d, 700, 'rise'); word(img, 'مميّز', 540, 1760, 170, GOLDc, u, 0.9, d, 900, 'pop', glow=0.5); return img
def Cc(u, d, t):  # وانت عارف الموضوع ده، خلّي بالك
    img = room_shot('close', t, 1.0 + 0.06 * u / d, 900, B_WIN)
    word(img, 'وانت عارف الموضوع ده', 540, 1450, 90, IVc, u, 0.05, 1.0, 600, 'rise'); word(img, 'خلّي بالك', 540, 1500, 170, GOLDc, u, 1.05, d, 900, 'pop', glow=0.4); return img
def Dg(u, d, t):   # الله سبحانه وتعالى يُعصى في كل العالم، مش في حتة واحدة
    img = sky(t, k=0.7); g = globe(); z = 1.0 + 0.12 * u / d; g2 = cv2.resize(g, None, fx=z, fy=z); cx, cy = 540, 1000
    img += radial(cx, cy, 520, 520)[..., None] * np.array([0.2, 0.35, 0.8], np.float32) * 0.25; over(img, g2, cx - g2.shape[1] / 2, cy - g2.shape[0] / 2)
    rad = 0.36 * g2.shape[0]; lay = np.zeros((H, W), np.float32); spread = seg(u, 1.0, d)
    for a, rr, dl in GPTS:
        if spread * 2.8 > dl: cv2.circle(lay, (int(cx + math.cos(a) * rr * rad), int(cy + math.sin(a) * rr * rad)), 5, 1, -1, cv2.LINE_AA)
    img += (cv2.GaussianBlur(lay, (0, 0), 3) * 1.5 + cv2.GaussianBlur(lay, (0, 0), 14) * 2)[..., None] * np.array([1, 0.15, 0.2], np.float32)
    img = camz(img, 1.0 + 0.04 * u / d, 540, 1000)
    word(img, 'الله سبحانه وتعالى', 540, 330, 100, IVc, u, 0.05, 1.0, 700, 'rise'); word(img, 'يُعصى', 540, 330, 200, RED, u, 1.05, 2.9, 900, 'pop', glow=0.4)
    word(img, 'في كل العالم', 540, 1720, 140, GOLDc, u, 1.6, d, 900, 'rise', glow=0.3); return img
def E(u, d, t):    # قال رسول الله ﷺ: «العبادة في الهرج كهجرة إليّ» — رواه مسلم
    img = sky(t, k=0.8); img = camz(img, 1.0 + 0.04 * u / d, 540, 900)
    Q.quran = None
    from comp31b import quran
    quran(img, 'قال رسول الله ﷺ', 540, 420, 70, IVc, u, 0.05, d, glow=0.1)
    quran(img, 'العِبَادَةُ', 540, 700, 190, GOLDc, u, 0.4, d, glow=0.6); quran(img, 'فِي الهَرْجِ', 540, 960, 170, IVc, u, 2.0, d, glow=0.4)
    quran(img, 'كَهِجْرَةٍ إِلَيَّ', 540, 1220, 170, GOLDc, u, 3.3, d, glow=0.6); quran(img, 'رواه مسلم', 540, 1450, 56, IVc, u, 3.9, d, glow=0)
    return img
def F_(u, d, t):  # إنك بتهاجر للنبي لما تعمل عبادة أو لما تسيب
    img = Q.bgplate('dua', 1.12, 0, -60, 0.7); rk = ease(seg(u, 0.5, 1.5)); rays(img, 0.4 + 0.8 * rk, t)
    figure(img, 'dua', 1.08, 560, 2280, 1.0, 1.0 + 0.25 * rk); dust(img, t, 1.0); img = camz(img, 1.02 + 0.05 * u / d, 540, 1000)
    word(img, 'إنك بتهاجر', 540, 300, 110, IVc, u, 0.05, d, 700, 'rise'); word(img, 'للنبي ﷺ'.replace(' ﷺ', ''), 540, 500, 160, GOLDc, u, 0.5, 1.9, 900, 'pop', glow=0.5)
    word(img, 'لما تعمل عبادة', 540, 500, 120, GOLDc, u, 2.0, d, 800, 'rise', glow=0.3); return img
def G(u, d, t):    # وترك الحرام أصلًا عبادة
    img = dawn(t, 0.5 + 0.4 * u / d); yy = np.linspace(0, 1, H)[:, None]
    road = np.zeros((H, W), np.float32); cv2.fillPoly(road, [np.array([[500, 1240], [580, 1240], [1000, H], [80, H]], np.int32)], 1.0); gr = (yy > 0.645).astype(np.float32)
    img = img * (1 - gr[..., None] * 0.9) + gr[..., None] * np.array([0.03, 0.025, 0.03], np.float32); img += road[..., None] * np.array([0.12, 0.08, 0.06], np.float32)
    figure(img, 'stand', 0.35, 540, 1500 - 40 * u / d, 1.0, 0.35); img = camz(img, 1.0 + 0.06 * u / d, 540, 1300)
    word(img, 'وترك الحرام', 540, 330, 130, IVc, u, 0.05, d, 800, 'rise'); word(img, 'أصلًا عبادة', 540, 500, 170, GOLDc, u, 0.9, d, 900, 'pop', glow=0.5); return img
def Hh(u, d, t):   # إن العبد ليُحرم الرزق بالذنب يصيبه — ده ذنب
    img = Q.bgplate('dua', 1.12, 0, -60, 0.45); figure(img, 'dua', 1.08, 560, 2280, 1.0, 0.8); coins(img, u, 560, 1190, 1.0)
    img = camz(img, 1.04 + 0.05 * u / d, 560, 1150)
    word(img, 'إن العبد', 540, 300, 100, IVc, u, 0.05, 0.95, 600, 'rise'); word(img, 'ليُحرم الرزق', 540, 300, 150, GOLDc, u, 1.0, 1.95, 900, 'pop', glow=0.4)
    word(img, 'بالذنب يصيبه', 540, 300, 115, RED, u, 2.0, 2.95, 900, 'rise'); word(img, 'ده ذنب', 540, 300, 150, RED, u, 3.0, d, 900, 'pop'); return img
def I_(u, d, t):   # ومش أي ذنب، تبقاش ماشي وسط في معصية ربنا
    img = night_sky(t, 0.6) * 0.6; img += fireworks(t, B_RED, 1.0, 0.7); party(img, u, 1.0); figure(img, 'stand', 0.9, 540, 2100, 1.0, 0.75); party(img, u + 3, 0.5, -1)
    img = camz(img, 1.0 + 0.05 * u / d, 540, 1200)
    word(img, 'ومش أي ذنب', 540, 300, 120, IVc, u, 0.05, 0.95, 800, 'rise'); word(img, 'تبقاش ماشي وسط', 540, 300, 110, IVc, u, 1.0, 1.9, 700, 'rise')
    word(img, 'في معصية ربنا', 540, 300, 120, RED, u, 1.95, d, 900, 'pop'); return img
def J(u, d, t):    # بلاش… بلاش بالله عليك
    img = Q.bgplate('close', 1.1, 0, -40, 0.4); img += radial(900, 700, 500, 800)[..., None] * np.array([1, 0.15, 0.2], np.float32) * (0.18 + 0.06 * math.sin(t * 9))
    figure(img, 'close', 1.0 + 0.04 * u / d, 560, 2330, 1.0, 0.9); img = camz(img, 1.0 + 0.05 * u / d, 540, 1000)
    word(img, 'بلاش', 540, 330, 210, RED, u, 0.05, 1.0, 900, 'pop', glow=0.3); word(img, 'بلاش بالله عليك', 540, 330, 120, IVc, u, 1.05, 1.95, 800, 'rise')
    word(img, 'بلاش تضيّع نفسك', 540, 330, 120, GOLDc, u, 2.0, d, 800, 'rise'); return img
def K(u, d, t):    # اسمع اللي بقولك عليه: الليلة دي مالكش دعوة بيها
    img = room_shot('stand', t, 1.05 + 0.06 * u / d, 1000, B_WIN)
    word(img, 'اسمع اللي بقولك عليه', 540, 1420, 80, IVc, u, 0.05, 1.45, 700, 'rise'); word(img, 'الليلة دي', 540, 1420, 110, IVc, u, 1.5, d, 700, 'rise')
    word(img, 'مالكش دعوة بيها', 540, 1590, 115, GOLDc, u, 2.5, d, 900, 'pop', glow=0.4); return img
def L_(u, d, t):   # كل المصايب والبلاوي اللي بتحصل دي
    img = night_sky(t, 1.2); img += fireworks(t, B_RED, 1.3, 1.6); city(img, t, 1.4, 1.0)
    sm = Q.radial(540, 1350, 700, 400) * (0.5 + 0.5 * math.sin(t * 2)); img = img * (1 - sm[..., None] * 0.2) + sm[..., None] * np.array([0.25, 0.05, 0.06], np.float32) * 0.3
    sh = int(math.sin(t * 50) * 6); img = np.roll(img, sh, 1); img = camz(img, 1.04 + 0.05 * u / d, 540, 1100)
    word(img, 'كل المصايب', 540, 330, 130, RED, u, 0.05, d, 900, 'pop'); word(img, 'والبلاوي', 540, 520, 130, IVc, u, 0.7, d, 800, 'rise'); return img
def M(u, d, t):    # ولا ترمي حاجات من الشباك… عشان ممكن تنزل على دماغ حد
    img = facade().copy(); img = camz(img, 1.0, 540, 960 - 60 * u)
    for (dl, x, s, sz) in OBJ:
        q = u - dl
        if q < 0: continue
        y = 300 + 600 * q * q; r_ = q * 4 * s; pts = cv2.boxPoints(((x + 60 * s * q, y), (sz, sz * 0.7), math.degrees(r_))).astype(np.int32)
        cv2.fillPoly(img, [pts], (0.35, 0.25, 0.18), cv2.LINE_AA); cv2.polylines(img, [pts], True, (0.6, 0.45, 0.3), 2, cv2.LINE_AA)
    img += fireworks(t, B_MAIN, 0.7, 0.35)
    word(img, 'ولا ترمي حاجات', 540, 1450, 120, IVc, u, 0.05, 1.45, 800, 'rise'); word(img, 'من الشبّاك', 540, 1620, 150, RED, u, 0.8, 1.95, 900, 'pop')
    word(img, 'عشان ممكن تنزل على دماغ حد', 540, 1500, 64, IVc, u, 2.5, d, 700, 'rise'); return img
def N_(u, d, t):   # ولا تكسر عربية… يعني بلاش… بلاش الأذى
    img = night_sky(t, 1.0); img += fireworks(t, B_RED, 1.0, 0.8); city(img, t, 1.2, 1.0); shards(img, max(0, u - 0.2), 540, 1150, 1.0)
    img += (seg(u, 0.2, 0.24) * (1 - seg(u, 0.24, 0.5))) * 0.4; img = camz(img, 1.0 + 0.05 * u / d, 540, 1100)
    word(img, 'ولا تكسر عربية', 540, 330, 130, IVc, u, 0.05, 1.45, 800, 'pop'); word(img, 'يعني بلاش', 540, 330, 120, IVc, u, 1.5, 2.95, 700, 'rise')
    word(img, 'بلاش الأذى', 540, 330, 170, RED, u, 3.0, d, 900, 'pop', glow=0.3); return img
def O(u, d, t):    # ما تعملش كده الليلة
    img = room_shot('close', t + 5, 1.04 + 0.05 * u / d, 900, B_WIN, 0.7)
    word(img, 'ما تعملش كده', 540, 1450, 120, IVc, u, 0.05, d, 800, 'rise'); word(img, 'الليلة', 540, 1620, 170, GOLDc, u, 0.8, d, 900, 'pop', glow=0.4); return img
def P_(u, d, t):   # ودي ليلة اعبد فيها ربنا سبحانه وتعالى
    img = room_shot('stand', t + 9, 1.0 + 0.08 * u / d, 1100, B_WIN); rays(img, 0.3, t)
    word(img, 'ودي ليلة', 540, 1420, 110, IVc, u, 0.05, 0.95, 700, 'rise'); word(img, 'اعبد فيها ربنا', 540, 1560, 150, GOLDc, u, 1.0, d, 900, 'pop', glow=0.5); return img
def Qq(u, d, t):   # واسمع مني، ده كلام النبي ﷺ
    img = room_shot('sujud', t, 1.0 + 0.06 * u / d, 1100, B_WIN); rays(img, 0.4, t)
    word(img, 'واسمع منّي', 540, 1500, 110, IVc, u, 0.05, 0.95, 700, 'rise'); word(img, 'ده كلام النبي ﷺ'.replace(' ﷺ', ''), 540, 1620, 150, GOLDc, u, 1.0, d, 900, 'pop', glow=0.5); return img
def R(u, d, t):    # لما الدنيا كلها تبوظ كده
    img = night_sky(t, 1.2); img += fireworks(t, B_RED, 1.3, 1.6); city(img, t, 1.4, 1.0); img = camz(img, 1.1 - 0.08 * u / d, 540, 1100)
    word(img, 'لما الدنيا كلها', 540, 330, 120, IVc, u, 0.05, d, 800, 'rise'); word(img, 'تبوظ كده', 540, 500, 160, RED, u, 0.6, d, 900, 'pop'); return img
def S(u, d, t):    # تبقى إنت مميّز عند ربنا سبحانه وتعالى
    img = room('dua').copy() * 0.95; rk = ease(seg(u, 0.4, 1.4)); rays(img, 0.5 + 0.9 * rk, t); dust(img, t, 1.0 + rk); img = camz(img, 1.1 + 0.12 * ease(u / d), 560, 1300)
    word(img, 'تبقى إنت', 540, 300, 110, IVc, u, 0.05, d, 700, 'rise'); stamp(img, 'مميّز', 540, 480, 230, GOLDc, u, 0.55, d)
    word(img, 'عند ربنا', 540, 1700, 140, IVc, u, 1.1, d, 800, 'rise', glow=0.3); return img
def END(u, d, t):
    img = dawn(0, 0.55) * 0.9; img += fireworks(t, B_MAIN, 0.6, 0.25); figure(img, 'sujud', 0.62, 560, 1800, 1.0, 0.7)
    lg = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (300, 300), interpolation=cv2.INTER_AREA)
    over(img, lg, 390, 520, ease(seg(u, 0, 0.5))); word(img, 'خلّيك مميّز الليلة', 540, 960, 110, GOLDc, u, 0.2, d + 1, 900, 'rise', glow=0.4)
    word(img, 'نور وسكينة', 540, 1110, 80, IVc, u, 0.5, d + 1, 600, 'rise')
    f = ImageFont.truetype(A + 'fonts/CormorantGaramond[wght].ttf', 56); im = Image.new('RGBA', (600, 100), (0, 0, 0, 0)); ImageDraw.Draw(im).text((300, 50), '@noor.wasakina', font=f, fill=IVc + (255,), anchor='mm')
    over(img, np.asarray(im, np.float32) / 255, 240, 1190, ease(seg(u, 0.7, 1.1))); return camz(img, 1.0 + 0.03 * u / d, 540, 960)
TL = [(0.0, 'A1'), (2.4, 'A2'), (4.9, 'B'), (7.0, 'Cc'), (9.0, 'Dg'), (13.0, 'E'), (18.0, 'F_'), (22.0, 'G'), (24.0, 'Hh'), (28.0, 'I_'), (31.0, 'J'),
      (34.0, 'K'), (37.5, 'L_'), (40.0, 'M'), (44.0, 'N_'), (48.0, 'O'), (50.0, 'P_'), (52.5, 'Qq'), (55.5, 'R'), (57.0, 'S'), (59.53, 'END')]
DUR = 62.0; SEGS = [(a, (TL[i + 1][0] if i + 1 < len(TL) else DUR), n) for i, (a, n) in enumerate(TL)]
LOGO = None
def frame(fo):
    global LOGO
    t = fo / FPS; a, b, n = [s for s in SEGS if s[0] <= t < s[1]][0] if t < DUR else SEGS[-1]; u = t - a
    TEXTQ.clear(); img = globals()[n](u, b - a, t)
    if u < 0.06 and a > 0: img = img + 0.12 * (1 - u / 0.06)
    img = np.clip(img, 0, 4); img = SG.halation(SG.bloom(img, 0.8, 18, 0.14), 0.75, 14, 0.14); img = SG.vignette(SG.split_tone(img), 0.5)
    for f, a_, k_ in TEXTQ: f(img, *a_, **k_)
    if LOGO is None: LOGO = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (140, 140), interpolation=cv2.INTER_AREA)
    if n != 'END': over(img, LOGO, W - 246, 108, 0.85 * seg(t, 0, 0.5))
    bw = int(W * t / DUR); img[150:156, :bw] = img[150:156, :bw] * 0.2 + np.array([0.93, 0.75, 0.41]) * 0.8
    return (np.clip(SG.grain(img, fo, 0.02), 0, 1) * 255 + .5).astype(np.uint8)
def encode(a, b, path):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', path], stdin=subprocess.PIPE)
    for fi in range(a, b): p.stdin.write(frame(fi).tobytes())
    p.stdin.close(); p.wait()
if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        ts = [float(x) for x in sys.argv[2].split(',')]; ims = [cv2.resize(frame(int(x * FPS)), (216, 384)) for x in ts]
        for im, x in zip(ims, ts): cv2.putText(im, f'{x:.1f}', (6, 22), 0, 0.7, (255, 255, 0), 2)
        while len(ims) % 10: ims.append(np.zeros_like(ims[0]))
        cv2.imwrite(D + '/stills.jpg', np.vstack([np.hstack(ims[i:i + 10]) for i in range(0, len(ims), 10)])[..., ::-1])
    elif sys.argv[1] == 'part': encode(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
