// The one source of every number in the film. Nothing on screen is typed by hand:
// labels, equations and dimension lines read from here, and model.test.ts checks
// each value against an independent Python calculation.
//
// Units: lengths in cm, areas in cm², volumes in cm³ (the 3D scene works in mm).

export const R0 = 8; // intended radius
export const DR = 0.04; // calibration error, Δr = dr
export const R1 = R0 + DR; // printed radius, 8.04

export const volume = (r: number) => (4 / 3) * Math.PI * r ** 3;
export const dVdr = (r: number) => 4 * Math.PI * r ** 2; // = surface area
export const surfaceArea = dVdr;

export const V0 = volume(R0); // 2048π/3
export const V1 = volume(R1);
export const SLOPE = dVdr(R0); // V'(8) = 256π

/** Linearization of V at r = 8. */
export const L = (r: number) => V0 + SLOPE * (r - R0);

/** The differential: dV = V'(8)·dr = 10.24π. */
export const dV = SLOPE * DR;

// The exact change, expanded so no digits are lost to cancellation:
// (r+dr)³ − r³ = 3r²dr + 3r·dr² + dr³
const k = (4 / 3) * Math.PI;
export const TERM_LINEAR = k * 3 * R0 ** 2 * DR; // = dV
export const TERM_SQUARE = k * 3 * R0 * DR ** 2; // 4πr·dr²
export const TERM_CUBE = k * DR ** 3; // (4/3)π·dr³
export const deltaV = TERM_LINEAR + TERM_SQUARE + TERM_CUBE;

/** ΔV − dV: what the linear estimate leaves out. */
export const ERROR = deltaV - dV;
export const ERROR_PCT = (ERROR / deltaV) * 100; // ≈ 0.5 %

// Relative errors: a 0.5 % radius error is about a 1.5 % volume error.
export const REL_R_PCT = (DR / R0) * 100;
export const REL_V_PCT = (dV / V0) * 100; // = 3 × REL_R_PCT

// Archimedes' hat-box: the sphere's surface has the area of the side of its
// circumscribed cylinder, 2πr × 2r. Unrolled, that is a flat sheet.
export const SHEET_LENGTH = 2 * Math.PI * R0; // 16π ≈ 50.27 cm
export const SHEET_HEIGHT = 2 * R0; // 16 cm
export const SHEET_AREA = SHEET_LENGTH * SHEET_HEIGHT; // = 4πr²
export const SHEET_VOLUME = SHEET_AREA * DR; // = dV

// Optional real-world translation (only on screen if the narration uses it).
export const FILAMENT_DIAMETER_MM = 1.75;
export const PLA_DENSITY = 1.24; // g/cm³, typical PLA
const filamentArea = Math.PI * (FILAMENT_DIAMETER_MM / 20) ** 2; // cm²
export const FILAMENT_LENGTH_M = dV / filamentArea / 100;
export const FILAMENT_MASS_G = dV * PLA_DENSITY;

/** Symbolic forms, as they are written on screen. */
export const SYMBOLIC = {
	V0: '\\tfrac{2048\\pi}{3}',
	SLOPE: '256\\pi',
	dV: '10.24\\pi',
} as const;

/** Fixed decimals, with a true minus sign. */
export const fmt = (x: number, decimals = 2) =>
	x.toFixed(decimals).replace('-', '\u2212');
