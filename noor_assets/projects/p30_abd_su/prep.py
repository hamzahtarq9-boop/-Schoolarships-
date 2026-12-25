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
    band = im[300:395]; hsv = cv2.cvtColor(band, cv2.COLOR_BGR2HSV)
    m = ((hsv[..., 2] > 175) & (hsv[..., 1] < 60)).astype(np.uint8) * 255
    m = cv2.dilate(m, np.ones((5, 5), np.uint8), 2)
    full = np.zeros(im.shape[:2], np.uint8); full[300:395] = m
    im = cv2.inpaint(im, full, 5, cv2.INPAINT_TELEA)
    big = cv2.resize(im, (720, 1280), interpolation=cv2.INTER_LANCZOS4)
    big = cv2.addWeighted(big, 1.5, cv2.GaussianBlur(big, (0, 0), 2.0), -0.5, 0)
    rgba = remove(cv2.cvtColor(big, cv2.COLOR_BGR2RGB), session=S, post_process_mask=True)
    cv2.imwrite(out, cv2.cvtColor(np.asarray(rgba), cv2.COLOR_RGBA2BGRA))
