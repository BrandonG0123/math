import React, {useLayoutEffect, useRef} from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'remotion';
import {Cutaway} from '../engine/cutaway';

/**
 * A view of a Cutaway scene. `build` runs once and returns an `update(frame)` that moves
 * things and returns the camera; the view redraws synchronously on every frame, so any
 * frame can be rendered alone, in any order.
 */
export const CutawayCanvas: React.FC<{
	width: number;
	height: number;
	build: (cut: Cutaway) => (frame: number) => THREE.Camera;
	style?: React.CSSProperties;
}> = ({width, height, build, style}) => {
	const frame = useCurrentFrame();
	const canvas = useRef<HTMLCanvasElement>(null);
	const state = useRef<{cut: Cutaway; update: (f: number) => THREE.Camera} | null>(null);

	useLayoutEffect(() => {
		const cut = new Cutaway(canvas.current!, width, height, 2);
		state.current = {cut, update: build(cut)};
		return () => {
			cut.dispose();
			state.current = null;
		};
		// build is a module-level function per view; rebuilding on identity change is fine
	}, [width, height, build]);

	useLayoutEffect(() => {
		const s = state.current;
		if (!s) return;
		s.cut.render(s.update(frame));
	}, [frame, build]);

	return <canvas ref={canvas} width={width} height={height} style={{width, height, display: 'block', ...style}} />;
};
