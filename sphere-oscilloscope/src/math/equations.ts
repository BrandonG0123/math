// Every formula in the film, as TeX, numbers filled in from model.ts. \class{amb}{…} marks the extra
// (dr, dV, the gap): drawn in the amber channel. Rendered to vector paths by scripts/tex.mts.
import {DR, ERROR, R0, R1, SYMBOLIC, dV, deltaV, fmt} from './model';

const amb = (s: string) => `\\class{amb}{${s}}`;
const cm3 = '\\,\\mathrm{cm^3}';

export const EQ = {
	volume: `V(r) = \\frac{4}{3}\\pi r^{3}`,
	derivStep: `V'(r) = 3\\cdot\\frac{4}{3}\\pi r^{2}`,
	derivative: `V'(r) = 4\\pi r^{2}`,
	surface: `A = 4\\pi r^{2}`,
	paint: `\\text{paint} \\approx \\text{area} \\times ${amb('\\text{thickness}')}`,
	hatbox: `2\\pi r \\times 2r = 4\\pi r^{2}`,
	shell: `${amb('dV')} = 4\\pi r^{2}\\, ${amb('dr')}`,
	plug1: `${amb('dV')} = 4\\pi\\,(${R0})^{2}\\,(${amb(fmt(DR))})`,
	plug2: `= ${SYMBOLIC.dV}`,
	plug3: `\\approx ${amb(fmt(dV))}${cm3}`,
	linear: `L(r) = V(${R0}) + V'(${R0})\\,(r - ${R0})`,
	exact: `\\Delta V = V(${R1}) - V(${R0})`,
	exactVal: `\\Delta V \\approx ${fmt(deltaV)}${cm3}`,
	gap: `\\Delta V - ${amb('dV')} \\approx ${amb(fmt(ERROR))}${cm3}`,
	second: `V''(r) = 8\\pi r > 0`,
	coat: `4\\pi\\,(r + ${amb('dr')})^{2} > 4\\pi r^{2}`,
} as const;
