/// <reference types="vite/client" />
import {describe, expect, it} from 'vitest';

// Every scene resolves its cues (narration phrases) when its module loads: a phrase the narration
// doesn't contain throws here instead of in the middle of a render.
const scenes = import.meta.glob('./Scene*.tsx');

describe('scene cues', () => {
	for (const [file, load] of Object.entries(scenes)) {
		it(`${file} finds all its phrases`, async () => {
			await expect(load()).resolves.toBeTruthy();
		});
	}
});
