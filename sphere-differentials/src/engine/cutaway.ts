// Live line drawing from 3D (Line-Art Cutaway, STYLE.md §2).
//
// Each frame renders the scene twice at 2× resolution: a value pass (soft greys, the
// accent, print-layer lines, hatched cut faces; object id in alpha) and an info pass
// (view normal + linear depth). A full-screen shader then traces three line tiers in
// screen pixels: silhouette (~2.7 px, ink), occlusion and part boundaries (~1.7 px,
// ink), creases (~1 px, graphite). A last pass downsamples 2× → 1× onto a transparent
// canvas that sits on the paper.
import * as THREE from 'three';
import {C} from '../style/tokens';

const col = (hex: string) => new THREE.Color(hex).convertLinearToSRGB();

export type Look = {
	/** grey value of the part, as a hex colour */
	base: string;
	/** 1..120, unique per part: boundaries between ids are drawn as lines */
	id: number;
	/** print-layer line spacing in mm (0 = none) */
	layers?: number;
	/** what a section shows on this part's cut face; 'sheet' = a thin sheet, shaded on both sides */
	cut?: 'hatch' | 'accent' | 'plain' | 'sheet';
	/** accent amount 0..1 (the extra plastic) */
	accent?: number;
};

const COLOR_VS = /* glsl */ `
#include <clipping_planes_pars_vertex>
varying vec3 vWorld;
varying vec3 vNormalW;
void main() {
	vec4 wp = modelMatrix * vec4(position, 1.0);
	vWorld = wp.xyz;
	vNormalW = normalize(mat3(modelMatrix) * normal);
	vec4 mvPosition = viewMatrix * wp;
	gl_Position = projectionMatrix * mvPosition;
	#include <clipping_planes_vertex>
}`;

const COLOR_FS = /* glsl */ `
#include <clipping_planes_pars_fragment>
uniform vec3 uBase, uAccent, uAccentTint, uGraphite;
uniform vec3 uLight;
uniform float uAcc, uLayer, uId, uCut, uPx;
varying vec3 vWorld;
varying vec3 vNormalW;
void main() {
	#include <clipping_planes_fragment>
	bool back = !gl_FrontFacing;
	if (back && uCut < 2.5) {
		// a cut face, seen through the section plane: 45° screen-space hatching
		float h = mod(gl_FragCoord.x + gl_FragCoord.y, 10.0 * uPx);
		float hl = 1.0 - smoothstep(0.55 * uPx, 0.55 * uPx + 1.0, h);
		vec3 c = uBase * 0.985;
		if (uCut > 1.5) c = uAccent;
		else if (uCut > 0.5) c = mix(c, uGraphite, hl * 0.85);
		gl_FragColor = vec4(c, (uId + 128.0) / 255.0);
		return;
	}
	vec3 n = normalize(vNormalW) * (back ? -1.0 : 1.0); // a thin sheet shades on both sides
	float l = clamp(0.6 + 0.4 * dot(n, normalize(uLight)), 0.0, 1.0);
	vec3 base = mix(uBase, uAccentTint, uAcc);
	vec3 c = base * mix(0.84, 1.0, l);
	if (uLayer > 0.0) {
		float y = vWorld.y / uLayer;
		float w = fwidth(y);
		float d = abs(fract(y + 0.5) - 0.5) / max(w, 1e-5); // pixels to the nearest layer line
		float ln = 1.0 - smoothstep(0.5 * uPx - 0.5, 0.5 * uPx + 0.5, d);
		float fade = 1.0 - smoothstep(0.1, 0.22, w);         // drop lines closer than ~5 px
		c = mix(c, mix(uGraphite, uAccent, uAcc), ln * fade * 0.6);
	}
	gl_FragColor = vec4(c, (uId + (back ? 128.0 : 0.0)) / 255.0);
}`;

const INFO_VS = /* glsl */ `
#include <clipping_planes_pars_vertex>
varying vec3 vNV;
varying float vZ;
void main() {
	vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
	vNV = normalize(normalMatrix * normal);
	vZ = -mvPosition.z;
	gl_Position = projectionMatrix * mvPosition;
	#include <clipping_planes_vertex>
}`;

const INFO_FS = /* glsl */ `
#include <clipping_planes_pars_fragment>
varying vec3 vNV;
varying float vZ;
void main() {
	#include <clipping_planes_fragment>
	vec3 n = normalize(vNV);
	if (!gl_FrontFacing) n = vec3(0.0, 0.0, 1.0); // cut faces read as flat, facing us
	gl_FragColor = vec4(n * 0.5 + 0.5, vZ);
}`;

const QUAD_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const EDGE_FS = /* glsl */ `
uniform sampler2D tCol, tInfo;
uniform vec2 uTexel;
uniform float uPx, uRS, uRO, uRC, uThO, uThN;
uniform vec3 uInk, uGraphite;
varying vec2 vUv;

float isFg(vec2 p) { return step(1e-4, texture2D(tInfo, p).a); }
float iz(vec2 p) { float z = texture2D(tInfo, p).a; return z > 0.0 ? 1.0 / z : 0.0; }

void main() {
	vec4 colr = texture2D(tCol, vUv);
	float fg = isFg(vUv);

	// 1. silhouette: distance to the nearest pixel of the other class, centred line
	float rS = uRS * uPx;
	float dS = 99.0;
	for (int j = -5; j <= 5; j++) for (int i = -5; i <= 5; i++) {
		vec2 o = vec2(float(i), float(j));
		float d = length(o);
		if (d > rS + 1.0) continue;
		if (isFg(vUv + o * uTexel) != fg) dS = min(dS, d);
	}
	float sil = 1.0 - smoothstep(rS - 0.5, rS + 0.5, dS - 0.5);

	// 2. occlusion (Laplacian of 1/z, or a change of part) and 3. creases (normal angle)
	float rO = uRO * uPx, rC = uRC * uPx;
	float rMax = max(rO, rC) + 0.5;
	float occ = 0.0, cre = 0.0;
	for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
		vec2 o = vec2(float(i), float(j));
		float d = length(o);
		if (d > rMax) continue;
		vec2 p = vUv + o * uTexel;
		vec4 a = texture2D(tInfo, p);
		if (a.a <= 0.0) continue;
		vec2 dx = vec2(uTexel.x, 0.0), dy = vec2(0.0, uTexel.y);
		float c0 = 1.0 / a.a;
		float l = iz(p - dx), r = iz(p + dx), u = iz(p + dy), b = iz(p - dy);
		float lap = (l > 0.0 && r > 0.0 && u > 0.0 && b > 0.0) ? abs(l + r + u + b - 4.0 * c0) / c0 : 0.0;
		float id0 = texture2D(tCol, p).a;
		float idr = texture2D(tCol, p + dx).a, idu = texture2D(tCol, p + dy).a;
		float part = ((idr > 0.0 && abs(idr - id0) > 0.002) || (idu > 0.0 && abs(idu - id0) > 0.002)) ? 1.0 : 0.0;
		vec3 n0 = a.xyz * 2.0 - 1.0;
		vec4 ar = texture2D(tInfo, p + dx), au = texture2D(tInfo, p + dy);
		float en = 0.0;
		if (ar.a > 0.0) en = max(en, 1.0 - dot(n0, ar.xyz * 2.0 - 1.0));
		if (au.a > 0.0) en = max(en, 1.0 - dot(n0, au.xyz * 2.0 - 1.0));
		if (lap > uThO || part > 0.0) occ = max(occ, 1.0 - smoothstep(rO - 0.5, rO + 0.5, d));
		if (en > uThN) cre = max(cre, 1.0 - smoothstep(rC - 0.5, rC + 0.5, d));
	}

	vec3 outc = colr.rgb;
	float outa = fg;
	outc = mix(outc, uGraphite, cre * fg * 0.9);
	outc = mix(outc, uInk, occ);
	outa = max(outa, occ);
	outc = mix(outc, uInk, sil);
	outa = max(outa, sil);
	gl_FragColor = vec4(outc * outa, outa);
}`;

const DOWN_FS = /* glsl */ `
uniform sampler2D tSrc;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(tSrc, vUv); }`;

export class Cutaway {
	readonly renderer: THREE.WebGLRenderer;
	readonly scene = new THREE.Scene();
	private colRT: THREE.WebGLRenderTarget;
	private infoRT: THREE.WebGLRenderTarget;
	private edgeRT: THREE.WebGLRenderTarget;
	private quad: THREE.Mesh;
	private quadScene = new THREE.Scene();
	private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	private edgeMat: THREE.ShaderMaterial;
	private downMat: THREE.ShaderMaterial;
	private parts: THREE.Mesh[] = [];
	readonly ss: number;

	constructor(
		canvas: HTMLCanvasElement,
		readonly width: number,
		readonly height: number,
		ss = 2,
	) {
		this.ss = ss;
		this.renderer = new THREE.WebGLRenderer({
			canvas,
			antialias: false,
			alpha: true,
			premultipliedAlpha: true,
			preserveDrawingBuffer: true,
		});
		this.renderer.setPixelRatio(1);
		this.renderer.setSize(width, height, false);
		this.renderer.localClippingEnabled = true;
		this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
		this.renderer.setClearColor(0x000000, 0);
		const W2 = width * ss;
		const H2 = height * ss;
		const nearest = {
			minFilter: THREE.NearestFilter,
			magFilter: THREE.NearestFilter,
			depthBuffer: true,
		};
		this.colRT = new THREE.WebGLRenderTarget(W2, H2, {...nearest, type: THREE.UnsignedByteType});
		this.infoRT = new THREE.WebGLRenderTarget(W2, H2, {...nearest, type: THREE.FloatType});
		this.edgeRT = new THREE.WebGLRenderTarget(W2, H2, {
			minFilter: THREE.LinearFilter,
			magFilter: THREE.LinearFilter,
			depthBuffer: false,
			type: THREE.UnsignedByteType,
		});
		this.edgeMat = new THREE.ShaderMaterial({
			vertexShader: QUAD_VS,
			fragmentShader: EDGE_FS,
			depthTest: false,
			depthWrite: false,
			uniforms: {
				tCol: {value: this.colRT.texture},
				tInfo: {value: this.infoRT.texture},
				uTexel: {value: new THREE.Vector2(1 / W2, 1 / H2)},
				uPx: {value: ss},
				uRS: {value: 2.7 / 2},
				uRO: {value: 1.7 / 2},
				uRC: {value: 1.0 / 2},
				uThO: {value: 0.02},
				uThN: {value: 0.35},
				uInk: {value: col(C.ink)},
				uGraphite: {value: col(C.graphite)},
			},
		});
		this.downMat = new THREE.ShaderMaterial({
			vertexShader: QUAD_VS,
			fragmentShader: DOWN_FS,
			depthTest: false,
			depthWrite: false,
			transparent: false,
			uniforms: {tSrc: {value: this.edgeRT.texture}},
		});
		this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.edgeMat);
		this.quad.frustumCulled = false;
		this.quadScene.add(this.quad);
	}

	/** Add a part. Returns the mesh; its look can be changed later with setLook. */
	add(geometry: THREE.BufferGeometry, look: Look, clip: THREE.Plane[] = []) {
		const uniforms = {
			uBase: {value: col(look.base)},
			uAccent: {value: col(C.accent)},
			uAccentTint: {value: col(C.accentTint)},
			uGraphite: {value: col(C.graphite)},
			uLight: {value: new THREE.Vector3(-0.45, 0.8, 0.55)},
			uAcc: {value: look.accent ?? 0},
			uLayer: {value: look.layers ?? 0},
			uId: {value: look.id},
			uCut: {value: look.cut === 'sheet' ? 3 : look.cut === 'accent' ? 2 : look.cut === 'hatch' ? 1 : 0},
			uPx: {value: this.ss},
		};
		const colMat = new THREE.ShaderMaterial({
			vertexShader: COLOR_VS,
			fragmentShader: COLOR_FS,
			uniforms,
			side: THREE.DoubleSide,
			clipping: true,
			clippingPlanes: clip,
		});
		const infoMat = new THREE.ShaderMaterial({
			vertexShader: INFO_VS,
			fragmentShader: INFO_FS,
			side: THREE.DoubleSide,
			clipping: true,
			clippingPlanes: clip,
		});
		const mesh = new THREE.Mesh(geometry, colMat);
		mesh.userData = {colMat, infoMat};
		this.scene.add(mesh);
		this.parts.push(mesh);
		return mesh;
	}

	static setAccent(mesh: THREE.Mesh, amount: number) {
		(mesh.userData.colMat as THREE.ShaderMaterial).uniforms.uAcc.value = amount;
	}

	render(camera: THREE.Camera) {
		const r = this.renderer;
		for (const m of this.parts) m.material = m.userData.colMat;
		r.setRenderTarget(this.colRT);
		r.clear();
		r.render(this.scene, camera);
		for (const m of this.parts) m.material = m.userData.infoMat;
		r.setRenderTarget(this.infoRT);
		r.clear();
		r.render(this.scene, camera);
		this.quad.material = this.edgeMat;
		r.setRenderTarget(this.edgeRT);
		r.clear();
		r.render(this.quadScene, this.quadCam);
		this.quad.material = this.downMat;
		r.setRenderTarget(null);
		r.clear();
		r.render(this.quadScene, this.quadCam);
		for (const m of this.parts) m.material = m.userData.colMat;
	}

	dispose() {
		this.colRT.dispose();
		this.infoRT.dispose();
		this.edgeRT.dispose();
		this.renderer.dispose();
		this.renderer.forceContextLoss(); // scenes mount and unmount: don't run out of contexts
	}
}

/** One world → screen function per view: labels and leaders go through it. */
export const projector =
	(camera: THREE.Camera, rect: {x: number; y: number; w: number; h: number}) =>
	(p: [number, number, number]) => {
		const v = new THREE.Vector3(...p).project(camera);
		return [rect.x + ((v.x + 1) / 2) * rect.w, rect.y + ((1 - v.y) / 2) * rect.h] as const;
	};
