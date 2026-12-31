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
    a = cv2.imread(f'{D}/fr/{max(1, fi + 1):04d}.png', -1)
    if a is None: a = np.zeros((1280, 720, 4), np.uint8)
    a = a.astype(np.float32) / 255; rgb = a[..., :3][..., ::-1]; g = rgb.mean(2, keepdims=True)
    rgb = np.clip((g - 0.04) * 1.2, 0, 1) * np.array([1.05, 1.0, 0.92], np.float32)   # warm monochrome
    xs = np.arange(720); al = cv2.GaussianBlur(a[..., 3], (0, 0), 1.0) * (np.clip((650 - np.arange(1280)) / 90, 0, 1) * np.clip(np.arange(1280) / 45, 0, 1))[:, None] * (np.clip(xs / 12, 0, 1) * np.clip((719 - xs) / 12, 0, 1))[None, :]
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
def head_cx_f(fi): return float(cx_track()[min(max(fi, 0), 629)])
def speaker(img, fi, scale, sy, rng, alpha=1.0, light=1.0):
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
    ar('٢٠٢٦' if year == 26 else '٢٠٢٧', int(h * 0.26), 900, (40, 32, 30, 255) if year == 26 else (190, 140, 60, 255), h * 0.48)
    ar('٣١' if year == 26 else '١', int(h * 0.12), 800, (120, 20, 24, 255) if year == 26 else (60, 50, 45, 255), h * 0.78)
    return np.asarray(im, np.float32) / 255
# ---------------- shots
def s1(u, d, fi):   # قبل نهاية عام — midnight clock behind him
    img = night(u, (540, 760)); mins = 57.6 + math.floor(u * 1.0) * 0.4 + 0.4 * eout(min(1, (u % 1.0) / 0.12))
    clock(img, 540, 760, 1000, mins, ease(seg(u, 0, 0.35)))
    speaker(img, fi, 1.6, 470 + 20 * u / d, (0, 72)); img = camz(img, 1.0 + 0.05 * u / d, 540, 900)
    word(img, 'قبل', 540, 300, 100, IVc, u, 0.25, d, 500, 'rise')
    word(img, 'نهاية', 540, 1560, 230, GOLDc, u, 0.85, d, 900, 'pop', glow=0.45)
    word(img, 'عام', 540, 1740, 110, IVc, u, 1.55, d, 600, 'rise')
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
EDL = [(0.0, 2.45, 's1'), (2.45, 4.75, 's2')]
SH = dict(s1=s1, s2=s2)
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
    bw = int(W * tt / max(DUR, 24.0)); img[150:156, :bw] = img[150:156, :bw] * 0.2 + np.array([0.93, 0.75, 0.41]) * 0.8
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
