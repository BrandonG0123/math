"""The score, synthesized: plucked synth, sine bells, a soft synth bass with 2nd and 3rd harmonics,
a held sine for the near-silence, and the signal tone computed from the same numbers as the trace.
D Dorian; each section's tempo is fitted near 96 bpm so its downbeats land on the beat cuts.
STOP (the dive) cuts the music dead.

  .venv/bin/python sound/score.py <project> → sound/stems/music.wav
"""
import json
import math
import os
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

PROJECT = sys.argv[1] if len(sys.argv) > 1 else '.'
sys.path.insert(0, os.path.join(PROJECT, 'src'))
import model as M  # noqa: E402

TL = json.load(open(os.path.join(PROJECT, 'out', 'timeline.json')))
A, B = TL['anchors'], {b['id']: b['start'] for b in TL['beats']}
SR = 48000
N = int(TL['filmSeconds'] * SR) + SR
L = np.zeros((N, 2))
rng = np.random.default_rng(7)


def hz(m): return 440 * 2 ** ((m - 69) / 12)


def put(x, t, pan=0.0, g=1.0):
    i = int(t * SR)
    if i >= N or i < 0: return
    x = x[: N - i]
    l, r = math.cos((pan + 1) * math.pi / 4), math.sin((pan + 1) * math.pi / 4)
    L[i:i + len(x), 0] += x * l * g
    L[i:i + len(x), 1] += x * r * g


def pluck(m, d=1.2, bright=0.5):
    f = hz(m); t = np.arange(int(d * SR)) / SR
    x = np.zeros_like(t)
    for k in range(1, 7):
        x += (bright ** (k - 1)) / k * np.sin(2 * math.pi * f * k * t) * np.exp(-t * (3 + 2.2 * k))
    att = np.minimum(1, t / 0.004)
    return x * att * 0.5


def bell(m, d=3.0):
    f = hz(m); t = np.arange(int(d * SR)) / SR
    x = sum(a * np.sin(2 * math.pi * f * r * t) * np.exp(-t * dk) for r, a, dk in
            ((1, 1, 1.1), (2.76, 0.45, 2.4), (5.4, 0.22, 4.5), (8.93, 0.08, 7)))
    return x * np.minimum(1, t / 0.002) * 0.35


def bass(m, d):
    f = hz(m); t = np.arange(int(d * SR)) / SR
    x = np.sin(2 * math.pi * f * t) + 0.35 * np.sin(4 * math.pi * f * t) + 0.15 * np.sin(6 * math.pi * f * t)
    e = np.minimum(1, t / 0.03) * np.minimum(1, (d - t) / 0.12) * np.exp(-t * 0.6)
    return x * e * 0.32


def pad(m, d, att=1.2):
    f = hz(m); t = np.arange(int(d * SR)) / SR
    x = sum(np.sin(2 * math.pi * f * dt * t + ph) for dt, ph in ((1, 0), (1.003, 1.1), (0.997, 2.3), (2.001, 0.4)))
    e = np.minimum(1, t / att) * np.minimum(1, (d - t) / 1.0)
    return x * e * 0.06


# chords as (bass note, upper tones): D Dorian
CH = {'Dm': (38, [62, 65, 69, 72]), 'G': (43, [62, 67, 71, 74]), 'F': (41, [60, 65, 69, 72]),
      'C': (36, [60, 64, 67, 71]), 'Am': (45, [60, 64, 69, 72]), 'D': (38, [62, 66, 69, 74]), 'Bb': (46, [62, 65, 70, 74])}
PROG = ['Dm', 'G', 'F', 'C']


def section(a, b, bpm=96):
    bar = 4 * 60 / bpm
    n = max(1, round((b - a) / bar))
    return [(a + i * (b - a) / n, (b - a) / n) for i in range(n)]


def play(a, b, density, prog=PROG, vel=0.5, bassv=0.0, bright=0.45, start_chord=0, pan=0.25):
    """density: notes per bar of the arpeggio (4 quarters, 8 eighths, 2 halves)."""
    for i, (t0, bar) in enumerate(section(a, b)):
        name = prog[(i + start_chord) % len(prog)]
        root, ups = CH[name]
        if density:
            step = bar / density
            pattern = [0, 2, 1, 3, 2, 1, 3, 2]
            for j in range(density):
                m = ups[pattern[j % 8]] + (12 if j % 4 == 3 and density >= 8 else 0)
                v = vel * (1.0 if j == 0 else 0.7) * (0.92 + 0.16 * rng.random())
                put(pluck(m, 1.1, bright), t0 + j * step + rng.normal(0, 0.004), pan * (1 if j % 2 else -1), v)
        if bassv:
            put(bass(root, bar * 0.95), t0, 0, bassv)


T_STOP, T_RUN = A['absDiff'], B['whyLow'] + 0.4
# —— sections ——
play(1.2, B['radius'], 4, vel=0.25, bright=0.3)
play(B['radius'], B['twoSpheres'], 8, vel=0.32, bright=0.4)
put(bell(81), A['to804'], 0.2, 0.9)                             # 8.04
play(B['twoSpheres'], B['shell'], 4, vel=0.3, prog=['Dm', 'Am', 'G', 'Dm'])
play(B['shell'], B['derivative'], 2, vel=0.28, bassv=0.5, prog=['Dm', 'Bb', 'F', 'C'])
play(B['derivative'], A['surfaceArea'], 4, vel=0.3, bassv=0.7)
put(bell(77), A['familiar'], -0.2, 0.6)
# near-silence before the paint: one held sine
put(pad(62, B['paint'] + 1.5 - A['surfaceArea'] + 0.3, att=0.6), A['surfaceArea'] - 0.3, 0, 1.4)
put(bell(86), A['surfaceArea'] + 1.9, 0, 0.5)
play(B['paint'], A['multiplying'], 4, vel=0.3, bassv=0.6)
# the unroll: theme in full, a rising bell run
play(A['multiplying'], B['differential'], 8, vel=0.38, bassv=0.9, bright=0.55, prog=['F', 'C', 'Dm', 'G'])
for k, m in enumerate([62, 65, 69, 72, 74, 77, 81, 84]):
    put(bell(m, 2.5), A['multiplying'] + 1.5 + k * 0.32, -0.6 + 0.17 * k, 0.45)
play(B['differential'], B['plugIn'], 4, vel=0.3, bassv=0.6)
play(B['plugIn'], B['graph'], 8, vel=0.3, bassv=0.7, prog=['Dm', 'G', 'Am', 'C'])
put(bell(81), A['about3217'], 0.2, 0.9)                         # 32.17
play(B['graph'], B['zoom'], 4, vel=0.26, bassv=0.5)
play(B['zoom'], B['linearize'], 8, vel=0.3, bassv=0.7)
play(B['linearize'], B['actual'], 8, vel=0.3, bassv=0.7, prog=['F', 'C', 'Dm', 'G'])
play(B['actual'], T_STOP, 8, vel=0.34, bassv=0.8)
put(bell(84), A['around323'], -0.2, 0.8)                        # 32.33
# STOP: cut dead (a tail of 60 ms), then nothing but the bell on 0.16 and the signal tones
i = int(T_STOP * SR); j = int(T_RUN * SR)
L[i:i + int(0.06 * SR)] *= np.linspace(1, 0, int(0.06 * SR))[:, None]
L[i + int(0.06 * SR):j] = 0
put(bell(88, 4.0), A['absDiff'] + 2.7, 0, 0.8)                  # 0.16
play(T_RUN + 0.2, B['concavity'], 2, vel=0.26, prog=['Dm', 'Am', 'Bb', 'C'])
play(B['concavity'], B['close'], 4, vel=0.3, bassv=0.7)
put(bell(76), A['tinyGap'], 0.2, 0.6)
play(B['close'], A['nowKnow'], 8, vel=0.34, bassv=0.8, prog=['Dm', 'G', 'F', 'C'])
# resolves on "now we know": D major, held under the intensity knob
put(bass(38, 5.0), A['nowKnow'], 0, 1.0)
for k, m in enumerate([62, 66, 69, 74, 78]):
    put(pluck(m, 2.5, 0.4), A['nowKnow'] + k * 0.12, -0.4 + 0.2 * k, 0.4)
put(pad(66, 5.0, 0.4), A['nowKnow'], 0, 1.2)
put(bell(86, 5.0), A['nowKnow'] + 0.7, 0, 0.6)

# —— the signal tone: its pitch follows V as the beam writes the curve ——
t0, t1 = A['graphVol'] + 0.1, A['graphVol'] + 2.7
n = int((t1 - t0 + 0.6) * SR); tt = np.arange(n) / SR
u = np.clip(tt / (t1 - t0), 0, 1)
r = 10.5 * (1 - (1 - u) ** 3)
f = 110 * 2 ** (2 * np.clip(M.volume(1) * 0 + np.array([M.volume(x) for x in r[::480]]).repeat(480)[:n] / M.volume(10.5), 0, 1))
ph = 2 * math.pi * np.cumsum(f) / SR
e = np.minimum(1, tt / 0.1) * np.clip((t1 - t0 + 0.6 - tt) / 0.6, 0, 1)
put((np.sin(ph) + 0.25 * np.sin(2 * ph)) * e * 0.09, t0, 0)
# in the dive: the curve and the tangent as two tones; as they come apart, they beat
t0, t1 = A['absDiff'] + 0.2, T_RUN
n = int((t1 - t0) * SR); tt = np.arange(n) / SR
sep = np.clip(tt / 2.8, 0, 1) ** 2               # follows the gap on screen (∝ zoom)
f1 = 220.0; f2 = 220.0 + 3.0 * sep
x = np.sin(2 * math.pi * f1 * tt) + np.sin(2 * math.pi * np.cumsum(f2) / SR)
e = np.minimum(1, tt / 0.4) * np.clip((t1 - t0 - tt) / 0.5, 0, 1)
put(x * e * 0.05, t0, 0)

L = sosfilt(butter(2, 30, 'high', fs=SR, output='sos'), L, axis=0)
# a short room on the plucks and bells
ir_n = int(1.2 * SR); ti = np.arange(ir_n) / SR
for c in range(2):
    ir = rng.normal(0, 1, ir_n) * np.exp(-ti * 4.5); ir[0] = 0
    wet = np.fft.irfft(np.fft.rfft(L[:, c], 2 * N) * np.fft.rfft(ir, 2 * N))[:N] * 0.012
    L[:, c] += wet
L /= np.abs(L).max() * 1.25
os.makedirs(os.path.join(PROJECT, 'sound/stems'), exist_ok=True)
sf.write(os.path.join(PROJECT, 'sound/stems/music.wav'), L.astype(np.float32), SR, subtype='FLOAT')
print(f'sound/stems/music.wav: {N / SR:.1f} s')
