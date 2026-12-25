#!/usr/bin/env python3
# P31 — حرمة أعياد الميلاد. Charcoal + logo gold, deep red only for the heaviest moment. One font (Alexandria).
import sys, os, math, functools, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, '/home/user/-Schoolarships-/.claude/skills/3d-compositing-color-grade/scripts'); import grade as SG
W, H, FPS = 1080, 1920, 30
D = os.path.dirname(os.path.abspath(__file__)); A = '/home/user/-Schoolarships-/noor_assets/'
CHAR = np.array([0.065, 0.06, 0.055], np.float32); GOLD = np.array([0.93, 0.75, 0.41], np.float32)
GOLDc, IVc, REDc = (237, 191, 105), (242, 234, 217), (170, 18, 24)
def seg(t, a, b): return max(0.0, min(1.0, (t - a) / (b - a))) if b > a else float(t >= a)
def eout(x): return 1 - (1 - x) ** 3
def ease(x): x = min(max(x, 0), 1); return x * x * (3 - 2 * x)
def back(x):
    c = 1.7; x = min(max(x, 0), 1); return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
@functools.lru_cache(maxsize=16)
def F(size, wght):
    f = ImageFont.truetype(A + 'fonts/Alexandria[wght].ttf', size, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_axes([wght]); return f
@functools.lru_cache(maxsize=256)
def txt(s, size, col, wght=800):
    f = F(size, wght); l, t, r, b = f.getbbox(s, direction='rtl', language='ar'); pad = size // 3
    im = Image.new('RGBA', (r - l + 2 * pad, b - t + 2 * pad), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((pad - l, pad - t), s, font=f, fill=col + (255,), direction='rtl', language='ar')
    return np.asarray(im, np.float32) / 255
def over(base, rgba, x, y, alpha=1.0):
    h, w = rgba.shape[:2]; x, y = int(round(x)), int(round(y))
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0 or alpha <= 0: return
    s = rgba[y0 - y:y1 - y, x0 - x:x1 - x]; a = s[..., 3:4] * alpha
    base[y0:y1, x0:x1] = base[y0:y1, x0:x1] * (1 - a) + s[..., :3] * a
def shadow_of(rgba, blur=14, k=0.5):
    sh = rgba.copy(); sh[..., :3] = 0; sh[..., 3] = cv2.GaussianBlur(sh[..., 3], (0, 0), blur) * k; return sh
def word(base, s, cx, cy, size, col, t, t0, t1, wght=800, mode='pop', glow=0.0):
    """appears when spoken (t0), gone before the next (t1). mode = how the word moves (its meaning)"""
    if t < t0 or t > t1 + 0.15: return
    kin = seg(t, t0, t0 + 0.28); kout = 1 - seg(t, t1, t1 + 0.15); im = txt(s, size, col, wght); dx = dy = 0; sc = 1.0
    if mode == 'pop': sc = 0.6 + 0.4 * back(kin)
    elif mode == 'slide': dx = (1 - eout(kin)) * -320                      # glides in with the card
    elif mode == 'ask': sc = 0.85 + 0.15 * back(kin); dx = math.sin(min(1, (t - t0) / 0.5) * math.pi * 3) * 10 * (1 - seg(t, t0, t0 + 0.6))   # a questioning wobble
    elif mode == 'rise': dy = (1 - eout(kin)) * 40
    if sc != 1.0: im = cv2.resize(im, None, fx=sc, fy=sc, interpolation=cv2.INTER_LINEAR)
    a = min(1, kin * 2) * kout
    if glow: g = im.copy(); g[..., 3] = cv2.GaussianBlur(g[..., 3], (0, 0), 16) * glow; over(base, g, cx - g.shape[1] / 2 + dx, cy - g.shape[0] / 2 + dy, a)
    sh = shadow_of(im, 10, 0.55); over(base, sh, cx - sh.shape[1] / 2 + dx + 5, cy - sh.shape[0] / 2 + dy + 10, a)
    over(base, im, cx - im.shape[1] / 2 + dx, cy - im.shape[0] / 2 + dy, a)
# ---------------- layers
@functools.lru_cache(maxsize=64)
def spk(fi):   # speaker cut-out, warm-desaturated, soft bottom
    a = cv2.imread(f"{D}/fr/{min(3586, max(1, fi + 1)):04d}.png", -1)
    if a is None: a = np.zeros((1280, 720, 4), np.uint8)
    a = a.astype(np.float32) / 255; rgb = a[..., :3][..., ::-1]; g = rgb.mean(2, keepdims=True)
    rgb = g + (rgb - g) * 0.55; rgb = np.clip((rgb - 0.03) * 1.25, 0, 1) * np.array([1.04, 1.0, 0.93], np.float32)
    al = cv2.GaussianBlur(a[..., 3], (0, 0), 1.0) * np.clip((905 - np.arange(1280)) / 130, 0, 1)[:, None]
    return np.dstack([rgb, al])
R = np.random.default_rng(31); BOK = np.stack([R.uniform(0, W, 26), R.uniform(0, H, 26), R.uniform(18, 70, 26), R.uniform(0.15, 0.6, 26), R.uniform(0, 6.28, 26)], 1)
def background(t, glow_y=900):
    img = np.empty((H, W, 3), np.float32); img[:] = CHAR
    yy, xx = np.mgrid[0:H:4, 0:W:4].astype(np.float32)
    g = np.exp(-(((xx - 540) / 520) ** 2 + ((yy - glow_y) / 620) ** 2)); g = cv2.resize(g, (W, H))
    img += g[..., None] * GOLD * 0.16
    lay = np.zeros((H // 2, W // 2), np.float32)
    for x, y, r, k, ph in BOK:
        cv2.circle(lay, (int((x + 12 * t * k) % W) // 2, int((y - 20 * t * k) % H) // 2), int(r) // 2, k * (0.6 + 0.4 * math.sin(t * 0.8 + ph)), -1, cv2.LINE_AA)
    lay = cv2.resize(cv2.GaussianBlur(lay, (0, 0), 6), (W, H)); img += lay[..., None] * GOLD * 0.22
    return img
@functools.lru_cache(maxsize=2)
def card(state):
    c = cv2.imread(f'{D}/plates/card_{state}.png', -1).astype(np.float32) / 255; c = np.dstack([c[..., :3][..., ::-1], c[..., 3]])
    ys, xs = np.where(c[..., 3] > 0.02); return c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def card_sprite(t):   # closed -> opens on «ميلاد مجيد»
    k = ease(seg(t, 4.1, 4.45)); cc, co = card('closed'), card('open')
    h = 520; a = cv2.resize(cc, (int(cc.shape[1] * h / cc.shape[0]), h)); b = cv2.resize(co, (int(co.shape[1] * h / co.shape[0]), h))
    if k <= 0: return a
    if k >= 1: return b
    wv = int(a.shape[1] * (1 - k) + b.shape[1] * k); a2 = cv2.resize(a, (wv, h)); b2 = cv2.resize(b, (wv, h)); return a2 * (1 - k) + b2 * k
def rot(img, deg):
    h, w = img.shape[:2]; M = cv2.getRotationMatrix2D((w / 2, h / 2), deg, 1.0)
    c, s = abs(M[0, 0]), abs(M[0, 1]); nw, nh = int(h * s + w * c), int(h * c + w * s); M[0, 2] += nw / 2 - w / 2; M[1, 2] += nh / 2 - h / 2
    return cv2.warpAffine(img, M, (nw, nh), flags=cv2.INTER_LINEAR)
def camz(img, z, fx=540, fy=960):
    M = np.float32([[z, 0, (1 - z) * fx], [0, z, (1 - z) * fy]]); return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
# ---------------- shots
def shot1(t):   # 0.0–6.5  يقولوا لي ميري كريسمس، ما معنى ميري كريسمس؟ ميلاد مجيد، ميلاد مَن؟ ميلاد يسوع
    img = background(t, 980)
    a = spk(int(t * FPS)); s = 1.5; a = cv2.resize(a, (int(720 * s), int(1280 * s)), interpolation=cv2.INTER_LINEAR)
    host = t >= 4.73; sx, sy = (0, 210) if host else (0, 430)
    over(img, shadow_of(a, 22, 0.45), sx + 16, sy + 20); over(img, a, sx, sy)
    # the card: glides in front of his chest, questions, turns, opens
    ki = eout(seg(t, 1.2, 2.0)); cx = -300 + (330 - -300) * ki; cy = 1600 + 110 * ease(seg(t, 4.5, 4.8)) - 30 * ease(seg(t, 4.8, 5.6))
    ang = 14 * (1 - ki) + 4 * math.sin(t * 1.3) + (6 * math.sin((t - 1.95) * 18) * (1 - seg(t, 1.95, 2.5)) if t > 1.95 else 0)
    if t > 3.05: ang += -8 * ease(seg(t, 3.05, 3.4)) * (1 - ease(seg(t, 3.6, 4.0)))
    if t > 1.15:
        cs = rot(card_sprite(t), ang); over(img, shadow_of(cs, 18, 0.6), cx - cs.shape[1] / 2 + 18, cy - cs.shape[0] / 2 + 26); over(img, cs, cx - cs.shape[1] / 2, cy - cs.shape[0] / 2)
    # slow constant camera drift; on «ميلاد يسوع» we dive into the opened card
    z = 1.0 + 0.04 * t / 6.5; kd = seg(t, 5.95, 6.55)
    if kd > 0: z *= 1 + 7 * kd ** 2.2; img = camz(img, z, cx + 40, cy)
    else: img = camz(img, z, 540, 1100)
    # words (top band, never on the face)
    word(img, 'يقولوا لي', 540, 420, 84, IVc, t, 0.1, 1.15, 500, 'rise')
    word(img, 'ميري كريسمس', 540, 420, 104, IVc, t, 1.3, 1.78, 700, 'slide')
    word(img, 'ما معنى', 540, 410, 190, GOLDc, t, 1.95, 2.88, 900, 'ask', glow=0.35)
    word(img, 'ميري كريسمس؟', 540, 420, 104, IVc, t, 3.05, 3.93, 700, 'ask')
    word(img, 'ميلاد مجيد', 540, 420, 150, GOLDc, t, 4.1, 4.63, 800, 'pop')
    word(img, 'ميلاد مَن؟', 540, 420, 150, IVc, t, 4.8, 5.73, 800, 'ask')
    word(img, 'ميلاد يسوع', 540, 420, 170, GOLDc, t, 5.9, 6.6, 900, 'pop', glow=0.35)
    return img
SC = [(0.0, 6.6, shot1)]
LOGO = None
def frame(fi):
    global LOGO
    t = fi / FPS; fn = [f for a, b, f in SC if a <= t < b]; img = (fn[0] if fn else SC[-1][2])(t)
    img = SG.halation(SG.bloom(img, 0.85, 18, 0.10), 0.8, 14, 0.14); img = SG.split_tone(img); img = SG.vignette(img, 0.5)
    if LOGO is None: LOGO = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (140, 140), interpolation=cv2.INTER_AREA)
    over(img, LOGO, W - 246, 108, 0.85 * seg(t, 0, 0.5))
    out = SG.grain(img, fi, 0.02)
    return (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)
def encode(a, b, path):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', path], stdin=subprocess.PIPE)
    for fi in range(a, b): p.stdin.write(frame(fi).tobytes())
    p.stdin.close(); p.wait()
if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        ts = [float(x) for x in sys.argv[2].split(',')]; ims = [cv2.resize(frame(int(x * FPS)), (270, 480)) for x in ts]
        for im, x in zip(ims, ts): cv2.putText(im, f'{x:.1f}', (6, 22), 0, 0.7, (255, 255, 0), 2)
        while len(ims) % 7: ims.append(np.zeros_like(ims[0]))
        cv2.imwrite(D + '/stills.jpg', np.vstack([np.hstack(ims[i:i + 7]) for i in range(0, len(ims), 7)])[..., ::-1])
    elif sys.argv[1] == 'part': encode(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
