import React from 'react';
import TEX from '../generated/tex.json';
import type {EqId} from '../math/equations';
import {C} from '../style/tokens';

const CSS = `
.mjx svg { width: 100%; height: 100%; overflow: visible; display: block; }
.mjx .acc, .mjx .acc * { fill: ${C.accent}; stroke: ${C.accent}; }
.mjx .err, .mjx .err * { fill: ${C.graphite}; stroke: ${C.graphite}; }
`;

export const TexStyle: React.FC = () => <style>{CSS}</style>;

export const texSize = (id: EqId, em: number) => {
	const [, , w, h] = (TEX as Record<string, {vb: number[]}>)[id].vb;
	return {width: (w / 1000) * em, height: (h / 1000) * em};
};

/** An equation at `em` px per em, written on left to right by `reveal` (0..1). */
export const Tex: React.FC<{
	id: EqId;
	em: number;
	x: number;
	y: number;
	reveal?: number;
	color?: string;
}> = ({id, em, x, y, reveal = 1, color = C.ink}) => {
	const {width, height} = texSize(id, em);
	return (
		<div
			className="mjx"
			style={{
				position: 'absolute',
				left: x,
				top: y,
				width,
				height,
				color,
				clipPath: `inset(-20% ${(1 - reveal) * 100}% -20% -2%)`,
			}}
			dangerouslySetInnerHTML={{__html: (TEX as Record<string, {svg: string}>)[id].svg}}
		/>
	);
};
