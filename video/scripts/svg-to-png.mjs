import {Resvg} from '@resvg/resvg-js';
import {readFileSync, writeFileSync, mkdirSync, readdirSync} from 'node:fs';
import {join, basename} from 'node:path';

const [srcDir, outDir, width = '1600'] = process.argv.slice(2);
mkdirSync(outDir, {recursive: true});
for (const f of readdirSync(srcDir).filter((n) => n.endsWith('.svg'))) {
  const svg = readFileSync(join(srcDir, f), 'utf8');
  const png = new Resvg(svg, {
    fitTo: {mode: 'width', value: Number(width)},
    font: {loadSystemFonts: true, defaultFontFamily: 'Nirmala UI'},
  }).render().asPng();
  writeFileSync(join(outDir, basename(f, '.svg') + '.png'), png);
  console.log(f, svg.length, 'bytes');
}
