import { expect, test } from 'vitest';
import { BLENDERS, Blend } from '../src/blend.js';

const W = 200, H = 100;
const page = (at: (x: number, y: number) => number[]) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.set(at(x, y), (y * W + x) * 4); return d; };
const px = (d: Uint8ClampedArray, x: number, y: number) => [...d.slice((y * W + x) * 4, (y * W + x) * 4 + 4)];
const RED = [230, 40, 40, 255], BLUE = [30, 60, 220, 255];
const halves = () => page((x) => (x < 100 ? RED : BLUE));
const rub = (data: Uint8ClampedArray, k: number, opts = {}) => { const s = new Blend({ data, w: W, h: H, ...opts }, BLENDERS[k], 40, 1); for (let i = 0; i <= 60; i++) s.add(60 + 80 * Math.abs(Math.sin(i / 5)), 50, .6); s.end(); };

for (const [k, name] of ['soften', 'smudge'].entries()) {
  test(`${name} mixes two colours and keeps them solid`, () => {
    const d = halves(); rub(d, k);
    const mixed = Array.from({ length: 80 }, (_, i) => px(d, 60 + i, 50)).filter((m) => m[0] > 80 && m[0] < 210 && m[2] > 80 && m[2] < 200);
    expect(mixed.length).toBeGreaterThan(5);
    for (let x = 0; x < W; x++) expect(px(d, x, 50)[3]).toBe(255);
    expect(px(d, 100, 5)).toEqual(BLUE);
  });
  test(`${name} never takes colour from, or puts it in, another shape`, () => {
    const d = halves(), ids = new Int32Array(W * H).map((_, i) => (i % W < 100 ? 1 : 2)); rub(d, k, { ids, id: 1 });
    for (let x = 0; x < W; x++) px(d, x, 50).forEach((v, c) => expect(Math.abs(v - (x < 100 ? RED : BLUE)[c])).toBeLessThanOrEqual(1));
  });
  test(`${name} leaves blank paper blank and does not grey a colour`, () => {
    const d = page(() => [0, 0, 0, 0]); rub(d, k); expect(d.every((v) => v === 0)).toBe(true);
    const e = page((x) => (x < 100 ? RED : [0, 0, 0, 0])); rub(e, k); const m = px(e, 100, 50); expect(m[3]).toBeGreaterThan(20); expect(m[3]).toBeLessThan(250); expect(Math.abs(m[0] - 230)).toBeLessThan(5);
  });
  test(`${name} copes with the edge of the page`, () => { const d = halves(), s = new Blend({ data: d, w: W, h: H }, BLENDERS[k], 40, 1); for (let i = 0; i < 40; i++) s.add(-20 + i * 6, -5 + i * 3, .5); s.end(); expect(px(d, 0, 0)[3]).toBe(255); });
  test(`${name} only reports pixels it has loaded`, () => {
    let seen = [W, H, 0, 0]; const load = (a: number, b: number, c: number, d: number) => { seen = [Math.min(seen[0], a), Math.min(seen[1], b), Math.max(seen[2], c), Math.max(seen[3], d)]; };
    for (const size of [40, 41]) { const s = new Blend({ data: halves(), w: W, h: H, load }, BLENDERS[k], size, 1); s.add(100.3, 50.7, .5); s.add(112.2, 52.4, .5); s.end(); const b = s.take()!; expect(b[0]).toBeGreaterThanOrEqual(seen[0]); expect(b[1]).toBeGreaterThanOrEqual(seen[1]); expect(b[2]).toBeLessThanOrEqual(seen[2]); expect(b[3]).toBeLessThanOrEqual(seen[3]); }
  });
}
