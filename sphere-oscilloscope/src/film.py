"""film.py: the film as a pure function of time. frame(t) draws every light channel for second t.

  .venv/bin/python src/film.py still T out.png          one frame through the phosphor pass
  .venv/bin/python src/film.py sheet T1,T2,… out.jpg    contact sheet (half size)
  .venv/bin/python src/film.py render K0 K1 out.mp4     frames [K0, K1) → video slice
  .venv/bin/python src/film.py events                   out/events.json (foley and music cues)

Every time comes from out/timeline.json (anchors on the narration's words) and every number from
model.py. World units: the bench (spheres) has 1 cm = 40 units, the graph 1 cm = 100 units across
and 1 cm³ = 0.2 units up. TREATMENT.md has the plan.
"""
import json
import math
import os
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import model as M  # noqa: E402
from scope import (CX, CY, H, MONO, SERIF, W, Cam, CamPath, Frame, Tex, circle_pts, clamp, draw_glyphs,  # noqa: E402
                   ease, env, lerp, morph, out3, partial, ramp, resample, smooth, text_outlines)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TL = json.load(open(os.path.join(ROOT, 'out', 'timeline.json')))
FPS = TL['fps']
A = TL['anchors']
AE = TL['anchorEnds']
B = {b['id']: b['start'] for b in TL['beats']}
END = TL['filmSeconds']
DUR = TL['duration']
TAU = 2 * math.pi

# —— world geometry ——
CM = 40.0                      # bench: units per cm
RW0, RW1 = M.R0 * CM, M.R1 * CM  # 320, 321.6
GX0, GY0, KX, KY = 3400.0, 500.0, 100.0, 0.2   # graph origin and scales


def gw(r, V): return (GX0 + KX * r, GY0 - KY * V)


ELEV = math.radians(16)        # the bench is seen a little from above
FZ = (0.0, -1500.0)            # the derivation, above the bench
FZ2 = (1150.0, -1450.0)        # the plug-in
GV = (3925.0, 40.0, 0.95)      # the whole graph
NRINGS = 25                    # print layers drawn

# —— the camera ——
P_RIM = (RW1, 0.0)
_sh_a = math.radians(-38)
P_SHELL = (RW1 * math.cos(_sh_a), RW1 * math.sin(_sh_a))
P8 = gw(M.R0, M.V0)
TRI_C = gw(M.R0 + M.DR / 2, M.V0 + M.dV * 0.55)
VM = (M.V1 + M.L1) / 2
P_GAP = gw(M.R1, VM)
T_WRITE = (A['graphVol'] + 0.1, A['graphVol'] + 2.7)   # the beam writes V(r)


def head_r(t):
    return 10.5 * out3(ramp(t, T_WRITE[0], T_WRITE[1] - T_WRITE[0])) if t >= T_WRITE[0] else 0.0


def _follow(t):
    r = max(head_r(t), 0.4)
    x, y = gw(r, M.volume(r))
    return (x - 120, y + 60, 1.25)


CAM = (CamPath(0, -20, 1.0)
       .move(5.0, 6.5, (0, -30, 1.1))
       .move(A['to804'] + 0.75, 1.5, (RW1, 0, 30), pivot=P_RIM)
       .move(B['twoSpheres'] - 0.2, 1.6, (0, -20, 0.8), pivot=P_RIM)
       .move(A['takeSphere'], 2.4, (0, -20, 1.0))
       .move(A['reallyThin'] - 0.1, 1.9, (P_SHELL[0], P_SHELL[1], 40), pivot=P_SHELL)
       .move(A['knowExactly'] + 1.0, 1.6, (0, -20, 1.0), pivot=P_SHELL)
       .move(B['derivative'] - 0.1, 1.5, (FZ[0], FZ[1], 1.0), dip=-0.3)
       .move(B['derivative'] + 1.5, 19.5, (FZ[0], FZ[1] + 20, 1.08), curve=lambda u: u)
       .move(A['surfaceArea'] - 0.1, 1.9, (0, -20, 1.0), dip=-0.3)
       .move(A['multiplying'] + 1.4, 3.0, (0, -20, 0.74))
       .move(A['callDr'] + 1.7, 1.6, (0, 0, 32), pivot=(0, 0))
       .move(A['callDv'] - 0.2, 1.8, (0, -20, 0.74), pivot=(0, 0))
       .move(B['plugIn'] - 0.15, 1.5, (FZ2[0], FZ2[1], 1.0), dip=-0.3)
       .move(B['graph'] - 0.1, 1.9, GV, dip=-0.45)
       .track(T_WRITE[0], T_WRITE[1], _follow, blend=0.7)
       .move(T_WRITE[1], 1.0, GV)
       .move(A['zoomIn'], 2.6, (TRI_C[0], TRI_C[1], 60 * GV[2]), pivot=P8)
       .move(A['absDiff'] + 0.2, 2.8, (P_GAP[0], P_GAP[1], 5000 * GV[2]), pivot=P_GAP, curve=lambda u: smooth(u))
       .move(B['whyLow'] + 0.1, 1.9, (0, -300, 1.55), curve=ease)
       .move(A['seeHere'] - 0.05, 1.7, (3800, GV[1], GV[2]), dip=-0.3)
       .move(B['close'] + 0.05, 1.8, (0, 120, 0.68), dip=-0.3))

# —— timing of the main events (also the foley's cue list) ——
T_ON = 0.0
T_TITLE = A['title'] - 0.1
T_FLY = A['firstErr']                    # the title's letters fly into the first layer
T_PRINT = (T_FLY + 1.1, A['printing'] - 0.4)
T_STOP = A['absDiff']
T_RUN = B['whyLow'] + 0.4
T_STOP2 = A['nowKnow'] + 1.2
T_INTEN = (DUR - 0.6, END - 0.15)        # the intensity knob turns down


def stopped(t): return T_STOP <= t < T_RUN or t >= T_STOP2


# —— graticule and readouts ——
def region(cam): return 'graph' if cam.cx > 2000 else 'bench'


def graticule(fr, cam, a=1.0):
    if a <= 0: return
    s0 = 100 * cam.z
    k = math.floor(math.log(s0 / 60) / math.log(5))
    div = 100 / 5 ** k                      # world units per division
    finer = div / 5
    fa = smooth((finer * cam.z - 14) / 30)  # the finer level fades in as the knob turns
    wx0, wy0 = cam.w(0, 0)
    wx1, wy1 = cam.w(W, H)
    for lv, la in ((div, 1.0), (finer, fa)):
        if la <= 0.01: continue
        gap = lv / 5 * cam.z
        if gap < 3.2: continue
        alpha = a * la * (0.55 if lv == div else 0.32)
        i0, i1 = math.floor(wx0 / lv), math.ceil(wx1 / lv)
        for i in range(i0, i1 + 1):
            if lv == finer and i % 5 == 0: continue
            sx = cam.s(i * lv, 0)[0]
            y0 = cam.s(0, math.floor(wy0 / (lv / 5)) * lv / 5)[1]
            fr.poly('ui', [(sx, y0), (sx, H + 4)], alpha, 1.5, dash=[0.01, gap])
        j0, j1 = math.floor(wy0 / lv), math.ceil(wy1 / lv)
        for j in range(j0, j1 + 1):
            if lv == finer and j % 5 == 0: continue
            sy = cam.s(0, j * lv)[1]
            x0 = cam.s(math.floor(wx0 / (lv / 5)) * lv / 5, 0)[0]
            fr.poly('ui', [(x0, sy), (W + 4, sy)], alpha, 1.5, dash=[0.01, gap])
    return div


def axes_bench(fr, cam, a):
    """The bench's centre axes, solid, with 0.2-division ticks."""
    if a <= 0: return
    ox, oy = cam.s(0, 0)
    fr.line('ui', 0, oy, W, oy, a * 0.35, 1.2)
    fr.line('ui', ox, 0, ox, H, a * 0.35, 1.2)


def fmt_div(x, unit):
    if x >= 100: s = f'{x:.0f}'
    elif x >= 10: s = f'{x:.1f}'
    elif x >= 1: s = f'{x:.2f}'
    elif x >= 0.01: s = f'{x:.3f}'
    else: s = f'{x:.5f}'
    return f'{s} {unit}/DIV'


def hud(fr, t, cam, div, a=1.0):
    if a <= 0: return
    reg = region(cam)
    x = W - 64
    if reg == 'bench':
        fr.text('ui', 'XY', x - 330, 74, 22, a=a * 0.6)
        fr.text('ui', fmt_div(div / CM, 'cm'), x, 74, 24, a=a * 0.9, align='r')
        base = 1.0
    else:
        fr.text('ui', 'r', x - 330, 74, 22, a=a * 0.6)
        fr.text('ui', fmt_div(div / KX, 'cm'), x, 74, 24, a=a * 0.9, align='r')
        fr.text('ui', 'V', x - 330, 108, 22, a=a * 0.6)
        fr.text('ui', fmt_div(div / KY, 'cm³'), x, 108, 24, a=a * 0.9, align='r')
        base = GV[2]
    zf = cam.z / base
    if zf > 1.5:
        fr.text('ui', f'×{zf:,.0f}', x, H - 64, 26, a=a * 0.9, align='r')
    st = stopped(t)
    label = 'STOP' if st else 'RUN'
    fr.text('ui', label, x - (150 if zf > 1.5 else 0), H - 64, 24, a=a * (0.95 if st else 0.5), align='r')
    if st:
        last = T_STOP if t < T_RUN else T_STOP2
        fl = math.exp(-(t - last) / 0.25)
        if fl > 0.02: fr.text('hot', label, x - (150 if zf > 1.5 else 0), H - 64, 24, a=a * fl, align='r')


def readouts(fr, x_eq, y, rows, size=28, lh=44, a=1.0):
    """Rows (label, value, unit, channel, alpha); '=' aligned at x_eq."""
    for i, row in enumerate(rows):
        label, value, unit, ch, ra = (list(row) + [None, None, None])[:5]
        ch = ch or 'ui'; ra = 1.0 if ra is None else ra
        if ra * a <= 0.01: continue
        yy = y + i * lh
        fr.text('ui', label, x_eq - 14, yy, size, a=a * ra * 0.85, align='r')
        fr.text('ui', '=' if not value.startswith('≈') else '≈', x_eq, yy, size, a=a * ra * 0.85)
        v = value[1:].strip() if value.startswith('≈') else value
        adv = fr.text(ch, v, x_eq + 36, yy, size, a=a * ra)
        if unit: fr.text('ui', unit, x_eq + 36 + adv + 12, yy, size * 0.8, a=a * ra * 0.7)


def cursor_h(fr, y, x0, x1, a, label=None, lx=None, ly=None, size=24):
    fr.line('amb', x0, y, x1, y, a * 0.8, 1.4, dash=[8, 6])
    if label: fr.text('amb', label, lx if lx is not None else x1 + 12, ly if ly is not None else y + 8, size, a=a)


def measure_v(fr, x, y0, y1, a, w=1.8):
    """A vertical amber arrow between y0 and y1."""
    if a <= 0: return
    fr.line('amb', x, y0, x, y1, a, w)
    for yy, d in ((y0, 1 if y1 > y0 else -1), (y1, -1 if y1 > y0 else 1)):
        fr.poly('amb', [(x - 7, yy + 9 * d), (x, yy), (x + 7, yy + 9 * d)], a, w)


def measure_h(fr, y, x0, x1, a, w=1.8):
    if a <= 0: return
    fr.line('amb', x0, y, x1, y, a, w)
    for xx, d in ((x0, 1), (x1, -1)):
        fr.poly('amb', [(xx + 9 * d, y - 7), (xx, y), (xx + 9 * d, y + 7)], a, w)


# —— the sphere, drawn by the beam ——
def ring3d(cx, cy, R, h, n=120, elev=ELEV, rad=None):
    """A horizontal circle on the sphere at height h (world units, up), as world points and a
    visibility mask (front of the sphere)."""
    rho = math.sqrt(max(R * R - h * h, 0.0)) if rad is None else rad
    a = np.linspace(0, TAU, n)
    x, z = rho * np.cos(a), rho * np.sin(a)
    px = cx + x
    py = cy - h * math.cos(elev) - z * math.sin(elev)
    vis = (h * math.sin(elev) - z * math.cos(elev)) > 0
    return np.stack([px, py], 1), vis


def meridian3d(cx, cy, R, lon, n=90, elev=ELEV):
    lat = np.linspace(-math.pi / 2, math.pi / 2, n)
    x = R * np.cos(lat) * np.cos(lon)
    z = R * np.cos(lat) * np.sin(lon)
    h = R * np.sin(lat)
    px = cx + x
    py = cy - h * math.cos(elev) - z * math.sin(elev)
    vis = (h * math.sin(elev) - z * math.cos(elev)) > 0
    return np.stack([px, py], 1), vis


def draw_runs(fr, ch, pts, vis, a, w, back=0.28):
    """A polyline drawn bright where visible, dim behind the sphere."""
    if a <= 0: return
    edges = np.flatnonzero(np.diff(vis.astype(np.int8))) + 1
    for seg_idx in np.split(np.arange(len(pts)), edges):
        if len(seg_idx) < 2: continue
        s = np.append(seg_idx, seg_idx[-1] + 1) if seg_idx[-1] + 1 < len(pts) else seg_idx
        fr.poly(ch, pts[s], a * (1.0 if vis[seg_idx[0]] else back), w if vis[seg_idx[0]] else w * 0.8)


def layer_heights(R, n=NRINGS):
    return [R * (-1 + (2 * k + 1) / n) for k in range(n)]


def sphere(fr, cam, cx, cy, R, a=1.0, rings=1.0, spin=0.0, meridians=0.0, ch='beam', sil=1.0, nrings=NRINGS):
    """Silhouette, print layers and meridians. rings: fraction of layers shown (bottom up)."""
    if a <= 0: return
    sx, sy = cam.s(cx, cy)
    if sil > 0: fr.arc(ch, sx, sy, R * cam.z, a * sil, 2.4)
    if rings > 0:
        hs = layer_heights(R, nrings)
        for k, h in enumerate(hs):
            ra = clamp(rings * nrings - k)
            if ra <= 0: break
            p, v = ring3d(cx, cy, R, h, 100)
            draw_runs(fr, ch, cam.arr(p), v, a * ra * 0.75, 1.5)
    if meridians > 0:
        for i in range(8):
            p, v = meridian3d(cx, cy, R, spin + i * math.pi / 8 * 2 / 2 * 1.0 + 0.0, 70)
            draw_runs(fr, 'ui', cam.arr(p), v, a * meridians * 0.55, 1.2, back=0.18)


# —— precomputed shapes ——
TITLE_SIZE = 84
_t1, _w1 = text_outlines('How much extra ', TITLE_SIZE, SERIF)
_t2, _w2 = text_outlines('filament?', TITLE_SIZE, SERIF, italic=True, x=_w1)
TITLE = _t1 + _t2
TITLE_W = _w1 + _w2
TITLE_X, TITLE_Y = -TITLE_W / 2, -10.0      # world (bench), baseline-left


def title_world():
    return [[c + np.array([TITLE_X, TITLE_Y]) for c in g['contours']] for g in TITLE]


TEX = {k: Tex(k) for k in ('volume', 'derivStep', 'derivative', 'surface', 'paint', 'hatbox', 'shell', 'plug1', 'plug2',
                           'plug3', 'linear', 'exact', 'exactVal', 'gap', 'second', 'coat')}


def tex_world(fr, cam, eq, x, y, size_w, t, t0, rate=0.06, a=1.0, flash=None):
    """A formula in the world: baseline-left at world (x, y), font size in world units."""
    tx = TEX[eq]
    sx, sy = cam.s(x, y)
    placed = tx.place(size_w * cam.z, sx, sy)
    draw_glyphs(fr, placed, tx.glyphs, t, t0, rate, a, flash=flash)
    return placed


def tex_glass(fr, eq, x, y, size, t, t0, rate=0.05, a=1.0, flash=None):
    tx = TEX[eq]
    placed = tx.place(size, x, y)
    draw_glyphs(fr, placed, tx.glyphs, t, t0, rate, a, flash=flash)
    return placed


def glyph_index(eq, code, nth=1):
    seen = 0
    for i, g in enumerate(TEX[eq].glyphs):
        if g['code'] == code:
            seen += 1
            if seen == nth: return i
    raise KeyError(f'{eq}: no glyph {code} #{nth}')


# ============================================================== scenes
def sc_power(fr, t, cam):
    """0–1.6 s: a dot, a line, the graticule."""
    if t > 2.0: return 1.0
    u1 = ramp(t, 0.15, 0.45)
    if t < 0.6:
        fr.dot('hot', CX, CY, 3 + 4 * u1, 0.9 * smooth(t / 0.15))
    u2 = ramp(t, 0.5, 0.5)
    if 0.5 <= t < 1.3:
        half = (W / 2) * out3(u2)
        fr.line('hot', CX - half, CY, CX + half, CY, 0.8 * (1 - ramp(t, 1.0, 0.3)), 2.0)
    return smooth(ramp(t, 0.85, 0.8))


def sc_title_print(fr, t, cam):
    """The title written by the beam; its letters fly into the first layer; the print."""
    if t > B['twoSpheres'] + 2: return
    tw = title_world()
    late = t >= B['twoSpheres'] - 0.2
    if T_TITLE <= t < T_FLY + 1.2:
        if t < T_FLY:
            glyphs = [{'amb': False} for _ in tw]
            placed = [[cam.arr(c) for c in g] for g in tw]
            draw_glyphs(fr, placed, glyphs, t, T_TITLE, rate=0.085, a=1.0, ch='ui', writing=0.4)
        else:
            u = ease(ramp(t, T_FLY, 1.1))
            hs = layer_heights(RW1)
            ring, _ = ring3d(0, 0, RW1, hs[0], 160)
            n = len(tw)
            for i, g in enumerate(tw):
                ui = ease(clamp(u * 1.35 - i * 0.35 / n))
                a0, a1 = int(i / n * 150), int((i + 1) / n * 150) + 6
                target = ring[a0:a1]
                src = [c for c in g]
                pts = morph(src, [target] * len(src), ui, 48)
                for p in pts:
                    fr.poly('ui' if ui < 0.6 else 'beam', cam.arr(p), 0.85, 1.6)
                    if 0.05 < ui < 0.95: fr.dot('hot', *cam.s(*p[-1]), 1.6, 0.7)
    # the print: layers bottom to top, the nozzle is the beam's head
    if T_FLY + 0.9 <= t and not late:
        p = ramp(t, T_PRINT[0], T_PRINT[1] - T_PRINT[0])
        done = p * NRINGS
        hs = layer_heights(RW1)
        grow = 1 + (M.DR / M.R0) * smooth(ramp(t, A['to804'], 0.5))   # 8.00 → 8.04 shown in the readout only
        R = RW0 if t < A['to804'] else RW0 * grow
        for k, h in enumerate(hs):
            if k > done: break
            pts, vis = ring3d(0, 0, R, h * R / RW1, 120)
            frac = clamp(done - k)
            if frac < 1:
                q, head = partial(pts, frac)
                sv = vis[:len(q)] if len(vis) >= len(q) else np.append(vis, vis[-1])
                draw_runs(fr, 'beam', cam.arr(q), sv[:len(q)], 0.85, 1.6)
                hx, hy = cam.s(*head)
                fr.dot('hot', hx, hy, 3.2, 1.0)
                fr.dot('beam', hx, hy, 6, 0.5)
                # the short trail behind the nozzle
                tail = q[-12:]
                fr.poly('hot', cam.arr(tail), 0.6, 1.4)
            else:
                draw_runs(fr, 'beam', cam.arr(pts), vis, 0.72 * (1 - smooth((cam.z - 1.5) / 2.5)), 1.5)
        sil = smooth(ramp(t, T_PRINT[1] - 0.4, 0.8))
        sx, sy = cam.s(0, 0)
        fr.arc('beam', sx, sy, R * cam.z, sil * 0.95, 2.4)
        if t < T_PRINT[1] + 0.6:
            fr.text('ui', f'LAYER {min(NRINGS, int(done) + 1):02d}/{NRINGS}', 72, 140, 24, a=0.75 * env(t, T_PRINT[0], T_PRINT[1] + 0.6))
        # the radius cursor and 8.00 → 8.04
        ra = env(t, A['radius8'] - 0.2, B['twoSpheres'] - 0.1, 0.4, 0.3)
        if ra > 0:
            u = out3(ramp(t, A['radius8'] - 0.2, 0.6))
            x0, y0 = cam.s(0, 0)
            x1, y1 = cam.s(R * u, 0)
            fr.line('amb', x0, y0, x1, y1, ra, 1.8)
            fr.dot('amb', x0, y0, 3, ra)
            val = M.R0 + M.DR * smooth(ramp(t, A['to804'], 0.5))
            if cam.z < 3:
                fr.text('amb', f'r = {val:.2f} cm', x0 + 24, y0 - 18, 30, a=ra * u)
            fl = math.exp(-max(0, t - A['to804'] - 0.5) / 0.3) * (t >= A['to804'])
            if fl > 0.02 and cam.z < 3: fr.text('hot', f'r = {val:.2f} cm', x0 + 24, y0 - 18, 30, a=ra * fl * 0.7)
        # at ×30: the intended rim (dashed) inside the printed one, and the 0.4 mm between them
        za = smooth((cam.z - 4) / 8) * (t >= A['to804'])
        if za > 0:
            sx, sy = cam.s(0, 0)
            fr.arc('ui', sx, sy, RW0 * cam.z, za * 0.8, 1.6, dash=[10, 8])
            xi, xo = cam.s(RW0, 0)[0], cam.s(RW1, 0)[0]
            yy = CY + 120
            measure_h(fr, yy, xi, xo, za)
            fr.text('amb', 'Δr = 0.04 cm = 0.4 mm', xo + 22, yy + 9, 30, a=za)
            fr.text('ui', 'intended 8.00 cm', xi - 22, CY - 60, 24, a=za * 0.8, align='r')
            fr.text('ui', 'printed 8.04 cm', xo + 22, CY - 60, 24, a=za * 0.8)


def sphere_pos(t):
    """Where the intended (A, 8.00) and printed (B, 8.04) spheres sit, bench x, and their alphas."""
    t0 = B['twoSpheres']
    a_in = smooth(ramp(t, t0 + 0.4, 0.9))
    bx = lerp(0, 470, ease(ramp(t, t0 + 0.1, 1.3)))
    ax = -470.0
    # the shell game: they swap twice while their labels are hidden
    s1, s2 = A['whichBigger'] - 0.1, A['whichBigger'] + 0.9
    for s in (s1, s2):
        u = ease(ramp(t, s, 0.8))
        ax, bx = lerp(ax, bx, u), lerp(bx, ax, u)
    # imagine one inside the other: both slide to the centre
    u = ease(ramp(t, A['takeSphere'], 2.4))
    ax, bx = lerp(ax, 0, u), lerp(bx, 0, u)
    return ax, bx, a_in


def sc_two_spheres(fr, t, cam):
    t0, t1 = B['twoSpheres'], B['derivative']
    if not (t0 - 0.2 <= t < t1 + 0.5): return
    ax, bx, a_in = sphere_pos(t)
    spin = 0.22 * t
    s1 = A['whichBigger'] - 0.1
    swapped = s1 + 0.4 <= t < s1 + 1.4  # after one swap the positions are exchanged until the second
    # sphere B continues the printed one
    gone = 1 - smooth(ramp(t, A['whatLeft'], 0.6))        # the intended sphere switches off
    sphere(fr, cam, bx, 0, RW1, 1.0, rings=1.0 * (1 - 0.6 * smooth(ramp(t, A['whatLeft'], 0.6))), meridians=0.0)
    sphere(fr, cam, ax, 0, RW0, a_in * gone * (1 - 0.5 * smooth(ramp(t, A['takeSphere'] + 1.6, 0.8))), rings=1.0,
           ch='beam' if t < A['takeSphere'] + 1.6 else 'ui')
    # labels: hidden during the swap
    hide = env(t, s1 - 0.1, A['whichBigger'] + 1.9, 0.15, 0.3)
    la = a_in * (1 - smooth(ramp(t, A['takeSphere'], 0.5)))
    for x, r, name in ((ax, M.R0, 'intended'), (bx, M.R1, 'printed')):
        sx, sy = cam.s(x, RW1 + 70)
        if la * (1 - hide) > 0:
            fr.text('ui', f'{name}', sx, sy, 24, a=la * (1 - hide) * 0.7, align='c')
            fr.text('ui', f'r = {r:.2f} cm', sx, sy + 34, 26, a=la * (1 - hide), align='c')
        if la * hide > 0:
            fr.text('ui', 'r = ?', sx, sy + 34, 26, a=la * hide, align='c')
    # but precisely: cursors on both crowns
    ca = env(t, A['precisely'] + 0.3, A['takeSphere'] + 0.2, 0.4, 0.4)
    if ca > 0:
        for x, R in ((ax, RW0), (bx, RW1)):
            y = cam.s(0, -R * math.cos(0))[1]
        ya, yb = cam.s(0, -RW0)[1], cam.s(0, -RW1)[1]
        cursor_h(fr, ya, cam.s(ax - 380, 0)[0], cam.s(bx + 380, 0)[0], ca)
        cursor_h(fr, yb, cam.s(ax - 380, 0)[0], cam.s(bx + 380, 0)[0], ca)
        fa = smooth(ramp(t, A['this004'], 0.5)) * ca
        fr.text('amb', 'Δ = 0.04 cm', cam.s(bx + 380, 0)[0] - 4, yb - 26, 30, a=fa, align='r')
        fr.text('ui', f'{(RW1 - RW0) * cam.z:.1f} px apart at this scale', cam.s(bx + 380, 0)[0] - 4, yb - 62, 22, a=fa * 0.65, align='r')
    # the shell: what is left, amber, at true scale; at ×40 it is a band
    sa = smooth(ramp(t, A['whatLeft'] + 0.1, 0.8)) * (1 - smooth(ramp(t, t1 - 0.4, 0.5)))
    if sa > 0:
        sx, sy = cam.s(0, 0)
        r0, r1 = RW0 * cam.z, RW1 * cam.z
        fr.arc('amb', sx, sy, r1, sa * 0.95, 1.8)
        fr.arc('amb', sx, sy, r0, sa * 0.8, 1.4)
        band = r1 - r0
        if band > 6:
            n = int(min(band / 3.0, 60))
            for i in range(1, n):
                fr.arc('amb', sx, sy, r0 + band * i / n, sa * 0.22, 1.2)
            # true scale: the band is the real 0.04 cm at ×40
            px, py = cam.s(*P_SHELL)
            nx, ny = math.cos(_sh_a), math.sin(_sh_a)
            ia, ob = cam.s(RW0 * nx, RW0 * ny), cam.s(RW1 * nx, RW1 * ny)
            fr.text('amb', 'the shell · 0.04 cm thick', ob[0] + 40, ob[1] - 30, 30, a=sa * smooth((band - 20) / 20))
            fr.text('ui', 'true scale at ×40', ob[0] + 40, ob[1] + 8, 22, a=sa * 0.7 * smooth((band - 20) / 20))
    # the shell's volume: unknown
    va = env(t, A['volShell'], t1 - 0.2, 0.4, 0.4)
    if va > 0:
        readouts(fr, 1430, 260, [('V(shell)', '?', '', 'amb', 1.0),
                                 ('', 'extra filament', '', 'ui', smooth(ramp(t, A['knowExactly'], 0.5)))], a=va)


def sc_derivation(fr, t, cam):
    t0, t1 = B['derivative'] - 0.5, A['surfaceArea'] + 2.2
    if not (t0 <= t < t1): return
    x, y = FZ[0] - 360, FZ[1] - 150
    size = 92
    dim = 1 - 0.55 * smooth(ramp(t, A['familiar'], 0.6))
    tex_world(fr, cam, 'volume', x, y, size, t, A['volSphere'] + 0.5, a=dim)
    # how fast the volume changes as the radius increases: a live readout pair
    la = env(t, A['howFast'], A['derivative'] + 0.2, 0.4, 0.4)
    if la > 0:
        u = smooth(ramp(t, A['howFast'] + 0.4, 2.8))
        r = M.R0 + M.DR * (math.sin(u * math.pi * 2 - math.pi / 2) * 0.5 + 0.5)
        sx, sy = cam.s(FZ[0] + 520, FZ[1] - 205)
        readouts(fr, sx, sy, [('r', f'{r:.3f}', 'cm', 'ui'), ('V', f'{M.volume(r):.2f}', 'cm³', 'beam')], size=26, lh=40, a=la)
    i3a = glyph_index('derivStep', '33', 1)
    i3b = glyph_index('derivStep', '33', 2)
    pl = tex_world(fr, cam, 'derivStep', x, y + 150, size, t, A['derivative'] + 0.2, a=dim,
                   flash={i3a: A['threeDown'], i3b: A['cancels']})
    # the 3s cancel: a hot stroke through each
    for i, tc in ((i3a, A['cancels'] - 0.1), (i3b, A['cancels'] + 0.25)):
        u = out3(ramp(t, tc, 0.3))
        if u > 0:
            allp = np.concatenate(pl[i])
            x0, y0 = allp.min(0); x1, y1 = allp.max(0)
            fr.line('hot', x0 - 6, y1 + 6, lerp(x0 - 6, x1 + 6, u), lerp(y1 + 6, y0 - 6, u), 0.9 * dim, 2.4)
    # 4πr²: the result; its letters fly to the sphere
    fly = ramp(t, A['surfaceArea'], 1.9)
    if fly <= 0:
        placed = tex_world(fr, cam, 'derivative', x, y + 300, size, t, A['leftWith'] + 0.3)
        box = env(t, A['familiar'], A['surfaceArea'], 0.6, 0.2)
        if box > 0:
            i0 = glyph_index('derivative', '34')
            allp = np.concatenate([c for g in placed[i0:] for c in g])
            (x0, y0), (x1, y1) = allp.min(0), allp.max(0)
            q = [(x0 - 18, y0 - 18), (x1 + 18, y0 - 18), (x1 + 18, y1 + 18), (x0 - 18, y1 + 18), (x0 - 18, y0 - 18)]
            pp, head = partial(np.array(q), out3(ramp(t, A['familiar'], 0.7)))
            fr.poly('ui', pp, box * 0.9, 1.8)
            fr.dot('hot', *head, 2.0, box * (1 - ramp(t, A['familiar'] + 0.7, 0.3)))
    else:
        u = ease(fly)
        tx = TEX['derivative']
        i0 = glyph_index('derivative', '34')
        k = size / 1000
        src = []
        for g in tx.glyphs[i0:]:
            for c in g['contours']:
                src.append(np.stack([x + (c[:, 0] - tx.x0) * k, y + 300 + c[:, 1] * k], 1))
        dst = []
        for h in layer_heights(RW0, 9):
            p, _ = ring3d(0, 0, RW0, h, 90)
            dst.append(p)
        dst.append(circle_pts(0, 0, RW0, 140))
        for p in morph(src, dst, u, 64):
            fr.poly('beam' if u > 0.5 else 'ui', cam.arr(p), 0.9, 1.8)
            if u < 0.97: fr.dot('hot', *cam.s(*p[len(p) // 2]), 1.8, 0.6)


def unroll_state(t):
    """(slide, unroll, edge): rings slide to the cylinder, the cylinder unrolls, the sheet turns edge-on."""
    s = ease(ramp(t, A['multiplying'] - 0.1, 1.5))
    u = ease(ramp(t, A['multiplying'] + 1.5, 2.6))
    e = ease(ramp(t, A['callDr'], 1.6)) * (1 - ease(ramp(t, A['callDv'] - 0.2, 1.6)))
    return s, u, e


def sheet_points(R, h, s, u, e, n=140, elev=ELEV):
    """One layer of the surface at height h: on the sphere (s=0), slid out to the cylinder (s=1),
    unrolled flat by u (bending radius R/(1−u)), turned about the vertical axis by e (edge-on)."""
    rho = lerp(math.sqrt(max(R * R - h * h, 0)), R, s)
    # arc length from the front seam-opposite point; the sheet stays attached at the front line
    L = math.pi * rho
    sarc = np.linspace(-L, L, n)
    bend = rho / max(1 - u, 1e-4)
    phi = sarc / bend
    x = bend * np.sin(phi)
    z = -rho + bend * (1 - np.cos(phi))
    # turn about the vertical axis (edge-on): x → x cos θ, z → x sin θ
    th = e * math.pi / 2
    x, z = x * math.cos(th) - (z + rho) * math.sin(th), x * math.sin(th) + (z + rho) * math.cos(th) - rho
    el = elev * (1 - u)
    px = x
    py = -h * math.cos(el) - z * math.sin(el)
    vis = (h * math.sin(el) - z * math.cos(el)) > -1e-6
    return np.stack([px, py], 1), vis


def sc_paint(fr, t, cam):
    t0, t1 = B['paint'] - 0.3, B['plugIn'] + 1.6
    if not (A['surfaceArea'] + 1.6 <= t < t1): return
    s, u, e = unroll_state(t)
    spin = 0.25 * t
    R = RW0
    # the ball: rings (from the formula's letters), the seams of a basketball
    ball = 1 - smooth(ramp(t, A['multiplying'] - 0.2, 0.6))
    if ball > 0:
        sphere(fr, cam, 0, 0, R, ball, rings=1.0, nrings=9, sil=1.0)
        seam = smooth(ramp(t, A['basketball'], 1.0)) * ball
        if seam > 0:
            for lon in (spin, spin + math.pi / 2):
                p, v = meridian3d(0, 0, R, lon, 90)
                draw_runs(fr, 'beam', cam.arr(p), v, seam * 0.9, 2.0)
            p, v = ring3d(0, 0, R, 0, 120)
            draw_runs(fr, 'beam', cam.arr(p), v, seam * 0.9, 2.0)
            # the two curved seams
            for side in (1, -1):
                lat = np.linspace(-math.pi / 2, math.pi / 2, 80)
                lon = spin + math.pi / 4 + side * (math.pi / 4) * np.cos(lat) ** 0.7 * 0.0 + side * 0.55 * np.cos(lat)
                x = R * np.cos(lat) * np.cos(lon + (0 if side > 0 else math.pi))
                z = R * np.cos(lat) * np.sin(lon + (0 if side > 0 else math.pi))
                h = R * np.sin(lat)
                px = x; py = -h * math.cos(ELEV) - z * math.sin(ELEV)
                vis = (h * math.sin(ELEV) - z * math.cos(ELEV)) > 0
                draw_runs(fr, 'beam', cam.arr(np.stack([px, py], 1)), vis, seam * 0.8, 1.8)
    # the paint coat: an amber layer on every ring
    coat = smooth(ramp(t, A['paintCoat'], 0.8))
    hs = layer_heights(R, 13)
    if coat > 0:
        for k, h in enumerate(hs):
            p, v = sheet_points(R + 1.6, h, s, u, e, 140)
            # rings appear bottom to top as the paint goes on
            ka = clamp(ramp(t, A['paintCoat'] + 0.05 * k, 0.3)) * coat
            draw_runs(fr, 'amb', cam.arr(p), v, ka * 0.9, 1.6, back=0.3)
        if s > 0.05:
            # the cylinder / sheet outline: top and bottom edges and the two seams
            top, vt = sheet_points(R, R, 1, u, e, 140)
            bot, vb = sheet_points(R, -R, 1, u, e, 140)
            oa = smooth(ramp(t, A['multiplying'] + 0.4, 0.8))
            draw_runs(fr, 'beam', cam.arr(top), vt, oa, 2.2, back=0.3)
            draw_runs(fr, 'beam', cam.arr(bot), vb, oa, 2.2, back=0.3)
            for idx in (0, -1):
                fr.line('beam', *cam.s(*top[idx]), *cam.s(*bot[idx]), oa * smooth(u * 3), 2.2)
        sil = (1 - s) * coat
        sx, sy = cam.s(0, 0)
        fr.arc('amb', sx, sy, (R + 1.6) * cam.z, sil * 0.9, 1.8)
        if ball > 0: fr.text('amb', 'paint coat', *cam.s(R * 0.75 + 40, -R * 0.75 - 20), 28, a=coat * ball)
    # labels on the flat sheet
    fa = smooth(ramp(t, A['multiplying'] + 3.6, 0.6)) * (1 - e) * (1 - smooth(ramp(t, B['plugIn'] - 0.4, 0.4)))
    if fa > 0:
        L = M.SHEET_LENGTH * CM
        x0, y0 = cam.s(-L / 2, R + 46)
        x1, _ = cam.s(L / 2, R + 46)
        measure_h(fr, y0, x0, x1, fa * 0.7, 1.4)
        fr.text('ui', f'2πr = {M.SHEET_LENGTH:.2f} cm', (x0 + x1) / 2, y0 + 36, 26, a=fa, align='c')
        xs, ys0 = cam.s(L / 2 + 40, -R)
        _, ys1 = cam.s(L / 2 + 40, R)
        measure_v(fr, xs, ys0, ys1, fa * 0.7, 1.4)
        fr.text('ui', '2r = 16 cm', xs + 18, (ys0 + ys1) / 2, 26, a=fa)
    # the edge, at ×32: the thickness is dr
    ea = smooth((cam.z - 6) / 10) * (A['callDr'] < t)
    if ea > 0:
        sx, sy = cam.s(0, 0)
        xa, xb = cam.s(-0.8, 0)[0], cam.s(0.8, 0)[0]
        for xx in (xa, xb):
            fr.line('amb', xx, 0, xx, H, ea * 0.95, 1.8)
        for i in range(1, 12):
            xx = lerp(xa, xb, i / 12)
            fr.line('amb', xx, 0, xx, H, ea * 0.2, 1.2)
        yy = CY + 140
        measure_h(fr, yy, xa, xb, ea)
        fr.text('amb', 'dr = 0.04 cm', xb + 26, yy + 10, 34, a=ea)
        ra = smooth(ramp(t, A['radiusChanged'], 0.5)) * ea
        fr.text('ui', 'how much the radius changed: Δr = dr', xb + 26, yy + 52, 24, a=ra * 0.8)
        fr.text('ui', 'the sheet, seen edge-on', xa - 26, CY - 160, 24, a=ea * 0.7, align='r')
    # dV: the sheet's volume, the sheet lights amber
    va = smooth(ramp(t, A['callDv'] + 1.2, 0.8)) * (1 - smooth(ramp(t, B['plugIn'] - 0.4, 0.4)))
    if va > 0 and e < 0.05:
        L = M.SHEET_LENGTH * CM
        x0, y0 = cam.s(-L / 2, -R)
        x1, y1 = cam.s(L / 2, R)
        step = 7.0
        n = int((x1 - x0) / step)
        for i in range(n + 1):
            xx = x0 + i * step
            fr.line('amb', xx, y0, xx, y1, va * 0.13, 1.2)
        fr.text('amb', 'dV', (x0 + x1) / 2, (y0 + y1) / 2 + 22, 64, a=va, align='c', family=SERIF, italic=True)
        fr.text('ui', 'the volume of the sheet', (x0 + x1) / 2, (y0 + y1) / 2 + 66, 24, a=va * 0.8, align='c')


def sc_plug(fr, t, cam):
    t0, t1 = B['plugIn'] - 0.3, B['graph'] + 1.8
    if not (t0 <= t < t1): return
    x, y = FZ2[0] - 420, FZ2[1] - 90
    size = 96
    tex_world(fr, cam, 'plug1', x, y, size, t, A['plug8'] + 0.1, rate=0.07)
    pl = TEX['plug1'].place(size * cam.z, *cam.s(x, y))
    eqx = None
    i_eq = glyph_index('plug1', '3D')
    allp = np.concatenate(pl[i_eq]); eqx = (allp[:, 0].min() - cam.s(0, 0)[0]) / cam.z
    t2 = A['about3217'] - 1.7
    tex_world(fr, cam, 'plug2', eqx, y + 150, size, t, t2, rate=0.08)
    tex_world(fr, cam, 'plug3', eqx, y + 300, size, t, A['about3217'] - 0.1, rate=0.08)
    fa = smooth(ramp(t, A['about3217'] + 1.2, 0.6))
    sx, sy = cam.s(x, y + 400)
    fr.text('ui', 'of extra filament, estimated', sx + (eqx - x) * cam.z, sy, 26, a=fa * 0.8)


def V_s(cam, r, V):
    return cam.s(*gw(r, V))


def curve_pts(cam, f, r0, r1, n=700):
    rs = np.linspace(r0, r1, n)
    vs = np.array([f(r) for r in rs])
    xs = CX + (GX0 + KX * rs - cam.cx) * cam.z
    ys = CY + ((GY0 - cam.cy) - KY * vs) * cam.z
    return np.stack([xs, ys], 1)


def visible_r(cam, lo=0.0, hi=10.5):
    r0 = (cam.w(-20, 0)[0] - GX0) / KX
    r1 = (cam.w(W + 20, 0)[0] - GX0) / KX
    return max(lo, r0), min(hi, r1)


def sc_graph(fr, t, cam):
    t0 = B['graph'] - 0.2
    if not (t0 <= t < B['whyLow'] + 2.0 or A['seeHere'] - 0.2 <= t < B['close'] + 2.0): return
    late = t >= A['seeHere'] - 0.2
    # axes
    aa = smooth(ramp(t, A['graphQ'] - 0.4, 1.2))
    if aa > 0:
        ox, oy = cam.s(GX0, GY0)
        xe, _ = cam.s(GX0 + KX * 10.8, GY0)
        _, ye = cam.s(GX0, GY0 - KY * 4600)
        ua = out3(ramp(t, A['graphQ'] - 0.4, 0.9))
        fr.line('ui', ox, oy, lerp(ox, xe, ua), oy, aa * 0.9, 1.8)
        fr.line('ui', ox, oy, ox, lerp(oy, ye, ua), aa * 0.9, 1.8)
        if cam.z < 3:
            for r in range(1, 11):
                xx, _ = cam.s(*gw(r, 0))
                fr.line('ui', xx, oy, xx, oy + 9, aa * 0.8, 1.4)
                if r % 2 == 0: fr.text('ui', f'{r}', xx, oy + 36, 22, a=aa * 0.8, align='c')
            for V in range(1000, 4600, 1000):
                _, yy = cam.s(*gw(0, V))
                fr.line('ui', ox - 9, yy, ox, yy, aa * 0.8, 1.4)
                fr.text('ui', f'{V}', ox - 16, yy + 8, 22, a=aa * 0.8, align='r')
            fr.text('ui', 'r  (cm)', xe + 16, oy + 8, 24, a=aa * 0.85)
            fr.text('ui', 'V  (cm³)', ox - 20, ye - 18, 24, a=aa * 0.85)
    # V(r), written by the beam
    rh = head_r(t)
    if rh > 0:
        r0, r1 = visible_r(cam, 0.0, rh)
        if r1 > r0:
            p = curve_pts(cam, M.volume, r0, r1)
            fr.poly('beam', p, 1.0, 2.4)
        if rh < 10.5:
            hx, hy = V_s(cam, rh, M.volume(rh))
            fr.dot('hot', hx, hy, 3.4, 1.0); fr.dot('beam', hx, hy, 7, 0.5)
        if cam.z < 3 and t > T_WRITE[1]:
            lx, ly = V_s(cam, 10.0, M.volume(10.0))
            fr.text('beam', 'V(r) = 4/3 πr³', lx - 290, ly + 10, 28, a=smooth(ramp(t, T_WRITE[1], 0.5)) * (1 - smooth((cam.z - 1.4) / 0.6)))
    # the tangent at r = 8, in the paler channel
    ta = smooth(ramp(t, A['tangent8'], 0.4))
    if ta > 0:
        ut = out3(ramp(t, A['tangent8'], 1.0))
        span = 2.4 if not late else 2.4 + 3.0 * smooth(ramp(t, A['concave'], 1.6))
        lo, hi = M.R0 - span * ut, min(M.R0 + 2.4 * ut, 10.5)
        lo = max(lo, M.R0 - M.V0 / M.SLOPE)  # where the tangent meets V = 0
        r0, r1 = visible_r(cam, lo, hi)
        if r1 > r0:
            fr.poly('ui', curve_pts(cam, M.L, r0, r1, 4), ta, 2.0)
        px, py = V_s(cam, M.R0, M.V0)
        fr.dot('hot', px, py, 3.6, ta)
        if cam.z < 3:
            fr.text('ui', 'tangent at r = 8', px + 20, py + 44, 24, a=ta * 0.85 * (1 - smooth((cam.z - 1.4) / 0.6)))
    # ×60: dr and dV
    z60 = smooth((cam.z - 20) / 25)
    z60 *= 1 - smooth((cam.z - 150) / 300)
    if z60 > 0 and not late:
        tri = smooth(ramp(t, A['from8'], 0.6)) * z60 * (1 - smooth(ramp(t, B['whyLow'], 0.3)))
        if tri > 0:
            x8, y8 = V_s(cam, M.R0, M.V0)
            x84, _ = V_s(cam, M.R1, M.V0)
            ux = out3(ramp(t, A['from8'], 0.8))
            fr.line('amb', x8, y8, lerp(x8, x84, ux), y8, tri, 2.0)
            for xx in (x8, x84):
                fr.line('amb', xx, y8 - 600, xx, H, tri * 0.35, 1.2, dash=[6, 6])
            fr.text('amb', 'dr = 0.04', (x8 + x84) / 2, y8 + 42, 30, a=tri, align='c')
            ua = smooth(ramp(t, A['goesUp'], 0.6)) * tri
            if ua > 0:
                _, yL = V_s(cam, M.R1, M.L1)
                uy = out3(ramp(t, A['goesUp'], 0.8))
                fr.line('amb', x84, y8, x84, lerp(y8, yL, uy), ua, 2.4)
                fr.text('amb', 'dV = 32.17', x84 + 22, (y8 + yL) / 2 + 10, 30, a=ua)
                fr.dot('hot', x84, yL, 3.2, ua)
            # ΔV beside dV: on the curve at 8.04
            da = smooth(ramp(t, A['around323'] - 0.1, 0.6)) * tri
            if da > 0:
                _, yV = V_s(cam, M.R1, M.V1)
                xd = x84 + 300
                fr.line('amb', xd, y8, xd, yV, da * 0.95, 2.4)
                fr.line('amb', x84, yV, xd + 10, yV, da * 0.4, 1.2, dash=[5, 5])
                fr.line('amb', x84, y8, xd + 10, y8, da * 0.4, 1.2, dash=[5, 5])
                fr.text('amb', 'ΔV = 32.33', xd + 22, (y8 + yV) / 2 + 60, 30, a=da)
                fr.dot('hot', x84, yV, 3.2, da)
            # labels for the two lines
            if t > A['similar']:
                sa = smooth(ramp(t, A['similar'], 0.6)) * tri * 0
        lab = z60 * env(t, A['similar'], A['absDiff'], 0.5, 0.3)
        if lab > 0:
            fr.text('ui', 'curve and tangent: one line at ×60', CX + 180, H - 230, 24, a=lab * 0.8)
    # ×5000: the gap
    zg = smooth((cam.z - 1500) / 1500)
    if zg > 0:
        x, yV = V_s(cam, M.R1, M.V1)
        _, yL = V_s(cam, M.R1, M.L1)
        fr.dot('hot', x, yV, 3.4, zg); fr.dot('hot', x, yL, 3.4, zg)
        ga = smooth(ramp(t, A['absDiff'] + 2.7, 0.5)) * zg
        if ga > 0:
            for yy in (yV, yL):
                cursor_h(fr, yy, 0, W, ga * 0.8)
            measure_v(fr, x + 180, yV, yL, ga)
            fr.text('amb', 'ΔV − dV = 0.16 cm³', x + 210, (yV + yL) / 2 - 4, 34, a=ga)
            fr.text('amb', f'{M.ERROR_PCT:.1f} % of ΔV', x + 210, (yV + yL) / 2 + 40, 26, a=ga * smooth(ramp(t, A['only016'] + 0.6, 0.5)))
            fr.text('beam', 'curve  V(8.04) = 2176.99', x - 30, yV - 22, 26, a=ga, align='r')
            fr.text('ui', 'tangent  L(8.04) = 2176.83', x - 30, yL + 40, 26, a=ga, align='r')
    # concave up: the gap between curve and tangent, lit amber
    if late:
        ha = smooth(ramp(t, A['fallsBelow'], 0.9)) * (1 - smooth(ramp(t, B['close'], 0.4)))
        if ha > 0:
            lo = max(M.R0 - 5.4, M.R0 - M.V0 / M.SLOPE)
            r0, r1 = visible_r(cam, lo, 10.4)
            step = 7 / (KX * cam.z)
            rs = np.arange(r0, r1, step)
            for r in rs:
                xa, ya = V_s(cam, r, M.volume(r))
                _, yb = V_s(cam, r, M.L(r))
                if yb - ya > 1.5: fr.line('amb', xa, ya, xa, yb, ha * 0.55, 1.2)
        gl = smooth(ramp(t, A['tinyGap'], 0.5)) * (1 - smooth(ramp(t, B['close'], 0.4)))
        if gl > 0:
            x, y = V_s(cam, M.R1, M.V1)
            fr.arc('amb', x, y, 14, gl, 1.8)
            fr.text('amb', 'the 0.16 cm³ is here', x - 34, y - 30, 28, a=gl, align='r')


def sc_coats(fr, t, cam):
    t0, t1 = B['whyLow'] + 0.4, A['seeHere'] + 1.0
    if not (t0 <= t < t1): return
    R = RW0
    X = 15                    # thickness ×15 so four coats can be seen
    d = M.DR * CM * X
    a0, a1 = math.radians(-150), math.radians(-30)
    sx, sy = cam.s(0, 0)
    base = smooth(ramp(t, t0, 0.8)) * (1 - smooth(ramp(t, t1 - 0.6, 0.5)))
    fr.arc('beam', sx, sy, R * cam.z, base, 2.4)
    fr.text('ui', 'the ball, cut through', *cam.s(0, -R + 60), 24, a=base * 0.7, align='c')
    starts = [A['oncePainted'] + 0.3, A['slightlyBigger'] + 0.6, A['paintOnPaint'] + 0.2, A['paintOnPaint'] + 0.9]
    full = (a1 - a0) * R
    for k, s in enumerate(starts):
        ca = smooth(ramp(t, s, 0.5)) * base
        if ca <= 0: continue
        rin, rout = R + k * d, R + (k + 1) * d
        mid = (rin + rout) / 2
        u = out3(ramp(t, s, 0.7))
        span = (a1 - a0) * u
        aa, bb = (a0 + a1) / 2 - span / 2, (a0 + a1) / 2 + span / 2
        for rr in (rin, rout):
            fr.arc('amb', sx, sy, rr * cam.z, ca * 0.9, 1.6, aa, bb)
        n = 5
        for i in range(1, n):
            fr.arc('amb', sx, sy, lerp(rin, rout, i / n) * cam.z, ca * 0.22, 1.2, aa, bb)
        fr.text('ui', f'coat {k + 1}  {(a1 - a0) * mid / CM:.2f} cm', 1560, 420 - k * 36, 24, a=ca * 0.85)
        # we priced every coat at the ball's own surface: that length, laid on the coat
        oa = smooth(ramp(t, A['originalSa'] + 0.3 * k, 0.5)) * base
        if oa > 0:
            half = full / mid / 2
            c0, c1 = (a0 + a1) / 2 - half, (a0 + a1) / 2 + half
            fr.arc('hot', sx, sy, mid * cam.z, oa * 0.75, 2.0, c0, c1, dash=[10, 7])
            ma = smooth(ramp(t, A['underestimated'] + 0.2 * k, 0.5)) * base
            if ma > 0:
                for e0, e1 in ((a0, c0), (c1, a1)):
                    o = circle_pts(sx, sy, rout * cam.z - 1, 16, e0, e1)
                    i_ = circle_pts(sx, sy, rin * cam.z + 1, 16, e1, e0)
                    fr.fill('amb', [np.concatenate([o, i_])], ma * 0.85)
    fr.text('ui', 'THICKNESS ×15', 90, 330, 22, a=base * 0.75)
    ta = smooth(ramp(t, A['originalSa'] + 0.2, 0.6)) * base
    if ta > 0:
        sxl, syl = 90, 380
        fr.text('hot', '- - -  priced at the ball’s own surface', sxl, syl, 22, a=ta * 0.8)
        fr.text('amb', '█  left out', sxl, syl + 32, 22, a=smooth(ramp(t, A['underestimated'], 0.5)) * base)


def sc_close(fr, t, cam):
    t0 = B['close'] - 0.1
    if t < t0: return
    spin = 0.2 * t
    a = smooth(ramp(t, t0 + 0.4, 1.0))
    for x, R in ((-470, RW0), (470, RW1)):
        sphere(fr, cam, x, 0, R, a, rings=1.0)
    for x, r, name in ((-470, M.R0, 'intended'), (470, M.R1, 'printed')):
        sx, sy = cam.s(x, RW1 + 70)
        fr.text('ui', name, sx, sy, 24, a=a * 0.7, align='c')
        fr.text('ui', f'r = {r:.2f} cm', sx, sy + 34, 26, a=a, align='c')
    ca = smooth(ramp(t, A['extra4'] - 0.2, 0.6))
    if ca > 0:
        ya, yb = cam.s(0, -RW0)[1], cam.s(0, -RW1)[1]
        xl, xr = cam.s(-470 - 360, 0)[0], cam.s(470 + 360, 0)[0]
        cursor_h(fr, ya, xl, xr, ca)
        cursor_h(fr, yb, xl, xr, ca)
        fr.text('amb', 'Δr = 0.4 mm', CX, yb - 22, 30, a=ca, align='c')
    va = smooth(ramp(t, A['cost'] - 0.2, 0.6))
    rows = [('dV', f'≈{M.fmt(M.dV)}', 'cm³  estimate', 'amb', 1.0),
            ('ΔV', f'≈{M.fmt(M.deltaV)}', 'cm³  actual', 'amb', smooth(ramp(t, A['cost'] + 0.8, 0.5))),
            ('ΔV − dV', f'≈{M.fmt(M.ERROR)}', f'cm³  {M.ERROR_PCT:.1f} %', 'ui', smooth(ramp(t, A['cost'] + 1.6, 0.5)))]
    if va > 0:
        readouts(fr, 1450, 800, rows, size=30, lh=46, a=va)


def subtitles(fr, t):
    cue = next((c for c in TL['captions'] if c['start'] <= t < c['end']), None)
    if not cue: return
    a = min(smooth((t - cue['start']) / 0.12), smooth((cue['end'] - t) / 0.15))
    words = cue['text'].split()
    lines, cur = [], ''
    maxw = 1080
    for w in words:
        test = (cur + ' ' + w).strip()
        if fr.measure(test, 36, SERIF) > maxw and cur:
            lines.append(cur); cur = w
        else:
            cur = test
    lines.append(cur)
    if len(lines) == 2 and fr.measure(lines[1], 36, SERIF) < 0.4 * fr.measure(lines[0], 36, SERIF):
        # balance two lines
        allw = cue['text'].split(); best = None
        for k in range(1, len(allw)):
            l1, l2 = ' '.join(allw[:k]), ' '.join(allw[k:])
            w1, w2 = fr.measure(l1, 36, SERIF), fr.measure(l2, 36, SERIF)
            if w1 <= maxw and w2 <= maxw and (best is None or abs(w1 - w2) < best[0]): best = (abs(w1 - w2), l1, l2)
        if best: lines = [best[1], best[2]]
    x, lh = 96, 48
    ybase = H - 74 - (len(lines) - 1) * lh
    wmax = max(fr.measure(l, 36, SERIF) for l in lines)
    fr.rect('scrim', x - 40, ybase - 46, wmax + 90, len(lines) * lh + 34, a, radius=14)
    fr.line('sub', x - 20, ybase - 34, x - 20, ybase + (len(lines) - 1) * lh + 10, a * 0.8, 2.0)
    for i, l in enumerate(lines):
        fr.text('sub', l, x, ybase + i * lh, 36, family=SERIF, a=a)


def formulas_glass(fr, t):
    """The working formula, top left on the glass."""
    def show(eq, t0, t1, y=118, size=58, flash=None):
        a = env(t, t0, t1, 0.01, 0.35)
        if a > 0: tex_glass(fr, eq, 72, y, size, t, t0, a=a, flash=flash)
    show('surface', A['surfaceArea'] + 1.6, A['basketball'] + 2.2)
    show('paint', A['estimatePaint'] + 0.2, A['callDr'] - 0.2)
    show('hatbox', A['multiplying'] + 4.4, A['callDr'] - 0.2, y=196, size=50)
    show('shell', A['dvEq'] + 0.3, B['plugIn'] - 0.1, flash={len(TEX['shell'].glyphs) - 2: A['timesDr'],
                                                            len(TEX['shell'].glyphs) - 1: A['timesDr']})
    lin = TEX['linear'].glyphs
    fl = {}
    for i in range(5, 9): fl[i] = A['originalVol'] + 0.2
    for i in range(10, 15): fl[i] = A['addSlope'] + 0.3
    for i in range(15, len(lin)): fl[i] = A['timesChange'] + 0.5
    show('linear', A['linFormula'] - 0.4, A['absDiff'] - 0.2, flash=fl)
    show('exact', A['plugBoth'] + 0.1, A['absDiff'] - 0.2, y=206, size=50)
    show('gap', A['only016'] - 0.4, B['whyLow'] + 0.3)
    show('coat', A['slightlyBigger'] + 0.2, A['seeHere'] - 0.2)
    show('second', A['secondDeriv'] + 0.2, B['close'] - 0.2)


def readouts_graph(fr, t):
    """Live values on the glass while the graph is up."""
    a = env(t, A['zoomIn'] + 2.4, A['addThat'] - 0.1, 0.4, 0.3)
    if a > 0:
        readouts(fr, 330, 330, [('r', '8.00', 'cm'), ('V(8)', M.fmt(M.V0), 'cm³', 'beam'),
                                 ("V′(8)", M.fmt(M.SLOPE), 'cm³/cm')], size=28, lh=44, a=a)
    a2 = env(t, A['addThat'], A['absDiff'] - 0.2, 0.4, 0.3)
    if a2 > 0:
        rows = [('V(8)', M.fmt(M.V0), 'cm³', 'beam', 1.0),
                ('dV', '+' + M.fmt(M.dV)[0:], 'cm³', 'amb', smooth(ramp(t, A['addThat'] + 0.5, 0.4))),
                ('L(8.04)', M.fmt(M.L1), 'cm³', 'ui', smooth(ramp(t, A['wholeSphere'], 0.5)))]
        readouts(fr, 330, 330, rows, size=28, lh=44, a=a2)
        b = smooth(ramp(t, A['plugBoth'] + 0.8, 0.5))
        if b > 0:
            readouts(fr, 330, 500, [('V(8.04)', M.fmt(M.V1), 'cm³', 'beam', 1.0),
                                     ('V(8)', M.fmt(M.V0), 'cm³', 'beam', smooth(ramp(t, A['subtract'], 0.4))),
                                     ('ΔV', M.fmt(M.deltaV), 'cm³', 'amb', smooth(ramp(t, A['around323'], 0.4)))], size=28, lh=44, a=a2 * b)


# ============================================================== the frame
def frame(t):
    fr = Frame()
    cam = CAM.at(t)
    on = sc_power(fr, t, cam)
    div = graticule(fr, cam, on)
    if region(cam) == 'bench': axes_bench(fr, cam, on)
    sc_title_print(fr, t, cam)
    sc_two_spheres(fr, t, cam)
    sc_derivation(fr, t, cam)
    sc_paint(fr, t, cam)
    sc_plug(fr, t, cam)
    sc_graph(fr, t, cam)
    sc_coats(fr, t, cam)
    sc_close(fr, t, cam)
    formulas_glass(fr, t)
    readouts_graph(fr, t)
    hud(fr, t, cam, div, on)
    subtitles(fr, t)
    # the intensity knob at the end
    g = 1.0
    if t >= T_INTEN[0]:
        g = 1 - smooth(ramp(t, T_INTEN[0], T_INTEN[1] - T_INTEN[0]))
        pct = int(round(100 * g))
        fr.text('sub', f'INTEN {pct:3d} %', W - 64, H - 104, 24, a=0.9, align='r')
    return fr, g


def render_frame(k):
    from post import phosphor
    t = k / FPS
    fr, g = frame(t)
    ch = fr.arrays()
    return phosphor(ch, k, gain=g, screen=g)


def events():
    """The foley's cue list: times of the visible actions (the music has its own map)."""
    E = []
    def e(t, kind, **kw): E.append(dict(t=round(t, 3), kind=kind, **kw))
    e(0.0, 'relay'); e(0.15, 'warm', d=1.2)
    for i in range(len(TITLE)): e(T_TITLE + i * 0.085, 'glyph', v=0.5)
    e(T_FLY, 'sweep', d=1.1, f0=3000, f1=400)
    for k in range(NRINGS): e(T_PRINT[0] + (T_PRINT[1] - T_PRINT[0]) * k / NRINGS, 'layer')
    e(A['radius8'] - 0.2, 'blip', f=880)
    e(A['to804'], 'blip', f=1320)
    def knob(t0, d, n): [e(t0 + d * i / n, 'detent') for i in range(n)]
    knob(A['to804'] + 0.75, 1.5, 7); knob(B['twoSpheres'] - 0.2, 1.6, 7)
    e(B['twoSpheres'] + 0.1, 'sweep', d=1.2, f0=500, f1=1500)
    e(A['whichBigger'] - 0.1, 'swap', d=0.8); e(A['whichBigger'] + 0.9, 'swap', d=0.8)
    e(A['precisely'] + 0.3, 'blip', f=990); e(A['this004'], 'blip', f=1320)
    e(A['takeSphere'], 'sweep', d=2.4, f0=600, f1=300)
    e(A['whatLeft'], 'zapdown', d=0.5)
    knob(A['reallyThin'] - 0.1, 1.9, 8); knob(A['knowExactly'] + 1.0, 1.6, 7)
    e(A['volShell'], 'blip', f=660)
    e(B['derivative'] - 0.1, 'sweep', d=1.5, f0=400, f1=2200)
    for eq, t0, rate in (('volume', A['fourThirds'] - 0.4, 0.06), ('derivStep', A['derivative'] + 0.2, 0.06),
                         ('derivative', A['leftWith'] + 0.3, 0.06), ('plug1', A['plug8'] + 0.1, 0.07),
                         ('plug2', A['about3217'] - 1.7, 0.08), ('plug3', A['about3217'] - 0.1, 0.08)):
        for i in range(len(TEX[eq].glyphs)): e(t0 + i * rate, 'glyph', v=0.35)
    e(A['cancels'] - 0.1, 'zapdown', d=0.25); e(A['cancels'] + 0.25, 'zapdown', d=0.25)
    e(A['familiar'], 'blip', f=740)
    e(A['surfaceArea'], 'sweep', d=1.9, f0=2500, f1=500)
    e(A['paintCoat'], 'rise', d=0.9)
    e(A['multiplying'] - 0.1, 'rise', d=1.5); e(A['multiplying'] + 1.5, 'sweep', d=2.6, f0=300, f1=1800)
    e(A['multiplying'] + 4.1, 'click')
    knob(A['callDr'] + 1.7, 1.6, 8); knob(A['callDv'] - 0.2, 1.8, 8)
    e(A['callDv'] + 1.2, 'rise', d=0.8)
    e(B['plugIn'] - 0.15, 'sweep', d=1.5, f0=500, f1=1500)
    e(B['graph'] - 0.1, 'sweep', d=1.9, f0=1800, f1=500)
    e(A['tangent8'], 'blip', f=990)
    knob(A['zoomIn'], 2.6, 10)
    e(A['from8'], 'blip', f=880); e(A['goesUp'], 'blip', f=1175)
    e(A['around323'], 'blip', f=1320)
    e(T_STOP, 'relay'); e(A['absDiff'] + 0.2, 'dive', d=2.8); knob(A['absDiff'] + 0.2, 2.8, 14)
    e(A['absDiff'] + 2.7, 'blip', f=1760)
    e(T_RUN, 'relay', v=0.6)
    e(B['whyLow'] + 0.1, 'sweep', d=1.9, f0=300, f1=1200)
    for s in (A['oncePainted'] + 0.3, A['slightlyBigger'] + 0.6, A['paintOnPaint'] + 0.2, A['paintOnPaint'] + 0.9):
        e(s, 'blip', f=660)
    e(A['seeHere'] - 0.05, 'sweep', d=1.7, f0=1500, f1=400)
    e(A['fallsBelow'], 'rise', d=0.9)
    e(B['close'] + 0.05, 'sweep', d=1.8, f0=400, f1=1200)
    e(A['extra4'] - 0.2, 'blip', f=880); e(A['cost'] - 0.2, 'blip', f=990)
    e(A['cost'] + 0.8, 'blip', f=990); e(A['cost'] + 1.6, 'blip', f=990)
    e(T_STOP2, 'relay', v=0.7)
    knob(T_INTEN[0], T_INTEN[1] - T_INTEN[0], 9)
    E.sort(key=lambda x: x['t'])
    return E


def main():
    import cv2
    cmd = sys.argv[1]
    if cmd == 'still':
        t = float(sys.argv[2])
        img = render_frame(int(round(t * FPS)))
        cv2.imwrite(sys.argv[3], img[:, :, ::-1])
    elif cmd == 'sheet':
        ts = [float(x) for x in sys.argv[2].split(',')]
        tiles = []
        for t in ts:
            im = render_frame(int(round(t * FPS)))
            im = cv2.resize(im, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
            cv2.putText(im, f'{t:.2f}s', (14, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2)
            tiles.append(im)
        cols = 3
        while len(tiles) % cols: tiles.append(np.zeros_like(tiles[0]))
        rows = [np.concatenate(tiles[i:i + cols], 1) for i in range(0, len(tiles), cols)]
        cv2.imwrite(sys.argv[3], np.concatenate(rows, 0)[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
    elif cmd == 'render':
        k0, k1, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
        scale = os.environ.get('SCALE')
        vf = ['-vf', f'scale=iw*{scale}:ih*{scale}'] if scale else []
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                               '-r', str(FPS), '-i', '-', *vf, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
                               '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
        for k in range(k0, k1):
            ff.stdin.write(render_frame(k).tobytes())
            if (k - k0) % 240 == 0: print(f'{out}: frame {k}', flush=True)
        ff.stdin.close()
        if ff.wait() != 0: raise SystemExit('ffmpeg failed')
    elif cmd == 'events':
        json.dump(events(), open(os.path.join(ROOT, 'out', 'events.json'), 'w'), indent=0)
        print(f'out/events.json: {len(events())} events')


if __name__ == '__main__':
    main()
