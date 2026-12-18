// Writes subtitles_en.srt from the same cues the film burns in.
import {writeFileSync} from 'node:fs';
import {CAPTIONS, toSrt} from '../src/timeline/captions';

writeFileSync('subtitles_en.srt', toSrt(CAPTIONS));
console.log(`subtitles_en.srt: ${CAPTIONS.length} cues`);
