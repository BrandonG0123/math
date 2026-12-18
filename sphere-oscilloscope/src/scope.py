"""scope.py: the instrument. Light channels drawn as vectors with cairo, the camera that moves
through the world, the graticule and its knob readouts, TeX glyphs lit by the beam, text, morphs.

Channels (8-bit alpha surfaces, light adds up): beam (the signal), ui (graticule and text), hot
(white-hot cores), amb (amber: the extra and the cursors that measure it), scrim (darkens what is
behind the subtitles). post.py turns them into phosphor.
"""
import json
import math
import os
import re
import xml.etree.ElementTree as ET

import cairo
import numpy as np
from svgelements import Path as SvgPath

W, H = 1920, 1080
CX, CY = W / 2, H / 2
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CHANNELS = ('beam', 'ui', 'hot', 'amb', 'scrim', 'sub')
SERIF, MONO = 'STIX Two Text', 'JetBrains Mono'


# —— easing ——
def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def ramp(t, t0, d): return clamp((t - t0) / d) if d > 0 else float(t >= t0)
def smooth(u): u = clamp(u); return u * u * (3 - 2 * u)
def ease(u): u = clamp(u); return 0.5 - 0.5 * math.cos(math.pi * u)
def out3(u): u = clamp(u); return 1 - (1 - u) ** 3
def env(t, t0, t1, fin=0.3, fout=0.3):
    """1 inside [t0, t1], fading in over fin before... after t0 and out over fout before t1."""
    if t < t0 or t > t1: return 0.0
    a = smooth((t - t0) / fin) if fin > 0 else 1.0
    b = smooth((t1 - t) / fout) if fout > 0 else 1.0
    return min(a, b)
def lerp(a, b, u): return a + (b - a) * u


# —— the camera: centre in world units and zoom (screen px per world unit) ——
class Cam:
    def __init__(self, cx, cy, z): self.cx, self.cy, self.z = cx, cy, z
    def s(self, x, y): return (CX + (x - self.cx) * self.z, CY + (y - self.cy) * self.z)
    def arr(self, pts):
        p = np.asarray(pts, dtype=np.float64)
        return np.stack([CX + (p[:, 0] - self.cx) * self.z, CY + (p[:, 1] - self.cy) * self.z], axis=1)
    def w(self, sx, sy): return (self.cx + (sx - CX) / self.z, self.cy + (sy - CY) / self.z)
    def tup(self): return (self.cx, self.cy, self.z)


class CamPath:
    """Moves resolved in order. move(): eased glide, log zoom, optional pivot that stays on its
    screen path, optional dip (pull out mid-flight). track(): the camera follows a function."""
    def __init__(self, cx, cy, z):
        self.start = (cx, cy, z)
        self.moves = []

    def move(self, t0, d, to, pivot=None, dip=0.0, curve=ease):
        self.moves.append(('move', t0, d, to, pivot, dip, curve)); return self

    def track(self, t0, t1, fn, blend=0.6):
        self.moves.append(('track', t0, t1 - t0, fn, blend, None, None)); return self

    def at(self, t):
        cx, cy, z = self.start
        for kind, t0, d, a, b, c, e in sorted(self.moves, key=lambda m: m[1]):
            if t < t0: break
            if kind == 'track':
                fn, blend = a, b
                if t >= t0 + d: cx, cy, z = fn(t0 + d); continue
                tx, ty, tz = fn(t); u = smooth((t - t0) / blend)
                return Cam(lerp(cx, tx, u), lerp(cy, ty, u), math.exp(lerp(math.log(z), math.log(tz), u)))
            to, pivot, dip, curve = a, b, c, e
            p = 1.0 if d <= 0 else clamp((t - t0) / d)
            u = curve(p)
            lz = lerp(math.log(z), math.log(to[2]), u) + dip * math.sin(math.pi * u)
            zz = math.exp(lz)
            if pivot is not None:
                c0, c1 = Cam(cx, cy, z), Cam(*to)
                s0, s1 = c0.s(*pivot), c1.s(*pivot)
                sx, sy = lerp(s0[0], s1[0], u), lerp(s0[1], s1[1], u)
                ncx, ncy = pivot[0] - (sx - CX) / zz, pivot[1] - (sy - CY) / zz
            else:
                ncx, ncy = lerp(cx, to[0], u), lerp(cy, to[1], u)
            if p < 1: return Cam(ncx, ncy, zz)
            cx, cy, z = to
        return Cam(cx, cy, z)


# —— the frame: five light channels ——
class Frame:
    def __init__(self):
        self.surf = {k: cairo.ImageSurface(cairo.FORMAT_A8, W, H) for k in CHANNELS}
        self.ctx = {}
        for k, s in self.surf.items():
            c = cairo.Context(s)
            c.set_operator(cairo.OPERATOR_ADD)
            c.set_line_cap(cairo.LINE_CAP_ROUND)
            c.set_line_join(cairo.LINE_JOIN_ROUND)
            self.ctx[k] = c
        self.gain = 1.0          # global intensity (power-on, intensity knob)
        self.stopped = False

    def arrays(self):
        out = {}
        for k, s in self.surf.items():
            s.flush()
            a = np.ndarray((H, s.get_stride()), dtype=np.uint8, buffer=s.get_data())[:, :W]
            out[k] = a
        return out

    # primitives (screen px)
    def _c(self, ch, a, w=None, dash=None):
        c = self.ctx[ch]
        c.set_source_rgba(0, 0, 0, clamp(a))
        if w is not None: c.set_line_width(w)
        c.set_dash(dash or [])
        return c

    def poly(self, ch, pts, a=1.0, w=2.4, closed=False, dash=None):
        if a <= 0.003 or len(pts) < 2: return
        c = self._c(ch, a, w, dash)
        c.move_to(*pts[0])
        for p in pts[1:]: c.line_to(*p)
        if closed: c.close_path()
        c.stroke()

    def fill(self, ch, contours, a=1.0, rule=cairo.FILL_RULE_WINDING):
        if a <= 0.003: return
        c = self._c(ch, a)
        c.set_fill_rule(rule)
        for pts in contours:
            if len(pts) < 3: continue
            c.move_to(*pts[0])
            for p in pts[1:]: c.line_to(*p)
            c.close_path()
        c.fill()

    def line(self, ch, x0, y0, x1, y1, a=1.0, w=2.4, dash=None):
        self.poly(ch, [(x0, y0), (x1, y1)], a, w, dash=dash)

    def arc(self, ch, x, y, r, a=1.0, w=2.4, a0=0.0, a1=2 * math.pi, dash=None):
        if a <= 0.003 or r <= 0: return
        c = self._c(ch, a, w, dash)
        c.new_sub_path(); c.arc(x, y, r, a0, a1); c.stroke()

    def ellipse(self, ch, x, y, rx, ry, a=1.0, w=2.4, a0=0.0, a1=2 * math.pi, dash=None):
        if a <= 0.003 or rx <= 0.05 or ry <= 0.05:
            if a > 0.003 and rx > 0.05: self.line(ch, x - rx, y, x + rx, y, a, w)
            return
        c = self._c(ch, a, w, dash)
        c.save(); c.translate(x, y); c.scale(rx, ry); c.new_sub_path(); c.arc(0, 0, 1, a0, a1); c.restore(); c.stroke()

    def dot(self, ch, x, y, r, a=1.0):
        if a <= 0.003: return
        c = self._c(ch, a)
        c.new_sub_path(); c.arc(x, y, r, 0, 2 * math.pi); c.fill()

    def rect(self, ch, x, y, w_, h_, a=1.0, radius=0, fill=True, w=1.5):
        if a <= 0.003: return
        c = self._c(ch, a, w)
        if radius:
            r = radius
            c.new_sub_path()
            c.arc(x + w_ - r, y + r, r, -math.pi / 2, 0); c.arc(x + w_ - r, y + h_ - r, r, 0, math.pi / 2)
            c.arc(x + r, y + h_ - r, r, math.pi / 2, math.pi); c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
            c.close_path()
        else:
            c.rectangle(x, y, w_, h_)
        c.fill() if fill else c.stroke()

    def text(self, ch, s, x, y, size=26, family=MONO, a=1.0, align='l', italic=False, bold=False):
        """Text with its baseline at y. align: l, r, c. Returns the advance width."""
        c = self.ctx[ch]
        c.select_font_face(family, cairo.FONT_SLANT_ITALIC if italic else cairo.FONT_SLANT_NORMAL,
                           cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
        c.set_font_size(size)
        adv = c.text_extents(s).x_advance
        if a <= 0.003: return adv
        xx = x - adv if align == 'r' else x - adv / 2 if align == 'c' else x
        c.set_source_rgba(0, 0, 0, clamp(a)); c.set_dash([])
        c.move_to(xx, y); c.show_text(s)
        return adv

    def measure(self, s, size=26, family=MONO, italic=False):
        c = self.ctx['ui']
        c.select_font_face(family, cairo.FONT_SLANT_ITALIC if italic else cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
        c.set_font_size(size)
        return c.text_extents(s).x_advance


# —— polylines ——
def arclen(p):
    d = np.sqrt(((p[1:] - p[:-1]) ** 2).sum(1))
    return np.concatenate([[0], np.cumsum(d)])


def resample(p, n):
    p = np.asarray(p, dtype=np.float64)
    s = arclen(p)
    if s[-1] <= 0: return np.repeat(p[:1], n, axis=0)
    u = np.linspace(0, s[-1], n)
    return np.stack([np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])], axis=1)


def partial(p, u):
    """The first fraction u of a polyline (by length), and its head point."""
    p = np.asarray(p, dtype=np.float64)
    if u >= 1: return p, p[-1]
    if u <= 0: return p[:1], p[0]
    s = arclen(p); L = s[-1] * u
    k = int(np.searchsorted(s, L))
    k = max(1, min(k, len(p) - 1))
    f = (L - s[k - 1]) / max(s[k] - s[k - 1], 1e-9)
    head = p[k - 1] + (p[k] - p[k - 1]) * f
    return np.concatenate([p[:k], head[None]]), head


def circle_pts(x, y, r, n=96, a0=0.0, a1=2 * math.pi):
    a = np.linspace(a0, a1, n)
    return np.stack([x + r * np.cos(a), y + r * np.sin(a)], axis=1)


# —— text outlines (for titles written by the beam and letters that morph) ——
def text_outlines(s, size, family=SERIF, italic=False, x=0.0, y=0.0):
    """Glyph contours of a string (screen-agnostic units: px at this size), grouped per glyph."""
    surf = cairo.ImageSurface(cairo.FORMAT_A8, 4, 4)
    c = cairo.Context(surf)
    glyphs = []
    pen = x
    for ch in s:
        c.select_font_face(family, cairo.FONT_SLANT_ITALIC if italic else cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
        c.set_font_size(size)
        # outline each glyph at the origin and shift it: cairo culls glyphs far outside its surface
        c.new_path(); c.move_to(0, 0); c.text_path(ch)
        contours, cur = [], []
        for kind, pts in c.copy_path_flat():
            if kind == cairo.PATH_MOVE_TO:
                if len(cur) > 2: contours.append(np.array(cur))
                cur = [pts]
            elif kind == cairo.PATH_LINE_TO: cur.append(pts)
            elif kind == cairo.PATH_CLOSE_PATH:
                if len(cur) > 2: cur.append(cur[0]); contours.append(np.array(cur))
                cur = []
        if len(cur) > 2: contours.append(np.array(cur))
        contours = [k + np.array([pen, y]) for k in contours]
        pen += c.text_extents(ch).x_advance
        if contours: glyphs.append({'ch': ch, 'contours': contours})
    return glyphs, pen - x


# —— TeX: MathJax SVG → glyph contours ——
def _mat(tr):
    m = np.eye(3)
    for name, args in re.findall(r'(\w+)\(([^)]*)\)', tr or ''):
        v = [float(x) for x in re.split(r'[ ,]+', args.strip()) if x]
        if name == 'translate': t = np.array([[1, 0, v[0]], [0, 1, v[1] if len(v) > 1 else 0], [0, 0, 1]])
        elif name == 'scale': t = np.array([[v[0], 0, 0], [0, v[1] if len(v) > 1 else v[0], 0], [0, 0, 1]])
        elif name == 'matrix': t = np.array([[v[0], v[2], v[4]], [v[1], v[3], v[5]], [0, 0, 1]])
        else: continue
        m = m @ t
    return m


def _apply(m, pts):
    p = np.asarray(pts)
    return (np.c_[p, np.ones(len(p))] @ m.T)[:, :2]


def _path_contours(d):
    out, cur = [], []
    for seg in SvgPath(d):
        name = type(seg).__name__
        if name == 'Move':
            if len(cur) > 2: out.append(np.array(cur))
            cur = [(seg.end.x, seg.end.y)]
        elif name in ('Line', 'Close'):
            if seg.end is not None: cur.append((seg.end.x, seg.end.y))
            if name == 'Close':
                if len(cur) > 2: out.append(np.array(cur))
                cur = []
        else:
            n = 6 if name in ('QuadraticBezier', 'CubicBezier', 'Arc') else 2
            for u in np.linspace(0, 1, n + 1)[1:]:
                q = seg.point(u); cur.append((q.x, q.y))
    if len(cur) > 2: out.append(np.array(cur))
    return out


class Tex:
    """A formula as glyphs, left to right. Units: px for a font size of 1000 → scaled at draw."""
    _cache = None

    def __init__(self, eq_id):
        if Tex._cache is None:
            Tex._cache = json.load(open(os.path.join(ROOT, 'out', 'tex.json')))
        rec = Tex._cache[eq_id]
        root = ET.fromstring(rec['svg'])
        self.vb = rec['vb']
        self.glyphs = []
        ns = '{http://www.w3.org/2000/svg}'

        def walk(el, m, amb):
            tag = el.tag.replace(ns, '')
            m = m @ _mat(el.get('transform'))
            amb = amb or 'amb' in (el.get('class') or '').split()
            if tag == 'path' and el.get('d'):
                cs = [_apply(m, c) for c in _path_contours(el.get('d'))]
                if cs: self.glyphs.append({'contours': cs, 'amb': amb, 'code': el.get('data-c')})
            elif tag == 'rect':
                x, y = float(el.get('x', 0)), float(el.get('y', 0))
                w_, h_ = float(el.get('width')), float(el.get('height'))
                self.glyphs.append({'contours': [_apply(m, [(x, y), (x + w_, y), (x + w_, y + h_), (x, y + h_), (x, y)])],
                                    'amb': amb, 'code': 'rule'})
            for ch in el: walk(ch, m, amb)

        for ch in root: walk(ch, np.eye(3), False)
        for g in self.glyphs:
            allp = np.concatenate(g['contours'])
            g['x0'], g['x1'] = allp[:, 0].min(), allp[:, 0].max()
            g['y0'], g['y1'] = allp[:, 1].min(), allp[:, 1].max()
        self.glyphs.sort(key=lambda g: (g['x0'], g['y0']))
        self.x0, self.y_top = self.vb[0], self.vb[1]
        self.w, self.h = self.vb[2], self.vb[3]
        # the baseline is at y = 0 in MathJax units (vb[1] is −height above it)

    def width(self, size): return self.w * size / 1000

    def place(self, size, x, y):
        """Glyph contours in screen px, with the formula's baseline-left at (x, y)."""
        k = size / 1000
        return [[np.stack([x + (c[:, 0] - self.x0) * k, y + c[:, 1] * k], axis=1) for c in g['contours']] for g in self.glyphs]


def draw_glyphs(fr, placed, glyphs, t, t0, rate=0.07, a=1.0, ch='ui', flash=None, writing=0.32):
    """Beam-lit glyphs: each glyph's outline traced, then filled, with a white flash.
    glyph i starts at t0 + i·rate. flash: {glyph index: time} for a later re-flash."""
    if t < t0 or a <= 0: return
    for i, (cs, g) in enumerate(zip(placed, glyphs)):
        s = t0 + i * rate
        if t < s: break
        u = clamp((t - s) / writing)
        chan = 'amb' if g.get('amb') else ch
        if u < 1:
            for c in cs:
                p, head = partial(c, u)
                fr.poly(chan, p, a * 0.9, 1.4)
                fr.dot('hot', head[0], head[1], 1.6, a * 0.8)
        fa = smooth((t - s - writing * 0.6) / 0.25)
        if fa > 0:
            fr.fill(chan, cs, a * fa * (0.92 if chan == 'ui' else 0.85))
        hot = math.exp(-max(0.0, t - s - writing) / 0.18) * fa
        if flash and i in flash and t >= flash[i]:
            hot = max(hot, math.exp(-(t - flash[i]) / 0.35))
        if hot > 0.02:
            fr.fill('hot', cs, a * 0.55 * hot)


# —— morphs ——
def morph(src, dst, u, n=72):
    """Polylines src → dst (lists of arrays), paired by index (sources reused cyclically)."""
    out = []
    for j, d in enumerate(dst):
        s = src[j % len(src)]
        a, b = resample(s, n), resample(d, n)
        out.append(a + (b - a) * u)
    return out
