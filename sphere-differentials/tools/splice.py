"""Splice re-recorded lines into the narration.

usage: splice.py [takes.(m4a|wav) ...]

The edit list is voice/edit.json. Each op names a line of the original narration by its first and
last words (looked up in voice/narration.words.json, so it survives re-runs) and the words that
start and end the same line in the new take. The new take replaces the original line; the pauses
on either side keep their original length, so the rhythm of the read is unchanged.

  - Cut points sit in the silence around the line (energy-checked, never inside a word), joined
    with 20 ms crossfades of room tone.
  - Each take is level-matched to the line it replaces (speech RMS) and gently EQ-matched to the
    whole narration (octave-smoothed, at most ±6 dB), so a new day's take sits in the old read.
  - With no take for an op, its "missing" rule applies: "keep" the original or "cut" the line.

Writes voice/voice.wav (48 kHz, 24-bit), voice/voice16k.wav, public/audio/voice.wav (16-bit, for
Remotion), voice/edit-log.json, then re-transcribes: voice/words.json, voice/transcript.txt,
voice/pauses.txt now describe the edited voice. With no takes at all, voice.wav is the original.
"""
import json, os, re, subprocess, sys
import numpy as np
import soundfile as sf
from scipy.signal import firwin2, fftconvolve

SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
PY = sys.executable
FF = ["npx", "--no-install", "remotion", "ffmpeg", "-hide_banner", "-loglevel", "error", "-y"]

# ---------------------------------------------------------------- words


def norm_tokens(words):
    """Lowercase tokens without punctuation; '8', '.04' glue to '8.04'. Returns (token, i0, i1)."""
    out = []
    for i, w in enumerate(words):
        t = w["w"].lower()
        if re.match(r"^[.,]\d", t) and out:
            tok, i0, _ = out[-1]
            out[-1] = (tok + re.sub(r"[^\w.]", "", t), i0, i)
            continue
        t = re.sub(r"[^\w'.]", "", t).strip(".")
        if t:
            out.append((t, i, i))
    return out


def phrase_hits(toks, phrase):
    p = norm_tokens([{"w": x} for x in phrase.split()])
    p = [x[0] for x in p]
    return [k for k in range(len(toks) - len(p) + 1) if [t[0] for t in toks[k:k + len(p)]] == p], len(p)


def find_line(words, start, end, last=False):
    """(first word index, last word index) of the line from `start` to `end`. With last=True,
    the last complete occurrence (the final take wins); else the only one (it must be unique)."""
    toks = norm_tokens(words)
    s_hits, _ = phrase_hits(toks, start)
    e_hits, e_len = phrase_hits(toks, end)
    spans = []
    for s in s_hits:
        nxt = [e for e in e_hits if e >= s]
        if nxt:
            e = nxt[0]
            if not any(s < s2 <= e for s2 in s_hits):
                spans.append((toks[s][1], toks[e + e_len - 1][2]))
    if not spans:
        return None, 0
    if not last and len(spans) > 1:
        raise SystemExit(f"'{start} … {end}' occurs {len(spans)} times in the original")
    return spans[-1], len(spans)


# ---------------------------------------------------------------- audio


def load(path):
    if not path.endswith(".wav"):
        wav = os.path.splitext(path)[0] + ".48k.wav"
        subprocess.run(FF + ["-i", path, "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s24le", wav], check=True)
        path = wav
    x, sr = sf.read(path, dtype="float64", always_2d=True)
    x = x.mean(axis=1)
    if sr != SR:
        raise SystemExit(f"{path}: {sr} Hz, expected {SR}")
    return x


HOP = 0.005


def envelope(x):
    """Frame RMS in dB, 20 ms windows every 5 ms."""
    n, h = int(0.02 * SR), int(HOP * SR)
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(x, (n // 2, n)), n)[::h]
    return 20 * np.log10(np.sqrt((frames ** 2).mean(axis=1)) + 1e-9)


def threshold(env):
    floor = np.percentile(env, 10)
    return floor, floor + 12


def onset(env, thr, t):
    """Speech onset near Whisper's word start t (which can be early or late by a few hundred ms):
    from t + 0.1 s, step forward out of any silence, then back to the end of the 40 ms silent run
    before the word."""
    i = int((t + 0.1) / HOP)
    j = i
    # clearly speech (thr + 6 dB), so a breath or the tap that starts a recording is passed over
    while j < min(len(env) - 1, i + int(1.5 / HOP)) and env[j] < thr + 6:
        j += 1
    run = 0
    while j > 0:
        run = run + 1 if env[j] < thr else 0
        if run >= 8:
            return (j + run) * HOP
        j -= 1
    return 0.0


def offset(env, thr, t):
    """Speech offset near Whisper's word end t: from t − 0.1 s, step back out of any silence, then
    forward to the start of the next 40 ms silent run."""
    i = int(max(0, t - 0.1) / HOP)
    j = i
    while j > max(0, i - int(1.5 / HOP)) and env[j] < thr + 6:
        j -= 1
    run = 0
    while j < len(env) - 1:
        run = run + 1 if env[j] < thr else 0
        if run >= 8:
            return (j - run + 1) * HOP
        j += 1
    return len(env) * HOP


def last_sound_before(env, thr, t):
    j = int(t / HOP) - 1
    while j > 0 and env[j] < thr:
        j -= 1
    return (j + 1) * HOP


def first_sound_after(env, thr, t):
    j = int(t / HOP)
    while j < len(env) - 1 and env[j] < thr:
        j += 1
    return j * HOP


def speech_rms(x, env, thr, a, b):
    seg = env[int(a / HOP):int(b / HOP)]
    loud = seg[seg > thr + 6]
    return 10 * np.log10(np.mean(10 ** (loud / 10))) if len(loud) else -120


def spectrum(x, env, thr, a=0.0, b=None):
    """Average power spectrum of the speech frames between a and b seconds."""
    n = 4096
    h = n // 2
    S, k = np.zeros(n // 2 + 1), 0
    win = np.hanning(n)
    for i in range(int(a * SR), (len(x) if b is None else int(b * SR)) - n, h):
        if env[min(len(env) - 1, int((i + h) / SR / HOP))] > thr + 6:
            S += np.abs(np.fft.rfft(x[i:i + n] * win)) ** 2
            k += 1
    return S / max(k, 1)


def eq_match(take, ref_spec, take_spec):
    f = np.fft.rfftfreq(4096, 1 / SR)
    ratio_db = 10 * np.log10((ref_spec + 1e-12) / (take_spec + 1e-12))
    # octave smoothing, then clamp; leave the extremes alone
    sm = np.array([ratio_db[(f >= fc / 2 ** 0.5) & (f <= fc * 2 ** 0.5)].mean() if fc > 0 else 0 for fc in f])
    sm[(f < 80) | (f > 12000)] = 0
    sm -= np.median(sm[(f > 300) & (f < 3000)])  # level is matched separately
    sm = np.clip(sm, -6, 6)
    fir = firwin2(1023, f / (SR / 2), 10 ** (sm / 20))
    return fftconvolve(take, fir, mode="same"), float(np.abs(sm).max())


def room_tone(x, env, thr, length):
    """Loop the quietest 1.5 s of the narration (inside a pause) to `length` samples."""
    quiet = env < thr - 3
    best, run, end = 0, 0, 0
    for i, q in enumerate(quiet):
        run = run + 1 if q else 0
        if run > best:
            best, end = run, i
    a, b = int(((end - best) * HOP + 0.1) * SR), int((end * HOP - 0.1) * SR)
    loop = x[a:b]
    out = loop
    n = int(0.05 * SR)
    while len(out) < length + n:
        out = xfade(out, loop, n)
    return out[:length]


def xfade(a, b, n):
    """Overlap a's last n samples with b's first n (equal power)."""
    t = np.linspace(0, np.pi / 2, n)
    mid = a[-n:] * np.cos(t) + b[:n] * np.sin(t)
    return np.concatenate([a[:-n], mid, b[n:]])


# ---------------------------------------------------------------- main


def main(take_paths):
    spec = json.load(open("voice/edit.json"))
    if not os.path.exists("voice/narration.words.json"):
        subprocess.run(["cp", "voice/words.json", "voice/narration.words.json"], check=True)
    ow = json.load(open("voice/narration.words.json"))
    orig = load("voice/narration.wav")
    oenv = envelope(orig)
    ofloor, othr = threshold(oenv)

    takes = []
    for p in take_paths:
        x = load(p)
        tmp = os.path.splitext(p)[0] + ".16k.wav"
        subprocess.run(FF + ["-i", p, "-ac", "1", "-ar", "16000", tmp], check=True)
        prefix = os.path.splitext(p)[0] + "."
        subprocess.run([PY, "tools/transcribe.py", tmp, "small.en", prefix], check=True)
        env = envelope(x)
        takes.append({"path": p, "x": x, "env": env, "thr": threshold(env)[1], "floor": threshold(env)[0],
                      "words": json.load(open(prefix + "words.json"))})
        print(f"take {p}: {len(x) / SR:.1f}s, noise floor {threshold(env)[0]:.1f} dB (narration {ofloor:.1f} dB)")

    plan = []
    for op in spec["ops"]:
        (i0, i1), _ = find_line(ow, op["orig"][0], op["orig"][1])
        a = onset(oenv, othr, ow[i0]["t0"])
        b = offset(oenv, othr, ow[i1]["t1"])
        prev_end = last_sound_before(oenv, othr, a)
        next_start = first_sound_after(oenv, othr, b)
        pre = min(0.12, (a - prev_end) / 2)
        post = min(0.12, (next_start - b) / 2)
        found = None
        for tk in takes:
            span, n = find_line(tk["words"], op["take"][0], op["take"][1], last=True)
            if span:
                found = (tk, span, n)
        entry = {"id": op["id"], "orig": [round(a, 3), round(b, 3)], "cut": [round(a - pre, 3), round(b + post, 3)],
                 "pauses": [round(a - prev_end, 3), round(next_start - b, 3)]}
        if found:
            tk, (j0, j1), n = found
            ta = onset(tk["env"], tk["thr"], tk["words"][j0]["t0"])
            tb = offset(tk["env"], tk["thr"], tk["words"][j1]["t1"])
            room = (ta - last_sound_before(tk["env"], tk["thr"], ta), first_sound_after(tk["env"], tk["thr"], tb) - tb)
            if room[0] < pre or room[1] < post:
                print(f"  ! take {op['id']}: only {room[0]:.2f}s / {room[1]:.2f}s of silence around the line")
            # the take brings at most 60% of its own silence; the rest of each pause stays original
            pre, post = min(pre, 0.6 * room[0]), min(post, 0.6 * room[1])
            seg = tk["x"][int((ta - pre - 0.01) * SR):int((tb + post + 0.01) * SR)]
            # tone first, then level, measured on the processed line against the original line
            seg, eqmax = eq_match(seg, spectrum(orig, oenv, othr, a, b), spectrum(tk["x"], tk["env"], tk["thr"], ta, tb))
            target = speech_rms(orig, oenv, othr, a, b)
            gain = 0.0
            for _ in range(4):
                g = seg * 10 ** (gain / 20)
                gain += target - speech_rms(g, envelope(g), othr, pre + 0.01, pre + 0.01 + tb - ta)
            gain = float(np.clip(gain, -12, 12))
            seg = seg * 10 ** (gain / 20)
            fill = 10 ** (ofloor / 10) - 10 ** ((tk["floor"] + gain) / 10)
            if fill > 0.25 * 10 ** (ofloor / 10):
                rt = room_tone(orig, oenv, othr, len(seg))
                seg = seg + rt * np.sqrt(fill) / (np.sqrt(np.mean(rt ** 2)) + 1e-12)
                entry["room_tone_db"] = round(10 * np.log10(fill), 1)
            entry.update(action="replace", take=os.path.basename(tk["path"]), takes_found=n,
                         take_span=[round(ta, 3), round(tb, 3)], gain_db=round(float(gain), 1),
                         eq_max_db=round(eqmax, 1), text=" ".join(w["w"] for w in tk["words"][j0:j1 + 1]))
            entry["cut"] = [round(a - pre, 3), round(b + post, 3)]
            plan.append((a - pre, b + post, seg, entry))
        elif takes and op.get("missing", "keep") == "cut":
            # the two pauses around the line merge into one (each loses what the joint took)
            entry.update(action="cut")
            plan.append((a - pre, b + post, None, entry))
        else:
            entry.update(action="keep")
        print(f"{op['id']:10s} {entry['action']:8s} orig {a:7.2f}–{b:7.2f}"
              + (f"  ← take {entry['take_span'][0]:.2f}–{entry['take_span'][1]:.2f} ({entry['takes_found']} found, "
                 f"gain {entry['gain_db']:+.1f} dB, EQ ≤ {entry['eq_max_db']:.1f} dB): {entry['text']}" if found else ""))
        spec.setdefault("_log", []).append(entry)

    # assemble from the end backwards so earlier cut times stay valid
    n = int(0.02 * SR)
    out = orig.copy()
    shift = 0.0  # where each edit lands in the new timeline, for listening checks
    for c0, c1, seg, entry in sorted(plan, key=lambda p: p[0]):
        entry["new"] = round(c0 + shift, 3) if seg is None else [round(c0 + shift, 3), round(c0 + shift + len(seg) / SR - n / SR, 3)]
        shift += (-(c1 - c0)) if seg is None else (len(seg) / SR - (c1 - c0) - n / SR)
    for c0, c1, seg, _ in sorted(plan, key=lambda p: -p[0]):
        i0, i1 = int(c0 * SR), int(c1 * SR)
        left, right = out[:i0 + n // 2], out[i1 - n // 2:]
        out = xfade(left, right, n) if seg is None else xfade(xfade(left, seg, n), right, n)

    peak = np.abs(out).max()
    if peak > 0.99:
        out *= 0.99 / peak
    sf.write("voice/voice.wav", out, SR, subtype="PCM_24")
    os.makedirs("public/audio", exist_ok=True)
    sf.write("public/audio/voice.wav", out, SR, subtype="PCM_16")
    subprocess.run(FF + ["-i", "voice/voice.wav", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", "voice/voice16k.wav"], check=True)
    json.dump(spec.get("_log", []), open("voice/edit-log.json", "w"), indent=1)
    json.dump({"duration": round(len(out) / SR, 3), "sampleRate": SR}, open("voice/voice.json", "w"))
    print(f"voice.wav {len(orig) / SR:.2f}s → {len(out) / SR:.2f}s")

    subprocess.run([PY, "tools/transcribe.py", "voice/voice16k.wav", "small.en", "voice/"], check=True)
    pauses()


def pauses():
    """Silences of 0.3 s or more below −48 dB (about 15 dB over the room; breaths count as sound): voice/pauses.txt and voice/pauses.json."""
    sil = subprocess.run(["npx", "--no-install", "remotion", "ffmpeg", "-hide_banner", "-i", "voice/voice16k.wav",
                          "-af", "silencedetect=n=-48dB:d=0.3", "-f", "null", "-"], capture_output=True, text=True).stderr
    starts = [float(m) for m in re.findall(r"silence_start: ([\d.]+)", sil)]
    ends = [float(m) for m in re.findall(r"silence_end: ([\d.]+)", sil)]
    with open("voice/pauses.txt", "w") as f:
        for s, e in zip(starts, ends):
            f.write(f"{s}–{e} ({e - s:.2f}s)\n")
    json.dump([[round(s, 3), round(e, 3)] for s, e in zip(starts, ends)], open("voice/pauses.json", "w"))


if __name__ == "__main__":
    main(sys.argv[1:])
