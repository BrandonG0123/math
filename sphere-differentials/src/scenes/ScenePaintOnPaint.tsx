// Beat 15 (3:39–3:58): why dV is a little low. A section through the ball's surface with the
// shell drawn as coats of paint: each coat covers a slightly bigger surface than the one below.
// dV prices every coat at the original surface; the uncovered ends (hatched) are what it leaves out.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Label, Paper} from '../components/Drafting';
import {Tex, TexStyle} from '../components/Tex';
import {C, H, W} from '../style/tokens';
import {DR, R0} from '../math/model';
import {HatchDefs, Heading, Note, cue, ease, lerp, lin, ramp, useT, writeTime} from './kit';

const O = {x: 1060, y: 1980};
const RIN = 1380; // the ball's surface, px
const COAT = 34; // px per coat
const N = 4;
const TW = 0.27; // half-angle of the section, rad
const EXAG = Math.round((N * COAT) / RIN / (DR / R0));

const T = {
	why: cue('why was it a little low'),
	ball: cue('think back to the basketball'),
	coat1: cue('once the'),
	coat2: cue('has a slightly bigger'),
	coat3: cue("it's paint on top of paint"),
	used: cue('we used the original surface area'),
	under: cue('so we underestimated'),
};

const P = (r: number, a: number) => [O.x + r * Math.sin(a), O.y - r * Math.cos(a)] as const;
const sector = (r0: number, r1: number, a0: number, a1: number) => {
	const [x0, y0] = P(r1, a0);
	const [x1, y1] = P(r1, a1);
	const [x2, y2] = P(r0, a1);
	const [x3, y3] = P(r0, a0);
	return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
};

export const ScenePaintOnPaint: React.FC = () => {
	const t = useT();
	const ball = ramp(t, T.ball, 0.7);
	const coatT = [T.coat1, T.coat2, T.coat3, T.coat3 + 0.6];
	const used = ease((t - T.used) / 1.6);
	return (
		<AbsoluteFill>
			<TexStyle />
			<Paper />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<HatchDefs id="core" gap={9} />
				<HatchDefs id="left" gap={6} />
				<defs>
					<clipPath id="above">
						<rect x={0} y={0} width={W} height={880} />
					</clipPath>
				</defs>
				<g clipPath="url(#above)" opacity={ball}>
					<path d={sector(RIN - 700, RIN, -TW, TW)} fill="url(#core)" stroke={C.ink} strokeWidth={2.7} />
					{coatT.map((t0, k) => {
						const g = ease((t - t0) / 0.7);
						if (g <= 0) return null;
						const r0 = RIN + k * COAT;
						const r1 = r0 + COAT * g;
						// dV prices this coat at the ball's own surface: the same arc length as r = RIN
						const half = (TW * RIN) / (r0 + COAT / 2);
						const a = lerp(TW, half, used);
						return (
							<g key={k}>
								{used > 0 ? (
									<>
										<path d={sector(r0, r1, -TW, -a)} fill="url(#left)" stroke={C.graphite} strokeWidth={1} />
										<path d={sector(r0, r1, a, TW)} fill="url(#left)" stroke={C.graphite} strokeWidth={1} />
									</>
								) : null}
								<path d={sector(r0, r1, -a, a)} fill={C.accent} stroke={C.ink} strokeWidth={k === N - 1 ? 2.7 : 1} />
								<Note x={P(r1, TW)[0] + 22} y={P((r0 + r1) / 2, TW)[1] + 6} reveal={lin(t, t0 + 0.3, 0.6)} color={C.accent} size={18}>
									{k === 0 ? 'coat 1' : k === 1 ? 'coat 2: a bigger surface' : `coat ${k + 1}`}
								</Note>
							</g>
						);
					})}
				</g>
				<Label at={P(RIN - 90, -0.2)} to={[P(RIN, -TW)[0] - 40, 760]} name="The ball" spec="r = 8.00 cm surface" align="right" reveal={lin(t, T.ball + 0.4, 1)} />
				{used > 0 ? (
					<>
						<Label at={P(RIN + 2 * COAT, 0.05)} to={[P(RIN, 0.05)[0] + 40, 250]} name="What the estimate counts" spec="dV: every coat at the original surface" accent reveal={lin(t, T.used + 1.2, 1.2)} />
						<Label at={P(RIN + 3.5 * COAT, -TW + 0.01)} to={[P(RIN, -TW)[0] - 30, 300]} name="Left out" spec="the extra surface of each coat" align="right" reveal={lin(t, T.used + 2, 1.2)} />
					</>
				) : null}
				<Note x={W - 96} y={100} anchor="end" reveal={lin(t, T.coat1, 1)}>
					{`section, not to scale: thickness drawn ×${EXAG}`}
				</Note>
			</svg>
			<Heading x={96} y={88} size={54} reveal={lin(t, T.why, writeTime(17))}>
				WHY A LITTLE LOW?
			</Heading>
			<Tex id="outer" em={56} x={96} y={170} reveal={lin(t, T.under, 2.2)} />
		</AbsoluteFill>
	);
};
