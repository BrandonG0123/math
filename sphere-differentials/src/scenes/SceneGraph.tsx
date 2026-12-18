// Beats 10–14 and 16 (2:31–3:39, 3:58–4:10): V(r) and its tangent at r = 8. A magnifier at one true
// scale for both axes (×60) shows the dr / dV triangle; the linearization is written and read;
// ΔV is computed; then the magnifier dives to ×5000 at r = 8.04, where the curve finally parts
// from its tangent: the hatched gap is the error, 0.16 cm³. V″ > 0 says why it's above.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {scaleLinear} from 'd3-scale';
import {Label, Paper} from '../components/Drafting';
import {Tex, TexStyle, texSize} from '../components/Tex';
import type {EqId} from '../math/equations';
import {C, FONT, H, W} from '../style/tokens';
import {DR, ERROR, L, R0, R1, V0, V1, dV, fmt, volume} from '../math/model';
import {beat} from '../timeline/beats';
import {HatchDefs, Note, cue, ease, lerp, lin, ramp, useT} from './kit';

const T = {
	axes: cue('where does that number show up', 0.6),
	curve: cue('graph the volume of the sphere'),
	tangent: cue('draw a tangent line'),
	zoom: cue("we're going to zoom in"),
	dr: cue('from 8 to 8.04'),
	up: cue('goes up 32.17'),
	add: cue('if we add that'),
	whole: cue('estimate for the whole sphere'),
	formula: cue('linearization formula'),
	orig: cue('the original volume'),
	slope: cue('the slope of the tangent'),
	change: cue('the change in the radius'),
	radii: cue('plug both radii'),
	subtract: cue('subtract the smaller'),
	gap: cue('the absolute difference'),
	concavity: beat('concavity').start,
	second: cue('the second derivative'),
	concave: cue('concave up'),
	below: cue('falls just below the curve'),
	error: cue('that tiny gap is our error'),
};

const G = {x0: 1100, x1: 1800, y0: 820, y1: 130};
const sx = scaleLinear().domain([0, 10]).range([G.x0, G.x1]);
const sy = scaleLinear().domain([0, 4400]).range([G.y0, G.y1]);
const KX = (G.x1 - G.x0) / 10;
const KY = (G.y0 - G.y1) / 4400;
const M = {cx: 1318, cy: 336, r: 196};

const path = (f: (r: number) => number, X: (r: number) => number, Y: (v: number) => number, r0: number, r1: number, n = 240) =>
	Array.from({length: n + 1}, (_, i) => {
		const r = r0 + ((r1 - r0) * i) / n;
		return `${i ? 'L' : 'M'}${X(r).toFixed(2)} ${Y(f(r)).toFixed(2)}`;
	}).join('');

const mono = {fontFamily: FONT.mono, fontSize: 19, fill: C.ink} as const;
const accText = {fontFamily: FONT.mono, fontWeight: 500, fontSize: 21, fill: C.accent} as const;

/** The magnifier's zoom and centre: ×60 on the dr / dV triangle, diving to ×5000 at r = 8.04. */
const lens = (t: number) => {
	const u = ease((t - T.gap) / 2.6);
	const z = 60 * Math.pow(5000 / 60, u);
	const rc = lerp(R0 + DR / 2, R1, u);
	const vc = lerp(V0 + dV / 2, (V1 + L(R1)) / 2, u);
	return {z, rc, vc, u};
};

/** One row of TeX pieces, laid out left to right; returns each piece's x and width. */
const row = (ids: EqId[], em: number, x: number, gap: number) => {
	let cx = x;
	return ids.map((id) => {
		const {width, height} = texSize(id, em);
		const r = {id, x: cx, width, height};
		cx += width + gap;
		return r;
	});
};

export const SceneGraph: React.FC = () => {
	const t = useT();
	const late = t >= T.concavity;
	const axes = ramp(t, T.axes, 0.8);
	const curve = ease((t - T.curve) / 2.2);
	const tan = ease((t - T.tangent) / 1.2);
	const ring = ease((t - T.zoom) / 0.7);
	const P = [sx(R0), sy(V0)] as const;

	const {z, rc, vc, u} = lens(t);
	const mx = (r: number) => M.cx + (r - rc) * KX * z;
	const my = (v: number) => M.cy - (v - vc) * KY * z;
	const span = (M.r * 1.1) / (KX * z);
	const drGrow = ease((t - T.dr) / 0.8);
	const dvGrow = ease((t - T.up) / 0.8);
	const anchor = [sx(rc), sy(volume(rc))] as const;
	const toA = [anchor[0] - M.cx, anchor[1] - M.cy];
	const dA = Math.hypot(toA[0], toA[1]) || 1;
	const ringEdge = [M.cx + (toA[0] / dA) * M.r * ring, M.cy + (toA[1] / dA) * M.r * ring];

	// the gap at ×5000: between the tangent and the curve across the lens
	const gapPath = `${path(L, mx, my, rc - span, rc + span, 60)}${path(volume, mx, my, rc + span, rc - span, 60).replace('M', 'L')}Z`;
	const gapOn = ramp(t, T.gap + 2.2, 0.6);

	const pieces = row(['linL', 'linV', 'linPlus', 'linS', 'linD'], 50, 96, 12);
	const under = (k: number, t0: number, text: string) => {
		const pc = pieces[k];
		const w = ramp(t, t0, 0.5);
		return (
			<g>
				<line x1={pc.x} y1={232 + pc.height + 10} x2={pc.x + pc.width * w} y2={232 + pc.height + 10} stroke={C.graphite} strokeWidth={2} />
				<Note x={pc.x} y={232 + pc.height + 36} reveal={lin(t, t0 + 0.2, 0.8)} size={16}>
					{text}
				</Note>
			</g>
		);
	};

	return (
		<AbsoluteFill>
			<TexStyle />
			<Paper />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<HatchDefs id="gapHatch" gap={6} />
				<defs>
					<clipPath id="lens">
						<circle cx={M.cx} cy={M.cy} r={M.r * ring} />
					</clipPath>
				</defs>
				{/* axes */}
				<g opacity={axes}>
					<line x1={G.x0} y1={G.y0} x2={lerp(G.x0, G.x1 + 24, axes)} y2={G.y0} stroke={C.ink} strokeWidth={2} />
					<line x1={G.x0} y1={G.y0} x2={G.x0} y2={lerp(G.y0, G.y1 - 24, axes)} stroke={C.ink} strokeWidth={2} />
					{[0, 2, 4, 6, 8, 10].map((r) => (
						<g key={r}>
							<line x1={sx(r)} y1={G.y0} x2={sx(r)} y2={G.y0 + 10} stroke={C.ink} strokeWidth={1.5} />
							<text {...mono} x={sx(r)} y={G.y0 + 36} textAnchor="middle">
								{r}
							</text>
						</g>
					))}
					{[1000, 2000, 3000, 4000].map((v) => (
						<g key={v}>
							<line x1={G.x0 - 10} y1={sy(v)} x2={G.x0} y2={sy(v)} stroke={C.ink} strokeWidth={1.5} />
							<text {...mono} x={G.x0 - 18} y={sy(v) + 6} textAnchor="end">
								{v}
							</text>
						</g>
					))}
					<text {...mono} x={G.x1 + 34} y={G.y0 + 7} fill={C.graphite}>
						r (cm)
					</text>
					<text {...mono} x={G.x0 - 18} y={G.y1 - 40} textAnchor="middle" fill={C.graphite}>
						V (cm³)
					</text>
				</g>
				{/* curve, tangent, point */}
				{curve > 0 ? <path d={path(volume, sx, sy, 0, 10 * curve)} stroke={C.ink} strokeWidth={2.7} fill="none" /> : null}
				{curve >= 1 ? (
					<text fontFamily={FONT.sans} fontWeight={600} fontSize={21} letterSpacing={1.4} x={sx(10) + 14} y={sy(volume(10)) + 7} fill={C.ink}>
						V(r)
					</text>
				) : null}
				{tan > 0 ? (
					<>
						<path d={path(L, sx, sy, R0 - (R0 - 5.4) * tan, R0 + 2 * tan)} stroke={C.graphite} strokeWidth={1.7} fill="none" />
						<line x1={P[0]} y1={P[1]} x2={P[0]} y2={lerp(P[1], G.y0, tan)} stroke={C.graphite} strokeWidth={1} strokeDasharray="5 5" />
						<circle cx={P[0]} cy={P[1]} r={6} fill={C.ink} />
						<circle cx={P[0]} cy={P[1]} r={11} fill="none" stroke={C.ink} strokeWidth={1.5} />
					</>
				) : null}
				{tan >= 1 ? (
					<text fontFamily={FONT.sans} fontWeight={600} fontSize={21} letterSpacing={1.4} x={sx(10) + 14} y={sy(L(10)) + 7} fill={C.graphite}>
						L(r)
					</text>
				) : null}
				<Label at={[sx(9.3), sy(volume(9.3))]} to={[1790, 640]} align="right" name="Concave up" spec="V″(r) = 8πr > 0" reveal={lin(t, T.concave, 1.1)} />

				{/* the magnifier */}
				{ring > 0 ? (
					<>
						<line x1={anchor[0]} y1={anchor[1]} x2={ringEdge[0]} y2={ringEdge[1]} stroke={C.ink} strokeWidth={1.5} strokeDasharray="7 6" />
						<g clipPath="url(#lens)">
							<rect x={M.cx - M.r} y={M.cy - M.r} width={2 * M.r} height={2 * M.r} fill={C.paper} />
							{u > 0.5 ? <path d={gapPath} fill="url(#gapHatch)" opacity={gapOn} /> : null}
							<path d={path(L, mx, my, rc - span, rc + span)} stroke={C.graphite} strokeWidth={1.7} fill="none" />
							<path d={path(volume, mx, my, rc - span, rc + span)} stroke={C.ink} strokeWidth={2.7} fill="none" />
							{/* the dr / dV triangle (×60) */}
							<line x1={mx(R0)} y1={my(V0)} x2={lerp(mx(R0), mx(R1), drGrow)} y2={my(V0)} stroke={C.accent} strokeWidth={3} />
							{dvGrow > 0 ? <line x1={mx(R1)} y1={my(V0)} x2={mx(R1)} y2={lerp(my(V0), my(L(R1)), dvGrow)} stroke={C.accent} strokeWidth={3} /> : null}
							<circle cx={mx(R0)} cy={my(V0)} r={6} fill={C.ink} />
							{drGrow >= 1 ? (
								<text {...accText} x={(mx(R0) + mx(R1)) / 2} y={my(V0) + 32} textAnchor="middle">
									dr = {fmt(DR)}
								</text>
							) : null}
							{dvGrow >= 1 ? (
								<>
									<text {...accText} x={mx(R1) + 14} y={(my(V0) + my(L(R1))) / 2 - 4}>
										dV
									</text>
									<text {...accText} x={mx(R1) + 14} y={(my(V0) + my(L(R1))) / 2 + 24}>
										≈ {fmt(dV)}
									</text>
								</>
							) : null}
							{/* ×5000 at r = 8.04: L on the tangent, V on the curve, the gap between */}
							{u > 0.98 ? (
								<g opacity={gapOn}>
									<line x1={mx(R1)} y1={my(L(R1))} x2={mx(R1)} y2={my(V1)} stroke={C.ink} strokeWidth={1.5} />
									<circle cx={mx(R1)} cy={my(L(R1))} r={5} fill={C.graphite} />
									<circle cx={mx(R1)} cy={my(V1)} r={5} fill={C.ink} />
									<text {...mono} x={mx(R1) + 12} y={my(V1) + 2}>
										V = {fmt(V1)}
									</text>
									<text {...mono} x={mx(R1) + 12} y={my(L(R1)) + 18} fill={C.graphite}>
										L = {fmt(L(R1))}
									</text>
								</g>
							) : null}
						</g>
						<circle cx={M.cx} cy={M.cy} r={M.r * ring} fill="none" stroke={C.ink} strokeWidth={2.7} />
						{ring >= 1 ? (
							<g transform={`translate(${M.cx - M.r * 0.98} ${M.cy + M.r * 0.9})`}>
								<rect x={-6} y={-22} width={String(Math.round(z)).length * 12 + 26} height={30} fill={C.paper} stroke={C.ink} strokeWidth={1.5} />
								<text x={0} y={0} fontFamily={FONT.mono} fontWeight={500} fontSize={19} fill={C.ink}>
									×{Math.round(z / (z > 200 ? 100 : 1)) * (z > 200 ? 100 : 1)}
								</text>
							</g>
						) : null}
						{u > 0.98 ? (
							<Label at={[mx(R1) - 40, (my(L(R1)) + my(V1)) / 2 + 30]} to={[1124, 652]} name={late ? 'The error' : 'The gap'} spec={`ΔV − dV ≈ ${fmt(ERROR)} cm³`} reveal={lin(t, late ? T.error : T.gap + 2.8, 1)} />
						) : null}
					</>
				) : null}
				{!late ? (
					<>
						{under(1, T.orig, 'original volume')}
						{under(3, T.slope, 'slope')}
						{under(4, T.change, 'change in r')}
					</>
				) : null}
			</svg>
			{!late ? (
				<>
					{/* "that number" carried over from the paint sheet, until V(r) takes its place */}
					<div style={{opacity: ramp(t, beat('graph').start + 0.2, 0.5) * (1 - ramp(t, T.curve - 0.5, 0.4))}}>
						<Tex id="dvValue" em={46} x={96} y={112} />
					</div>
					<div style={{opacity: 1 - lin(t, T.add - 0.6, 0.5)}}>
						<Tex id="volume" em={52} x={96} y={112} reveal={lin(t, T.curve, 1.6)} />
					</div>
					<Tex id="linAt" em={42} x={96} y={112} reveal={lin(t, T.add, 5)} />
					{pieces.map((pc, k) => (
						<Tex key={pc.id} id={pc.id} em={50} x={pc.x} y={232} reveal={lin(t, T.formula + k * 0.35, 0.4)} />
					))}
					<Tex id="exact1" em={46} x={96} y={392} reveal={lin(t, T.radii, 2.6)} />
					<Tex id="exact2" em={46} x={126} y={468} reveal={lin(t, T.subtract, 3.8)} />
					<Tex id="gap" em={46} x={96} y={580} reveal={lin(t, T.gap, 2.6)} />
				</>
			) : (
				<>
					<Tex id="second" em={56} x={96} y={150} reveal={lin(t, T.second, 2.4)} />
					<div style={{position: 'absolute', left: 96, top: 250, width: 820, fontFamily: FONT.sans, fontWeight: 500, fontSize: 30, lineHeight: 1.3, color: C.ink, opacity: ramp(t, T.below, 0.5)}}>
						The curve bends up and away from its tangent, so the tangent always runs just below it.
					</div>
					<Tex id="gap" em={46} x={96} y={420} reveal={lin(t, T.error, 1.8)} />
				</>
			)}
		</AbsoluteFill>
	);
};
