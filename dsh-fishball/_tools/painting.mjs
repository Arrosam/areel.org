// Writes the still versions of the welcome painting from assets/painting.js, for reduced motion and no scripts.
// After changing the painting, run: node painting.mjs && node version.mjs --keep origin/main
import { readFileSync, writeFileSync } from 'node:fs';
import { current } from './assets.mjs';

const asset = name => new URL('../' + current('assets/' + name), import.meta.url);
const sizes = { phone: [390, 760], desk: [1440, 860], wide: [1920, 860] };
const source = readFileSync(asset('painting.js'), 'utf8');
const { composePainting, paintingTones } = new Function(`${source}; return { composePainting, paintingTones };`)();

for (const [theme, tone] of Object.entries(paintingTones)) for (const [name, [w, h]] of Object.entries(sizes)) {
  const paths = composePainting(w, h, tone).shapes.map(({ d, fill, stroke, width, alpha }) =>
    `<path d="${d}"${fill ? ` fill="${fill}"` : ` fill="none" stroke="${stroke}" stroke-width="${Math.round(width * 10) / 10}"`}${alpha ? ` opacity="${alpha.toFixed(2)}"` : ''}/>`);
  const file = `welcome-${name}-${theme}.svg`;
  const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n${paths.join('\n')}\n</svg>\n`;
  writeFileSync(asset(file), text);
  console.log(file, text.length);
}
