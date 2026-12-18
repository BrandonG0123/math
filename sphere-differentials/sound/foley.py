"""Foley and ambience, synthesised with numpy and placed from sound/cues.json (TREATMENT.md §8).

  .venv/bin/python sound/foley.py <project> → sound/stems/foley.wav, sound/stems/ambience.wav
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

LIB = os.environ.get('LIB', os.path.expanduser('~/lemo-opuscar'))
sys.path.insert(0, LIB)
from core.audio import sfx as X  # noqa: E402
from core.audio.sfx import SR, add, bp, env_exp, hp, lp, noise, norm, t_  # noqa: E402

PROJECT = sys.argv[1] if len(sys.argv) > 1 else '.'
M = json.load(open(os.path.join(PROJECT, 'sound/cues.json')))
BEAT = {b['id']: b for b in M['beats']}
END = M['filmSeconds']
N = int(round(END * SR))
rng = np.random.default_rng(11)


def fade(x, a=.01, b=.03):
    n = len(x); ia, ib = min(n, int(a * SR)), min(n, int(b * SR))
    x = x.copy()
    if ia: x[:ia] *= np.linspace(0, 1, ia)
    if ib: x[-ib:] *= np.linspace(1, 0, ib)
    return x


def band_sweep(d, f0, f1, q=6.0, curve=1.0):
    """Noise through a narrow band whose centre glides from f0 to f1 (log), block by block."""
    n = noise(d + .05); out = np.zeros(int(d * SR)); blk = 240
    for i in range(0, len(out), blk):
        u = (i / len(out)) ** curve
        f = f0 * (f1 / f0) ** u
        lo, hi = f * (1 - .5 / q), min(f * (1 + .5 / q), SR / 2 - 100)
        seg = bp(n[max(0, i - 2400): i + blk], lo, hi)[-blk:]
        out[i:i + blk] = seg[: len(out[i:i + blk])]
    return out


# —— drafting sounds ——
def tick(v=1.0):
    d = .035
    x = bp(noise(d), 2400, 7500) * env_exp(d, .0035) + np.sin(2 * np.pi * 900 * t_(d)) * env_exp(d, .006) * .25
    return norm(x) * v


def pencil(d, v=1.0, strokes=0.0):
    """Graphite on paper: grainy band noise; strokes>0 adds per-stroke swells (writing)."""
    x = bp(noise(d), 1800, 7000) * (1 + .6 * lp(noise(d), 40) / 3)
    tt = t_(d)
    env = np.sin(np.pi * np.clip(tt / d, 0, 1)) ** .5
    if strokes:
        k = int(max(1, d * strokes)); ph = rng.uniform(0, 1, k)
        sw = np.zeros_like(tt)
        for j in range(k):
            c = (j + ph[j] * .6) / k * d
            sw += np.exp(-((tt - c) / (d / k * .32)) ** 2)
        env *= .35 + .65 * np.clip(sw, 0, 1)
    return norm(fade(x * env, .01, .05)) * v


def ratchet(d=.6, v=1.0):
    out = np.zeros(int((d + .05) * SR)); t = 0.0; k = 0
    while t < d:
        c = X.click(pitch=1.35 + .15 * t / d, v=.6 + .4 * rng.random())
        s = int(t * SR); out[s:s + len(c)] += c[: len(out) - s]
        t += 1 / (22 + 14 * np.sin(np.pi * t / d)); k += 1
    return norm(lp(out, 6000)) * v


def slide(d, v=1.0):
    x = lp(hp(noise(d), 120), 900) + bp(noise(d), 2000, 5000) * .08
    return norm(x * np.sin(np.pi * t_(d) / d) ** 2) * v


def rise(d, v=1.0):
    tt = t_(d); u = tt / d
    f = 520 * (1400 / 520) ** (u ** 1.3)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + .35 * np.sin(ph * 2.003) + .15 * np.sin(ph * 3.01)
    return norm(x * np.sin(np.pi * np.clip(u * 1.05, 0, 1)) ** 2 * (.4 + .6 * u)) * v


def land(v=1.0):
    d = .9; tt = t_(d)
    ring = sum(a * np.sin(2 * np.pi * f * tt + rng.uniform(0, 6)) * env_exp(d, tau)
               for f, a, tau in [(2140, .5, .18), (3420, .35, .12), (5230, .25, .07), (1180, .3, .22)])
    c = np.zeros_like(tt); k = X.click(1.1, 1); c[: len(k)] = k
    thud = np.sin(2 * np.pi * 95 * tt) * env_exp(d, .03) * .5
    return norm(c * .8 + ring * .5 + thud) * v


def coat(d=.7, v=1.0):
    x = bp(noise(d), 300, 2600) * np.sin(np.pi * t_(d) / d) ** 1.5
    return norm(x) * v


def stepper(d, settle, v=1.0):
    """X and Y motors tracing a 1.1 s circle: each whines at its own axis speed, then they stop."""
    tt = t_(d); a = 2 * np.pi * tt / 1.1
    k = 1 - np.clip((tt - settle) / .8, 0, 1)
    out = np.zeros_like(tt)
    for sp in (np.abs(np.sin(a)), np.abs(np.cos(a))):
        f = 180 + 760 * sp
        ph = 2 * np.pi * np.cumsum(f) / SR
        tone = np.sign(np.sin(ph)) * .5 + np.sin(ph)  # square-ish: the coil whine
        out += lp(tone, 3500) * (.25 + .75 * sp) * k
    # extruder: soft ticks while it moves
    tick_t = 0.12
    while tick_t < settle:
        c = X.click(.75, .2 + .1 * rng.random()); s = int(tick_t * SR)
        out[s:s + len(c)] += c[: len(out) - s] * 2.5 * k[s]
        tick_t += .17 + rng.uniform(-.02, .02)
    return norm(out) * v


# —— ambience ——
def room(d):
    return norm(lp(X.brown(d), 380) + hp(noise(d), 3000) * .02)


def fan(d, spin=None):
    """Hot-end fan: broadband air + blade-pass tone; spin(t) in 0..1 scales speed (spin-down)."""
    tt = t_(d)
    s = np.ones_like(tt) if spin is None else spin(tt)
    air = lp(hp(noise(d), 90), 1600) * (.3 + .7 * s)
    f = 290 * s
    ph = 2 * np.pi * np.cumsum(f) / SR
    blade = (np.sin(ph) + .3 * np.sin(2 * ph)) * s ** 2 * .35
    hum = np.sin(2 * np.pi * 120 * tt) * .06 * s
    return air + blade + hum


cues = M['cues']
fol = np.zeros((N + SR, 2))
amb = np.zeros((N + SR, 2))
log = []
for c in cues:
    t, k, d, v = c['t'], c['kind'], c.get('d', .6), c.get('v', 1.0)
    pan = float(rng.uniform(-.3, .3))
    if k == 'stepper':
        add(fol, stepper(d + 1, d - .8), 0, .5, 0)
    elif k == 'tick':
        add(fol, tick(), t, .5 * v, pan)
    elif k == 'ratchet':
        add(fol, ratchet(d), t, .45 * v, pan)
    elif k == 'draw':
        add(fol, pencil(d), t, .3 * v, pan)
    elif k == 'write':
        add(fol, pencil(d, strokes=7), t, .3 * v, pan)
    elif k == 'scratch':
        add(fol, pencil(.28), t, .4 * v, pan)
    elif k == 'whoosh':
        add(fol, X.whoosh(d), t - d * .3, .4 * v, 0)
    elif k == 'sweep':
        x = band_sweep(d, 500, 4200, q=5) * np.sin(np.pi * t_(d) / d) ** .7
        add(fol, norm(x), t, .3 * v, -.2)
    elif k == 'slide':
        add(fol, slide(d), t, .35 * v, -.3)
    elif k == 'rise':
        add(fol, rise(d), t, .16 * v, .1)
    elif k == 'lift':
        x = band_sweep(d, 300, 2600, q=3, curve=.7) * np.sin(np.pi * t_(d) / d) ** 1.2
        add(fol, norm(x), t, .32 * v, 0)
    elif k == 'land':
        add(fol, land(), t, .4 * v, .15)
    elif k == 'dive':
        x = band_sweep(d, 350, 5200, q=4, curve=1.6) * np.sin(np.pi * np.clip(t_(d) / d, 0, 1)) ** .8
        add(fol, norm(x), t, .36 * v, 0)
    elif k == 'coat':
        add(fol, coat(d), t, .3 * v, pan)
    else:
        continue
    log.append(k)

# ambience: room throughout; the fan through the print, the error and the section; back for the close
add(amb, room(END + 1), 0, .05, 0)
fan_end = BEAT['derivative']['start']
x = fan(fan_end + 3)
x *= np.clip((fan_end + 3 - t_(fan_end + 3)) / 3, 0, 1) * np.clip(t_(fan_end + 3) / 1.5, 0, 1)
add(amb, x, 0, .07, -.1)
C0 = BEAT['close']['start']
dclose = END - C0
down0 = dclose - 7  # the fan spins down over the last 7 s
spin = lambda tt: np.clip(1 - (tt - down0) / 6.5, 0, 1) ** 1.5  # noqa: E731
x = fan(dclose, spin) * np.clip(t_(dclose) / 2, 0, 1)
add(amb, x, C0, .07, -.1)
# the printer finishes its last moves, then one last extrusion tick
add(fol, stepper(2.6, 2.0), C0 + .2, .32, 0)
add(fol, X.click(.75, .5), C0 + 3.1, .3, 0)

for name, buf in (('foley', fol), ('ambience', amb)):
    sf.write(os.path.join(PROJECT, f'sound/stems/{name}.wav'), buf[:N].astype(np.float32), SR, subtype='FLOAT')
from collections import Counter  # noqa: E402
print(f'foley.wav, ambience.wav {N / SR:.2f} s; {dict(Counter(log))}')
