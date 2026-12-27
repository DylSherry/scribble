/* Blending works on the colour that is already on the page.
   soft    averages each spot with its surroundings, so neighbouring colours melt together
   smudge  picks colour up and drags it along the stroke
   Mixing uses squared values, which keeps blends bright instead of muddy, and weights by
   opacity, so bare paper lightens a colour without turning it grey. */
import { Engine } from './brushes.js';

export const BLENDERS = [
  { id: 'mix-soft', name: 'Soften', tip: 'Draw over colours to melt them together.', size: 80, op: 70, sp: .12 },
  { id: 'mix-smudge', name: 'Smudge', tip: 'Drags colour along with your stroke, like a finger on chalk.', size: 60, op: 75, sp: .05 }
];

export class Blend extends Engine.Path {
  /** data: RGBA bytes of a w x h page. ids/id: only touch pixels where ids[i] === id. load(x0,y0,x1,y1) runs before pixels are read. */
  constructor({ data, w, h, ids = null, id = 0, load = (x0, y0, x1, y1) => {} }, b, size, strength) {
    super(); Object.assign(this, { data, w, h, ids, id, load, strength, smudge: b.id === 'mix-smudge' });
    const d = this.d = Math.max(4, Math.round(size)), r = this.r = this.smudge ? 0 : Math.max(2, Math.round(d * .13)), n = this.n = d + 2 * r;
    this.step = Math.max(1, d * b.sp); this.a = new Float32Array(n * n * 5); this.t = new Float32Array(this.smudge ? 0 : n * n * 5); this.hold = this.smudge ? new Float32Array(d * d * 5) : null;
    this.shape = new Float32Array(d * d); const m = (d - 1) / 2;
    for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) { const q = Math.max(0, 1 - Math.hypot(x - m, y - m) / (d / 2)), e = Math.min(1, q / .6); this.shape[y * d + x] = e * e * (3 - 2 * e); }
  }
  // Copy the area under the brush into this.a as [r, g, b, opacity, counts?].
  read(x0, y0) {
    const { a, n, w, h, data: D, ids, id } = this; a.fill(0); this.load(Math.max(0, x0), Math.max(0, y0), Math.min(w, x0 + n), Math.min(h, y0 + n));
    for (let y = Math.max(0, -y0); y < n && y + y0 < h; y++) for (let x = Math.max(0, -x0); x < n && x + x0 < w; x++) {
      const i = (y + y0) * w + x + x0; if (ids && ids[i] !== id) continue;
      const o = (y * n + x) * 5, p = i * 4, k = D[p + 3] / 255; a[o] = D[p] * D[p] * k; a[o + 1] = D[p + 1] * D[p + 1] * k; a[o + 2] = D[p + 2] * D[p + 2] * k; a[o + 3] = k; a[o + 4] = 1;
    }
  }
  // Running-sum box blur, once across and once down.
  blur() {
    const { n, r } = this, pass = (s, t, u, v) => { for (let j = 0; j < n; j++) for (let c = 0; c < 5; c++) { const b = j * v * 5 + c, k = u * 5; let q = 0; for (let i = 0; i < r; i++) q += s[b + i * k]; for (let i = 0; i < n; i++) { if (i + r < n) q += s[b + (i + r) * k]; if (i - r - 1 >= 0) q -= s[b + (i - r - 1) * k]; t[b + i * k] = q; } } };
    pass(this.a, this.t, 1, n); this.b ||= new Float32Array(n * n * 5); pass(this.t, this.b, n, 1);
  }
  dab(cx, cy, p) {
    const { d, r, n, w, data: D, shape, hold, a } = this, x0 = Math.round(cx - d / 2) - r, y0 = Math.round(cy - d / 2) - r;
    const force = this.strength * (.3 + .7 * Math.min(1, p * 1.5)); this.read(x0, y0); if (!hold) this.blur(); const s = hold || this.b;
    for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
      const o = ((y + r) * n + x + r) * 5; if (!a[o + 4]) continue;
      const q = hold ? (y * d + x) * 5 : o, k = shape[y * d + x] * force;
      if (hold && !hold[q + 4]) { for (let c = 0; c < 5; c++) hold[q + c] = a[o + c]; continue; }
      if (k > .002) {
        const m = 1 / s[q + 4], A = a[o + 3] + (s[q + 3] * m - a[o + 3]) * k, i = ((y + y0 + r) * w + x + x0 + r) * 4;
        if (A < .003) D[i + 3] = 0; else { for (let c = 0; c < 3; c++) D[i + c] = Math.sqrt(Math.max(0, a[o + c] + (s[q + c] * m - a[o + c]) * k) / A); D[i + 3] = A * 255; }
      }
      if (hold) for (let c = 0; c < 4; c++) hold[q + c] += (a[o + c] - hold[q + c]) * .12;
    }
    this.grow(x0 + r + d / 2, y0 + r + d / 2, d / 2); // exactly the pixels loaded, never more
    return this.step;
  }
}
