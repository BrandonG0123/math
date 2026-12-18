import {describe, expect, it} from 'vitest';
import {BEATS} from './beats';
import {CAPTIONS} from './captions';
import {DURATION, PAUSES, WORDS, at, find, insideWord, tokens} from './words';

describe('words', () => {
	it('glues spoken decimals and reads number words as digits', () => {
		expect(tokens([{w: '8'}, {w: '.04,'}, {w: 'eight'}]).map((t) => t.t)).toEqual(['8.04', '8']);
	});
	it('has the corrected numbers from the re-recorded lines', () => {
		expect(() => find('8 for r and 0.04 for dr')).not.toThrow();
		expect(() => find('from 8 to 8.04')).not.toThrow();
		expect(() => find('0.4 for dr')).toThrow();
		expect(() => find('8 to 8.4')).toThrow();
	});
	it('no longer says "differentiating implicitly"', () => {
		expect(() => find('differentiating implicitly')).toThrow();
	});
	it('keeps every word out of the measured pauses', () => {
		for (const w of WORDS) for (const [s, e] of PAUSES) expect(w.t0 >= e - 0.03 || w.t1 <= s + 0.03 || w.t1 - w.t0 > e - s + 0.5).toBe(true);
	});
});

describe('beats', () => {
	it('all anchor, in order, inside the film', () => {
		expect(BEATS).toHaveLength(17);
		BEATS.forEach((b, k) => {
			expect(b.start).toBeGreaterThanOrEqual(0);
			if (k) expect(b.start).toBeGreaterThan(BEATS[k - 1].start + 3);
			expect(b.end).toBeLessThanOrEqual(DURATION + 1.5);
		});
	});
	it('cut only between words, and before the sentence that opens them', () => {
		for (const b of BEATS.slice(1)) {
			expect(insideWord(b.start), `${b.id} at ${b.start.toFixed(2)}`).toBe(false);
		}
		expect(BEATS.find((b) => b.id === 'plugIn')!.start).toBeLessThan(at('we plug in'));
	});
});

describe('captions', () => {
	it('cover the whole narration in order, without overlaps', () => {
		CAPTIONS.forEach((c, k) => {
			expect(c.end).toBeGreaterThan(c.start);
			if (k) expect(c.start).toBeGreaterThanOrEqual(CAPTIONS[k - 1].end - 1e-9);
		});
		const words = CAPTIONS.map((c) => c.text).join(' ').split(/\s+/).length;
		expect(words).toBeGreaterThan(WORDS.length * 0.85);
	});
	it('fit two lines and stay up long enough to read', () => {
		CAPTIONS.forEach((c, k) => {
			expect(c.text.length, c.text).toBeLessThanOrEqual(84);
			const next = CAPTIONS[k + 1];
			if (!next || next.start - c.start >= 1.8) expect(c.end - c.start, c.text).toBeGreaterThanOrEqual(1.8 - 1e-9);
		});
	});
	it('write spoken math as symbols and fix what was misheard', () => {
		const all = CAPTIONS.map((c) => c.text).join(' ');
		expect(all).toContain('4πr²');
		expect(all).toContain('dV');
		expect(all).toContain('8.04');
		expect(all).not.toMatch(/Nexco/i);
		expect(all).not.toMatch(/\bdv\b/);
	});
});
