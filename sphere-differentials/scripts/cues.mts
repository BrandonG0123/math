// Writes sound/cues.json: beats, pauses and the sound cue map, for the Python score and mix.
import {writeFileSync} from 'node:fs';
import {FILM_FRAMES} from '../src/timeline/beats';
import {FPS} from '../src/style/tokens';
import {soundMap} from '../src/timeline/sound';

const map = {...soundMap(), filmSeconds: FILM_FRAMES / FPS};
writeFileSync('sound/cues.json', JSON.stringify(map, null, 1));
console.log(`sound/cues.json: ${map.cues.length} cues, ${map.beats.length} beats, film ${map.filmSeconds.toFixed(2)} s`);
