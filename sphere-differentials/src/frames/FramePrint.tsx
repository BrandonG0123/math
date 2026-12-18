// Style frame 1: the print. The nozzle at the crown of an 80.4 mm sphere; a magnifier
// cuts through the crown and shows the 0.4 mm of extra plastic against the nozzle bore.
import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill} from 'remotion';
import {CutawayCanvas} from '../components/CutawayCanvas';
import {DimLine, Label, MagnifierRing, Paper, Subtitle} from '../components/Drafting';
import {Cutaway, projector} from '../engine/cutaway';
import {CENTER, CROWN_Y, DR_MM, LAYER_MM, R1_MM, R_MM, bed, hotEnd, sphere, supportCollar} from '../engine/models';
import {C, FONT, H, W} from '../style/tokens';
import {DR, R0, R1, fmt} from '../math/model';

const TIP_Y = CROWN_Y + 0.05;

const mainCamera = () => {
	const cam = new THREE.PerspectiveCamera(30, W / H, 10, 6000);
	cam.position.set(330, 132, 470);
	cam.lookAt(-95, 86, 0);
	cam.updateMatrixWorld();
	return cam;
};

// Magnifier: an orthographic section through the crown, 5.2 mm across.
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

const metal = ['#DCDCD8', '#EDEDEA', '#FBFBF9'];
const buildMain = (cut: Cutaway) => {
	cut.add(bed(), {base: C.grey2, id: 1});
	cut.add(supportCollar(), {base: C.grey3, id: 2});
	const s = cut.add(sphere(R1_MM), {base: C.grey1, id: 3, layers: LAYER_MM});
	s.position.set(...CENTER);
	hotEnd(TIP_Y).forEach((p, i) => cut.add(p.geo, {base: metal[i % 3], id: 10 + i}));
	const cam = mainCamera();
	return () => cam;
};

const buildMag = (cut: Cutaway) => {
	const clip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)]; // keep z ≤ 0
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

export const FramePrint: React.FC = () => {
	const main = projector(mainCamera(), {x: 0, y: 0, w: W, h: H});
	const d = 2 * MAG.r;
	const mag = projector(magCamera(), {x: MAG.cx - MAG.r, y: MAG.cy - MAG.r, w: d, h: d});

	// scale of the magnifier relative to the main view, measured at the crown
	const a = main([0, CROWN_Y, 0]);
	const b = main([10, CROWN_Y, 0]);
	const mainPxPerMm = Math.hypot(b[0] - a[0], b[1] - a[1]) / 10;
	const magPxPerMm = d / MAG_MM;
	const zoom = Math.round(magPxPerMm / mainPxPerMm);

	// radius dimension: centre to the right silhouette
	const cam = mainCamera();
	const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
	const c = main(CENTER);
	const edge = main([CENTER[0] + right.x * R1_MM, CENTER[1] + right.y * R1_MM, CENTER[2] + right.z * R1_MM]);

	const yTop = CROWN_Y; // printed surface
	const yIn = CROWN_Y - DR_MM; // intended surface
	const xBand = 1.35;
	return (
		<AbsoluteFill>
			<Paper />
			<CutawayCanvas width={W} height={H} build={buildMain} style={{position: 'absolute', inset: 0}} />
			<div
				style={{
					position: 'absolute',
					left: MAG.cx - MAG.r,
					top: MAG.cy - MAG.r,
					width: d,
					height: d,
					borderRadius: '50%',
					overflow: 'hidden',
					background: C.paper,
				}}
			>
				<CutawayCanvas width={d} height={d} build={buildMag} />
			</div>
			<MagnifierRing center={[MAG.cx, MAG.cy]} r={MAG.r} from={main([0, CROWN_Y, 0])} scale={`×${zoom}`} />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				{/* centre mark and radius */}
				<path d={`M${c[0] - 10} ${c[1]}H${c[0] + 10}M${c[0]} ${c[1] - 10}V${c[1] + 10}`} stroke={C.graphite} strokeWidth={1.5} />
				<DimLine a={c} b={edge} text={`r = ${fmt(R1)} cm`} accent={false} textSide={-1} />
				{/* inside the magnifier: the band and the bore, at true scale */}
				{/* 0.4 mm: too small to dimension between its arrows, so two ink arrows point in from outside */}
				{(() => {
					const t = mag([xBand, yTop, 0]);
					const b = mag([xBand, yIn, 0]);
					const head = (x: number, y: number, dir: 1 | -1) => `M${x} ${y}L${x - 5} ${y - dir * 13}L${x + 5} ${y - dir * 13}Z`;
					return (
						<g>
							<line x1={t[0]} y1={t[1] - 46} x2={t[0]} y2={t[1]} stroke={C.ink} strokeWidth={1.5} />
							<path d={head(t[0], t[1], 1)} fill={C.ink} />
							<line x1={b[0]} y1={b[1] + 46} x2={b[0]} y2={b[1]} stroke={C.ink} strokeWidth={1.5} />
							<path d={head(b[0], b[1], -1)} fill={C.ink} />
							<rect x={b[0] - 52} y={b[1] + 50} width={104} height={30} fill={C.paper} />
							<text x={b[0]} y={b[1] + 72} textAnchor="middle" fontFamily={FONT.mono} fontWeight={500} fontSize={21} fill={C.accent}>
								{fmt(DR * 10, 1)} mm
							</text>
						</g>
					);
				})()}
				<DimLine a={mag([-DR_MM / 2, TIP_Y + 0.25, 0])} b={mag([DR_MM / 2, TIP_Y + 0.25, 0])} off={-34} text={`Ø ${fmt(DR * 10, 1)} mm`} />
				<Label at={mag([-1.9, yTop, 0])} to={[MAG.cx - MAG.r - 26, mag([0, yTop, 0])[1] - 60]} name="Printed surface" spec={`r = ${fmt(R1)} cm`} accent align="right" />
				<Label at={mag([-1.5, yIn, 0])} to={[MAG.cx - MAG.r - 26, mag([0, yIn, 0])[1] + 62]} name="Intended surface" spec={`r = ${fmt(R0)} cm`} align="right" />
			</svg>
			<div style={{position: 'absolute', left: 96, top: 88, fontFamily: FONT.sans, fontWeight: 700, fontSize: 60, letterSpacing: 0.5, color: C.ink, lineHeight: 1.05}}>
				HOW MUCH <span style={{color: C.accent}}>EXTRA</span>
				<br />
				FILAMENT?
			</div>
			<Subtitle text="My printer's calibration is a little bit off, so the radius comes out to 8.04 centimeters." />
		</AbsoluteFill>
	);
};
