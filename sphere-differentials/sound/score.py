"""Original score for the film: tuned mallets, pizzicato bass, bowed vibraphone and harp, in F Lydian.

Each section starts on a downbeat at its cut (cuts sit in narration pauses), and its tempo is fitted
so a whole number of beats fills it: about 92 bpm throughout. Musical accents (glockenspiel figures,
chimes, the resolution) are placed from sound/cues.json, on the same phrases the picture uses.

  .venv/bin/python sound/score.py <project> → sound/stems/music.wav
"""
import json
import os
import sys

import numpy as np
import soundfile as sf

LIB = os.environ.get('LIB', os.path.expanduser('~/lemo-opuscar'))
sys.path.insert(0, LIB)
from core.audio import sampler as S  # noqa: E402
from core.audio.sfx import SR  # noqa: E402

PROJECT = sys.argv[1] if len(sys.argv) > 1 else '.'
M = json.load(open(os.path.join(PROJECT, 'sound/cues.json')))
BEAT = {b['id']: b for b in M['beats']}
END = M['filmSeconds']
CUES = M['cues']
rng = np.random.default_rng(8)
S.seed(8)

# chords: bass (MIDI), mallet voicing (MIDI), pad voicing
CH = {
    'F': (41, [57, 60, 64, 67], [57, 64, 72]),      # Fmaj9 (A C E G over F)
    'Dm': (38, [53, 57, 60, 64], [57, 62, 69]),     # Dm9
    'Bb': (34, [62, 65, 69, 76], [62, 69, 76]),     # Bbmaj7#11: the Lydian E
    'C': (36, [64, 67, 69, 74], [64, 67, 74]),      # C6/9
    'Gm': (43, [58, 62, 65, 69], [58, 65, 74]),     # Gm9
}

ev = []          # sampler events
chord_at = []    # (t, chord) for picking accent pitches


def J(t, ms=8):
    return t + rng.uniform(-ms, ms) / 1000


def V(v, d=.04):
    return float(np.clip(v + rng.uniform(-d, d), .05, 1))


def section(a, b, bpm=92):
    """Beat length fitted so a whole number of beats fills [a, b)."""
    n = max(1, round((b - a) * bpm / 60))
    return (b - a) / n, n


def play(a, b, prog, beats_per_chord=4, mallet=None, mvel=.3, sub=2, bass=None, bvel=.4, pad=None, pvel=.25,
         pattern=(0, 1, 2, 3, 2, 1, 2, 3), fade_in=0, fade_out=0):
    bl, n = section(a, b)
    for i in range(0, n, beats_per_chord):
        name = prog[(i // beats_per_chord) % len(prog)]
        root, voicing, padv = CH[name]
        t0 = a + i * bl
        chord_at.append((t0, name))
        span = min(beats_per_chord, n - i) * bl

        def env(t):  # section fades
            g = 1.0
            if fade_in:
                g *= min(1, (t - a) / fade_in + .15)
            if fade_out:
                g *= min(1, max(0, (b - t) / fade_out))
            return g

        if mallet:
            steps = min(beats_per_chord, n - i) * sub
            for k in range(steps):
                t = t0 + k * bl / sub
                idx = pattern[k % len(pattern)]
                if idx is None:  # a rest
                    continue
                p = voicing[idx]
                accent = 1.0 if k % (sub * 2) == 0 else .8
                ev.append((J(t), mallet, p, bl * 1.6, V(mvel * accent * env(t)), -.25 + .5 * (p - 53) / 24))
        if bass:
            for k in range(0, min(beats_per_chord, n - i), 2):
                t = t0 + k * bl
                r = root if k == 0 else root + 7
                ev.append((J(t, 5), 'contrabass_pizz', r, bl * 1.8, V(bvel * env(t)), .05))
                # an octave up, quieter: the 2nd harmonic lets the bass speak on small speakers
                ev.append((J(t, 5), 'cellos_pizz', r + 12, bl * 1.5, V(bvel * .45 * env(t)), -.1))
        if pad:
            for j, p in enumerate(padv):
                ev.append(dict(t=t0, inst='vibraphone_bowed', pitch=p, dur=span + .4, vel=V(pvel * env(t0), .02),
                               pan=(-.35, 0, .35)[j % 3], attack=min(1.2, span * .4), release=1.6))


def melody(a, b, notes, inst='vibraphone_hard', vel=.36, double=None):
    """notes: (beat, MIDI, beats) on the section's fitted grid."""
    bl, _ = section(a, b)
    for beat, p, d in notes:
        t = a + beat * bl
        if t >= b:
            break
        ev.append((J(t, 4), inst, p, d * bl, V(vel), .15))
        if double:
            ev.append((J(t, 4), double, p + 12, d * bl, V(vel * .5), .3))


def chord_name(t):
    name = 'F'
    for t0, n in chord_at:
        if t0 <= t:
            name = n
    return name


b = BEAT
cue = {}
for c in CUES:
    cue.setdefault(c.get('note') or c['kind'], c['t'])
project = next(c['t'] for c in CUES if c['kind'] == 'lift')       # the unroll starts
gap = b['gap']['start']

# 1–3 the print, the error, two spheres: a quiet vibraphone pulse; the bass enters on the error
play(0.0, b['radius']['start'], ['F', 'F', 'Dm', 'Dm'], mallet='vibraphone', mvel=.22, fade_in=3)
play(b['radius']['start'], b['twoSpheres']['start'], ['Bb', 'C', 'F', 'Dm'], mallet='vibraphone', mvel=.26,
     bass=True, bvel=.32)
play(b['twoSpheres']['start'], b['shell']['start'], ['Bb', 'C', 'Dm', 'C'], mallet='vibraphone', mvel=.26,
     bass=True, bvel=.32)
# 4 the section: the mallets thin out to beats 1 and 3, a bowed pad underneath
play(b['shell']['start'], b['derivative']['start'], ['Bb', 'C', 'Dm', 'F'], beats_per_chord=8,
     mallet='vibraphone', mvel=.22, sub=1, pattern=(0, None, 2, None, 1, None, 3, None), pad=True, pvel=.18)
# 5–6 V(r): marimba + vibraphone + pizzicato bass
play(b['derivative']['start'], b['paint']['start'], ['F', 'Dm', 'Bb', 'C'], mallet='marimba', mvel=.26,
     bass=True, bvel=.36)
play(b['derivative']['start'], b['paint']['start'], ['F', 'Dm', 'Bb', 'C'], mallet='vibraphone', mvel=.16,
     sub=1, pattern=(3, 2, 1, 2))
# near-silence 1: the bowed vibraphone alone until the coat lifts
play(b['paint']['start'], project, ['Bb', 'C'], beats_per_chord=8, pad=True, pvel=.22, fade_in=2)
# 7–9 the unroll: harp sweep, then the theme in full
hs = [53, 57, 60, 64, 65, 67, 69, 71, 72, 76, 77, 79, 81, 83, 84]   # F Lydian, rising
for i, p in enumerate(hs):
    ev.append((project - .9 + i * .075, 'harp', p, 2.5, V(.28 + i * .01), -.5 + i / len(hs)))
A, B = project + .3, b['graph']['start']
play(A, B, ['F', 'C', 'Dm', 'Bb'], mallet='marimba', mvel=.24, bass=True, bvel=.36)
play(A, B, ['F', 'C', 'Dm', 'Bb'], pad=True, pvel=.12)
THEME = [(0, 69, 1.5), (1.5, 72, .5), (2, 67, 2),            # F:  A  C  G
         (4, 67, 1), (5, 69, 1), (6, 72, 2),                   # C:  G  A  C
         (8, 74, 1.5), (9.5, 72, .5), (10, 69, 2),             # Dm: D  C  A
         (12, 76, 3), (15, 74, 1)]                              # Bb: E(#11) D
bl, n = section(A, B)
for rep in range(0, n, 16):
    melody(A + rep * bl, B, [(bt, p, d) for bt, p, d in THEME], double='glockenspiel' if rep % 32 == 0 else None)
# 10–13 the graph: mallets + pizzicato, thinning before the verdict
play(b['graph']['start'], gap - 4.2, ['Dm', 'Bb', 'F', 'C'], mallet='marimba', mvel=.23, bass=True, bvel=.34,
     fade_out=3)
play(b['graph']['start'], gap - 4.2, ['Dm', 'Bb', 'F', 'C'], mallet='vibraphone', mvel=.13, sub=1,
     pattern=(3, 2, 1, 2))
# near-silence 2: nothing, room only, until the gap
# 14 the gap: a low bowed pad under the dive
play(gap, b['whyLow']['start'], ['Gm'], beats_per_chord=16, pad=True, pvel=.16, fade_in=1.5)
# 15 why low: a slow vibraphone pulse
play(b['whyLow']['start'], b['concavity']['start'], ['Bb', 'C', 'Dm', 'C'], mallet='vibraphone', mvel=.2,
     sub=1, pad=True, pvel=.12)
# 16 concavity: mallets + pizzicato
play(b['concavity']['start'], b['close']['start'], ['Gm', 'C', 'F', 'C'], mallet='marimba', mvel=.22,
     bass=True, bvel=.32)
# 17 close: the theme returns and resolves on F at "now we know"
know = cue['resolve']
C0 = b['close']['start']
play(C0, know, ['Bb', 'C', 'Dm', 'C'], mallet='vibraphone', mvel=.22, bass=True, bvel=.3, pad=True, pvel=.12)
melody(C0, know, [(0, 74, 2), (2, 72, 2), (4, 76, 3), (7, 74, 1), (8, 72, 2), (10, 69, 2), (12, 67, 4)],
       vel=.3)
root, voicing, padv = CH['F']
ev.append((know, 'contrabass_pizz', 29, 4, .45, 0))
ev.append((know, 'cellos_pizz', 41, 3, .3, -.1))
for i, p in enumerate([53, 57, 60, 64, 67, 69, 72, 76, 79]):
    ev.append((know + i * .06, 'harp', p, 6, V(.32), -.4 + i * .1))
for j, p in enumerate([57, 64, 72]):
    ev.append(dict(t=know, inst='vibraphone_bowed', pitch=p, dur=END - know, vel=.2, pan=(-.35, 0, .35)[j],
                   attack=.6, release=2.5))
ev.append((know + .5, 'glockenspiel', 84, 4, .28, .3))
chord_at.append((know, 'F'))
chord_at.sort()

# accents on the narration's numbers
for c in CUES:
    t = c['t']
    if c['kind'] == 'glock':   # a small rising figure in the current chord
        _, v, _ = CH[chord_name(t)]
        figure = sorted({p + 12 if p + 12 >= 79 else p + 24 for p in v})[:3]
        for i, p in enumerate(figure):
            ev.append((t + i * .09, 'glockenspiel', p, 1.5, V(.3 + i * .04), .25))
    elif c['kind'] == 'chime':
        _, v, _ = CH[chord_name(t)]
        ev.append((t, 'hand_chimes', v[-1] + 12, 2.5, V(.3), -.2))

ev.sort(key=lambda e: e['t'] if isinstance(e, dict) else e[0])
mix = S.render(ev, dur=END + 1, master=False)
mix = S.room(mix, size=.5, mix=.2)
mix = mix[: int(round(END * SR))]
fade = int(1.5 * SR)
mix[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
os.makedirs(os.path.join(PROJECT, 'sound/stems'), exist_ok=True)
sf.write(os.path.join(PROJECT, 'sound/stems/music.wav'), mix.astype(np.float32), SR, subtype='FLOAT')
used = sorted({e['inst'] if isinstance(e, dict) else e[1] for e in ev})
json.dump(used, open(os.path.join(PROJECT, 'sound/stems/instruments.json'), 'w'))
print(f'music.wav {len(mix) / SR:.2f} s, {len(ev)} notes, peak {20 * np.log10(np.abs(mix).max()):.1f} dBFS; {used}')
