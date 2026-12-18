// Every equation in the film, as TeX. Numbers are filled in from model.ts.
// \class{acc}{…} marks the extra plastic (accent); \class{err}{…} what the estimate
// leaves out (graphite). Rendered to vector paths by scripts/tex.ts.
import {DR, ERROR, L, R0, R1, SYMBOLIC, V0, V1, dV, deltaV, fmt} from './model';

const acc = (s: string) => `\\class{acc}{${s}}`;
const err = (s: string) => `\\class{err}{${s}}`;
const cm3 = '\\ \\mathrm{cm^3}';

export const EQ = {
	volume: `V(r) = \\tfrac{4}{3}\\pi r^{3}`,
	derivStep: `V'(r) = 3\\cdot\\tfrac{4}{3}\\pi r^{2}`,
	derivCancel: `V'(r) = \\cancel{3}\\cdot\\tfrac{4}{\\cancel{3}}\\pi r^{2}`,
	derivative: `V'(r) = 4\\pi r^{2}`,
	surface: `4\\pi r^{2} = \\text{surface area}`,
	paint: `\\text{paint} \\approx \\text{area} \\times ${acc('\\text{thickness}')}`,
	shell: `${acc('dV')} = 4\\pi r^{2} \\cdot ${acc('dr')}`,
	dvValue: `${acc('dV')} = ${SYMBOLIC.SLOPE}\\,(${acc(fmt(DR))}) \\approx ${acc(fmt(dV))}${cm3}`,
	plug1: `${acc('dV')} = 4\\pi\\,(${R0})^{2}\\,(${acc(fmt(DR))})`,
	plug2: `= ${SYMBOLIC.dV} \\approx ${acc(fmt(dV))}${cm3}`,
	sheet: `${2 * R0}\\pi \\times ${2 * R0} \\times ${acc(fmt(DR))} \\approx ${acc(fmt(dV))}${cm3}`,
	linAt: `L(${R1}) = V(${R0}) + ${acc('dV')} \\approx ${fmt(V0)} + ${acc(fmt(dV))} = ${fmt(L(R1))}`,
	linL: `L(r) =`,
	linV: `V(${R0})`,
	linPlus: `+`,
	linS: `V'(${R0})`,
	linD: `(r - ${R0})`,
	linear: `L(r) = V(${R0}) + V'(${R0})\\,(r - ${R0})`,
	exact1: `\\Delta V = V(${R1}) - V(${R0})`,
	exact2: `\\approx ${fmt(V1)} - ${fmt(V0)} \\approx ${fmt(deltaV)}${cm3}`,
	gap: `\\Delta V - ${acc('dV')} \\approx ${err(fmt(ERROR))}${cm3}`,
	second: `V''(r) = 8\\pi r > 0`,
	outer: `4\\pi\\,(r + ${acc('dr')})^{2} > 4\\pi r^{2}`,
} as const;

export type EqId = keyof typeof EQ;
