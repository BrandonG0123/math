// Shared timing and drafting pieces for the scenes. Every scene is a pure function of the film's
// absolute time t (seconds), and every cue is a phrase of the narration (see timeline/words.ts).
import React from 'react';
import {useCurrentFrame} from 'remotion';
import {C, FONT, FPS} from '../style/tokens';
import {at, atEnd} from '../timeline/words';

export const useT = () => useCurrentFrame() / FPS;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** smootherstep */
export const ease = (x: number) => {
	const u = clamp01(x);
	return u * u * u * (u * (u * 6 - 15) + 10);
};
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** 0 → 1 over d seconds from t0, eased */
export const ramp = (t: number, t0: number, d = 0.6) => ease((t - t0) / d);
/** linear 0 → 1, for write-ons (text writes at a steady pace) */
export const lin = (t: number, t0: number, d: number) => clamp01((t - t0) / d);
/** how long a write-on of n characters takes */
export const writeTime = (n: number) => 0.3 + n / 45;

/** When a phrase is spoken (start, or end with `end`), plus an offset. */
export const cue = (phrase: string, off = 0, nth = 1) => at(phrase, nth) + off;
export const cueEnd = (phrase: string, off = 0, nth = 1) => atEnd(phrase, nth) + off;

/** A heading in Archivo 700, written on left to right. */
export const Heading: React.FC<{x: number; y: number; size?: number; reveal: number; children: React.ReactNode}> = ({x, y, size = 60, reveal, children}) => (
	<div
		style={{
			position: 'absolute',
			left: x,
			top: y,
			fontFamily: `${FONT.sans}, '${FONT.greek}'`,
			fontWeight: 700,
			fontSize: size,
			letterSpacing: 0.5,
			lineHeight: 1.05,
			color: C.ink,
			whiteSpace: 'nowrap',
			clipPath: `inset(-20% ${(1 - clamp01(reveal)) * 100}% -20% -2%)`,
		}}
	>
		{children}
	</div>
);

/** Small mono note (scale marks, "not to scale", units). */
export const Note: React.FC<{x: number; y: number; reveal?: number; color?: string; anchor?: 'start' | 'end' | 'middle'; size?: number; children: string}> = ({
	x,
	y,
	reveal = 1,
	color = C.graphite,
	anchor = 'start',
	size = 18,
	children,
}) => {
	const n = Math.round(children.length * clamp01(reveal));
	return (
		<text x={x} y={y} textAnchor={anchor} fontFamily={FONT.mono} fontSize={size} fill={color} letterSpacing={0.6}>
			{children.slice(0, n)}
		</text>
	);
};

/** 45° graphite hatching, for what the estimate leaves out. */
export const HatchDefs: React.FC<{id?: string; color?: string; gap?: number}> = ({id = 'hatch', color = C.graphite, gap = 7}) => (
	<defs>
		<pattern id={id} width={gap} height={gap} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
			<line x1={0} y1={0} x2={0} y2={gap} stroke={color} strokeWidth={1.3} />
		</pattern>
	</defs>
);

/** A magnifier that opens from its anchor: the ring grows and the dashed connector draws. */
export const openRing = (u: number, r: number) => ({r: r * ease(u), show: u > 0.001});
