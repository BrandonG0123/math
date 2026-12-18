import {describe, expect, test} from 'vitest';
import * as M from './model';

// Expected values come from an independent Python calculation (math.pi, float64),
// not from this module, so a typo in model.ts fails here.
const PY = {
	V0: 2144.6606,
	V1: 2176.9916,
	SLOPE: 804.2477,
	dV: 32.1699,
	deltaV: 32.331,
	ERROR: 0.16112,
	L1: 2176.8305,
	FILAMENT_M: 13.37,
	MASS_G: 39.9,
};

describe('sphere, r = 8 cm → 8.04 cm', () => {
	test('volumes', () => {
		expect(M.V0).toBeCloseTo(PY.V0, 3);
		expect(M.V1).toBeCloseTo(PY.V1, 3);
		expect(M.V0).toBeCloseTo((2048 * Math.PI) / 3, 10);
	});

	test("V'(8) is 256π and equals the surface area", () => {
		expect(M.SLOPE).toBeCloseTo(PY.SLOPE, 3);
		expect(M.SLOPE).toBeCloseTo(256 * Math.PI, 10);
		expect(M.surfaceArea(8)).toBe(M.SLOPE);
	});

	test('dV = 10.24π ≈ 32.17', () => {
		expect(M.dV).toBeCloseTo(PY.dV, 3);
		expect(M.dV).toBeCloseTo(10.24 * Math.PI, 10);
		expect(M.fmt(M.dV)).toBe('32.17');
	});

	test('ΔV ≈ 32.33 and the expansion matches direct subtraction', () => {
		expect(M.deltaV).toBeCloseTo(PY.deltaV, 3);
		expect(M.deltaV).toBeCloseTo(M.V1 - M.V0, 9);
		expect(M.fmt(M.deltaV)).toBe('32.33');
	});

	test('the linear term is dV; the error is 4πr·dr² + (4/3)π·dr³', () => {
		expect(M.TERM_LINEAR).toBeCloseTo(M.dV, 12);
		expect(M.TERM_SQUARE).toBeCloseTo(4 * Math.PI * 8 * 0.04 ** 2, 12);
		expect(M.ERROR).toBeCloseTo(PY.ERROR, 4);
		expect(M.fmt(M.ERROR)).toBe('0.16');
		expect(M.ERROR_PCT).toBeGreaterThan(0.49);
		expect(M.ERROR_PCT).toBeLessThan(0.51);
	});

	test('the linear estimate is low (V is concave up for r > 0)', () => {
		expect(M.L(M.R1)).toBeCloseTo(PY.L1, 3);
		expect(M.L(M.R1)).toBeLessThan(M.V1);
	});

	test('hat-box sheet: 16π × 16 has area 4πr², volume dV', () => {
		expect(M.SHEET_AREA).toBeCloseTo(M.SLOPE, 10);
		expect(M.SHEET_VOLUME).toBeCloseTo(M.dV, 10);
		expect(M.fmt(M.SHEET_LENGTH)).toBe('50.27');
	});

	test('relative error triples', () => {
		expect(M.REL_R_PCT).toBeCloseTo(0.5, 10);
		expect(M.REL_V_PCT).toBeCloseTo(1.5, 10);
	});

	test('filament translation (1.75 mm PLA)', () => {
		expect(M.FILAMENT_LENGTH_M).toBeCloseTo(PY.FILAMENT_M, 2);
		expect(M.FILAMENT_MASS_G).toBeCloseTo(PY.MASS_G, 1);
	});
});
