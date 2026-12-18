"""Mix and master: voice + score + foley + ambience → public/audio/mix.wav at −14 LUFS, true peak ≤ −1 dBTP.

Voice: high-pass, pauses lowered 9 dB (the room tone stays, the hiss between lines drops), compressed
3:1. Bed: the music's 300 Hz–4 kHz band yields under speech; the whole bed sits about 10 dB below the
voice by RMS while it speaks (TREATMENT.md §8). Loudness is measured to ITU-R BS.1770-4 (K-weighting,
400 ms blocks, absolute and relative gates); true peak at 4× oversampling.

  .venv/bin/python sound/mix.py <project>
"""
import json
import math
import os
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, lfilter, resample_poly, sosfilt, sosfiltfilt
from scipy.ndimage import maximum_filter1d, uniform_filter1d

PROJECT = sys.argv[1] if len(sys.argv) > 1 else '.'
P = lambda *a: os.path.join(PROJECT, *a)  # noqa: E731
M = json.load(open(P('sound/cues.json')))
SR = 48000
N = int(round(M['filmSeconds'] * SR))
TARGET, CEIL = -14.0, -1.2  # LUFS, dBTP (a little under −1 for the AAC encode)


def db(x): return 20 * np.log10(np.maximum(x, 1e-12))
def rms(x): return float(np.sqrt(np.mean(np.square(x)))) if len(x) else 0.0
def fit(x, n):
    return x[:n] if len(x) >= n else np.concatenate([x, np.zeros((n - len(x),) + x.shape[1:])])


def kweight(x):
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    K = math.tan(math.pi * f0 / SR); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416
    a0 = 1 + K / Q + K * K
    y = lfilter([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0],
                [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x, axis=0)
    f0, Q = 38.13547087602444, 0.5003270373238773; K = math.tan(math.pi * f0 / SR); a0 = 1 + K / Q + K * K
    return lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], y, axis=0)


def lufs(x):
    y = kweight(x if x.ndim == 2 else x[:, None])
    p = np.sum(np.square(y), axis=1)
    n, h = int(.4 * SR), int(.1 * SR)
    c = np.concatenate([[0], np.cumsum(p)])
    idx = np.arange(0, len(p) - n, h)
    ms = (c[idx + n] - c[idx]) / n
    l = -0.691 + 10 * np.log10(ms + 1e-15)
    g = ms[l > -70]
    rel = -0.691 + 10 * np.log10(g.mean()) - 10
    return -0.691 + 10 * np.log10(ms[(l > -70) & (l > rel)].mean())


def true_peak(x):
    return float(db(np.abs(resample_poly(x, 4, 1, axis=0)).max()))


def smooth_gain(g_db, att, rel, rate):
    """One-pole attack/release smoothing of a gain curve (dB) at a control rate."""
    a, r = math.exp(-1 / (att * rate)), math.exp(-1 / (rel * rate))
    out = np.empty_like(g_db); s = 0.0
    for i, g in enumerate(g_db):
        k = a if g < s else r   # falling gain = attack
        s = k * s + (1 - k) * g; out[i] = s
    return out


def to_samples(ctrl, hop, n):
    return np.interp(np.arange(n), np.arange(len(ctrl)) * hop + hop / 2, ctrl)


def peak_gain(pk, ceil_lin, look=.005, rel=.08, hop=48):
    """Gain (linear, per sample) that keeps |pk| under ceil_lin: look-ahead dip, smooth release."""
    n = len(pk); nb = -(-n // hop)
    blk = np.pad(pk, (0, nb * hop - n)).reshape(nb, hop).max(1)
    need = np.minimum(1, ceil_lin / np.maximum(blk, 1e-9))
    lb = max(1, int(round(look * SR / hop)))
    need = -maximum_filter1d(-need, 2 * lb + 1)      # min over ±look: start the dip early
    r = math.exp(-1 / (rel * SR / hop)); g = np.empty(nb); s = 1.0
    for i, v in enumerate(need):
        s = v if v < s else r * s + (1 - r) * v; g[i] = s
    gs = np.repeat(np.minimum(g, np.concatenate([g[1:], g[-1:]])), hop)[:n]   # step, never above the next block
    return np.minimum(gs, np.minimum(1, ceil_lin / np.maximum(pk, 1e-9)))     # sample-exact safety


# —— stems ——
voice, sr = sf.read(P('voice/voice.wav'), always_2d=True); assert sr == SR
voice = fit(voice.mean(1), N)
music = fit(sf.read(P('sound/stems/music.wav'), always_2d=True)[0], N)
foley = fit(sf.read(P('sound/stems/foley.wav'), always_2d=True)[0], N)
amb = fit(sf.read(P('sound/stems/ambience.wav'), always_2d=True)[0], N)

# —— voice ——
voice = sosfilt(butter(2, 75, 'high', fs=SR, output='sos'), voice)
# speech mask from the measured pauses (margins keep word edges and breaths' tails intact)
speech = np.ones(N)
for a, b in M['pauses']:
    ia, ib = int((a + .06) * SR), int((b - .06) * SR)
    if ib > ia:
        speech[ia:ib] = 0
ramp = int(.04 * SR)
speech_s = uniform_filter1d(speech, ramp)
voice *= 10 ** (-9 * (1 - speech_s) / 20)
# compressor: 10 ms RMS at a 1 kHz control rate, 3:1 above (speech level − 8 dB)
hop = 48
fr = voice[: len(voice) // hop * hop].reshape(-1, hop)
env = np.sqrt(np.maximum(uniform_filter1d(np.mean(fr ** 2, axis=1), 10), 0))
spk = speech[: len(fr) * hop].reshape(-1, hop).mean(1) > .5
level = db(np.sqrt(np.mean(np.square(voice[speech > 0]))))
thr = level - 8
over = np.maximum(0, db(env) - thr)
gr = smooth_gain(-over * (1 - 1 / 3), .005, .12, SR / hop)
voice *= 10 ** (to_samples(gr, hop, N) / 20)
voice *= peak_gain(np.abs(voice), rms(voice[speech > 0]) * 10 ** (12 / 20), look=.003, rel=.06)
v_rms = rms(voice[speech > 0])

# —— bed ——
# music's speech band yields up to 6 dB while the voice speaks
mid = sosfiltfilt(butter(2, [300, 4000], 'band', fs=SR, output='sos'), music, axis=0)
rest = music - mid
duck = smooth_gain(-6 * spk.astype(float), .06, .4, SR / hop)
music = rest + mid * (10 ** (to_samples(duck, hop, N) / 20))[:, None]
# the movement sounds (whooshes, sweeps) yield in the same band, a little less
fmid = sosfiltfilt(butter(2, [300, 4000], 'band', fs=SR, output='sos'), foley, axis=0)
foley = (foley - fmid) + fmid * (10 ** (to_samples(duck * .8, hop, N) / 20))[:, None]


def active_rms(x, floor=-50):
    w = int(.05 * SR); e = np.sqrt(np.maximum(uniform_filter1d(np.mean(x ** 2, axis=1), w), 0))
    on = db(e) > db(e.max()) + floor
    return rms(x[on])


m_rms, f_rms, a_rms = active_rms(music), active_rms(foley, -35), active_rms(amb)
foley *= (m_rms * 10 ** (1 / 20)) / f_rms      # effects about level with the music where they sound
amb *= (m_rms * 10 ** (-9 / 20)) / a_rms       # the fan well under it
bed = music + foley + amb
on = speech > 0
b_rms = rms(bed[on])
bed *= (v_rms * 10 ** (-10 / 20)) / b_rms      # voice ~10 dB above the bed while it speaks

mix = voice[:, None] + bed

# —— master: loudness, then a look-ahead true-peak limiter (gain found at 4×), repeated until both hold ——
pre = 0.0
for it in range(6):
    x = mix * 10 ** ((TARGET - lufs(mix) + pre) / 20)
    up = np.abs(resample_poly(x, 4, 1, axis=0)).max(axis=1)
    pk = fit(up[: len(up) // 4 * 4].reshape(-1, 4).max(1), N)   # true peak around each sample
    g = peak_gain(pk, 10 ** (CEIL / 20))
    y = x * g[:, None]
    L, TP = lufs(y), true_peak(y)
    if abs(L - TARGET) < .2 and TP <= CEIL + .05:
        break
    pre += TARGET - L
    if TP > CEIL + .05:
        CEIL -= .1

fade = int(1.0 * SR)
y[-fade:] *= np.linspace(1, 0, fade)[:, None]
L, TP = lufs(y), true_peak(y)
os.makedirs(P('public/audio'), exist_ok=True)
sf.write(P('public/audio/mix.wav'), y.astype(np.float32), SR, subtype='PCM_24')


# —— report ——
def band(x, lo, hi):
    return db(rms(sosfilt(butter(4, [lo, hi], 'band', fs=SR, output='sos'), x.mean(1))))


vo = voice[:, None] * g[:, None] * 10 ** ((TARGET - lufs(mix) + pre) / 20)
report = dict(
    lufs=round(L, 2), true_peak_dbtp=round(TP, 2), limiter_max_gr_db=round(float(db(g.min())), 2),
    limiter_time_over_1db_s=round(float(np.sum(g < 10 ** (-1 / 20)) / SR), 2),
    voice_over_bed_db=round(float(db(rms(voice[on])) - db(rms(bed[on]))), 1),
    low_20_120_vs_120_8k_db=round(float(band(y, 20, 120) - band(y, 120, 8000)), 1),
    voice_noise_floor_in_pauses_dbfs=round(float(db(rms(vo[speech_s < .01]))), 1),
    iterations=it + 1,
)
json.dump(report, open(P('sound/mix_report.json'), 'w'), indent=1)
print(json.dumps(report))
