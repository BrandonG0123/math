# Handoff: the sphere differentials film, version 3

## Where things stand

- **Version 1, Line-Art Cutaway**, is finished: `sphere-differentials/` holds its source, `TREATMENT.md`, `CREDITS`, `subtitles_en.srt`, `poster.jpg` and a one-command `build.sh`. The rendered film is not in this repo (it is on the author's Mac).
- **Version 2, Blueprint**, was made in a separate session and is not in this repo.
- **Version 3** is next. The style isn't chosen yet: `style-picks/` has ten shortlisted Lemo-Opuscar styles with their demo posters (Oscilloscope Math recommended, Chalkboard the main alternative). Ask the user to pick, then make the film in that style with the same narration and math.

The problem: a solid sphere is 3D-printed at r = 8.04 cm instead of 8 cm. dV = 4πr² dr = 10.24π ≈ 32.17 cm³; ΔV = V(8.04) − V(8) ≈ 32.33 cm³; the error ≈ 0.16 cm³ (0.5% low, because V is concave up: V″ = 8πr > 0).

## What to reuse from version 1

- **Narration:** `sphere-differentials/voice/voice.wav` (48 kHz, 265.38 s) is the edited voice, with two re-recorded lines already spliced in (`voice/takes/`, `tools/splice.py`, `voice/edit-log.json`). The word timings are in `voice/words.json` and the measured pauses in `voice/pauses.json`. The original recording is `voice/narration.*`. Don't re-edit the audio.
- **Sync:** `src/timeline/words.ts` (word fitting, `at(phrase)`), `beats.ts` (17 beats, each anchored to a phrase and cut in the pause before its sentence), `captions.ts` (caption grouping and fixes, `toSrt`) and `sound.ts` (sound cues on phrases). Everything is anchored to phrases, not to times.
- **Math and checks:** `src/math/model.ts`, the TeX equations in `scripts/tex.ts`, and the tests in `src/**/*.test.ts` (`npx vitest run`).
- **Sound:** `sound/score.py`, `sound/foley.py` and `sound/mix.py` (the mix reaches −14 LUFS and ≤ −1.2 dBTP; voice 10 dB over the bed; music and movement sounds yield 300 Hz–4 kHz under speech). Rewrite the score and foley in the new style's sound palette; the mix and master code can stay.
- **Beat map and sound plan:** `sphere-differentials/TREATMENT.md` §7–8.

## Setting up (cloud or a new machine)

1. Lemo-Opuscar skill: it is in `.claude/skills/lemo-opuscar/`. Run `sh .claude/skills/lemo-opuscar/scripts/setup.sh` (clones the library to `~/lemo-opuscar`; its last line prints `LIB=`), then `sh .claude/skills/lemo-opuscar/scripts/setup.sh deps`. The sampler downloads the instrument libraries it needs on first use (VSCO 2 CE, VCSL; CC0).
2. `cd sphere-differentials && npm ci`, then `npm run tex` and `npx vitest run`.
3. **No GPU in the cloud:** render with `--gl=swangle` instead of `--gl=angle` (`build.sh` and the `remotion still` / `render` commands). Expect much slower renders than on the Mac; render stills and half-scale drafts first.
4. There's no system ffmpeg on the author's Mac; `npx remotion ffmpeg` is bundled but lacks some filters (fps, rawvideo, pcm_f32le). Loudness is measured in Python (`sound/mix.py`).

Make version 3 in its own project folder next to `sphere-differentials/` (e.g. `sphere-oscilloscope/`), copying `voice/` and the timeline code into it, and deliver what the library's `DIRECTOR.md` §11 lists.
