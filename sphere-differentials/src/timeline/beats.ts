// The beat sheet (TREATMENT.md §7), anchored to the narration. Each beat starts with a cut in the
// pause before the sentence that holds its phrase; its end is the next beat's start.
import {DURATION, cutBefore, toFrame} from './words';

export type BeatId =
	| 'question' | 'radius' | 'twoSpheres' | 'shell' | 'derivative' | 'surface' | 'paint' | 'differential'
	| 'plugIn' | 'graph' | 'zoom' | 'linearize' | 'actual' | 'gap' | 'whyLow' | 'concavity' | 'close';

const ANCHORS: [BeatId, string, string][] = [
	['question', 'how much extra filament did i use', 'How much extra filament?'],
	['radius', "let's say i'm 3d printing", '8.00 cm intended, 8.04 cm printed'],
	['twoSpheres', 'looking at these two spheres', 'Two spheres, side by side'],
	['shell', 'first we need to look at the thin shell', 'The thin shell'],
	['derivative', 'the volume of a sphere is', 'dV/dr = 4πr²'],
	['surface', "you're probably thinking", 'It is the surface area'],
	['paint', 'think about playing basketball', 'Paint coat → the unroll'],
	['differential', "we'll call the thickness", 'dV = 4πr² dr'],
	['plugIn', 'we plug in', '10.24π ≈ 32.17 cm³'],
	['graph', 'where does that number show up', 'V(r) and its tangent at 8'],
	['zoom', "we're going to zoom in", 'Zoom: the rise is dV'],
	['linearize', 'if we add that to the volume', 'L(r) = V(8) + V′(8)(r − 8)'],
	['actual', 'how close we actually got', 'ΔV = V(8.04) − V(8)'],
	['gap', 'the absolute difference', 'ΔV − dV ≈ 0.16 cm³'],
	['whyLow', 'why was it a little low', 'Paint on top of paint'],
	['concavity', 'you can see it right here', "V″ = 8πr > 0: concave up"],
	['close', 'even though i could barely tell', 'Now we know'],
];

export type Beat = {id: BeatId; title: string; start: number; end: number; from: number; frames: number};

export const BEATS: Beat[] = ANCHORS.map(([id, phrase, title], k) => ({
	id,
	title,
	start: k === 0 ? 0 : cutBefore(phrase),
	end: 0,
	from: 0,
	frames: 0,
}));
BEATS.forEach((b, k) => {
	b.end = k + 1 < BEATS.length ? BEATS[k + 1].start : DURATION + 1.5;
	b.from = toFrame(b.start);
	b.frames = toFrame(b.end) - b.from;
});

export const FILM_FRAMES = toFrame(DURATION + 1.5);
export const beat = (id: BeatId) => BEATS.find((b) => b.id === id)!;
