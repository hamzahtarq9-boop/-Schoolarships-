#!/usr/bin/env python3
# P30 — «عبد سوء» red & white editorial reel: speaker cut-outs + 3D explainer plates + kinetic Arabic type
import sys, os, math, functools, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, '/home/user/-Schoolarships-/.claude/skills/3d-compositing-color-grade/scripts'); import grade as SG
W, H, FPS = 1080, 1920, 30
D = os.path.dirname(os.path.abspath(__file__)); A = '/home/user/-Schoolarships-/noor_assets/'
VOICE_END = 22.83; DUR = 25.8
CREAM = np.array([0.95, 0.93, 0.89], np.float32); RED = np.array([0.84, 0.05, 0.08], np.float32); INK = np.array([0.07, 0.06, 0.06], np.float32)
REDc, INKc, WHc, CRc = (214, 13, 20), (20, 17, 17), (255, 255, 255), (242, 237, 227)
def seg(t, a, b): return max(0.0, min(1.0, (t - a) / (b - a))) if b > a else float(t >= a)
def eout(x): return 1 - (1 - x) ** 3
def ease(x): return x * x * (3 - 2 * x)
def back(x):   # overshoot pop
    c = 1.9; x = min(max(x, 0), 1); return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
@functools.lru_cache(maxsize=16)
def F(size, wght=900, kind='ax'):
    if kind == 'en':
        f = ImageFont.truetype(A + 'fonts/CormorantGaramond-Italic[wght].ttf', size); f.set_variation_by_axes([600]); return f
    f = ImageFont.truetype(A + 'fonts/Alexandria[wght].ttf', size, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_axes([wght]); return f
@functools.lru_cache(maxsize=512)
def txt(s, size, col, wght=900, kind='ax'):
    f = F(size, wght, kind); kw = dict(direction='rtl', language='ar') if kind != 'en' else {}
    l, t, r, b = f.getbbox(s, **kw); pad = size // 3
    im = Image.new('RGBA', (r - l + 2 * pad, b - t + 2 * pad), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((pad - l, pad - t), s, font=f, fill=col + (255,), **kw)
    return np.asarray(im, np.float32) / 255
def over(base, rgba, x, y, alpha=1.0):
    h, w = rgba.shape[:2]; x, y = int(round(x)), int(round(y))
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0 or alpha <= 0: return
    s = rgba[y0 - y:y1 - y, x0 - x:x1 - x]; a = s[..., 3:4] * alpha
    base[y0:y1, x0:x1] = base[y0:y1, x0:x1] * (1 - a) + s[..., :3] * a
def pop(base, s, cx, cy, size, col, t, t0, wght=900, kind='ax', dur=0.35, shadow=False):
    k = seg(t, t0, t0 + dur)
    if k <= 0: return
    sc = back(k); im = txt(s, size, col, wght, kind)
    if abs(sc - 1) > 0.01: im = cv2.resize(im, None, fx=max(sc, 0.05), fy=max(sc, 0.05), interpolation=cv2.INTER_LINEAR)
    if shadow:
        sh = im.copy(); sh[..., :3] = 0; sh[..., 3] = cv2.GaussianBlur(sh[..., 3], (0, 0), 10) * 0.45
        over(base, sh, cx - sh.shape[1] / 2 + 6, cy - sh.shape[0] / 2 + 14 + (1 - eout(k)) * 30, min(1, k * 2))
    over(base, im, cx - im.shape[1] / 2, cy - im.shape[0] / 2 + (1 - eout(k)) * 30, min(1, k * 2))
def words(base, s, cx, cy, size, col, t, t0, span, keys=(), kcol=REDc, wght=900):
    """RTL word-by-word pop, keywords coloured"""
    ws = s.split(' '); ims = [txt(w, size, kcol if w in keys else col, wght) for w in ws]
    gap = -2 * (size // 3) + int(size * 0.26); tot = sum(i.shape[1] for i in ims) + gap * (len(ims) - 1); x = cx + tot / 2
    for j, (w, im) in enumerate(zip(ws, ims)):
        tw = t0 + span * j / max(1, len(ws)); k = seg(t, tw, tw + 0.3)
        if k > 0:
            sc = back(k); m = cv2.resize(im, None, fx=max(sc, .05), fy=max(sc, .05)) if abs(sc - 1) > .01 else im
            over(base, m, x - im.shape[1] / 2 - m.shape[1] / 2, cy - m.shape[0] / 2 + (1 - eout(k)) * 24, min(1, 2 * k))
        x -= im.shape[1] + gap
def en(base, s, cy, t, t0, col=INKc, size=38):
    k = eout(seg(t, t0, t0 + 0.4))
    if k > 0: im = txt(s, size, col, kind='en'); over(base, im, 540 - im.shape[1] / 2, cy - im.shape[0] / 2, k)
# ---------- sources
@functools.lru_cache(maxsize=48)
def spk(fi):   # RGBA cut-out 720x1280, B&W
    fi = max(1, min(683, fi + 1)); a = cv2.imread(f'{D}/fr/{fi:04d}.png', -1)
    if a is None: a = np.zeros((1280, 720, 4), np.uint8)
    a = a.astype(np.float32) / 255; g = cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2GRAY)
    g = np.clip((g - 0.04) * 1.55, 0, 1) ** 0.85
    al = a[..., 3]; al = cv2.GaussianBlur(al, (0, 0), 1.2)
    fade = np.clip((1250 - np.arange(1280)) / 260, 0, 1)[:, None]; al = al * fade
    return np.dstack([g, g, g, al])
@functools.lru_cache(maxsize=4)
def plate(n):
    im = cv2.imread(f'{D}/plates/{n}.png')
    if im is None: return np.full((H, W, 3), 0.5, np.float32)
    return cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)[..., ::-1].astype(np.float32) / 255
def cam(img, z, fx=540, fy=960):
    M = np.float32([[z, 0, (1 - z) * fx], [0, z, (1 - z) * fy]]); return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def circle(base, cx, cy, r, col, k=1.0):
    m = np.zeros((H, W), np.float32); cv2.circle(m, (int(cx), int(cy)), int(r), 1.0, -1, cv2.LINE_AA); m = m[..., None] * k
    base[:] = base * (1 - m) + col * m
def paper(col):
    img = np.empty((H, W, 3), np.float32); img[:] = col
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); img *= (1 - 0.12 * (((xx - 540) / 900) ** 2 + ((yy - 900) / 1300) ** 2))[..., None]
    return img
PAPER = {}
def bg(kind):
    if kind not in PAPER: PAPER[kind] = paper(CREAM if kind == 'cream' else INK if kind == 'ink' else RED)
    return PAPER[kind].copy()
@functools.lru_cache(maxsize=32)
def head_cx(a, b):   # median head centre (source px) over a scene -> keeps the face centred without jitter
    xs = []
    for fi in range(int(a * FPS), int(b * FPS), 6):
        al = spk(fi)[:560, :, 3]
        if al.sum() > 1000: xs.append((al.sum(0) * np.arange(720)).sum() / al.sum())
    return float(np.median(xs)) if xs else 360.0
def speaker(img, t, u, scale=1.5, dy=520, dx=0, z0=1.0, z1=1.05, rng=None):
    fi = int(t * FPS); a = spk(fi); z = scale * (z0 + (z1 - z0) * ease(u))
    a = cv2.resize(a, (int(720 * z), int(1280 * z)), interpolation=cv2.INTER_LINEAR)
    if rng: dx += (360 - head_cx(*rng)) * z
    x = 540 - a.shape[1] / 2 + dx; y = dy - (z - scale) * 300
    sh = a.copy(); sh[..., :3] = 0; sh[..., 3] = cv2.GaussianBlur(sh[..., 3], (0, 0), 18) * 0.35
    over(img, sh, x + 14, y + 18); over(img, a, x, y)
# ---------- scenes
def scene(n, t, a, b):
    u = seg(t, a, b); k0 = eout(seg(t, a, a + 0.3)); settle = 1.06 - 0.06 * k0
    if n == 's1':   # كان ابن الجوزي
        img = bg('cream'); circle(img, 540, 1080, 400 * back(seg(t, a, a + 0.5)), RED)
        speaker(img, t, u, rng=(a, b)); words(img, 'كان', 540, 330, 70, INKc, t, 0.3, 0.2, wght=500)
        pop(img, 'ابن الجوزي', 540, 470, 150, REDc, t, 0.6, shadow=True); en(img, 'Ibn al-Jawzi (d. 597 AH)', 590, t, 1.0)
    elif n == 'arch':   # رأى إنسانًا مسنًّا يدخل الصلاة قبل الأذان
        img = cam(plate('arch'), 1.0 + 0.12 * ease(u), 540, 900)
        words(img, 'رأى إنسانًا مسنًّا', 540, 330, 72, INKc, t, 2.0, 0.6, keys=('مسنًّا',), wght=600)
        pop(img, 'يدخل الصلاة', 540, 470, 130, INKc, t, 3.3, shadow=True); pop(img, 'قبل الأذان', 540, 620, 130, REDc, t, 3.75, shadow=True)
        en(img, 'He saw an old man entering prayer before the adhan', 730, t, 3.6)
    elif n == 's3':   # فقال له: أذّنت للصلاة؟
        img = bg('ink'); circle(img, 540, 1080, 430 * back(seg(t, a, a + 0.5)), RED * 0.9)
        speaker(img, t, u, 1.65, 500, 0, 1.0, 1.06, rng=(a, b))
        words(img, 'فقال له:', 540, 320, 70, CRc, t, 5.0, 0.25, wght=500)
        pop(img, 'أذّنتَ', 540, 460, 150, REDc, t, 5.6); pop(img, 'للصلاة؟', 540, 640, 110, WHc, t, 5.85)
        en(img, '"Has the adhan been called?"', 750, t, 5.9, CRc)
    elif n == 'clock':   # والصلاة لم يحن.. لسه وقتها.. فاضل نص ساعة
        img = bg('cream'); cx, cy, R = 540, 1180, 330
        circle(img, cx + 10, cy + 22, R + 30, INK * 0.0 + CREAM * 0.8)   # soft drop
        circle(img, cx, cy, R + 26, RED); circle(img, cx, cy, R, np.array([0.98, 0.97, 0.95], np.float32))
        kw = seg(t, 9.2, 9.9)   # 30-minute wedge
        if kw > 0:
            m = np.zeros((H, W), np.float32); cv2.ellipse(m, (cx, cy), (R - 18, R - 18), -90, 0, 180 * eout(kw), 1.0, -1, cv2.LINE_AA)
            img[:] = img * (1 - m[..., None] * 0.85) + RED * m[..., None] * 0.85
        for i in range(12):
            an = i * math.pi / 6; r0 = R - (40 if i % 3 == 0 else 26)
            cv2.line(img, (int(cx + r0 * math.sin(an)), int(cy - r0 * math.cos(an))), (int(cx + (R - 12) * math.sin(an)), int(cy - (R - 12) * math.cos(an))), tuple(INK.tolist()), 9 if i % 3 == 0 else 5, cv2.LINE_AA)
        spin = min(t, 8.4)   # hands race then stop at "لسه وقتها"
        mh = (spin - 6.4) * 2.4 * math.pi + math.pi * 0.0; hh = mh / 12 + math.pi * 1.5
        for ang, L, th in ((hh, R * 0.5, 16), (mh, R * 0.78, 10)):
            cv2.line(img, (cx, cy), (int(cx + L * math.sin(ang)), int(cy - L * math.cos(ang))), tuple(INK.tolist()), th, cv2.LINE_AA)
        circle(img, cx, cy, 20, RED)
        if t < 9.15:
            words(img, 'والصلاة', 540, 330, 80, INKc, t, 6.6, 0.1, wght=600)
            pop(img, 'لم يحِن', 540, 470, 150, REDc, t, 7.5, shadow=True)
            pop(img, 'لسه وقتها!', 540, 640, 90, INKc, t, 8.2, wght=700); en(img, '"Prayer time has not come yet"', 740, t, 7.8)
        else:
            words(img, 'فاضل', 540, 330, 80, INKc, t, 9.2, 0.1, wght=600)
            pop(img, 'نص ساعة', 540, 480, 160, REDc, t, 9.45, shadow=True); en(img, '"Half an hour is left"', 620, t, 9.5)
    elif n == 's5':   # فقال له
        img = bg('cream'); circle(img, 540, 1080, 400, RED); speaker(img, t, u, 1.5, 520, 0, 1.04, 1.08, rng=(a, b))
        pop(img, 'فقال له', 540, 430, 140, INKc, t, 10.2, shadow=True); en(img, 'He replied', 560, t, 10.4)
    elif n == 'minaret':   # أنتظره يناديني حتى أذهب إليه
        img = cam(plate('minaret'), 1.0 + 0.1 * ease(u), 540, 900)
        bx, by = 520, 700   # balcony (approx); rings of the call
        for i in range(5):
            v = ((t - 11.2) * 0.55 + i / 5) % 1
            if t > 11.2:
                m = np.zeros((H, W), np.float32); cv2.circle(m, (bx, by), int(60 + v * 700), 1.0, 5, cv2.LINE_AA)
                img += m[..., None] * (1 - v) * 0.55
        words(img, 'أنتظره', 540, 270, 90, CRc, t, 11.3, 0.1, wght=700)
        pop(img, 'يناديني', 540, 470, 170, WHc, t, 11.75, shadow=True)
        words(img, 'حتى أذهب إليه', 540, 1650, 80, CRc, t, 13.2, 0.5, keys=('إليه',), kcol=WHc, wght=600)
        en(img, '"I wait for Him to call me"', 610, t, 12.0, CRc)
    elif n == 's7':   # الشيخ الثاني: هو أنا لسه هنتظر إن ربنا يقول لي حيّ
        img = bg('ink'); circle(img, 540, 1020, 420 * back(seg(t, a, a + 0.5)), RED * 0.9)
        speaker(img, t, u, 1.55, 500, 0, 1.0, 1.07, rng=(a, b))
        if t < 17.4:
            words(img, 'هو أنا لسه هنتظر', 540, 330, 80, CRc, t, 15.2, 0.7, keys=('هنتظر',), wght=700)
            words(img, 'إن ربنا يقول لي', 540, 470, 80, CRc, t, 16.1, 0.7, keys=('ربنا',), wght=700)
            en(img, '"Should I wait until my Lord tells me…"', 580, t, 15.6, CRc)
        else:
            pop(img, 'حَيَّ', 540, 430, 260, REDc, t, 17.5, shadow=True); pop(img, 'على الصلاة', 540, 620, 70, CRc, t, 17.75, wght=500)
    elif n == 'rug':   # عشان أذهب إليه
        img = cam(plate('rug'), 1.0 + 0.14 * ease(u), 540, 1050)
        words(img, 'عشان', 540, 330, 80, CRc, t, 18.6, 0.1, wght=600); pop(img, 'أذهب إليه', 540, 480, 150, WHc, t, 18.85, shadow=True)
        en(img, '"…so that I go to Him?"', 610, t, 19.0, CRc)
    elif n == 's9':   # قال ابن الجوزي
        img = bg('cream'); circle(img, 540, 1080, 400, RED); speaker(img, t, u, 1.5, 520, 0, 1.06, 1.1, rng=(a, b))
        words(img, 'قال', 540, 330, 70, INKc, t, 19.6, 0.1, wght=500); pop(img, 'ابن الجوزي', 540, 470, 150, REDc, t, 19.75, shadow=True)
    elif n == 's10':   # فعلمت أني عبد سوء
        img = bg('ink'); speaker(img, t, u, 1.85, 420, 0, 1.0, 1.1, rng=(a, b))
        rr = np.zeros((H, W), np.float32); cv2.rectangle(rr, (0, 0), (W, 760), 1.0, -1); rr = cv2.GaussianBlur(rr, (0, 0), 60)[..., None]
        img[:] = img * (1 - 0.75 * rr) + INK * 0.75 * rr
        words(img, 'فعلمتُ أني', 540, 300, 85, CRc, t, 20.6, 0.4, wght=600)
        pop(img, 'عبدُ سوء', 540, 470, 200, REDc, t, 21.2, shadow=True, dur=0.4)
        en(img, '"So I knew I was a bad servant"', 600, t, 21.4, CRc)
    elif n == 'end':
        img = bg('red'); te = t - VOICE_END
        logo = cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255
        k = eout(seg(te, 0.1, 0.8)); px = int(380 * (0.85 + 0.15 * k)); over(img, cv2.resize(logo, (px, px)), 540 - px / 2, 560 - px / 2, k)
        pop(img, 'لا تنتظر النداء', 540, 940, 95, CRc, t, VOICE_END + 0.5, wght=600)
        pop(img, 'كُن السابق', 540, 1100, 170, WHc, t, VOICE_END + 0.9, shadow=True)
        en(img, "Don't wait to be called — be the one who comes first", 1270, t, VOICE_END + 1.3, CRc)
        pop(img, 'شارِك تُؤجَر', 540, 1400, 54, CRc, t, VOICE_END + 1.8, wght=600)
        k3 = eout(seg(t, VOICE_END + 2.1, VOICE_END + 2.5))
        if k3 > 0:
            im = txt('@noor.wasakina', 44, CRc, kind='en'); pw = im.shape[1] + 50
            cv2.rectangle(img, (540 - pw // 2, 1470), (540 + pw // 2, 1550), tuple((CREAM * k3 + RED * (1 - k3)).tolist()), 3, cv2.LINE_AA)
            over(img, im, 540 - im.shape[1] / 2, 1510 - im.shape[0] / 2, k3)
    else: img = bg('cream')
    if n not in ('end',): img = cam(img, settle)   # cut settle
    return img
SC = [(0.0, 2.0, 's1'), (2.0, 4.6, 'arch'), (4.6, 6.4, 's3'), (6.4, 10.1, 'clock'), (10.1, 11.1, 's5'), (11.1, 14.22, 'minaret'),
      (14.22, 18.25, 's7'), (18.25, 19.5, 'rug'), (19.5, 20.5, 's9'), (20.5, VOICE_END, 's10'), (VOICE_END, DUR, 'end')]
CUTS = [a for a, b, n in SC[1:]]
GR = [np.random.default_rng(i).normal(0, 0.022, (H // 2, W // 2)).astype(np.float32) for i in range(6)]
def frame(fi):
    t = fi / FPS; i = max(j for j, (a, b, n) in enumerate(SC) if a <= t or j == 0); a, b, n = SC[i]
    img = scene(n, t, a, b)
    img = SG.halation(SG.bloom(img, 0.85, 18, 0.12), 0.8, 14, 0.18)
    fk = max([seg(t, c, c + 0.03) * (1 - seg(t, c + 0.03, c + 0.2)) for c in CUTS] + [0]); img = img + fk * 0.35
    ik = seg(t, 21.2, 21.25) * (1 - seg(t, 21.25, 21.7)); img = img + ik * 0.5 * RED   # impact flash on عبد سوء
    img = SG.vignette(img, 0.45)
    if t < VOICE_END:   # progress bar + logo
        fw = int(960 * min(t / VOICE_END, 1)); img[147:153, 60:1020] = img[147:153, 60:1020] * 0.6 + 0.15
        img[147:153, 60:60 + fw] = RED if n not in ('minaret', 'end') else 1.0
        lg = LOGO140(); over(img, lg, W - 246, 108, 0.9)
    out = img + cv2.resize(GR[fi % 6], (W, H))[..., None]
    if fi == 0: out = out * 0.6 + 0.4
    out *= 1 - seg(t, DUR - 0.5, DUR)
    return (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)
@functools.lru_cache(maxsize=1)
def LOGO140():
    return cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (140, 140), interpolation=cv2.INTER_AREA)
def encode(a, b, path):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', path], stdin=subprocess.PIPE)
    for fi in range(a, b): p.stdin.write(frame(fi).tobytes())
    p.stdin.close(); p.wait()
if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        ts = [float(x) for x in sys.argv[2].split(',')]; ims = [cv2.resize(frame(int(x * FPS)), (270, 480)) for x in ts]
        while len(ims) % 7: ims.append(np.zeros_like(ims[0]))
        cv2.imwrite(D + '/stills.jpg', np.vstack([np.hstack(ims[i:i + 7]) for i in range(0, len(ims), 7)])[..., ::-1])
    elif sys.argv[1] == 'big': cv2.imwrite(D + '/big.jpg', frame(int(float(sys.argv[2]) * FPS))[..., ::-1])
    elif sys.argv[1] == 'part': encode(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
