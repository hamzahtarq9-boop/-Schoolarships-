#!/usr/bin/env python3
# P31 full cut. Shot 1 from comp31.py; shots 2-11 procedural props (candle, frame, cake, smoke, sky, earth, mountain) + speaker cut-outs.
import sys, math, functools, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
import comp31 as C
from comp31 import W, H, FPS, seg, ease, eout, back, over, shadow_of, word, spk, background, camz, txt, GOLDc, IVc, REDc, SG, A
RED_ACC = (196, 28, 36)
# EDL: (out_start, src_in, src_out, shot)
EDL = [(0.0, 0.0, 6.55, 's1'), (None, 71.80, 74.22, 's2'), (None, 75.65, 78.44, 's3'), (None, 79.20, 81.68, 's4'),
       (None, 82.70, 84.74, 's5'), (None, 85.05, 86.26, 's6'), (None, 86.70, 88.90, 's7'), (None, None, 0.8, 'gap'),
       (None, 99.95, 105.75, 's8'), (None, 108.05, 112.32, 's9'), (None, 113.40, 115.48, 's10'), (None, 116.75, 119.60, 's11'), (None, None, 2.2, 'end')]
t = 0.0; SEGS = []
for o, a, b, n in EDL:
    d = (b - a) if a is not None else b; SEGS.append((t, t + d, a, n)); t += d
DUR = t; MUSIC_END = [s for s in SEGS if s[3] == 's7'][0][1]
# ---------------- type
@functools.lru_cache(maxsize=64)
def qtxt(s, size, col):
    f = ImageFont.truetype(A + 'fonts/Amiri-Bold.ttf', size, layout_engine=ImageFont.Layout.RAQM)
    l, tt, r, b = f.getbbox(s, direction='rtl', language='ar'); pad = size // 2
    im = Image.new('RGBA', (r - l + 2 * pad, b - tt + 2 * pad), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((pad - l, pad - tt), s, font=f, fill=col + (255,), direction='rtl', language='ar')
    return np.asarray(im, np.float32) / 255
def quran(img, s, cx, cy, size, col, u, t0, t1, glow=0.3):
    """Quran line: calm fade + slight rise, no pop (heavy lines stay calm)."""
    if u < t0 or u > t1 + 0.4: return
    a = ease(seg(u, t0, t0 + 0.5)) * (1 - ease(seg(u, t1, t1 + 0.4))); im = qtxt(s, size, col); dy = 18 * (1 - ease(seg(u, t0, t0 + 0.8)))
    if glow: g = im.copy(); g[..., 3] = cv2.GaussianBlur(g[..., 3], (0, 0), 14) * glow; over(img, g, cx - g.shape[1] / 2, cy - g.shape[0] / 2 + dy, a)
    sh = shadow_of(im, 8, 0.7); over(img, sh, cx - sh.shape[1] / 2 + 4, cy - sh.shape[0] / 2 + dy + 8, a)
    over(img, im, cx - im.shape[1] / 2, cy - im.shape[0] / 2 + dy, a)
# ---------------- props (procedural)
def radial(cx, cy, rx, ry, sc=4):
    yy, xx = np.mgrid[0:H:sc, 0:W:sc].astype(np.float32)
    g = np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)); return cv2.resize(g, (W, H))
def flame(img, x, y, s, k, u, seed=0):
    """teardrop flame at wick (x,y), size s, intensity k in 0..1"""
    if k <= 0.01: return
    fl = 1 + 0.08 * math.sin(u * 23 + seed) + 0.05 * math.sin(u * 37 + seed * 2); hh = int(s * 2.6 * k * fl); ww = int(s * 0.55 * k)
    x0, y0 = int(x - 3 * s), int(y - 4 * s); x1, y1 = int(x + 3 * s), int(y + s)
    if x1 <= 0 or y1 <= 0 or x0 >= W or y0 >= H: return
    m = np.zeros((y1 - y0, x1 - x0), np.float32); cxl, cyl = int(x - x0 + math.sin(u * 9 + seed) * s * 0.06), int(y - x0 * 0 - y0)
    cv2.ellipse(m, (cxl, cyl - hh // 2), (max(1, ww), max(1, hh // 2)), 0, 0, 360, 1.0, -1, cv2.LINE_AA)
    m = cv2.GaussianBlur(m, (0, 0), max(1, s * 0.12)); core = cv2.GaussianBlur((m > 0.6).astype(np.float32), (0, 0), max(1, s * 0.1))
    halo = np.zeros_like(m); cv2.circle(halo, (cxl, cyl - hh // 2), int(s * 1.6), 1, -1); halo = cv2.GaussianBlur(halo, (0, 0), s * 0.9) * 0.35
    col = m[..., None] * np.array([1.0, 0.62, 0.22]) + core[..., None] * np.array([0.5, 0.5, 0.4]) + halo[..., None] * np.array([1.0, 0.55, 0.2])
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    img[ya:yb, xa:xb] += col[ya - y0:yb - y0, xa - x0:xb - x0] * k
def candle_body(img, x, ytop, w, h, lit=0.0):
    x0, x1 = int(x - w / 2), int(x + w / 2); ys = slice(max(0, int(ytop)), min(H, int(ytop + h)))
    xs = np.linspace(-1, 1, x1 - x0); shade = (0.35 + 0.65 * np.clip(1 - xs ** 2, 0, 1) ** 0.6)[None, :, None]
    base = np.array([0.80, 0.74, 0.62], np.float32) * (0.25 + 0.75 * lit); img[ys, max(0, x0):min(W, x1)] = (base * shade)[:, :min(W, x1) - max(0, x0)]
    cv2.line(img, (int(x), int(ytop)), (int(x), int(ytop - w * 0.25)), (0.05, 0.04, 0.03), max(2, int(w * 0.06)))
def light_wash(img, cx, cy, r, k, col=(1.0, 0.6, 0.25)):
    img += radial(cx, cy, r, r * 1.1)[..., None] * np.array(col, np.float32) * k
@functools.lru_cache(maxsize=1)
def portrait_frame():
    """ornate gold frame with a faceless silhouette of a father (face never shown)"""
    fw, fh = 640, 820; im = np.zeros((fh, fw, 4), np.float32)
    im[..., :3] = np.array([0.12, 0.10, 0.09]); im[..., 3] = 1
    yy, xx = np.mgrid[0:fh, 0:fw]; inner = (xx > 70) & (xx < fw - 70) & (yy > 70) & (yy < fh - 70)
    bgc = np.array([0.30, 0.26, 0.21]) * (0.6 + 0.4 * np.exp(-(((xx - fw / 2) / 260.) ** 2 + ((yy - fh * 0.4) / 300.) ** 2)))[..., None]
    im[..., :3] = np.where(inner[..., None], bgc, im[..., :3])
    sil = np.zeros((fh, fw), np.float32); cv2.ellipse(sil, (fw // 2, 330), (95, 120), 0, 0, 360, 1, -1, cv2.LINE_AA)
    cv2.ellipse(sil, (fw // 2, fh - 70), (230, 260), 0, 180, 360, 1, -1, cv2.LINE_AA); cv2.rectangle(sil, (fw // 2 - 45, 420), (fw // 2 + 45, 520), 1, -1)
    sil = cv2.GaussianBlur(sil, (0, 0), 2) * inner; im[..., :3] = im[..., :3] * (1 - sil[..., None]) + np.array([0.05, 0.045, 0.04]) * sil[..., None]
    gold = np.array([0.80, 0.60, 0.30])
    for i, (m, k) in enumerate([(0, 0.55), (14, 1.0), (30, 0.7), (46, 1.1), (60, 0.6)]):
        band = ((xx >= m) & (xx < fw - m) & (yy >= m) & (yy < fh - m)) & ~((xx >= m + 12) & (xx < fw - m - 12) & (yy >= m + 12) & (yy < fh - m - 12))
        lightdir = 0.75 + 0.35 * ((fw - xx) / fw - yy / fh)
        im[..., :3] = np.where(band[..., None], gold * k * lightdir[..., None], im[..., :3])
    return im
@functools.lru_cache(maxsize=1)
def splat():
    rng = np.random.default_rng(4); m = np.zeros((900, 900), np.float32)
    cv2.circle(m, (450, 380), 120, 1, -1)
    for _ in range(70):
        a = rng.uniform(0, 6.28); d = rng.uniform(80, 420); r = rng.uniform(4, 40) * (1 - d / 520)
        cv2.circle(m, (int(450 + math.cos(a) * d), int(380 + math.sin(a) * d * 0.9)), max(2, int(r)), 1, -1)
        cv2.line(m, (450, 380), (int(450 + math.cos(a) * d * 0.7), int(380 + math.sin(a) * d * 0.6)), 1, max(1, int(r * 0.5)))
    for k in range(9): x = rng.uniform(300, 600); cv2.line(m, (int(x), 450), (int(x), int(450 + rng.uniform(120, 380))), 1, int(rng.uniform(5, 14)))
    m = cv2.GaussianBlur(m, (0, 0), 3); m = np.clip((m - 0.4) * 6, 0, 1)
    rgb = np.ones((900, 900, 3), np.float32) * np.array([0.30, 0.012, 0.02]); return np.dstack([rgb, m])
@functools.lru_cache(maxsize=4)
def fbm(w, h, seed, octaves=5):
    rng = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1.0
    for o in range(octaves):
        s = 2 ** (o + 2); n = rng.random((h // (w // s) + 2, s + 2)).astype(np.float32)
        out += cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC) * amp; amp *= 0.5
    out -= out.min(); return out / out.max()
def smoke_layer(u, rise=1.0, seed=7):
    n = fbm(540, 1920, seed); n2 = fbm(540, 1920, seed + 1)
    sh = int(u * 260 * rise) % 1920; a = np.roll(n, -sh, 0); b = np.roll(n2, -int(sh * 0.6), 0)
    s = np.clip((a * 0.6 + b * 0.4 - 0.45) * 2.2, 0, 1); return cv2.resize(s, (W, H))
@functools.lru_cache(maxsize=1)
def sky_tex():
    n = fbm(540, 1100, 21, 6); n2 = fbm(540, 1100, 22, 6); c = np.clip(n * 0.7 + n2 * 0.3, 0, 1)
    c = cv2.resize(c, (W, int(H * 1.3))); g = np.linspace(0.6, 1.0, c.shape[0])[:, None]
    rgb = (0.05 + 0.50 * c[..., None] ** 1.8 * g[..., None]) * np.array([0.80, 0.82, 0.92], np.float32); return rgb.astype(np.float32)
def crack_path(seed, x0, y0, ang, n, step, jit):
    rng = np.random.default_rng(seed); pts = [(x0, y0)]; a = ang
    for _ in range(n): a += rng.normal(0, jit); x, y = pts[-1]; pts.append((x + math.cos(a) * step, y + math.sin(a) * step))
    return np.array(pts, np.float32)
SKYC = crack_path(3, 520, -40, math.pi / 2, 60, 22, 0.45)
EARTH = [crack_path(10 + i, 540, 1150, a, 30, 26, 0.17) for i, a in enumerate([0.1, 2.9, 1.2, -0.2, 3.5, 1.9])]
def draw_crack(img, pts, k, width, col=(1.0, 0.78, 0.45), glow=1.0):
    n = max(2, int(len(pts) * k))
    if k <= 0: return
    m = np.zeros((H // 2, W // 2), np.float32); cv2.polylines(m, [(pts[:n] / 2).astype(np.int32)], False, 1.0, max(1, width // 2), cv2.LINE_AA)
    g = cv2.GaussianBlur(m, (0, 0), 10) * 1.2 * glow + cv2.GaussianBlur(m, (0, 0), 2)
    img += cv2.resize(g, (W, H))[..., None] * np.array(col, np.float32)
@functools.lru_cache(maxsize=1)
def ground_tex():
    n = fbm(540, 960, 31, 6); g = cv2.resize(n, (W, H)); rgb = (0.07 + 0.28 * g[..., None] ** 1.3) * np.array([0.9, 0.75, 0.6], np.float32)
    yy = np.linspace(0, 1, H)[:, None, None]; return (rgb * (0.4 + 0.8 * yy)).astype(np.float32)
@functools.lru_cache(maxsize=1)
def mountain():
    rng = np.random.default_rng(5); xs = np.arange(W + 1); ridge = np.zeros(W + 1)
    for o in range(6): f = 2 ** o; ridge += np.interp(xs, np.linspace(0, W, f + 2), rng.uniform(-1, 1, f + 2)) * 140 / (o + 1)
    ridge = 900 - 360 * np.exp(-((xs - 560) / 330.) ** 2) + ridge * 0.6; m = np.zeros((H, W), np.float32)
    for x in range(W): m[int(max(0, ridge[x])):, x] = 1
    tex = fbm(540, 960, 41, 6); tex = cv2.resize(tex, (W, H)); rgb = (0.05 + 0.22 * tex[..., None] ** 1.2) * np.array([0.9, 0.8, 0.7], np.float32)
    rim = np.clip(cv2.GaussianBlur(m, (0, 0), 6) - cv2.GaussianBlur(m, (0, 0), 1), 0, 1); rgb += np.clip(-rim, 0, 1)[..., None] * 0
    return np.dstack([rgb, m]), ridge
@functools.lru_cache(maxsize=8)
def head_cx(a, b):
    xs = []
    for fi in range(a, b, max(1, (b - a) // 6)):
        al = spk(fi)[..., 3]; r = al[150:520]; c = r.sum(0)
        if c.sum() > 0: xs.append((c * np.arange(720)).sum() / c.sum())
    return float(np.median(xs)) if xs else 360.0
def speaker(img, fi, scale, sy, rng, alpha=1.0, light=None):
    a = spk(fi); a = cv2.resize(a, (int(720 * scale), int(1280 * scale)), interpolation=cv2.INTER_LINEAR)
    if light is not None: a = a.copy(); a[..., :3] = np.clip(a[..., :3] * light, 0, 1)
    sx = 540 - head_cx(*rng) * scale
    over(img, shadow_of(a, 22, 0.45), sx + 16, sy + 20, alpha); over(img, a, sx, sy, alpha)
def dark(): img = np.empty((H, W, 3), np.float32); img[:] = np.array([0.02, 0.018, 0.016]); return img
# ---------------- shots (u = seconds into shot, fi = source frame)
def s2(u, fi, d):   # حين تقول إن الله ولد معناته له بداية — match lights a candle in darkness
    img = dark(); strike = seg(u, 0.25, 0.35); lit = ease(seg(u, 1.0, 1.3))
    mx = 760 - 170 * ease(seg(u, 0.45, 1.0)); my = 1180 - 60 * ease(seg(u, 0.45, 1.0))
    light_wash(img, 540, 1150, 380, 0.10 * strike + 0.32 * lit + 0.04 * math.sin(u * 17) * lit)
    candle_body(img, 540, 1160, 120, 620, 0.25 + 0.75 * max(strike * 0.4, lit))
    if strike > 0 and u < 1.5:
        cv2.line(img, (int(mx + 10), int(my + 10)), (int(mx + 330), int(my + 230)), (0.30, 0.20, 0.12), 9, cv2.LINE_AA)
        flame(img, mx, my, 34, strike * (1 - seg(u, 1.25, 1.5)) * (1.4 - 0.4 * seg(u, 0.25, 0.5)), u, 3)
    flame(img, 540, 1135, 46, lit, u, 1)
    img = camz(img, 1.0 + 0.08 * u / d, 540, 1100)
    word(img, 'حين تقول', 540, 480, 96, IVc, u, 0.05, 0.5, 600, 'rise')
    word(img, 'إنّ لله ولد', 540, 480, 120, IVc, u, 0.55, 1.35, 800, 'rise')
    word(img, 'معناته له', 540, 480, 110, IVc, u, 1.4, 1.9, 700, 'rise')
    word(img, 'بداية', 540, 470, 230, GOLDc, u, 1.95, d, 900, 'pop', glow=0.5)
    k = seg(u, d - 0.25, d); img += k ** 2 * np.array([1.0, 0.65, 0.3], np.float32) * 0.9   # candle-light flares into his face
    return img
def s3(u, fi, d):   # أنا عندي في الإسلام هذي سبّ لله عزّ وجلّ — him alone
    img = background(u + 10, 900) * 0.7; light_wash(img, 200, 800, 500, 0.12)
    speaker(img, fi, 1.5, 430 - 25 * u / d, (2269, 2353), light=np.array([1.06, 0.98, 0.88], np.float32))
    img += (1 - seg(u, 0, 0.3)) ** 2 * np.array([1.0, 0.65, 0.3], np.float32) * 0.9
    img = camz(img, 1.02 + 0.05 * u / d, 540, 900)
    word(img, 'أنا عندي في الإسلام', 540, 420, 92, IVc, u, 0.1, 1.15, 600, 'rise')
    word(img, 'هذي', 540, 420, 110, IVc, u, 1.2, 1.6, 700, 'pop')
    word(img, 'سبٌّ لله', 540, 410, 200, RED_ACC, u, 1.65, 2.3, 900, 'pop', glow=0.4)
    word(img, 'عزّ وجلّ', 540, 410, 120, GOLDc, u, 2.3, d, 700, 'rise')
    k = ease(seg(u, d - 0.22, d)); x = int(W * (1 - k))   # his hand sweeps across the lens
    if k > 0:
        hand = np.zeros((H, W), np.float32); cv2.ellipse(hand, (x + 500, 1000), (700, 1300), 0, 0, 360, 1, -1); hand = cv2.GaussianBlur(hand, (0, 0), 60)
        img = img * (1 - hand[..., None]) + hand[..., None] * np.array([0.09, 0.06, 0.045], np.float32)
    return img
def s4(u, fi, d, extra=None):   # أسألك سؤال لو أنّ أحدًا سبّ أباك حاشاه — father's portrait, ink splashed on it
    img = dark(); light_wash(img, 540, 820, 520, 0.18, (1.0, 0.8, 0.55))
    fr = portrait_frame(); z = 1.3 - 0.3 * eout(seg(u, 0, d)) if extra is None else 1.0
    f2 = cv2.resize(fr, None, fx=0.95 * z, fy=0.95 * z, interpolation=cv2.INTER_AREA); fx, fy = 540 - f2.shape[1] / 2, 860 - f2.shape[0] / 2
    over(img, shadow_of(f2, 26, 0.8), fx + 22, fy + 34); over(img, f2, fx, fy)
    ks = seg(u, 1.0, 1.12) if extra is None else 1.0
    if ks > 0:
        sp = splat(); s2_ = cv2.resize(sp, None, fx=0.9 * z * (0.6 + 0.4 * ks), fy=0.9 * z * (0.6 + 0.4 * ks)); over(img, s2_, 540 - s2_.shape[1] / 2, 760 * 1 - s2_.shape[0] * 0.42, 0.95 * ks)
    if extra is None:
        img += (1 - seg(u, 0, 0.18)) * 0.06
        word(img, 'أسألك سؤال', 540, 260, 100, IVc, u, 0.05, 0.85, 700, 'rise')
        word(img, 'لو أنّ أحدًا سبّ', 540, 260, 110, IVc, u, 0.9, 1.6, 800, 'pop')
        word(img, 'أباك', 540, 1530, 230, GOLDc, u, 1.65, 2.15, 900, 'pop', glow=0.4)
        word(img, 'حاشاه', 540, 1530, 120, IVc, u, 2.15, d, 600, 'rise')
        img = camz(img, 1.0 + 0.02 * u, 540, 860)
    return img
def cake(img, u, ky, flames):
    cx, top = 540, int(1480 + 520 * (1 - ky))
    for (w, h, col, yoff) in [(760, 170, (0.72, 0.66, 0.55), 170), (560, 150, (0.78, 0.72, 0.62), 30)]:
        y0 = top + yoff; cv2.ellipse(img, (cx, y0 + h), (w // 2, 50), 0, 0, 180, tuple(np.array(col) * 0.6), -1, cv2.LINE_AA)
        cv2.rectangle(img, (cx - w // 2, y0), (cx + w // 2, y0 + h), col, -1); cv2.ellipse(img, (cx, y0), (w // 2, 50), 0, 0, 360, tuple(np.array(col) * 1.08), -1, cv2.LINE_AA)
        cv2.rectangle(img, (cx - w // 2, y0 + h // 2 - 10), (cx + w // 2, y0 + h // 2 + 14), (0.40, 0.02, 0.03), -1)
    xs = [380, 460, 540, 620, 700]
    for i, x in enumerate(xs):
        y = top + 10 - (i % 2) * 16; cv2.rectangle(img, (x - 9, y - 90), (x + 9, y), (0.80, 0.70, 0.45), -1); cv2.line(img, (x, y - 90), (x, y - 104), (0.05, 0.04, 0.03), 3)
        flame(img, x, y - 100, 20, flames[i], u, i)
    return xs, top
def s5(u, fi, d):   # وجعلها ذكرى سنوية — the same portrait, now a party
    img = s4(u, fi, d, extra=True); ky = eout(seg(u, 0.0, 0.6))
    light_wash(img, 540, 1450, 420, 0.22 * ky); cake(img, u, ky, [ky] * 5)
    img = camz(img, 1.0 + 0.03 * u / d, 540, 1100)
    word(img, 'وجعلها', 540, 260, 110, IVc, u, 0.05, 0.8, 700, 'rise')
    word(img, 'ذكرى سنوية', 540, 260, 170, GOLDc, u, 0.85, d, 900, 'pop', glow=0.4)
    return img
def s6(u, fi, d):   # هل ستحتفل بها أبدًا — candles go out, smoke takes the screen
    img = s4(u, fi, d, extra=True); out = 1 - ease(seg(u, 0.45, 0.6)); light_wash(img, 540, 1450, 420, 0.22 * out)
    xs, top = cake(img, u, 1.0, [out] * 5); img = camz(img, 1.03 + 0.04 * u / d, 540, 1100)
    sm = smoke_layer(u, 1.2) * ease(seg(u, 0.45, d)) ** 1.2 * 1.0; img = img * (1 - sm[..., None] * 0.85) + sm[..., None] * np.array([0.24, 0.23, 0.22], np.float32)
    word(img, 'هل ستحتفل بها', 540, 260, 110, IVc, u, 0.0, 0.62, 700, 'rise')
    word(img, 'أبدًا؟', 540, 270, 230, IVc, u, 0.65, d, 900, 'ask')
    return img
def s7(u, fi, d):   # طيب أنا يُسبّ ربّي كيف أحتفل بذلك — black, nothing else
    img = dark(); sm = smoke_layer(u + 1.2, 1.2) * (1 - ease(seg(u, 0, 0.6))); img += sm[..., None] * 0.2
    light_wash(img, 540, 900, 520, 0.05); z = 1.0 + 0.03 * u / d
    word(img, 'طيب أنا', 540, 470, 90, IVc, u, 0.0, 0.5, 500, 'rise')
    word(img, 'يُسَبُّ', 540, 640, 150, IVc, u, 0.5, d + 0.8, 800, 'rise')
    word(img, 'ربّي', 540, 1040, 300, GOLDc, u, 0.75, d + 0.8, 900, 'rise', glow=0.5)
    word(img, 'كيف أحتفل بذلك؟', 540, 1330, 100, IVc, u, 1.25, d + 0.8, 600, 'rise')
    return camz(img, z, 540, 960)
def gap(u, fi, d):   # short silence before the verses
    img = s7(u + SEGS[6][1] - SEGS[6][0], fi, SEGS[6][1] - SEGS[6][0]); return img * (1 - ease(seg(u, 0.1, d)))
def s8(u, fi, d):   # ﴿وقالوا اتخذ الرحمن ولدًا ۝ لقد جئتم شيئًا إدًّا﴾ — he emerges from darkness
    img = dark(); light_wash(img, 540, 700, 600, 0.06, (0.9, 0.8, 0.6))
    em = ease(seg(u, 0.0, 1.4)); rim = np.array([0.7 + 0.35 * em, 0.66 + 0.3 * em, 0.6 + 0.25 * em], np.float32)
    speaker(img, fi, 1.6, 470 - 30 * u / d, (2998, 3173), alpha=em, light=rim)
    tilt = ease(seg(u, d - 0.6, d)); img = camz(img, 1.0 + 0.06 * u / d, 540, 800)
    quran(img, '﴿وَقَالُوا اتَّخَذَ الرَّحْمَٰنُ وَلَدًا﴾', 540, 330, 112, IVc, u, 0.05, 2.6)
    quran(img, '﴿لَقَدْ جِئْتُمْ شَيْئًا﴾', 540, 330, 124, IVc, u, 2.75, d - 0.2)
    quran(img, 'إِدًّا', 540, 1620, 300, (220, 50, 52), u, 3.6, d - 0.2, glow=0.9)
    if tilt > 0:
        sky = sky_tex()[:H]; img = np.vstack([sky, img])[int(H * (1 - tilt)):int(H * (1 - tilt)) + H]
    return img
def sky_ground(u, d, kc, kg, pan):
    sky = sky_tex()[int(40 * u):int(40 * u) + H].copy(); flash = seg(kc, 0.0, 0.08) * (1 - seg(kc, 0.08, 0.3))
    sky += flash * 0.25; draw_crack(sky, SKYC, kc, 7, glow=1.0 + 0.6 * math.sin(u * 13) ** 2)
    gr = ground_tex().copy()
    for p in EARTH: draw_crack(gr, p, kg, 12, col=(1.0, 0.5, 0.18), glow=1.6)
    if pan <= 0: return sky
    if pan >= 1: return gr
    st = np.vstack([sky, gr]); y = int(H * pan); return st[y:y + H]
def s9(u, fi, d):   # ﴿تكاد السماوات يتفطرن منه وتنشق الأرض﴾
    kc = ease(seg(u, 1.95, 2.9)); pan = ease(seg(u, 2.9, 3.35)); kg = ease(seg(u, 2.95, d - 0.2))
    img = sky_ground(u, d, kc, kg, pan)
    sh = (seg(u, 3.2, 3.5) * (1 - seg(u, 3.6, d))) * 10; img = np.roll(img, int(math.sin(u * 61) * sh), 1)
    img = camz(img, 1.04 + 0.04 * u / d, 540, 960)
    quran(img, '﴿تَكَادُ السَّمَاوَاتُ﴾', 540, 1500, 130, IVc, u, 0.05, 1.9)
    quran(img, '﴿يَتَفَطَّرْنَ مِنْهُ﴾', 540, 1500, 140, IVc, u, 2.0, 2.85)
    quran(img, '﴿وَتَنشَقُّ الْأَرْضُ﴾', 540, 420, 140, IVc, u, 3.0, d)
    return img
def s10(u, fi, d):  # ﴿وتخر الجبال هدًّا﴾ — the mountain falls
    img = sky_tex()[200:200 + H].copy(); light_wash(img, 560, 520, 500, 0.25, (1.0, 0.8, 0.5)); mt, ridge = mountain(); fall = ease(seg(u, 0.5, d)) ** 1.5
    dy = 520 * fall; sh = int(math.sin(u * 47) * 14 * seg(u, 0.4, 0.7)); over(img, mt, sh, dy)
    dust = smoke_layer(u * 0.7, 0.6, 13); dk = ease(seg(u, 0.5, d)); top = ridge.min() + dy
    yy = np.linspace(0, H, H)[:, None]; mask = np.clip((yy - (top - 600 * dk)) / 400, 0, 1)
    dd = dust * mask * (0.2 + 0.85 * dk); img = img * (1 - dd[..., None] * 0.9) + dd[..., None] * np.array([0.36, 0.31, 0.25], np.float32)
    img = camz(img, 1.0 + 0.05 * u / d, 540, 960)
    quran(img, '﴿وَتَخِرُّ الْجِبَالُ﴾', 540, 380, 140, IVc, u, 0.0, d)
    quran(img, 'هَدًّا', 540, 640, 280, GOLDc, u, 1.35, d, glow=0.5)
    return img
def s11(u, fi, d):  # ﴿أن دعوا للرحمن ولدًا﴾ — his face from inside the dust
    img = dark(); light_wash(img, 540, 800, 600, 0.06, (0.9, 0.8, 0.6))
    speaker(img, fi, 1.6, 470 - 20 * u / d, (3502, 3587), light=np.array([0.95, 0.92, 0.86], np.float32))
    img = camz(img, 1.0 + 0.05 * u / d, 540, 800)
    dust = smoke_layer(u * 0.7 + 1.5, 0.6, 13) * (1 - ease(seg(u, 0, 1.0))); img = img * (1 - dust[..., None] * 0.9) + dust[..., None] * np.array([0.36, 0.31, 0.25], np.float32)
    quran(img, '﴿أَن دَعَوْا لِلرَّحْمَٰنِ وَلَدًا﴾', 540, 330, 112, IVc, u, 0.2, d + 0.3)
    word(img, 'سورة مريم ٨٨–٩١', 540, 450, 46, GOLDc, u, 0.6, d + 0.3, 500, 'rise')
    return img
def end(u, fi, d):
    img = dark(); light_wash(img, 540, 900, 500, 0.12, (1.0, 0.78, 0.45))
    lg = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (360, 360), interpolation=cv2.INTER_AREA)
    k = ease(seg(u, 0, 0.6)); over(img, lg, 540 - 180, 600 + 20 * (1 - k), k)
    word(img, 'نور وسكينة', 540, 1080, 110, GOLDc, u, 0.2, d + 1, 800, 'rise')
    word(img, 'شاركها… لعلها تكون حجة لك', 540, 1220, 60, IVc, u, 0.45, d + 1, 500, 'rise')
    hd = C.txt('@noor.wasakina', 52, IVc, 400) if False else None
    f = ImageFont.truetype(A + 'fonts/CormorantGaramond[wght].ttf', 58); im = Image.new('RGBA', (600, 100), (0, 0, 0, 0)); ImageDraw.Draw(im).text((300, 50), '@noor.wasakina', font=f, fill=IVc + (255,), anchor='mm')
    over(img, np.asarray(im, np.float32) / 255, 240, 1300, ease(seg(u, 0.6, 1.0)))
    return camz(img, 1.0 + 0.03 * u / d, 540, 960)
SHOTS = dict(s2=s2, s3=s3, s4=s4, s5=s5, s6=s6, s7=s7, gap=gap, s8=s8, s9=s9, s10=s10, s11=s11, end=end)
LOGO = None
def frame(fi_out):
    global LOGO
    t = fi_out / FPS; sg = [s for s in SEGS if s[0] <= t < s[1]]; sg = sg[0] if sg else SEGS[-1]; a, b, src, n = sg; u = t - a
    if n == 's1': img = C.shot1(min(u, 6.54))
    else:
        fi = int(round((src + u) * FPS)) if src is not None else 0; img = SHOTS[n](u, fi, b - a)
    # cut flash on hard cuts (not inside Quran)
    if n in ('s3', 's4', 's5', 's6') and u < 0.08: img = img + 0.12 * (1 - u / 0.08)
    img = np.clip(img, 0, 4); img = SG.halation(SG.bloom(img, 0.85, 18, 0.10), 0.8, 14, 0.14); img = SG.split_tone(img); img = SG.vignette(img, 0.5)
    if LOGO is None: LOGO = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (140, 140), interpolation=cv2.INTER_AREA)
    if n != 'end': over(img, LOGO, W - 246, 108, 0.85 * seg(t, 0, 0.5))
    bar = np.zeros((6, int(W * t / DUR), 3), np.float32) + np.array([0.93, 0.75, 0.41]); img[150:156, :bar.shape[1]] = img[150:156, :bar.shape[1]] * 0.2 + bar * 0.8
    out = SG.grain(img, fi_out, 0.02); return (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)
def encode(a, b, path):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', path], stdin=subprocess.PIPE)
    for fi in range(a, b): p.stdin.write(frame(fi).tobytes())
    p.stdin.close(); p.wait()
if __name__ == '__main__':
    if sys.argv[1] == 'info': print(DUR, int(DUR * FPS), [(round(a, 2), n) for a, b, s, n in SEGS])
    elif sys.argv[1] == 'stills':
        ts = [float(x) for x in sys.argv[2].split(',')]; ims = [cv2.resize(frame(int(x * FPS)), (216, 384)) for x in ts]
        for im, x in zip(ims, ts): cv2.putText(im, f'{x:.1f}', (6, 22), 0, 0.7, (255, 255, 0), 2)
        while len(ims) % 10: ims.append(np.zeros_like(ims[0]))
        cv2.imwrite(sys.argv[3] if len(sys.argv) > 3 else 'stills.jpg', np.vstack([np.hstack(ims[i:i + 10]) for i in range(0, len(ims), 10)])[..., ::-1])
    elif sys.argv[1] == 'part': encode(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
