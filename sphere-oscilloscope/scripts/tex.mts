// TeX → SVG at build time (MathJax 3, glyphs as inline paths). Writes out/tex.json:
// {id: {svg, vb: [x, y, w, h]}}, viewBox units of 1/1000 em. src/tex.py turns them into beam outlines.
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
	InputJax: new TeX({packages: ['base', 'ams', 'html']}),
	OutputJax: new SVG({fontCache: 'none'}),
});
const out: Record<string, {svg: string; vb: number[]}> = {};
for (const [id, tex] of Object.entries(EQ)) {
	const svg = adaptor.innerHTML(doc.convert(tex, {display: false}));
	const m = svg.match(/viewBox="([^"]+)"/);
	if (!m || svg.includes('merror')) throw new Error(`TeX error in ${id}: ${tex}`);
	out[id] = {svg, vb: m[1].split(/\s+/).map(Number)};
}
mkdirSync('out', {recursive: true});
writeFileSync('out/tex.json', JSON.stringify(out, null, 1));
console.log(`tex: ${Object.keys(out).length} formulas → out/tex.json`);
