// The picture of a station for shared links: its name as large as it fits, in its colours, beside the woven band.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import letters from '../data/letters.json';
const W = 1200, H = 630, SIDE = 58, WIDE = 870, CAP = 675; // the height of a capital, in thousandths of the size
const long = (s) => [...s].reduce((n, c) => n + letters[c][0], 0);
const line = (s) => { let x = 0; return [...s].map((c) => { const [w, d] = letters[c], g = d && `<path transform="translate(${x})" d="${d}"/>`; x += w; return g; }).join(''); };
// Every way to break the name into up to three lines; the one that lets the letters be largest wins.
function lines(name) {
  const w = name.split(' '), ways = [[name]];
  for (let i = 1; i < w.length; i++) { ways.push([w.slice(0, i).join(' '), w.slice(i).join(' ')]); for (let j = i + 1; j < w.length; j++) ways.push([w.slice(0, i).join(' '), w.slice(i, j).join(' '), w.slice(j).join(' ')]); }
  return ways.map((l) => [Math.min((WIDE * 1000) / Math.max(...l.map(long)), 400 / (CAP / 1000 + (l.length - 1) * 0.9), 330), l]).sort((a, b) => b[0] - a[0])[0];
}
let band; // where the threads of the band are, taken from the main picture
const threads = () => (band ??= sharp(readFileSync('src/data/weave.png')).greyscale().threshold(170).toColourspace('b-w').raw().toBuffer({ resolveWithObject: true }));
// Drawn once and kept in .cards between publishes. The number changes when the drawing does.
const KEPT = '.cards/', DRAWING = 1; mkdirSync(KEPT, { recursive: true }); sharp.concurrency(1);
export async function card(s) {
  const at = KEPT + createHash('sha1').update([DRAWING, s.name, s.bg, s.ink].join('|')).digest('hex') + '.png';
  try { return readFileSync(at); } catch {}
  const png = await draw(s); writeFileSync(at, png); return png;
}
async function draw({ name, bg, ink }) {
  const [size, l] = lines(name), k = size / 1000, step = 900 * k, { data, info } = await threads(), rgb = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16)), px = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) if (data[i * info.channels]) px.set([...rgb, 255], i * 4);
  const words = l.map((s, i) => `<g transform="translate(${SIDE} ${SIDE + CAP * k + i * step}) scale(${k})">${line(s)}</g>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${bg}"/><g fill="${ink}">${words}<g transform="translate(${SIDE} 572) scale(.05)">${line('Eteris')}</g></g></svg>`;
  return sharp(Buffer.from(svg)).composite([{ input: px, raw: { width: info.width, height: info.height, channels: 4 }, left: W - info.width, top: 0 }]).png({ palette: true, colours: 16 }).toBuffer();
}
