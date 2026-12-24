#!/usr/bin/env python3
"""Cinematic finishing for float32 RGB frames (H,W,3) in 0..1. Import and call finish(img, fi)."""
import numpy as np, cv2
def split_tone(img, hi=(0.04, 0.0, -0.05), lo=(-0.004, 0.0, 0.01)):
    l = img.mean(2, keepdims=True); h = np.clip(l * 1.4, 0, 1)
    return img * (1 + h * np.array(hi, np.float32)) + (1 - h) * np.array(lo, np.float32)
def bloom(img, thr=0.8, sigma=20, k=0.2):
    b = np.clip(img - thr, 0, None); return img + cv2.GaussianBlur(b, (0, 0), sigma) * k
def halation(img, thr=0.75, sigma=16, k=0.25):
    b = np.clip(img.max(2, keepdims=True) - thr, 0, None) * np.array([1.0, 0.45, 0.2], np.float32)
    return img + cv2.GaussianBlur(b, (0, 0), sigma) * k
_V = {}
def vignette(img, s=0.55):
    H, W = img.shape[:2]
    if (H, W) not in _V:
        yy, xx = np.ogrid[0:H, 0:W]; d = np.sqrt(((xx - W / 2) / (W * 0.57)) ** 2 + ((yy - H / 2) / (H * 0.57)) ** 2)
        _V[(H, W)] = np.clip(1 - s * np.clip(d - 0.55, 0, 1) ** 1.5, 0, 1).astype(np.float32)[..., None]
    return img * _V[(H, W)]
_G = {}
def grain(img, fi, sigma=0.018):
    H, W = img.shape[:2]
    if (H, W) not in _G: _G[(H, W)] = [cv2.resize(np.random.default_rng(i).normal(0, sigma, (H // 2, W // 2)).astype(np.float32), (W, H)) for i in range(6)]
    return img + _G[(H, W)][fi % 6][..., None]
def finish(img, fi):
    return np.clip(grain(vignette(split_tone(halation(bloom(img)))), fi), 0, 1)
