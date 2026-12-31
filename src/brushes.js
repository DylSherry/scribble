/* Brush engine. A stroke is a run of "dabs": a tinted tip stamped along the path.
   ps / pa  how much pressure changes size / opacity (0 none, 1 fully)
   sp       gap between dabs as a share of size     flow   opacity of one dab
   op       default strength of the whole stroke    grain  paper texture the stroke catches on
   tilt     how much wider it gets when the Pencil leans over
   scat     random spread     rot  'any' random, 'dir' follows the stroke     nib  flattened tip at this angle */
export const BRUSHES = [
  ['Pencils', [
    { id: 'colour', name: 'Colouring pencil', tip: 'grit', size: 20, ps: .45, pa: .8, sp: .12, flow: .34, op: 90, grain: 'paper', tilt: 2.4, rot: 'any' },
    { id: 'softp', name: 'Soft pencil', tip: 'grit', size: 34, ps: .35, pa: .85, sp: .1, flow: .2, op: 85, grain: 'paper', tilt: 2, rot: 'any' },
    { id: 'sharp', name: 'Sharp pencil', tip: 'hard', size: 7, ps: .55, pa: .6, sp: .15, flow: .5, op: 95, grain: 'fine', tilt: 3, rot: 'any' },
    { id: 'shader', name: 'Side shader', tip: 'grit', size: 90, ps: .2, pa: .9, sp: .08, flow: .09, op: 80, grain: 'paper', tilt: .8, rot: 'any' },
    { id: 'aqua', name: 'Watercolour pencil', tip: 'soft', size: 30, ps: .4, pa: .7, sp: .1, flow: .22, op: 75, grain: 'fine', tilt: 2, rot: 'any', blend: 'multiply' }]],
  ['Crayon and chalk', [
    { id: 'crayon', name: 'Wax crayon', tip: 'grit', size: 38, ps: .25, pa: .5, sp: .12, flow: .5, op: 95, grain: 'wax', tilt: 1, rot: 'any' },
    { id: 'oil', name: 'Oil pastel', tip: 'grit', size: 60, ps: .3, pa: .35, sp: .1, flow: .7, op: 100, grain: 'weave', tilt: .6, rot: 'any' },
    { id: 'chalk', name: 'Chalk', tip: 'chalk', size: 54, ps: .2, pa: .6, sp: .16, flow: .4, op: 90, grain: 'wax', tilt: .8, rot: 'any' },
    { id: 'charcoal', name: 'Charcoal', tip: 'chalk', size: 44, ps: .5, pa: .7, sp: .07, flow: .26, op: 90, grain: 'paper', tilt: 2, rot: 'any' }]],
  ['Pens', [
    { id: 'fine', name: 'Fineliner', tip: 'hard', size: 7, ps: .1, pa: 0, sp: .12, flow: 1, op: 100 },
    { id: 'gel', name: 'Gel pen', tip: 'hard', size: 13, ps: .3, pa: 0, sp: .1, flow: 1, op: 100 },
    { id: 'brushpen', name: 'Brush pen', tip: 'hard', size: 34, ps: .95, pa: 0, sp: .05, flow: 1, op: 100 },
    { id: 'nib', name: 'Calligraphy pen', tip: 'hard', size: 38, ps: .3, pa: 0, sp: .04, flow: 1, op: 100, nib: -.78 }]],
  ['Markers', [
    { id: 'marker', name: 'Art marker', tip: 'hard', size: 52, ps: .1, pa: 0, sp: .08, flow: 1, op: 62, blend: 'multiply' },
    { id: 'felt', name: 'Felt tip', tip: 'hard', size: 24, ps: .2, pa: .1, sp: .1, flow: .8, op: 88, grain: 'fine' },
    { id: 'high', name: 'Highlighter', tip: 'hard', size: 60, ps: 0, pa: 0, sp: .04, flow: 1, op: 40, nib: -1.2, blend: 'multiply' }]],
  ['Paint', [
    { id: 'wash', name: 'Watercolour', tip: 'soft', size: 90, ps: .6, pa: .5, sp: .06, flow: .13, op: 62, grain: 'cloud', blend: 'multiply' },
    { id: 'gouache', name: 'Gouache', tip: 'brush', size: 56, ps: .6, pa: .15, sp: .04, flow: .5, op: 100, rot: 'dir' },
    { id: 'dry', name: 'Dry brush', tip: 'bristle', size: 74, ps: .4, pa: .5, sp: .025, flow: .3, op: 95, grain: 'weave', rot: 'dir' },
    { id: 'air', name: 'Airbrush', tip: 'mist', size: 150, ps: .2, pa: .9, sp: .06, flow: .08, op: 90 },
    { id: 'spray', name: 'Spray paint', tip: 'speck', size: 130, ps: .1, pa: .7, sp: .08, flow: .4, op: 95, rot: 'any' }]],
  ['Magic', [
    { id: 'glitter', name: 'Glitter', tip: 'gem', size: 80, ps: .2, pa: 0, sp: .1, flow: 1, op: 100, rot: 'any', scat: .5, bit: .16, tint: 'light' },
    { id: 'rainbow', name: 'Rainbow', tip: 'hard', size: 40, ps: .5, pa: 0, sp: .06, flow: 1, op: 95, tint: 'hue' },
    { id: 'starry', name: 'Star trail', tip: 'star', size: 90, ps: .2, pa: 0, sp: .42, flow: 1, op: 100, rot: 'any', scat: .34, bit: .34, tint: 'light' },
    { id: 'bubble', name: 'Bubbles', tip: 'bubble', size: 110, ps: .2, pa: 0, sp: .3, flow: .9, op: 90, scat: .4, bit: .34, tint: 'light' }]]
];
export const ERASERS = [
  { id: 'erase', name: 'Hard eraser', tip: 'hard', size: 60, ps: .4, pa: 0, sp: .07, flow: 1, op: 100 },
  { id: 'erase-soft', name: 'Soft eraser', tip: 'soft', size: 110, ps: .2, pa: .8, sp: .07, flow: .16, op: 100 }
];

export const Engine = (() => {
  const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tips = {}, grains = {};
  // Tips are drawn fresh at close to the size they are used, on a 128-unit grid. Shrinking one big picture made thin lines jagged.
  const tip = (kind, px) => tips[kind + px] || (tips[kind + px] = (() => {
    const T = 128, c = mk(px), g = c.getContext('2d'), m = T / 2; g.scale(px / T, px / T); g.fillStyle = '#000';
    const dot = (x, y, r, a = 1) => { g.globalAlpha = a; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const rad = s => { const q = g.createRadialGradient(m, m, 0, m, m, m); s.forEach(([o, a]) => q.addColorStop(o, `rgba(0,0,0,${a})`)); g.fillStyle = q; g.fillRect(0, 0, T, T); };
    const scatter = (n, r0, r1, a) => { for (let i = 0; i < n; i++) { const t = Math.random() * 7, q = Math.sqrt(Math.random()) * (m - r1); dot(m + Math.cos(t) * q, m + Math.sin(t) * q, r0 + Math.random() * (r1 - r0), a); } };
    if (kind === 'hard') rad([[0, 1], [1 - 3 / px, 1], [1, 0]]); // the edge is always about 1.5 pixels, so it stays crisp at any size
    if (kind === 'soft') rad([[0, 1], [.55, .85], [1, 0]]);
    if (kind === 'mist') rad([[0, 1], [.3, .62], [.6, .2], [1, 0]]);
    if (kind === 'brush') { rad([[0, 1], [.8, .9], [1, 0]]); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { g.globalAlpha = .35 * Math.random(); g.fillRect(0, Math.random() * T, T, 2 + Math.random() * 3); } }
    if (kind === 'grit') { scatter(420, 2, 6, .55); g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; rad([[0, 1], [.7, .95], [1, 0]]); }
    if (kind === 'chalk') scatter(300, 1.5, 7, .6);
    if (kind === 'speck') { for (let i = 0; i < 90; i++) { const t = Math.random() * 7, q = Math.pow(Math.random(), .8) * (m - 3); dot(m + Math.cos(t) * q, m + Math.sin(t) * q, .7 + Math.random() * 1.5, .9); } }
    if (kind === 'bristle') for (let i = 0; i < 46; i++) dot(m + (Math.random() - .5) * 26, 6 + Math.random() * (T - 12), 1 + Math.random() * 3, .5 + Math.random() * .5);
    if (kind === 'gem') { g.translate(m, m); g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * 1.047) * m * .9, Math.sin(i * 1.047) * m * .9); g.fill(); }
    if (kind === 'star') { g.translate(m, m); g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? m * .42 : m * .95; g.lineTo(Math.sin(i * .6283) * r, -Math.cos(i * .6283) * r); } g.fill(); }
    if (kind === 'bubble') { dot(m, m, m * .92, .28); g.globalAlpha = 1; g.lineWidth = 9; g.beginPath(); g.arc(m, m, m * .86, 0, 7); g.stroke(); g.lineCap = 'round'; g.beginPath(); g.arc(m, m, m * .58, 3.5, 4.5); g.stroke(); }
    return c;
  })());

  // Seamless value noise, turned into an alpha map the stroke is cut by.
  const noise = (N, cells) => { const g = new Float32Array(cells * cells).map(Math.random), o = new Float32Array(N * N), s = t => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) { const v = y / N * cells, j = v | 0, b = s(v - j), j1 = (j + 1) % cells; for (let x = 0; x < N; x++) { const u = x / N * cells, i = u | 0, a = s(u - i), i1 = (i + 1) % cells;
      o[y * N + x] = (g[j * cells + i] * (1 - a) + g[j * cells + i1] * a) * (1 - b) + (g[j1 * cells + i] * (1 - a) + g[j1 * cells + i1] * a) * b; } } return o; };
  const grain = kind => grains[kind] || (grains[kind] = (() => {
    const N = 768, c = mk(N), x = c.getContext('2d'), im = x.createImageData(N, N);
    const [mix, lo, hi, min] = { paper: [[[384, .7], [192, .3]], .08, .8, .4], fine: [[[384, .8], [225, .2]], .05, .65, .74], wax: [[[345, .5], [165, .5]], .22, .68, .16], weave: [[[300, .5], [105, .3]], .14, .62, .24], cloud: [[[8, .5], [22, .3], [225, .2]], .2, .75, .5] }[kind];
    const ls = mix.map(([n, w]) => [noise(N, n), w]);
    for (let i = 0; i < N * N; i++) { let v = 0; for (const [a, w] of ls) v += a[i] * w; if (kind === 'weave') v += .1 + .1 * Math.sin((i % N) * Math.PI / 4) * Math.sin((i / N | 0) * Math.PI / 4);
      let t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); t = t * t * (3 - 2 * t); im.data[i * 4 + 3] = 255 * (min + (1 - min) * t); }
    x.putImageData(im, 0, 0); return c;
  })());

  const hsl = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; let h = 0; if (d) h = M === r ? (g - b) / d % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0, l * 100]; };
  // Single-colour strokes are built in black and coloured afterwards: faint dabs of a real colour drift in hue.
  const tinted = (b, col, size) => {
    const T = Math.min(b.tint === 'hue' ? 128 : b.tip === 'hard' ? 512 : 256, Math.max(16, 2 ** Math.ceil(Math.log2(size * (b.scat ? b.bit * 1.5 : 1)))));
    const [h, s, l] = hsl(col); let cols = ['#000'];
    if (b.tint === 'light') cols = [-16, -6, 0, 9, 20, 32].map((d, i) => `hsl(${h + (i - 2) * 5} ${s}% ${Math.min(97, Math.max(4, l + d))}%)`);
    if (b.tint === 'hue') cols = Array.from({ length: 120 }, (_, i) => `hsl(${h + i * 3} ${Math.max(70, s)}% ${Math.min(68, Math.max(48, l))}%)`);
    return cols.map(q => { const c = mk(T), g = c.getContext('2d'); g.fillStyle = q; g.fillRect(0, 0, T, T); g.globalCompositeOperation = 'destination-in'; g.drawImage(tip(b.tip, T), 0, 0); return c; });
  };

  // Follows the Pencil and asks for a dab at even gaps. Brushes and blenders both build on it.
  class Path {
    constructor() { Object.assign(this, { pts: [], left: 0, dist: 0, box: null }); }
    grow(x, y, r) { const q = this.box; if (!q) this.box = [x - r, y - r, x + r, y + r]; else { q[0] = Math.min(q[0], x - r); q[1] = Math.min(q[1], y - r); q[2] = Math.max(q[2], x + r); q[3] = Math.max(q[3], y + r); } }
    // Curve through the midpoints of the raw samples, so fast strokes stay smooth.
    add(x, y, p, t = 0) {
      const P = this.pts; P.push([x, y, p, t]); const n = P.length;
      if (n === 1) { this.dab(x, y, p, t, 0); return; }
      const m = (a, b) => a.map((v, i) => (v + b[i]) / 2), A = n === 2 ? P[0] : m(P[n - 3], P[n - 2]), C = P[n - 2], B = m(P[n - 2], P[n - 1]);
      this.curve(A, C, B);
    }
    curve(A, C, B) {
      const len = Math.hypot(C[0] - A[0], C[1] - A[1]) + Math.hypot(B[0] - C[0], B[1] - C[1]); if (len < .01) return;
      const n = Math.max(1, Math.ceil(len / 1.5)); let [px, py] = A;
      for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t, q = k => u * u * A[k] + 2 * u * t * C[k] + t * t * B[k], x = q(0), y = q(1), d = Math.hypot(x - px, y - py);
        this.dist += d; this.left -= d; let guard = 4; while (this.left <= 0 && guard--) this.left += this.dab(x, y, q(2), q(3), Math.atan2(y - py, x - px)); if (this.left < 0) this.left = 0; px = x; py = y; }
    }
    end() { const P = this.pts, n = P.length; if (n > 1) { const a = P[n - 2], b = P[n - 1], m = a.map((v, i) => (v + b[i]) / 2); this.curve(m, m, b); } }
    take() { const b = this.box; this.box = null; return b; }
  }

  class Stroke extends Path {
    constructor(ctx, b, size, col, turn = 0, unit = 1) { super(); Object.assign(this, { ctx, b, size, turn, unit, tips: tinted(b, col, size) }); } // unit: canvas pixels per page unit
    dab(x, y, p, t, dir) {
      const b = this.b, c = this.ctx, pr = Math.min(1, Math.pow(p * 1.45, .85));
      let s = this.size * (1 - b.ps + b.ps * pr), a = b.flow * (1 - b.pa + b.pa * pr);
      if (b.tilt) { s *= 1 + t * b.tilt; a *= 1 - t * .45; }
      const next = Math.max(.7, s * b.sp);
      if (b.scat) { const q = Math.sqrt(Math.random()) * s * b.scat, w = Math.random() * 7; x += Math.cos(w) * q; y += Math.sin(w) * q; s *= b.bit * (.5 + Math.random()); }
      const n = this.tips.length, im = this.tips[n === 1 ? 0 : b.tint === 'hue' ? (this.dist / 6 / this.unit | 0) % n : Math.random() * n | 0];
      c.globalAlpha = Math.min(1, a);
      const r = b.nib != null ? b.nib - this.turn : // a pen nib keeps its angle to the hand, not the page
        b.rot === 'any' ? Math.random() * 6.28 : b.rot === 'dir' ? dir : 0;
      if (r) { const k = Math.cos(r), q = Math.sin(r); c.setTransform(k, q, -q, k, x, y); } else c.setTransform(1, 0, 0, 1, x, y);
      const h = b.nib != null ? s * .24 : s; c.drawImage(im, -s / 2, -h / 2, s, h);
      this.grow(x, y, s * .72 + 2); return next;
    }
  }
  const patterns = new Map();
  const cut = (ctx, kind, x, y, w, h, k = 1) => { const key = kind; let p = patterns.get(key); if (!p) patterns.set(key, p = ctx.createPattern(grain(kind), 'repeat')); p.setTransform(new DOMMatrix().scale(k)); ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = p; ctx.fillRect(x, y, w, h); ctx.globalCompositeOperation = 'source-over'; };

  const dye = (ctx, b, col, x, y, w, h) => { if (b.tint) return; ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = col; ctx.fillRect(x, y, w, h); ctx.globalCompositeOperation = 'source-over'; };

  const preview = (canvas, b, col) => {
    const w = canvas.width, h = canvas.height, raw = mk(w, h), size = Math.min(h * .62, Math.max(5, b.size * .75)), s = new Stroke(raw.getContext('2d'), b, size, col);
    for (let i = 0; i <= 30; i++) { const t = i / 30; s.add(w * .09 + t * w * .82, h * .5 + Math.sin(t * 6.28) * h * .16, .12 + .75 * Math.sin(t * 3.14)); } s.end();
    const g = canvas.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(raw, 0, 0); dye(g, b, col, 0, 0, w, h); if (b.grain) cut(g, b.grain, 0, 0, w, h);
  };
  // The real brush at a chosen size and strength, for the picture shown while a slider moves.
  const sample = (canvas, b, size, col, op, k) => {
    const w = canvas.width, h = canvas.height, raw = mk(w, h), s = new Stroke(raw.getContext('2d'), b, size, col), g = canvas.getContext('2d'), t = mk(w, h), q = t.getContext('2d');
    for (let i = 0; i <= 24; i++) { const k = i / 24; s.add(w * (.24 + k * .52), h * (.5 - Math.sin(k * 6.28) * .16), .62); } s.end();
    q.drawImage(raw, 0, 0); dye(q, b, col, 0, 0, w, h); if (b.grain) cut(q, b.grain, 0, 0, w, h, k);
    g.clearRect(0, 0, w, h); g.globalAlpha = op; g.drawImage(t, 0, 0); g.globalAlpha = 1;
  };
  return { grain, sample, Path, Stroke, cut, dye, preview, mk };
})();
