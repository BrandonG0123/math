// The 2D drafting layer: paper, labels, dimension lines, magnifier rings, subtitles.
// Everything here is drawn in screen pixels at 1920×1080 and anchored through a view's
// projector, so labels stay attached to their parts.
import React from 'react';
import {C, FONT, H, W} from '../style/tokens';

type Pt = readonly [number, number];

export const Paper: React.FC = () => (
	<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
		<defs>
			<pattern id="grid" width={40} height={40} patternUnits="userSpaceOnUse">
				<path d="M40 0H0V40" fill="none" stroke={C.ink} strokeOpacity={0.045} strokeWidth={1} />
			</pattern>
			<pattern id="cross" width={200} height={200} patternUnits="userSpaceOnUse">
				<path d="M-5 0H5M0 -5V5M195 0H205M200 -5V5M-5 200H5M0 195V205M195 200H205M200 195V205" stroke={C.ink} strokeOpacity={0.16} strokeWidth={1} />
			</pattern>
		</defs>
		<rect width={W} height={H} fill={C.paper} />
		<rect width={W} height={H} fill="url(#grid)" />
		<rect width={W} height={H} fill="url(#cross)" />
	</svg>
);

/** Anchor dot → straight leader → NAME → one spec line. Text writes on left to right. */
export const Label: React.FC<{
	at: Pt;
	to: Pt;
	name: string;
	spec?: string;
	accent?: boolean;
	align?: 'left' | 'right';
	reveal?: number; // 0..1 write-on
}> = ({at, to, name, spec, accent, align = 'left', reveal = 1}) => {
	if (reveal <= 0) return null;
	const color = accent ? C.accent : C.ink;
	const dx = align === 'left' ? 1 : -1;
	const elbow: Pt = [to[0] + dx * 0, to[1]];
	const tx = to[0] + dx * 12;
	const lead = Math.min(1, reveal * 2);
	const textW = Math.max(0, reveal * 2 - 1);
	return (
		<g>
			<circle cx={at[0]} cy={at[1]} r={4.5} fill={color} />
			<line
				x1={at[0]}
				y1={at[1]}
				x2={at[0] + (elbow[0] - at[0]) * lead}
				y2={at[1] + (elbow[1] - at[1]) * lead}
				stroke={color}
				strokeWidth={1.5}
			/>
			<g style={{clipPath: `inset(-40px ${(1 - textW) * 100}% -40px -4px)`}}>
				<text
					x={tx}
					y={to[1] - 6}
					textAnchor={align === 'left' ? 'start' : 'end'}
					fontFamily={FONT.sans}
					fontWeight={600}
					fontSize={21}
					letterSpacing={1.4}
					fill={color}
				>
					{name.toUpperCase()}
				</text>
				{spec ? (
					<text
						x={tx}
						y={to[1] + 19}
						textAnchor={align === 'left' ? 'start' : 'end'}
						fontFamily={`${FONT.mono}, '${FONT.greek}'`}
						fontSize={16}
						fill={accent ? C.accent : C.graphite}
					>
						{spec}
					</text>
				) : null}
			</g>
		</g>
	);
};

const arrow = (p: Pt, dir: Pt, color: string, size = 11) => {
	const [ux, uy] = dir;
	const nx = -uy;
	const ny = ux;
	const b: Pt = [p[0] - ux * size, p[1] - uy * size];
	return (
		<path
			d={`M${p[0]} ${p[1]}L${b[0] + nx * size * 0.32} ${b[1] + ny * size * 0.32}L${b[0] - nx * size * 0.32} ${b[1] - ny * size * 0.32}Z`}
			fill={color}
		/>
	);
};

/**
 * A dimension line between a and b, offset by `off` px along the normal, with extension
 * lines, arrowheads and the value in mono at its middle. Grows from the middle.
 */
export const DimLine: React.FC<{
	a: Pt;
	b: Pt;
	off?: number;
	text: string;
	accent?: boolean;
	grow?: number;
	textSide?: 1 | -1;
	/** put the value here, unrotated, instead of on the line */
	labelAt?: Pt;
}> = ({a, b, off = 0, text, accent, grow = 1, textSide = 1, labelAt}) => {
	const color = accent ? C.accent : C.ink;
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	const len = Math.hypot(dx, dy) || 1;
	const u: Pt = [dx / len, dy / len];
	const n: Pt = [-u[1], u[0]];
	const A: Pt = [a[0] + n[0] * off, a[1] + n[1] * off];
	const B: Pt = [b[0] + n[0] * off, b[1] + n[1] * off];
	const M: Pt = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
	const g = Math.max(0, Math.min(1, grow));
	const A2: Pt = [M[0] + (A[0] - M[0]) * g, M[1] + (A[1] - M[1]) * g];
	const B2: Pt = [M[0] + (B[0] - M[0]) * g, M[1] + (B[1] - M[1]) * g];
	const ext = (p: Pt, q: Pt) => (
		<line x1={p[0] + n[0] * Math.sign(off) * 4} y1={p[1] + n[1] * Math.sign(off) * 4} x2={q[0] + n[0] * Math.sign(off) * 8} y2={q[1] + n[1] * Math.sign(off) * 8} stroke={C.graphite} strokeWidth={1} />
	);
	const angle = (Math.atan2(u[1], u[0]) * 180) / Math.PI;
	const upright = angle > 90 || angle < -90 ? angle + 180 : angle;
	return (
		<g>
			{off !== 0 ? ext(a, A) : null}
			{off !== 0 ? ext(b, B) : null}
			<line x1={A2[0]} y1={A2[1]} x2={B2[0]} y2={B2[1]} stroke={color} strokeWidth={1.5} />
			{g >= 0.999 ? arrow(A, [-u[0], -u[1]], color) : null}
			{g >= 0.999 ? arrow(B, u, color) : null}
			{g >= 0.999 ? (
				<g transform={labelAt ? `translate(${labelAt[0]} ${labelAt[1]})` : `translate(${M[0] + n[0] * 22 * textSide} ${M[1] + n[1] * 22 * textSide}) rotate(${upright})`}>
					<rect x={-text.length * 6.6 - 8} y={-15} width={text.length * 13.2 + 16} height={28} fill={C.paper} />
					<text textAnchor="middle" y={7} fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={color}>
						{text}
					</text>
				</g>
			) : null}
		</g>
	);
};

/** Bottom-left subtitle plate with a thin ink rule on its left (one language). */
export const Subtitle: React.FC<{text: string}> = ({text}) => (
	<div
		style={{
			position: 'absolute',
			left: 96,
			bottom: 64,
			maxWidth: 1120,
			background: C.paper,
			borderLeft: `3px solid ${C.ink}`,
			padding: '10px 22px 12px 20px',
			fontFamily: `${FONT.sans}, '${FONT.greek}'`,
			fontWeight: 500,
			fontSize: 36,
			lineHeight: 1.25,
			color: C.ink,
		}}
	>
		{text}
	</div>
);

/** A magnifier ring with a dashed connector back to its spot in the main view. */
export const MagnifierRing: React.FC<{
	center: Pt;
	r: number;
	from: Pt;
	scale: string;
}> = ({center, r, from, scale}) => {
	const dx = from[0] - center[0];
	const dy = from[1] - center[1];
	const d = Math.hypot(dx, dy) || 1;
	const edge: Pt = [center[0] + (dx / d) * r, center[1] + (dy / d) * r];
	return (
		<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
			<line x1={edge[0]} y1={edge[1]} x2={from[0]} y2={from[1]} stroke={C.ink} strokeWidth={1.5} strokeDasharray="7 6" />
			<circle cx={from[0]} cy={from[1]} r={9} fill="none" stroke={C.ink} strokeWidth={1.5} />
			<circle cx={center[0]} cy={center[1]} r={r} fill="none" stroke={C.ink} strokeWidth={2.7} />
			<g transform={`translate(${center[0] + r * 0.66} ${center[1] + r * 0.82})`}>
				<rect x={-6} y={-22} width={scale.length * 12 + 12} height={30} fill={C.paper} stroke={C.ink} strokeWidth={1.5} />
				<text x={0} y={0} fontFamily={FONT.mono} fontWeight={500} fontSize={19} fill={C.ink}>
					{scale}
				</text>
			</g>
		</svg>
	);
};
