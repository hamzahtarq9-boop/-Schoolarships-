#!/usr/bin/env python3
# P35 — هذا جزاء رجال الفجر. Real footage (source page: رجال الفجر), quote by zeyneb_bz. Linear edit, original audio.
import sys, subprocess, numpy as np, cv2
sys.path.insert(0, '/tmp/claude-0/s/165850043902/scratchpad/p31'); _a = sys.argv; sys.argv = ['x', 'none']
import comp31 as C; sys.argv = _a
from comp31 import W, H, FPS, seg, ease, over, GOLDc, IVc, SG, A
D = '/tmp/claude-0/s/165850043902/scratchpad/p35'; MASK = cv2.imread(D + '/mask.png', 0); SRC_N = 1648; DUR = 59.5
GREEN = (120, 214, 150)
def word(img, s, cx, cy, size, col, u, t0, t1, wght, mode, glow=0.0):   # auto-fit to 920 px wide
    l, t, r, b = C.F(size, wght).getbbox(s, direction='rtl', language='ar'); w = r - l
    if w > 920: size = int(size * 920 / w)
    C.word(img, s, cx, cy, size, col, u, t0, t1, wght, mode, glow=glow)
# (t0, t1, [(text, y, size, col, wght, delay)], zoom-centre-y)
TX = [(0.2, 4.8, [('هذا جزاء', 1330, 100, IVc, 700, 0.0), ('رجال الفجر', 1540, 190, GOLDc, 900, 0.6)]),
      (5.0, 9.8, [('ما درجة الإيمان', 1340, 120, IVc, 800, 0.0), ('في قلوبهم', 1545, 150, GOLDc, 900, 0.7)]),
      (10.0, 15.8, [('ليلامسها خبر زيارة', 1340, 100, IVc, 700, 0.0), ('بيت الله', 1545, 190, GOLDc, 900, 0.8)]),
      (16.0, 21.8, [('بهذه', 1330, 100, IVc, 700, 0.0), ('الحُرقة', 1545, 220, GOLDc, 900, 0.5)]),
      (22.0, 27.8, [('وهذا الحنين…', 1340, 120, IVc, 800, 0.0), ('وهذا الشوق!!', 1545, 160, GOLDc, 900, 1.2)]),
      (28.0, 32.6, [('ما شاء الله', 1330, 140, GOLDc, 900, 0.0), ('لا قوة إلا بالله', 1545, 110, IVc, 800, 0.8)]),
      (33.2, 37.6, [('أطفالٌ بعمر الورود', 1500, 120, IVc, 800, 0.3)]),
      (37.8, 43.4, [('تقدّر الله حقّ قدره', 1340, 110, GOLDc, 900, 0.0), ('وتعظّم مكانته', 1545, 120, IVc, 800, 1.0)]),
      (43.6, 49.2, [('من هنا', 1330, 100, IVc, 700, 0.0), ('تبدأ القوة', 1545, 180, GOLDc, 900, 0.6)]),
      (49.4, 54.9, [('من هنا', 1330, 100, IVc, 700, 0.0), ('يبدأ النصر', 1545, 190, GOLDc, 900, 0.6)])]
CUTS = [0, 3.0, 7.5, 10.0, 13.5, 16.0, 23.0, 30.0, 33.0, 37.0, 43.0, 49.0]
_cap = None; _pos = -1
def src_frame(i):
    global _cap, _pos
    i = min(i, SRC_N - 1)
    if _cap is None or i != _pos + 1: _cap = cv2.VideoCapture(D + '/src.mp4'); _cap.set(cv2.CAP_PROP_POS_FRAMES, i)
    ok, f = _cap.read(); _pos = i; return f
def footage(fo):
    t = fo / FPS; f = src_frame(fo); f = cv2.inpaint(f, MASK, 7, cv2.INPAINT_TELEA)
    f = cv2.resize(f, (W, H), interpolation=cv2.INTER_LANCZOS4)[..., ::-1].astype(np.float32) / 255
    k = max(c for c in CUTS if c <= t); u = (t - k); idx = CUTS.index(k); z = 1.0 + 0.012 * u if idx % 2 == 0 else 1.07 - 0.012 * u
    M = cv2.getRotationMatrix2D((540, 900), 0, max(1.0, z)); f = cv2.warpAffine(f, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    # sujud: gentle slow push + warmth
    if 33.0 <= t < 37.0: f = f * (1 + 0.08 * ease(seg(t, 33, 34))) 
    return f
def grade(img):
    img = img ** 1.05; l = img.mean(2, keepdims=True); img = l + (img - l) * 0.9
    img = img * np.array([1.04, 1.0, 0.93], np.float32); img = SG.split_tone(img, (0.04, 0.01, -0.04), (-0.01, 0.0, 0.02))
    img = SG.halation(SG.bloom(img, 0.85, 18, 0.1), 0.8, 14, 0.12); return SG.vignette(img, 0.55)
yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]; BACK = np.clip((yy - 0.58) / 0.14, 0, 1) * np.clip((0.97 - yy) / 0.08, 0, 1) * 0.72
def endcard(u, img):
    img = img * (1 - 0.85 * ease(seg(u, 0, 0.8)))
    lg = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (260, 260), interpolation=cv2.INTER_AREA)
    over(img, lg, 410, 360, ease(seg(u, 0.2, 0.8)))
    for i, (s, y, sz, col, wg) in enumerate([('اللهم تقبّل منهم', 800, 120, GOLDc, 900), ('وارضَ عنهم', 960, 105, IVc, 800), ('ولا تحرمنا من فضلك الواسع', 1110, 86, IVc, 700)]):
        word(img, s, 540, y, sz, col, u, 0.5 + 0.6 * i, 99, wg, 'rise', glow=0.3 if i == 0 else 0)
    word(img, 'هذا جزاء رجال الفجر', 540, 1400, 90, GREEN, u, 2.3, 99, 900, 'rise', glow=0.3); word(img, 'نور وسكينة · @noor.wasakina', 540, 1545, 52, IVc, u, 2.8, 99, 600, 'rise')
    return img
LOGO = None
def frame(fo):
    global LOGO
    t = fo / FPS; end = t >= 55.0
    img = grade(footage(min(fo, SRC_N - 1)))
    if not end: img = img * (1 - BACK)
    else: img = endcard(t - 55.0, img)
    for t0, t1, items in TX:
        if t0 <= t < t1 + 0.4:
            for s, y, sz, col, wg, dl in items: word(img, s, 540, y, sz, col, t - t0, dl, t1 - t0, wg, 'rise', glow=0.35 if col == GOLDc else 0)
    if LOGO is None: LOGO = cv2.resize(cv2.imread(A + 'logo/logo_transparent.png', -1)[..., [2, 1, 0, 3]].astype(np.float32) / 255, (140, 140), interpolation=cv2.INTER_AREA)
    if not end: over(img, LOGO, W - 246, 108, 0.85 * seg(t, 0, 0.5))
    bw = int(W * t / DUR); img[150:156, :bw] = img[150:156, :bw] * 0.2 + np.array([0.93, 0.75, 0.41]) * 0.8
    return (np.clip(SG.grain(img, fo, 0.016), 0, 1) * 255 + .5).astype(np.uint8)
def encode(a, b, path):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', path], stdin=subprocess.PIPE)
    for fi in range(a, b): p.stdin.write(frame(fi).tobytes())
    p.stdin.close(); p.wait()
if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        ts = [float(x) for x in sys.argv[2].split(',')]; ims = [cv2.resize(frame(int(x * FPS)), (216, 384)) for x in ts]
        for im, x in zip(ims, ts): cv2.putText(im, f'{x:.1f}', (6, 22), 0, 0.7, (255, 255, 0), 2)
        while len(ims) % 10: ims.append(np.zeros_like(ims[0]))
        cv2.imwrite(D + '/stills.jpg', np.vstack([np.hstack(ims[i:i + 10]) for i in range(0, len(ims), 10)])[..., ::-1])
    elif sys.argv[1] == 'part': encode(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
