#!/usr/bin/env python3
"""contact_sheet.py VIDEO OUT.jpg [fps=2] [cols=14] — labelled frame grid for analysing a reference."""
import sys, subprocess, tempfile, glob, os
import cv2, numpy as np
v, out = sys.argv[1], sys.argv[2]; fps = sys.argv[3] if len(sys.argv) > 3 else '2'; cols = int(sys.argv[4]) if len(sys.argv) > 4 else 14
d = tempfile.mkdtemp()
subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', v, '-vf', f'fps={fps},scale=180:-1', f'{d}/%04d.png'], check=True)
ims = [cv2.putText(cv2.imread(f), f'{i / float(fps):.1f}', (3, 18), 0, 0.6, (0, 255, 255), 2) for i, f in enumerate(sorted(glob.glob(d + '/*.png')))]
while len(ims) % cols: ims.append(np.zeros_like(ims[0]))
cv2.imwrite(out, np.vstack([np.hstack(ims[i:i + cols]) for i in range(0, len(ims), cols)]), [cv2.IMWRITE_JPEG_QUALITY, 70])
print(out)
