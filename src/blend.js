/* Blending works on the colour that is already on the page.
   soft    averages each spot with its surroundings, so neighbouring colours melt together
   smudge  picks colour up and drags it along the stroke
   Mixing uses squared values, which keeps blends bright instead of muddy, and weights by
   opacity, so bare paper lightens a colour without turning it grey. */
import { Engine } from './brushes.js';

export const BLENDERS = [
  { id: 'mix-soft', name: 'Soften', tip: 'Draw over colours to melt them together.', size: 80, op: 70, sp: .12 },
  { id: 'mix-smudge', name: 'Smudge', tip: 'Drags colour along with your stroke, like a finger on chalk.', size: 60, op: 75, sp: .07 }
];

const ROOT = new Uint8Array(65026).map((_, i) => Math.round(Math.sqrt(i))); // square roots, looked up

export class Blend extends Engine.Path {
  /** data: RGBA bytes of a w x h page. ids/id: only touch pixels where ids[i] === id. The ids may be coarser than the page: q page pixels to one id, idw ids to a row. load(x0,y0,x1,y1) runs before pixels are read. */
  constructor({ data, w, h, ids = null, id = 0, q = 1, idw = w, load = (x0, y0, x1, y1) => {} }, b, size, strength) {
    super(); Object.assign(this, { data, w, h, ids, id, q, idw, load, strength, smudge: b.id === 'mix-smudge' });
    const d = this.d = Math.max(4, Math.round(size)), r = this.r = this.smudge ? 0 : Math.max(2, Math.round(d * .13)), n = this.n = d + 2 * r;
    // What a brush mixes in is always smoother than the page, so big brushes hold it on a coarser grid and read it back smoothly.
    const f = this.f = d > 300 ? 4 : d > 180 ? 3 : d > 90 ? 2 : 1, nc = this.nc = Math.ceil(n / f) + 1, size5 = nc * nc * 5;
    this.step = Math.max(1, d * b.sp); this.g = new Float32Array(size5); this.t = new Float32Array(this.smudge ? 0 : size5); this.b = new Float32Array(size5);
    this.shape = new Float32Array(d * d); this.from = new Int32Array(d); const m = (d - 1) / 2; // from: where the round brush starts on each row
    for (let y = 0; y < d; y++) { this.from[y] = Math.max(0, Math.floor(m - Math.sqrt(Math.max(0, d * d / 4 - (y - m) ** 2)))); for (let x = 0; x < d; x++) { const q = Math.max(0, 1 - Math.hypot(x - m, y - m) / (d / 2)), e = Math.min(1, q / .6); this.shape[y * d + x] = e * e * (3 - 2 * e); } }
  }
  // Add up the area under the brush into a grid of [r, g, b, opacity, how many pixels].
  read(x0, y0) {
    const { g, n, w, h, data: D, ids, id, q, idw, f, nc } = this, ya = Math.max(0, -y0), yb = Math.min(n, h - y0), xa = Math.max(0, -x0), xb = Math.min(n, w - x0); g.fill(0); this.load(Math.max(0, x0), Math.max(0, y0), Math.min(w, x0 + n), Math.min(h, y0 + n));
    for (let y = ya; y < yb; y++) { const row = ids ? ((y + y0) / q | 0) * idw : 0, gr = (y / f | 0) * nc; let p = ((y + y0) * w + xa + x0) * 4;
      for (let x = xa; x < xb; x++, p += 4) { if (ids && ids[row + ((x + x0) / q | 0)] !== id) continue; const c = (gr + (x / f | 0)) * 5; g[c + 4]++; const al = D[p + 3]; if (!al) continue; const k = al / 255, R = D[p], G = D[p + 1], B = D[p + 2]; g[c] += R * R * k; g[c + 1] += G * G * k; g[c + 2] += B * B * k; g[c + 3] += k; } }
  }
  // Running-sum box blur, once across and once down.
  blur() {
    const n = this.nc, r = Math.max(1, Math.round(this.r / this.f)), pass = (s, t, u, v) => { for (let j = 0; j < n; j++) for (let c = 0; c < 5; c++) { const b = j * v * 5 + c, k = u * 5; let q = 0; for (let i = 0; i < r; i++) q += s[b + i * k]; for (let i = 0; i < n; i++) { if (i + r < n) q += s[b + (i + r) * k]; if (i - r - 1 >= 0) q -= s[b + (i - r - 1) * k]; t[b + i * k] = q; } } };
    pass(this.g, this.t, 1, n); pass(this.t, this.b, n, 1);
  }
  dab(cx, cy, p) {
    const { d, r, w, h, data: D, shape, from, f, nc, g, b: S, ids, id, q, idw } = this, x0 = Math.round(cx - d / 2) - r, y0 = Math.round(cy - d / 2) - r, first = !this.begun, px = x0 + r, py = y0 + r;
    const force = this.strength * (.3 + .7 * Math.min(1, p * 1.5)); this.read(x0, y0); if (!this.smudge) this.blur(); else if (first) S.set(g); this.begun = true;
    if (!(this.smudge && first)) for (let y = Math.max(0, -py), yb = Math.min(d, h - py); y < yb; y++) {
      const row = ids ? ((y + py) / q | 0) * idw : 0, v = Math.max(0, (y + r + .5) / f - .5), j = v | 0, gy = v - j, J = j * nc * 5, xa = Math.max(from[y], -px), xb = Math.min(d - from[y], w - px);
      for (let x = xa; x < xb; x++) {
        const k = shape[y * d + x] * force; if (k <= .002) continue; if (ids && ids[row + ((x + px) / q | 0)] !== id) continue;
        let s0, s1, s2, s3, s4;
        if (f === 1) { const o = J + (x + r) * 5; s0 = S[o]; s1 = S[o + 1]; s2 = S[o + 2]; s3 = S[o + 3]; s4 = S[o + 4]; }
        else { const u = Math.max(0, (x + r + .5) / f - .5), i = u | 0, e = u - i, o = J + i * 5, l = o + 5, m = o + nc * 5, z = m + 5, A = (1 - e) * (1 - gy), B = e * (1 - gy), C = (1 - e) * gy, E = e * gy;
          s0 = S[o] * A + S[l] * B + S[m] * C + S[z] * E; s1 = S[o + 1] * A + S[l + 1] * B + S[m + 1] * C + S[z + 1] * E; s2 = S[o + 2] * A + S[l + 2] * B + S[m + 2] * C + S[z + 2] * E; s3 = S[o + 3] * A + S[l + 3] * B + S[m + 3] * C + S[z + 3] * E; s4 = S[o + 4] * A + S[l + 4] * B + S[m + 4] * C + S[z + 4] * E; }
        if (s4 < .01) continue; // nothing picked up here yet
        const i = ((y + py) * w + x + px) * 4, a3 = D[i + 3] / 255, m = k / s4, keep = 1 - k, al = a3 * keep + s3 * m; if (al < .003) { D[i + 3] = 0; continue; }
        const c = a3 * keep, R = D[i], G = D[i + 1], B = D[i + 2]; D[i] = ROOT[Math.min(65025, (R * R * c + s0 * m) / al + .5 | 0)]; D[i + 1] = ROOT[Math.min(65025, (G * G * c + s1 * m) / al + .5 | 0)]; D[i + 2] = ROOT[Math.min(65025, (B * B * c + s2 * m) / al + .5 | 0)]; D[i + 3] = al * 255;
      }
    }
    // A smudge slowly swaps what it carries for what it passes over. Spots with nothing yet take what they find.
    if (this.smudge && !first) for (let c = 0; c < S.length; c += 5) { const m = g[c + 4]; if (!m) continue; if (!S[c + 4]) { for (let e = 0; e < 5; e++) S[c + e] = g[c + e]; continue; } const z = S[c + 4] / m * .12; S[c] += g[c] * z - S[c] * .12; S[c + 1] += g[c + 1] * z - S[c + 1] * .12; S[c + 2] += g[c + 2] * z - S[c + 2] * .12; S[c + 3] += g[c + 3] * z - S[c + 3] * .12; }
    this.grow(px + d / 2, py + d / 2, d / 2); // exactly the pixels loaded, never more
    return this.step;
  }
}
