import { expect, test } from 'vitest';
import { regions } from '../src/regions.js';

const W = 60, H = 40;
const page = (ink: (x: number, y: number) => boolean) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink(x, y)) d[(y * W + x) * 4 + 3] = 255; return d; };

test('a line splits a page into two areas that meet under it', () => {
  const { lab, boxes } = regions(page((x) => x >= 28 && x < 32), W, H); const at = (x: number, y: number) => lab[y * W + x];
  expect(boxes.length).toBe(3); expect(at(5, 5)).not.toBe(at(50, 5)); expect(at(5, 5)).toBe(at(29, 20)); expect(at(50, 5)).toBe(at(30, 20));
  expect(boxes[at(5, 5)]).toEqual([0, 0, 30, H]); expect(boxes[at(50, 5)]).toEqual([30, 0, W, H]); expect([...lab].every((v) => v > 0)).toBe(true);
});
test('specks join the area around them and U shapes stay one area', () => {
  const speck = regions(page((x, y) => Math.max(Math.abs(x - 20), Math.abs(y - 20)) === 2), W, H); expect(speck.boxes.length).toBe(2);
  const u = regions(page((x, y) => x > 20 && x < 24 && y < 30), W, H); expect(u.boxes.length).toBe(2);
});
test('blank paper is one area and solid ink does not break it', () => {
  expect(regions(page(() => false), W, H).boxes[1]).toEqual([0, 0, W, H]); const solid = regions(page(() => true), W, H); expect(solid.boxes[solid.lab[0]]).toEqual([0, 0, W, H]);
});

const big = (ink: (x: number, y: number) => boolean) => { const d = new Uint8ClampedArray(400 * 300 * 4); for (let y = 0; y < 300; y++) for (let x = 0; x < 400; x++) if (ink(x, y)) d[(y * 400 + x) * 4 + 3] = 255; return d; };
const ring = (gap: number) => big((x, y) => { const r = Math.hypot(x - 200, y - 150); return r > 97 && r < 102 && !(x > 200 && Math.abs(y - 150) < gap / 2); });
test('a small break in an outline is closed, a wide one is left open', () => {
  const same = (gap: number, close: number) => { const { lab } = regions(ring(gap), 400, 300, close); return lab[150 * 400 + 200] === lab[5 * 400 + 5]; };
  expect(same(12, 0)).toBe(true); expect(same(12, 9)).toBe(false); expect(same(60, 9)).toBe(true); expect(same(0, 9)).toBe(false);
});
test('closing gaps does not chop up thin or tapering shapes', () => {
  const band = regions(big((x, y) => { const m = 150 + Math.sin(x / 20) * 30, w = 8 + Math.sin(x / 7) * 3; return Math.abs(Math.abs(y - m) - w) < 2; }), 400, 300, 9); const b = new Set<number>(); for (let x = 5; x < 395; x += 5) b.add(band.lab[Math.round(150 + Math.sin(x / 20) * 30) * 400 + x]); expect(b.size).toBe(1);
  const tri = regions(big((x, y) => { const w = (x - 40) * .4; return x > 38 && x < 340 && (Math.abs(Math.abs(y - 150) - w) < 2.5 || (x > 335 && Math.abs(y - 150) < w)); }), 400, 300, 9); const t = new Set<number>(); for (let x = 60; x < 330; x += 10) t.add(tri.lab[150 * 400 + x]); expect(t.size).toBe(1);
});
