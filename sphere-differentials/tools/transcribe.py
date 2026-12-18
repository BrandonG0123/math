"""Word-level transcription (faster-whisper).
usage: transcribe.py <16 kHz wav> [model] [out prefix]
Writes <prefix>words.json ([{"w", "t0", "t1", "p"}, ...]) and <prefix>transcript.txt; prefix defaults to voice/."""
import json, sys, time
from faster_whisper import WhisperModel

src = sys.argv[1] if len(sys.argv) > 1 else "voice/narration16k.wav"
model_name = sys.argv[2] if len(sys.argv) > 2 else "small.en"
prefix = sys.argv[3] if len(sys.argv) > 3 else "voice/"
t = time.time()
model = WhisperModel(model_name, device="cpu", compute_type="int8")
segs, info = model.transcribe(src, language="en", beam_size=5, word_timestamps=True,
                              vad_filter=False, condition_on_previous_text=True,
                              initial_prompt="Calculus: linearization, differentials, dV, dr, pi, r squared, cubic centimetres, 3D printing, filament.")
words, lines = [], []
for s in segs:
    lines.append(f"[{s.start:7.2f} – {s.end:7.2f}] {s.text.strip()}")
    for w in s.words or []:
        words.append({"w": w.word.strip(), "t0": round(w.start, 3), "t1": round(w.end, 3), "p": round(w.probability, 3)})
json.dump(words, open(prefix + "words.json", "w"), indent=0)
open(prefix + "transcript.txt", "w").write("\n".join(lines) + "\n")
print(f"{len(words)} words, {info.duration:.1f}s audio, {time.time()-t:.0f}s")
