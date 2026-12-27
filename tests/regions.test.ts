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
