// The physical model, in millimetres. World: y up, the print bed's top at y = 0.
// The printed sphere (r = 80.4 mm) rests on the bed; inside it, the intended sphere
// (r = 80 mm). The 0.4 mm between them is the extra plastic.
import * as THREE from 'three';
import {DR, R0} from '../math/model';

export const R_MM = R0 * 10; // 80
export const DR_MM = DR * 10; // 0.4
export const R1_MM = R_MM + DR_MM; // 80.4
export const CENTER: [number, number, number] = [0, R1_MM, 0];
export const CROWN_Y = 2 * R1_MM;
export const LAYER_MM = 4; // drawn print-layer spacing (every 20th 0.2 mm layer)

export const sphere = (r: number) => new THREE.SphereGeometry(r, 256, 160);

/** A sphere seen from inside: the inner wall of a hollow shell (winding and normals reversed). */
export const innerSphere = (r: number) => {
	const g = sphere(r);
	const idx = g.getIndex()!;
	const a = idx.array as Uint16Array | Uint32Array;
	for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
	idx.needsUpdate = true;
	const n = g.getAttribute('normal');
	for (let i = 0; i < n.array.length; i++) (n.array as Float32Array)[i] *= -1;
	n.needsUpdate = true;
	return g;
};

/** A flat-faceted copy: creases appear where the profile turns, not between facets. */
const faceted = (g: THREE.BufferGeometry) => {
	const n = g.toNonIndexed();
	n.computeVertexNormals();
	return n;
};

export const bed = () => {
	const g = new THREE.BoxGeometry(320, 6, 260);
	g.translate(0, -3, 0);
	return g;
};

/** A printed support collar under the sphere, up to where it meets the surface. */
export const supportCollar = () => {
	const r = 34;
	const h = R1_MM - Math.sqrt(R1_MM ** 2 - r ** 2);
	const g = new THREE.CylinderGeometry(r, r, h, 160, 1, true);
	g.translate(0, h / 2, 0);
	return g;
};

/**
 * A generic hot end: nozzle (with its 0.4 mm bore), hex, heater block with cartridge,
 * heat break and a finned heat sink. `tipY` is the nozzle tip height.
 */
export const hotEnd = (tipY: number) => {
	const parts: {geo: THREE.BufferGeometry; name: string}[] = [];
	// nozzle cone, closed profile of its wall (radius, height above the tip)
	const wall: [number, number][] = [
		[DR_MM / 2, 0],
		[0.55, 0],
		[3.4, 4.2],
		[3.4, 4.6],
		[1.0, 4.6],
		[1.0, 2.0],
		[DR_MM / 2, 0.9],
		[DR_MM / 2, 0],
	];
	const cone = new THREE.LatheGeometry(
		wall.map(([r, y]) => new THREE.Vector2(r, y)),
		96,
	);
	cone.translate(0, tipY, 0);
	parts.push({geo: faceted(cone), name: 'nozzle'});
	const hex = new THREE.CylinderGeometry(4.04, 4.04, 3, 6);
	hex.rotateY(Math.PI / 6);
	hex.translate(0, tipY + 4.6 + 1.5, 0);
	parts.push({geo: faceted(hex), name: 'hex'});
	const block = new THREE.BoxGeometry(20, 11.5, 16);
	block.translate(4, tipY + 7.6 + 5.75, 0);
	parts.push({geo: block, name: 'block'});
	const cart = new THREE.CylinderGeometry(3, 3, 22, 48);
	cart.rotateX(Math.PI / 2);
	cart.translate(9, tipY + 7.6 + 5.75, 1);
	parts.push({geo: faceted(cart), name: 'cartridge'});
	const brk = new THREE.CylinderGeometry(3.5, 3.5, 7, 48);
	brk.translate(0, tipY + 19.1 + 3.5, 0);
	parts.push({geo: faceted(brk), name: 'heatbreak'});
	const sinkCore = new THREE.CylinderGeometry(8, 8, 26, 64);
	sinkCore.translate(0, tipY + 26.1 + 13, 0);
	parts.push({geo: faceted(sinkCore), name: 'sink'});
	for (let i = 0; i < 9; i++) {
		const fin = new THREE.CylinderGeometry(12.5, 12.5, 1, 64);
		fin.translate(0, tipY + 27.6 + i * 2.9, 0);
		parts.push({geo: faceted(fin), name: `fin${i}`});
	}
	return parts;
};

/**
 * The extra layer, peeled off and developed: Archimedes' hat-box projection carries each
 * point of the sphere straight out to the circumscribed cylinder (every area kept), then
 * the cylinder unrolls flat about the line facing away from the camera.
 *
 *   project 0 → 1: sphere → cylinder (horizontal radial projection, heights unchanged)
 *   unroll  0 → 1: cylinder → plane (isometric: curvature (1 − u)/R, arc length kept)
 *   phi0: the azimuth of the line that stays put (the back of the sheet)
 */
export const developGeometry = (rows = 120, cols = 320) => {
	const g = new THREE.BufferGeometry();
	const pos = new Float32Array((rows + 1) * (cols + 1) * 3);
	g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
	const idx: number[] = [];
	for (let i = 0; i < rows; i++)
		for (let j = 0; j < cols; j++) {
			const a = i * (cols + 1) + j;
			const b = a + cols + 1;
			idx.push(a, b, a + 1, b, b + 1, a + 1);
		}
	g.setIndex(idx);
	return g;
};

export const updateDevelop = (
	g: THREE.BufferGeometry,
	o: {project: number; unroll: number; phi0: number; R: number; lift?: number},
	rows = 120,
	cols = 320,
) => {
	const pos = g.getAttribute('position') as THREE.BufferAttribute;
	const {project, unroll, phi0, R} = o;
	const lift = o.lift ?? 0;
	const kappa = (1 - unroll) / R; // curvature of the opening sheet
	const P0 = [R * Math.cos(phi0), R * Math.sin(phi0)];
	const T = [-Math.sin(phi0), Math.cos(phi0)];
	const N = [-Math.cos(phi0), -Math.sin(phi0)];
	const eps = 1e-6;
	for (let i = 0; i <= rows; i++) {
		// heights from the bottom pole to the top pole (avoid the exact poles)
		const z = -R + (2 * R * (i + 0.0001)) / (rows + 0.0002);
		const rhoS = Math.sqrt(Math.max(R * R - z * z, 0));
		for (let j = 0; j <= cols; j++) {
			// ψ from −π to π around the sheet, measured from phi0; the seam is opposite phi0
			const psi = -Math.PI + (2 * Math.PI * j) / cols;
			const phi = phi0 + psi;
			let x: number;
			let y: number;
			if (unroll <= eps) {
				const rho = rhoS + (R - rhoS) * project;
				x = rho * Math.cos(phi);
				y = rho * Math.sin(phi);
			} else {
				// on the cylinder of radius R, at arc length s from the fixed line
				const s = R * psi;
				const k = Math.max(kappa, 1e-9);
				const a = kappa > 1e-9 ? Math.sin(k * s) / k : s;
				const b = kappa > 1e-9 ? (1 - Math.cos(k * s)) / k : 0;
				x = P0[0] + T[0] * a + N[0] * b;
				y = P0[1] + T[1] * a + N[1] * b;
			}
			// lift: everything moves outward from the axis by `lift`
			const rr = Math.hypot(x, y) || 1;
			x += (x / rr) * lift * (1 - unroll);
			y += (y / rr) * lift * (1 - unroll);
			const k3 = (i * (cols + 1) + j) * 3;
			pos.array[k3] = x;
			pos.array[k3 + 1] = z;
			pos.array[k3 + 2] = y;
		}
	}
	pos.needsUpdate = true;
	g.computeVertexNormals();
	g.computeBoundingSphere();
};
