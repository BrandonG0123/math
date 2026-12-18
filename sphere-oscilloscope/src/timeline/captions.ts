// Captions from the timed words: burned into the picture and written to subtitles_en.srt.
// Display fixes turn spoken math into its symbols (4 pi r squared → 4πr²) and correct what the
// transcriber misheard; each fix matches whole spoken tokens, so it can't fire inside a word.
import {DURATION, WORDS, tokens} from './words';

export type Cue = {start: number; end: number; text: string};

const FIXES: [string, string][] = [
	['nexco', 'the next coat'],
	['4 thirds pi r cubed', '4/3 πr³'],
	['4 pi r squared', '4πr²'],
	['8 pi r', '8πr'],
	['10.24 pi', '10.24π'],
	['delta v', 'ΔV'],
	['dv', 'dV'],
	['3d', '3D'],
	['centimetre', 'centimeter'],
	['centimetres', 'centimeters'],
	['millimetre', 'millimeter'],
	['millimetres', 'millimeters'],
];

type DWord = {text: string; t0: number; t1: number};

/** Display words: numbers glued ('8' + '.04'), fixes applied, punctuation kept. */
const displayWords = (): DWord[] => {
	const toks = tokens(WORDS);
	const fixes = FIXES.map(([from, to]) => [tokens(from.split(' ').map((w) => ({w}))).map((x) => x.t), to] as const);
	const out: DWord[] = [];
	for (let k = 0; k < toks.length; ) {
		const fix = fixes.find(([p]) => p.every((t, j) => toks[k + j]?.t === t));
		const n = fix ? fix[0].length : 1;
		const first = toks[k];
		const last = toks[k + n - 1];
		const raw = WORDS.slice(first.i0, last.i1 + 1).map((w) => w.w).join('');
		const trail = raw.match(/[,.?!;:]+$/)?.[0] ?? '';
		let text = fix ? fix[1] : raw.replace(/[,.?!;:]+$/, '');
		// keep a capital at the start of a sentence
		const sentenceStart = first.i0 === 0 || /[.?!]$/.test(WORDS[first.i0 - 1].w);
		if (fix && sentenceStart && /^[a-z]/.test(text)) text = text[0].toUpperCase() + text.slice(1);
		out.push({text: text + trail, t0: WORDS[first.i0].t0, t1: WORDS[last.i1].t1});
		k += n;
	}
	return out;
};

const MAX_CHARS = 84; // two lines at 36 px in the 1120 px plate
const HOLD = 0.6; // a caption stays up 0.6 s after its last word…
const MIN_SHOW = 1.8; // …and never less than 1.8 s in all

export const buildCaptions = (): Cue[] => {
	const ws = displayWords();
	const len = (g: DWord[]) => g.map((w) => w.text).join(' ').length;
	// 1. runs of speech: a sentence, or the part of one before a pause of 0.9 s or more
	const runs: DWord[][] = [];
	let cur: DWord[] = [];
	ws.forEach((w, i) => {
		if (cur.length && w.t0 - ws[i - 1].t1 > 0.9) {
			runs.push(cur);
			cur = [];
		}
		cur.push(w);
		if (/[.?!]$/.test(w.text)) {
			runs.push(cur);
			cur = [];
		}
	});
	if (cur.length) runs.push(cur);
	// 2. a run too long for two lines splits into the fewest even parts, preferring a comma
	const groups: DWord[][] = [];
	for (const run of runs) {
		const parts = Math.ceil(len(run) / MAX_CHARS);
		let rest = run;
		for (let p = parts; p > 1; p--) {
			const goal = len(rest) / p;
			let best = 1;
			let bestScore = Infinity;
			for (let k = 1; k < rest.length; k++) {
				const head = len(rest.slice(0, k));
				if (head > MAX_CHARS) break;
				const score = Math.abs(head - goal) - (/[,;:]$/.test(rest[k - 1].text) ? 12 : 0);
				if (score < bestScore) [best, bestScore] = [k, score];
			}
			groups.push(rest.slice(0, best));
			rest = rest.slice(best);
		}
		groups.push(rest);
	}
	const cues = groups.map((g) => ({start: g[0].t0, end: Math.max(g[g.length - 1].t1 + HOLD, g[0].t0 + MIN_SHOW), text: g.map((w) => w.text).join(' ')}));
	cues.forEach((c, i) => {
		const next = cues[i + 1];
		c.end = Math.min(c.end, next ? next.start : DURATION);
	});
	return cues;
};

export const CAPTIONS = buildCaptions();

const stamp = (t: number) => {
	const ms = Math.round(t * 1000);
	const p = (n: number, w = 2) => String(n).padStart(w, '0');
	return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};

export const toSrt = (cues: Cue[]) => cues.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join('\n');
