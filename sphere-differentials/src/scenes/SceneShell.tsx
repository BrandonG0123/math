// Beat 4 (0:39–1:05): a section sweeps through the print; the intended sphere slides out of it,
// leaving the hollow shell (accent wall, 0.4 mm). A magnifier reads the wall's thickness; its
// volume is the extra filament.
import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill} from 'remotion';
import {CutawayCanvas} from '../components/CutawayCanvas';
import {Label, Paper} from '../components/Drafting';
import {Cutaway, projector} from '../engine/cutaway';
import {DR_MM, LAYER_MM, R1_MM, R_MM, innerSphere, sphere} from '../engine/models';
import {C, FONT, FPS, H, W} from '../style/tokens';
import {DR, R0, R1, fmt} from '../math/model';
import {beat} from '../timeline/beats';
import {Heading, cue, ease, lerp, lin, ramp, useT, writeTime} from './kit';

const CY = R1_MM; // centre height
const OUT_X = -205; // where the intended sphere ends up
const T = {
	start: beat('shell').start,
	sweep: cue('look at the thin shell'),
	take: cue('take this sphere'),
	left: cue('what would be left'),
	thin: cue('really, really thin shell'),
	shell: cue('thin shell that makes up', 0.4),
	volume: cue('volume of that shell'),
	filament: cue('how much extra filament i used'),
};

const coreX = (t: number) => OUT_X * ease((t - T.take) / 2.8);
const camAt = (t: number) => {
	const u = ease((t - T.take) / 2.8);
	const cam = new THREE.PerspectiveCamera(30, W / H, 10, 6000);
	cam.position.set(lerp(150, 40, u), 250, 600);
	cam.lookAt(lerp(-20, -62, u), CY - 10, 0);
	cam.updateMatrixWorld();
	return cam;
};
const sweepZ = (t: number) => lerp(R1_MM + 2, 0, ease((t - T.sweep) / 1.4));

const build = (cut: Cutaway) => {
	const plane = new THREE.Plane(new THREE.Vector3(0, 0, -1), R1_MM + 2);
	const clip = [plane];
	const core = cut.add(sphere(R_MM), {base: C.grey1, id: 3, layers: LAYER_MM, cut: 'hatch'}, clip);
	const outer = cut.add(sphere(R1_MM), {base: C.grey1, id: 4, layers: LAYER_MM, cut: 'accent'}, clip);
	const inner = cut.add(innerSphere(R_MM), {base: C.grey2, id: 5, cut: 'accent'}, clip);
	outer.position.set(0, CY, 0);
	inner.position.set(0, CY, 0);
	return (frame: number) => {
		const t = frame / FPS;
		plane.constant = sweepZ(t);
		const x = coreX(t);
		core.position.set(x, CY, 0);
		inner.visible = x < -2; // coincident with the core until it moves
		return camAt(t);
	};
};

const MAG = {cx: 1640, cy: 400, r: 190};
const MAG_MM = 3.2;
const magCam = () => {
	const h = MAG_MM / 2;
	const cam = new THREE.OrthographicCamera(-h, h, h, -h, 1, 2000);
	const x = R_MM + DR_MM / 2;
	cam.position.set(x, CY, 400);
	cam.lookAt(x, CY, 0);
	cam.updateMatrixWorld();
	return cam;
};
const buildMag = (cut: Cutaway) => {
	const clip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];
	cut.add(sphere(R1_MM), {base: C.grey1, id: 4, cut: 'accent'}, clip).position.set(0, CY, 0);
	cut.add(innerSphere(R_MM), {base: C.grey2, id: 5, cut: 'accent'}, clip).position.set(0, CY, 0);
	const cam = magCam();
	return () => cam;
};

export const SceneShell: React.FC = () => {
	const t = useT();
	const cam = camAt(t);
	const p = projector(cam, {x: 0, y: 0, w: W, h: H});
	const d = 2 * MAG.r;
	const m = projector(magCam(), {x: MAG.cx - MAG.r, y: MAG.cy - MAG.r, w: d, h: d});
	const ring = ease((t - T.thin) / 0.6);
	const rim = p([R_MM + DR_MM / 2, CY, 0]);
	const a0 = p([R_MM, CY, 0]);
	const a1 = p([R_MM - 10, CY, 0]);
	const zoom = Math.round(d / MAG_MM / (Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) / 10));
	const dx = rim[0] - MAG.cx;
	const dy = rim[1] - MAG.cy;
	const dl = Math.hypot(dx, dy) || 1;
	const ringEdge = [MAG.cx + (dx / dl) * MAG.r, MAG.cy + (dy / dl) * MAG.r];
	const xc = coreX(t);
	const wallTop = m([R1_MM, CY + 0.9, 0]);
	const wallIn = m([R_MM, CY + 0.9, 0]);

	return (
		<AbsoluteFill>
			<Paper />
			<CutawayCanvas width={W} height={H} build={build} style={{position: 'absolute', inset: 0}} />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<Label
					at={p([xc + R_MM * 0.3, CY - R_MM * 0.5, 0])}
					to={[p([xc, CY, 0])[0] + 120, p([xc, CY - R_MM, 0])[1] + 70]}
					name="Intended sphere"
					spec={`r = ${fmt(R0)} cm`}
					reveal={lin(t, T.take + 2.2, 1)}
				/>
				<Label
					at={p([-R1_MM * 0.5, CY + R1_MM * 0.62, -R1_MM * 0.6])}
					to={[p([0, CY, 0])[0] - 40, p([0, CY + R1_MM, 0])[1] - 70]}
					align="right"
					name="The shell"
					spec={`${fmt(R1)} cm outside, ${fmt(R0)} cm inside`}
					accent
					reveal={lin(t, T.shell, 1.2)}
				/>
			</svg>
			{ring > 0 ? (
				<>
					<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
						<line x1={rim[0]} y1={rim[1]} x2={lerp(rim[0], ringEdge[0], ring)} y2={lerp(rim[1], ringEdge[1], ring)} stroke={C.ink} strokeWidth={1.5} strokeDasharray="7 6" />
						<circle cx={rim[0]} cy={rim[1]} r={8} fill="none" stroke={C.ink} strokeWidth={1.5} />
					</svg>
					<div style={{position: 'absolute', left: MAG.cx - MAG.r, top: MAG.cy - MAG.r, width: d, height: d, clipPath: `circle(${MAG.r * ring}px at 50% 50%)`, background: C.paper}}>
						<CutawayCanvas width={d} height={d} build={buildMag} />
					</div>
					<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
						<circle cx={MAG.cx} cy={MAG.cy} r={MAG.r * ring} fill="none" stroke={C.ink} strokeWidth={2.7} />
						{ring >= 1 ? (
							<>
								<g transform={`translate(${MAG.cx + MAG.r * 0.6} ${MAG.cy + MAG.r * 0.86})`}>
									<rect x={-6} y={-22} width={52} height={30} fill={C.paper} stroke={C.ink} strokeWidth={1.5} />
									<text fontFamily={FONT.mono} fontWeight={500} fontSize={19} fill={C.ink}>
										×{zoom}
									</text>
								</g>
								<g opacity={ramp(t, T.thin + 0.6, 0.4)}>
									<line x1={wallIn[0] - 40} y1={wallIn[1]} x2={wallIn[0]} y2={wallIn[1]} stroke={C.ink} strokeWidth={1.5} />
									<path d={`M${wallIn[0]} ${wallIn[1]}l-12 -4.5v9z`} fill={C.ink} />
									<line x1={wallTop[0] + 40} y1={wallTop[1]} x2={wallTop[0]} y2={wallTop[1]} stroke={C.ink} strokeWidth={1.5} />
									<path d={`M${wallTop[0]} ${wallTop[1]}l12 -4.5v9z`} fill={C.ink} />
									<rect x={wallTop[0] + 46} y={wallTop[1] - 15} width={92} height={28} fill={C.paper} />
									<text x={wallTop[0] + 50} y={wallTop[1] + 7} fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={C.accent}>
										{fmt(DR, 2)} cm
									</text>
								</g>
							</>
						) : null}
					</svg>
				</>
			) : null}
			<Heading x={96} y={88} size={54} reveal={lin(t, T.volume, writeTime(19))}>
				VOLUME OF THE SHELL
			</Heading>
			<Heading x={96} y={152} size={54} reveal={lin(t, T.filament, writeTime(17))}>
				= <span style={{color: C.accent}}>EXTRA FILAMENT</span>
			</Heading>
		</AbsoluteFill>
	);
};
