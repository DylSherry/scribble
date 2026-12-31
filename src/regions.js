/* Finds every enclosed area of a page, so colour can stay inside the lines.
   Gives each pixel an area number, plus the rectangle around each area.
   gap: outlines on imported pictures often have tiny breaks. Two roomy areas joined only by an opening
   narrower than twice this many pixels are treated as separate. 0 leaves openings alone. */
const label = (N, W, free) => { // number the joined-up runs of free pixels
  const L = new Int32Array(N), par = [0]; let n = 0; const root = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let i = 0, x = 0; i < N; i++, x = x + 1 === W ? 0 : x + 1) {
    if (!free(i)) continue; const a = x ? L[i - 1] : 0, b = i >= W ? L[i - W] : 0;
    if (a && b) { L[i] = a; if (a !== b) { const p = root(a), q = root(b); if (p !== q) par[Math.max(p, q)] = Math.min(p, q); } } else if (a || b) L[i] = a || b; else { par.push(++n); L[i] = n; }
  }
  for (let i = 0; i < N; i++) if (L[i]) L[i] = root(L[i]); return { L, n };
};
const spread = (L, q, tail, W, N, may) => { // grow numbered pixels outwards, all at the same speed
  let head = 0; const go = (j, v) => { if (!L[j] && may(j)) { L[j] = v; q[tail++] = j; } };
  while (head < tail) { const i = q[head++], v = L[i], x = i % W; if (x) go(i - 1, v); if (x < W - 1) go(i + 1, v); if (i >= W) go(i - W, v); if (i < N - W) go(i + W, v); }
};
const splitAtGaps = (L, n, W, H, gap) => {
  // How far each pixel is from ink or the page edge, in thirds of a pixel.
  const N = W * H, D = new Uint8Array(N), cap = 250;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { if (!L[i]) continue; if (!x || !y || x === W - 1 || y === H - 1) { D[i] = 3; continue; } D[i] = Math.min(cap, D[i - 1] + 3, D[i - W] + 3, D[i - W - 1] + 4, D[i - W + 1] + 4); }
  for (let y = H - 2, i; y > 0; y--) for (let x = W - 2; x > 0; x--) { i = y * W + x; if (L[i]) D[i] = Math.min(D[i], D[i + 1] + 3, D[i + W] + 3, D[i + W + 1] + 4, D[i + W - 1] + 4); }
  const near = gap * 3, roomy = gap * 5, C = label(N, W, i => D[i] > near), size = new Int32Array(C.n + 1), deep = new Uint8Array(C.n + 1), inside = new Int32Array(C.n + 1);
  for (let i = 0; i < N; i++) { const c = C.L[i]; if (c) { size[c]++; inside[c] = L[i]; if (D[i] > deep[c]) deep[c] = D[i]; } }
  const rooms = new Map(), ok = c => size[c] > 500 && deep[c] >= roomy; for (let c = 1; c <= C.n; c++) if (size[c] && ok(c)) rooms.set(inside[c], (rooms.get(inside[c]) || 0) + 1);
  const cut = new Uint8Array(n + 1); let any = false; for (const [a, k] of rooms) if (k > 1) cut[a] = 1, any = true; if (!any) return n;
  const was = L.slice(), q = new Int32Array(N); let tail = 0; for (let i = 0; i < N; i++) if (cut[was[i]]) { const c = C.L[i]; if (c && ok(c)) { L[i] = n + c; q[tail++] = i; } else L[i] = 0; }
  spread(L, q, tail, W, N, j => cut[was[j]]); return n + C.n;
};
export const regions = (d, W, H, gap = 0) => {
  const N = W * H, first = label(N, W, i => d[i * 4 + 3] <= 105), L = first.L, n = gap ? splitAtGaps(L, first.n, W, H, gap) : first.n;
  const size = new Int32Array(n + 1); for (let i = 0; i < N; i++) if (L[i]) size[L[i]]++;
  // Specks too small to colour join their neighbours.
  const q = new Int32Array(N); let tail = 0; for (let i = 0; i < N; i++) if (L[i] && size[L[i]] < 26) L[i] = 0;
  for (let i = 0; i < N; i++) if (L[i]) { const x = i % W; if ((x && !L[i - 1]) || (x < W - 1 && !L[i + 1]) || (i >= W && !L[i - W]) || (i < N - W && !L[i + W])) q[tail++] = i; }
  // Grow each area under the ink until they meet, so no white halo is left beside a line.
  spread(L, q, tail, W, N, () => true);
  // Number the areas from 1 up, which halves the memory they need.
  const to = new Int32Array(n + 1), boxes = [null]; let k = 0; for (let i = 1; i <= n; i++) if (size[i] >= 26) { to[i] = ++k; boxes.push([W, H, 0, 0]); }
  const lab = k < 65535 ? new Uint16Array(N) : new Int32Array(N); if (!k) boxes[0] = [0, 0, W, H];
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W;) { const v = L[i], t = to[v], s = x; while (x < W && L[i] === v) { lab[i++] = t; x++; } const b = boxes[t]; if (!b || !t) continue; if (s < b[0]) b[0] = s; if (x > b[2]) b[2] = x; if (y < b[1]) b[1] = y; b[3] = y + 1; }
  return { lab, boxes };
};
