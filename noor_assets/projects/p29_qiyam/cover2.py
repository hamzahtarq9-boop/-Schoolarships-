from comp import *
img = cam(char('sujud'), 0.0, 1.04, 1.04, 540, 1200)
radial_glow(img, 100, 1380, 230, (1.0, 0.62, 0.28), 0.1); snow(img, 2.0, 0.9, 50, mask=winmask()); motes(img, 3.0, 400, 900, 0.6, 50, 500)
img = SG.halation(SG.bloom(img, 0.82, 20, 0.16), 0.78, 16, 0.22); img = grade(img) * vign(); backing(img, 260, 720, 1.2)
ar_line(img, 'تترك دِفا فراشك', 380, 120, 9, 0, 0.01, keys=('دِفا',), kind='rq', glow=0.5, col=CREAM)
ar_line(img, 'الليلة، لله؟', 540, 120, 9, 0, 0.01, keys=('لله؟',), kind='rq', glow=0.6, col=LGOLD)
en_line(img, 'Would you leave a warm bed tonight, for Allah?', 670, 44, 1)
over(img, logo_s(140), W - 246, 108, 0.9)
Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)).save('../delivery25/cover.jpg', quality=93)
