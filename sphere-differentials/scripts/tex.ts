// TeX → SVG at build time (MathJax 3, glyphs as inline paths, no fonts at render time).
// Writes src/generated/tex.json: {id: {svg, vb: [x, y, w, h]}} with viewBox units of 1/1000 em.
import {mkdirSync, writeFileSync} from 'node:fs';
import {mathjax} from 'mathjax-full/js/mathjax.js';
import {TeX} from 'mathjax-full/js/input/tex.js';
import {SVG} from 'mathjax-full/js/output/svg.js';
import {liteAdaptor} from 'mathjax-full/js/adaptors/liteAdaptor.js';
import {RegisterHTMLHandler} from 'mathjax-full/js/handlers/html.js';
import 'mathjax-full/js/input/tex/AllPackages.js';
import {EQ} from '../src/math/equations';

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const doc = mathjax.document('', {
	InputJax: new TeX({packages: ['base', 'ams', 'html', 'cancel']}),
	OutputJax: new SVG({fontCache: 'none'}),
});

const out: Record<string, {svg: string; vb: number[]}> = {};
for (const [id, tex] of Object.entries(EQ)) {
	const node = doc.convert(tex, {display: false});
	const svg = adaptor.innerHTML(node);
	const m = svg.match(/viewBox="([^"]+)"/);
	if (!m) throw new Error(`no viewBox for ${id}`);
	if (svg.includes('data-mjx-error') || svg.includes('merror')) throw new Error(`TeX error in ${id}: ${tex}`);
	out[id] = {svg, vb: m[1].split(/\s+/).map(Number)};
}
mkdirSync('src/generated', {recursive: true});
writeFileSync('src/generated/tex.json', JSON.stringify(out, null, 1));
console.log(`tex: ${Object.keys(out).length} equations → src/generated/tex.json`);
