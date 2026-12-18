"""post.py: light channels → a phosphor screen (stateless, so frames render in parallel slices).

  1. colour: each channel gets its phosphor colour (beam green, paler green for text, white-hot
     cores, amber for the extra);
  2. bloom: Gaussian blurs on 1/2 … 1/16 size copies, added back; text blooms faintly so it stays crisp;
  3. where light piles up it turns towards white, through a soft shoulder instead of clipping;
  4. the screen: near-black, faint green ambient falloff, vignette, the subtitle scrim, dither.
"""
import cv2
import numpy as np

W, H = 1920, 1080
BG = np.array([0x01, 0x04, 0x02], np.float32) / 255
AMBI = np.array([0x0B, 0x24, 0x12], np.float32) / 255
P_TR = np.array([0x4D, 0xFF, 0x88], np.float32) / 255
P_UI = np.array([0x8D, 0xFF, 0xB0], np.float32) / 255
P_HOT = np.array([0xE6, 0xFF, 0xEC], np.float32) / 255
P_AMB = np.array([0xFF, 0xB5, 0x47], np.float32) / 255
BLOOM = [(2, 1.2, 0.50), (4, 2.0, 0.42), (8, 2.6, 0.30), (16, 3.0, 0.20)]

_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_rc = np.sqrt((_xx - 960) ** 2 + ((_yy - 560) * 1.15) ** 2)
_amb = np.clip(1 - _rc / 1150, 0, 1) ** 1.8
_rv = np.sqrt((_xx - 960) ** 2 + ((_yy - 540) * 1.35) ** 2)
VIG = (1 - 0.5 * np.clip((_rv - 640) / 700, 0, 1) ** 1.6)[..., None].astype(np.float32)
SCREEN = (BG[None, None] + AMBI[None, None] * _amb[..., None] * 0.55).astype(np.float32)
del _yy, _xx, _rc, _rv


def _bloom(src):
    acc = None
    for ds, sg, w in BLOOM:
        sm = cv2.resize(src, (W // ds, H // ds), interpolation=cv2.INTER_AREA)
        sm = cv2.GaussianBlur(sm, (0, 0), sg)
        up = cv2.resize(sm, (W, H), interpolation=cv2.INTER_LINEAR)
        acc = up * w if acc is None else cv2.addWeighted(acc, 1.0, up, w, 0)
    return acc


def phosphor(ch, k, gain=1.0, screen=1.0):
    """ch: dict of uint8 (H, W) channels. Returns uint8 RGB (H, W, 3)."""
    f = {n: ch[n].astype(np.float32) * (1 / 255) for n in ('beam', 'ui', 'hot', 'amb')}
    tr, ui, hot, am = f['beam'], f['ui'], f['hot'], f['amb']
    light = np.empty((H, W, 3), np.float32)
    src = np.empty((H, W, 3), np.float32)
    for i in range(3):
        light[..., i] = tr * P_TR[i] + ui * (P_UI[i] * 0.92) + hot * P_HOT[i] + am * P_AMB[i]
        src[..., i] = tr * P_TR[i] + hot * (P_HOT[i] * 1.3) + ui * (P_UI[i] * 0.2) + am * (P_AMB[i] * 0.9)
    out = light + _bloom(src) * 0.95
    if gain != 1.0: out *= gain
    scrim = ch['scrim']
    if scrim.any():
        s = cv2.GaussianBlur(cv2.resize(scrim, (W // 4, H // 4), interpolation=cv2.INTER_AREA).astype(np.float32) / 255, (0, 0), 5)
        s = cv2.resize(s, (W, H), interpolation=cv2.INTER_LINEAR)[..., None]
        out = out * (1 - 0.82 * s)
        out += SCREEN * screen * (1 - 0.6 * s)
    else:
        out += SCREEN * screen
    sub = ch['sub']
    if sub.any():   # subtitles sit on the scrim, in front of it
        sf = sub.astype(np.float32) * (1 / 255)
        for i in range(3): out[..., i] += sf * P_UI[i] * 0.95
    lum = out.max(axis=2, keepdims=True)
    out += np.clip(lum - 0.9, 0, None) * 0.3
    k_ = 0.78
    out = np.where(out < k_, out, k_ + (1 - k_) * (1 - np.exp(-(out - k_) / (1 - k_))))
    out *= VIG
    rng = np.random.default_rng(k)
    out += (rng.random((H, W, 1), dtype=np.float32) - 0.5) * (1.6 / 255)
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)
