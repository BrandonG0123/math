// The whole film: the voice, the captions, and the scenes. Each scene covers one or more beats and
// is drawn from the film's absolute time; only the scene on screen is mounted. Beats without a
// scene yet show a drafting slate with their title.
import React from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame} from 'remotion';
import {Audio} from '@remotion/media';
import {Paper, Subtitle} from './components/Drafting';
import {C, FONT, FPS} from './style/tokens';
import {BEATS, type Beat, type BeatId} from './timeline/beats';
import {ScenePrint} from './scenes/ScenePrint';
import {SceneTwoSpheres} from './scenes/SceneTwoSpheres';
import {SceneShell} from './scenes/SceneShell';
import {SceneDerivative} from './scenes/SceneDerivative';
import {SceneUnroll} from './scenes/SceneUnroll';
import {SceneGraph} from './scenes/SceneGraph';
import {ScenePaintOnPaint} from './scenes/ScenePaintOnPaint';
import {SceneClose} from './scenes/SceneClose';
import {CAPTIONS} from './timeline/captions';

const Captions: React.FC = () => {
	const t = useCurrentFrame() / FPS;
	const cue = CAPTIONS.find((c) => t >= c.start && t < c.end);
	return cue ? <Subtitle text={cue.text} /> : null;
};

const timecode = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

const Slate: React.FC<{beat: Beat; n: number}> = ({beat, n}) => (
	<AbsoluteFill>
		<div style={{position: 'absolute', left: 96, top: 92, fontFamily: FONT.mono, fontSize: 22, color: C.graphite, letterSpacing: 1.4}}>
			BEAT {String(n).padStart(2, '0')} · {beat.id.toUpperCase()} · {timecode(beat.start)}–{timecode(beat.end)}
		</div>
		<div
			style={{
				position: 'absolute',
				left: 96,
				top: 136,
				fontFamily: `${FONT.sans}, '${FONT.greek}'`,
				fontWeight: 700,
				fontSize: 72,
				color: C.ink,
				maxWidth: 1500,
			}}
		>
			{beat.title}
		</div>
	</AbsoluteFill>
);

/** Which scene draws which beats. */
const SCENES: [BeatId[], React.FC][] = [
	[['question', 'radius'], ScenePrint],
	[['twoSpheres'], SceneTwoSpheres],
	[['shell'], SceneShell],
	[['derivative', 'surface'], SceneDerivative],
	[['paint', 'differential', 'plugIn'], SceneUnroll],
	[['graph', 'zoom', 'linearize', 'actual', 'gap', 'concavity'], SceneGraph],
	[['whyLow'], ScenePaintOnPaint],
	[['close'], SceneClose],
];

const sceneFor = (id: BeatId) => SCENES.find(([ids]) => ids.includes(id));

/** captions=false renders the picture alone (the poster). */
export const Film: React.FC<{captions?: boolean}> = ({captions = true}) => {
	const t = useCurrentFrame() / FPS;
	const k = Math.max(0, BEATS.findIndex((b) => t >= b.start && t < b.end));
	const now = BEATS[k] ?? BEATS[BEATS.length - 1];
	const scene = sceneFor(now.id);
	return (
		<AbsoluteFill style={{background: C.paper}}>
			<Paper />
			{/* no <Sequence> here: scenes read the film's absolute time */}
			{scene ? React.createElement(scene[1], {key: scene[0][0]}) : <Slate key={now.id} beat={now} n={k + 1} />}
			{captions ? <Captions /> : null}
			{/* the mastered soundtrack: voice, score, foley, ambience (sound/mix.py) */}
			<Audio src={staticFile('audio/mix.wav')} />
		</AbsoluteFill>
	);
};
