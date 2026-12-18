#!/bin/sh
# Builds the film from source: equations, checks, subtitles, score, foley, mix, picture, poster.
#   sh build.sh
# Input: voice/voice.wav, the edited narration (made once from the recordings with tools/splice.py,
# then described by tools/transcribe.py into voice/words.json and voice/pauses.json).
LIB="${LIB:-$HOME/lemo-opuscar}"
set -e
cd "$(dirname "$0")"
PY="$LIB/.venv/bin/python"
export LIB

[ -d node_modules ] || npm ci
npm run tex                          # TeX → SVG (src/math/equations.ts)
npx tsc --noEmit
npx vitest run                       # words, beats, captions, every scene's narration cues
npx tsx scripts/srt.mts              # subtitles_en.srt (the same cues as the burned-in captions)
npx tsx scripts/cues.mts             # sound/cues.json
"$PY" sound/score.py .               # sound/stems/music.wav
"$PY" sound/foley.py .               # sound/stems/foley.wav, ambience.wav
"$PY" sound/mix.py .                 # public/audio/mix.wav, −14 LUFS, ≤ −1 dBTP; sound/mix_report.json
npx remotion render Film sphere-differentials.mp4 --gl=angle --crf=16 --audio-bitrate=320k
npx remotion still Film out/poster.png --frame=260 --gl=angle --props='{"captions":false}'
"$PY" -c "from PIL import Image; Image.open('out/poster.png').convert('RGB').save('poster.jpg', quality=92)"
echo "built sphere-differentials.mp4, poster.jpg, subtitles_en.srt"
