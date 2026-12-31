# usage: prep.py <a> <b> [cut|clean] — remove burned captions (tophat text + shadow), then rembg cut-out -> fr/ or cleaned plate -> clean/
import cv2, numpy as np, os, glob, sys
mode = sys.argv[3] if len(sys.argv) > 3 else 'cut'
os.makedirs('fr', exist_ok=True); os.makedirs('clean', exist_ok=True)
if mode == 'cut':
    from rembg import new_session, remove; S = new_session('u2net_human_seg')
def decap(im):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); band = g[600:780]
    th = cv2.morphologyEx(band, cv2.MORPH_TOPHAT, cv2.getStructuringElement(cv2.MORPH_RECT, (13, 13)))
    m = ((th > 22) & (band > 120)).astype(np.uint8) * 255; n, lab, st, _ = cv2.connectedComponentsWithStats(m); keep = np.zeros_like(m)
    for k in range(1, n):
        if st[k, 4] < 1500 and st[k, 3] < 45: keep[lab == k] = 255
    keep = cv2.dilate(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)), 2)
    full = np.zeros(g.shape, np.uint8); full[600:780] = keep; return cv2.inpaint(im, full, 7, cv2.INPAINT_TELEA)
files = sorted(glob.glob('raw/*.png')); a, b = int(sys.argv[1]), int(sys.argv[2])
for f in files[a:b]:
    im = decap(cv2.imread(f)); name = os.path.basename(f)
    if mode == 'clean': cv2.imwrite('clean/' + name, im); continue
    rgba = remove(cv2.cvtColor(im, cv2.COLOR_BGR2RGB), session=S, post_process_mask=True)
    cv2.imwrite('fr/' + name, cv2.cvtColor(np.asarray(rgba), cv2.COLOR_RGBA2BGRA))
