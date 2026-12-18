// Writes out/timeline.json: the narration's timing as the Python film and the sound scripts use it
// (fitted words, pauses, the 17 beats, the caption cues, every named anchor), and subtitles_en.srt.
import {mkdirSync, writeFileSync} from 'node:fs';
import {ANCHORS} from '../src/timeline/anchors';
import {BEATS, FILM_FRAMES} from '../src/timeline/beats';
import {CAPTIONS, toSrt} from '../src/timeline/captions';
import {DURATION, PAUSES, WORDS, at, atEnd, insideWord} from '../src/timeline/words';
import {FPS} from '../src/style/tokens';

const anchors: Record<string, number> = {};
const anchorEnds: Record<string, number> = {};
const missing: string[] = [];
for (const [name, phrase, off = 0, nth = 1] of ANCHORS) {
	try {
		anchors[name] = at(phrase, nth) + off;
		anchorEnds[name] = atEnd(phrase, nth) + off;
	} catch (e) {
		missing.push(`${name}: ${(e as Error).message}`);
	}
}
if (missing.length) throw new Error(`anchors not found:\n${missing.join('\n')}`);

const cuts = BEATS.slice(1).filter((b) => insideWord(b.start));
if (cuts.length) throw new Error(`beat cuts inside words: ${cuts.map((b) => b.id).join(', ')}`);

mkdirSync('out', {recursive: true});
const tl = {
	fps: FPS,
	duration: DURATION,
	filmSeconds: FILM_FRAMES / FPS,
	frames: FILM_FRAMES,
	words: WORDS,
	pauses: PAUSES,
	beats: BEATS.map(({id, title, start, end}) => ({id, title, start, end})),
	captions: CAPTIONS,
	anchors,
	anchorEnds,
};
writeFileSync('out/timeline.json', JSON.stringify(tl, null, 1));
writeFileSync('subtitles_en.srt', toSrt(CAPTIONS));
console.log(`out/timeline.json: ${Object.keys(anchors).length} anchors, ${BEATS.length} beats, ${CAPTIONS.length} captions, ${tl.filmSeconds.toFixed(2)} s`);
