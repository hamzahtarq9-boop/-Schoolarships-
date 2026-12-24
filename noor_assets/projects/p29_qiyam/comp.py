# P29 «قيام الليل في الشتاء» — compositor over Blender plates
import sys, os, math, functools, subprocess
import numpy as np, cv2
sys.path.insert(0, '/home/user/-Schoolarships-/.claude/skills/3d-compositing-color-grade/scripts'); import grade as SG
from PIL import Image, ImageDraw, ImageFont
W, H, FPS = 1080, 1920, 30
D = os.path.dirname(os.path.abspath(__file__)); A = '/home/user/-Schoolarships-/noor_assets/'
VOICE_END = 59.07; DUR = 63.6
CREAM = (248, 240, 222); GOLD = (236, 190, 105); LGOLD = (255, 226, 160); SAND = (214, 206, 186)
def clamp01(x): return max(0.0, min(1.0, x))
def seg(t, a, b): return clamp01((t - a) / (b - a)) if b > a else float(t >= a)
def ease(x): return x * x * (3 - 2 * x)
def eout(x): return 1 - (1 - x) ** 3
# ---------------- fonts / text
@functools.lru_cache(maxsize=32)
def F(kind, size):
    if kind == 'ar': return ImageFont.truetype(A + 'fonts/Amiri-Bold.ttf', size, layout_engine=ImageFont.Layout.RAQM)
    if kind == 'rq': return ImageFont.truetype(A + 'fonts/ArefRuqaa-Bold.ttf', size, layout_engine=ImageFont.Layout.RAQM)
    f = ImageFont.truetype(A + 'fonts/CormorantGaramond-Italic[wght].ttf', size)
    try: f.set_variation_by_axes([600])
    except Exception: pass
    return f
@functools.lru_cache(maxsize=512)
def word_img(w, kind, size, col):
    f = F(kind, size); kw = dict(direction='rtl', language='ar') if kind != 'en' else {}
    l, t, r, b = f.getbbox(w, **kw); pad = size // 2
    im = Image.new('RGBA', (r - l + 2 * pad, int(size * 1.9)), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.text((pad - l, int(size * 0.35)), w, font=f, fill=col + (255,), **kw)
    a = np.asarray(im, np.float32) / 255
    return a, r - l, pad
def over(base, rgba, x, y, alpha=1.0):
    h, w = rgba.shape[:2]; x, y = int(round(x)), int(round(y))
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0: return
    s = rgba[y0 - y:y1 - y, x0 - x:x1 - x]; a = s[..., 3:4] * alpha
    base[y0:y1, x0:x1] = base[y0:y1, x0:x1] * (1 - a) + s[..., :3] * a
def add(base, rgb, x, y, k=1.0):
    h, w = rgb.shape[:2]; x, y = int(x), int(y)
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 > x0 and y1 > y0: base[y0:y1, x0:x1] += rgb[y0 - y:y1 - y, x0 - x:x1 - x] * k
def glow_img(a, col, r=14):
    m = cv2.GaussianBlur(a[..., 3], (0, 0), r); return m[..., None] * np.array(col, np.float32)[None, None] / 255
def ar_line(base, s, y, size, t, t0, dur, keys=(), kind='ar', center=540, glow=0.0, col=CREAM):
    words = s.split(' '); imgs = []
    for w in words:
        c = LGOLD if any(k in w for k in keys) else col
        imgs.append(word_img(w, kind, size, c))
    gap = int(size * 0.28); total = sum(i[1] for i in imgs) + gap * (len(imgs) - 1)
    x = center + total / 2; n = len(words)
    for j, (a, wd, pad) in enumerate(imgs):
        tw = t0 + dur * (j / max(1, n)) * 0.75; k = eout(seg(t, tw, tw + 0.35))
        if k <= 0: x -= wd + gap; continue
        yy = y - a.shape[0] / 2 + (1 - k) * 18
        if glow or any(kk in words[j] for kk in keys):
            add(base, glow_img(a, LGOLD, 12), x - wd - pad, yy, 0.35 * k * (1 + glow))
        over(base, a, x - wd - pad, yy, k); x -= wd + gap
def en_line(base, s, y, size, k):
    if k <= 0: return
    a, wd, pad = word_img(s, 'en', size, SAND); over(base, a, 540 - wd / 2 - pad, y - a.shape[0] / 2, k)
def backing(base, y0, y1, k):
    if k <= 0: return
    m = np.zeros((H, W), np.float32); cv2.ellipse(m, (540, int((y0 + y1) / 2)), (560, int((y1 - y0) / 2 + 60)), 0, 0, 360, 1, -1)
    m = cv2.GaussianBlur(m, (0, 0), 50)[..., None] * 0.55 * k; base *= (1 - m)
# ---------------- plates & camera
@functools.lru_cache(maxsize=12)
def plate(name):
    im = cv2.imread(D + '/plates/' + name + '.png')
    if im is None: im = np.zeros((H, W, 3), np.uint8)
    im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)[..., ::-1].astype(np.float32) / 255
    return im
@functools.lru_cache(maxsize=12)
def hot(name, warm=True):   # brightest warm spot = lantern / lit window
    im = plate(name); s = im[..., 0] - im[..., 2] * (0.6 if warm else 0) + im.mean(2)
    s = cv2.GaussianBlur(s, (0, 0), 15); y, x = np.unravel_index(np.argmax(s), s.shape); return int(x), int(y)
def cam(img, u, z0=1.0, z1=1.08, fx=540, fy=960, dx=0, dy=0):
    z = z0 + (z1 - z0) * u
    M = np.float32([[z, 0, (1 - z) * fx + dx * u], [0, z, (1 - z) * fy + dy * u]])
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
@functools.lru_cache(maxsize=8)
def char(name):
    im = cv2.imread(D + '/char/' + name + '.png'); return cv2.resize(im, (W, H))[..., ::-1].astype(np.float32) / 255
@functools.lru_cache(maxsize=2)
def winmask(dawn=False):
    m = np.zeros((H, W), np.float32); cv2.rectangle(m, (660, 20), (1080, 700 if dawn else 950), 1.0, -1)
    return cv2.GaussianBlur(m, (0, 0), 25)
CHAR_SC = ('prayer_wide', 'prayer_close', 'prayer_wide2', 'dawn')
# ---------------- fx
R = np.random.default_rng(29)
FLAKES = np.stack([R.uniform(0, W, 420), R.uniform(0, H, 420), R.uniform(40, 160, 420), R.uniform(1.2, 4.5, 420), R.uniform(0, 6.28, 420)], 1)
def snow(base, t, k=1.0, wind=60, mask=None):
    lay = np.zeros((H, W), np.float32)
    for x, y, v, s, ph in FLAKES:
        yy = (y + v * t) % H; xx = (x + wind * t * (s / 3) + 25 * math.sin(t * 0.9 + ph)) % W
        cv2.circle(lay, (int(xx), int(yy)), int(s), 1.0, -1, cv2.LINE_AA)
    lay = cv2.GaussianBlur(lay, (0, 0), 1.0)
    if mask is not None: lay *= mask
    base += lay[..., None] * np.array([0.85, 0.9, 1.0], np.float32) * 0.8 * k
def motes(base, t, cx, cy, k=1.0, n=60, rad=500, col=(1.0, 0.8, 0.5)):
    r = np.random.default_rng(3); lay = np.zeros((H, W), np.float32)
    for i in range(n):
        a = r.uniform(0, 6.28); d = r.uniform(0, rad); u = (t * r.uniform(0.02, 0.06) + r.random()) % 1
        x = cx + math.cos(a) * d + math.sin(t * 0.5 + i) * 20; y = cy + math.sin(a) * d * 0.7 - u * 220
        cv2.circle(lay, (int(x), int(y)), int(r.uniform(1, 3)), math.sin(u * math.pi), -1, cv2.LINE_AA)
    base += cv2.GaussianBlur(lay, (0, 0), 1.2)[..., None] * np.array(col, np.float32) * 0.6 * k
def radial_glow(base, cx, cy, rad, col, k):
    yy, xx = np.ogrid[0:H, 0:W]; g = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * rad ** 2)).astype(np.float32)
    base += g[..., None] * np.array(col, np.float32) * k
def flicker(t, s=0): return 1 + 0.06 * math.sin(t * 13 + s) + 0.04 * math.sin(t * 29 + 2 * s) + 0.03 * math.sin(t * 7.3)
def wisps(base, t, cx, cy, k, cold=False):
    lay = np.zeros((H, W), np.float32); r = np.random.default_rng(8)
    for i in range(14):
        u = (t * 0.25 + r.random()) % 1; x = cx + r.uniform(-160, 160) + math.sin(t * 1.3 + i) * 40; y = cy - u * 420
        cv2.circle(lay, (int(x), int(y)), int(25 + u * 60), math.sin(u * math.pi) * 0.5, -1, cv2.LINE_AA)
    lay = cv2.GaussianBlur(lay, (0, 0), 22)
    base += lay[..., None] * (np.array([0.75, 0.85, 1.0]) if cold else np.array([1.0, 0.8, 0.6])).astype(np.float32) * 0.35 * k
def drops(base, t, x0, y0, k):
    for i in range(8):
        u = (t * 1.4 + i / 8) % 1; y = y0 + u * 260
        cv2.ellipse(base, (int(x0 + math.sin(i) * 4), int(y)), (4, 9), 0, 0, 360, (0.75 * k, 0.88 * k, 1.0 * k), -1, cv2.LINE_AA)
    rr = int(20 + ((t * 1.4) % 1) * 70); cv2.ellipse(base, (int(x0), int(y0 + 270)), (rr, rr // 4), 0, 0, 360, (0.6 * k, 0.75 * k, 0.9 * k), 2, cv2.LINE_AA)
# ---------------- shadow man (silhouette on wall)
def pose_mask(p, S=600):
    m = Image.new('L', (S, S), 0); d = ImageDraw.Draw(m); c = S // 2
    if p == 'stand':
        d.ellipse([c - 38, 40, c + 38, 120], fill=255); d.polygon([(c - 70, 130), (c + 70, 130), (c + 90, 560), (c - 90, 560)], fill=255)
        d.ellipse([c - 60, 220, c + 60, 270], fill=255)
    elif p == 'takbir':
        d.ellipse([c - 38, 40, c + 38, 120], fill=255); d.polygon([(c - 70, 130), (c + 70, 130), (c + 90, 560), (c - 90, 560)], fill=255)
        d.polygon([(c - 70, 140), (c - 115, 60), (c - 95, 50), (c - 55, 130)], fill=255); d.polygon([(c + 70, 140), (c + 115, 60), (c + 95, 50), (c + 55, 130)], fill=255)
    elif p == 'ruku':
        d.polygon([(c - 150, 260), (c + 60, 250), (c + 60, 330), (c - 150, 330)], fill=255); d.ellipse([c - 230, 255, c - 150, 330], fill=255)
        d.polygon([(c + 10, 280), (c + 90, 280), (c + 100, 560), (c + 20, 560)], fill=255); d.polygon([(c - 120, 320), (c - 90, 320), (c - 40, 440), (c - 70, 445)], fill=255)
    elif p == 'sujud':
        d.ellipse([c - 190, 470, c - 120, 545], fill=255); d.polygon([(c - 140, 470), (c + 60, 380), (c + 130, 430), (c + 120, 545), (c - 140, 545)], fill=255)
        d.ellipse([c + 40, 420, c + 170, 560], fill=255)
    elif p == 'dua':
        d.ellipse([c - 36, 200, c + 36, 275], fill=255); d.polygon([(c - 70, 285), (c + 70, 285), (c + 120, 560), (c - 120, 560)], fill=255)
        d.polygon([(c - 60, 330), (c - 20, 330), (c - 30, 250), (c - 75, 240)], fill=255); d.polygon([(c + 60, 330), (c + 20, 330), (c + 30, 250), (c + 75, 240)], fill=255)
        d.ellipse([c - 95, 205, c - 40, 250], fill=255); d.ellipse([c + 40, 205, c + 95, 250], fill=255)
    a = np.asarray(m, np.float32) / 255; return cv2.GaussianBlur(a, (0, 0), 5)
POSES = {p: pose_mask(p) for p in ('stand', 'takbir', 'ruku', 'sujud', 'dua')}
def shadow(base, t, seq, cx, cy, scale, k, fl=1.0):
    cur, prev, u = seq[0][1], seq[0][1], 1.0
    for i, (ts, p) in enumerate(seq):
        if t >= ts: prev = seq[i - 1][1] if i else p; cur = p; u = seg(t, ts, ts + 0.5)
    m = POSES[prev] * (1 - u) + POSES[cur] * u
    S = int(600 * scale * fl); m = cv2.resize(m, (S, S))
    full = np.zeros((H, W), np.float32); x0, y0 = int(cx - S / 2), int(cy - S)
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(W, x0 + S), min(H, y0 + S)
    if xb > xa and yb > ya: full[ya:yb, xa:xb] = m[ya - y0:yb - y0, xa - x0:xb - x0]
    base *= (1 - full[..., None] * 0.72 * k)
# ---------------- scenes
CAP = [(0.3, 2.45, 'يقول صلّى الله عليه وسلّم', ('صلّى', 'وسلّم'), 'The Prophet (peace be upon him) said'),
       (2.5, 6.3, 'إنّ الله يضحك من رجلين', ('يضحك',), 'Allah laughs at two men'),
       (6.5, 9.9, 'وفي روايةٍ يَعجَبُ من رجلين', ('يَعجَبُ',), 'In another narration, He marvels at two men'),
       (10.0, 13.9, 'ممّا يَعجَبُ اللهُ جلَّ جلالُه', ('جلالُه',), 'Among what Allah, exalted is His majesty, marvels at'),
       (14.0, 16.3, 'قال، رجلٌ', ('رجلٌ',), 'He said, a man'),
       (16.4, 18.9, 'رجلٌ قامَ من فراشِه', ('قامَ',), 'a man who rose from his bed'),
       (19.0, 22.4, 'ووِطائِه في ليلةٍ باردة', ('باردة',), 'and his covers, on a cold night'),
       (22.5, 25.4, 'تركَ لذّةً، تركَ دِفأَه', ('دِفأَه',), 'He left a pleasure, he left his warmth'),
       (25.5, 29.3, 'تركَ فراشَه، تركَ راحتَه', ('راحتَه',), 'He left his bed, he left his rest'),
       (29.4, 32.0, 'فقامَ فتوضّأَ ثمّ صلّى', ('صلّى',), 'He rose, made wudu, then prayed'),
       (32.2, 34.9, 'فيقولُ اللهُ، وهو العالِمُ به', ('العالِمُ',), 'Then Allah says, and He knows him best'),
       (35.0, 37.9, 'ماذا يريدُ هذا الرجلُ أن يصنع؟', ('يريدُ',), 'What does this man want by what he does?'),
       (38.0, 40.9, 'فتقولُ الملائكةُ، يا ربّ', ('الملائكةُ',), 'The angels say, O Lord'),
       (41.0, 44.3, 'يرجو ما عندَك من الجنّة', ('الجنّة',), 'he hopes for what You have of Paradise'),
       (44.4, 48.4, 'يرجو ما عندَك، ويخافُ ممّا عندَك', ('ويخافُ',), 'he hopes for what is with You, and fears what is with You'),
       (48.5, 50.4, 'فيقولُ الرحمنُ الرحيم', ('الرحمنُ', 'الرحيم'), 'Then the Most Merciful says'),
       (53.0, 56.4, 'أنّي أعطيتُه ما يرجو', ('أعطيتُه',), 'that I have given him what he hopes for'),
       (56.5, 59.0, 'وأمّنتُه ممّا يحذر', ('وأمّنتُه',), 'and made him safe from what he dreads')]
SC = [(0.0, 6.4, 'town_close'), (6.4, 10.0, 'town_wide'), (10.0, 16.35, 'sky'), (16.35, 22.45, 'bed'), (22.45, 25.45, 'bed_close'),
      (25.45, 29.35, 'room_door'), (29.35, 32.1, 'wudu'), (32.1, 38.0, 'prayer_wide'), (38.0, 41.0, 'prayer_close'),
      (41.0, 48.45, 'prayer_wide2'), (48.45, 53.0, 'witness'), (53.0, VOICE_END, 'dawn'), (VOICE_END, DUR, 'end')]
SHSEQ = [(32.1, 'stand'), (33.2, 'takbir'), (34.0, 'stand'), (41.0, 'ruku'), (43.8, 'sujud'), (47.0, 'sujud')]
def scene(name, t, a, b):
    u = seg(t, a, b)
    if name == 'town_close':
        p = plate('town_close'); hx, hy = hot('town_close')
        img = cam(p, u, 1.0, 1.12, hx, hy); snow(img, t, 1.0)
        radial_glow(img, hx, hy, 160, (1.0, 0.6, 0.25), 0.10 * flicker(t))
    elif name == 'town_wide':
        p = plate('town_wide'); hx, hy = hot('town_wide')
        img = cam(p, u, 1.05, 1.0, hx, hy); snow(img, t, 0.8, 90)
    elif name == 'sky':
        p = plate('town_wide'); img = cam(p, ease(u), 1.0, 1.0, 540, 960, 0, 900)
        img = cv2.warpAffine(p, np.float32([[1.15, 0, -81], [0, 1.15, -144 + 700 * ease(u)]]), (W, H), borderMode=cv2.BORDER_REFLECT)
        snow(img, t, 0.6, 50); motes(img, t, 540, 600, 0.8, 80, 600, (1.0, 0.88, 0.6))
    elif name == 'bed':
        pa, pb = plate('room_bed_A'), plate('room_bed_B'); k = ease(seg(t, 17.2, 17.9))
        img = cam(pa * (1 - k) + pb * k, u, 1.0, 1.08, 400, 1000)
        wisps(img, t, 420, 1100, 0.4 * (1 - k)); motes(img, t, 700, 700, 0.5, 30, 300, (0.7, 0.8, 1.0))
    elif name == 'bed_close':
        img = cam(plate('room_bed_B'), u, 1.6, 1.85, 560, 920)
        wisps(img, t, 540, 1050, 1.0 - 0.8 * u); cool = 0.25 * u
        img *= np.array([1 - cool * 0.5, 1 - cool * 0.2, 1 + cool * 0.3], np.float32)
    elif name == 'room_door':
        img = cam(plate('room_door'), u, 1.0, 1.1, 540, 1000)
        img *= np.array([0.85, 0.92, 1.12], np.float32); wisps(img, t, 540, 1300, 0.5, cold=True)
    elif name == 'wudu':
        img = cam(plate('wudu'), u, 1.0, 1.08, 640, 900); hx, hy = hot('wudu')
        drops(img, t, hx - 120, hy + 10, 0.9); wisps(img, t, 520, 900, 0.6, cold=True)
    elif name in ('prayer_wide', 'prayer_wide2', 'dawn'):
        fl = flicker(t)
        if name == 'prayer_wide':
            img = cam(char('stand'), ease(u), 1.0, 1.09, 520, 700)
        elif name == 'dawn':
            img = cam(char('dua'), ease(u), 1.0, 1.08, 560, 760)
        else:   # ruku -> sujud, same room so the crossfade reads as one motion
            k = ease(seg(t, 43.55, 44.15))
            img = cam(char('ruku') * (1 - k) + char('sujud') * k, u, 1.0, 1.1, 560, 1150)
        img *= 1 + 0.06 * (fl - 1)
        radial_glow(img, 100, 1380, 230, (1.0, 0.62, 0.28), 0.10 * fl)
        if name != 'dawn': snow(img, t, 0.9, 50, mask=winmask())
        if name == 'prayer_wide2':
            kj = seg(t, 41.0, 42.0) * (1 - seg(t, 44.2, 44.8)); radial_glow(img, 540, 400, 420, (1.0, 0.78, 0.4), 0.30 * kj)
            kf = seg(t, 45.4, 45.9) * (1 - seg(t, 47.5, 48.3)); img *= np.array([1 - 0.2 * kf, 1 - 0.08 * kf, 1 + 0.1 * kf], np.float32)
        motes(img, t, 400, 900, 0.6, 50, 500)
        if name == 'dawn': radial_glow(img, 900, 450, 500, (1.0, 0.72, 0.45), 0.16 * u)
    elif name == 'prayer_close':
        img = cam(char('close'), ease(u), 1.0, 1.1, 600, 640) * (0.95 + 0.05 * flicker(t))
        snow(img, t, 0.6, 40, mask=winmask())
        r = np.random.default_rng(6); lay = np.zeros((H, W), np.float32)
        for i in range(60):
            v = (t * 0.12 + r.random()) % 1; x = r.uniform(150, 930) + math.sin(t + i) * 15; y = 1700 - v * 1500
            cv2.circle(lay, (int(x), int(y)), int(r.uniform(2, 4)), math.sin(v * math.pi), -1, cv2.LINE_AA)
        img += cv2.GaussianBlur(lay, (0, 0), 1.5)[..., None] * np.array([1.0, 0.85, 0.55], np.float32) * 0.7
    elif name == 'witness':
        p = plate('town_wide'); hx, hy = hot('town_wide')
        img = cam(p, u, 1.0, 1.15, hx, hy); snow(img, t, 0.7, 60)
        kb = ease(seg(t, 49.0, 50.6)); bm = np.zeros((H, W), np.float32)
        cv2.fillPoly(bm, [np.array([[hx - 30, hy], [hx + 30, hy], [hx + 140, 0], [hx - 140, 0]], np.int32)], 1.0)
        bm = cv2.GaussianBlur(bm, (0, 0), 30) * kb; img += bm[..., None] * np.array([1.0, 0.82, 0.5], np.float32) * 0.55
        radial_glow(img, hx, hy, 120, (1.0, 0.7, 0.35), 0.6 * kb)
    else: img = np.zeros((H, W, 3), np.float32)
    return img
@functools.lru_cache(maxsize=1)
def logo():
    im = Image.open(A + 'logo/logo_transparent.png').convert('RGBA'); return np.asarray(im, np.float32) / 255
@functools.lru_cache(maxsize=8)
def logo_s(px):
    return cv2.resize(logo(), (px, px), interpolation=cv2.INTER_AREA)
def endcard(t):
    img = np.zeros((H, W, 3), np.float32); y = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    img[:] = np.array([0.031, 0.086, 0.059]) * (1 - y) + np.array([0.05, 0.14, 0.10]) * y
    radial_glow(img, 540, 760, 420, (0.93, 0.75, 0.41), 0.18); snow(img, t, 0.35, 30)
    k = eout(seg(t, VOICE_END + 0.1, VOICE_END + 0.9)); px = int(440 * (0.85 + 0.15 * k))
    over(img, logo_s(px), 540 - px / 2, 760 - px / 2, k)
    ar_line(img, 'اللهمّ ارزقنا قيامَ الليل', 1180, 92, t, VOICE_END + 0.6, 1.0, keys=('قيامَ', 'الليل'), kind='rq', glow=0.4, col=LGOLD)
    en_line(img, 'O Allah, grant us the night prayer', 1290, 42, seg(t, VOICE_END + 1.2, VOICE_END + 1.6))
    ar_line(img, 'اكتب آمين، وشارِك تُؤجَر', 1420, 64, t, VOICE_END + 1.6, 0.8, keys=('آمين', 'تُؤجَر'))
    en_line(img, 'Write Ameen, and share for the reward', 1505, 38, seg(t, VOICE_END + 2.2, VOICE_END + 2.6))
    k3 = seg(t, VOICE_END + 2.4, VOICE_END + 2.9)
    if k3 > 0:
        a, wd, pad = word_img('@noor.wasakina', 'en', 40, GOLD); pw = wd + 80
        m = np.zeros((90, pw), np.float32); cv2.rectangle(m, (2, 2), (pw - 3, 87), 1.0, 2, cv2.LINE_AA)
        img[1590:1680, 540 - pw // 2:540 - pw // 2 + pw] += m[..., None] * np.array(GOLD, np.float32) / 255 * k3
        over(img, a, 540 - wd / 2 - pad, 1635 - a.shape[0] / 2, k3)
    return img
@functools.lru_cache(maxsize=1)
def vign():
    yy, xx = np.ogrid[0:H, 0:W]; d = np.sqrt(((xx - 540) / 620) ** 2 + ((yy - 960) / 1100) ** 2)
    return np.clip(1 - 0.55 * np.clip(d - 0.55, 0, 1) ** 1.5, 0, 1).astype(np.float32)[..., None]
GR = [np.random.default_rng(i).normal(0, 0.018, (H // 2, W // 2)).astype(np.float32) for i in range(6)]
def grade(img):
    l = img.mean(2, keepdims=True); hi = np.clip(l * 1.4, 0, 1)
    img = img * (1 + hi * np.array([0.04, 0.0, -0.05], np.float32)) + (1 - hi) * np.array([-0.004, 0.0, 0.01], np.float32)
    return img
def frame(fi):
    t = fi / FPS
    def render(name, a, b): return endcard(t) if name == 'end' else scene(name, t, a, b)
    idx = [i for i, (a, b, n) in enumerate(SC) if a <= t < b]; i = idx[0] if idx else len(SC) - 1
    a, b, n = SC[i]; img = render(n, a, b)
    if i > 0 and t < a + 0.45:   # crossfade from previous scene
        pa, pb, pn = SC[i - 1]; k = ease(seg(t, a, a + 0.45)); img = render(pn, pa, pb) * (1 - k) + img * k
    if t >= VOICE_END - 0.5 and t < VOICE_END: pass
    # gold flash for أشهدكم
    fk = seg(t, 50.45, 50.55) * (1 - seg(t, 50.55, 51.1))
    img = SG.halation(SG.bloom(img, 0.82, 20, 0.16), 0.78, 16, 0.22)
    img = grade(img) * vign() + fk * 0.5 * np.array([1.0, 0.85, 0.55], np.float32)
    # captions
    if t < VOICE_END:
        for (c0, c1, s, keys, e) in CAP:
            if c0 - 0.05 <= t < c1 + 0.25:
                low = SC[i][2] in CHAR_SC; ya, ye = (1330, 1440) if low else (360, 470)
                ko = 1 - seg(t, c1, c1 + 0.25); backing(img, ya - 80, ye + 50, ko * (1.25 if low else 1))
                tmp = img.copy(); ar_line(tmp, s, ya, 68, t, c0, c1 - c0, keys); en_line(tmp, e, ye, 40, seg(t, c0 + 0.3, c0 + 0.7))
                img = img * (1 - ko) + tmp * ko
        if 50.45 <= t < 53.0:   # «أشهدكم» hero
            ko = 1 - seg(t, 52.75, 53.0); backing(img, 300, 640, ko)
            tmp = img.copy(); ar_line(tmp, 'أُشهِدُكم', 430, 170, t, 50.5, 0.2, keys=('أُشهِدُكم',), kind='rq', glow=0.8, col=LGOLD)
            ar_line(tmp, 'أُشهِدُكم', 600, 80, t, 51.7, 0.2, kind='rq', col=CREAM)
            en_line(tmp, 'I call you to witness', 700, 42, seg(t, 50.8, 51.2)); img = img * (1 - ko) + tmp * ko
        if t < 2.6:   # pinned hook
            k = eout(seg(t, 0.0, 0.3)) * (1 - seg(t, 2.3, 2.6)); tmp = img.copy(); backing(tmp, 1180, 1460, 1)
            ar_line(tmp, 'تترك دِفا فراشك الليلة، لله؟', 1260, 74, 9, 0, 0.01, keys=('لله؟',), kind='rq', col=CREAM)
            en_line(tmp, 'Would you leave a warm bed tonight, for Allah?', 1370, 42, 1)
            img = img * (1 - k) + tmp * k
        # progress + logo
        fw = int(960 * min(t / VOICE_END, 1)); img[147:153, 60:1020] = img[147:153, 60:1020] * 0.7 + 0.08
        if fw > 0:
            gx = np.linspace(0, 1, fw, dtype=np.float32)[None, :, None]
            img[147:153, 60:60 + fw] = np.array([0.67, 0.47, 0.22]) * (1 - gx) + np.array([1.0, 0.89, 0.63]) * gx
        over(img, logo_s(140), W - 246, 108, 0.85 * seg(t, 0, 0.6))
    out = img + cv2.resize(GR[fi % 6], (W, H))[..., None]
    out *= 1 - seg(t, DUR - 0.6, DUR)
    if fi == 0: out = out * 0.6 + 0.4   # frame-1 punch
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)
def encode(a, b, path):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', path], stdin=subprocess.PIPE)
    for fi in range(a, b): p.stdin.write(frame(fi).tobytes())
    p.stdin.close(); p.wait()
if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        ts = [float(x) for x in sys.argv[2].split(',')]; ims = [cv2.resize(frame(int(x * FPS)), (270, 480)) for x in ts]
        while len(ims) % 7: ims.append(np.zeros_like(ims[0]))
        Image.fromarray(np.vstack([np.hstack(ims[i:i + 7]) for i in range(0, len(ims), 7)])).save(D + '/stills.jpg', quality=82)
    elif sys.argv[1] == 'big':
        Image.fromarray(frame(int(float(sys.argv[2]) * FPS))).save(D + '/big.jpg', quality=88)
    else: encode(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
