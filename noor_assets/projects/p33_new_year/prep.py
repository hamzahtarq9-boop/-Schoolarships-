# extract frames, remove burned captions (inpaint), cut out speaker (rembg) -> fr/NNNN.png (RGBA, 720x1280)
import cv2, numpy as np, subprocess, os, glob, sys
from rembg import new_session, remove
os.makedirs('raw', exist_ok=True); os.makedirs('fr', exist_ok=True)
if not glob.glob('raw/*.png'):
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', 'src.mp4', 'raw/%04d.png'], check=True)
S = new_session('u2net_human_seg')
files = sorted(glob.glob('raw/*.png')); a, b = int(sys.argv[1]), int(sys.argv[2])
for f in files[a:b]:
    out = 'fr/' + os.path.basename(f)
    if os.path.exists(out): continue
    im = cv2.imread(f)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); band = g[620:760]
    th = cv2.morphologyEx(band, cv2.MORPH_TOPHAT, cv2.getStructuringElement(cv2.MORPH_RECT, (11, 11)))
    m = ((th > 40) & (band > 150)).astype(np.uint8) * 255; m = cv2.dilate(m, np.ones((3, 3), np.uint8), 2)
    full = np.zeros(im.shape[:2], np.uint8); full[620:760] = m
    big = cv2.inpaint(im, full, 4, cv2.INPAINT_TELEA)
    rgba = remove(cv2.cvtColor(big, cv2.COLOR_BGR2RGB), session=S, post_process_mask=True)
    cv2.imwrite(out, cv2.cvtColor(np.asarray(rgba), cv2.COLOR_RGBA2BGRA))
