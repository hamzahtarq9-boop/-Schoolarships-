#!/usr/bin/env python3
# P33 — عام جديد بالصلاة. Midnight navy/charcoal + gold; dawn amber only at «بالصلاة».
import sys, math, functools, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, '/tmp/claude-0/s/165850043902/scratchpad/p31')
import comp31 as C
from comp31 import W, H, FPS, seg, ease, eout, back, over, shadow_of, word, camz, GOLDc, IVc, SG, A
D = '/tmp/claude-0/s/165850043902/scratchpad/p33'
NAVY = np.array([0.012, 0.018, 0.035], np.float32)
def radial(cx, cy, rx, ry, sc=4):
    yy, xx = np.mgrid[0:H:sc, 0:W:sc].astype(np.float32); return cv2.resize(np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)), (W, H))
def night(t, glow=(540, 800), k=1.0):
    img = np.empty((H, W, 3), np.float32); img[:] = NAVY; img += radial(*glow, 560, 700)[..., None] * np.array([0.25, 0.3, 0.45], np.float32) * 0.18 * k
    return img
@functools.lru_cache(maxsize=96)
def spk(fi):
    fi = min(fi, 599); a = cv2.imread(f'{D}/fr/{max(1, fi + 1):04d}.png', -1)
    if a is None: a = np.zeros((1280, 720, 4), np.uint8)
    a = a.astype(np.float32) / 255; rgb = a[..., :3][..., ::-1]; g = rgb.mean(2, keepdims=True)
    rgb = np.clip((g - 0.04) * 1.2, 0, 1) * np.array([1.05, 1.0, 0.92], np.float32)   # warm monochrome
    xs = np.arange(720); al = cv2.GaussianBlur(a[..., 3], (0, 0), 1.0) * (np.clip((1010 - np.arange(1280)) / 160, 0, 1) * np.clip(np.arange(1280) / 45, 0, 1))[:, None] * (np.clip(xs / 12, 0, 1) * np.clip((719 - xs) / 12, 0, 1))[None, :]
    return np.dstack([rgb, al])
@functools.lru_cache(maxsize=1)
def cx_track():
    import glob, os
    n = 630; xs = np.full(n, np.nan)
    for i in range(n):
        f = f'{D}/fr/{i + 1:04d}.png'
        if not os.path.exists(f): continue
        al = cv2.imread(f, -1)[150:500:4, ::4, 3].astype(np.float32); c = al.sum(0)
        if c.sum() > 0: xs[i] = (c * np.arange(0, 720, 4)).sum() / c.sum()
    ok = ~np.isnan(xs); xs = np.interp(np.arange(n), np.where(ok)[0], xs[ok]) if ok.any() else np.full(n, 360.0)
    k = np.ones(11) / 11; return np.convolve(np.pad(xs, 5, mode='edge'), k, 'valid')
def head_cx_f(fi): return float(cx_track()[min(max(fi, 0), 599)])
def speaker(img, fi, scale, sy, rng=None, alpha=1.0, light=1.0):
    a = spk(fi); a = cv2.resize(a, (int(720 * scale), int(1280 * scale)), interpolation=cv2.INTER_LINEAR)
    if light != 1.0: a = a.copy(); a[..., :3] = np.clip(a[..., :3] * light, 0, 1)
    wv = 720 * scale; sx = 540 - head_cx_f(fi) * scale; sx = min(max(sx, W - wv), 0) if wv >= W else sx; over(img, shadow_of(a, 26, 0.5), sx + 14, sy + 18, alpha); over(img, a, sx, sy, alpha)
@functools.lru_cache(maxsize=4)
def plate(n):
    a = cv2.imread(f'{D}/plates/{n}.png', -1).astype(np.float32) / 255; a = np.dstack([a[..., :3][..., ::-1], a[..., 3]])
    ys, xs = np.where(a[..., 3] > 0.02); return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def hand_sprite(length, width):
    h = np.zeros((length * 2, width * 6, 4), np.float32); cx = width * 3
    pts = np.array([[cx - width // 2, length], [cx + width // 2, length], [cx + 2, int(length * 0.08)], [cx - 2, int(length * 0.08)]], np.int32)
    m = np.zeros(h.shape[:2], np.float32); cv2.fillPoly(m, [pts], 1.0, cv2.LINE_AA); cv2.rectangle(m, (cx - width // 2, length), (cx + width // 2, int(length * 1.15)), 1.0, -1)
    g = np.linspace(1.15, 0.75, h.shape[1])[None, :]; h[..., :3] = np.array([0.95, 0.72, 0.36], np.float32) * g[..., None]; h[..., 3] = m; return h
HAND_M, HAND_H = hand_sprite(360, 16), hand_sprite(240, 26)
def rot_about(sprite, deg):
    h, w = sprite.shape[:2]; M = cv2.getRotationMatrix2D((w / 2, h / 2), -deg, 1.0); return cv2.warpAffine(sprite, M, (w, h), flags=cv2.INTER_LINEAR)
def clock(img, cx, cy, size, minutes, alpha=1.0):
    f = plate('clock_face'); f = cv2.resize(f, (size, size), interpolation=cv2.INTER_AREA); over(img, shadow_of(f, 30, 0.6), cx - size / 2 + 20, cy - size / 2 + 30, alpha); over(img, f, cx - size / 2, cy - size / 2, alpha)
    s = size / 1000
    for spr, ang in ((HAND_H, (11 + minutes / 60) * 30), (HAND_M, minutes * 6)):
        r = rot_about(cv2.resize(spr, None, fx=s * 1.25, fy=s * 1.25), ang); over(img, shadow_of(r, 6, 0.6), cx - r.shape[1] / 2 + 6, cy - r.shape[0] / 2 + 10, alpha); over(img, r, cx - r.shape[1] / 2, cy - r.shape[0] / 2, alpha)
    d = np.zeros((H, W), np.float32); cv2.circle(d, (int(cx), int(cy)), int(18 * s * 1.25), 1, -1, cv2.LINE_AA); img[:] = img * (1 - d[..., None] * alpha) + d[..., None] * np.array([0.95, 0.72, 0.36]) * alpha
@functools.lru_cache(maxsize=2)
def cal_page(year):
    p = plate('cal26' if year == 26 else 'cal27').copy(); h, w = p.shape[:2]
    im = Image.fromarray((np.clip(p, 0, 1) * 255).astype(np.uint8), 'RGBA'); dr = ImageDraw.Draw(im)
    def ar(s, size, wght, col, y):
        f = C.F(size, wght); l, t, r, b = f.getbbox(s, direction='rtl', language='ar'); dr.text((w / 2 - (r - l) / 2 - l, y - (b - t) / 2 - t), s, font=f, fill=col, direction='rtl', language='ar')
    ar('كانون الأول' if year == 26 else 'كانون الثاني', int(h * 0.07), 600, (245, 236, 220, 255), h * 0.085)
    ar('2026' if year == 26 else '2027', int(h * 0.26), 900, (40, 32, 30, 255) if year == 26 else (190, 140, 60, 255), h * 0.48)
    ar('31' if year == 26 else '1', int(h * 0.12), 800, (120, 20, 24, 255) if year == 26 else (60, 50, 45, 255), h * 0.78)
    return np.asarray(im, np.float32) / 255
# ---------------- shots
def s1(u, d, fi):   # قبل نهاية عام — midnight clock behind him
    img = night(u, (540, 760)); mins = 57.6 + math.floor(u * 1.0) * 0.4 + 0.4 * eout(min(1, (u % 1.0) / 0.12))
    clock(img, 540, 760, 1000, mins, ease(seg(u, 0, 0.35)))
    speaker(img, fi, 1.5, 330 + 20 * u / d, (0, 72)); img = camz(img, 1.0 + 0.05 * u / d, 540, 900)
    word(img, 'قبل', 540, 300, 100, IVc, u, 0.25, d, 500, 'rise')
    word(img, 'نهاية', 540, 1500, 230, GOLDc, u, 0.85, d, 900, 'pop', glow=0.45)
    word(img, 'عام', 540, 1690, 120, IVc, u, 1.55, d, 600, 'rise')
    return img
def s2(u, d, fi):   # وابتداء عام جديد — the 2026 page is torn away, 2027 beneath
    img = night(u, (540, 900), 1.3); k = seg(u, 0, d); z = 1.0 + 0.06 * k
    p27, p26 = cal_page(27), cal_page(26); sc = 900 / p27.shape[1]; a27 = cv2.resize(p27, None, fx=sc, fy=sc); a26 = cv2.resize(p26, None, fx=sc, fy=sc)
    x0, y0 = 540 - a27.shape[1] / 2, 960 - a27.shape[0] / 2 + 40
    tear = seg(u, 1.2, 2.1); rev = ease(seg(u, 1.3, 1.9))
    img += radial(540, 960, 520, 620)[..., None] * np.array([1, .78, .42], np.float32) * 0.22 * rev
    over(img, shadow_of(a27, 26, 0.7), x0 + 20, y0 + 30); over(img, a27, x0, y0)
    if tear < 1:
        ang = -55 * tear ** 1.6; drop = 1400 * tear ** 2.2; dx = -220 * tear
        r = cv2.warpAffine(a26, cv2.getRotationMatrix2D((60, 30), ang, 1.0), (a26.shape[1] + 400, a26.shape[0] + 400), flags=cv2.INTER_LINEAR)
        if tear > 0: r = cv2.blur(r, (1, 1 + int(30 * tear)))
        over(img, shadow_of(r, 20, 0.6 * (1 - tear)), x0 + dx + 24, y0 + drop + 34); over(img, r, x0 + dx, y0 + drop)
    img = camz(img, z, 540, 960)
    word(img, 'وابتداء', 540, 300, 110, IVc, u, 0.08, d, 600, 'rise')
    word(img, 'عامٍ جديد', 540, 1720, 190, GOLDc, u, 1.25, d, 900, 'pop', glow=0.5)
    return img
R = np.random.default_rng(33); DUST = np.stack([R.uniform(0, W, 80), R.uniform(0, H, 80), R.uniform(1.5, 4, 80), R.uniform(0.2, 1, 80)], 1)
def dust(img, t, k=1.0, col=(1.0, 0.9, 0.7)):
    lay = np.zeros((H, W), np.float32)
    for x, y, r, sp in DUST: cv2.circle(lay, (int((x + 20 * t * sp) % W), int((y - 40 * t * sp) % H)), int(r), sp, -1, cv2.LINE_AA)
    img += cv2.GaussianBlur(lay, (0, 0), 1.3)[..., None] * np.array(col, np.float32) * 0.45 * k
@functools.lru_cache(maxsize=1)
def rug():
    r = cv2.imread(D + '/plates/rug.png').astype(np.float32)[..., ::-1] / 255; r = r[690:1300, 40:1040]
    return cv2.resize(r, (W, int(W * r.shape[0] / r.shape[1])))
def s3(u, d, fi):   # من كان لا يصلّي العام الماضي — an empty prayer rug in the dark
    img = night(u); rr = rug(); z = 1.25 + 0.12 * u / d; r2 = cv2.resize(rr, None, fx=z, fy=z)
    y0 = 980 - r2.shape[0] / 2; x0 = 540 - r2.shape[1] / 2; ys, xs = max(0, int(-y0)), max(0, int(-x0))
    tgt = img[max(0, int(y0)):int(y0) + r2.shape[0], max(0, int(x0)):int(x0) + r2.shape[1]]; tgt[:] = r2[ys:ys + tgt.shape[0], xs:xs + tgt.shape[1]]
    dim = 1 - 0.55 * ease(seg(u, 1.0, d)); img *= dim
    yy = np.linspace(0, 1, H)[:, None, None]; img *= np.clip(1.25 - np.abs(yy - 0.52) * 2.2, 0, 1)
    dust(img, u, 0.7); img = camz(img, 1.0 + 0.03 * u / d, 540, 960)
    word(img, 'من كان', 540, 330, 100, IVc, u, 0.05, d, 600, 'rise')
    word(img, 'لا يصلّي', 540, 1520, 200, (150, 150, 160), u, 0.6, d, 900, 'rise', glow=0.0)
    word(img, 'العام الماضي', 540, 1780, 110, IVc, u, 1.75, d, 600, 'rise')
    return img
@functools.lru_cache(maxsize=160)
def broll(fi):
    f = cv2.imread(f'{D}/clean/{min(max(fi + 1, 151), 478):04d}.png')
    f = cv2.resize(f, (1080, 1920), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)[..., ::-1] / 255
    g = f.mean(2, keepdims=True); f = g + (f - g) * 0.4; return np.clip((f - 0.02) * 1.3, 0, 1) * np.array([0.92, 0.95, 1.08], np.float32)
def s4(u, d, fi):   # آنَ لك أن تدرك معنى الحياة — the mosque, light finds the worshipper
    img = camz(broll(fi).copy(), 1.05 + 0.08 * u / d, 540, 1100); lk = ease(seg(u, 1.6, 2.6))
    img += radial(540, 1150, 420, 520)[..., None] * np.array([1, .78, .45], np.float32) * 0.22 * lk; dust(img, u + 3, 0.6 + lk)
    word(img, 'آنَ لك أن تدرك', 540, 330, 110, IVc, u, 0.05, d, 600, 'rise')
    word(img, 'معنى الحياة', 540, 530, 160, GOLDc, u, 1.75, d, 900, 'rise', glow=0.5)
    return img
@functools.lru_cache(maxsize=1)
def hourglass():
    p = plate('hourglass').copy(); lum = p[..., :3].mean(2, keepdims=True); p[..., :3] = np.where(lum > 0.75, p[..., :3] * 0.45, p[..., :3]); return p
def sand_glass(u, d):
    hg = hourglass().copy(); h, w = hg.shape[:2]; k = 0.25 + 0.7 * seg(u, 0, d)    # fraction of sand already fallen
    m = np.zeros((h, w), np.float32); cx = w // 2; bw = int(w * 0.31); topc, botc = int(h * 0.335), int(h * 0.665); bh = int(h * 0.15)
    cv2.ellipse(m, (cx, topc), (bw, bh + 40), 0, 0, 360, 1, -1); m[:int(topc - (bh + 40) + (1 - (1 - k)) * 2 * (bh + 40) * 0.85)] = 0
    mb = np.zeros((h, w), np.float32); cv2.ellipse(mb, (cx, botc), (bw, bh + 40), 0, 0, 360, 1, -1)
    lvl = int(botc + (bh + 40) - k * 1.6 * (bh + 40)); mound = np.zeros((h, w), np.float32); cv2.ellipse(mound, (cx, lvl), (bw, int(bh * 0.5)), 0, 180, 360, 1, -1); mound[lvl:] = 1
    mb *= mound; cv2.line(m, (cx, int(h * 0.5) - 8), (cx, lvl), 1, 4)
    sand = cv2.GaussianBlur(np.clip(m + mb, 0, 1), (0, 0), 1.5); grain = np.random.default_rng(int(u * 30)).random((h, w)).astype(np.float32)
    col = np.array([0.85, 0.6, 0.3], np.float32) * (0.75 + 0.25 * grain[..., None]) * (0.7 + 0.3 * np.linspace(1.2, 0.6, h)[:, None, None])
    hg[..., :3] = hg[..., :3] * (1 - sand[..., None] * 0.9) + col * sand[..., None] * 0.9; hg[..., 3] = np.maximum(hg[..., 3], sand); return hg
def s5(u, d, fi):   # وآنَ لك أن تدرك معنى الدنيا — the sand is running out
    img = night(u, (540, 980), 1.2); img += radial(540, 1000, 450, 600)[..., None] * np.array([1, .75, .4], np.float32) * 0.1
    hg = sand_glass(u, d); sc = 1150 / hg.shape[0]; hg = cv2.resize(hg, None, fx=sc, fy=sc)
    over(img, shadow_of(hg, 30, 0.7), 540 - hg.shape[1] / 2 + 24, 1010 - hg.shape[0] / 2 + 36); over(img, hg, 540 - hg.shape[1] / 2, 1010 - hg.shape[0] / 2)
    dust(img, u + 7, 0.5); img = camz(img, 1.0 + 0.07 * u / d, 540, 1000)
    word(img, 'وآنَ لك أن تدرك', 540, 300, 100, IVc, u, 0.05, d, 600, 'rise')
    word(img, 'معنى الدنيا', 540, 1730, 170, GOLDc, u, 1.75, d, 900, 'rise', glow=0.45)
    return img
def hold(u, d, fi):  # a breath of silence before the most important line
    return s5(u + SEGS[4][1] - SEGS[4][0], SEGS[4][1] - SEGS[4][0], fi) * (1 - ease(seg(u, 0, d)))
def dawn(u, k):
    yy = np.linspace(0, 1, H)[:, None, None]; top = np.array([0.02, 0.03, 0.07], np.float32); hor = np.array([0.95, 0.55, 0.22], np.float32)
    g = np.clip((yy - 0.35) / 0.5, 0, 1) ** 1.6; img = (top * (1 - g) + hor * g * (0.35 + 0.65 * k)).astype(np.float32) * np.ones((1, W, 1), np.float32)
    img += radial(540, 1700 - 200 * k, 380, 300)[..., None] * np.array([1, .7, .35], np.float32) * (0.4 + 0.6 * k)
    sil = np.zeros((H, W), np.float32); cv2.rectangle(sil, (0, 1640), (W, H), 1, -1)
    for x, h_ in ((160, 380), (900, 300)): cv2.rectangle(sil, (x - 22, 1640 - h_), (x + 22, 1640), 1, -1); cv2.circle(sil, (x, 1640 - h_), 30, 1, -1)
    cv2.ellipse(sil, (540, 1640), (230, 200), 0, 180, 360, 1, -1)
    img = img * (1 - sil[..., None] * 0.92); return img
def s6(u, d, fi):   # ولتبدأ عامًا جديدًا بالصلاة — dawn rises behind him
    k = ease(seg(u, 0, d)); img = dawn(u, 0.3 + 0.7 * k)
    speaker(img, fi, 1.5, 330 + 15 * u / d, (478, 560), light=1.0 + 0.15 * k); dust(img, u + 11, 0.6, (1, .8, .55)); img = camz(img, 1.0 + 0.05 * u / d, 540, 900)
    word(img, 'ولتبدأ عامًا جديدًا', 540, 1440, 100, IVc, u, 0.05, d, 700, 'rise')
    word(img, 'بالصلاة', 540, 1680, 210, (255, 196, 110), u, 1.75, d, 900, 'pop', glow=0.6)
    return img
def s7(u, d, fi):   # بالاصطلاح مع الله — only him
    img = dawn(u + 3, 1.0) * 0.8; speaker(img, fi, 1.75, 180 + 20 * u / d, (560, 618), light=1.1); img = camz(img, 1.0 + 0.06 * u / d, 540, 800)
    word(img, 'بالاصطلاح', 540, 1500, 110, IVc, u, 0.05, d + 0.2, 700, 'rise')
    word(img, 'مع الله', 540, 1730, 200, GOLDc, u, 0.7, d + 0.2, 900, 'rise', glow=0.6)
    img += ease(seg(u, d - 0.2, d)) ** 2 * np.array([1, .85, .6], np.float32) * 0.8; return img
@functools.lru_cache(maxsize=1)
def sujud():
    a = cv2.imread(D + '/../p32/cut/sujud.png', -1).astype(np.float32) / 255; a = np.dstack([a[..., :3][..., ::-1], a[..., 3]]); ys, xs = np.where(a[..., 3] > 0.05)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def endc(u, d, fi):
    img = dawn(u + 4, 1.0); sj = sujud(); sc = 760 / sj.shape[1]; sj = cv2.resize(sj, None, fx=sc, fy=sc); sj2 = sj.copy(); sj2[..., :3] *= np.array([0.25, 0.18, 0.14], np.float32) + 0.2 * sj[..., :3]
    over(img, sj2, 540 - sj.shape[1] / 2, 1660 - sj.shape[0], ease(seg(u, 0, 0.5)))
    lg = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (260, 260), interpolation=cv2.INTER_AREA)
    over(img, lg, 410, 300, ease(seg(u, 0.2, 0.7)))
    word(img, 'ابدأ 2027 بسجدة', 540, 720, 120, GOLDc, u, 0.3, d + 1, 900, 'rise', glow=0.4)
    word(img, 'نور وسكينة', 540, 880, 80, IVc, u, 0.6, d + 1, 600, 'rise')
    f = ImageFont.truetype(A + 'fonts/CormorantGaramond[wght].ttf', 56); im = Image.new('RGBA', (600, 100), (0, 0, 0, 0)); ImageDraw.Draw(im).text((300, 50), '@noor.wasakina', font=f, fill=IVc + (255,), anchor='mm')
    over(img, np.asarray(im, np.float32) / 255, 240, 960, ease(seg(u, 0.8, 1.2))); return camz(img, 1.0 + 0.03 * u / d, 540, 960)
import soundfile as _sf
_x, _sr = _sf.read(D + '/aud.wav'); _h = _sr // 50
def snap(t):
    best, bt = 9, t
    for k in range(-10, 11):
        c = t + k * 0.02; i = int(c * _sr); e = float(np.sqrt((_x[max(0, i - _h // 2):i + _h // 2] ** 2).mean()))
        if e < best: best, bt = e, c
    return round(bt, 3)
EDL = [(0.0, 2.45, 's1'), (2.45, 4.75, 's2'), (4.75, 8.2, 's3'), (8.2, 12.45, 's4'), (12.45, 15.95, 's5'), (None, 0.55, 'hold'),
       (15.95, 18.95, 's6'), (18.95, 20.7, 's7'), (None, 2.8, 'endc')]
EDL = [((snap(a) if a > 0.1 else a), (snap(b) if b < 20.6 else b), n) if a is not None else (a, b, n) for a, b, n in EDL]
SH = dict(s1=s1, s2=s2, s3=s3, s4=s4, s5=s5, hold=hold, s6=s6, s7=s7, endc=endc)
t = 0; SEGS = []
for a, b, n in EDL:
    dd = (b - a) if a is not None else b; SEGS.append((t, t + dd, a, n)); t += dd
DUR = t; LOGO = None
def frame(fo):
    global LOGO
    tt = fo / FPS; s = [x for x in SEGS if x[0] <= tt < x[1]]; s = s[0] if s else SEGS[-1]; a, b, src, n = s; u = tt - a
    fi = int(round((src + u) * FPS)) if src is not None else 0; img = SH[n](u, b - a, fi)
    if u < 0.07 and a > 0: img = img + 0.1 * (1 - u / 0.07)
    img = np.clip(img, 0, 4); img = SG.halation(SG.bloom(img, 0.85, 18, 0.12), 0.8, 14, 0.12); img = SG.vignette(img, 0.55)
    if LOGO is None: LOGO = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (140, 140), interpolation=cv2.INTER_AREA)
    if n != 'endc': over(img, LOGO, W - 246, 108, 0.85 * seg(tt, 0, 0.5))
    bw = int(W * tt / DUR); img[150:156, :bw] = img[150:156, :bw] * 0.2 + np.array([0.93, 0.75, 0.41]) * 0.8
    return (np.clip(SG.grain(img, fo, 0.02), 0, 1) * 255 + .5).astype(np.uint8)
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
    elif sys.argv[1] == 'info': print(DUR, [(round(a, 2), n, src) for a, b, src, n in SEGS])
    elif sys.argv[1] == 'part': encode(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
