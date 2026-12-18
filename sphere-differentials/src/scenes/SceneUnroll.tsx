// Beats 7–9 (1:38–2:31): the ball takes a coat of paint (the extra layer, accent). To price the
// paint, the coat goes out to the cylinder around the ball, keeping every area (Archimedes), and
// unrolls into a sheet 16π × 16 cm, dr thick. dV = 4πr²·dr, then the numbers go in.
import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill} from 'remotion';
import {CutawayCanvas} from '../components/CutawayCanvas';
import {Label, Paper} from '../components/Drafting';
import {Tex, TexStyle} from '../components/Tex';
import {Cutaway, projector} from '../engine/cutaway';
import {CENTER, LAYER_MM, R_MM, developGeometry, sphere, updateDevelop} from '../engine/models';
import {C, FONT, FPS, H, W} from '../style/tokens';
import {DR, SHEET_AREA, SHEET_LENGTH, fmt} from '../math/model';
import {beat} from '../timeline/beats';
import {cue, ease, lerp, lin, ramp, useT} from './kit';

const UNROLL_END = 0.72;
const PHI0 = -Math.PI / 2;
const LIFT = 1.6; // mm: the coat sits visibly outside the ball before it opens
const T = {
	paint: cue('using a painted basketball'),
	coat: cue('paint coat on the basketball'),
	estimate: cue('estimate how much paint'),
	project: cue('by multiplying the surface area'),
	unroll: cue('by the thickness of the paint', -0.4),
	shell: cue("that's exactly what we're going to do"),
	diff: beat('differential').start,
	dr: cue('thickness of the shell'),
	equal: cue('so dv is going to equal'),
	plug: cue('we plug in'),
	get: cue('we get 10.24'),
};

const state = (t: number) => ({
	paint: ease((t - T.paint) / 1.8),
	project: ease((t - T.project) / 1.6),
	unroll: UNROLL_END * ease((t - T.unroll) / 2.4),
	cam: ease((t - T.project + 0.4) / 3.6),
});

const camAt = (t: number) => {
	const u = state(t).cam;
	const cam = new THREE.PerspectiveCamera(30, W / H, 10, 8000);
	cam.position.set(lerp(170, 330, u), lerp(330, 450, u), lerp(560, 740, u));
	cam.lookAt(lerp(-70, -185, u), lerp(76, 62, u), lerp(0, -120, u));
	cam.updateMatrixWorld();
	return cam;
};

/** A point on the developing sheet at height z (mm from the centre) and angle ψ from the fixed line. */
const sheetPoint = (u: number, psi: number, z: number): [number, number, number] => {
	const R = R_MM;
	const k = Math.max((1 - u) / R, 1e-9);
	const s = R * psi;
	const a = Math.sin(k * s) / k;
	const b = (1 - Math.cos(k * s)) / k;
	const P0 = [R * Math.cos(PHI0), R * Math.sin(PHI0)];
	const Tg = [-Math.sin(PHI0), Math.cos(PHI0)];
	const N = [-Math.cos(PHI0), -Math.sin(PHI0)];
	return [CENTER[0] + P0[0] + Tg[0] * a + N[0] * b, CENTER[1] + z, CENTER[2] + P0[1] + Tg[1] * a + N[1] * b];
};

const build = (cut: Cutaway) => {
	cut.add(sphere(R_MM), {base: C.grey1, id: 3, layers: LAYER_MM}).position.set(...CENTER);
	const g = developGeometry();
	const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
	const sheet = cut.add(g, {base: C.grey1, id: 5, layers: LAYER_MM, cut: 'sheet', accent: 1}, [plane]);
	sheet.position.set(...CENTER);
	let last = '';
	return (frame: number) => {
		const t = frame / FPS;
		const s = state(t);
		// paint goes on from the top of the ball down
		const h = lerp(CENTER[1] + R_MM + 3, CENTER[1] - R_MM - 3, s.paint);
		plane.constant = -h;
		sheet.visible = s.paint > 0;
		// the coat sits just outside the ball (scaled about its centre, so the poles stay closed)
		sheet.scale.setScalar(1 + (LIFT / R_MM) * (1 - s.project));
		const key = `${s.project.toFixed(4)}|${s.unroll.toFixed(4)}`;
		if (key !== last) {
			updateDevelop(g, {project: s.project, unroll: s.unroll, phi0: PHI0, R: R_MM});
			last = key;
		}
		return camAt(t);
	};
};

const EQX = 96;

export const SceneUnroll: React.FC = () => {
	const t = useT();
	const cam = camAt(t);
	const p = projector(cam, {x: 0, y: 0, w: W, h: H});
	const s = state(t);
	const R = R_MM;
	const opened = s.unroll >= UNROLL_END - 1e-3;
	const dims = ramp(t, T.shell, 0.8);

	// the curling top edge, dimensioned along its length
	const top = Array.from({length: 121}, (_, i) => -Math.PI + (2 * Math.PI * i) / 120).map((psi) => p(sheetPoint(s.unroll, psi, R)));
	const off = top.map(([x, y]) => [x, y - 30] as const);
	const nDraw = Math.round(120 * dims);
	const d = off.slice(0, nDraw + 1).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
	const mid = off[60];
	const arrowAt = (i: number, j: number) => {
		const [x, y] = off[i];
		const [x2, y2] = off[j];
		const l = Math.hypot(x - x2, y - y2) || 1;
		const ux = (x - x2) / l;
		const uy = (y - y2) / l;
		return `M${x} ${y}L${x - ux * 11 - uy * 3.6} ${y - uy * 11 + ux * 3.6}L${x - ux * 11 + uy * 3.6} ${y - uy * 11 - ux * 3.6}Z`;
	};
	const right = [p(sheetPoint(s.unroll, Math.PI, -R)), p(sheetPoint(s.unroll, Math.PI, R))] as const;
	const wing = p(sheetPoint(s.unroll, -2.35, R * 0.2));
	const thick = p(sheetPoint(s.unroll, 2.0, -R * 0.72));
	const coatAt = p([CENTER[0] + R * 0.5, CENTER[1] + R * 0.68, CENTER[2] + R * 0.54]);

	const paintOut = 1 - lin(t, T.diff, 0.5);
	return (
		<AbsoluteFill>
			<TexStyle />
			<Paper />
			<CutawayCanvas width={W} height={H} build={build} style={{position: 'absolute', inset: 0}} />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				{s.project <= 0 ? (
					<Label at={coatAt} to={[coatAt[0] + 170, coatAt[1] - 130]} name="Paint coat" spec="very thin" accent reveal={lin(t, T.coat, 1.1)} />
				) : null}
				{opened && dims > 0 ? (
					<g>
						<line x1={top[0][0]} y1={top[0][1] - 4} x2={off[0][0]} y2={off[0][1] - 8} stroke={C.graphite} strokeWidth={1} />
						<line x1={top[120][0]} y1={top[120][1] - 4} x2={off[120][0]} y2={off[120][1] - 8} stroke={C.graphite} strokeWidth={1} />
						<path d={d} fill="none" stroke={C.accent} strokeWidth={1.5} />
						{dims >= 1 ? (
							<>
								<path d={arrowAt(0, 3)} fill={C.accent} />
								<path d={arrowAt(120, 117)} fill={C.accent} />
								<g transform={`translate(${mid[0]} ${mid[1] - 22})`}>
									<rect x={-128} y={-17} width={256} height={30} fill={C.paper} />
									<text textAnchor="middle" y={7} fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={C.accent}>
										16π ≈ {fmt(SHEET_LENGTH)} cm
									</text>
								</g>
								<line x1={right[0][0] + 30} y1={right[0][1]} x2={right[1][0] + 30} y2={right[1][1]} stroke={C.accent} strokeWidth={1.5} />
								<line x1={right[0][0] + 6} y1={right[0][1]} x2={right[0][0] + 38} y2={right[0][1]} stroke={C.graphite} strokeWidth={1} />
								<line x1={right[1][0] + 6} y1={right[1][1]} x2={right[1][0] + 38} y2={right[1][1]} stroke={C.graphite} strokeWidth={1} />
								<text x={(right[0][0] + right[1][0]) / 2 + 52} y={(right[0][1] + right[1][1]) / 2 + 7} fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={C.accent}>
									16 cm
								</text>
							</>
						) : null}
					</g>
				) : null}
				{opened ? (
					<>
						<Label at={wing} to={[wing[0] - 150, wing[1] - 150]} name="Same area as the sphere" spec={`4πr² = 256π ≈ ${fmt(SHEET_AREA)} cm²`} accent align="right" reveal={lin(t, T.shell + 0.6, 1.4)} />
						<Label at={thick} to={[thick[0] - 80, thick[1] + 88]} align="right" name="Thickness" spec={`dr = ${fmt(DR)} cm`} accent reveal={lin(t, T.dr, 1.2)} />
					</>
				) : null}
			</svg>
			<div style={{opacity: paintOut}}>
				<Tex id="paint" em={56} x={EQX} y={96} reveal={lin(t, T.estimate, 5.2)} />
			</div>
			<Tex id="shell" em={64} x={EQX} y={96} reveal={lin(t, T.equal, 6.2)} />
			<Tex id="plug1" em={54} x={EQX} y={200} reveal={lin(t, T.plug, 3.8)} />
			<Tex id="plug2" em={54} x={EQX + 40} y={286} reveal={lin(t, T.get, 4.2)} />
		</AbsoluteFill>
	);
};
