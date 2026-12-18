# The Extra Layer, on the scope: treatment

Style: **Oscilloscope Math** (`oscilloscope-math`). 1920×1080, 24 fps. Same narration and the same numbers as version 1 (`../sphere-differentials`): the author's own voice (`voice/voice.wav`, 4:25.4, two lines re-recorded and spliced), every cue anchored to a phrase of it.

Built in Python: cairo draws the light channels as vectors, a numpy/OpenCV pass turns them into phosphor, ffmpeg encodes. Every number on screen and every point of every trace comes from `src/model.py` (the same values as version 1's `model.ts`, checked against each other).

## 1. Three candidate structures

**A. One instrument, two modes.** The scope first draws the sphere itself (XY mode: the beam is the nozzle, its rings are print layers), finds the shell by zooming into the rim, turns the formula into the sphere's surface and unrolls that surface into a flat sheet. Then the same instrument switches to plotting V(r), and the knob does the rest: zoom until the curve is its tangent, then keep zooming until it isn't. The ending puts the two spheres back on screen with the measured verdict locked between them.

**B. Two channels.** CH1 is the intended sphere, CH2 the printed one, the whole film as a comparison of two signals that look identical until measured. Very native to the instrument, but half the narration (the derivative, the paint, the linearization formula) has no second signal to compare.

**C. Approximations converging.** Open on the graph: chord, tangent, curve, each zoom a better approximation, then the sphere as the explanation. Clean mathematics, but it reverses the narration, which starts from the print.

**Chosen: A.** It follows the voice (print → shell → derivative → paint → graph → check → why), it gives each half of the film a mode of the instrument, and the knob zoom, the style's most native move, is exactly the film's mathematical idea: linearization is what you see when you zoom in, and the error is what you find when you zoom further.

## 2. Logline and arc

An oscilloscope draws a 3D print layer by layer, finds 0.4 mm of extra plastic in its rim, and measures it twice: once by unrolling the sphere's surface into a sheet, once by zooming into a graph until the curve is a straight line, and then zooming further until the 0.16 cm³ the line missed comes apart on screen.

- **Setup**: the beam prints the sphere; 8.00 cm becomes 8.04 cm; two spheres no one can tell apart.
- **Turn**: the letters of 4πr² fly onto the sphere and become its surface; the surface peels off and unrolls into a sheet, area × thickness = dV.
- **Ending**: STOP, a ×5000 dive, the gap measured with amber cursors; then the two spheres return, the verdict locked between them, and the intensity knob turns the picture down.

## 3. Benchmark

| Reference | Learn | Do not take |
|---|---|---|
| *Essence of Calculus*, ch. 2–3 (the derivative as what remains when you zoom in) | zooming as the definition of the derivative; a picture before every symbol; one colour per quantity | palette, characters, any composition or music |
| Analogue scope practice: XY mode Lissajous figures, cursors and delta readouts, TIME/DIV and V/DIV changing with the knob | the instrument's own grammar for "look closer" and "measure"; readouts as live values | any front panel, brand, logo or layout |

## 4. The visual system

- Screen #010402 with a faint ambient #0B2412 falloff; beam #4DFF88; text and graticule #8DFFB0; white-hot cores #E6FFEC; **amber #FFB547 = the extra**: the shell, dr, dV, the gap, and the cursors that measure them. Nothing else is amber.
- World units: in the sphere bench 1 cm = 40 units (r = 8 cm is 320 px at ×1); on the graph 1 cm of radius = 100 units, 1 cm³ of volume = 0.2 units. The graticule division is 100 units at ×1 and refines by fives as the knob turns, and the readouts at top right (X/DIV, Y/DIV in cm and cm³) come from the camera's zoom.
- Line widths in screen pixels (beam 2.4, graticule 1.2, hot cores 1.6), never scaled by the zoom.
- Any exaggeration is labelled on screen (`THICKNESS ×40`).

## 5. Signature shot and native moves

**Signature: the unroll (1:50).** The paint coat's rings slide out onto the cylinder around the ball (Archimedes: the areas are kept), the cylinder unrolls into a flat 2πr × 2r sheet, and area × thickness is the shell's volume. The picture is the formula.

**The twist: the knob dive (3:32).** STOP: the music cuts dead, a relay clacks. The camera dives from ×60 to ×5000 at r = 8.04 over the hum alone; the graticule refines through three levels, V/DIV falls from 20 to 0.16 cm³; the tangent and the curve, one line at ×60, come apart into two parallel beams 152 px apart. Amber cursors measure them: 0.16 cm³, 0.5 %.

Native moves spent: **text into geometry** twice (the title becomes the print path; 4πr² becomes the sphere's surface), **follow the writing point** (the print; the graph of V), **knob zoom** (the rim at ×30; the tangent at ×60; the dive to ×5000), **cursor measurement** (8.00 / 8.04; dr and dV; the gap; the verdict), **live readouts** (r, V, L, ΔV), **STOP**.

## 6. Shot list

| # | Beat | Framing | Camera | Why |
|---|---|---|---|---|
| 1 | Power-on, the title | wide, glass | locked; dot → line → graticule | the instrument wakes before anything is asked |
| 2 | The print | full, sphere ½ frame height | follow the nozzle point, slow push | the beam is the nozzle: something being made |
| 3 | 8.00 → 8.04 | close on the rim | knob zoom ×1 → ×30 and back | 0.4 mm is invisible until the knob turns |
| 4 | Two spheres | wide | pull back, locked | "I couldn't tell you which one was bigger" |
| 5 | The shell | close on the rim | slide together, knob zoom ×40 | the extra plastic found in the wall |
| 6 | V(r) and its derivative | medium on the formula | locked, slow creep in | the algebra, glyph by glyph |
| 7 | 4πr² is the surface | full | the letters fly to the sphere | text becomes the surface it names |
| 8 | Paint, the unroll | full → wide | rings slide to the cylinder, cylinder unrolls; pull back as it widens | the derivative of volume is the surface area |
| 9 | dr, dV, 32.17 | close on the sheet edge, then medium | knob zoom ×20 on the edge, back | the thickness is dr; the sheet's volume is dV |
| 10 | The graph | full on the axes | fly across the world to the graph; follow the writing point | from the object to the function |
| 11 | Tangent at 8, zoom | close | knob zoom ×60 at r = 8 | the curve becomes its tangent line |
| 12 | L(r), ΔV | close, locked | locked with cursors | measuring two rises |
| 13 | **The dive** | insert | STOP, knob zoom ×60 → ×5000 | the twist found by looking closer |
| 14 | Paint on paint | close on a cross-section of the rim | fly back to the sphere, push in | each coat is wider than the last |
| 15 | Concave up | wide on the whole curve | pull back ×5000 → ×1 | the tangent under the curve everywhere |
| 16 | The verdict | wide, two spheres | locked frame with cursors; intensity down | the ending rhymes with shot 4, now measured |

Transitions are camera flights through the dark world and letters morphing into shapes, never crossfades. Cuts and flights sit in narration pauses.

## 7. Beat sheet and cue map

Times are where each beat cuts (`src/timeline/beats.ts`, in the pause before the sentence holding its phrase).

| # | Time | Narration (start) | Picture |
|---|---|---|---|
| 1 | 0:00.0 | "How much extra filament did I use?" | power-on; the title written by the beam |
| — | 0:04.2 | "First, the printing error." | title letters fly into the nozzle's path; the print begins |
| 2 | 0:11.9 | "…8 centimetre radius" / "comes out to 8.04" | amber radius cursor 8.00 → 8.04; knob zoom ×30 on the rim, 0.4 mm |
| 3 | 0:25.1 | "I couldn't tell you which one was bigger" | two spheres; they swap places, labels hidden; cursors find the 0.04 |
| 4 | 0:39.2 | "first we need to look at the thin shell" | spheres slide together; the inner one switches off; zoom ×40: the amber shell |
| 5 | 1:04.8 | "4 thirds pi r cubed" | V(r) written; derivative; the 3s cancel; 4πr² |
| 6 | 1:26.3 | "that equation looks familiar" | box; the letters fly onto the sphere: the surface |
| 7 | 1:38.4 | "a painted basketball" | ball seams; amber coat; **the unroll** into a 16π × 16 sheet |
| 8 | 1:58.5 | "We'll call the thickness of the shell dr" | zoom on the sheet edge: dr; the sheet's volume: dV = 4πr² dr |
| 9 | 2:18.4 | "We plug in 8 for r" | 4π(8)²(0.04) = 10.24π ≈ 32.17 cm³ |
| 10 | 2:31.5 | "where does that number show up on a graph" | flight to the graph; V(r) written; tangent at 8 |
| 11 | 2:44.9 | "We're going to zoom in here" | knob zoom ×60; dr and dV cursors |
| 12 | 3:00.2 | "linearization formula" | L(r) with live readouts |
| 13 | 3:16.0 | "how close we actually got" | V(8.04) − V(8) = 32.33; ΔV cursor beside dV |
| 14 | 3:32.4 | "The absolute difference" | **STOP; the dive ×5000**; the gap, 0.16 cm³ |
| 15 | 3:39.0 | "why was it a little low?" | flight to the rim: coats on coats, each wider |
| 16 | 3:57.9 | "second derivative is 8πr" | pull back over the whole curve; concave up; the gap in amber |
| 17 | 4:10.0 | "I could barely tell the two spheres apart" | two spheres, the verdict between them; intensity down |

**Score grid.** D Dorian, plucked synth and sine bells over a soft synth bass. Each section's tempo is fitted near 96 bpm so its downbeat lands on the beat's cut. Bells strike on the findings: 8.04, 32.17, 32.33, 0.16.

## 8. Sound design

| Section | Ambience | Foley | Music |
|---|---|---|---|
| Power-on, title | electrical hum fades up | relay clack, a tick per glyph | – |
| The print | hum | a steady blip as the nozzle beam laps; filtered sweep as the letters fly | pluck pulse, low |
| 8.04, the rim zoom | hum | knob detent clicks with the zoom, cursor blips | bell on 8.04 |
| Two spheres, the shell | hum | swap sweeps, blips; sweep as the spheres slide | plucks thin out |
| Derivative, surface | hum | glyph ticks; a falling blip as the 3s cancel; sweep as the letters fly | bass enters |
| **Near-silence 1** (1:37, before the paint) | hum | – | music drops to one held sine |
| The unroll | hum | a rising tone as the rings slide out, a click as the sheet lands | theme in full |
| dr, dV, 32.17 | hum | detents, glyph ticks | bell on 32.17 |
| The graph, zoom, L, ΔV | hum | **the signal tone**: its pitch follows V as the beam writes the curve; detents with the zoom | plucks + bass |
| **Silence 2: STOP and the dive** | hum only | relay clack, a long filtered sweep down with the dive, detents | cut dead; bell on 0.16 |
| Paint on paint | hum | four soft blips, one per coat | plucks return, sparse |
| Concavity, verdict | hum | sweep on the pull back; blips as readouts land | theme, resolves on "now we know" |
| End | hum fades | detents as the intensity knob turns down | last bell |

Voice about 10 dB over music and foley by RMS; the music's 300 Hz–4 kHz band yields under speech. Master −14 LUFS, true peak ≤ −1 dB (version 1's `mix.py`).

## 9. Subtitles, titles, formulas

- **Subtitles**: bottom left, fixed to the glass: a thin vertical light bar, STIX Two Text 36 px (English only, set in the upper line's place and size), two lines at most, a soft dark scrim behind them. Subjects are composed above y = 880 and away from that corner. Burned in, and exported as `subtitles_en.srt`.
- **Readouts**: JetBrains Mono 24–30 px, values computed every frame from the model, `=` signs aligned in a column. Top right: mode, X/DIV, Y/DIV, RUN/STOP.
- **Formulas**: TeX set by MathJax into vector paths at build time; glyphs lit one by one by the beam (outline, then fill, then a white flash). The working formula sits top left, about 540 px wide; the derivation (shot 6) and the plug-in (shot 9) are set larger in the world, where the camera can push in.
- **Title**: STIX Two Text 80 px, key word in italic, written by the beam (outline traced, filled, flashed).

## 10. Accuracy rules

- Every number from `src/model.py`; `scripts/check.py` checks it against version 1's tested values.
- ΔV and dV never interchanged on screen; Δr = dr = 0.04 cm stated once.
- Volumes to 0.01 cm³; the error to 0.01 cm³ and 0.5 %.
- The ×5000 dive is real: the two lines are sampled at screen resolution every frame, and the gap on screen is the computed 0.16 cm³ at the shown V/DIV.

## 11. Not the demo again

Checked against the style's demo (`DEMO.md`) after this treatment was written.

| | Demo | This film | |
|---|---|---|---|
| Structure | a construction (circles build a square), then a twist | an object measured twice (unrolled, then graphed), then a check | differs |
| Opening | the beam writes the answer, then the question | power-on (dot → line → graticule); the question's letters become the print path | differs |
| Signature shot | STOP and the dive into a corner | the unroll of the sphere's surface into a sheet (1:50); the dive is kept as the twist | differs |
| Camera path | follows a chain tip, one dive, one pull-back | a flight between two worlds (bench and graph), three knob zooms (×30, ×60, ×5000) | differs |
| Score | A minor → A major, square-timbre plucks | D Dorian → D major, sine plucks and bells; a beating two-tone signal in the dive | partly alike (STOP cuts the music in both) |
| Ending | pull-back, the name, power-off | the two spheres with the verdict locked between them; the intensity knob turned down | differs |

Five of six differ.

## 12. As built

- Picture: `src/film.py` (scenes), `src/scope.py` (channels, camera, graticule, glyphs), `src/post.py` (phosphor). About 0.5 s a frame on a CPU; `build.sh` renders 4 slices in parallel.
- Sound: 234 foley events from `film.py events`; the score fitted to the beats; `sound/mix_report.json` holds the measured mix.
