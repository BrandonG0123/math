// Beats 5–6 (1:05–1:38): V = 4/3 πr³; the derivative brings the 3 down, it cancels, 4πr² is left,
// and that is the surface area of the sphere drawn beside it.
import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill} from 'remotion';
import {CutawayCanvas} from '../components/CutawayCanvas';
import {DimLine, Label, Paper} from '../components/Drafting';
import {Tex, TexStyle, texSize} from '../components/Tex';
import {Cutaway, projector} from '../engine/cutaway';
import {LAYER_MM, R_MM, sphere} from '../engine/models';
import {C, FONT, H, W} from '../style/tokens';
import {Note, cue, lin, ramp, useT} from './kit';

const T = {
	volume: cue('the volume of a sphere is', 0.5),
	radius: cue('as the radius increases'),
	deriv: cue('take the derivative'),
	cancel: cue('cancels out'),
	left: cue("we're left with the equation", 0.3),
	familiar: cue('that equation looks familiar'),
	surface: cue('the surface area of a sphere'),
};

const CY = R_MM;
const camera = () => {
	const cam = new THREE.PerspectiveCamera(30, W / H, 10, 6000);
	cam.position.set(260, 250, 640);
	cam.lookAt(-150, 66, 0);
	cam.updateMatrixWorld();
	return cam;
};
const build = (cut: Cutaway) => {
	cut.add(sphere(R_MM), {base: C.grey1, id: 3, layers: LAYER_MM}).position.set(0, CY, 0);
	const cam = camera();
	return () => cam;
};

const EM = 62;
const X = 96;

export const SceneDerivative: React.FC = () => {
	const t = useT();
	const cam = camera();
	const p = projector(cam, {x: 0, y: 0, w: W, h: H});
	const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
	const c = p([0, CY, 0]);
	const e = p([right.x * R_MM, CY + right.y * R_MM, right.z * R_MM]);
	const eq = (id: Parameters<typeof texSize>[0], y: number, t0: number, n: number) => (
		<Tex id={id} em={EM} x={X} y={y} reveal={lin(t, t0, 0.3 + n / 14)} />
	);
	const cancelled = t >= T.cancel;
	const d = texSize('derivative', EM);
	const fam = ramp(t, T.familiar, 0.5);
	return (
		<AbsoluteFill>
			<TexStyle />
			<Paper />
			<CutawayCanvas width={W} height={H} build={build} style={{position: 'absolute', inset: 0}} />
			{eq('volume', 120, T.volume, 10)}
			{cancelled ? <Tex id="derivCancel" em={EM} x={X} y={236} /> : eq('derivStep', 236, T.deriv, 12)}
			{eq('derivative', 352, T.left, 9)}
			<Tex id="surface" em={EM} x={X} y={480} reveal={lin(t, T.surface - 0.4, 1.6)} />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				{fam > 0 ? (
					<rect x={X - 14} y={352 - 12} width={(d.width + 28) * fam} height={d.height + 24} fill="none" stroke={C.ink} strokeWidth={1.5} />
				) : null}
				{t > T.radius ? (
					<>
						<path d={`M${c[0] - 10} ${c[1]}H${c[0] + 10}M${c[0]} ${c[1] - 10}V${c[1] + 10}`} stroke={C.graphite} strokeWidth={1.5} />
						<DimLine a={c} b={e} text="r" textSide={-1} grow={ramp(t, T.radius, 0.6)} />
						<Note x={e[0] + 18} y={e[1] + 6} reveal={lin(t, T.radius + 0.6, 0.6)} color={C.accent} size={21}>
							{'→ grows'}
						</Note>
					</>
				) : null}
				<Label
					at={p([-R_MM * 0.5, CY + R_MM * 0.62, R_MM * 0.6])}
					to={[c[0] - 330, c[1] - 300]}
					name="Surface area"
					spec="4πr²"
					align="right"
					reveal={lin(t, T.surface, 1.2)}
				/>
			</svg>
			<div style={{position: 'absolute', left: X, top: 600, fontFamily: FONT.mono, fontSize: 20, color: C.graphite, opacity: ramp(t, T.surface + 1.2, 0.5)}}>
				the rate the volume grows = the area of the surface it grows across
			</div>
		</AbsoluteFill>
	);
};
