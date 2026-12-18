import React, {useEffect, useState} from 'react';
import {Composition, Folder, Still, continueRender, delayRender} from 'remotion';
import {fontsReady} from './style/fonts';
import {FramePrint} from './frames/FramePrint';
import {FrameLinearize} from './frames/FrameLinearize';
import {FrameUnroll} from './frames/FrameUnroll';
import {Film} from './Film';
import {FILM_FRAMES} from './timeline/beats';
import {FPS} from './style/tokens';

/** Holds the render until the self-hosted fonts are loaded. */
/** Holds the render until the self-hosted fonts are loaded; passes the composition's props through. */
function WithFonts<P extends object>(C: React.FC<P>): React.FC<P> {
	const Wrapped: React.FC<P> = (props) => {
		const [handle] = useState(() => delayRender('fonts'));
		const [ready, setReady] = useState(false);
		useEffect(() => {
			fontsReady.then(() => {
				setReady(true);
				continueRender(handle);
			});
		}, [handle]);
		return ready ? <C {...props} /> : null;
	};
	return Wrapped;
}

const Print = WithFonts(FramePrint);
const Linearize = WithFonts(FrameLinearize);
const Unroll = WithFonts(FrameUnroll);
const FilmWithFonts = WithFonts(Film);

export const RemotionRoot: React.FC = () => (
	<>
		<Composition id="Film" component={FilmWithFonts} defaultProps={{captions: true}} durationInFrames={FILM_FRAMES} fps={FPS} width={1920} height={1080} />
		<Folder name="StyleFrames">
			<Still id="SF1-Print" component={Print} width={1920} height={1080} />
			<Still id="SF2-Linearize" component={Linearize} width={1920} height={1080} />
			<Still id="SF3-Unroll" component={Unroll} width={1920} height={1080} />
		</Folder>
	</>
);
