// Turns every <text> in design/story/src/*.svg into glyph outlines (HarfBuzz-shaped, so Devanagari
// conjuncts and matras are correct) and writes self-contained SVGs to design/story/.
import * as hb from 'harfbuzzjs';
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fontDir = join(root, 'public', 'fonts');
const srcDir = join(root, '..', 'design', 'story', 'src');
const outDir = join(root, '..', 'design', 'story');

const fontFiles = {
  'mukta-400': 'Mukta-Regular.ttf',
  'mukta-600': 'Mukta-SemiBold.ttf',
  'mukta-700': 'Mukta-Bold.ttf',
  'tiro-400': 'TiroDevanagariHindi-Regular.ttf',
};
const fonts = {};
for (const [key, file] of Object.entries(fontFiles)) {
  const face = new hb.Face(new hb.Blob(readFileSync(join(fontDir, file))));
  fonts[key] = {font: new hb.Font(face), upem: face.upem};
}

const attr = (attrs, name) => attrs.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const round = (n) => Math.round(n * 100) / 100;

const outline = (attrs, content) => {
  const family = attr(attrs, 'font-family') ?? '';
  const weight = attr(attrs, 'font-weight') ?? '400';
  const key = family.includes('Tiro') ? 'tiro-400' : `mukta-${weight}`;
  const {font, upem} = fonts[key];
  const size = Number(attr(attrs, 'font-size') ?? 16);
  const x = Number(attr(attrs, 'x') ?? 0);
  const y = Number(attr(attrs, 'y') ?? 0);
  const anchor = attr(attrs, 'text-anchor') ?? 'start';
  const keep = ['fill', 'opacity', 'transform', 'id', 'class']
    .map((n) => [n, attr(attrs, n)])
    .filter(([, v]) => v !== undefined)
    .map(([n, v]) => `${n}="${v}"`)
    .join(' ');

  const buffer = new hb.Buffer();
  buffer.addText(decode(content));
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  const glyphs = buffer.getGlyphInfosAndPositions();

  let pen = 0;
  const parts = [];
  for (const g of glyphs) {
    const d = font.glyphToPath(g.codepoint);
    if (d) {
      const gx = pen + (g.xOffset ?? 0);
      const gy = g.yOffset ?? 0;
      parts.push(gx || gy ? `<path transform="translate(${gx} ${gy})" d="${d}"/>` : `<path d="${d}"/>`);
    }
    pen += g.xAdvance ?? 0;
  }
  const s = size / upem;
  const width = pen * s;
  const startX = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
  return `<g ${keep} aria-label="${content}"><g transform="translate(${round(startX)} ${round(y)}) scale(${round(s * 1e5) / 1e5} ${-round(s * 1e5) / 1e5})">${parts.join('')}</g></g>`;
};

for (const file of readdirSync(srcDir).filter((f) => f.endsWith('.svg'))) {
  const src = readFileSync(join(srcDir, file), 'utf8');
  const out = src.replace(/<text([^>]*)>([^<]*)<\/text>/g, (_, attrs, content) => outline(attrs, content));
  writeFileSync(join(outDir, file), out);
  console.log(`${file}: ${(Buffer.byteLength(out) / 1024).toFixed(1)} KB`);
}
