// Style frame 3 (signature): the hat-box unroll. The extra layer has been carried out to
// the cylinder around the sphere (every area kept) and is unrolling into a flat sheet
// 16π cm × 16 cm, 0.04 cm thick, behind the intended sphere.
import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill} from 'remotion';
import {CutawayCanvas} from '../components/CutawayCanvas';
import {Label, Paper, Subtitle} from '../components/Drafting';
import {Tex, TexStyle} from '../components/Tex';
import {Cutaway, projector} from '../engine/cutaway';
import {CENTER, LAYER_MM, R_MM, developGeometry, sphere, updateDevelop} from '../engine/models';
import {C, FONT, H, W} from '../style/tokens';
import {DR, SHEET_AREA, SHEET_LENGTH, fmt} from '../math/model';

const UNROLL = 0.72;
const PHI0 = -Math.PI / 2; // the line that stays put faces away from the camera

const camera = () => {
	const cam = new THREE.PerspectiveCamera(30, W / H, 10, 8000);
	cam.position.set(330, 450, 740);
	cam.lookAt(-185, 62, -120);
	cam.updateMatrixWorld();
	return cam;
};

/** A point on the developing sheet at height z (mm from the centre) and angle ψ from the fixed line. */
const sheetPoint = (psi: number, z: number): [number, number, number] => {
	const R = R_MM;
	const k = (1 - UNROLL) / R;
	const s = R * psi;
	const a = Math.sin(k * s) / k;
	const b = (1 - Math.cos(k * s)) / k;
	const P0 = [R * Math.cos(PHI0), R * Math.sin(PHI0)];
	const T = [-Math.sin(PHI0), Math.cos(PHI0)];
	const N = [-Math.cos(PHI0), -Math.sin(PHI0)];
	return [CENTER[0] + P0[0] + T[0] * a + N[0] * b, CENTER[1] + z, CENTER[2] + P0[1] + T[1] * a + N[1] * b];
};

const build = (cut: Cutaway) => {
	const core = cut.add(sphere(R_MM), {base: C.grey1, id: 3, layers: LAYER_MM});
	core.position.set(...CENTER);
	const g = developGeometry();
	updateDevelop(g, {project: 1, unroll: UNROLL, phi0: PHI0, R: R_MM});
	const sheet = cut.add(g, {base: C.grey1, id: 5, layers: LAYER_MM, cut: 'sheet', accent: 1});
	sheet.position.set(...CENTER);
	const cam = camera();
	return () => cam;
};

export const FrameUnroll: React.FC = () => {
	const p = projector(camera(), {x: 0, y: 0, w: W, h: H});
	const R = R_MM;
	// the top edge of the sheet, as a dimension that follows the curl
	const top = Array.from({length: 121}, (_, i) => -Math.PI + (2 * Math.PI * i) / 120).map((psi) => p(sheetPoint(psi, R)));
	const off = top.map(([x, y]) => [x, y - 30] as const);
	const d = off.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
	const mid = off[60];
	const wing = p(sheetPoint(-2.35, R * 0.2));
	const thick = p(sheetPoint(2.0, -R * 0.72));
	const ball = p([CENTER[0] - R * 0.55, CENTER[1] - R * 0.5, CENTER[2] + R * 0.67]);
	const right = [p(sheetPoint(Math.PI, -R)), p(sheetPoint(Math.PI, R))] as const;
	const arrowAt = (i: number, j: number) => {
		const [x, y] = off[i];
		const [x2, y2] = off[j];
		const l = Math.hypot(x - x2, y - y2) || 1;
		const ux = (x - x2) / l;
		const uy = (y - y2) / l;
		return `M${x} ${y}L${x - ux * 11 - uy * 3.6} ${y - uy * 11 + ux * 3.6}L${x - ux * 11 + uy * 3.6} ${y - uy * 11 - ux * 3.6}Z`;
	};
	return (
		<AbsoluteFill>
			<TexStyle />
			<Paper />
			<CutawayCanvas width={W} height={H} build={build} style={{position: 'absolute', inset: 0}} />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				{/* length: 16π cm along the curling top edge */}
				<line x1={top[0][0]} y1={top[0][1] - 4} x2={off[0][0]} y2={off[0][1] - 8} stroke={C.graphite} strokeWidth={1} />
				<line x1={top[120][0]} y1={top[120][1] - 4} x2={off[120][0]} y2={off[120][1] - 8} stroke={C.graphite} strokeWidth={1} />
				<path d={d} fill="none" stroke={C.accent} strokeWidth={1.5} />
				<path d={arrowAt(0, 3)} fill={C.accent} />
				<path d={arrowAt(120, 117)} fill={C.accent} />
				<g transform={`translate(${mid[0]} ${mid[1] - 22})`}>
					<rect x={-128} y={-17} width={256} height={30} fill={C.paper} />
					<text textAnchor="middle" y={7} fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={C.accent}>
						16π ≈ {fmt(SHEET_LENGTH)} cm
					</text>
				</g>
				{/* height: 16 cm on the free edge */}
				<line x1={right[0][0] + 30} y1={right[0][1]} x2={right[1][0] + 30} y2={right[1][1]} stroke={C.accent} strokeWidth={1.5} />
				<line x1={right[0][0] + 6} y1={right[0][1]} x2={right[0][0] + 38} y2={right[0][1]} stroke={C.graphite} strokeWidth={1} />
				<line x1={right[1][0] + 6} y1={right[1][1]} x2={right[1][0] + 38} y2={right[1][1]} stroke={C.graphite} strokeWidth={1} />
				<g transform={`translate(${(right[0][0] + right[1][0]) / 2 + 52} ${(right[0][1] + right[1][1]) / 2})`}>
					<text y={7} fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={C.accent}>16 cm</text>
				</g>
				<Label at={wing} to={[wing[0] - 150, wing[1] - 150]} name="Same area as the sphere" spec={`4πr² = 256π ≈ ${fmt(SHEET_AREA)} cm²`} accent align="right" />
				<Label at={thick} to={[thick[0] - 80, thick[1] + 88]} align="right" name="Thickness" spec={`dr = ${fmt(DR)} cm`} accent />
				<Label at={ball} to={[ball[0] - 150, ball[1] + 80]} name="Intended sphere" spec="r = 8.00 cm" align="right" />
			</svg>
			<Tex id="shell" em={64} x={96} y={96} />
			<Tex id="sheet" em={50} x={96} y={200} />
			<Subtitle text="So, dV is going to equal 4πr² times dr." />
		</AbsoluteFill>
	);
};
