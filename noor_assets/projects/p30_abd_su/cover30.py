from comp30 import *
t = 21.6; img = bg('ink'); circle(img, 540, 1250, 470, RED * 0.9); speaker(img, t, 0.5, 1.5, 700, 0, 1.0, 1.1, rng=(20.5, VOICE_END))
rr = np.zeros((H, W), np.float32); cv2.rectangle(rr, (0, 0), (W, 600), 1.0, -1); rr = cv2.GaussianBlur(rr, (0, 0), 60)[..., None]; img[:] = img * (1 - 0.8 * rr) + INK * 0.8 * rr
pop(img, 'فعلمتُ أني', 540, 330, 95, CRc, 9, 0, wght=600); pop(img, 'عبدُ سوء', 540, 520, 230, REDc, 9, 0, shadow=True)
en(img, 'Ibn al-Jawzi and the old man who came before the adhan', 680, 9, 0, CRc, 36)
img = SG.vignette(SG.halation(img, 0.8, 14, 0.18), 0.45); over(img, LOGO140(), W - 246, 108, 0.9)
cv2.imwrite('../delivery26/cover.jpg', (np.clip(img, 0, 1) * 255)[..., ::-1].astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93])
