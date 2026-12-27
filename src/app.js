import { PAGE_W, PAGE_H, Pages } from './pages.js';
import { BRUSHES, ERASER, Engine } from './brushes.js';
import { Art, MyPages, Folders, uid } from './store.js';
import { initLibrary } from './library.js';
import { regions } from './regions.js';
import { calm, glide, fly } from './ui.js';
import { BLENDERS, Blend } from './blend.js';
import { VERSION, findUpdate, installUpdate, shareApp, appUrl, inIosBrowser, startPwa } from './pwa';

const $ = id => document.getElementById(id), W = PAGE_W, H = PAGE_H, mk = Engine.mk;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let toastT; const toast = (m, ms = 2600) => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, ms); };

/* ---------- storage: drawings in IndexedDB, settings in localStorage ---------- */
const prefs = Object.assign({ brush: 'colour', col: '#d6336c', col2: '#ffd43b', pal: 1, recent: [], sizes: {}, ops: {}, lock: true, shelf: 'all', vivid: 88, fill: 'flat', blend: 'mix-soft', finger: null, left: false }, (() => { try { return JSON.parse(localStorage.getItem('scribble') || '{}'); } catch { return {}; } })());
const savePrefs = () => { try { localStorage.setItem('scribble', JSON.stringify(prefs)); } catch {} };

/* ---------- canvases ----------
   The page is measured in units (W x H). The canvases hold Q pixels for each unit, so zooming in stays sharp.
   iPad Safari refuses a canvas over 16.7 million pixels and limits them all together, so Q steps down on a device that cannot cope. */
const paint = $('paint'), live = $('live'), lines = $('lines'), raw = mk(1), mask = mk(1);
const LEVELS = [1.9, 1.5, 1]; let Q = 1, PW = W, PH = H;
const X = {}; let ready = false;
const setup = () => {
  if (ready) return;
  for (prefs.level = clamp(prefs.level || 0, 0, LEVELS.length - 1); ; prefs.level++) {
    Q = LEVELS[prefs.level]; PW = Math.round(W * Q); PH = Math.round(H * Q);
    for (const c of [paint, live, lines, raw]) { c.width = PW; c.height = PH; } mask.width = W; mask.height = H;
    Object.assign(X, { paint: paint.getContext('2d'), live: live.getContext('2d'), lines: lines.getContext('2d'), raw: raw.getContext('2d'), mask: mask.getContext('2d') });
    // Safari gives back an empty canvas rather than an error when it runs out, so draw a dot on each and look for it.
    const works = Object.entries(X).every(([k, c]) => { try { const x = c.canvas.width - 1, y = c.canvas.height - 1; c.fillRect(x, y, 1, 1); const ok = c.getImageData(x, y, 1, 1).data[3] === 255; c.clearRect(x, y, 1, 1); return ok; } catch { return false; } });
    if (works || prefs.level === LEVELS.length - 1) break;
  }
  savePrefs(); ready = true;
};
const wipe = c => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); };
// A nearly invisible dot in the corner of the line art. If it is gone, the device has thrown the canvases away.
const plant = () => { X.lines.fillStyle = 'rgba(0,0,0,.03)'; X.lines.fillRect(0, 0, 1, 1); }, alive = () => X.lines.getImageData(0, 0, 1, 1).data[3] > 0;

/* ---------- line art: turn any picture into transparent black lines ---------- */
const toLines = (src, photo) => {
  const im = src.getContext('2d').getImageData(0, 0, PW, PH), d = im.data;
  if (!photo) { const u = new Uint32Array(d.buffer); for (let i = 0; i < u.length; i++) u[i] = (255 - (u[i] & 255)) << 24; }
  else { // compare each pixel with the paper around it, so shadows in a photo drop out
    const q = mk(W / 40, H / 40), qx = q.getContext('2d'); qx.imageSmoothingQuality = 'high'; qx.drawImage(src, 0, 0, q.width, q.height); X.live.drawImage(q, 0, 0, PW, PH); const bg = X.live.getImageData(0, 0, PW, PH).data; wipe(X.live);
    for (let i = 0; i < d.length; i += 4) { const b = Math.max(60, bg[i] * .3 + bg[i + 1] * .59 + bg[i + 2] * .11), l = clamp(((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / b - .52) / .36, 0, 1) * 255; d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = 255 - l; }
  }
  X.lines.putImageData(im, 0, 0);
};

/* ---------- areas: worked out by a helper off the main thread, and remembered for the last few pages ---------- */
let lab = null, boxes = null, helper = null, asked = 0; const waits = new Map(), known = new Map();
const ask = im => new Promise(ok => {
  const id = ++asked, here = () => ok(regions(im.data, W, H));
  try {
    if (!helper) { helper = new Worker(new URL('./regions.worker.js', import.meta.url), { type: 'module' }); helper.onmessage = e => { waits.get(e.data.id)?.ok(e.data); waits.delete(e.data.id); }; helper.onerror = () => { helper = null; for (const w of waits.values()) w.here(); waits.clear(); }; }
    waits.set(id, { ok, here }); helper.postMessage({ id, data: im.data.buffer.slice(0), w: W, h: H });
  } catch { waits.delete(id); here(); }
});
const recall = (name, r) => { if (!name) return; known.delete(name); known.set(name, r); while (known.size > 3) known.delete(known.keys().next().value); };
let early = null; // for pages drawn in code, the areas are started from a small copy while the sharp one is still being drawn
const findRegions = async name => { let r = known.get(name); if (!r && early) r = await early; early = null; if (!r) { const m = X.mask; wipe(m); m.imageSmoothingQuality = 'high'; m.drawImage(lines, 0, 0, W, H); const im = m.getImageData(0, 0, W, H); wipe(m); r = await ask(im); } recall(name, r); lab = r.lab; boxes = r.boxes; maskId = -1; return r; };
let maskId = -1, maskTiles = new Set();
const useMask = (x, y) => { // x and y in page units
  const id = lab[clamp(y | 0, 0, H - 1) * W + clamp(x | 0, 0, W - 1)], b = boxes.at(id); if (id === maskId) return b;
  const [x0, y0, x1, y1] = b, w = x1 - x0, h = y1 - y0, im = X.mask.createImageData(w, h), o = new Uint32Array(im.data.buffer); maskTiles = new Set();
  for (let j = 0, k = 0; j < h; j++) { let i = (j + y0) * W + x0; for (let e = 0; e < w; e++, i++, k++) if (lab[i] === id) { o[k] = 0xff000000; if (!(e & 31) || !(j & 31) || lab[i - 1] !== id || lab[i + 1] !== id || lab[i - W] !== id || lab[i + W] !== id) addTiles(maskTiles, (e + x0 - 1) * Q, (j + y0 - 1) * Q, 3 * Q, 3 * Q); } }
  wipe(X.mask); X.mask.putImageData(im, x0, y0); maskId = id; return b;
};
// Lay the area over a canvas so only what is inside it stays. Its edge runs under the ink, so the smoothing never shows.
const keepInside = c => { c.globalCompositeOperation = 'destination-in'; c.drawImage(mask, 0, 0, PW, PH); };
const pixels = b => [b[0] * Q - 2, b[1] * Q - 2, b[2] * Q + 2, b[3] * Q + 2];

/* ---------- undo: the page is split into tiles, and only the ones a stroke touched are kept ---------- */
const TILE = 512; let undo = [], redo = [];
function addTiles(set, x, y, w, h) { const x1 = Math.min(PW, x + w), y1 = Math.min(PH, y + h); for (let j = Math.max(0, y / TILE | 0); j * TILE < y1; j++) for (let i = Math.max(0, x / TILE | 0); i * TILE < x1; i++) set.add(j * 100 + i); }
const grab = k => { // a tile of one flat colour, blank paper above all, is kept as a single number
  const x = k % 100 * TILE, y = (k / 100 | 0) * TILE, w = Math.min(TILE, PW - x), h = Math.min(TILE, PH - y), im = X.paint.getImageData(x, y, w, h), u = new Uint32Array(im.data.buffer), c = u[0]; for (let i = 1; i < u.length; i++) if (u[i] !== c) return { k, x, y, im }; return { k, x, y, w, h, c };
};
const put = t => { let im = t.im; if (!im) { im = new ImageData(t.w, t.h); if (t.c) new Uint32Array(im.data.buffer).fill(t.c); } X.paint.putImageData(im, t.x, t.y); };
const remember = tiles => { undo.push(tiles); redo = []; let b = 0; for (let i = undo.length - 1; i >= 0; i--) if ((b += undo[i].reduce((n, t) => n + (t.im ? t.im.data.length : 40), 0)) > 230e6 || undo.length - i > 80) { undo.splice(0, i + 1); break; } buttons(); };
const step = (from, to) => { if (cur || !from.length) return; const p = from.pop(); to.push(p.map(t => grab(t.k))); p.forEach(put); buttons(); changed(p.map(t => t.k)); };
const doUndo = () => step(undo, redo), doRedo = () => step(redo, undo);
const buttons = () => { $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; };

/* ---------- drawing ---------- */
let tool = 'brush', cur = null, art = null, frame = 0;
const brushOf = id => id === 'erase' ? ERASER : BLENDERS.find(b => b.id === id) || BRUSHES.flatMap(g => g[1]).find(b => b.id === id) || BRUSHES[0][1][0];
const key = () => tool === 'erase' ? 'erase' : tool === 'fill' ? 'fill' : tool === 'blend' ? prefs.blend : prefs.brush;
const sizeOf = () => prefs.sizes[key()] ?? brushOf(key()).size, opOf = () => prefs.ops[key()] ?? (key() === 'fill' ? 100 : brushOf(key()).op);
const rect = b => { const x = Math.max(0, Math.floor(b[0])), y = Math.max(0, Math.floor(b[1])); return [x, y, Math.min(PW, Math.ceil(b[2])) - x, Math.min(PH, Math.ceil(b[3])) - y]; };
const showLive = (op, blend) => { live.style.opacity = op; live.style.mixBlendMode = blend || 'normal'; };

// Everything below here works in canvas pixels. Blending edits a copy of the page in memory: tiles are fetched as needed, and the originals are kept for undo.
let work = null;
const beginBlend = (x, y, p) => {
  if (work?.width !== PW) work = new ImageData(PW, PH); const old = new Map();
  const load = (x0, y0, x1, y1) => { const s = new Set(); addTiles(s, x0, y0, x1 - x0, y1 - y0); for (const k of s) { if (old.has(k)) continue; const tx = k % 100 * TILE, ty = (k / 100 | 0) * TILE, t = X.paint.getImageData(tx, ty, Math.min(TILE, PW - tx), Math.min(TILE, PH - ty)); old.set(k, { k, x: tx, y: ty, im: t }); for (let r = 0; r < t.height; r++) work.data.set(t.data.subarray(r * t.width * 4, (r + 1) * t.width * 4), ((ty + r) * PW + tx) * 4); } };
  if (prefs.lock) useMask(x, y);
  cur = { kind: 'blend', tiles: new Set(), old, s: new Blend({ data: work.data, w: PW, h: PH, ids: prefs.lock ? lab : null, id: maskId, q: Q, idw: W, load }, brushOf(key()), sizeOf() * Q, opOf() / 100) };
  cur.s.add(x * Q, y * Q, p); queue();
};
const showBlend = () => { const b = cur.s.take(); if (!b) return; const [x, y, w, h] = rect(b); if (w <= 0 || h <= 0) return; addTiles(cur.tiles, x, y, w, h);
  cur.s.load(x, y, x + w, y + h); // one frame's rectangle can cover corners no dab touched
  X.paint.putImageData(work, 0, 0, x, y, w, h); };
const endBlend = ok => {
  if (ok) cur.s.end(); showBlend(); const old = [...cur.tiles].map(k => cur.old.get(k)); if (!old.length) return;
  if (!ok) return old.forEach(put); remember(old); changed(cur.tiles);
};

const begin = (x, y, p, t) => {
  if (tool === 'blend') return beginBlend(x, y, p);
  const b = brushOf(key()), erase = tool === 'erase'; if (prefs.lock) useMask(x, y);
  const col = erase ? '#ffffff' : prefs.col; cur = { kind: 'stroke', b, col, erase, lock: prefs.lock, op: opOf() / 100, all: null, tiles: new Set(), s: new Engine.Stroke(X.raw, b, sizeOf() * Q, col, v.r, Q) };
  if (cur.lock) cur.edge = pixels(boxes.at(maskId)); showLive(cur.op, b.blend); cur.s.add(x * Q, y * Q, p, t); queue();
};
const queue = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; compose(); }); };
const GRAIN = .7; // how coarse the paper texture is, in page units
const compose = () => {
  if (cur?.kind === 'blend') return showBlend(); if (!cur || cur.kind !== 'stroke') return; let b = cur.s.take(); if (!b) return; const m = cur.edge; if (m) b = [Math.max(b[0], m[0]), Math.max(b[1], m[1]), Math.min(b[2], m[2]), Math.min(b[3], m[3])];
  const [x, y, w, h] = rect(b); if (w <= 0 || h <= 0) return; const a = cur.all; cur.all = a ? [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x + w), Math.max(a[3], y + h)] : [x, y, x + w, y + h]; addTiles(cur.tiles, x, y, w, h);
  const c = X.live; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.clearRect(x, y, w, h); c.drawImage(raw, x, y, w, h, x, y, w, h);
  Engine.dye(c, cur.b, cur.col, x, y, w, h);
  if (cur.b.grain) Engine.cut(c, cur.b.grain, x, y, w, h, Q * GRAIN);
  if (cur.lock) keepInside(c);
  c.restore();
};
const stamp = (b, tiles, op, mode) => { const [x, y, w, h] = rect(b); if (w <= 0 || h <= 0 || !tiles.length) return; remember(tiles.map(grab)); const c = X.paint; c.save(); c.globalAlpha = op; c.globalCompositeOperation = mode; c.drawImage(live, x, y, w, h, x, y, w, h); c.restore(); changed(tiles); };
const finish = ok => {
  if (!cur) return; const k = cur;
  if (k.kind === 'stroke') { if (ok) { k.s.end(); compose(); if (k.all) { stamp(k.all, [...k.tiles].filter(t => !k.lock || maskTiles.has(t)), k.op, k.erase ? 'destination-out' : k.b.blend || 'source-over'); if (!k.erase) used(prefs.col); } } wipe(X.raw); }
  if (k.kind === 'fill' && ok) { stamp(k.box, [...maskTiles], opOf() / 100, 'source-over'); if (prefs.fill !== 'flat') used(prefs.col2); used(prefs.col); }
  if (k.kind === 'blend') endBlend(ok);
  wipe(X.live); cur = null;
};
const fillAt = (x, y) => { cur = { kind: 'fill', box: pixels(useMask(x, y)), x0: x * Q, y0: y * Q, x: x * Q, y: y * Q }; showLive(opOf() / 100); drawFill(); };
const drawFill = () => {
  const { box: [a, b, e, f], x0, y0, x, y } = cur, c = X.live, moved = Math.hypot(x - x0, y - y0) > 24 * Q; let s = prefs.col;
  if (prefs.fill !== 'flat') { let g;
    if (prefs.fill === 'linear') g = moved ? c.createLinearGradient(x0, y0, x, y) : c.createLinearGradient(0, b, 0, f);
    else g = c.createRadialGradient(x0, y0, 0, x0, y0, moved ? Math.hypot(x - x0, y - y0) : Math.max(Math.hypot(x0 - a, y0 - b), Math.hypot(e - x0, f - y0), Math.hypot(x0 - a, f - y0), Math.hypot(e - x0, y0 - b)) * .85);
    g.addColorStop(0, prefs.col); g.addColorStop(1, prefs.col2); s = g; }
  const [i, j, w, h] = rect(cur.box); c.save(); c.beginPath(); c.rect(i, j, w, h); c.clip(); c.clearRect(i, j, w, h); c.fillStyle = s; c.fillRect(i, j, w, h); keepInside(c); c.restore();
};
const pickAt = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const [r, g, b, a] = X.paint.getImageData(x * Q | 0, y * Q | 0, 1, 1).data; if (a < 20) return toast('No colour there yet'); const m = v => Math.round(v * a / 255 + 255 - a).toString(16).padStart(2, '0'); setCol('#' + m(r) + m(g) + m(b)); setTool('brush'); };

/* ---------- view and pointers ---------- */
const v = { x: 0, y: 0, s: .3, r: 0 }, // where the page's corner sits, its zoom, and its turn in radians
   desk = $('desk');
let mine = false; // true once she has zoomed or moved the page: from then on only the Fit button may reset it
const place = () => { $('sheet').style.transform = `translate(${v.x}px,${v.y}px) rotate(${v.r}rad) scale(${v.s})`; };
const fitted = () => { const w = desk.clientWidth, h = desk.clientHeight, s = Math.min((w - 32) / W, (h - 32) / H); return { x: (w - W * s) / 2, y: (h - H * s) / 2, s, r: 0 }; };
const fit = () => { if (!desk.clientWidth) return; land(); mine = false; Object.assign(v, fitted()); place(); };
// Glide to a new view by its middle, so it travels in a straight line however far it is zoomed or turned. A touch finishes it at once.
let gliding = null;
const land = () => { if (!gliding) return; cancelAnimationFrame(gliding.f); Object.assign(v, gliding.to); gliding = null; place(); };
const middle = q => { const c = Math.cos(q.r), s = Math.sin(q.r), x = W / 2 * q.s, y = H / 2 * q.s; return [q.x + x * c - y * s, q.y + x * s + y * c]; };
const glideTo = to => {
  if (calm()) { Object.assign(v, to); return place(); } land(); const a = { ...v }, A = middle(a), B = middle(to), turn = wrap(to.r - a.r), t0 = performance.now(); gliding = { to };
  const tick = now => { const t = clamp((now - t0) / 280, 0, 1), k = 1 - Math.pow(1 - t, 3); if (t >= 1) return land(); const s = a.s * Math.pow(to.s / a.s, k), r = a.r + turn * k, m = middle({ x: 0, y: 0, s, r }); Object.assign(v, { s, r, x: A[0] + (B[0] - A[0]) * k - m[0], y: A[1] + (B[1] - A[1]) * k - m[1] }); place(); gliding.f = requestAnimationFrame(tick); };
  gliding.f = requestAnimationFrame(tick);
};
const fitSoftly = () => { mine = false; glideTo(fitted()); };
const zoomAt = (cx, cy, k) => { mine = true; const s = clamp(v.s * k, .08, 6); v.x = cx - (cx - v.x) * s / v.s; v.y = cy - (cy - v.y) * s / v.s; v.s = s; place(); };
const loc = e => { const r = desk.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const page = e => { const [x, y] = loc(e), dx = x - v.x, dy = y - v.y, c = Math.cos(v.r), s = Math.sin(v.r); return [(dx * c + dy * s) / v.s, (dy * c - dx * s) / v.s]; };
const turnTo = (cx, cy, r) => { const d = r - v.r, c = Math.cos(d), s = Math.sin(d), x = v.x - cx, y = v.y - cy; v.x = cx + x * c - y * s; v.y = cy + x * s + y * c; v.r = r; place(); };
// Twisting turns the page only after a clear twist, so a plain pinch stays level. It settles on straight, sideways and upside down.
const LOOSE = .16, SNAP = .1, QUARTER = Math.PI / 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let twist = null;
const twistBy = (cx, cy, d) => {
  twist ||= { sum: 0, raw: v.r, on: false }; twist.sum += d; if (twist.on) twist.raw += d; else if (Math.abs(twist.sum) > LOOSE) twist.on = true; else return;
  const near = Math.round(twist.raw / QUARTER) * QUARTER; turnTo(cx, cy, wrap(Math.abs(twist.raw - near) < SNAP ? near : twist.raw));
};
const lean = e => { let a = e.altitudeAngle; if (a == null) { const x = Math.tan((e.tiltX || 0) * Math.PI / 180), y = Math.tan((e.tiltY || 0) * Math.PI / 180); a = Math.atan(1 / Math.max(1e-6, Math.hypot(x, y))); } return e.pointerType === 'pen' ? clamp((.95 - a) / .6, 0, 1) : 0; };
const press = e => e.pointerType === 'pen' ? Math.max(.02, e.pressure) : .5;
let drawing = null, touches = new Map(), g0 = null, tap = null, penAt = -1e9, pan = null, space = false;

const start = e => { const [x, y] = page(e); drawing = e.pointerId; if (tool === 'fill') { if (x >= 0 && y >= 0 && x < W && y < H) fillAt(x, y); } else if (tool === 'pick') cur = null; else begin(x, y, press(e), lean(e)); };
desk.addEventListener('pointerdown', e => {
  e.preventDefault(); if (!lab) return; // the page is still opening
  land(); if (!$('picker').hidden) { closePicker(); return; } // first tap outside only closes the chooser
  $('menu').hidden = true; try { desk.setPointerCapture(e.pointerId); } catch {}
  if (e.pointerType === 'touch') {
    if (drawing != null && !touches.has(drawing) || performance.now() - penAt < 350) return; // palm while the Pencil is working
    touches.set(e.pointerId, loc(e)); const n = touches.size;
    if (n === 1) tap = { t: performance.now(), n: 1, moved: false }; else if (tap) tap.n = Math.max(tap.n, n);
    if (n === 1 && tool !== 'move' && prefs.finger !== false) return start(e);
    twist = null; if (n >= 2 && drawing != null) { finish(false); drawing = null; }
    g0 = null; gesture(); return; // note where the fingers start
  }
  if (e.pointerType === 'pen') { if (prefs.finger == null) { prefs.finger = false; savePrefs(); menu(); toast('Pencil found. Two fingers move, zoom and turn the page.', 3800); } if (cur) finish(false); touches.clear(); g0 = tap = null; }
  if (tool === 'move' || space || e.button === 1) { pan = [e.pointerId, ...loc(e)]; return; }
  start(e);
});
desk.addEventListener('pointermove', e => {
  if (pan && pan[0] === e.pointerId) { const [x, y] = loc(e); mine = true; v.x += x - pan[1]; v.y += y - pan[2]; pan[1] = x; pan[2] = y; return place(); }
  if (touches.has(e.pointerId)) { const q = loc(e), o = touches.get(e.pointerId); if (tap && Math.hypot(q[0] - o[0], q[1] - o[1]) > 6) tap.moved = true; touches.set(e.pointerId, q); if (drawing !== e.pointerId) return gesture(); }
  if (drawing !== e.pointerId || !cur) return;
  if (cur.kind === 'fill') { [cur.x, cur.y] = page(e).map(n => n * Q); if (prefs.fill !== 'flat') drawFill(); return; }
  const ev = e.getCoalescedEvents?.() || []; for (const q of ev.length ? ev : [e]) { const [x, y] = page(q).map(n => n * Q), l = cur.s.pts.at(-1); if (Math.hypot(x - l[0], y - l[1]) * v.s / Q > .25) cur.s.add(x, y, press(q), lean(q)); } queue();
});
const gesture = () => {
  const p = [...touches.values()]; if (p.length < 2 && tool !== 'move') return; const a = p[0], b = p[1] || a, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]), p.length, Math.atan2(b[1] - a[1], b[0] - a[0])];
  if (g0 && g0[3] === m[3]) { mine = true; v.x += m[0] - g0[0]; v.y += m[1] - g0[1]; place(); if (g0[2] > 20 && m[2] > 20) { zoomAt(m[0], m[1], m[2] / g0[2]); twistBy(m[0], m[1], wrap(m[4] - g0[4])); } } g0 = m;
};
const up = (e, ok) => {
  if (pan && pan[0] === e.pointerId) pan = null;
  if (e.pointerType === 'pen') penAt = performance.now();
  if (drawing === e.pointerId) { if (tool === 'pick' && ok) pickAt(...page(e)); else finish(ok); drawing = null; }
  if (touches.delete(e.pointerId)) { g0 = null; if (!touches.size && tap) { if (ok && !tap.moved && tap.n > 1 && performance.now() - tap.t < 320) tap.n === 2 ? doUndo() : doRedo(); tap = null; } }
};
desk.addEventListener('pointerup', e => up(e, true)); desk.addEventListener('pointercancel', e => up(e, false));
for (const t of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) desk.addEventListener(t, e => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());
desk.addEventListener('wheel', e => { e.preventDefault(); if (!lab) return; land(); if (e.ctrlKey || !e.shiftKey) zoomAt(...loc(e), Math.exp(-e.deltaY * .0016)); }, { passive: false });
addEventListener('keydown', e => { if ($('studio').hidden) return; if (e.key === ' ' && e.target === document.body) { space = true; e.preventDefault(); } if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); } });
addEventListener('keyup', e => { if (e.key === ' ') space = false; });
// When the space around the page changes, a page she has placed stays exactly where it is on screen. Turning the iPad keeps the same spot in the middle.
let was = null;
const settle = () => {
  if ($('studio').hidden) { was = null; return; }
  const r = desk.getBoundingClientRect(), now = { x: r.left, y: r.top, w: r.width, h: r.height, win: innerWidth + 'x' + innerHeight };
  if (!was || (!mine && was.win !== now.win)) fit(); else if (!mine) { land(); v.x += was.x - now.x; v.y += was.y - now.y; place(); fitSoftly(); } else { land(); if (was.win === now.win) { v.x += was.x - now.x; v.y += was.y - now.y; } else { v.x += (now.w - was.w) / 2; v.y += (now.h - was.h) / 2; } place(); }
  was = now;
};
new ResizeObserver(settle).observe(desk);

/* ---------- colours ---------- */
const PALS = [['Recently used', null], // filled in from prefs.recent
  ['Bright', 'e03131 f76707 ffd43b 40c057 12b886 15aabf 228be6 4c6ef5 7950f2 be4bdb d6336c 5f3a1e'], ['Pastel', 'ffb3ba ffcfb3 fff1b0 d3f2b8 b5ead7 b3e5fc b8c9ff d4bfff f7c1ea f5d6c6 e3e8ee c9b8a8'],
  ['Meadow', '2f5d2b 5c8a3a 97b84c d4d86a f2c14e e9843f d9486e a63d7a 6f4e9b 5b86c9 8fc7e0 7a5230'], ['Ocean', '03204c 0b3c6f 13639e 1e8fc6 54b9dd 9fdbe8 dff3ee 2a9d8f 8ad1b2 f2d7a0 f4a27a e4572e'],
  ['Sunset', '2d1b4e 5a2a6e 93317a c93f73 ea5d5d f58549 fbb24c fde08a ffd9c2 f49fb0 a9709c 45577f'], ['Autumn', '5b1f16 8c2f1b b9471f d9702a eda23c f2cd6b 9c9a3f 66702f 3e4a2a 7b5138 b98a5e e9d5b3'],
  ['Skin and hair', 'fbe3d2 f3c9ab e3aa82 c98a5f a86b43 7f4c2e 552f1d 2c1a14 1a1414 8b5a2b d9a441 b5482a'], ['Berries', '3b0d2b 6d1540 a01c56 d1386f ee6f94 f8b1c0 fbe1e4 8e4585 5c2a7a 3c2a64 73936b c5d6a3'],
  ['Jewels', '7d0a2e c2185b e65100 f9a825 1b7f3b 00796b 006d9c 1a3fa0 4527a0 7b1fa2 3a2a3f c0a060'], ['Greys', '000000 212121 3d3d3d 5a5a5a 777777 949494 b0b0b0 cbcbcb e2e2e2 f4f4f4 ffffff 6b625c'],
  // Add new palettes at the end: the last one used is remembered by its place in this list.
  ['Reds', '4a0a0f 6e0f16 8f151d b01c24 cf2a2e e5433f f0635a f58579 f9a79c fcc7bf fee2dd ff1744'], ['Oranges', '5c2205 803009 a8420c cc560f e96d14 f7862b fb9f4c fdb671 fecb97 ffdebb ffeedd ff6d00'],
  ['Yellows', '5e4703 856507 ab840c cfa213 ecbd1f f8cf3c fcdc62 fde688 feefad fff6cf fffbe8 ffea00'], ['Greens', '0f2e14 1a4a20 27662d 36833c 4a9f4e 66b768 86cb86 a7dca5 c6eac4 e0f5de aeea00 00c853'],
  ['Teals', '042f2e 07494a 0b6466 128083 1f9c9f 3fb5b6 68c9c9 92dbda b9eae9 dbf6f5 00e5d0 00897b'], ['Blues', '0a1a3f 10295f 183b82 2350a5 3368c6 4d83dd 6e9fea 92b9f2 b6d1f8 d7e6fc 2979ff 00b0ff'],
  ['Purples', '230b3d 37145c 4d207c 65309c 7e45b8 9760cd ae7fdc c49fe8 d9bff2 ecddf9 aa00ff 651fff'], ['Pinks', '4b0a2c 701244 961c5d ba2a77 d84291 e863a6 f185ba f7a7cd fbc7df fde3ef ff4081 f50057'],
  ['Browns', '24140c 3b2215 52301e 6a4028 835234 9b6643 b27d58 c69672 d8b08f e7cab0 f3e2d2 a0522d'], ['Candy', 'ff5c8a ff8fb3 ffc2d9 c77dff 9d8df1 7bdff2 b2f7ef 7ae582 f9f871 ffd166 ff9b71 f15bb5'],
  ['Neon', 'ff0054 ff5400 ffbd00 e6ff00 7dff00 00ff85 00ffd5 00c2ff 0066ff 6a00ff c800ff ff00c8'], ['Galaxy', '0b0c2a 1b1b4b 2e2a72 4b3b9a 7350bd a36bd6 d58be5 f5b5e6 5ec5e8 2a7fc0 f7e7a6 ffffff'],
  ['Spring flowers', 'f7b2c4 ee7ba0 d94f86 fbe38e f6c445 c9a7eb 9a77d1 a8d5f2 6fb1e0 cfe8a9 8fc46b 5a9a48'], ['Fruit', 'c2182b f04a45 ff7f50 ffa62b ffd23f c5d93a 7fb03a 3f7d2c 6a2c70 a13670 f8a5b0 fbe9c6'],
  ['Winter', '12263a 24476b 3f6f9a 6b9bc3 9cc1dc c9dfec eef5f9 b8c4cc 7f8f9a 8c2f39 2f5d50 d9b65d'], ['Vintage', '6b4e3d 9c6b50 c78d6b e0b896 f0ddc0 a3a380 7c8b6f 56725f 5e8080 8aa8a6 c26a5a 8f4a4c'],
  ['Desert', '7a2e1d a8452a cf6b3f e39661 f0c08d f8e2bd c7a77b 9a7b55 6f8f7a 9fb8a0 5a7f9a 8a5a78'], ['Forest', '14231a 22392a 35553d 4e7352 71936b 9bb48b c9d4b0 5a4630 7e6345 a78c66 b5472f e0a54a']];
// My colours was removed. Anything kept there joins the recent colours once, so it is not lost.
const RECENT = 12; if (prefs.mine) { prefs.recent = [...new Set([...prefs.recent, ...prefs.mine])].slice(0, RECENT); delete prefs.mine; savePrefs(); }
const coloursOf = i => PALS[i][1] ? PALS[i][1].split(' ').map(c => '#' + c) : prefs.recent;
const swatch = (c, on) => { const b = document.createElement('button'); b.style.background = c; b.ariaLabel = 'Colour ' + c; if (on) b.className = 'on'; b.onclick = () => choose(c); return b; };
const gaps = n => Array.from({ length: Math.max(0, n) }, () => document.createElement('i')); // empty places, so the palette never changes size
const colours = () => {
  if (!PALS[prefs.pal]) prefs.pal = 1; const list = coloursOf(prefs.pal), now = prefs[$('picker').hidden ? 'col' : target]; $('palName').firstChild.textContent = PALS[prefs.pal][0];
  $('sw').replaceChildren(...list.map(c => swatch(c, c === now)), ...gaps(RECENT - list.length));
  $('chip').style.setProperty('--c', prefs.col); $('chip2').style.setProperty('--c', prefs.col2); $('custom').value = prefs[target]; drawFills(); if (!$('picker').hidden) drawWheel();
};
const setCol = c => { prefs.col = c.toLowerCase(); savePrefs(); colours(); };
// A colour she already has stays where it is. Only a new one goes in at the front, pushing the oldest out.
const used = c => { if (prefs.recent.includes(c)) return; prefs.recent = [c, ...prefs.recent].slice(0, RECENT); savePrefs(); colours(); };

/* ---------- colour wheel: pale in the middle, dark at the rim, with a slider from muted to bright ---------- */
let target = 'col'; // which colour the chooser is changing: the main one, or the one a fill fades to
const HUES = 36, RINGS = [95, 89, 82, 74, 65, 56, 47, 37, 27, 17], HOLE = .2, wheel = $('wheel');
const hex = (h, s, l) => { const a = s / 100 * Math.min(l, 100 - l) / 100, f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
const cell = (i, j) => hex(i * 360 / HUES, prefs.vivid, RINGS[j]);
const drawWheel = () => {
  const g = wheel.getContext('2d'), R = wheel.width / 2, w = (1 - HOLE) * (R - 6) / RINGS.length, a = Math.PI * 2 / HUES, r0 = HOLE * (R - 6), now = prefs[target]; let hit = null; g.clearRect(0, 0, R * 2, R * 2);
  const path = (i, j) => { const t = i * a - Math.PI / 2 - a / 2; g.beginPath(); g.arc(R, R, r0 + j * w, t, t + a); g.arc(R, R, r0 + (j + 1) * w, t + a, t, true); g.closePath(); };
  for (let j = 0; j < RINGS.length; j++) for (let i = 0; i < HUES; i++) { const c = cell(i, j); path(i, j); g.fillStyle = c; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); if (c === now) hit = [i, j]; }
  if (hit) { path(...hit); g.strokeStyle = '#fff'; g.lineWidth = 10; g.stroke(); g.strokeStyle = '#2a1a22'; g.lineWidth = 5; g.stroke(); }
  g.beginPath(); g.arc(R, R, r0 - 8, 0, 7); g.fillStyle = now; g.fill(); g.strokeStyle = '#0003'; g.lineWidth = 2; g.stroke();
};
const choose = c => { if (target === 'col2') { prefs.col2 = c; savePrefs(); colours(); } else { setCol(c); if (tool !== 'brush' && tool !== 'fill') setTool('brush'); } };
const wheelAt = e => { const r = wheel.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, d = Math.hypot(x, y); if (d < HOLE) return; const c = cell(Math.round((Math.atan2(y, x) / Math.PI / 2 + .25) * HUES + HUES) % HUES, clamp(Math.floor((d - HOLE) / (1 - HOLE) * RINGS.length), 0, RINGS.length - 1)); if (c !== prefs[target]) choose(c); };
let turning = null;
wheel.addEventListener('pointerdown', e => { e.preventDefault(); turning = e.pointerId; try { wheel.setPointerCapture(e.pointerId); } catch {} wheelAt(e); });
wheel.addEventListener('pointermove', e => { if (turning === e.pointerId) wheelAt(e); });
for (const t of ['pointerup', 'pointercancel']) wheel.addEventListener(t, () => turning = null);
wheel.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
const palettes = () => $('all').replaceChildren(...PALS.map(([n], i) => { // each palette is one button: choosing it puts it beside the tools
  const b = document.createElement('button'), h = document.createElement('b'), d = document.createElement('span'), l = coloursOf(i); h.textContent = n; d.append(...l.map(c => { const q = document.createElement('i'); q.style.background = c; return q; }), ...gaps(RECENT - l.length));
  b.append(h, d); b.classList.toggle('on', i === prefs.pal); b.ariaPressed = i === prefs.pal; b.onclick = () => { prefs.pal = i; savePrefs(); closePicker(); }; return b; }));
let tab = 'wheel';
const tabs = t => { tab = t; document.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === t; b.classList.toggle('on', on); b.ariaPressed = on; }); glide($('pickTabs')); $('tabWheel').hidden = t !== 'wheel'; $('all').hidden = t !== 'all'; if (t === 'all') { palettes(); $('all').scrollTop = 0; } };
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => tabs(b.dataset.tab));
const closePicker = () => { if ($('picker').hidden) return; $('picker').hidden = true; target = 'col'; colours(); };
const chooser = (to, t) => { if (!$('picker').hidden && target === to && tab === t) return closePicker(); target = to; $('picker').hidden = false; $('menu').hidden = true; $('vivid').value = prefs.vivid; document.querySelector('[data-tab=all]').hidden = to === 'col2'; tabs(t); colours(); fill($('vivid')); };
$('chip').onclick = () => chooser('col', 'wheel'); $('palName').onclick = () => chooser('col', 'all'); $('chip2').onclick = () => chooser('col2', 'wheel'); $('pickClose').onclick = closePicker;
$('vivid').oninput = e => { fill(e.target); prefs.vivid = +e.target.value; savePrefs(); drawWheel(); }; $('custom').oninput = e => choose(e.target.value);
const dot = c => { const b = document.createElement('button'); b.style.background = c; b.ariaLabel = 'Colour ' + c; b.onclick = () => choose(c); return b; };
for (let i = 0; i <= 10; i++) $('greys').append(dot(hex(0, 0, 100 - i * 10)));
$('swap').onclick = () => { [prefs.col, prefs.col2] = [prefs.col2, prefs.col]; savePrefs(); colours(); };

/* ---------- tools panel ---------- */
const setTool = t => { finish(false); tool = t; panel(); };
const toSize = s => Math.round(2 + Math.pow(s / 100, 2) * 298), fromSize = z => Math.sqrt((z - 2) / 298) * 100;
const panel = () => {
  document.querySelectorAll('[data-tool]').forEach(b => { const on = b.dataset.tool === tool; b.classList.toggle('on', on); b.ariaPressed = on; });
  glide($('tools')); document.querySelectorAll('[data-brush]').forEach(b => { const on = b.dataset.brush === prefs.brush; b.classList.toggle('on', on); b.ariaPressed = on; });
  document.querySelectorAll('[data-fill]').forEach(b => { const on = b.dataset.fill === prefs.fill; b.classList.toggle('on', on); b.ariaPressed = on; });
  $('brushBox').hidden = tool !== 'brush'; $('fillBox').hidden = tool !== 'fill'; $('mixBox').hidden = tool !== 'blend'; $('otherBox').hidden = ['brush', 'fill', 'blend'].includes(tool);
  document.querySelectorAll('[data-mix]').forEach(b => { const on = b.dataset.mix === prefs.blend; b.classList.toggle('on', on); b.ariaPressed = on; }); $('mixTip').textContent = brushOf(prefs.blend).tip;
  $('otherIcon').setAttribute('d', $('tools').querySelector('.on path').getAttribute('d')); [$('otherName').textContent, $('otherTip').textContent] = { erase: ['Eraser', 'Rubs out colour. The lines always stay.'], pick: ['Pick a colour', 'Tap a colour on your drawing to use it again.'], move: ['Move the page', 'Drag to move the page. Pinch to zoom, twist to turn.'] }[tool] || ['', ''];
  $('second').hidden = prefs.fill === 'flat'; $('fillTip').textContent = { flat: 'Tap a shape to fill it.', linear: 'Tap a shape, or drag across it to set the direction.', radial: 'Tap where the glow starts, or drag to set how far it spreads.' }[prefs.fill];
  const z = sizeOf(); $('size').disabled = !['brush', 'blend', 'erase'].includes(tool); $('op').disabled = !['brush', 'blend', 'erase', 'fill'].includes(tool);
  if (z) { $('size').value = fromSize(z); $('sizeOut').textContent = z; } $('op').value = opOf(); $('opOut').textContent = opOf() + '%'; fill($('size')); fill($('op'));
  $('lock').classList.toggle('on', prefs.lock); $('lock').ariaPressed = prefs.lock;
};
const option = (box, attr, id, name) => { const n = document.createElement('button'), c = mk(240, 68), t = document.createElement('span'); n.dataset[attr] = id; t.textContent = name; n.append(c, t); $(box).append(n); return [n, c]; };
const fillPics = [['flat', 'Flat'], ['linear', 'Blend'], ['radial', 'Glow']].map(([id, name]) => [id, option('fillKinds', 'fill', id, name)[1]]);
function drawFills() { for (const [id, c] of fillPics) { const g = c.getContext('2d'); let s = prefs.col; if (id !== 'flat') { s = id === 'linear' ? g.createLinearGradient(20, 0, 220, 0) : g.createRadialGradient(120, 34, 0, 120, 34, 100); s.addColorStop(0, prefs.col); s.addColorStop(1, prefs.col2); } g.clearRect(0, 0, 240, 68); g.fillStyle = s; g.beginPath(); g.roundRect(8, 8, 224, 52, 16); g.fill(); g.strokeStyle = '#0002'; g.lineWidth = 2; g.stroke(); } }
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
document.querySelectorAll('[data-fill]').forEach(b => b.onclick = () => { prefs.fill = b.dataset.fill; savePrefs(); panel(); });
for (const b of BLENDERS) { // the picture on each button is made by the tool itself
  const [n, c] = option('mixKinds', 'mix', b.id, b.name), g = c.getContext('2d'); g.fillStyle = '#c2255c'; g.fillRect(8, 8, 112, 52); g.fillStyle = '#ffc93c'; g.fillRect(120, 8, 112, 52);
  const im = g.getImageData(0, 0, 240, 68), soft = b.id === 'mix-soft', q = new Blend({ data: im.data, w: 240, h: 68 }, b, soft ? 60 : 22, 1); for (let i = 0; i <= 40; i++) soft ? q.add(120 + 30 * Math.sin(i), 8 + i * 1.3, 1) : q.add(120 + 62 * Math.sin(i * .5), 14 + i, 1); q.end(); g.putImageData(im, 0, 0);
  n.onclick = () => { prefs.blend = b.id; savePrefs(); panel(); };
}
const fill = r => r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%');
// While a slider moves, show the brush exactly as big and as strong as it will be on her page.
let sampleT, sampleF = 0;
const sample = () => {
  clearTimeout(sampleT); $('sample').hidden = false; sampleT = setTimeout(() => $('sample').hidden = true, 900); if (sampleF) return;
  sampleF = requestAnimationFrame(() => { sampleF = 0;
    const c = $('sample').firstChild, g = c.getContext('2d'), b = brushOf(key()), z = sizeOf(), px = z * v.s * 2, op = opOf() / 100; $('sample').lastChild.textContent = tool === 'fill' ? `Strength ${opOf()}%` : `Size ${z}, strength ${opOf()}%`;
    if (tool === 'brush') return Engine.sample(c, b, px, prefs.col, op, GRAIN * v.s * 2);
    g.clearRect(0, 0, 400, 300); if (tool === 'fill') { g.globalAlpha = op; g.fillStyle = prefs.col; g.fillRect(0, 0, 400, 300); g.globalAlpha = 1; return; }
    g.beginPath(); g.arc(200, 150, Math.max(3, px / 2), 0, 7); g.fillStyle = `rgba(184,31,86,${.06 + op * .22})`; g.fill(); g.lineWidth = 4; g.strokeStyle = '#b81f56'; g.stroke();
  });
};
$('size').oninput = e => { prefs.sizes[key()] = toSize(+e.target.value); $('sizeOut').textContent = sizeOf(); fill(e.target); sample(); savePrefs(); };
$('op').oninput = e => { prefs.ops[key()] = +e.target.value; $('opOut').textContent = opOf() + '%'; fill(e.target); sample(); savePrefs(); };
for (const id of ['size', 'op']) $(id).onchange = () => { clearTimeout(sampleT); sampleT = setTimeout(() => $('sample').hidden = true, 350); };
let brushesDrawn = false;
const drawBrushes = () => { if (brushesDrawn) return; brushesDrawn = true;
  for (const [g, list] of BRUSHES) { const d = document.createElement('div'), h = document.createElement('h3'), l = document.createElement('div'); h.textContent = g; l.className = 'bl';
    for (const b of list) { const n = document.createElement('button'), c = mk(240, 68), t = document.createElement('span'); n.dataset.brush = b.id; t.textContent = b.name; n.append(c, t); Engine.preview(c, b, '#8d1c48'); n.onclick = () => { prefs.brush = b.id; savePrefs(); panel(); }; l.append(n); }
    d.append(h, l); $('brushBox').append(d); } };

/* ---------- top bar ---------- */
const menu = () => { $('mFinger').lastElementChild.textContent = prefs.finger === false ? 'Off' : 'On'; $('mHand').lastElementChild.textContent = prefs.left ? 'left' : 'right'; $('studio').classList.toggle('left', prefs.left); };
$('undo').onclick = doUndo; $('redo').onclick = doRedo; $('fit').onclick = fitSoftly;
$('lock').onclick = () => { prefs.lock = !prefs.lock; savePrefs(); panel(); toast(prefs.lock ? 'Colour stays in the shape you start in' : 'Colour goes anywhere'); };
const fullScreen = f => { closePicker(); $('menu').hidden = true; $('studio').classList.toggle('full', f); $('unfull').hidden = !f; };
$('full').onclick = () => fullScreen(true); $('unfull').onclick = () => fullScreen(false);
// Tapping anywhere else closes the menu, and choosing a tool closes the colour chooser.
$('studio').addEventListener('pointerdown', e => { const t = e.target; if (!t.closest('#menu,#more')) $('menu').hidden = true; if (t.closest('#tools,.bl,#bar')) closePicker(); }, true);
document.addEventListener('touchstart', () => {}, { passive: true }); // Safari only shows pressed buttons when something listens
$('more').onclick = () => { closePicker(); $('menu').hidden = !$('menu').hidden; $('mClear').textContent = 'Clear all colour'; $('mClear').dataset.sure = ''; };
$('mFinger').onclick = () => { prefs.finger = prefs.finger === false; savePrefs(); menu(); }; $('mHand').onclick = () => { prefs.left = !prefs.left; savePrefs(); menu(); settle(); };
$('mClear').onclick = e => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to clear'; return; } const all = new Set(); addTiles(all, 0, 0, PW, PH); remember([...all].map(grab)); wipe(X.paint); changed(all); $('menu').hidden = true; toast('Cleared. Undo brings it back.'); };

const blob = (c, type = 'image/png', q) => new Promise(ok => c.toBlob(ok, type, q));
const flat = (w, h) => { const c = mk(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(paint, 0, 0, w, h); g.drawImage(lines, 0, 0, w, h); return c; };
const free = c => { c.width = c.height = 0; }; // Safari holds on to a canvas's memory until it is told otherwise
const give = async (b, name) => {
  try {
    const f = new File([b], name, { type: b.type }); if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch (e) { if (e?.name !== 'AbortError') toast('That could not be saved here. Please try again.'); }
};
$('share').onclick = async () => give(await blob(flat(PW, PH)) || await blob(flat(W, H)), art.title.replace(/[^\w ]+/g, '').trim() + '.png');

/* ---------- saving ----------
   Colour is saved as twelve pieces, and only the pieces that changed are written, so a save stays quick at any size. */
const ACROSS = 3, DOWN = 4; let dirty = false, busy = false, saveT, saving = Promise.resolve(); const stale = new Set();
const changed = tiles => {
  if (tiles) for (const k of tiles) { const x = k % 100 * TILE, y = (k / 100 | 0) * TILE; for (let j = y / PH * DOWN | 0; j < DOWN && j * PH / DOWN < y + TILE; j++) for (let i = x / PW * ACROSS | 0; i < ACROSS && i * PW / ACROSS < x + TILE; i++) stale.add(j * ACROSS + i); }
  dirty = true; clearTimeout(saveT); saveT = setTimeout(autosave, 1800);
};
const autosave = () => { if (cur) return changed(); return save(); };
const piece = async i => { const w = PW / ACROSS, h = PH / DOWN, c = mk(w, h); c.getContext('2d').drawImage(paint, -(i % ACROSS) * w, -(i / ACROSS | 0) * h); const b = await blob(c); free(c); if (!b) throw new Error('no picture'); return b; };
const save = () => {
  const a = art; if (!dirty || !a) return saving; if (!alive()) { recover(); return saving; }
  // Everything is copied off the canvases now, before any waiting, because they may be needed for another page by then.
  dirty = false; const todo = [...stale], th = flat(420, 560), thumb = th.toDataURL('image/jpeg', .85), pieces = Promise.all(todo.map(piece)); stale.clear(); free(th); let line = a.line;
  if (!line) { const c = mk(W, H), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(lines, 0, 0, W, H); line = blob(c).then(b => (free(c), b)); }
  pieces.catch(() => {}); busy = true;
  return saving = saving.then(async () => {
    try { const got = await pieces, tiles = [...(a.tiles || Array(ACROSS * DOWN).fill(null))]; todo.forEach((i, n) => tiles[i] = got[n]); Object.assign(a, { tiles, thumb, line: await line, updated: Date.now() }); delete a.paint; await Art.put(a); navigator.storage?.persist?.().catch(() => {}); }
    catch { if (art === a) { todo.forEach(i => stale.add(i)); dirty = true; } toast('Saving failed. The device may be out of space.', 5000); }
    busy = false;
  });
};
// If the device threw the canvases away, never save the empty page over her drawing. Load the last save at a size it can hold.
const lower = () => { prefs.level = Math.min((prefs.level || 0) + 1, LEVELS.length - 1); savePrefs(); ready = false; };
const recover = async () => { if (!art || opening) return; const id = art.id; art = null; lab = null; dirty = false; cur = null; clearTimeout(saveT); lower(); await saving; if (await Art.get(id)) { await resume(id); toast('The iPad ran low on memory. Your last save is open again.', 5000); } else { $('studio').hidden = true; shelves.back(); toast('The iPad ran low on memory. Please open the page again.', 5000); } };
for (const c of [paint, live, lines]) c.addEventListener('contextlost', recover);
// While a drawing is open and on screen a note is kept. Finding it at the next start means the app was shut down under her, so use less memory.
const watch = on => { prefs.open = on; savePrefs(); };
if (prefs.open) { lower(); watch(false); }
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); watch(!document.hidden && !$('studio').hidden); }); addEventListener('pagehide', () => { save(); watch(false); });

/* ---------- opening a drawing ---------- */
// The screen appears at once with the picture flying in, and the real page is made ready behind it.
let opening = false;
const open = async (a, prep, name, from) => {
  if (opening) return; opening = true; desk.ariaBusy = 'true'; const box = from?.getBoundingClientRect(), src = from?.src; let ghost = null;
  try {
    clearTimeout(saveT); lab = null; art = null; undo = []; redo = []; dirty = false; early = null; stale.clear(); setup(); [X.paint, X.live, X.lines, X.raw].forEach(wipe);
    fullScreen(false); $('studio').hidden = false; $('title').textContent = a.title; tool = tool === 'move' || tool === 'pick' ? 'brush' : tool; colours(); panel(); menu(); buttons(); fit(); $('toast').hidden = true;
    if (src && box.width) { const d = desk.getBoundingClientRect(); ghost = fly(src, box, { x: d.left + v.x, y: d.top + v.y, w: W * v.s, h: H * v.s }); }
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); // let the movement start before the heavy part
    await prep(); plant(); if (!ghost) lines.animate([{ opacity: 0 }, { opacity: 1 }], 200);
    drawBrushes(); panel(); const r = findRegions(name); await ghost?.done; await new Promise(q => requestAnimationFrame(q)); ghost?.remove(); ghost = null; shelves.show(null);
    recall(a.id, await r); art = a; watch(true);
  } catch { ghost?.remove(); $('studio').hidden = true; shelves.back(); toast('That could not be opened.'); }
  opening = false; desk.ariaBusy = 'false';
};
// Pages that were drawn in code remember how, so they are always drawn at full sharpness. Do not change an old page's drawing: people have coloured it.
const drawer = src => !src ? null : src.page === 'blank' ? () => {} : src.make ? Object.hasOwn(Pages.makers, src.make) && (() => Pages.makers[src.make](src.seed)) : Pages.list.find(p => p.id === src.page)?.draw;
const drawLines = async (a, name) => { const d = drawer(a.src); if (d) { if (!known.has(name)) { Pages.render(mask, d); const im = X.mask.getImageData(0, 0, W, H), u = new Uint32Array(im.data.buffer); for (let i = 0; i < u.length; i++) u[i] = (255 - (u[i] & 255)) << 24; wipe(X.mask); early = ask(im); } Pages.render(raw, d); toLines(raw); wipe(X.raw); } else X.lines.drawImage(await image(a.line), 0, 0, PW, PH); };
const fresh = (title, src, from) => { const a = { id: uid(), title, src }; const name = from && 'built-in ' + title; return open(a, () => drawLines(a, name), name, from); };
// Drawings from before 1.7 did not note their page. If the name fits and the lines match, use the sharp version.
const recognise = async a => {
  const p = !a.src && Pages.list.find(p => p.name === a.title); if (!p) return; const small = f => { const c = mk(225, 300), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 225, 300); f(c, g); return g.getImageData(0, 0, 225, 300).data; };
  const im = await image(a.line), big = mk(900, 1200); Pages.render(big, p.draw); const x = small((c, g) => { g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 225, 300); }), y = small((c, g) => { g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, 225, 300); }); let d = 0; for (let i = 0; i < x.length; i += 4) d += Math.abs(x[i] - y[i]); if (d / (x.length / 4) < 8) a.src = { page: p.id };
};
const image = async b => { const i = new Image(), u = URL.createObjectURL(b); try { i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); } };
const resume = async (id, from) => {
  await saving; const a = await Art.get(id); if (!a) return;
  await open(a, async () => {
    await recognise(a).catch(() => {}); await drawLines(a, a.id);
    if (a.tiles) await Promise.all(a.tiles.map(async (b, i) => { if (b) X.paint.drawImage(await image(b), Math.round(i % ACROSS * PW / ACROSS), Math.round((i / ACROSS | 0) * PH / DOWN), Math.round(PW / ACROSS), Math.round(PH / DOWN)); }));
    else { X.paint.imageSmoothingQuality = 'high'; X.paint.drawImage(await image(a.paint), 0, 0, PW, PH); for (let i = 0; i < ACROSS * DOWN; i++) stale.add(i); } // an older drawing: its first save moves it to the new form
  }, a.id, from);
};
$('back').onclick = () => { if (opening) return; finish(false); land(); const s = save(); clearTimeout(saveT); $('studio').hidden = true; $('menu').hidden = true; closePicker(); art = null; watch(false); shelves.back(); s.then(() => { if ($('studio').hidden) shelves.refresh(); }); };
const startPage = async (id, from) => { const p = await MyPages.get(id); if (!p) return; const a = { id: uid(), title: p.title, src: p.src, line: p.line }; await open(a, () => drawLines(a, p.id), p.id, from); };
const importFile = async f => {
  const im = await image(f); setup(); [X.lines, X.paint, X.raw].forEach(wipe);
  const W = PW, H = PH, g = X.raw,  turn = im.width > im.height, iw = turn ? im.height : im.width, ih = turn ? im.width : im.height, k = Math.min(W / iw, H / ih); g.save(); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.translate(W / 2, H / 2); if (turn) g.rotate(Math.PI / 2); g.imageSmoothingQuality = 'high'; g.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k); g.restore(); toLines(raw, true); wipe(X.raw);
  return { title: (f.name.replace(/\.\w+$/, '') || 'My page').slice(0, 40), line: await blob(lines), thumb: flat(420, 560).toDataURL('image/jpeg', .85) };
};
$('blank').onclick = () => fresh('Blank paper', { page: 'blank' });
document.querySelectorAll('[data-make]').forEach(b => b.onclick = () => { const k = b.dataset.make, s = Math.random() * 1e9 | 0; fresh('My ' + k, { make: k, seed: s }); });

/* ---------- home ---------- */
const shelves = initLibrary({ toast, startPage, startBuiltIn: fresh, resume, importFiles: importFile, prefs, savePrefs });
const toURL = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
const fromURL = u => { const [h, d] = u.split(','), s = atob(d), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: /:(.*?);/.exec(h)[1] }); };
let backupReady = null;
$('backup').onclick = async () => {
  // Building the file can outlast the tap that Safari needs for its share sheet, so sharing is a second tap.
  if (backupReady) { const b = backupReady; backupReady = null; $('backup').textContent = 'Save a backup'; return give(b, 'scribble-backup.json'); }
  const all = await Art.all(), pages = await MyPages.all(), folders = await Folders.all(); if (!all.length && !pages.length) return toast('Nothing to back up yet');
  $('backup').textContent = 'Preparing';
  // One row per line, so a large backup can be written and read back a piece at a time.
  const rows = []; const row = (k, d) => rows.push((rows.length ? ',\n' : '') + JSON.stringify({ k, d }));
  for (const f of folders) row('folder', f); for (const p of pages) row('page', p.line ? { ...p, line: await toURL(p.line) } : p);
  for (const { paint: p, tiles: t, line: l, ...a } of all) row('art', { ...a, line: await toURL(l), ...(t ? { tiles: await Promise.all(t.map(b => b && toURL(b))) } : { paint: await toURL(p) }) });
  backupReady = new Blob(['{"app":"scribble","v":3,"rows":[\n', ...rows, '\n]}'], { type: 'application/json' }); $('backup').textContent = 'Ready: tap to save it';
};
const bring = {
  art: async a => {
    if (!/^data:image\/jpeg/.test(a.thumb)) throw 0; const old = await Art.get(a.id); if (old && old.updated >= a.updated) return;
    const s = a.src, src = s && (s.make ? { make: String(s.make), seed: +s.seed } : { page: String(s.page) }), b = { id: String(a.id), title: String(a.title), updated: +a.updated, finished: !!a.finished, thumb: a.thumb, line: fromURL(a.line) };
    if (src) b.src = src; if (a.tiles) b.tiles = a.tiles.map(t => t && fromURL(t)); else b.paint = fromURL(a.paint); await Art.put(b);
  },
  folder: async f => { if (!await Folders.get(f.id)) await Folders.put({ id: String(f.id), name: String(f.name), added: +f.added }); },
  page: async p => { if (p.line && !/^data:image\/jpeg/.test(p.thumb)) throw 0; if (await MyPages.get(p.id)) return; const s = p.src, q = { id: String(p.id), folder: p.folder ? String(p.folder) : null }; if (s) q.src = s.make ? { make: String(s.make), seed: +s.seed } : { page: String(s.page) }; await MyPages.put(p.line ? { ...q, title: String(p.title), added: +p.added, line: fromURL(p.line), thumb: p.thumb } : q); }
};
const eachLine = async (f, go) => { const r = f.stream().pipeThrough(new TextDecoderStream()).getReader(); let bits = []; for (;;) { const { done, value } = await r.read(); if (done) break; const l = value.split('\n'); bits.push(l[0]); for (let i = 1; i < l.length; i++) { await go(bits.join('')); bits = [l[i]]; } } await go(bits.join('')); };
$('restoreFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    if ((await f.slice(0, 40).text()).startsWith('{"app":"scribble","v":3,')) await eachLine(f, async l => { if (!l.startsWith('{"k":')) return; const { k, d } = JSON.parse(l.replace(/,$/, '')); if (Object.hasOwn(bring, k)) await bring[k](d); });
    else {
      const j = JSON.parse(await f.text()); if (!['scribble', 'colour-tin'].includes(j.app)) throw 0;
      for (const a of j.items) await bring.art(a); for (const q of j.folders || []) await bring.folder(q); for (const p of j.pages || []) await bring.page(p);
      if (!j.pages) await shelves.adopt(); // older backups had no pages of their own
    }
    toast('Backup restored'); shelves.refresh(); }
  catch { toast('That is not a Scribble backup.'); }
};
{ // cover: a tin of pencils
  const cols = 'ffc93c f76707 e03131 ff8fab ffffff 9b5de5 4c6ef5 22b8cf 12b886 82c91e ffd43b fd7e14 7a3b1d f783ac 74c0fc 5f3dc4 2b8a3e ffe8a1 e8590c 1864ab'.split(' ');
  $('pencils').innerHTML = cols.map((c, i) => { const y = 12 + [26, 4, 44, 16, 58, 30, 0, 50, 22, 38][i % 10]; return `<g transform="translate(${i * 60},${y})"><path d="M30 0L55 74V200H5V74z" fill="#f1d3ae"/><path d="M30 0L38 24Q30 29 22 24z" fill="#${c}"/><path d="M5 74Q13 60 21.6 74T38.4 74T55 74V200H5z" fill="#${c}"/><path d="M21.6 74V200H38.4V74Q30 60 21.6 74z" fill="#fff" opacity=".22"/><path d="M38.4 74V200H55V74Q46 60 38.4 74z" fill="#2a1a22" opacity=".14"/></g>`; }).join('');
}
shelves.start().then(() => { ['paper', 'fine', 'wax', 'weave', 'cloud'].forEach((k, i) => setTimeout(Engine.grain, 700 + i * 90, k)); setTimeout(drawBrushes, 1250); }); // textures and brush pictures are ready before she opens a page

/* ---------- the app itself: updates and sharing ---------- */
startPwa(() => $('studio').hidden && !busy && !dirty); // never swap versions while a drawing is open
$('version').textContent = VERSION; $('install').hidden = !inIosBrowser();
let found = false;
$('update').onclick = async () => {
  const b = $('update'), s = $('updateNote'); b.disabled = true;
  try {
    if (found) { s.textContent = 'Downloading the update'; await installUpdate(); }
    else { const v = await findUpdate(); found = !!v; s.textContent = v ? `Version ${v} is ready. Your drawings stay.` : 'You have the latest version.'; b.textContent = v ? 'Update now' : 'Check for updates'; }
  } catch (e) { s.textContent = e.message; }
  b.disabled = false;
};
$('shareApp').onclick = async () => { const r = await shareApp('Scribble', 'An ad-free colouring book for iPad.'); if (r === 'copied') toast('Link copied'); if (r === 'failed') toast(appUrl(), 9000); };
if (import.meta.env.DEV || import.meta.env.MODE === 'test') window.__tin = { boxes: () => boxes, v, recover: () => recover() };
