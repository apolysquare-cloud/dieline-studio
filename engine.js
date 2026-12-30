/* Packpe Studio geometry engine.
   One model drives both the flat keyline and the folded 3D pack:
   every panel is a flat polygon (mm, y up, print side facing you) hinged to a parent.
   3D is only ever the flat sheet rotated about its own creases, so the two cannot disagree. */
(function (root) {
  const D = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const stage = (t, a, b) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const centroid = p => { let x = 0, y = 0, s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = a[0] * b[1] - b[0] * a[1]; s += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; } return [x / (3 * s), y / (3 * s)]; };
  const circle = (cx, cy, r) => ({ arc: { c: [cx, cy], r }, poly: Array.from({ length: 48 }, (_, i) => [cx + r * Math.cos(i * 7.5 * D), cy + r * Math.sin(i * 7.5 * D)]) });
  /* rounded rectangle hole, kept as true lines and arcs for the cutter */
  function roundRect(x0, y0, x1, y1, r) {
    r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
    const cs = [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180], [x1 - r, y0 + r, 270]], poly = [], segs = [];
    cs.forEach(([cx, cy, a], i) => {
      for (let k = 0; k <= 12; k++) poly.push([cx + r * Math.cos((a + k * 7.5) * D), cy + r * Math.sin((a + k * 7.5) * D)]);
      segs.push({ c: [cx, cy], r, a0: a * D, a1: (a + 90) * D });
      const n = cs[(i + 1) % 4], p = [cx + r * Math.cos((a + 90) * D), cy + r * Math.sin((a + 90) * D)], q = [n[0] + r * Math.cos(n[2] * D), n[1] + r * Math.sin(n[2] * D)];
      if (dist(p, q) > .01) segs.push({ a: p, b: q });
    });
    return { segs, poly };
  }

  /* ---- 4x4 helpers, row-major, pure so they can be tested without a browser ---- */
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mul = (a, b) => { const o = new Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + a[r * 4 + 3] * b[12 + c]; return o; };
  const apply = (m, p) => [0, 1, 2].map(r => m[r * 4] * p[0] + m[r * 4 + 1] * p[1] + m[r * 4 + 2] * (p[2] || 0) + m[r * 4 + 3]);
  function hingeMatrix(p, q, ang) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = (q[0] - p[0]) / l, y = (q[1] - p[1]) / l, c = Math.cos(ang), s = Math.sin(ang), k = 1 - c;
    const R = [c + x * x * k, x * y * k, y * s, 0, x * y * k, c + y * y * k, -x * s, 0, -y * s, x * s, c, 0, 0, 0, 0, 1];
    R[3] = p[0] - R[0] * p[0] - R[1] * p[1]; R[7] = p[1] - R[4] * p[0] - R[5] * p[1]; R[11] = -R[8] * p[0] - R[9] * p[1];
    return R;
  }
  /* world matrix of every panel at fold amount t (0 flat, 1 made up). Positive folds go away from the print side. */
  function pose(model, t) {
    const M = {};
    for (const p of model.panels) {
      if (!p.parent) { M[p.id] = I(); continue; }
      const [a, b] = p.hinge, c = centroid(p.poly), side = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      M[p.id] = mul(M[p.parent], hingeMatrix(a, b, -Math.sign(side) * p.fold(t)));
    }
    return M;
  }

  /* ---- products ---- */
  const quarter = (a, b) => t => 90 * D * stage(t, a, b);

  function tube(P, C, L, W, H, g, names, t0, t1) {
    const xs = [0, L, L + W, 2 * L + W, 2 * L + 2 * W], f = quarter(t0, t1);
    P.push({ id: 'front', name: names[0], poly: rect(0, 0, L, H), face: 1 });
    P.push({ id: 'side1', name: names[1], poly: rect(xs[1], 0, xs[2], H), parent: 'front', hinge: [[L, 0], [L, H]], fold: f, face: 1 });
    P.push({ id: 'back', name: names[2], poly: rect(xs[2], 0, xs[3], H), parent: 'side1', hinge: [[xs[2], 0], [xs[2], H]], fold: f, face: 1 });
    P.push({ id: 'side2', name: names[3], poly: rect(xs[3], 0, xs[4], H), parent: 'back', hinge: [[xs[3], 0], [xs[3], H]], fold: f, face: 1 });
    const k = Math.min(g * .5, H * .12);
    P.push({ id: 'glue', name: 'Glue flap', poly: [[0, 0], [0, H], [-g, H - k], [-g, k]], parent: 'front', hinge: [[0, 0], [0, H]], fold: f, glue: 1, layer: 1 });
    C.mates.push(['front', [0, 0], 'side2', [xs[4], 0]], ['front', [0, H], 'side2', [xs[4], H]]);
    return xs;
  }

  function bag(o) {
    const { L, W, H } = o, P = [], C = { mates: [], extra: [], creases: [], dims: [] };
    const over = Math.min(o.over || 25, Math.max(4, (L - W) / 2 - 2)), B = W / 2 + over, hem = o.hem ? Math.min(o.hemD || clamp(H * .14, 25, 45), H * .45) : 0, g = Math.min(o.glue || 25, W * .45); C.auto = { glue: g, hemD: hem || clamp(H * .14, 25, 45), over };
    const xs = tube(P, C, L, W, H, g, ['Front', 'Right gusset', 'Back', 'Left gusset'], .12, .58);
    /* bottom: exact rigid-fold path. The long flaps splay out while the gussets come in, then close over them,
       so the corner triangles stay joined to the gusset flaps at every moment. */
    const alpha = t => 90 * D * (2 * stage(t, .78, 1) - stage(t, .6, .78)), beta = t => t > .78 ? 90 * D : 2 * Math.atan(Math.tan(alpha(t) / 2) ** 2);
    const gamma = t => { const a = alpha(t), b = beta(t), f = [0, Math.sin(a), -Math.cos(a)], e = [Math.sin(b), 0, -Math.cos(b)], q = Math.SQRT1_2, d = [q, q * f[1], q * f[2]], dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], per = v => { const k = dt(v, d); return v.map((x, i) => x - k * d[i]); }, u = per(f), v = per(e); return Math.acos(clamp(dt(u, v) / Math.sqrt(dt(u, u) * dt(v, v)), -1, 1)); };
    for (const [n, a, b] of [['front', xs[0], xs[1]], ['back', xs[2], xs[3]]]) {
      const lay = n === 'front' ? 0 : 1;
      P.push({ id: n + 'B', name: n === 'front' ? 'Bottom outer' : 'Bottom inner', poly: [[a, 0], [b, 0], [b - B, -B], [a + B, -B]], parent: n, hinge: [[a, 0], [b, 0]], fold: alpha, layer: lay, glue: lay });
      P.push({ id: n + 'TL', name: '', poly: [[a, 0], [a + B, -B], [a, -B]], parent: n + 'B', hinge: [[a, 0], [a + B, -B]], fold: gamma, layer: lay + 1, flip: 1 });
      P.push({ id: n + 'TR', name: '', poly: [[b, 0], [b, -B], [b - B, -B]], parent: n + 'B', hinge: [[b, 0], [b - B, -B]], fold: gamma, layer: lay + 1, flip: 1 });
    }
    for (const [n, a, b, l, r] of [['side1', xs[1], xs[2], 'frontTR', 'backTL'], ['side2', xs[3], xs[4], 'backTR', 'frontTL']]) {
      P.push({ id: n + 'B', name: '', poly: rect(a, -B, b, 0), parent: n, hinge: [[a, 0], [b, 0]], fold: beta, layer: 3 });
      C.extra.push([[a, 0], [a, -B]]); if (n === 'side1') C.extra.push([[b, 0], [b, -B]]);
      C.mates.push([n + 'B', [a, -B], l, [a, -B]], [n + 'B', [b, -B], r, [n === 'side2' ? 0 : b, -B]]);
      const m = (a + b) / 2; C.creases.push([[m, -B], [m, H]], [[a, 0], [m, W / 2]], [[b, 0], [m, W / 2]]);
      if (hem) C.creases.push([[m, H], [m, H + hem]]);
    }
    C.creases.push([[0, W / 2], [xs[4], W / 2]]);
    /* one glue flap from top to bottom, creased where the walls and base are */
    P.find(p => p.id === 'glue').poly = [[0, 0], [0, H], [-g, H - 4], [-g, 0]]; C.extra.push([[0, 0], [-g, 0]]); C.creases.push([[0, W / 2], [-g, W / 2]], [[0, 0], [-g, g]]);
    P.push({ id: 'glueB', name: '', poly: [[0, 0], [0, -B], [-g, -B + 4], [-g, 0]], parent: 'frontTL', hinge: [[0, 0], [0, -B]], fold: t => 90 * D * stage(t, .12, .58) + alpha(t), glue: 1, layer: 4 });
    if (hem) {
      const f = t => 179.5 * D * stage(t, 0, .14);
      ['front', 'side1', 'back', 'side2'].forEach((n, i) => {
        P.push({ id: n + 'H', name: i ? '' : 'Top turn-in', poly: rect(xs[i], H, xs[i + 1], H + hem), parent: n, hinge: [[xs[i], H], [xs[i + 1], H]], fold: f, layer: 1, flip: 1 });
        if (i) C.extra.push([[xs[i], H], [xs[i], H + hem]]);
      });
    }
    const hs = o.handle, span = clamp(L * .4, 50, 150), y = H - clamp(H * .07, 14, 24);
    const put = (id, h) => { const p = P.find(q => q.id === id); (p.holes = p.holes || []).push(h); };
    let handle = null;
    for (const n of ['front', 'back']) {
      const cx = n === 'front' ? L / 2 : xs[2] + L / 2;
      if (hs === 'rope') for (const s of [-1, 1]) { put(n, circle(cx + s * span / 2, y, 2.5)); if (hem > H - y + 4) put(n + 'H', circle(cx + s * span / 2, 2 * H - y, 2.5)); }
      if (hs === 'die') { const w = Math.min(90, L * .5) / 2, h = 12; put(n, roundRect(cx - w, y - 2 * h, cx + w, y, h)); if (hem > H - y + 2 * h + 4) put(n + 'H', roundRect(cx - w, 2 * H - y, cx + w, 2 * H - y + 2 * h, h)); }
    }
    if (hs === 'rope' || hs === 'twist' || hs === 'flat') handle = { span, y: hs === 'rope' ? y : H - 30, rise: clamp(L * .42, 70, 130), kind: hs, cx: { front: L / 2, back: xs[2] + L / 2 }, H };
    C.dims.push([[0, H * .52], [L, H * .52], 'L'], [[xs[1], H * .43], [xs[2], H * .43], 'W'], [[L * .14, 0], [L * .14, H], 'H'], [[xs[2] + L * .3, -B], [xs[2] + L * .3, 0], 'Base ' + B.toFixed(1)]);
    const problems = [];
    if (L < W + 12) problems.push('Bag length must be at least 12 mm more than the gusset, or the base flaps collide. Use L ' + Math.ceil(W + 12) + ' mm or more.');
    if (H < W * .8) problems.push('Bag is too short for this gusset. Use a height of ' + Math.ceil(W * .8) + ' mm or more.');
    /* production files put the glue seam on the right: gusset, panel, gusset, panel, glue flap. Mirror the sheet to match. */
    const X = p => [L - p[0], p[1]], pair = a => [X(a[0]), X(a[1])], arcX = s => s.c ? { c: X(s.c), r: s.r, a0: Math.PI - s.a1, a1: Math.PI - s.a0 } : { a: X(s.a), b: X(s.b) };
    for (const p of P) { p.poly = p.poly.map(X).reverse(); if (p.hinge) p.hinge = pair(p.hinge); if (p.holes) p.holes = p.holes.map(h => ({ ...h, poly: h.poly.map(X), segs: h.segs && h.segs.map(arcX), arc: h.arc && { ...h.arc, c: X(h.arc.c) } })); }
    P.find(p => p.id === 'side1').name = 'Left gusset'; P.find(p => p.id === 'side2').name = 'Right gusset';
    C.extra = C.extra.map(pair); C.creases = C.creases.map(pair); C.mates = C.mates.map(([a, p, b, q, l]) => [a, X(p), b, X(q), l]); C.dims = C.dims.map(([p, q, t]) => [X(q)[0] < X(p)[0] ? X(q) : X(p), X(q)[0] < X(p)[0] ? X(p) : X(q), t]);
    if (handle) handle.cx = { front: L - handle.cx.front, back: L - handle.cx.back };
    return { panels: P, ...C, handle, problems, volume: L * W * H / 1e6, stand: 'up' };
  }

  function sleeve(o) {
    const { L, W, H } = o, P = [], C = { mates: [], extra: [], creases: [], dims: [] }, g = Math.min(o.glue || clamp(H * .7, 10, 18), H - 1); C.auto = { glue: g };
    const xs = tube(P, C, L, H, W, g, ['Top', 'Side', 'Bottom', 'Other side'], .05, 1);
    if (o.window) P[0].holes = [win(0, 0, L, W)];
    C.dims.push([[0, W * .3], [L, W * .3], 'L'], [[L, W * .6], [xs[2], W * .6], 'H'], [[L * .15, 0], [L * .15, W], 'W']);
    return { panels: P, ...C, problems: H < 12 ? ['Sleeve height must be 12 mm or more to crease cleanly.'] : [], volume: L * W * H / 1e6, stand: 'lie' };
  }
  const win = (x0, y0, x1, y1) => { const m = Math.max(12, Math.min(x1 - x0, y1 - y0) * .18); return roundRect(x0 + m, y0 + m, x1 - m, y1 - m, 8); };

  function carton(o) {
    const { L, W, H, t: th } = o, P = [], C = { mates: [], extra: [], creases: [], dims: [] }, g = Math.min(o.glue || clamp(W * .4, 10, 16), W - 1);
    const xs = tube(P, C, L, W, H, g, ['Front', 'Right side', 'Back', 'Left side'], 0, .5), c = Math.max(.5, th * .8);
    const tuck = o.tuckD || clamp(W * .35, 12, 22), d = Math.min(W * .7, L / 2 - 2); C.auto = { glue: g, tuckD: tuck };
    const flap = (n, a, b, y, s) => P.push({ id: n + (s > 0 ? 'T' : 'B'), name: 'Dust flap', small: 1, poly: [[a + c, y], [b - c, y], [b - c - 3, y + s * d * .45], [b - c - W * .14, y + s * d], [a + c + W * .14, y + s * d], [a + c + 3, y + s * d * .45]], parent: n, hinge: [[a + c, y], [b - c, y]], fold: quarter(.5, .72), layer: 2 });
    const close = o.close || 'reverse', tucked = close === 'reverse' || close === 'straight', q = (u, v) => quarter(u, v);
    flap('side1', xs[1], xs[2], H, 1); flap('side2', xs[3], xs[4], H, 1); if (tucked) { flap('side1', xs[1], xs[2], 0, -1); flap('side2', xs[3], xs[4], 0, -1); }
    /* snap-lock: a slotted panel, two angled side flaps and a tongue that locks through the slot */
    if (close === 'snap') {
      const d1 = W * .75, d2 = W / 2, s = Math.min(W * .55, L / 2 - 1), bot = (id, pts, u, v, layer, name) => P.push({ id: id + 'B', name, poly: pts, parent: id, hinge: [pts[0], pts[1]], fold: q(u, v), layer });
      bot('front', [[1, 0], [L - 1, 0], [L - 1, -d1], [L * .76, -d1], [L * .72, -d2], [L * .28, -d2], [L * .24, -d1], [1, -d1]], .84, .97, 0, 'Lock panel');
      const a = xs[2], X = f => a + L * f; bot('back', [[a + 1, 0], [a + L - 1, 0], [a + L - 3, -d2], [X(.74), -d2], [X(.7), -d1], [X(.3), -d1], [X(.26), -d2], [a + 3, -d2]], .52, .68, 1, 'Lock tongue');
      for (const [id, u, m] of [['side1', xs[1], 0], ['side2', xs[3], 1]]) { const Z = x => m ? u + W - x : u + x, pts = [[Z(1), 0], [Z(W - 1), 0], [Z(W - 1), -s * .35], [Z(W * .55), -s], [Z(4), -s]]; bot(id, m ? [pts[1], pts[0], ...pts.slice(2).reverse()].map((p, i, all) => p) : pts, .66, .82, 2, ''); }
    }
    /* auto-lock: corner tabs fold back at 45 degrees and glue to the side flaps, so the base springs shut */
    if (close === 'auto') {
      const h = Math.min(W / 2, L * .46), e = Math.min(16, W * .22), s2 = t => 180 * D * stage(t, .46, .62);
      for (const [id, a, lay] of [['front', 0, 0], ['back', xs[2], 1]]) {
        P.push({ id: id + 'B', name: id === 'front' ? 'Base, outer' : 'Base, inner', poly: [[a + 1, 0], [a + L, 0], [a + L - h, -h], [a + L - h, -h - e], [a + L * .5 - (L - h > L * .5 ? 0 : h * .2), -h - e], [a + 4, -h * .72]], parent: id, hinge: [[a + 1, 0], [a + L, 0]], fold: q(.62, .82), layer: lay });
        P.push({ id: id + 'G', name: '', poly: [[a + L, 0], [a + L - 3, -h * .92], [a + L - h, -h]], parent: id + 'B', hinge: [[a + L, 0], [a + L - h, -h]], fold: s2, glue: 1, layer: lay + 1, flip: 1 });
      }
      for (const [id, a] of [['side1', xs[1]], ['side2', xs[3]]]) P.push({ id: id + 'B', name: '', poly: [[a + 1, 0], [a + W - 1, 0], [a + W - 3, -h * .5], [a + W * .5, -h * .96], [a + 3, -h * .96]], parent: id, hinge: [[a + 1, 0], [a + W - 1, 0]], fold: q(.62, .82), layer: 3 });
    }
    const lid = (n, a, b, y, s, id, nm) => {
      P.push({ id, name: nm, poly: rect(a + c / 2, Math.min(y, y + s * W), b - c / 2, Math.max(y, y + s * W)), parent: n, hinge: [[a + c / 2, y], [b - c / 2, y]], fold: quarter(.72, .95), layer: 0, face: 1 });
      const e = y + s * W; P.push({ id: id + 'K', name: 'Tuck', small: 1, poly: [[a + 1 + c, e], [b - 1 - c, e], [b - 1 - c, e + s * tuck * .4], [b - 8 - c, e + s * tuck], [a + 8 + c, e + s * tuck], [a + 1 + c, e + s * tuck * .4]], parent: id, hinge: [[a + 1 + c, e], [b - 1 - c, e]], fold: quarter(.74, 1), layer: 2 });
    };
    lid('back', xs[2], xs[3], H, 1, 'lid', 'Top lid'); if (close === 'reverse') lid('front', 0, L, 0, -1, 'base', 'Bottom lid'); if (close === 'straight') lid('back', xs[2], xs[3], 0, -1, 'base', 'Bottom lid');
    C.mates.push(['lid', [xs[2] + c / 2, H + W], 'front', [L - c / 2, H]]); if (close === 'reverse') C.mates.push(['base', [c / 2, -W], 'back', [xs[3] - c / 2, 0]]); if (close === 'straight') C.mates.push(['base', [xs[2] + c / 2, -W], 'front', [L - c / 2, 0]]);
    if (o.window) P[0].holes = [win(0, H * .1, L, H * .9)];
    C.dims.push([[0, H * .3], [L, H * .3], 'L'], [[L, H * .45], [xs[2], H * .45], 'W'], [[L * .15, 0], [L * .15, H], 'H']);
    return { panels: P, ...C, problems: L < 24 ? ['Carton length must be 24 mm or more.'] : close === 'auto' && L < W * .6 ? ['Auto-lock needs a length of at least ' + Math.ceil(W * .6) + ' mm for this width. Use snap-lock instead.'] : [], volume: L * W * H / 1e6, stand: 'up' };
  }

  /* four walls round a base; a = lean outwards. Returns wall ids. base spans x0..x1, y0..y1 */
  function trayWalls(P, C, base, x0, y0, x1, y1, S, a, pre, skip, fold, tabFold, nm, tabMax, th) {
    const k = S * Math.sin(a), f = t => (90 * D - a) * fold(t), dih = Math.acos(Math.sin(a) ** 2), L = x1 - x0, W = y1 - y0;
    const T = S; /* slant length out from the crease */
    const def = {
      F: [[x0, y0], [x1, y0], [x1 + k, y0 - T], [x0 - k, y0 - T]], K: [[x1, y1], [x0, y1], [x0 - k, y1 + T], [x1 + k, y1 + T]],
      L: [[x0, y1], [x0, y0], [x0 - T, y0 - k], [x0 - T, y1 + k]], R: [[x1, y0], [x1, y1], [x1 + T, y1 + k], [x1 + T, y0 - k]]
    };
    for (const w of ['F', 'K', 'L', 'R']) if (!skip.includes(w)) P.push({ id: pre + w, name: nm[w], poly: def[w], parent: base, hinge: [def[w][0], def[w][1]], fold: f, face: 1 });
    /* corner glue tabs grow from the front and back walls and sit inside the side walls */
    const len = Math.min(T * .92, W * .4, tabMax || 40), wedge = 90 * D - 2 * Math.atan(k / T);
    for (const w of ['F', 'K']) for (const s of [0, 1]) {
      const p = def[w][s ? 1 : 0], q = def[w][s ? 2 : 3], ux = (q[0] - p[0]), uy = (q[1] - p[1]), m = Math.hypot(ux, uy), u = [ux / m, uy / m];
      let n = [-u[1], u[0]]; if (n[0] * (p[0] - (x0 + x1) / 2) < 0) n = [-n[0], -n[1]];
      const at = (d, e) => [p[0] + u[0] * d + n[0] * e, p[1] + u[1] * d + n[1] * e], cut = Math.max(1, th);
      /* keep the tab clear of its neighbour wall in the flat: its lower edge follows a line steeper than the wedge */
      const sl = Math.max(.22, 1 / Math.tan(wedge) + .18), d0 = cut, top = m - cut, e = Math.min(len, (top - d0) / (sl + .12) * .8);
      const A = at(d0, 0), B = at(top, 0), E = at(top - e * .12, e), G = at(d0 + e * sl, e);
      P.push({ id: pre + w + 'T' + s, name: '', poly: [A, B, E, G], parent: pre + w, hinge: [A, B], fold: t => dih * tabFold(t), glue: 1, layer: 1 });
    }
    const cor = [['F', 0, 3, 'L', 1, 2], ['F', 1, 2, 'R', 0, 3], ['K', 1, 2, 'L', 0, 3], ['K', 0, 3, 'R', 1, 2]];
    for (const [a1, i, j, b1, k1, l1] of cor) { const A = skip.includes(a1) && a1 === 'K' ? pre + 'K' : pre + a1; C.mates.push([A, def[a1][i], pre + b1, def[b1][k1]], [A, def[a1][j], pre + b1, def[b1][l1]]); }
    return def;
  }

  function tray(o) {
    const { L: l, W: w, H, RL, RW } = o, kx = Math.max(1, (RL - l) / 2), ky = Math.max(1, (RW - w) / 2), sx = Math.hypot(H, kx), sy = Math.hypot(H, ky), P = [], C = { mates: [], extra: [], creases: [], dims: [] };
    const fF = Math.PI / 2 - Math.atan(ky / H), fR = Math.PI / 2 - Math.atan(kx / H), dih = Math.acos(clamp(kx * ky / (sx * sy), -1, 1)), end = .8;
    P.push({ id: 'base', name: 'Base', poly: rect(0, 0, l, w) });
    const d = { F: [[0, 0], [l, 0], [l + kx, -sy], [-kx, -sy]], K: [[l, w], [0, w], [-kx, w + sy], [l + kx, w + sy]], L: [[0, w], [0, 0], [-sx, -ky], [-sx, w + ky]], R: [[l, 0], [l, w], [l + sx, w + ky], [l + sx, -ky]] };
    for (const [i, nm, a] of [['F', 'Front wall', fF], ['K', 'Back wall', fF], ['L', 'Right wall', fR], ['R', 'Left wall', fR]]) P.push({ id: 'w' + i, name: nm, poly: d[i], parent: 'base', hinge: [d[i][0], d[i][1]], fold: t => a * stage(t, 0, end), face: 1 });
    /* corner wings follow the edge of the next wall with a small clearance, and are glued behind it */
    const gap = o.wingG || Math.min(2.6, H * .07), room = Math.PI / 2 - Math.atan(kx / sy) - Math.atan(ky / sx);
    for (const [A, i, B, j] of [['F', 0, 'L', 1], ['F', 1, 'R', 0], ['K', 1, 'L', 0], ['K', 0, 'R', 1]]) {
      const c = d[A][i], f = d[A][3 - i], g = d[B][3 - j], m = Math.hypot(g[0] - c[0], g[1] - c[1]), u = [(g[0] - c[0]) / m, (g[1] - c[1]) / m], v = [(f[0] - c[0]) / m, (f[1] - c[1]) / m]; let q = [-u[1], u[0]]; if (q[0] * v[0] + q[1] * v[1] < 0) q = [-q[0], -q[1]];
      const near = Math.min(m * .22, 14), at = (a, b) => [c[0] + u[0] * a + q[0] * b, c[1] + u[1] * a + q[1] * b];
      P.push({ id: 'g' + A + B, name: '', poly: [c, f, at(m * .95, gap * 1.2 + 2), at(near, gap)], parent: 'w' + A, hinge: [c, f], fold: t => dih * stage(t, .1, end), glue: 1, layer: 1 }); C.mates.push(['w' + A, f, 'w' + B, g]);
    }
    C.dims.push([[0, w * .5], [l, w * .5], 'L'], [[l * .15, 0], [l * .15, w], 'W'], [d.F[3], d.F[2], 'Rim L'], [d.R[2], d.R[3], 'Rim W']);
    return { panels: P, ...C, problems: RL < l + 2 || RW < w + 2 ? ['The rim must be larger than the base.'] : room < .35 ? ['The walls lean out too far to leave room for the corner wings.'] : [], volume: H / 3 * (l * w + RL * RW + Math.sqrt(l * w * RL * RW)) / 1e6, stand: 'base' };
  }

  function clamshell(o) {
    const { L, W, H, t: th } = o, a = (o.flare || 0) * D, h = H / 2, S = h / Math.cos(a), P = [], C = { mates: [], extra: [], creases: [], dims: [] };
    const l = L - 2 * h * Math.tan(a), w = W - 2 * h * Math.tan(a), bad = l < 40 || w < 40, bl = Math.max(l, 40), bw = Math.max(w, 40), k = S * Math.sin(a);
    P.push({ id: 'base', name: 'Base', poly: rect(0, 0, bl, bw) });
    const f1 = t => stage(t, 0, .5), tf = t => stage(t, .05, .5);
    trayWalls(P, C, 'base', 0, 0, bl, bw, S, a, 'w', [], f1, tf, { F: 'Front, lower', K: 'Back, lower', L: 'Right, lower', R: 'Left, lower' }, 24, th);
    const y1 = bw + S, y2 = y1 + S, y3 = y2 + bw;
    /* lid back wall mirrors the lower one across the shared hinge */
    P.push({ id: 'vF', name: 'Back, upper', poly: [[-k, y1], [bl + k, y1], [bl, y2], [0, y2]], parent: 'wK', hinge: [[-k, y1], [bl + k, y1]], fold: t => 2 * a * stage(t, .55, 1) - 75 * D * (stage(t, 0, .4) - stage(t, .55, 1)), face: 1 });
    P.push({ id: 'lid', name: 'Lid', poly: rect(0, y2, bl, y3), parent: 'vF', hinge: [[0, y2], [bl, y2]], fold: t => (90 * D - a) * f1(t), face: 1 });
    const d = trayWalls(P, C, 'lid', 0, y2, bl, y3, S, a, 'v', ['F'], f1, tf, { K: 'Front, upper', L: 'Right, upper', R: 'Left, upper' }, 24, th);
    const y4 = y3 + S, tg = clamp(h * .5, 10, 18), m = bl / 2, tw = clamp(bl * .3, 24, 60) / 2;
    P.push({ id: 'tongue', name: 'Tuck', small: 1, poly: [[m + tw, y4], [m - tw, y4], [m - tw + 5, y4 + tg], [m + tw - 5, y4 + tg]], parent: 'vK', hinge: [[m + tw, y4], [m - tw, y4]], fold: t => 2 * a * f1(t), layer: 2 });
    C.mates.push(['wF', [-k, -S], 'vK', [-k, y4]], ['wF', [bl + k, -S], 'vK', [bl + k, y4]], ['wL', [-S, bw / 2], 'vL', [-S, y2 + bw / 2]]);
    if (o.window) P.find(p => p.id === 'lid').holes = [win(0, y2, bl, y3)];
    C.dims.push([[-k, y1], [bl + k, y1], 'L rim'], [[bl * .2, 0], [bl * .2, bw], 'Base ' + bw.toFixed(1)], [[0, bw * .5], [bl, bw * .5], 'Base ' + bl.toFixed(1)], [[bl * .16, bw], [bl * .16, y1], 'Wall ' + S.toFixed(1)]);
    const V = 2 * h / 3 * (bl * bw + L * W + Math.sqrt(bl * bw * L * W)) / 1e6;
    return { panels: P, ...C, problems: bad ? ['The lean leaves no usable base. Reduce the lean or the height.'] : [], volume: V, stand: 'base' };
  }

  function lidbox(o) {
    const { L, W, H, t: th } = o, P = [], C = { mates: [], extra: [], creases: [], dims: [] }, c = Math.max(.5, th * .8);
    P.push({ id: 'base', name: 'Base', poly: rect(0, 0, L, W) });
    trayWalls(P, C, 'base', 0, 0, L, W, H, 0, 'w', [], t => stage(t, 0, .5), t => stage(t, .05, .5), { F: 'Front', K: 'Back', L: 'Right side', R: 'Left side' }, 40, th);
    const y1 = W + H, y2 = y1 + W, k = Math.min(o.tuckD || clamp(H * .7, 12, 40), H - 1), s = clamp(H * .6, 10, 35), up = t => 90 * D * stage(t, .7, o.mag ? 1 : .95); if (!o.mag) C.auto = { tuckD: k };
    P.push({ id: 'lid', name: 'Lid', poly: rect(0, y1, L, y2), parent: 'wK', hinge: [[0, y1], [L, y1]], fold: up, face: 1 });
    if (o.mag) {
      const h = H * .92; P.push({ id: 'flap', name: 'Magnet flap', poly: rect(0, y2, L, y2 + h), parent: 'lid', hinge: [[0, y2], [L, y2]], fold: quarter(.72, 1), layer: -3, face: 1 });
      C.guides = [L * .2, L * .8].flatMap(x => [y2 + h - 14, -H * .92 + 14].flatMap(y => [{ c: [x, y], r: 6, a0: 0, a1: Math.PI }, { c: [x, y], r: 6, a0: Math.PI, a1: 2 * Math.PI }]));
    } else P.push({ id: 'tuck', name: 'Front tuck', poly: [[c, y2], [L - c, y2], [L - c, y2 + k * .5], [L - 8 - c, y2 + k], [8 + c, y2 + k], [c, y2 + k * .5]], parent: 'lid', hinge: [[c, y2], [L - c, y2]], fold: quarter(.5, .7), layer: 2 });
    if (!o.mag) for (const [id, x, q] of [['lf', 0, -1], ['rf', L, 1]]) P.push({ id, name: 'Lid flap', small: 1, poly: [[x, y1 + 3], [x, y2 - 3], [x + q * s, y2 - 3 - s * .3], [x + q * s, y1 + 3 + s * .3]], parent: 'lid', hinge: [[x, y1 + 3], [x, y2 - 3]], fold: quarter(.5, .7), layer: 2 });
    C.mates.push(['lid', [0, y2], 'wF', [0, -H]], ['lid', [L, y2], 'wF', [L, -H]]);
    if (o.window) P.find(p => p.id === 'lid').holes = [win(0, y1, L, y2)];
    C.dims.push([[0, W * .4], [L, W * .4], 'L'], [[L * .15, 0], [L * .15, W], 'W'], [[L * .25, W], [L * .25, y1], 'H']);
    return { panels: P, ...C, problems: H < 15 ? ['Box height must be 15 mm or more for the corner tabs to hold.'] : [], volume: L * W * H / 1e6, stand: 'base' };
  }

  /* cones: cup, bowl, cup sleeve. Rolled isometrically, so print lands exactly where it is drawn. */
  /* wall of a cup, bowl, sleeve or double wall outer wrap, laid out the way the factory files are: equal overlap both sides, rounded corners, turn-in at the foot, straight glue strip.
     Both side edges run parallel to the seam, so the overlap has one width from top to bottom. */
  const PK2 = (cy, q) => [{ c: [0, cy], r: q, a0: 0, a1: Math.PI }, { c: [0, cy], r: q, a0: Math.PI, a1: 2 * Math.PI }];
  function wrapwall(o) {
    const R = o.top / 2, r = o.bottom / 2, H = o.H, dR = Math.max(R - r, .5), S = Math.hypot(H, dR), sin = dR / S, ph = 2 * Math.PI * sin, h = ph / 2, a = -h, r1 = R / sin, r0 = r / sin;
    const kind = o.kind || 'dwrap', wet = kind === 'cup' || kind === 'bowl', curl = wet ? o.curlD || (kind === 'bowl' ? 13 : 11) : 0, hem = kind === 'csleeve' ? 0 : o.footD || (kind === 'bowl' ? 7 : 6.5), lap = o.lapD || (wet ? 6 : 8), strip = kind === 'dwrap' ? o.stripD ?? 0 : 0, glue = Math.min(o.glue || lap / 2 + 2, lap + 6), e = lap / 2, c = 3, rt = r1 + curl, rb = r0 - hem, PI = Math.PI, as = (d, q) => Math.asin(clamp(d / q, -.9, .9));
    const pt = (q, f) => [q * Math.sin(f), q * Math.cos(f)], out = (q, d) => pt(q, h + as(d, q)), mir = p => [-p[0], p[1]];
    const fT = h + as(e - c, rt - c), fB = h + as(e - c, rb + c), cT = pt(rt - c, fT), cB = pt(rb + c, fB), nr = [Math.cos(h), -Math.sin(h)], add = (p, k) => [p[0] + nr[0] * k, p[1] + nr[1] * k];
    const eT = add(cT, c), eB = add(cB, c), low = out(r0, e), arc = (ce, q, a0, a1) => ({ c: ce, r: q, a0, a1 }), A = [arc([0, 0], rt, PI / 2 - fT, PI / 2 + fT), arc([0, 0], rb, PI / 2 - fB, PI / 2 + fB), arc(cT, c, -h, PI / 2 - fT), arc(cB, c, -PI / 2 - fB, -h), arc(mir(cT), c, PI / 2 + fT, PI + h), arc(mir(cB), c, PI + h, 3 * PI / 2 + fB)];
    const sT = mir(add(eT, strip)), sB = mir(add(low, strip)), seg = (p, q) => ({ a: p, b: q }), cuts = [...A, seg(eT, eB)].concat(strip ? [seg(mir(eT), sT), seg(sT, sB), seg(sB, mir(low)), seg(mir(low), mir(eB))] : [seg(mir(eT), mir(eB))]);
    const pts = (s, n, rev) => { const q = Array.from({ length: n + 1 }, (_, i) => { const t = s.a0 + (s.a1 - s.a0) * i / n; return [s.c[0] + s.r * Math.cos(t), s.c[1] + s.r * Math.sin(t)]; }); return rev ? q.reverse() : q; };
    const poly = [...pts(A[2], 8), ...pts(A[0], 120), ...pts(A[4], 8), ...(strip ? [sT, sB, mir(low)] : []), ...pts(A[5], 8), ...pts(A[1], 120, 1), ...pts(A[3], 8)];
    const line = q => arc([0, 0], q, PI / 2 - h - as(e, q), PI / 2 + h + as(e, q)), creases = [], polys = [poly]; if (hem) creases.push(line(r0)); if (curl) creases.push(line(r1));
    let disc = null; const rec = hem + 1.5;
    if (wet) {
      const rad = r + dR * rec / H - o.t - .4, blank = rad + hem, low = Math.min(...poly.map(q => q[1])), cy = low - blank - 12;
      disc = { c: [0, cy], rad, blank, rec }; cuts.push(...PK2(cy, blank)); creases.push(...PK2(cy, rad)); polys.push(Array.from({ length: 96 }, (_, i) => [blank * Math.cos(i * 3.75 * D), cy + blank * Math.sin(i * 3.75 * D)]));
    }
    const h2 = H - (wet ? rec : 0), rr = r + dR * (wet ? rec : 0) / H, V = wet ? PI * h2 / 3 * (R * R + R * rr + rr * rr) / 1e6 : 0, auto = { lapD: lap, glue }; if (hem) auto.footD = hem; if (curl) auto.curlD = curl; if (kind === 'dwrap') auto.stripD = strip;
    const guides = [seg(out(rb, e - glue), out(rt, e - glue))]; if (strip) guides.push(seg(mir(eT), mir(low)));
    const problems = []; if (o.top - o.bottom < 4) problems.push('The top must be at least 4 mm wider than the bottom, or the blank is no longer a cone.'); if (rb < 5 || ph > 5.6) problems.push('This shape is too shallow for one wrapped wall. Raise the height or bring the two diameters closer.');
    const faces = [['Front', 0], ['Left', -ph / 4], ['Right', ph / 4]].map(([name, f]) => ({ id: name.toLowerCase(), name, c: pt((r0 + r1) / 2, f), rot: -f / D, w: ph * (r0 + r1) / 2 * .3, h: S * .7 })), lead = q => as(q > r0 && q < rt - c ? e + strip : e, q);
    return { auto, panels: [], polys, cutsRaw: cuts, creasesRaw: creases, guides, fan: { r0, r1, rt, rb, ph, a, extra: q => as(e, q), lead, sin, S, curl, hem, R, r, H }, disc, faces, mates: [], problems, volume: V, noVolume: wet ? 0 : 1, stand: 'up',
      dims: [[pt(r1, -.0001), pt(r0, -.0001), 'Slant ' + S.toFixed(1)]], notes: ['Wrap angle ' + (ph / D).toFixed(2) + '°', 'Outer radius ' + rt.toFixed(2) + ' mm', 'Inner radius ' + rb.toFixed(2) + ' mm'].concat(disc ? ['Base disc Ø ' + (2 * disc.blank).toFixed(2) + ' mm'] : []) };
  }

  /* point on the rolling wall: q = flat radius, f = flat angle from the seam-free centre, t = fold */
  function conePoint(F, q, f, t) {
    const k1 = stage(t, 0, .7), k2 = stage(t, .7, 1), sn = 1 + (F.sin - 1) * k1, B = Math.asin(sn), th = f / sn;
    const m = clamp(q, F.r0, F.r1); let r = m * sn, y = m * Math.cos(B);
    if (q > F.r1) { const u = q - F.r1, K = k2 * 2 * Math.PI * .92 / F.curl; if (K < 1e-6) { r += u * sn; y += u * Math.cos(B); } else { const d = B + K * u; r += (Math.cos(B) - Math.cos(d)) / K; y += (Math.sin(d) - Math.sin(B)) / K; } }
    if (q < F.r0) { const u = F.r0 - q, g = B + Math.PI + Math.PI * k2; r += u * Math.sin(g) - 1.1 * k2; y += u * Math.cos(g); }
    /* tilt so the flat blank faces you and the finished cup stands up */
    const x = r * Math.sin(th), z = r * Math.cos(th), T = B * (1 - k1), c = Math.cos(T), s = Math.sin(T);
    return [x, y * c + z * s, z * c - y * s];
  }

  const parts = { D, clamp, stage, roundRect, circle, rect, trayWalls, win, tube, dist, lidbox };
  /* ---- products table ---- */
  const BOARD = {
    kraft: { name: 'Brown kraft', color: '#b98d5c', inside: '#b58a59' }, white: { name: 'White', color: '#fbfaf7', inside: '#f3f1eb' }, wk: { name: 'White outside, kraft inside', color: '#fbfaf7', inside: '#b58a59' }
  };
  const STOCK = {
    bag: [[80, .11], [100, .13], [120, .15], [150, .19]], cup: [[170, .22], [210, .28], [250, .33], [300, .4]], board: [[250, .33], [300, .42], [350, .5], [400, .58]], flute: [[380, 1.6]]
  };
  const PRODUCTS = [
    { id: 'bag', name: 'Carry bag', group: 'Bags', make: bag, stock: 'bag', gsm: 120, board: 'kraft', fields: [['L', 'Length', 90, 600], ['W', 'Gusset', 40, 250], ['H', 'Height', 90, 700]], def: { L: 250, W: 110, H: 310, handle: 'twist', hem: true }, sizes: [['Small', { L: 180, W: 80, H: 220 }], ['Medium', { L: 250, W: 110, H: 310 }], ['Large', { L: 320, W: 130, H: 400 }], ['Takeaway wide', { L: 280, W: 170, H: 290 }]], opts: ['handle', 'hem'] },
    { id: 'cup', name: 'Paper cup', group: 'Cups', make: o => wrapwall({ ...o, kind: 'cup' }), stock: 'cup', gsm: 250, board: 'white', fields: [['top', 'Top diameter', 40, 130], ['bottom', 'Bottom diameter', 28, 110], ['H', 'Height', 40, 220]], def: { top: 80, bottom: 56, H: 92 }, sizes: [['4 oz', { top: 62, bottom: 45, H: 62 }], ['8 oz', { top: 80, bottom: 56, H: 92 }], ['12 oz', { top: 90, bottom: 60, H: 112 }], ['16 oz', { top: 90, bottom: 60, H: 136 }]], opts: [], cone: 1 },
    { id: 'dwrap', name: 'Double wall outer wrap', group: 'Cups', make: wrapwall, stock: 'board', gsm: 300, board: 'white', fields: [['top', 'Top diameter', 45, 130], ['bottom', 'Bottom diameter', 32, 125], ['H', 'Height', 35, 200]], def: { top: 83.1, bottom: 65.4, H: 94.2 }, opts: [], cone: 1, shop: 'paper-cups' },
    { id: 'csleeve', name: 'Cup sleeve', group: 'Cups', make: o => wrapwall({ ...o, kind: 'csleeve' }), stock: 'board', gsm: 300, board: 'kraft', fields: [['top', 'Top diameter', 40, 130], ['bottom', 'Bottom diameter', 28, 125], ['H', 'Height', 30, 120]], def: { top: 80, bottom: 65, H: 60 }, sizes: [['For 8 oz', { top: 76, bottom: 62, H: 54 }], ['For 12 and 16 oz', { top: 84, bottom: 68, H: 60 }]], opts: [], cone: 1 },
    { id: 'bowl', name: 'Paper bowl', group: 'Bowls', make: o => wrapwall({ ...o, kind: 'bowl' }), stock: 'cup', gsm: 300, board: 'kraft', fields: [['top', 'Top diameter', 55, 220], ['bottom', 'Bottom diameter', 45, 200], ['H', 'Height', 28, 140]], def: { top: 150, bottom: 128, H: 60 }, sizes: [['500 ml', { top: 150, bottom: 128, H: 45 }], ['750 ml', { top: 150, bottom: 128, H: 60 }], ['1000 ml', { top: 150, bottom: 128, H: 75 }]], opts: [], cone: 1 },
    { id: 'burger', name: 'Burger box', group: 'Food boxes', make: o => { const k = o.H * Math.tan((o.flare || 0) * D); return clamshell({ ...o, L: o.L + k, W: o.W + k }); }, stock: 'board', gsm: 300, board: 'wk', fields: [['L', 'Base length', 80, 260], ['W', 'Base width', 80, 260], ['H', 'Total height', 40, 140]], def: { L: 105, W: 105, H: 79, flare: 15 }, sizes: [['Regular', { L: 118, W: 118, H: 76 }], ['Large', { L: 140, W: 140, H: 86 }], ['Snack', { L: 170, W: 110, H: 66 }]], opts: ['flare', 'window'] },
    { id: 'lidbox', name: 'Cake and meal box', group: 'Food boxes', make: lidbox, stock: 'board', gsm: 350, board: 'white', fields: [['L', 'Length', 70, 450], ['W', 'Width', 70, 450], ['H', 'Height', 15, 200]], def: { L: 200, W: 160, H: 70, window: true }, sizes: [['Half kg cake', { L: 205, W: 205, H: 100 }], ['Meal', { L: 200, W: 160, H: 60 }], ['Sweet 500 g', { L: 220, W: 150, H: 45 }], ['Pastry pair', { L: 160, W: 100, H: 80 }]], opts: ['window'] },
    { id: 'tray', name: 'Food tray', group: 'Food boxes', make: tray, stock: 'board', gsm: 300, board: 'kraft', fields: [['L', 'Base length', 40, 350], ['W', 'Base width', 35, 280], ['RL', 'Rim length', 50, 450], ['RW', 'Rim width', 45, 380], ['H', 'Height', 15, 110]], def: { L: 138, W: 86, RL: 203.8, RW: 129.6, H: 46.8 }, opts: [] },
    { id: 'carton', name: 'Tuck carton', group: 'Food boxes', make: carton, stock: 'board', gsm: 300, board: 'white', fields: [['L', 'Length', 30, 300], ['W', 'Width', 20, 200], ['H', 'Height', 30, 400]], def: { L: 90, W: 55, H: 150, close: 'reverse' }, sizes: [['Tea 100 g', { L: 75, W: 50, H: 130 }], ['Snack', { L: 90, W: 55, H: 150 }], ['Cookies', { L: 160, W: 50, H: 200 }]], opts: ['close', 'window'] },
    { id: 'sleeve', name: 'Box sleeve', group: 'Food boxes', make: sleeve, stock: 'board', gsm: 300, board: 'white', fields: [['L', 'Length', 50, 400], ['W', 'Width', 40, 350], ['H', 'Height', 12, 150]], def: { L: 180, W: 110, H: 50 }, sizes: [['Meal tray', { L: 180, W: 110, H: 50 }], ['Sushi', { L: 215, W: 95, H: 40 }]], opts: ['window'] }
  ];

  /* ---- keyline from panels ---- */
  function subtract(seg, hs) {
    const [a, b] = seg, l = dist(a, b); if (l < 1e-6) return [];
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let iv = [[0, l]];
    for (const [p, q] of hs) {
      const off = r => Math.abs((r[0] - a[0]) * u[1] - (r[1] - a[1]) * u[0]); if (off(p) > .01 || off(q) > .01) continue;
      const pr = r => (r[0] - a[0]) * u[0] + (r[1] - a[1]) * u[1], s = Math.min(pr(p), pr(q)), e = Math.max(pr(p), pr(q));
      iv = iv.flatMap(([x, y]) => e <= x + .001 || s >= y - .001 ? [[x, y]] : [[x, s], [e, y]].filter(([m, n]) => n - m > .01));
    }
    return iv.map(([s, e]) => ({ a: [a[0] + u[0] * s, a[1] + u[1] * s], b: [a[0] + u[0] * e, a[1] + u[1] * e] }));
  }
  const segLen = s => s.c ? s.r * (s.a1 - s.a0) : dist(s.a, s.b);

  function build(prod, spec, Clip, bleed) {
    bleed = bleed == null ? 3 : bleed;
    const o = { ...spec }, th = spec.t;
    /* convert the size the user gave to crease-to-crease */
    const add = spec.basis === 'inner' ? th : spec.basis === 'outer' ? -th : 0;
    if (!prod.cone) for (const k of ['L', 'W', 'H', 'A', 'B']) if (o[k]) o[k] += add; else if (o.bottom) { const e = spec.basis === 'inner' ? 2 * th : 0; o.top += e; o.bottom += e; }
    const m = prod.make(o); m.crease = o;
    if (m.cutsRaw) { m.cuts = m.cutsRaw; m.folds = m.creasesRaw; }
    else {
      const hs = m.panels.filter(p => p.hinge).map(p => p.hinge).concat(m.extra), creased = m.panels.filter(p => p.hinge && !p.flat).map(p => p.hinge).concat(m.extra);
      m.cuts = []; const seen = new Set();
      for (const p of m.panels) {
        p.poly.forEach((a, i) => { for (const s of subtract([a, p.poly[(i + 1) % p.poly.length]], hs)) { const k = [s.a, s.b].map(q => q.map(v => (v + 1e-9).toFixed(2)).join()).sort().join('|'); if (!seen.has(k)) { seen.add(k); m.cuts.push(s); } } });
        for (const h of p.holes || []) if (h.arc) m.cuts.push({ c: h.arc.c, r: h.arc.r, a0: 0, a1: Math.PI }, { c: h.arc.c, r: h.arc.r, a0: Math.PI, a1: 2 * Math.PI }); else m.cuts.push(...h.segs);
      }
      m.cuts.push(...(m.slits || [])); m.folds = creased.concat(m.creases).map(([a, b]) => ({ a, b })); m.polys = m.panels.map(p => p.poly); m.guides = m.guides || [];
    }
    const K = 1000, up = p => { const q = p.map(([x, y]) => ({ X: Math.round(x * K), Y: Math.round(y * K) })); return Clip.Clipper.Orientation(q) ? q : q.reverse(); }, dn = p => p.map(q => [q.X / K, q.Y / K]);
    /* union, closed by 0.02 mm so rounding on slanted creases cannot leave hairline splits */
    const grow = (paths, d) => { const f = new Clip.ClipperOffset(4, 25), O = new Clip.Paths(); f.AddPaths(paths, 2, 4); f.Execute(O, d); return O; };
    const c = new Clip.Clipper(), G = new Clip.Paths(); c.AddPaths(m.polys.map(q => grow([up(q)], 20)[0]), 0, true); c.Execute(1, G, 1, 1);
    const U = grow(G, -20);
    m.outline = U.map(dn); m.sumArea = m.polys.reduce((s, p) => s + Math.abs(area(p)), 0); m.unionArea = m.outline.reduce((s, p) => s + area(p), 0);
    const off = d => { const f = new Clip.ClipperOffset(3, 250), O = new Clip.Paths(); f.AddPaths(U, 2, 4); f.Execute(O, d * K); return O.map(dn); };
    m.bleedLine = bleed ? off(bleed) : m.outline;
    m.safe = m.polys.filter((p, i) => m.cutsRaw ? i === 0 : m.panels[i].face).map(p => { const f = new Clip.ClipperOffset(3, 250), O = new Clip.Paths(); f.AddPath(up(p), 2, 4); f.Execute(O, -4 * K); return O.map(dn); }).flat();
    const holes = m.panels.reduce((s, p) => s + (p.holes || []).reduce((q, h) => q + Math.abs(area(h.poly)), 0), 0);
    const all = m.outline.flat(), bx = p => [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))];
    m.box = bx(all); m.full = bx(m.bleedLine.flat()); m.bleed = bleed;
    m.area = m.unionArea - holes; m.weight = m.area / 1e6 * spec.gsm;
    m.cutLen = m.cuts.reduce((s, q) => s + segLen(q), 0); m.foldLen = m.folds.reduce((s, q) => s + segLen(q), 0);
    m.names = m.panels.filter(p => p.name).map(p => ({ name: p.name, c: centroid(p.poly), small: p.small || p.glue, box: bx(p.poly) }));

    /* checks: real measurements on this exact model */
    const M = pose(m, 1); m.gap = 0;
    for (const [a, p, b, q] of m.mates) m.gap = Math.max(m.gap, dist(apply(M[a], p), apply(M[b], q)));
    if (m.fan) for (const q of [m.fan.r0, m.fan.r1]) m.gap = Math.max(m.gap, dist(conePoint(m.fan, q, m.fan.a, 1), conePoint(m.fan, q, m.fan.a + m.fan.ph, 1)));
    if (m.seam) m.gap = Math.max(m.gap, m.seam);
    m.overlap = m.sumArea - m.unionArea; const pieces = m.outline.filter(p => area(p) > 0).length;
    m.checks = [
      { ok: Math.abs(m.overlap) < 2 && pieces === (m.disc ? 2 : 1), text: 'No panels overlap on the flat sheet', bad: 'Panels overlap on the flat sheet' },
      { ok: m.gap < .05, text: 'Folded edges meet (gap ' + m.gap.toFixed(2) + ' mm)', bad: 'Folded edges miss by ' + m.gap.toFixed(1) + ' mm' }
    ];
    for (const f of prod.fields) if (!(spec[f[0]] >= f[2] && spec[f[0]] <= f[3])) m.problems.push(f[1] + ' should be between ' + f[2] + ' and ' + f[3] + ' mm.');
    m.checks.push({ ok: !m.problems.length, text: 'Size can be made', bad: m.problems.join(' ') });
    m.ok = m.checks.every(k => k.ok);

    /* faces for placing art, with the turn that makes art read upright once folded */
    if (!m.faces) m.faces = m.panels.filter(p => p.face).map(p => { const b = bx(p.poly), A = M[p.id]; return { id: p.id, name: p.name, c: centroid(p.poly), rot: upright(m, A), w: b[2] - b[0], h: b[3] - b[1] }; });
    m.faces.forEach(f => { const q = Math.round(f.rot / 90) % 2 !== 0 && !m.cutsRaw; f.vw = q ? f.h : f.w; f.vh = q ? f.w : f.h; });
    return m;
  }
  /* rows map model space to the standing world: x right, y up, z towards you */
  const STAND = { up: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], base: [[-1, 0, 0], [0, 0, -1], [0, -1, 0]], lie: [[1, 0, 0], [0, 0, 1], [0, -1, 0]] };
  function upright(m, A) {
    const S = STAND[m.stand], col = i => [A[i], A[4 + i], A[8 + i]], w = v => S.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]), X = w(col(0)), Y = w(col(1)), N = w(col(2));
    const up = Math.abs(N[1]) > .8 ? [0, 0, -1] : [0, 1, 0], d = v => v[0] * up[0] + v[1] * up[1] + v[2] * up[2];
    const g = Math.round(Math.atan2(-d(X), d(Y)) / D); return g === -180 ? 180 : g;
  }

  /* ---- exports ---- */
  const n = v => (Math.abs(v) < 5e-5 ? 0 : v).toFixed(3).replace(/\.?0+$/, '');
  function bez(s) { const k = Math.max(1, Math.ceil((s.a1 - s.a0) / (Math.PI / 4))), d = (s.a1 - s.a0) / k, h = 4 / 3 * Math.tan(d / 4), P = (a) => [s.c[0] + s.r * Math.cos(a), s.c[1] + s.r * Math.sin(a)], out = []; for (let i = 0; i < k; i++) { const a = s.a0 + i * d, b = a + d, p = P(a), q = P(b); out.push([p, [p[0] - h * s.r * Math.sin(a), p[1] + h * s.r * Math.cos(a)], [q[0] + h * s.r * Math.sin(b), q[1] - h * s.r * Math.cos(b)], q]); } return out; }
  const pathOf = (segs, fx, fy) => segs.map(s => s.c ? bez(s).map((b, i) => (i ? '' : `M${n(fx(b[0][0]))} ${n(fy(b[0][1]))}`) + `C${b.slice(1).map(p => n(fx(p[0])) + ' ' + n(fy(p[1]))).join(' ')}`).join('') : `M${n(fx(s.a[0]))} ${n(fy(s.a[1]))}L${n(fx(s.b[0]))} ${n(fy(s.b[1]))}`).join('');
  const polyPath = (ps, fx, fy) => ps.map(p => 'M' + p.map(q => n(fx(q[0])) + ' ' + n(fy(q[1]))).join('L') + 'Z').join('');
  function dxf(m) {
    const L = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', '3'];
    for (const [k, c] of [['CUT', 5], ['CREASE', 1], ['BLEED', 3]]) L.push('0', 'LAYER', '2', k, '70', '0', '62', '' + c, '6', 'CONTINUOUS');
    L.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
    const put = (s, k) => s.c ? L.push('0', 'ARC', '8', k, '10', n(s.c[0]), '20', n(s.c[1]), '30', '0', '40', n(s.r), '50', n(s.a0 / D), '51', n(s.a1 / D)) : L.push('0', 'LINE', '8', k, '10', n(s.a[0]), '20', n(s.a[1]), '30', '0', '11', n(s.b[0]), '21', n(s.b[1]), '31', '0');
    m.cuts.forEach(s => put(s, 'CUT')); m.folds.forEach(s => put(s, 'CREASE'));
    if (m.bleed) m.bleedLine.forEach(p => p.forEach((a, i) => put({ a, b: p[(i + 1) % p.length] }, 'BLEED')));
    L.push('0', 'ENDSEC', '0', 'EOF'); return L.join('\r\n') + '\r\n';
  }

  root.PK = { parts, PRODUCTS, BOARD, STOCK, STAND, build, pose, apply, conePoint, stage, dxf, bez, pathOf, polyPath, centroid, area, dist, n, D, clamp };
})(typeof window === 'undefined' ? globalThis : window);
