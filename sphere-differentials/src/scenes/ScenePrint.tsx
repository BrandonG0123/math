// Beats 1–2 (0:00–0:25): the printer finishing the sphere; "less than half a millimetre" opens a
// ×30 magnifier on the crown; the radius is dimensioned, 8.00, then re-lettered 8.04 in accent.
import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill} from 'remotion';
import {CutawayCanvas} from '../components/CutawayCanvas';
import {DimLine, Label, Paper} from '../components/Drafting';
import {Cutaway, projector} from '../engine/cutaway';
import {CENTER, CROWN_Y, DR_MM, LAYER_MM, R1_MM, R_MM, bed, hotEnd, sphere, supportCollar} from '../engine/models';
import {C, FONT, FPS, H, W} from '../style/tokens';
import {DR, R0, R1, fmt} from '../math/model';
import {beat} from '../timeline/beats';
import {Heading, cue, ease, lerp, lin, ramp, useT, writeTime} from './kit';

const TIP_Y = CROWN_Y + 0.05;
const T = {
	title: cue('how much extra filament'),
	settle: cue('did i use'),
	mag: cue('less than half'),
	r8: cue('an 8'),
	r804: cue('to 8.04', 0.2),
	end: beat('twoSpheres').start,
	titleOut: beat('radius').start,
};

const camAt = (t: number) => {
	const u = ease(t / T.mag); // the push ends as the magnifier opens, so its scale holds
	const cam = new THREE.PerspectiveCamera(30, W / H, 10, 6000);
	cam.position.set(lerp(372, 330, u), lerp(150, 132, u), lerp(530, 470, u));
	cam.lookAt(-95, 86, 0);
	cam.updateMatrixWorld();
	return cam;
};

const MAG = {cx: 650, cy: 452, r: 232};
const MAG_MM = 5.2;
const magCamera = () => {
	const half = MAG_MM / 2;
	const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 2000);
	cam.position.set(0, CROWN_Y + 0.35, 400);
	cam.lookAt(0, CROWN_Y + 0.35, 0);
	cam.updateMatrixWorld();
	return cam;
};

/** The nozzle traces the last tiny loop at the crown, then rests. */
const nozzle = (t: number) => {
	const k = 1 - ramp(t, T.settle, 0.8);
	const a = (2 * Math.PI * t) / 1.1;
	return [1.6 * Math.cos(a) * k, 1.6 * Math.sin(a) * k] as const;
};

const metal = ['#DCDCD8', '#EDEDEA', '#FBFBF9'];
const buildMain = (cut: Cutaway) => {
	cut.add(bed(), {base: C.grey2, id: 1});
	cut.add(supportCollar(), {base: C.grey3, id: 2});
	const s = cut.add(sphere(R1_MM), {base: C.grey1, id: 3, layers: LAYER_MM});
	s.position.set(...CENTER);
	const head = hotEnd(TIP_Y).map((p, i) => cut.add(p.geo, {base: metal[i % 3], id: 10 + i}));
	return (frame: number) => {
		const t = frame / FPS;
		const [x, z] = nozzle(t);
		head.forEach((m) => m.position.set(x, 0, z));
		return camAt(t);
	};
};

const buildMag = (cut: Cutaway) => {
	const clip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];
	const core = cut.add(sphere(R_MM), {base: C.grey1, id: 3, cut: 'hatch'}, clip);
	core.position.set(...CENTER);
	const shell = cut.add(sphere(R1_MM), {base: C.grey1, id: 4, cut: 'accent'}, clip);
	shell.position.set(...CENTER);
	hotEnd(TIP_Y)
		.slice(0, 2)
		.forEach((p, i) => cut.add(p.geo, {base: C.grey3, id: 10 + i, cut: 'hatch'}, clip));
	const cam = magCamera();
	return () => cam;
};

export const ScenePrint: React.FC = () => {
	const t = useT();
	const cam = camAt(t);
	const main = projector(cam, {x: 0, y: 0, w: W, h: H});
	const d = 2 * MAG.r;
	const mag = projector(magCamera(), {x: MAG.cx - MAG.r, y: MAG.cy - MAG.r, w: d, h: d});

	const ring = ease((t - T.mag) / 0.6);
	const crown = main([0, CROWN_Y, 0]);
	const a0 = main([0, CROWN_Y, 0]);
	const a1 = main([10, CROWN_Y, 0]);
	const zoom = Math.round(d / MAG_MM / (Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) / 10));

	const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
	const c = main(CENTER);
	const edge = main([CENTER[0] + right.x * R1_MM, CENTER[1] + right.y * R1_MM, CENTER[2] + right.z * R1_MM]);
	const printed = t >= T.r804;

	const yTop = CROWN_Y;
	const yIn = CROWN_Y - DR_MM;
	const xBand = 1.35;
	const bandIn = ramp(t, T.mag + 0.5, 0.5);
	const titleReveal = lin(t, T.title, writeTime(24)) * (1 - lin(t, T.titleOut, 0.4));

	// the connector from the crown to the ring
	const dx = crown[0] - MAG.cx;
	const dy = crown[1] - MAG.cy;
	const dl = Math.hypot(dx, dy) || 1;
	const ringEdge = [MAG.cx + (dx / dl) * MAG.r, MAG.cy + (dy / dl) * MAG.r];

	return (
		<AbsoluteFill>
			<Paper />
			<CutawayCanvas width={W} height={H} build={buildMain} style={{position: 'absolute', inset: 0}} />
			{ring > 0 ? (
				<>
					<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
						<line
							x1={crown[0]}
							y1={crown[1]}
							x2={lerp(crown[0], ringEdge[0], ring)}
							y2={lerp(crown[1], ringEdge[1], ring)}
							stroke={C.ink}
							strokeWidth={1.5}
							strokeDasharray="7 6"
						/>
						<circle cx={crown[0]} cy={crown[1]} r={9} fill="none" stroke={C.ink} strokeWidth={1.5} />
					</svg>
					<div
						style={{
							position: 'absolute',
							left: MAG.cx - MAG.r,
							top: MAG.cy - MAG.r,
							width: d,
							height: d,
							clipPath: `circle(${MAG.r * ring}px at 50% 50%)`,
							background: C.paper,
						}}
					>
						<CutawayCanvas width={d} height={d} build={buildMag} />
					</div>
					<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
						<circle cx={MAG.cx} cy={MAG.cy} r={MAG.r * ring} fill="none" stroke={C.ink} strokeWidth={2.7} />
						{ring >= 1 ? (
							<g transform={`translate(${MAG.cx + MAG.r * 0.66} ${MAG.cy + MAG.r * 0.82})`}>
								<rect x={-6} y={-22} width={52} height={30} fill={C.paper} stroke={C.ink} strokeWidth={1.5} />
								<text x={0} y={0} fontFamily={FONT.mono} fontWeight={500} fontSize={19} fill={C.ink}>
									×{zoom}
								</text>
							</g>
						) : null}
						{bandIn > 0
							? (() => {
									const tp = mag([xBand, yTop, 0]);
									const bp = mag([xBand, yIn, 0]);
									const head = (x: number, y: number, dir: 1 | -1) => `M${x} ${y}L${x - 5} ${y - dir * 13}L${x + 5} ${y - dir * 13}Z`;
									return (
										<g opacity={bandIn}>
											<line x1={tp[0]} y1={tp[1] - 46} x2={tp[0]} y2={tp[1]} stroke={C.ink} strokeWidth={1.5} />
											<path d={head(tp[0], tp[1], 1)} fill={C.ink} />
											<line x1={bp[0]} y1={bp[1] + 46} x2={bp[0]} y2={bp[1]} stroke={C.ink} strokeWidth={1.5} />
											<path d={head(bp[0], bp[1], -1)} fill={C.ink} />
											<rect x={bp[0] - 52} y={bp[1] + 50} width={104} height={30} fill={C.paper} />
											<text x={bp[0]} y={bp[1] + 72} textAnchor="middle" fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={C.accent}>
												{fmt(DR * 10, 1)} mm
											</text>
										</g>
									);
								})()
							: null}
						{bandIn > 0 ? (
							<DimLine a={mag([-DR_MM / 2, TIP_Y + 0.25, 0])} b={mag([DR_MM / 2, TIP_Y + 0.25, 0])} off={-34} text={`Ø ${fmt(DR * 10, 1)} mm`} grow={bandIn} />
						) : null}
						<Label
							at={mag([-1.5, yIn, 0])}
							to={[MAG.cx - MAG.r - 26, mag([0, yIn, 0])[1] + 62]}
							name="Intended surface"
							spec={`r = ${fmt(R0)} cm`}
							align="right"
							reveal={lin(t, T.r8 + 0.3, 1.0)}
						/>
						<Label
							at={mag([-1.9, yTop, 0])}
							to={[MAG.cx - MAG.r - 26, mag([0, yTop, 0])[1] - 60]}
							name="Printed surface"
							spec={`r = ${fmt(R1)} cm`}
							accent
							align="right"
							reveal={lin(t, T.r804 + 0.3, 1.0)}
						/>
					</svg>
				</>
			) : null}
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				{t > T.r8 ? (
					<>
						<path d={`M${c[0] - 10} ${c[1]}H${c[0] + 10}M${c[0]} ${c[1] - 10}V${c[1] + 10}`} stroke={C.graphite} strokeWidth={1.5} />
						<DimLine a={c} b={edge} text={`r = ${fmt(printed ? R1 : R0)} cm`} accent={printed} textSide={-1} grow={ramp(t, T.r8, 0.6)} />
					</>
				) : null}
			</svg>
			<Heading x={96} y={88} reveal={titleReveal}>
				HOW MUCH <span style={{color: C.accent}}>EXTRA</span>
				<br />
				FILAMENT?
			</Heading>
		</AbsoluteFill>
	);
};
