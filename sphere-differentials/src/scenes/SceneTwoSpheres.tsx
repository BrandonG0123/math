// Beat 3 (0:25–0:39): the intended and the printed sphere side by side, indistinguishable. A ruled
// line across both crowns shows how little 0.04 cm is at this scale.
import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill} from 'remotion';
import {CutawayCanvas} from '../components/CutawayCanvas';
import {DimLine, Label, Paper} from '../components/Drafting';
import {Cutaway, projector} from '../engine/cutaway';
import {LAYER_MM, R1_MM, R_MM, sphere, supportCollar} from '../engine/models';
import {C, FPS, H, W} from '../style/tokens';
import {DR, R0, R1, fmt} from '../math/model';
import {beat} from '../timeline/beats';
import {Note, cue, ease, lerp, lin, ramp, useT} from './kit';

const X = 130; // mm from the middle to each sphere's centre
const T = {
	start: beat('twoSpheres').start,
	labels: cue('these two spheres'),
	precisely: cue('but precisely'),
	diff: cue('this 0.04'),
	end: beat('shell').start,
};

const camAt = (t: number) => {
	const u = ease((t - T.start) / (T.end - T.start));
	const cam = new THREE.PerspectiveCamera(25, W / H, 10, 6000);
	cam.position.set(lerp(-40, 40, u), 210, 860);
	cam.lookAt(0, 52, 0);
	cam.updateMatrixWorld();
	return cam;
};

const build = (cut: Cutaway) => {
	const bed = new THREE.BoxGeometry(620, 6, 320);
	bed.translate(0, -3, 0);
	cut.add(bed, {base: C.grey2, id: 1});
	[
		[-X, R_MM, 3],
		[X, R1_MM, 4],
	].forEach(([x, r, id]) => {
		const collar = supportCollar();
		collar.translate(x, 0, 0);
		cut.add(collar, {base: C.grey3, id: id + 10});
		const s = cut.add(sphere(r), {base: C.grey1, id, layers: LAYER_MM});
		s.position.set(x, r, 0);
	});
	return (frame: number) => camAt(frame / FPS);
};

export const SceneTwoSpheres: React.FC = () => {
	const t = useT();
	const cam = camAt(t);
	const p = projector(cam, {x: 0, y: 0, w: W, h: H});
	const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
	const dim = (x: number, r: number) => {
		const c = p([x, r, 0]);
		const e = p([x + right.x * r, r + right.y * r, right.z * r]);
		return [c, e] as const;
	};
	const [lc, le] = dim(-X, R_MM);
	const [rc, re] = dim(X, R1_MM);
	const crownL = p([-X, 2 * R_MM, 0]);
	const crownR = p([X, 2 * R1_MM, 0]);
	const rule = ramp(t, T.diff, 0.8);
	const y = crownR[1];
	return (
		<AbsoluteFill>
			<Paper />
			<CutawayCanvas width={W} height={H} build={build} style={{position: 'absolute', inset: 0}} />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<Label at={p([-X - R_MM * 0.55, R_MM * 1.62, R_MM * 0.55])} to={[lc[0] - 300, lc[1] - 330]} name="Intended" spec={`r = ${fmt(R0)} cm`} align="right" reveal={lin(t, T.labels, 1)} />
				<Label at={p([X + R1_MM * 0.55, R1_MM * 1.62, R1_MM * 0.55])} to={[rc[0] + 300, rc[1] - 330]} name="Printed" spec={`r = ${fmt(R1)} cm`} accent reveal={lin(t, T.labels + 0.5, 1)} />
				{t > T.precisely ? (
					<>
						<DimLine a={lc} b={le} text={`${fmt(R0)} cm`} textSide={-1} grow={ramp(t, T.precisely, 0.6)} />
						<DimLine a={rc} b={re} text={`${fmt(R1)} cm`} accent textSide={-1} grow={ramp(t, T.precisely + 0.4, 0.6)} />
					</>
				) : null}
				{rule > 0 ? (
					<g>
						<line x1={lerp(crownL[0] - 150, crownL[0] - 150, rule)} y1={y} x2={lerp(crownL[0] - 150, crownR[0] + 150, rule)} y2={y} stroke={C.accent} strokeWidth={1} strokeDasharray="10 6" />
						<Note x={crownR[0] + 160} y={y + 6} reveal={lin(t, T.diff + 0.6, 1)} color={C.accent} size={19}>
							{`crowns differ by ${fmt(2 * DR * 10, 1)} mm`}
						</Note>
					</g>
				) : null}
			</svg>
		</AbsoluteFill>
	);
};
