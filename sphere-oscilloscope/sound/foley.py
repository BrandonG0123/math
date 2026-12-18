"""Instrument foley from out/events.json (film.py events): relay clacks, knob detents, blips, a tick
per glyph, filtered-noise sweeps for flights and morphs, a falling zap, the dive; and the hum bed.

  .venv/bin/python sound/foley.py <project> → sound/stems/foley.wav, sound/stems/ambience.wav
"""
import json
import math
import os
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

PROJECT = sys.argv[1] if len(sys.argv) > 1 else '.'
TL = json.load(open(os.path.join(PROJECT, 'out', 'timeline.json')))
EV = json.load(open(os.path.join(PROJECT, 'out', 'events.json')))
SR = 48000
N = int(TL['filmSeconds'] * SR) + SR
F = np.zeros(N)
rng = np.random.default_rng(3)


def T(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.normal(0, 1, int(d * SR))
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def put(x, t, g=1.0):
    i = int(t * SR)
    if 0 <= i < N: F[i:i + len(x)] += x[: N - i] * g


def click(f0=3000, d=0.012, v=1.0):
    t = T(d); return bp(noise(d), f0 * 0.6, min(f0 * 1.6, 20000)) * np.exp(-t / (d / 4)) * v


def relay(v=1.0):
    a = click(2500, 0.02, 1.0)
    t = T(0.08); thump = np.sin(2 * math.pi * 90 * t) * np.exp(-t / 0.02) * 0.6
    x = np.zeros(int(0.12 * SR)); x[:len(a)] += a; x[:len(thump)] += thump
    b = click(4000, 0.015, 0.6); i = int(0.018 * SR); x[i:i + len(b)] += b
    return x * v


def blip(f, d=0.09, v=1.0):
    t = T(d); return np.sin(2 * math.pi * f * t) * np.exp(-t / (d / 3)) * np.minimum(1, t / 0.002) * 0.5 * v


def sweep(d, f0, f1, v=1.0):
    x = noise(d); t = T(d); out = np.zeros_like(x)
    n = 24; seg = len(x) // n
    for k in range(n):
        u = k / (n - 1); f = f0 * (f1 / f0) ** u
        out[k * seg:(k + 1) * seg] = bp(x, f * 0.8, min(f * 1.25, 20000))[k * seg:(k + 1) * seg]
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5
    return out * e * 0.5 * v


def zap(d=0.4, v=1.0):
    t = T(d); f = 1800 * np.exp(-t * 8) + 120
    return np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / (d / 2.5)) * 0.35 * v


def rise(d=1.0, v=1.0):
    t = T(d); f = 300 * 2 ** (2 * t / d)
    return np.sin(2 * math.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2 * 0.18 * v


for e in EV:
    k, t = e['kind'], e['t']; v = e.get('v', 1.0)
    if k == 'relay': put(relay(v), t, 1.0)
    elif k == 'warm': put(rise(e['d'], 0.6), t)
    elif k == 'glyph': put(click(6000, 0.006, 0.35), t, v)
    elif k == 'layer': put(blip(1400, 0.05, 0.25), t)
    elif k == 'blip': put(blip(e['f'], 0.1, 0.7), t)
    elif k == 'detent': put(click(2200, 0.01, 0.55), t)
    elif k == 'sweep': put(sweep(e['d'], e['f0'], e['f1'], 0.7), t)
    elif k == 'swap': put(sweep(e['d'], 700, 1400, 0.5), t)
    elif k == 'zapdown': put(zap(e.get('d', 0.4), 0.7), t)
    elif k == 'rise': put(rise(e['d'], 0.8), t)
    elif k == 'click': put(click(1800, 0.02, 0.9), t)
    elif k == 'dive': put(sweep(e['d'], 4000, 180, 1.0), t)
    else: raise SystemExit(f'foley: unknown event {k}')

# the hum bed: mains hum and its harmonics, a little hiss; up with the power, down with the knob
t = np.arange(N) / SR
hum = sum(a * np.sin(2 * math.pi * 60 * k * t + k) for k, a in ((1, 1.0), (2, 0.5), (3, 0.35), (5, 0.12)))
hum += bp(rng.normal(0, 1, N), 2000, 9000) * 0.05
end = TL['filmSeconds']
g = np.clip(t / 1.2, 0, 1) * np.clip((end - 0.1 - t) / 2.0, 0, 1)
amb = hum * g * 0.2
os.makedirs(os.path.join(PROJECT, 'sound/stems'), exist_ok=True)
sf.write(os.path.join(PROJECT, 'sound/stems/foley.wav'), np.stack([F, F], 1).astype(np.float32), SR, subtype='FLOAT')
sf.write(os.path.join(PROJECT, 'sound/stems/ambience.wav'), np.stack([amb, amb], 1).astype(np.float32), SR, subtype='FLOAT')
print(f'foley: {len(EV)} events')
