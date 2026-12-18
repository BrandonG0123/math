// The sound cue map: every effect and musical accent is anchored to the same narration phrases the
// scenes use, so sound and picture land on the same frame. scripts/cues.mts writes it to
// sound/cues.json for the Python score and mix.
import {BEATS} from './beats';
import {DURATION, PAUSES, at} from './words';

export type SoundCue = {t: number; kind: string; d?: number; v?: number; note?: string};

const c = (phrase: string, off = 0, nth = 1) => at(phrase, nth) + off;

export const soundCues = (): SoundCue[] => {
	const unroll = c('by the thickness of the paint', -0.4);
	const cost = c('it cost me over');
	return [
		// the print: the nozzle loops at the crown until it settles
		{t: 0, kind: 'stepper', d: c('did i use') + 0.8},
		{t: c('less than half'), kind: 'whoosh', d: 0.6, note: 'magnifier ×30 opens'},
		{t: c('an 8'), kind: 'ratchet', d: 0.6, note: 'radius dimension draws'},
		{t: c('an 8', 0.3), kind: 'tick'},
		{t: c('to 8.04', 0.2), kind: 'glock', note: '8.04: radius turns blue'},
		{t: c('to 8.04', 0.5), kind: 'tick'},
		// two spheres
		{t: c('these two spheres'), kind: 'tick'},
		{t: c('but precisely'), kind: 'ratchet', d: 0.6},
		{t: c('but precisely', 0.4), kind: 'ratchet', d: 0.6, v: 0.8},
		{t: c('this 0.04'), kind: 'draw', d: 0.8, note: 'crown rule'},
		{t: c('this 0.04', 0.6), kind: 'chime', note: 'crowns differ by 0.8 mm'},
		// the shell
		{t: c('look at the thin shell'), kind: 'sweep', d: 1.4, note: 'section plane'},
		{t: c('take this sphere'), kind: 'slide', d: 2.8, note: 'core slides out'},
		{t: c('really, really thin shell'), kind: 'whoosh', d: 0.6, note: 'magnifier on the wall'},
		{t: c('thin shell that makes up', 0.4), kind: 'tick'},
		// derivative
		{t: c('the volume of a sphere is', 0.5), kind: 'write', d: 1.4},
		{t: c('take the derivative'), kind: 'write', d: 1.4},
		{t: c('cancels out'), kind: 'scratch', note: 'the 3 cancels'},
		{t: c("we're left with the equation", 0.3), kind: 'write', d: 1.2},
		{t: c('that equation looks familiar'), kind: 'draw', d: 0.6, note: 'box'},
		{t: c('the surface area of a sphere'), kind: 'chime'},
		// paint and the unroll
		{t: c('using a painted basketball'), kind: 'rise', d: 1.8, note: 'accent floods the ball'},
		{t: c('paint coat on the basketball'), kind: 'tick'},
		{t: c('by multiplying the surface area'), kind: 'lift', d: 1.6, note: 'coat lifts off'},
		{t: unroll, kind: 'whoosh', d: 2.4, v: 0.6, note: 'the unroll'},
		{t: unroll + 2.4, kind: 'land', note: 'sheet lands'},
		{t: c("that's exactly what we're going to do"), kind: 'tick'},
		{t: c('thickness of the shell'), kind: 'tick'},
		{t: c('so dv is going to equal'), kind: 'write', d: 2},
		{t: c('we plug in'), kind: 'write', d: 1.6},
		{t: c('about 32.17'), kind: 'glock', note: '32.17 cm³'},
		// the graph
		{t: c('where does that number show up', 0.6), kind: 'draw', d: 0.8, note: 'axes'},
		{t: c('graph the volume of the sphere'), kind: 'draw', d: 2.2, note: 'curve'},
		{t: c('draw a tangent line'), kind: 'draw', d: 1.2, note: 'tangent'},
		{t: c("we're going to zoom in"), kind: 'whoosh', d: 0.7, note: 'magnifier ×60'},
		{t: c('from 8 to 8.04'), kind: 'draw', d: 0.8, note: 'dr'},
		{t: c('goes up 32.17'), kind: 'draw', d: 0.8, note: 'dV'},
		{t: c('if we add that'), kind: 'write', d: 2},
		{t: c('linearization formula'), kind: 'write', d: 1.8},
		{t: c('plug both radii'), kind: 'write', d: 2},
		{t: c('around 32.3'), kind: 'glock', note: 'ΔV ≈ 32.33'},
		{t: c('the absolute difference'), kind: 'dive', d: 2.6, note: 'magnifier ×60 → ×5000'},
		{t: c('the absolute difference', 2.2), kind: 'chime', note: 'the gap appears'},
		// why low
		{t: c('think back to the basketball'), kind: 'tick'},
		{t: c('once the'), kind: 'coat', d: 0.7},
		{t: c('has a slightly bigger'), kind: 'coat', d: 0.7},
		{t: c("it's paint on top of paint"), kind: 'coat', d: 0.7},
		{t: c("it's paint on top of paint", 0.6), kind: 'coat', d: 0.7},
		{t: c('we used the original surface area'), kind: 'draw', d: 1.6, note: 'coats trimmed'},
		// concavity
		{t: c('the second derivative'), kind: 'write', d: 2},
		{t: c('concave up'), kind: 'tick'},
		{t: c('that tiny gap is our error'), kind: 'chime'},
		// close: the printer finishes, the table fills in
		{t: c('barely tell the two spheres apart'), kind: 'tick'},
		{t: c('barely tell the two spheres apart', 0.5), kind: 'tick'},
		{t: c('that extra 4 tenths'), kind: 'tick'},
		{t: cost, kind: 'tick'},
		{t: cost + 0.8, kind: 'tick'},
		{t: cost + 1.6, kind: 'tick'},
		{t: c('now we know'), kind: 'resolve'},
	];
};

export const soundMap = () => ({
	duration: DURATION,
	beats: BEATS.map((b) => ({id: b.id, start: b.start, end: b.end})),
	pauses: PAUSES,
	cues: soundCues().sort((a, b) => a.t - b.t),
});
