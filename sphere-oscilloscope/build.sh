#!/bin/sh
# Builds the film from source: timeline, formulas, checks, subtitles, events, score, foley, mix,
# picture (in parallel slices), mux, poster.
#   sh build.sh                      WORKERS=4 by default
# Needs Node 20+, Python 3.12, ffmpeg, and the fonts in fonts/ installed (fc-cache).
# Input: voice/voice.wav, the edited narration from version 1 (../sphere-differentials), with its
# word timings voice/words.json and pauses voice/pauses.json.
set -e
cd "$(dirname "$0")"
WORKERS="${WORKERS:-4}"
NAME=sphere-oscilloscope

[ -d node_modules ] || npm ci
[ -d .venv ] || { python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt; }
PY=.venv/bin/python
mkdir -p ~/.local/share/fonts && cp fonts/*.ttf ~/.local/share/fonts/ && fc-cache -f >/dev/null

npx tsx scripts/timeline.mts         # out/timeline.json, subtitles_en.srt (anchors on the narration's words)
npx tsx scripts/tex.mts              # out/tex.json (TeX → vector glyphs)
npx vitest run                       # the model against an independent calculation
"$PY" scripts/check.py               # model.py agrees with model.ts
"$PY" src/film.py events             # out/events.json
"$PY" sound/score.py .               # sound/stems/music.wav
"$PY" sound/foley.py .               # sound/stems/foley.wav, ambience.wav
"$PY" sound/mix.py .                 # out/mix.wav, −14 LUFS, ≤ −1.2 dBTP; sound/mix_report.json

FRAMES=$("$PY" -c "import json; print(json.load(open('out/timeline.json'))['frames'])")
mkdir -p out/slices
: > out/slices/list.txt
i=0
while [ $i -lt "$WORKERS" ]; do
	k0=$((FRAMES * i / WORKERS)); k1=$((FRAMES * (i + 1) / WORKERS))
	"$PY" src/film.py render $k0 $k1 out/slices/s$i.mp4 > out/slices/s$i.log 2>&1 &
	echo "file 's$i.mp4'" >> out/slices/list.txt
	i=$((i + 1))
done
wait
ffmpeg -y -loglevel error -f concat -safe 0 -i out/slices/list.txt -i out/mix.wav -map 0:v -map 1:a \
	-c:v copy -c:a aac -b:a 320k -shortest -movflags +faststart "$NAME.mp4"
"$PY" src/film.py still 217.5 out/poster.png
"$PY" -c "from PIL import Image; Image.open('out/poster.png').convert('RGB').save('poster.jpg', quality=92)"
echo "built $NAME.mp4, poster.jpg, subtitles_en.srt"
