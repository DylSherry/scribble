/* Original line art, drawn in code. Every page is a function that paints white
   shapes with black outlines, back to front, on a 1800 x 2400 sheet. */
export const PAGE_W = 1800, PAGE_H = 2400;

export const Pages = (() => {
  let c, R;
  const TAU = Math.PI * 2;
  const rng = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rnd = (a, b) => a + R() * (b - a);
  const pick = a => a[Math.floor(R() * a.length)];
  const base = { s: 1 };

  // Line width stays constant on paper however much a motif is scaled.
  const lw = w => { const m = c.getTransform(); c.lineWidth = w * base.s / Math.hypot(m.a, m.b); };
  const P = d => (typeof d === 'string' ? new Path2D(d) : d);
  const shape = (d, w = 7) => { const p = P(d); lw(w); c.fill(p); c.stroke(p); };
  const line = (d, w = 5) => { lw(w); c.stroke(P(d)); };
  const ink = d => { c.save(); c.fillStyle = '#000'; c.fill(P(d)); c.restore(); };
  const at = (x, y, rot, sc, fn) => { c.save(); c.translate(x, y); c.rotate(rot); Array.isArray(sc) ? c.scale(sc[0], sc[1]) : c.scale(sc, sc); fn(); c.restore(); };
  const ell = (x, y, rx, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; };
  const inside = (d, fn, w = 7) => { const p = P(d); shape(p, w); c.save(); c.clip(p); fn(); c.restore(); line(p, w); };
  const ring = (n, fn, off = 0) => { for (let i = 0; i < n; i++) { c.save(); c.rotate((i + off) / n * TAU); fn(i); c.restore(); } };
  const tube = (d, w, o = 7) => {
    const p = P(d), m = c.getTransform(), k = base.s / Math.hypot(m.a, m.b);
    c.save(); c.lineWidth = w + 2 * o * k; c.stroke(p); c.strokeStyle = '#fff'; c.lineWidth = w; c.stroke(p); c.restore();
  };
  const petal = (r0, r1, w) => { const L = r1 - r0; return `M0 ${-r0}C${-w} ${-r0 - L * .3} ${-w} ${-r0 - L * .75} 0 ${-r1}C${w} ${-r0 - L * .75} ${w} ${-r0 - L * .3} 0 ${-r0}Z`; };
  const round = (r0, r1, w) => { const L = r1 - r0; return `M0 ${-r0}C${-w * .8} ${-r0 - L * .3} ${-w * 1.25} ${-r1} 0 ${-r1}C${w * 1.25} ${-r1} ${w * .8} ${-r0 - L * .3} 0 ${-r0}Z`; };
  const heart = r => `M0 ${r}C${-r * 1.7} ${-r * .1} ${-r * .9} ${-r * 1.3} 0 ${-r * .5}C${r * .9} ${-r * 1.3} ${r * 1.7} ${-r * .1} 0 ${r}Z`;
  const star = (r, n = 5, k = .45) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, q = i % 2 ? r * k : r; d += (i ? 'L' : 'M') + Math.sin(a) * q + ' ' + -Math.cos(a) * q; } return d + 'Z'; };

  const leaf = (L, w, veins = 3) => {
    shape(petal(0, L, w));
    line(`M0 0L0 ${-L * .86}`);
    for (let i = 1; i <= veins; i++) { const y = -L * (.15 + .5 * i / veins), k = w * .42 * Math.sin(Math.PI * Math.min(1, -y / L + .1)); line(`M0 ${y}L${-k} ${y - L * .1}M0 ${y}L${k} ${y - L * .1}`, 4); }
  };

  const flower = (r, type) => {
    const cen = q => { shape(ell(0, 0, q)); if (q > 34) ring(8, () => shape(ell(0, -q * .6, q * .16), 4)); };
    if (type === 0) { ring(12, () => shape(round(r * .2, r, r * .2)), .5); ring(12, () => shape(round(r * .15, r * .72, r * .15))); cen(r * .28); }
    if (type === 1) { ring(6, () => { shape(round(r * .1, r, r * .45)); line(`M0 ${-r * .35}L0 ${-r * .75}M${-r * .08} ${-r * .38}L${-r * .16} ${-r * .66}M${r * .08} ${-r * .38}L${r * .16} ${-r * .66}`, 4); }); cen(r * .24); }
    if (type === 2) { [1, .78, .56, .36].forEach((k, j) => ring(9 - j, () => shape(petal(0, r * k, r * k * .34)), j / 2)); shape(ell(0, 0, r * .12)); }
    if (type === 3) { ring(5, () => { shape(`M0 0C${-r * .9} ${-r * .4} ${-r * .55} ${-r * 1.1} 0 ${-r * .85}C${r * .55} ${-r * 1.1} ${r * .9} ${-r * .4} 0 0Z`); shape(petal(r * .2, r * .62, r * .12), 5); }); cen(r * .2); }
    if (type === 4) { ring(16, () => shape(petal(r * .3, r, r * .13)), .5); ring(16, () => shape(petal(r * .3, r * .88, r * .12))); shape(ell(0, 0, r * .42)); c.save(); c.clip(ell(0, 0, r * .42)); for (let i = -4; i < 5; i++) line(`M${i * r * .13 - r * .45} ${-r * .45}l${r * .9} ${r * .9}M${i * r * .13 + r * .45} ${-r * .45}l${-r * .9} ${r * .9}`, 4); c.restore(); }
  };
  const tulip = r => { shape(`M${-r * .6} ${-r * .2}C${-r * .75} ${-r} ${-r * .5} ${-r * 1.3} ${-r * .5} ${-r * 1.5}C${-r * .2} ${-r * 1.3} 0 ${-r} 0 ${-r * .9}C0 ${-r} ${r * .2} ${-r * 1.3} ${r * .5} ${-r * 1.5}C${r * .5} ${-r * 1.3} ${r * .75} ${-r} ${r * .6} ${-r * .2}C${r * .4} ${r * .15} ${-r * .4} ${r * .15} ${-r * .6} ${-r * .2}Z`); shape(`M0 ${r * .05}C${-r * .5} ${-r * .4} ${-r * .4} ${-r * 1.1} 0 ${-r * 1.55}C${r * .4} ${-r * 1.1} ${r * .5} ${-r * .4} 0 ${r * .05}Z`); line(`M0 ${-r * .2}L0 ${-r * 1.1}`, 4); };

  // Pattern fills, used inside a clipped shape.
  const pat = (kind, x, y, w, h, s = 70) => {
    if (kind === 'scale') for (let j = Math.ceil(h / (s * .5)) + 1; j >= 0; j--) for (let i = -1; i <= w / s + 1; i++) { const cx = x + i * s + (j % 2) * s / 2, cy = y + j * s * .5; shape(ell(cx, cy, s * .5), 5); }
    if (kind === 'dot') for (let j = 0; j <= h / s; j++) for (let i = 0; i <= w / s; i++) shape(ell(x + i * s + (j % 2) * s / 2, y + j * s, s * .24), 5);
    if (kind === 'stripe') for (let i = 0; i <= w / s; i++) line(`M${x + i * s} ${y}V${y + h}`);
    if (kind === 'row') for (let i = 0; i <= h / s; i++) line(`M${x} ${y + i * s}H${x + w}`);
    if (kind === 'diamond') for (let i = -h / s; i <= (w + h) / s; i++) line(`M${x + i * s} ${y}l${h} ${h}M${x + i * s} ${y}l${-h} ${h}`);
    if (kind === 'zig') for (let j = 0; j <= h / s + 1; j++) { let d = `M${x} ${y + j * s}`; for (let i = 0; i <= w / s; i++) d += `l${s / 2} ${-s * .4}l${s / 2} ${s * .4}`; line(d); }
    if (kind === 'wave') for (let j = 0; j <= h / s + 1; j++) { let d = `M${x} ${y + j * s}`; for (let i = 0; i <= w / s; i++) d += `q${s / 4} ${-s * .4} ${s / 2} 0t${s / 2} 0`; line(d); }
    if (kind === 'heart') for (let j = 0; j <= h / s; j++) for (let i = 0; i <= w / s; i++) at(x + i * s + (j % 2) * s / 2, y + j * s, 0, 1, () => shape(heart(s * .25), 5));
    if (kind === 'daisy') for (let j = 0; j <= h / s; j++) for (let i = 0; i <= w / s; i++) at(x + i * s + (j % 2) * s / 2, y + j * s * .9, j + i, 1, () => { ring(6, () => shape(ell(0, -s * .2, s * .1, s * .15), 4)); shape(ell(0, 0, s * .1), 4); });
  };
  const PATS = ['scale', 'dot', 'stripe', 'diamond', 'zig', 'wave', 'heart', 'daisy'];

  const cloud = (x, y, s) => at(x, y, 0, s, () => shape('M-150 40C-210 40 -220 -40 -150 -45C-150 -110 -60 -130 -30 -80C10 -140 110 -110 100 -45C170 -55 190 40 120 40Z'));
  const moon = (x, y, r) => at(x, y, -.35, 1, () => shape(`M${r * .3} ${-r}A${r} ${r} 0 1 0 ${r * .3} ${r}A${r * 1.08} ${r * 1.08} 0 0 1 ${r * .3} ${-r}Z`));
  const stars = (list) => list.forEach(([x, y, r]) => at(x, y, x % 1.3, 1, () => shape(star(r), 6)));
  const grass = (y, n = 60) => { for (let i = 0; i < n; i++) at(i / (n - 1) * 1800, y + rnd(-10, 40), rnd(-.35, .35), 1, () => shape(`M-20 60C-16 -30 -6 -80 ${rnd(-14, 14)} ${-rnd(110, 210)}C14 -70 20 -20 20 60Z`, 6)); };

  const mandala = seed => {
    R = rng(seed);
    const corner = (x, y) => at(x, y, 0, 1, () => { ring(16, () => shape(round(150, 400, 80)), .5); ring(16, () => shape(petal(120, 330, 50))); shape(ell(0, 0, 210)); ring(16, () => shape(ell(0, -170, 26), 5)); shape(ell(0, 0, 130)); ring(12, () => shape(petal(30, 122, 26), 5)); shape(ell(0, 0, 40)); });
    corner(0, 0); corner(1800, 0); corner(0, 2400); corner(1800, 2400);
    c.translate(900, 1200);
    const n = pick([8, 10, 12, 16]);
    let r = 860;
    const bands = [
      (a, b, m) => { ring(m, () => { shape(round(a * .8, b, b * 2.6 / m)); shape(round(a * .95, b - (b - a) * .28, b * 1.5 / m), 5); }, .5); ring(m, () => shape(petal(a * .8, b * .96, b * 1.5 / m))); },
      (a, b, m) => { ring(m, () => { shape(petal(a * .8, b, b * 3.4 / m)); shape(petal(a * .9, b - (b - a) * .3, b * 1.8 / m), 5); shape(ell(0, -(a + (b - a) * .3), (b - a) * .1), 5); }); },
      (a, b, m) => { shape(ell(0, 0, b)); const q = (b - a) * .36; ring(Math.floor(TAU * (a + b) / 2 / (q * 2.5)), () => { shape(ell(0, -(a + b) / 2, q)); shape(ell(0, -(a + b) / 2, q * .5), 5); }); },
      (a, b, m) => { shape(ell(0, 0, b)); ring(m * 2, () => shape(`M${-b * 2.6 / m / 1.7} ${-a * .97}L0 ${-b * .97}L${b * 2.6 / m / 1.7} ${-a * .97}Z`, 6)); },
      (a, b, m) => { ring(m * 2, () => { shape(ell(0, -b * .9, b * 1.75 / m, b * .1)); }); shape(ell(0, 0, b * .93)); ring(m, () => at(0, -(a + b * .93) / 2, 0, 1, () => shape(heart((b * .93 - a) * .36), 6))); },
      (a, b, m) => { ring(m, () => { at(0, -a * .85, 0, 1, () => leaf(b - a * .85, b * 1.5 / m, 3)); }, .5); ring(m, () => { shape(round(a * .8, a + (b - a) * .75, b * 1.6 / m)); shape(ell(0, -(a + (b - a) * .42), (b - a) * .15), 5); }); }
    ];
    let last = -1;
    while (r > 190) {
      const step = Math.max(90, r * rnd(.2, .3)); let k; do k = Math.floor(R() * bands.length); while (k === last); last = k;
      const a = Math.max(120, r - step); bands[k](a, r, n); shape(ell(0, 0, a)); r = a - 14; if (r > 190) shape(ell(0, 0, r));
    }
    flower(r, pick([0, 2, 4]));
  };

  const garden = seed => {
    R = rng(seed);
    at(rnd(400, 1400), 330, 0, 1, () => { ring(16, i => shape(petal(170, i % 2 ? 300 : 250, 36))); shape(ell(0, 0, 160)); shape(ell(0, 0, 110), 5); });
    cloud(rnd(150, 350), rnd(250, 420), 1.1); cloud(rnd(1450, 1650), rnd(480, 620), 1.2);
    const rows = [[850, 6, 150], [1240, 5, 175], [1650, 5, 190]];
    rows.forEach(([y, n, size], j) => {
      const heads = [];
      for (let i = 0; i < n; i++) {
        const x = (i + .5 + rnd(-.16, .16)) * 1800 / n, hy = y + rnd(-110, 110), bend = rnd(-60, 60);
        heads.push([x, hy, bend]);
        tube(`M${x} ${hy}Q${x + bend} ${(hy + 2300) / 2} ${x} 2400`, 16);
        for (const [f, s] of [[.35, -1], [.5, 1], [.68, -1]]) at(x + bend * .45, hy + (2300 - hy) * f, s * rnd(.8, 1.2), 1, () => leaf(rnd(170, 230), 62));
      }
      heads.forEach(([x, hy]) => { const t = Math.floor(R() * 6); at(x, hy, t === 5 ? rnd(-.15, .15) : rnd(0, 1), 1, () => t === 5 ? tulip(size * .85) : flower(size * rnd(.85, 1.1), t)); });
    });
    grass(2330, 46);
    for (let i = 0; i < 3; i++) at(rnd(200, 1600), [640, 1010, 610][i] - i * 20, rnd(-.6, .6), .16, () => wings(false));
  };

  const quilt = seed => {
    R = rng(seed);
    const s = 300;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) at(i * s + 150, j * s + 150, Math.floor(R() * 4) * Math.PI / 2, 1, () => {
      const h = 150, sq = `M-150 -150H150V150H-150Z`; shape(sq);
      const t = Math.floor(R() * 10);
      c.save(); c.clip(P(sq));
      if (t === 0) { [150, 112, 74, 36].forEach(q => shape(`M0 ${-q}L${q} 0L0 ${q}L${-q} 0Z`)); }
      if (t === 1) { [280, 220, 160, 100, 48].forEach(q => shape(ell(-h, -h, q))); [100, 56].forEach(q => shape(ell(h, h, q))); }
      if (t === 2) { ring(4, () => shape(petal(0, 200, 90), 7), .5); ring(4, () => shape(petal(0, 140, 40))); shape(ell(0, 0, 30)); }
      if (t === 3) flower(138, 0);
      if (t === 4) { ring(8, () => shape(`M0 0L-60 -145L0 -212L60 -145Z`)); shape(star(110, 8, .5)); shape(ell(0, 0, 40)); }
      if (t === 5) pat('scale', -150, -150, 300, 300, 100);
      if (t === 6) { ring(4, () => { shape('M0 0L-150 -150H150Z'); shape('M0 -46L-68 -118H68Z', 5); }); }
      if (t === 7) { shape(ell(0, 0, 140)); flower(128, 3); }
      if (t === 8) { ring(4, () => shape('M0 0V-150H-75L-150 -75V0Z')); ring(4, () => shape(ell(-75, -62, 32))); }
      if (t === 9) { shape(ell(0, 0, 142)); flower(134, 2); }
      c.restore(); line(sq, 9);
    });
  };

  function wings(full = true) {
    const up = 'M0 -60C120 -520 520 -800 740 -650C900 -520 720 -120 30 20Z', lo = 'M10 0C440 20 680 260 570 540C470 760 150 600 0 120Z';
    for (const m of [-1, 1]) { c.save(); c.scale(m, 1);
      inside(lo, () => { if (!full) return;
        for (let a = .1; a < 1.5; a += .2) line(`M0 40L${Math.cos(a) * 900} ${40 + Math.sin(a) * 900}`, 6);
        shape('M20 30C330 60 500 230 430 420C370 540 150 440 10 110Z');
        for (let a = .25; a < 1.4; a += .28) line(`M0 40L${Math.cos(a) * 480} ${40 + Math.sin(a) * 480}`, 5);
        shape(ell(300, 280, 100)); shape(ell(300, 280, 62)); shape(ell(300, 280, 26));
        [[565, 330], [560, 440], [515, 535], [425, 595], [325, 600]].forEach(([x, y]) => shape(ell(x, y, 24), 5)); });
      inside(up, () => { if (!full) return;
        for (let a = -1.45; a < 0; a += .17) line(`M0 0L${Math.cos(a) * 1200} ${Math.sin(a) * 1200}`, 6);
        shape('M20 -70C130 -420 420 -620 590 -520C690 -430 520 -130 50 0Z');
        for (let a = -1.2; a < -.2; a += .22) line(`M10 -20L${Math.cos(a) * 640} ${-20 + Math.sin(a) * 640}`, 5);
        shape(ell(430, -400, 118)); shape(ell(430, -400, 80)); at(430, -400, .3, 1, () => shape(star(52, 8, .6), 5));
        shape(ell(235, -235, 60)); shape(ell(235, -235, 30), 5);
        [[400, -655], [510, -685], [620, -680], [715, -630], [760, -540], [740, -430], [680, -325], [590, -235]].forEach(([x, y]) => shape(ell(x, y, 27), 5)); });
      if (!full) { shape(ell(420, -380, 130)); shape(ell(320, 300, 100)); }
      line(`M10 -190C60 -330 130 -420 230 -470`, full ? 8 : 6); shape(ell(236, -474, full ? 18 : 28), 6); c.restore(); }
    shape('M0 -230C50 -230 56 -170 36 -140C60 -60 50 60 0 330C-50 60 -60 -60 -36 -140C-56 -170 -50 -230 0 -230Z');
    if (full) for (let y = 0; y < 240; y += 45) line(`M${-42 + y * .12} ${y}Q0 ${y + 26} ${42 - y * .12} ${y}`);
  }

  const butterfly = () => {
    R = rng(4);
    const spots = [[190, 230, 200, 0], [560, 170, 150, 2], [1620, 220, 210, 4], [1240, 160, 150, 3], [120, 640, 130, 1], [1690, 640, 140, 0], [180, 2180, 220, 4], [600, 2260, 170, 1], [1000, 2240, 160, 2], [1370, 2250, 170, 3], [1660, 2140, 200, 0], [110, 1790, 140, 3], [1700, 1780, 130, 2], [900, 210, 130, 1]];
    spots.forEach(([x, y, r]) => { for (let i = 0; i < 6; i++) at(x, y, i * 1.05 + x, 1, () => leaf(r * 1.6, r * .4)); });
    spots.forEach(([x, y, r, t]) => at(x, y, x, 1, () => flower(r, t)));
    at(900, 1200, 0, 1.06, () => wings(true));
  };

  const cat = () => {
    R = rng(9);
    shape(ell(900, 1080, 800)); shape(ell(900, 1080, 730));
    at(900, 1080, 0, 1, () => ring(40, () => shape(ell(0, -765, 22), 5)));
    c.save(); c.clip(ell(900, 1080, 727)); moon(420, 760, 130); stars([[640, 520, 44], [900, 440, 34], [1180, 500, 46], [1400, 720, 40], [1470, 980, 30], [310, 1060, 36], [1300, 900, 28]]); c.restore();
    for (const m of [-1, 1]) at(900 + m * 640, 2010, 0, [m, 1], () => { for (const [a, L] of [[-.75, 520], [-.4, 660], [0, 760], [.4, 640], [.75, 480]]) at(0, 0, a, 1, () => leaf(L, 105, 6)); });
    at(900, 0, 0, 1, () => { inside('M-640 2110C-720 1960 -560 1930 0 1930C560 1930 720 1960 640 2110C720 2270 560 2300 0 2300C-560 2300 -720 2270 -640 2110Z', () => pat('diamond', -700, 1900, 1400, 420, 120)); });
    tube('M1130 1960C1500 2010 1580 1720 1420 1590C1330 1520 1230 1600 1290 1680', 100);
    inside('M600 2010C470 1640 600 1230 900 1230C1200 1230 1330 1640 1200 2010C1100 2070 700 2070 600 2010Z', () => { for (let i = 0; i < 5; i++) line(`M520 ${1500 + i * 95}q90 -10 130 44M1280 ${1500 + i * 95}q-90 -10 -130 44`, 6); });
    inside('M900 1290C1060 1290 1100 1560 1050 1760C1000 1900 800 1900 750 1760C700 1560 740 1290 900 1290Z', () => pat('scale', 700, 1300, 420, 620, 96), 6);
    for (const m of [-1, 1]) at(900 + m * 235, 1900, 0, [m, 1], () => { shape(ell(0, 0, 165, 140)); shape('M-215 60C-230 0 -120 -10 -40 20C40 20 90 120 0 128H-170C-215 128 -222 100 -215 60Z'); line('M-150 128V84M-90 128V84'); });
    for (const m of [-1, 1]) at(900, 1020, 0, [m, 1], () => { shape('M110 -190C180 -350 300 -440 350 -420C390 -360 390 -180 320 -40Z'); shape('M190 -205C230 -300 290 -350 318 -340C340 -290 340 -200 300 -120Z', 6); });
    shape('M900 790C1130 790 1260 920 1250 1070C1240 1230 1080 1310 900 1310C720 1310 560 1230 550 1070C540 920 670 790 900 790Z');
    for (const m of [-1, 1]) at(900, 1080, 0, [m, 1], () => { line('M90 -10Q165 62 240 -10', 9); line('M112 14l-16 26M150 30l-8 30M188 28l12 28M222 12l18 22', 6); line('M170 110L430 70M176 138L440 146M168 166L420 220', 5); line('M0 122Q30 172 84 150', 7); shape(ell(228, 96, 44, 28), 5); });
    at(900, 1170, 0, 1, () => shape('M-36 -10C-30 -34 30 -34 36 -10C26 20 10 32 0 32C-10 32 -26 20 -36 -10Z'));
    [[620, 860, 78, 1, -.6], [745, 790, 90, 0, -.2], [900, 765, 108, 4, 0], [1055, 790, 90, 0, .2], [1180, 860, 78, 1, .6]].forEach(([x, y, r, t, a]) => { at(x, y, a - .9, 1, () => leaf(r * 1.6, r * .5, 2)); at(x, y, a + .9, 1, () => leaf(r * 1.6, r * .5, 2)); });
    [[620, 860, 78, 1], [1180, 860, 78, 1], [745, 790, 90, 0], [1055, 790, 90, 0], [900, 765, 108, 4]].forEach(([x, y, r, t]) => at(x, y, x, 1, () => flower(r, t)));
    shape(ell(900, 1330, 48)); line('M856 1322H944M900 1340V1376', 6); shape(ell(900, 1342, 9), 5);
  };

  const koi = first => { // first: the original, blunter fish. Drawings already coloured on it must keep it.
    R = rng(12);
    for (const [x, y] of [[420, 420], [1400, 1250], [500, 1950], [1500, 2150]]) [330, 260, 190].forEach(r => shape(ell(x, y, r, r * .8), 5));
    const pad = (x, y, r, a) => at(x, y, a, 1, () => { shape(`M0 0L${-r * .28} ${-r * .96}A${r} ${r} 0 1 0 ${r * .28} ${-r * .96}Z`); for (let i = 1; i < 11; i++) { const q = .28 + i * (TAU - .56) / 11; line(`M0 0L${Math.sin(q) * r * .84} ${-Math.cos(q) * r * .84}`); } });
    const fish = (x, y, rot, s, flip, kind) => at(x, y, rot, [s, s * flip], () => {
      const N = 40, mid = t => [t * 900 - 450, Math.sin(t * Math.PI * 1.15) * -130], wid = t => t < .3 ? 138 * Math.pow(1 - (1 - t / .3) ** 2, .5) : 34 + 104 * Math.pow(Math.cos((t - .3) / .7 * Math.PI / 2), 1.1);
      let a = '', b = '';
      if (!first) for (let i = 0; i <= 160; i++) { // measured straight across the fish, with extra points around the nose, so the head is round
        const t = (i / 160) ** 2, [px, py] = mid(t), [qx, qy] = mid(t + .001), l = Math.hypot(qx - px, qy - py), nx = -(qy - py) / l, ny = (qx - px) / l, w = t < .3 ? 132 * Math.sqrt(1 - (1 - t / .3) ** 2) : 34 + 98 * Math.pow(Math.cos((t - .3) / .7 * Math.PI / 2), 1.1);
        a += (i ? 'L' : 'M') + (px - nx * w) + ' ' + (py - ny * w); b = 'L' + (px + nx * w) + ' ' + (py + ny * w) + b;
      } else for (let i = 0; i <= N; i++) { const t = i / N, [px, py] = mid(t), w = wid(t); a += (i ? 'L' : 'M') + px + ' ' + (py - w); b = 'L' + px + ' ' + (py + w) + b; }
      const body = a + b + 'Z', [tx, ty] = mid(1);
      const fin = (d, lines) => { shape(d); line(lines, 4); };
      fin(`M${tx - 20} ${ty}C${tx + 90} ${ty - 40} ${tx + 190} ${ty - 200} ${tx + 330} ${ty - 190}C${tx + 260} ${ty - 90} ${tx + 230} ${ty - 30} ${tx + 210} ${ty + 20}C${tx + 260} ${ty + 90} ${tx + 290} ${ty + 170} ${tx + 260} ${ty + 260}C${tx + 130} ${ty + 210} ${tx + 60} ${ty + 90} ${tx - 20} ${ty}Z`, `M${tx + 20} ${ty}Q${tx + 160} ${ty - 60} ${tx + 260} ${ty - 160}M${tx + 20} ${ty + 6}Q${tx + 110} ${ty - 10} ${tx + 190} ${ty - 40}M${tx + 20} ${ty + 12}Q${tx + 110} ${ty + 40} ${tx + 180} ${ty + 80}M${tx + 20} ${ty + 16}Q${tx + 130} ${ty + 110} ${tx + 226} ${ty + 210}`);
      fin('M-190 0C-200 130 -110 260 20 290C40 200 0 60 -70 0Z', 'M-150 30Q-110 150 -20 240M-110 20Q-60 120 0 200');
      fin('M-190 -160C-170 -290 -60 -370 60 -370C60 -280 0 -180 -60 -150Z', 'M-150 -190Q-90 -290 10 -340M-105 -180Q-50 -250 20 -290');
      inside(body, () => { pat(kind, -460, -330, 1000, 520, 92); shape('M-520 -320H-260C-200 -160 -210 0 -270 140H-520Z'); });
      fin('M-150 -130C-60 -240 130 -260 230 -210C180 -150 60 -110 -40 -105Z', 'M-90 -125Q10 -200 130 -212M-30 -118Q60 -165 160 -178');
      if (first) { shape(ell(-340, -118, 24)); ink(ell(-340, -118, 11)); shape(ell(-345, 28, 24)); ink(ell(-345, 28, 11)); line('M-440 -70q-70 -20 -90 -70M-440 -20q-70 30 -100 80', 6); }
      else { shape(ell(-328, -120, 24)); ink(ell(-330, -120, 11)); shape(ell(-352, 6, 24)); ink(ell(-354, 6, 11)); line('M-428 -66q-56 -16 -84 -70M-436 22q-50 26 -74 76', 6); line('M-424 -12q16 10 14 28', 5); }
    });
    pad(1480, 330, 270, .8); pad(1130, 170, 170, 2.4); pad(220, 1080, 240, -1.2); pad(1640, 1720, 220, 2); pad(260, 2230, 250, .3); pad(900, 2290, 170, 5);
    fish(760, 720, .5, 1.12, 1, 'scale'); fish(1000, 1640, Math.PI + .35, 1.12, 1, 'scale');
    const lotus = (x, y, r) => at(x, y, 0, 1, () => { for (const [n, L, sp] of [[7, 1, 1.5], [6, .92, 1.1], [5, .8, .75]]) for (let i = 0; i < n; i++) { const a = ((i / (n - 1)) * 2 - 1) * sp; at(0, 0, a, 1, () => shape(petal(0, r * L, r * .3))); } at(0, 0, 0, 1, () => shape(petal(0, r * .7, r * .28))); });
    lotus(1490, 370, 230); lotus(230, 1110, 210); lotus(280, 2260, 200); lotus(1650, 1750, 170);
  };

  const mushrooms = () => {
    R = rng(21);
    moon(330, 380, 180); stars([[640, 240, 46], [980, 190, 36], [1120, 380, 34], [1600, 200, 40], [1660, 560, 44], [160, 720, 38], [560, 520, 28]]);
    inside('M0 1720C500 1560 1300 1560 1800 1720V2400H0Z', () => {});
    const small = (x, y, s, k) => at(x, y, 0, s, () => { shape('M-60 0C-40 -120 -50 -220 -46 -300H46C50 -220 40 -120 60 0C30 24 -30 24 -60 0Z'); inside('M-190 -280C-200 -450 -90 -540 0 -540C90 -540 200 -450 190 -280C90 -230 -90 -230 -190 -280Z', () => { k ? [[-110, -380, 38], [0, -450, 46], [110, -370, 40], [20, -320, 28], [-60, -290, 20]].forEach(a => shape(ell(...a), 6)) : pat('stripe', -190, -560, 400, 340, 62); }); });
    small(230, 1860, 1.35, 1); small(1600, 1830, 1.2, 0); small(1430, 1900, .8, 1);
    shape('M1130 620H1250V900H1130Z'); pat('row', 1130, 680, 120, 160, 52); shape('M1105 580H1275V640H1105Z'); [[1210, 500, 44], [1270, 410, 60], [1360, 310, 76]].forEach(a => shape(ell(...a)));
    shape('M560 1900C640 1650 640 1400 620 1180H1180C1160 1400 1160 1650 1240 1900C1080 1980 720 1980 560 1900Z');
    inside('M260 1230C200 820 540 540 900 540C1260 540 1600 820 1540 1230C1300 1370 500 1370 260 1230Z', () => { [[900, 730, 130], [560, 890, 110], [1260, 900, 118], [900, 1040, 90], [400, 1130, 90], [1420, 1150, 95], [680, 1160, 66], [1130, 1160, 72], [720, 690, 50], [1110, 720, 46]].forEach(([x, y, r]) => { shape(ell(x, y, r, r * .85)); shape(ell(x, y, r * .62, r * .5), 5); }); });
    line('M300 1262C560 1400 1240 1400 1500 1262', 6);
    shape('M760 1930V1650C760 1470 1040 1470 1040 1650V1930Z', 8); inside('M790 1930V1655C790 1505 1010 1505 1010 1655V1930Z', () => pat('stripe', 790, 1480, 240, 460, 55), 6); shape(ell(975, 1740, 15), 6); at(900, 1625, 0, 1, () => shape(heart(36), 6));
    for (const x of [690, 1112]) at(x, 1500, 0, 1, () => { shape(ell(0, 0, 70)); shape(ell(0, 0, 52), 5); line('M-52 0H52M0 -52V52', 6); });
    inside('M770 1940C720 2080 900 2200 640 2400H1180C1220 2220 1020 2080 1030 1940Z', () => { [[830, 2000], [950, 2010], [880, 2080], [990, 2100], [900, 2170], [1040, 2190], [930, 2260], [1070, 2290], [800, 2300], [950, 2350], [1110, 2380], [780, 2390]].forEach(([x, y]) => shape(ell(x, y, 54, 34), 6)); });
    for (const [x, y, r, t] of [[150, 2090, 110, 0], [400, 2130, 100, 3], [580, 2060, 74, 1], [1300, 2080, 90, 1], [1500, 2130, 110, 4], [1700, 2060, 90, 2], [280, 2280, 90, 1], [1390, 2300, 86, 3], [1640, 2290, 100, 0]]) { tube(`M${x} ${y}V2400`, 14); at(x, y + 110, -1, 1, () => leaf(130, 44, 2)); at(x, y + 110, 1, 1, () => leaf(130, 44, 2)); at(x, y, x, 1, () => flower(r, t)); }
  };

  const balloons = () => {
    R = rng(31);
    at(1520, 300, 0, 1, () => { ring(14, i => shape(petal(150, i % 2 ? 270 : 220, 34))); shape(ell(0, 0, 140)); });
    cloud(260, 260, 1.3); cloud(1500, 900, 1.2); cloud(180, 1150, 1); cloud(960, 180, .8);
    const hill = (d, k, y, s) => inside(d, () => pat(k, 0, y, 1800, 2400 - y, s));
    hill('M0 1700C300 1480 560 1500 800 1660C1100 1430 1500 1440 1800 1640V2400H0Z', 'wave', 1440, 110);
    hill('M0 1850C400 1700 700 1880 1000 1840C1300 1760 1600 1800 1800 1900V2400H0Z', 'scale', 1700, 130);
    hill('M0 2110C300 1960 700 1960 1000 2080C1300 2180 1600 2120 1800 2050V2400H0Z', 'daisy', 1960, 130);
    const balloon = (x, y, s, k) => at(x, y, 0, s, () => {
      line('M-120 330L-60 520M120 330L60 520M-45 360L-28 520M45 360L28 520', 5);
      inside('M-80 515H80L62 640H-62Z', () => { pat('row', -90, 540, 180, 100, 34); pat('stripe', -78, 515, 180, 130, 36); }); shape('M-92 500H92V530H-92Z');
      const env = 'M0 -420C260 -420 380 -240 380 -60C380 130 200 250 130 370H-130C-200 250 -380 130 -380 -60C-380 -240 -260 -420 0 -420Z';
      inside(env, () => { for (const r of [290, 180, 62]) line(`M0 -420C${r * 1.3} -400 ${r * 1.4} 60 ${r * .34} 370M0 -420C${-r * 1.3} -400 ${-r * 1.4} 60 ${-r * .34} 370`, 6);
        inside('M-400 -150Q0 -40 400 -150V30Q0 150 -400 30Z', () => { if (k === 0) for (let i = -3; i <= 3; i++) at(i * 112, 8 - Math.abs(i) ** 2 * 10, 0, 1, () => shape(star(50), 6)); if (k === 1) for (let i = -3; i <= 3; i++) at(i * 112, 0 - Math.abs(i) ** 2 * 10, 0, 1, () => shape(heart(42), 6)); if (k === 2) for (let i = -4; i <= 4; i++) shape(`M${i * 90 - 45} ${80 - i * i * 6}L${i * 90} ${-70 - i * i * 6}L${i * 90 + 45} ${80 - i * i * 6}Z`, 6); });
        for (let i = -6; i <= 6; i++) shape(ell(i * 60, 175 - i * i * 4, 24), 5); });
      shape('M-135 350H135V385H-135Z', 6); });
    balloon(1330, 1260, .66, 2); balloon(380, 780, .8, 1); balloon(960, 800, 1.15, 0);
    for (const [x, y, h] of [[180, 2180, 300], [330, 2230, 230], [1480, 2260, 330], [1640, 2220, 260], [1290, 2300, 210]]) { shape(`M${x - 16} ${y}V${y + 120}H${x + 16}V${y}Z`); for (let i = 2; i >= 0; i--) { const t = y - h + (2 - i) * -0 + (2 - i) * 0, b = y + 20 - i * h * .3, w = h * (.42 - i * .09); shape(`M${x} ${b - h * .5}L${x + w} ${b}Q${x} ${b + 26} ${x - w} ${b}Z`); } }
    line('M620 330q40 -50 70 0q40 -50 70 0M700 240q30 -40 54 0q30 -40 54 0M1180 420q34 -44 60 0q34 -44 60 0', 7);
  };

  const succulents = () => {
    R = rng(44);
    inside('M0 0H1800V2400H0Z', () => {}, 1);
    const pot = (x, y, s, k, t) => at(x, y, 0, s, () => {
      if (t === 0) { at(0, -250, 0, 1, () => { [1, .8, .6, .4].forEach((q, j) => ring(10 - j, () => shape(petal(0, 215 * q, 78 * q)), j / 2)); shape(ell(0, 0, 18)); }); }
      if (t === 1) { inside('M-95 -180C-120 -520 -60 -610 0 -610C60 -610 120 -520 95 -180Z', () => pat('stripe', -80, -620, 180, 450, 42)); for (const m of [-1, 1]) at(0, 0, 0, [m, 1], () => { tube('M100 -330C190 -320 200 -380 196 -470', 62); }); at(0, -615, 0, 1, () => flower(72, 1)); at(196, -500, 0, 1, () => flower(42, 1)); at(-196, -500, 0, 1, () => flower(42, 1)); }
      if (t === 2) for (const [a, L] of [[-1.15, 300], [1.15, 300], [-.8, 390], [.8, 390], [-.42, 460], [.42, 460], [-.12, 500], [.2, 430]]) at(0, -150, a, 1, () => { shape(`M-44 0C-40 ${-L * .5} -16 ${-L * .8} 0 ${-L}C16 ${-L * .8} 40 ${-L * .5} 44 0Z`); for (let i = 1; i < 5; i++) shape(ell(0, -L * i * .15, 11 - i * 1.5), 4); });
      if (t === 3) for (const [a, L] of [[-.35, 440], [.32, 470], [-.14, 580], [.12, 520]]) at(a * 200, -150, a, 1, () => inside(`M-46 0C-64 ${-L * .5} -40 ${-L * .85} 0 ${-L}C40 ${-L * .85} 64 ${-L * .5} 46 0Z`, () => pat('zig', -70, -L, 140, L, 60)));
      if (t === 4) { shape(ell(0, -300, 170, 165)); for (const q of [120, 66, 14]) line(ell(0, -300, q, 165), 5); at(-60, -455, -.3, 1, () => flower(52, 3)); at(50, -465, .3, 1, () => flower(60, 0)); }
      if (t === 5) { for (const [a, L] of [[-1.2, 260], [-.7, 340], [-.2, 400], [.3, 390], [.8, 330], [1.25, 250]]) { at(0, -150, a, 1, () => { line(`M0 0V${-L}`, 7); for (let i = 1; i < 5; i++) for (const m of [-1, 1]) at(0, -L * i / 5, m * .95, 1, () => shape(petal(0, 92, 34), 6)); shape(petal(L - 20, L + 80, 36), 6); }); } }
      inside('M-165 -150H165L120 90H-120Z', () => pat(k, -170, -130, 360, 260, 74)); shape('M-185 -195H185V-128H-185Z');
    });
    [[790, 0], [1510, 1], [2230, 2]].forEach(([y, r]) => {
      const types = [[1, 0, 3], [2, 4, 5], [0, 3, 1]][r], ks = [['zig', 'daisy', 'scale'], ['heart', 'stripe', 'dot'], ['diamond', 'wave', 'zig']][r];
      inside(`M40 ${y}H1760V${y + 62}H40Z`, () => { line(`M40 ${y + 24}Q500 ${y + 44} 900 ${y + 22}T1760 ${y + 30}`, 4); }, 8);
      for (const x of [200, 1600]) shape(`M${x - 22} ${y + 62}H${x + 22}L${x + 10} ${y + 130}H${x - 10}Z`);
      types.forEach((t, i) => pot([330, 900, 1470][i], y - 92, 1, ks[i], t));
    });
  };

  const whale = () => {
    R = rng(52);
    moon(1480, 350, 170); stars([[300, 260, 54], [620, 170, 38], [980, 260, 46], [1200, 160, 30], [170, 560, 34], [1690, 640, 42], [1330, 640, 30], [430, 480, 28]]);
    cloud(1000, 480, 1.05); cloud(230, 760, 1);
    const wave = (y, a, w, k) => { let d = `M${-w} ${y}`; for (let x = -w; x < 1900; x += w) d += `q${w / 2} ${-a} ${w} 0`; inside(d + 'V2400H-100Z', () => { for (let q = 1; q < 3; q++) { let e = `M${-w} ${y + q * 42}`; for (let x = -w; x < 1900; x += w) e += `q${w / 2} ${-a} ${w} 0`; line(e, 5); } }); };
    wave(1420, 90, 260); wave(1560, 90, 220);
    for (const [a, h] of [[-.7, 250], [-.35, 340], [0, 390], [.35, 340], [.7, 250]]) at(700, 905, a, 1, () => { shape(petal(0, h, 52)); }); [[470, 640], [560, 530], [700, 470], [840, 540], [930, 650]].forEach(([x, y]) => at(x, y, 0, 1, () => shape('M0 -44C30 0 34 40 0 42C-34 40 -30 0 0 -44Z', 6)));
    const body = 'M180 1420C160 1060 420 880 760 880C1120 880 1220 1120 1400 1130C1490 1130 1530 1040 1520 940C1420 930 1330 860 1340 750C1450 730 1540 780 1580 860C1610 770 1700 720 1790 760C1790 870 1720 940 1640 960C1690 1240 1560 1580 1180 1760C780 1930 220 1820 180 1420Z';
    inside(body, () => {
      for (let i = 0; i < 4; i++) at(1010 + i * 118, 1190 + i * 26, 0, 1, () => { [95 - i * 14, 62 - i * 9, 30 - i * 4].forEach(r => shape(ell(0, 0, r), 6)); });
      [[520, 1010, 70, 0], [760, 1040, 92, 4], [940, 1010, 54, 1]].forEach(([x, y, r, t]) => at(x, y, x, 1, () => flower(r, t)));
      shape('M100 1440C400 1560 900 1560 1250 1420C1450 1340 1560 1220 1640 1080V2000H100Z'); for (let i = 1; i < 7; i++) line(`M${100} ${1440 + i * 58}C400 ${1560 + i * 58} 900 ${1560 + i * 58} ${1250 + i * 26} ${1420 + i * 58}C1450 ${1340 + i * 58} 1560 ${1220 + i * 58} 1700 ${1080 + i * 70}`, 6);
    });
    shape(ell(420, 1290, 52)); shape(ell(420, 1290, 32), 5); ink(ell(428, 1284, 18)); line('M352 1236Q410 1190 484 1226', 7); shape(ell(330, 1390, 46, 28), 5);
    inside('M760 1490C820 1660 980 1780 1120 1760C1130 1620 1040 1500 930 1440Z', () => pat('wave', 740, 1440, 420, 360, 70));
    wave(1800, 110, 300); wave(1960, 110, 250); wave(2120, 110, 280); wave(2280, 110, 240);
  };

  const owl = () => {
    R = rng(61);
    shape(ell(900, 1000, 830)); at(900, 1000, 0, 1, () => { ring(28, () => shape(round(690, 822, 68))); }); shape(ell(900, 1000, 690));
    stars([[380, 720, 50], [1430, 700, 54], [300, 1000, 36], [1500, 1010, 38], [560, 470, 40], [1230, 460, 42]]);
    tube('M-40 1960C400 1840 1300 1860 1850 1720', 110); line('M100 1930q200 -50 380 -52M1250 1840q200 -20 400 -60', 5);
    for (const [x, y, a] of [[130, 1870, -.7], [260, 1830, .3], [180, 1980, -2.4], [370, 1950, 2.6], [1480, 1770, -.4], [1620, 1730, .5], [1500, 1870, 2.7], [1680, 1840, 2.2]]) at(x, y, a, 1, () => leaf(270, 88, 4));
    inside('M720 1840L640 2280L900 2160L1160 2280L1080 1840Z', () => { pat('stripe', 640, 1800, 540, 500, 74); });
    const body = 'M900 560C1220 560 1360 900 1340 1300C1320 1700 1120 1920 900 1920C680 1920 480 1700 460 1300C440 900 580 560 900 560Z';
    inside(body, () => pat('scale', 440, 1080, 940, 860, 130));
    for (const m of [-1, 1]) at(900, 0, 0, [m, 1], () => { inside('M400 960C520 1100 520 1500 330 1800C240 1700 200 1400 260 1180C290 1070 340 1000 400 960Z', () => { for (let j = 6; j >= 0; j--) for (let i = 0; i < 4; i++) at(230 + i * 90 + (j % 2) * 45, 1080 + j * 118, Math.PI, 1, () => shape(petal(-60, 120, 52), 6)); }); });
    shape('M900 1070C760 1130 560 1060 500 900C480 760 500 620 470 470C580 500 680 560 740 610C840 580 960 580 1060 610C1120 560 1220 500 1330 470C1300 620 1320 760 1300 900C1240 1060 1040 1130 900 1070Z');
    line('M900 640V760M860 630L830 720M940 630L970 720M820 640L770 700M980 640L1030 700', 6);
    for (const m of [-1, 1]) at(900 + m * 190, 850, 0, 1, () => { ring(18, () => shape(round(130, 208, 34), 6)); shape(ell(0, 0, 140)); shape(ell(0, 0, 100)); ring(12, () => shape(petal(56, 98, 16), 4)); shape(ell(0, 0, 56)); ink(ell(0, 0, 38)); c.save(); shape(ell(-14, -16, 13), 1); c.restore(); });
    shape('M900 890C950 920 950 980 900 1050C850 980 850 920 900 890Z');
    for (const x of [760, 1040]) for (const i of [-1, 0, 1]) shape(ell(x + i * 48, 1880, 25, 62), 6);
    for (const [x, y, r, t] of [[620, 1960, 100, 0], [1230, 1920, 110, 3], [440, 2060, 74, 1], [1390, 2020, 80, 2]]) at(x, y, x, 1, () => flower(r, t));
    at(230, 2260, 0, 1, () => {}); [[200, 2230, 130, 4], [1600, 2230, 130, 0]].forEach(([x, y, r, t]) => { for (let i = 0; i < 5; i++) at(x, y, i * 1.256, 1, () => leaf(r * 1.65, r * .42)); at(x, y, 0, 1, () => flower(r, t)); });
  };

  const list = [
    { id: 'cat', name: 'Moon cat', draw: cat }, { id: 'butterfly', name: 'Butterfly', draw: butterfly }, { id: 'koi2', name: 'Koi pond', draw: () => koi(false) },
    { id: 'mushrooms', name: 'Mushroom house', draw: mushrooms }, { id: 'whale', name: 'Night whale', draw: whale }, { id: 'succulents', name: 'Plant shelf', draw: succulents },
    { id: 'owl', name: 'Owl', draw: owl }, { id: 'balloons', name: 'Balloon day', draw: balloons },
    { id: 'mandala', name: 'Mandala', draw: () => mandala(7) }, { id: 'garden', name: 'Garden', draw: () => garden(3) }, { id: 'quilt', name: 'Quilt', draw: () => quilt(5) }
  ];
  const old = [{ id: 'koi', name: 'Koi pond', draw: () => koi(true) }]; // no longer offered, but still needed to open drawings made on them
  const makers = { mandala, garden, quilt };

  // Paint a page onto any canvas, at that canvas's own size.
  const render = (canvas, draw) => {
    c = canvas.getContext('2d'); const k = canvas.width / PAGE_W; base.s = k;
    c.save(); c.setTransform(k, 0, 0, k, 0, 0); base.s = k; c.fillStyle = '#fff'; c.fillRect(0, 0, PAGE_W, PAGE_H);
    c.strokeStyle = '#000'; c.lineJoin = c.lineCap = 'round'; draw(); c.restore();
  };
  return { list, old, makers, render };
})();
