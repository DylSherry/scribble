// Draws icon.svg at the sizes phones need.
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const svg = readFileSync('icon.svg', 'utf8');
mkdirSync('public', { recursive: true });
for (const [file, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]]) writeFileSync(`public/${file}.png`, new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng());
console.log('Icons drawn.');
