#!/usr/bin/env python3
"""Bilingual kinetic caption helpers (RTL Arabic via raqm + LTR English). base images are float32 RGB 0..1, 1080x1920."""
import functools, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
FONTS = '/home/user/-Schoolarships-/noor_assets/fonts/'
CREAM, LGOLD, SAND = (248, 240, 222), (255, 226, 160), (214, 206, 186)
def seg(t, a, b): return max(0.0, min(1.0, (t - a) / (b - a))) if b > a else float(t >= a)
def eout(x): return 1 - (1 - x) ** 3
@functools.lru_cache(maxsize=32)
def F(kind, size):
    if kind == 'ar': return ImageFont.truetype(FONTS + 'Amiri-Bold.ttf', size, layout_engine=ImageFont.Layout.RAQM)
    if kind == 'rq': return ImageFont.truetype(FONTS + 'ArefRuqaa-Bold.ttf', size, layout_engine=ImageFont.Layout.RAQM)
    f = ImageFont.truetype(FONTS + 'CormorantGaramond-Italic[wght].ttf', size)
    try: f.set_variation_by_axes([600])
    except Exception: pass
    return f
@functools.lru_cache(maxsize=1024)
def word_img(w, kind, size, col):
    f = F(kind, size); kw = dict(direction='rtl', language='ar') if kind != 'en' else {}
    l, t, r, b = f.getbbox(w, **kw); pad = size // 2
    im = Image.new('RGBA', (r - l + 2 * pad, int(size * 1.9)), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((pad - l, int(size * 0.35)), w, font=f, fill=col + (255,), **kw)
    return np.asarray(im, np.float32) / 255, r - l, pad
def over(base, rgba, x, y, alpha=1.0):
    H, W = base.shape[:2]; h, w = rgba.shape[:2]; x, y = int(round(x)), int(round(y))
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0: return
    s = rgba[y0 - y:y1 - y, x0 - x:x1 - x]; a = s[..., 3:4] * alpha
    base[y0:y1, x0:x1] = base[y0:y1, x0:x1] * (1 - a) + s[..., :3] * a
def ar_line(base, s, y, size, t, t0, dur, keys=(), kind='ar', center=540, col=CREAM):
    words = s.split(' '); imgs = [word_img(w, kind, size, LGOLD if any(k in w for k in keys) else col) for w in words]
    gap = int(size * 0.28); total = sum(i[1] for i in imgs) + gap * (len(imgs) - 1); x = center + total / 2
    for j, (a, wd, pad) in enumerate(imgs):
        tw = t0 + dur * (j / max(1, len(words))) * 0.75; k = eout(seg(t, tw, tw + 0.35))
        if k > 0:
            if any(kk in words[j] for kk in keys):
                g = cv2.GaussianBlur(a[..., 3], (0, 0), 12)[..., None] * np.array(LGOLD, np.float32) / 255
                yy, xx = int(y - a.shape[0] / 2 + (1 - k) * 18), int(x - wd - pad)
                h, w = g.shape[:2]; ys, xs = max(0, yy), max(0, xx)
                base[ys:yy + h, xs:xx + w] += g[ys - yy:, xs - xx:][:base.shape[0] - ys, :base.shape[1] - xs] * 0.35 * k
            over(base, a, x - wd - pad, y - a.shape[0] / 2 + (1 - k) * 18, k)
        x -= wd + gap
def en_line(base, s, y, size, k):
    if k > 0: a, wd, pad = word_img(s, 'en', size, SAND); over(base, a, 540 - wd / 2 - pad, y - a.shape[0] / 2, k)
def backing(base, y0, y1, k=1.0):
    H, W = base.shape[:2]; m = np.zeros((H, W), np.float32)
    cv2.ellipse(m, (W // 2, int((y0 + y1) / 2)), (560, int((y1 - y0) / 2 + 60)), 0, 0, 360, 1, -1)
    base *= 1 - cv2.GaussianBlur(m, (0, 0), 50)[..., None] * 0.55 * k
def tracked(base, rgba, M, x, y, alpha=1.0):
    """place a title sprite at plate coords (x,y) after the shot's 2x3 camera matrix M (same as the Ken Burns warp)."""
    p = M @ np.array([x, y, 1.0]); s = float(np.sqrt(abs(np.linalg.det(M[:, :2]))))
    spr = cv2.resize(rgba, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    over(base, spr, p[0] - spr.shape[1] / 2, p[1] - spr.shape[0] / 2, alpha)
