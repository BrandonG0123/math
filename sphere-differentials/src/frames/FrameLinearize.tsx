// Style frame 2: linearization. V(r) drawn on the sheet with its tangent at r = 8, and a
// magnifier at r = 8 with ONE zoom factor for both axes (so slopes stay true): at ×60 the
// curve and its tangent are the same line, and the dr / dV triangle can be read.
// (The 0.16 cm³ gap gets its own enlarged scale later, in the "why was it low" beat.)
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {scaleLinear} from 'd3-scale';
import {Paper, Subtitle} from '../components/Drafting';
import {Tex, TexStyle} from '../components/Tex';
import {C, FONT, H, W} from '../style/tokens';
import {DR, L, R0, R1, V0, dV, fmt, volume} from '../math/model';

const mono = {fontFamily: FONT.mono, fontSize: 19, fill: C.ink} as const;
const name = {fontFamily: FONT.sans, fontWeight: 600, fontSize: 21, letterSpacing: 1.4} as const;

const path = (f: (r: number) => number, sx: (r: number) => number, sy: (v: number) => number, r0: number, r1: number, n = 240) =>
	Array.from({length: n + 1}, (_, i) => {
		const r = r0 + ((r1 - r0) * i) / n;
		return `${i ? 'L' : 'M'}${sx(r).toFixed(2)} ${sy(f(r)).toFixed(2)}`;
	}).join('');

export const FrameLinearize: React.FC = () => {
	// main graph: 70 px per cm, 700 px for 4400 cm³
	const G = {x0: 1100, x1: 1800, y0: 820, y1: 130};
	const sx = scaleLinear().domain([0, 10]).range([G.x0, G.x1]);
	const sy = scaleLinear().domain([0, 4400]).range([G.y0, G.y1]);
	const kx = (G.x1 - G.x0) / 10;
	const ky = (G.y0 - G.y1) / 4400;
	const P = [sx(R0), sy(V0)] as const;

	// magnifier: the same ×ZOOM on both axes, centred on the dr / dV triangle
	const ZOOM = 60;
	const M = {cx: 1318, cy: 336, r: 196};
	const rc = R0 + DR / 2;
	const vc = V0 + dV / 2;
	const mx = (r: number) => M.cx + (r - rc) * kx * ZOOM;
	const my = (v: number) => M.cy - (v - vc) * ky * ZOOM;
	const toP = [P[0] - M.cx, P[1] - M.cy];
	const dP = Math.hypot(toP[0], toP[1]);
	const ringEdge = [M.cx + (toP[0] / dP) * M.r, M.cy + (toP[1] / dP) * M.r];
	const span = (DR * 1.6);

	return (
		<AbsoluteFill>
			<TexStyle />
			<Paper />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<defs>
					<clipPath id="mag1">
						<circle cx={M.cx} cy={M.cy} r={M.r} />
					</clipPath>
				</defs>

				{/* axes */}
				<line x1={G.x0} y1={G.y0} x2={G.x1 + 24} y2={G.y0} stroke={C.ink} strokeWidth={2} />
				<line x1={G.x0} y1={G.y0} x2={G.x0} y2={G.y1 - 24} stroke={C.ink} strokeWidth={2} />
				{[0, 2, 4, 6, 8, 10].map((r) => (
					<g key={r}>
						<line x1={sx(r)} y1={G.y0} x2={sx(r)} y2={G.y0 + 10} stroke={C.ink} strokeWidth={1.5} />
						<text {...mono} x={sx(r)} y={G.y0 + 36} textAnchor="middle">{r}</text>
					</g>
				))}
				{[1000, 2000, 3000, 4000].map((v) => (
					<g key={v}>
						<line x1={G.x0 - 10} y1={sy(v)} x2={G.x0} y2={sy(v)} stroke={C.ink} strokeWidth={1.5} />
						<text {...mono} x={G.x0 - 18} y={sy(v) + 6} textAnchor="end">{v}</text>
					</g>
				))}
				<text {...mono} x={G.x1 + 34} y={G.y0 + 7} fill={C.graphite}>r (cm)</text>
				<text {...mono} x={G.x0 - 18} y={G.y1 - 40} textAnchor="middle" fill={C.graphite}>V (cm³)</text>

				{/* curve and tangent (the tangent crosses the r axis at r = 8 − V(8)/V′(8) ≈ 5.33) */}
				<path d={path(L, sx, sy, 5.4, 10)} stroke={C.graphite} strokeWidth={1.7} fill="none" />
				<path d={path(volume, sx, sy, 0, 10)} stroke={C.ink} strokeWidth={2.7} fill="none" />
				<text {...name} x={sx(10) + 14} y={sy(volume(10)) + 7} fill={C.ink}>V(r)</text>
				<text {...name} x={sx(10) + 14} y={sy(L(10)) + 7} fill={C.graphite}>L(r)</text>
				<line x1={P[0]} y1={P[1]} x2={P[0]} y2={G.y0} stroke={C.graphite} strokeWidth={1} strokeDasharray="5 5" />
				<circle cx={P[0]} cy={P[1]} r={6} fill={C.ink} />
				<circle cx={P[0]} cy={P[1]} r={11} fill="none" stroke={C.ink} strokeWidth={1.5} />

				{/* magnifier at r = 8 */}
				<line x1={ringEdge[0]} y1={ringEdge[1]} x2={P[0] - (toP[0] / dP) * 11} y2={P[1] - (toP[1] / dP) * 11} stroke={C.ink} strokeWidth={1.5} strokeDasharray="7 6" />
				<g clipPath="url(#mag1)">
					<rect x={M.cx - M.r} y={M.cy - M.r} width={2 * M.r} height={2 * M.r} fill={C.paper} />
					<path d={path(L, mx, my, rc - span, rc + span)} stroke={C.graphite} strokeWidth={1.7} fill="none" />
					<path d={path(volume, mx, my, rc - span, rc + span)} stroke={C.ink} strokeWidth={2.7} fill="none" />
					<line x1={mx(R0)} y1={my(V0)} x2={mx(R1)} y2={my(V0)} stroke={C.accent} strokeWidth={3} />
					<line x1={mx(R1)} y1={my(V0)} x2={mx(R1)} y2={my(L(R1))} stroke={C.accent} strokeWidth={3} />
					<circle cx={mx(R0)} cy={my(V0)} r={6} fill={C.ink} />
					<text x={mx(R1) + 14} y={(my(V0) + my(L(R1))) / 2 - 4} fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={C.accent}>dV</text>
					<text x={mx(R1) + 14} y={(my(V0) + my(L(R1))) / 2 + 24} fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={C.accent}>≈ {fmt(dV)}</text>
					<text x={(mx(R0) + mx(R1)) / 2} y={my(V0) + 32} textAnchor="middle" fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={C.accent}>dr = {fmt(DR)}</text>
				</g>
				<circle cx={M.cx} cy={M.cy} r={M.r} fill="none" stroke={C.ink} strokeWidth={2.7} />
				<g transform={`translate(${M.cx - M.r * 0.98} ${M.cy + M.r * 0.9})`}>
					<rect x={-6} y={-22} width={52} height={30} fill={C.paper} stroke={C.ink} strokeWidth={1.5} />
					<text x={0} y={0} fontFamily={FONT.mono} fontWeight={500} fontSize={19} fill={C.ink}>×{ZOOM}</text>
				</g>
			</svg>
			<Tex id="volume" em={58} x={96} y={92} />
			<Tex id="linear" em={58} x={96} y={196} />
			<Tex id="dvValue" em={50} x={96} y={306} />
			<Subtitle text="We're going to zoom in here because the line and the curve, they look really, really similar." />
		</AbsoluteFill>
	);
};
