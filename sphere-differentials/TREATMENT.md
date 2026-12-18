# The Extra Layer: treatment

Style: **Line-Art Cutaway** (`hardcore-info`). Built in Remotion. 1920×1080, 24 fps on ones, no grain.
Narration: the author's own recording and script (pending). Every timing below marked *provisional* is refit to the narration once it is aligned word by word.

## 1. Three candidate structures

**A. The print in question (symptom → estimate → why → check).** Open on the nozzle finishing a sphere that is 0.4 mm too big. Ask how much extra plastic that is. Estimate it with the tangent line, explain the estimate with geometry (the extra layer unrolled flat), then check it against the exact change. End back on the print.

**B. Two prints, one table (before / after).** The intended 8.00 cm sphere and the printed 8.04 cm sphere side by side, both cut open; the difference isolated as a shell. Clear, but at screen scale the two spheres look identical (a 0.5 % difference), so the opening has no visual tension.

**C. The answer first.** Open on "≈ 32.17 cm³" lettered into a title block, then earn it backwards. A strong hook, but it fights a narration that poses the problem before solving it.

**Chosen: A.** It follows the order a student needs (problem, method, meaning, check), it puts the turn (the derivative of volume is surface area) at the midpoint where the film can afford a near-silence, and it lets the ending rhyme with the opening: the same sphere, now understood. If the script orders things differently, the structure follows the script.

## 2. Logline and arc

A 3D printer lays down a sphere four tenths of a millimetre too big; the film measures the extra plastic twice, once with a tangent line and once by peeling the extra layer off and laying it flat, and the two answers agree to half a percent.

- **Setup**: the print, the 0.4 mm error (exactly one nozzle width), the question: how much extra filament?
- **Turn**: dV = 4πr² dr. The derivative of volume is the surface area: the extra layer, unrolled, is a sheet with the sphere's area and the error's thickness.
- **Ending**: the exact ΔV is 32.33 cm³ against the estimate's 32.17 cm³; the 0.16 cm³ the line leaves out is shown. The camera rises to a locked top-down over the whole bed: seen from above, the print layers are concentric rings around the crown where the film began, with every measured number still on screen.

## 3. Benchmark

| Reference | Learn | Do not take |
|---|---|---|
| *Essence of Calculus*, ch. 1 (circle area from unrolled rings) | one exact geometric picture per algebraic step; the picture arrives before the symbol; a quantity keeps one colour in every view | its palette, characters, the ring-unrolling composition, music, type |
| Animated engineering cutaways (the textbook and patent-drawing tradition) | a real, sized model; labels hang from parts and leave with them; section and orbit as explanation | any specific model, render look, layout or music |

## 4. The visual system

- **Paper** #F6F5F0, 40 px grid at about 4 % ink, small crosses every 200 px. **Ink** #141414, **graphite** #5A5955, part greys #FBFBF9 / #EDEDEA / #DCDCD8 / #BCBCB8 / #4A4A49.
- **One accent, one meaning: the extra plastic.** PLA blue **#1E5BFF**. It marks only the 0.4 mm layer, dr, dV, the rise of the tangent triangle and the unrolled sheet. Never a title bar, never decoration.
- **What the estimate leaves out** (ΔV − dV) is always graphite **hatching**, the style's "different material" hatch: the sliver on the sheet, the gap under the curve, the higher-order terms of the expansion.
- **The model is real and sized**: sphere r = 80 mm on a print bed, nozzle bore 0.4 mm, print layers drawn as the crease tier. Any exaggeration of thickness is labelled on screen (for example `THICKNESS ×25`); magnifier insets state their true scale.
- **Lines**: silhouette ≈ 2.7 px ink, occlusion ≈ 1.7 px, creases and print layers ≈ 1 px graphite. Widths in screen pixels, never scaled by the camera.

## 5. Signature shot and native moves

**Signature (the turn): the hat-box unroll.** The extra layer lifts off the sphere. Its print layers slide straight outward onto the cylinder that wraps the sphere; Archimedes showed this keeps every area exactly. The cylinder splits along a seam and unrolls flat: a sheet 16π cm long, 16 cm tall, 0.04 cm thick. Area × thickness = 4πr² · dr = 32.17 cm³ = dV. The picture *is* the formula, exact to first order.

Native moves spent (from the style's menu): **section sweep** (opening the sphere to find the layer), **ruler at model scale** (0.4 mm against the nozzle bore), **lift on the beat** (the layer leaving the sphere), **magnifier cross-section** (the layer's true thickness; the error sliver), **the one-colour path** (the accent floods the layer, then the sheet), **title block** (the end card, ruled in under the final top-down).

## 6. Shot list (provisional, refit to the narration)

| # | Beat | Framing, angle | Camera move | Why |
|---|---|---|---|---|
| 1 | The print | close, low three-quarter on the nozzle at the sphere's crown | slow push to the nozzle | hook: the last layer going down is the problem |
| 2 | The error | medium, sphere ⅓+ of frame | locked; dimension line grows from its middle, 8.00 → 8.04 | the number is the subject |
| 3 | One nozzle width | insert, magnifier at the crown | magnifier opens on a circle; ruler at model scale | 0.4 mm made physical |
| 4 | How much plastic? | medium, three-quarter | section sweep with a slow turn-in | the extra layer found inside the object |
| 5 | V(r) | locked top-down on the sheet's graph | write-on, then push to r = 8 | the function as a drawing |
| 6 | Linearization | magnifier ×10 → ×100 at r = 8 | zoom inside the inset | the curve becomes its tangent line |
| 7 | dV = V′(8) dr | medium on the tangent triangle | locked, slight creep | rise = slope × run |
| 8 | Why 4πr² (signature) | full, tip-over to a high three-quarter | crane up while the layer lifts, unrolls and lands flat | the derivative is the surface area |
| 9 | Exact vs estimate | locked top-down with magnifier on the sheet edge; the graph returns | magnifier, then hold | the 0.16 cm³ sliver, two pictures that agree |
| 10 | Close | crane up to a locked top-down over the bed | rise, then hold | the same crown the nozzle drew in shot 1, now with every number on it |

Transitions happen **through a shape**: push into the accent layer until it fills the frame, then a circle opens on the next view. Cuts sit in narration pauses, never mid-word.

## 7. Beat sheet and cue map

As built, on the edited voice `voice/voice.wav` (4:25.4, with the two re-recorded lines spliced in). Times are where each beat cuts: in the pause before the line that holds its anchor phrase (`src/timeline/beats.ts`).

| # | Time | Narration (start) | Picture |
|---|---|---|---|
| 1 | 0:00.0 | "How much extra filament did I use?" | Title over the printer (SF1); the nozzle finishes the last layer |
| 2 | 0:11.9 | "…a solid sphere with an 8 centimetre radius" / "comes out to 8.04" | Radius dimensions; magnifier ×30 on the 0.4 mm band |
| 3 | 0:25.1 | "I couldn't tell you which one was bigger" | Two spheres side by side, identical at this scale |
| 4 | 0:39.2 | "first we need to look at the thin shell" | Section sweep: intended sphere inside the printed one, accent shell left over |
| 5 | 1:04.8 | "the volume of a sphere is 4 thirds pi r cubed" | V(r) writes on; the 3 comes down and cancels: 4πr² |
| 6 | 1:26.3 | "that equation looks familiar" / "surface area" | 4πr² labelled as the surface of the sphere |
| 7 | 1:38.4 | "a painted basketball" / "surface area … by the thickness" | Paint coat on a ball, then **the unroll**: the shell flattens into a 16π × 16 × 0.04 sheet (SF3) |
| 8 | 1:58.5 | "We'll call the thickness of the shell dr" | dr and dV named in accent; dV = 4πr² dr |
| 9 | 2:18.4 | "We plug in 8 for r" / "10.24 pi … 32.17" | Substitution writes on; 32.17 cm³ lands |
| 10 | 2:31.5 | "where does that number show up on a graph" | V(r) and the tangent at r = 8 (SF2) |
| 11 | 2:44.9 | "We're going to zoom in here" | Magnifier ×60: dr / dV triangle, rise 32.17 |
| 12 | 3:00.2 | "add that to the volume we started with" / "linearization formula" | L(r) = V(8) + V′(8)(r − 8) |
| 13 | 3:16.0 | "how close we actually got" / "delta v" | V(8.04) − V(8) = 32.33; ΔV beside dV |
| 14 | 3:32.4 | "only about 0.16 cubic centimeters" | The magnifier dives from ×60 to ×5000 at r = 8.04: V = 2176.99 on the curve, L = 2176.83 on the tangent, the hatched 0.16 between |
| 15 | 3:39.0 | "why was it a little low?" / "paint on top of paint" | A section through the surface: four coats, each wider than the one below; the estimate prices them all at the ball's own surface, and the uncovered ends are hatched |
| 16 | 3:57.9 | "second derivative is 8 pi r" / "concave up" | Curve bends away above the tangent; the gap hatched |
| 17 | 4:10.0 | "I could barely tell the two spheres apart" … "now we know" | Locked top-down over the bed, every measured number on screen |

The narration is aligned word by word; every visual cue is anchored to a word of the script (`[[unroll]]four pi r squared`), compiled to frames, and checked so no cut lands mid-word. Score: tuned mallets at a tempo map fitted so section downbeats fall in narration pauses (provisional 92 bpm, 4/4).

## 8. Sound design

| Section | Ambience | Foley | Music |
|---|---|---|---|
| The print | quiet room, printer fan | stepper whine following nozzle speed, extrusion ticks | vibraphone pulse, very low |
| The error, one nozzle width | fan | ratchet as the ruler extends, ticks as numbers write | glockenspiel figure on 8.04 |
| The section | fan | narrow noise band sweeping with the cut | mallets thin out |
| V(r), linearization | room only | ticks on write-on, soft whoosh as the magnifier opens | mallets + pizzicato bass |
| **Near-silence 1** (before the turn) | room | – | bowed vibraphone pad alone |
| The unroll | room | layer lift whoosh, rising thin tone as the accent floods, metallic click as the sheet lands | harp sweep, theme in full |
| **Near-silence 2** (before the verdict) | room | – | – |
| Exact vs estimate | room | magnifier whoosh | glockenspiel on the result |
| Close | printer finishing, fan spinning down | last extrusion tick | theme returns, resolves |

Voice compressed, then about 10 dB above music + foley by RMS; music yields 300 Hz – 4 kHz under speech. Master −14 LUFS, true peak ≤ −1 dB.

As built: every row above is in the mix, placed from `sound/cues.json` (59 cues on narration phrases, `src/timeline/sound.ts`). Score in F Lydian on sampled vibraphone, bowed vibraphone, marimba, glockenspiel, hand chimes, harp and pizzicato bass, each section's tempo fitted to about 92 bpm so its downbeat lands on the cut. Measured (`sound/mix_report.json`): -14.0 LUFS, true peak -1.2 dBTP, voice 10.0 dB over the bed while it speaks, 20–120 Hz -8.0 dB under 120 Hz–8 kHz. The final mix transcribes back within 1.1% of the clean voice (homophones such as "4"/"for").

## 9. Subtitles, titles, equations

- **Subtitles**: bottom-left on a paper-coloured plate with a thin ink rule on its left; English only, one line in the upper line's place and size (≈ 36 px Archivo Medium), wrapping to two lines at most; the subject is composed above y = 900. Hold ≥ max(1.8 s, speech + 0.6 s). Burned in, and exported as `subtitles_en.srt`.
- **Labels**: anchor dot on the part → straight leader → NAME (Archivo SemiBold, uppercase, +1.4 px tracking) → one spec line (JetBrains Mono). A label leaves before the camera does.
- **Equations**: TeX set by MathJax into vector paths at build time, ink on paper, 64–88 px; terms tagged so a matching term travels from one equation to the next; new terms write on left to right and wipe off the same way. dV and dr in the accent; higher-order terms in graphite.
- **Titles** 54–64 px with one accent word; big statements sit in one column on the left with the object on the right, so opening and ending rhyme.

## 10. Accuracy rules

- Every number on screen comes from `src/math/model.ts`; `npm test` checks each against an independent Python calculation.
- ΔV (exact change) and dV (differential) are never used interchangeably on screen; Δr = dr = 0.04 cm is stated once.
- Rounding: volumes to 0.01 cm³, the error to 0.01 cm³ and 0.5 %.
- Any visual exaggeration is labelled; magnifier insets state their scale.

## 11. Not the demo again

Checked against the style's demo (DEMO.md) after this treatment was written. Structure: ours runs forward from a problem to a check; the demo runs backwards from a symptom. Opening: a push to a working nozzle, not a section sweep of the closed object. Signature: the hat-box unroll, not a dive through a gap. Camera path: no long take into a slit; the section comes in shot 4. Score: a different key and tempo, built around the two near-silences in section 8. Ending: a locked top-down over the bed with every number on it, not a pull back and orbit to a title block. Six of six differ.
