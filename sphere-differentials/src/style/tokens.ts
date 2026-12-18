// Line-Art Cutaway palette and type (TREATMENT.md §4, §9).
export const C = {
	paper: '#F6F5F0',
	ink: '#141414',
	graphite: '#5A5955',
	grey1: '#FBFBF9',
	grey2: '#EDEDEA',
	grey3: '#DCDCD8',
	grey4: '#BCBCB8',
	grey5: '#4A4A49',
	// The one accent: the extra plastic. Nothing else is ever this colour.
	accent: '#1E5BFF',
	accentTint: '#9DB6FF',
} as const;

export const FONT = {
	sans: 'Archivo',
	mono: 'JetBrains Mono',
	/** Greek letters (π, Δ) for Archivo text, which has none */
	greek: 'Drafting Greek',
} as const;

export const W = 1920;
export const H = 1080;
export const FPS = 24;

/** Subtitles live below this line; subjects are composed above it. */
export const SUB_TOP = 900;
