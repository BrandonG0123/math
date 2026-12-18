import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';
import {FONT} from './tokens';

// Self-hosted OFL fonts (licences in public/fonts). Nothing is fetched at render time.
const faces: [string, string, string][] = [
	[FONT.sans, 'archivo-latin-500-normal.woff2', '500'],
	[FONT.sans, 'archivo-latin-600-normal.woff2', '600'],
	[FONT.sans, 'archivo-latin-700-normal.woff2', '700'],
	[FONT.mono, 'jetbrains-mono-latin-400-normal.woff2', '400'],
	[FONT.mono, 'jetbrains-mono-latin-500-normal.woff2', '500'],
	[FONT.greek, 'jetbrains-mono-greek-500-normal.woff2', '500'],
];

export const fontsReady = Promise.all(
	faces.map(([family, file, weight]) =>
		loadFont({family, url: staticFile(`fonts/${file}`), weight}),
	),
);
