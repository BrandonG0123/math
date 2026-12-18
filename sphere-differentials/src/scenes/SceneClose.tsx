// Beat 17 (4:10–end): locked top-down over the bed. The print's layers read as rings; beside it the
// title block fills in every measured number as the narration names them.
import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill} from 'remotion';
import {CutawayCanvas} from '../components/CutawayCanvas';
import {DimLine, Paper} from '../components/Drafting';
import {Cutaway, projector} from '../engine/cutaway';
import {CENTER, LAYER_MM, R1_MM, bed, sphere, supportCollar} from '../engine/models';
import {C, FONT, H, W} from '../style/tokens';
import {DR, ERROR, ERROR_PCT, R0, R1, dV, deltaV, fmt} from '../math/model';
import {beat} from '../timeline/beats';
import {cue, lin, ramp, useT} from './kit';

const T = {
	start: beat('close').start,
	apart: cue('barely tell the two spheres apart'),
	dr: cue('that extra 4 tenths'),
	cost: cue('it cost me over'),
	know: cue('now we know'),
};

const camera = () => {
	const cam = new THREE.PerspectiveCamera(30, W / H, 10, 6000);
	cam.up.set(0, 0, -1);
	cam.position.set(135, 760, 30);
	cam.lookAt(135, 0, 0);
	cam.updateMatrixWorld();
	return cam;
};
const build = (cut: Cutaway) => {
	cut.add(bed(), {base: C.grey2, id: 1});
	cut.add(supportCollar(), {base: C.grey3, id: 2});
	cut.add(sphere(R1_MM), {base: C.grey1, id: 3, layers: LAYER_MM}).position.set(...CENTER);
	const cam = camera();
	return () => cam;
};

type Row = {k: string; sym?: string; v: string; note: string; t0: number; color?: string};

export const SceneClose: React.FC = () => {
	const t = useT();
	const p = projector(camera(), {x: 0, y: 0, w: W, h: H});
	const c = p([0, R1_MM, 0]);
	const e = p([R1_MM, R1_MM, 0]);
	const rows: Row[] = [
		{k: 'Intended radius', v: `${fmt(R0)} cm`, note: '', t0: T.apart},
		{k: 'Printed radius', v: `${fmt(R1)} cm`, note: '', t0: T.apart + 0.5},
		{k: 'Extra layer', sym: 'dr', v: `${fmt(DR)} cm`, note: `${fmt(DR * 10, 1)} mm`, t0: T.dr, color: C.accent},
		{k: 'Estimate', sym: 'dV', v: `${fmt(dV)} cm³`, note: 'from the tangent', t0: T.cost, color: C.accent},
		{k: 'Actual', sym: 'ΔV', v: `${fmt(deltaV)} cm³`, note: 'from the volumes', t0: T.cost + 0.8},
		{k: 'Error', v: `${fmt(ERROR)} cm³`, note: `${fmt(ERROR_PCT, 1)}% low`, t0: T.cost + 1.6, color: C.graphite},
	];
	const X0 = 1080;
	const X1 = 1824;
	const Y0 = 176;
	const RH = 74;
	const box = ramp(t, T.start + 0.3, 0.8);
	return (
		<AbsoluteFill>
			<Paper />
			<CutawayCanvas width={W} height={H} build={build} style={{position: 'absolute', inset: 0}} />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<path d={`M${c[0] - 10} ${c[1]}H${c[0] + 10}M${c[0]} ${c[1] - 10}V${c[1] + 10}`} stroke={C.graphite} strokeWidth={1.5} />
				<DimLine a={c} b={e} text={`r = ${fmt(R1)} cm`} accent textSide={-1} grow={ramp(t, T.apart, 0.6)} />
				{/* title block */}
				<g opacity={box}>
					<rect x={X0} y={Y0 - 92} width={X1 - X0} height={92 + RH * rows.length + 96} fill={C.paper} stroke={C.ink} strokeWidth={2.7} />
					<text x={X0 + 24} y={Y0 - 52} fontFamily={FONT.sans} fontWeight={700} fontSize={30} letterSpacing={1.4} fill={C.ink}>
						HOW MUCH EXTRA FILAMENT?
					</text>
					<text x={X0 + 24} y={Y0 - 22} fontFamily={FONT.mono} fontSize={16} fill={C.graphite}>
						solid sphere · PLA · 1:1
					</text>
					<line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke={C.ink} strokeWidth={1.7} />
					{rows.map((r, i) => {
						const y = Y0 + RH * i;
						const w = lin(t, r.t0, 0.9);
						return (
							<g key={r.k} opacity={w > 0 ? 1 : 0.0}>
								<line x1={X0} y1={y + RH} x2={X1} y2={y + RH} stroke={C.ink} strokeWidth={1} />
								<g style={{clipPath: `inset(-10px ${(1 - w) * 100}% -10px 0)`}}>
									<text x={X0 + 24} y={y + 46} fontFamily={FONT.sans} fontWeight={600} fontSize={22} letterSpacing={1.4} fill={r.color ?? C.ink}>
										{r.k.toUpperCase()}
										{r.sym ? (
											<tspan fontFamily={FONT.mono} fontWeight={500} letterSpacing={0} dx={12}>
												{r.sym}
											</tspan>
										) : null}
									</text>
									<text x={X0 + 470} y={y + 47} textAnchor="end" fontFamily={FONT.mono} fontWeight={500} fontSize={26} fill={r.color ?? C.ink}>
										{r.v}
									</text>
									<text x={X0 + 500} y={y + 46} fontFamily={FONT.mono} fontSize={17} fill={C.graphite}>
										{r.note}
									</text>
								</g>
							</g>
						);
					})}
					<g opacity={ramp(t, T.know, 0.6)}>
						<text x={X0 + 24} y={Y0 + RH * rows.length + 60} fontFamily={FONT.sans} fontWeight={700} fontSize={34} letterSpacing={1.4} fill={C.ink}>
							ANSWER: <tspan fill={C.accent}>≈ {fmt(deltaV, 1)} cm³</tspan> OF FILAMENT
						</text>
					</g>
				</g>
			</svg>
		</AbsoluteFill>
	);
};
