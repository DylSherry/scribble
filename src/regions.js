/* Finds every enclosed area of a page, so colour can stay inside the lines.
   Gives each pixel an area number, plus the rectangle around each area. */
export const regions = (d, W, H) => {
  const N = W * H, L = new Int32Array(N), par = [0]; let n = 0;
  const root = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    if (d[i * 4 + 3] > 105) continue;
    const a = x ? L[i - 1] : 0, b = y ? L[i - W] : 0;
    if (a && b) { L[i] = a; if (a !== b) { const p = root(a), q = root(b); if (p !== q) par[Math.max(p, q)] = Math.min(p, q); } } else if (a || b) L[i] = a || b; else { par.push(++n); L[i] = n; }
  }
  const size = new Int32Array(n + 1); for (let i = 0; i < N; i++) if (L[i]) size[L[i] = root(L[i])]++;
  // Specks too small to colour join their neighbours.
  const q = new Int32Array(N); let head = 0, tail = 0; for (let i = 0; i < N; i++) if (L[i] && size[L[i]] < 26) L[i] = 0;
  for (let i = 0; i < N; i++) if (L[i]) { const x = i % W; if ((x && !L[i - 1]) || (x < W - 1 && !L[i + 1]) || (i >= W && !L[i - W]) || (i < N - W && !L[i + W])) q[tail++] = i; }
  // Grow each area under the ink until they meet, so no white halo is left beside a line.
  while (head < tail) { const i = q[head++], v = L[i], x = i % W; if (x && !L[i - 1]) { L[i - 1] = v; q[tail++] = i - 1; } if (x < W - 1 && !L[i + 1]) { L[i + 1] = v; q[tail++] = i + 1; } if (i >= W && !L[i - W]) { L[i - W] = v; q[tail++] = i - W; } if (i < N - W && !L[i + W]) { L[i + W] = v; q[tail++] = i + W; } }
  // Number the areas from 1 up, which halves the memory they need.
  const to = new Int32Array(n + 1), boxes = [null]; let k = 0; for (let i = 1; i <= n; i++) if (par[i] === i && size[i] >= 26) { to[i] = ++k; boxes.push([W, H, 0, 0]); }
  const lab = k < 65535 ? new Uint16Array(N) : new Int32Array(N); if (!k) boxes[0] = [0, 0, W, H];
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W;) { const v = L[i], t = to[v], s = x; while (x < W && L[i] === v) { lab[i++] = t; x++; } const b = boxes[t]; if (!b || !t) continue; if (s < b[0]) b[0] = s; if (x > b[2]) b[2] = x; if (y < b[1]) b[1] = y; b[3] = y + 1; }
  return { lab, boxes };
};
