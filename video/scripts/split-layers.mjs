// Splits each id="layer-*" element of the built story SVGs into its own full-canvas SVG,
// so the intro can animate the authored artwork piece by piece.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const storyDir = join(root, '..', 'design', 'story');

const elementAt = (svg, start) => {
  const open = svg.slice(start).match(/^<(\w+)[^>]*?(\/?)>/);
  if (open[2] === '/') return svg.slice(start, start + open[0].length);
  const tag = open[1];
  const re = new RegExp(`<${tag}(?=[\\s/>])[^>]*?(/?)>|</${tag}>`, 'g');
  re.lastIndex = start;
  let depth = 0;
  for (let m; (m = re.exec(svg)); ) {
    if (m[0].startsWith('</')) depth--;
    else if (m[1] !== '/') depth++;
    if (depth === 0) return svg.slice(start, re.lastIndex);
  }
  throw new Error('unbalanced svg');
};

for (const file of ['02-slips', '03-registers']) {
  const svg = readFileSync(join(storyDir, `${file}.svg`), 'utf8');
  const head = svg.match(/^<svg[^>]*>/)[0];
  const defs = elementAt(svg, svg.indexOf('<defs>'));
  const outDir = join(root, 'public', 'layers', file);
  mkdirSync(outDir, {recursive: true});
  for (const m of svg.matchAll(/<\w+ id="layer-([a-z0-9]+)"/g)) {
    writeFileSync(join(outDir, `${m[1]}.svg`), `${head}${defs}${elementAt(svg, m.index)}</svg>`);
  }
  console.log(`split ${file}`);
}
