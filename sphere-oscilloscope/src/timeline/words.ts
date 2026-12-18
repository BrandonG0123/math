// The narration as timed words, and lookups by phrase. Everything in the film that has to land on
// a word asks for it here by the words themselves ("we plug in"), never by a time, so the picture
// follows the voice through any re-take or re-transcription (tools/splice.py rebuilds the JSON).
import rawWords from '../../voice/words.json';
import rawPauses from '../../voice/pauses.json';
import voice from '../../voice/voice.json';
import {FPS} from '../style/tokens';

export type Word = {w: string; t0: number; t1: number};

/** Silences of 0.3 s or more (below −48 dB, about 15 dB over the room; a breath counts as sound),
 * from silencedetect: more trustworthy edges than Whisper's. */
export const PAUSES = rawPauses as [number, number][];
export const DURATION = voice.duration;

/** Whisper lets words run into silences, puts the odd word inside one, and in the long silence at
 * the end it can hear words that aren't there ("Thank you."). Nothing is spoken inside a measured
 * pause, so: drop words in the closing silence, move a word that sits mostly inside a pause to the
 * sound next to it, and clamp the edges of the rest. */
const fitWords = (raw: {w: string; t0: number; t1: number}[]): Word[] => {
	const last = PAUSES[PAUSES.length - 1];
	const tail = last && last[1] >= DURATION - 0.1 ? last[0] : Infinity;
	const out: Word[] = [];
	for (const x of raw) {
		if (x.t0 >= tail - 0.05) continue;
		let {t0, t1} = x;
		const prevEnd = out.length ? out[out.length - 1].t1 : 0;
		for (const [s, e] of PAUSES) {
			const ov = Math.max(0, Math.min(t1, e) - Math.max(t0, s));
			if (ov < 0.8 * Math.max(t1 - t0, 0.02)) continue;
			// unaccounted sound just before this pause? then the word is that sound; else it follows
			const soundFrom = Math.max(prevEnd, ...PAUSES.filter(([, e2]) => e2 <= s - 0.01).map(([, e2]) => e2));
			if (s - soundFrom > 0.15) [t0, t1] = [soundFrom, s];
			else [t0, t1] = [e, e + Math.min(0.4, Math.max(0.12, t1 - t0 - ov))];
		}
		for (const [s, e] of PAUSES) {
			if (t0 < s - 0.02 && t1 > e + 0.02) {
				// a whole pause inside one word: the word is the larger stretch of sound beside it
				if (s - t0 >= t1 - e) t1 = s;
				else t0 = e;
			}
			if (t0 >= s - 0.02 && t0 < e && t1 > e) t0 = e; // started inside a pause
			if (t1 > s && t1 <= e + 0.02 && t0 < s) t1 = s; // ran on into a pause
		}
		t0 = Math.max(t0, prevEnd);
		out.push({w: x.w, t0, t1: Math.max(t1, t0 + 0.02)});
	}
	return out;
};

export const WORDS: Word[] = fitWords(rawWords as {w: string; t0: number; t1: number}[]);

const NUM: Record<string, string> = {
	zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
};

/** Lowercase tokens without punctuation; '8' + '.04' glue to '8.04'; number words become digits.
 * Each token keeps the range of word indices it came from. */
export const tokens = (ws: {w: string}[]) => {
	const out: {t: string; i0: number; i1: number}[] = [];
	ws.forEach((x, i) => {
		const raw = x.w.toLowerCase();
		if (/^[.,]\d/.test(raw) && out.length) {
			const last = out[out.length - 1];
			last.t += raw.replace(/[^\w.]/g, '');
			last.i1 = i;
			return;
		}
		let t = raw.replace(/[^\w'.]/g, '').replace(/^\.+|\.+$/g, '');
		t = NUM[t] ?? t;
		if (t) out.push({t, i0: i, i1: i});
	});
	return out;
};

const TOK = tokens(WORDS);

/** Word indices [first, last] of the nth occurrence (1-based) of a phrase. Throws if absent. */
export const find = (phrase: string, nth = 1): [number, number] => {
	const p = tokens(phrase.split(/\s+/).map((w) => ({w}))).map((x) => x.t);
	let seen = 0;
	for (let k = 0; k + p.length <= TOK.length; k++) {
		if (p.every((t, j) => TOK[k + j].t === t) && ++seen === nth) return [TOK[k].i0, TOK[k + p.length - 1].i1];
	}
	throw new Error(`narration has no "${phrase}"${nth > 1 ? ` (occurrence ${nth})` : ''}`);
};

/** When the phrase starts / ends, in seconds. */
export const at = (phrase: string, nth = 1) => WORDS[find(phrase, nth)[0]].t0;
export const atEnd = (phrase: string, nth = 1) => WORDS[find(phrase, nth)[1]].t1;

const endsSentence = (w: string) => /[.?!]["”]?$/.test(w);

/** Index of the first word of the sentence the phrase is in. */
export const sentenceStart = (phrase: string, nth = 1) => {
	let i = find(phrase, nth)[0];
	while (i > 0 && !endsSentence(WORDS[i - 1].w) && WORDS[i].t0 - WORDS[i - 1].t1 < 1.0) i--;
	return i;
};

/** Where a cut before word i goes: late in the pause before it (picture leads the voice by up to
 * 0.2 s), or between the words when the pause is too short to measure. Never inside a word. */
export const cutBeforeWord = (i: number) => {
	if (i === 0) return 0;
	const w = WORDS[i];
	const prev = WORDS[i - 1];
	const pause = PAUSES.find(([s, e]) => e >= w.t0 - 0.05 && e <= w.t0 + 0.05 && s >= prev.t1 - 0.3);
	if (pause) return pause[1] - Math.min(0.2, (pause[1] - pause[0]) / 2);
	return (prev.t1 + w.t0) / 2;
};

/** A cut in the pause before the sentence containing the phrase. */
export const cutBefore = (phrase: string, nth = 1) => cutBeforeWord(sentenceStart(phrase, nth));

/** True when t falls inside a spoken word (with a 20 ms margin). */
export const insideWord = (t: number) => WORDS.some((w) => t > w.t0 + 0.02 && t < w.t1 - 0.02);

export const toFrame = (t: number) => Math.round(t * FPS);
