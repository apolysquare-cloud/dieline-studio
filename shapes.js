/* More pack shapes. Folded shapes are hinged panels like engine.js.
   Soft and formed shapes (pouches, plates, trays, tape) are one printed sheet with a function that places every point in 3D. */
(function (root) {
  const { D, clamp, stage, roundRect, circle, rect, trayWalls, win, tube, dist } = PK.parts, quarter = (a, b) => t => 90 * D * stage(t, a, b);
  const blank = () => ({ mates: [], extra: [], creases: [], dims: [] }), Q = Math.PI;
  const ring = (c, r) => [{ c, r, a0: 0, a1: Q }, { c, r, a0: Q, a1: 2 * Q }], frustum = (a, b, c, d, h) => h / 3 * (a * b + c * d + Math.sqrt(a * b * c * d)) / 1e6;

  /* exact fold angles of a two-triangle corner web between two walls leaning alike. d = edge lean in the flat, f = wall fold */
  function web(d, f) {
    const s = Math.sin(d), c = Math.cos(d), cf = Math.cos(f), sf = Math.sin(f), w = Q / 4 - d, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sc = (a, k) => a.map(v => v * k), add = (a, b) => a.map((v, i) => v + b[i]), len = a => Math.sqrt(dot(a, a)), cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const e1 = [-s, -c * cf, -c * sf], e2 = [-c * cf, -s, -c * sf], u = [-c, s * cf, s * sf], N = [0, -sf, cf], h = Math.acos(clamp(dot(e1, e2), -1, 1)) / 2;
    if (f < 1e-6) return [0, 0];
    let k = cr(e1, e2); k = len(k) > 1e-7 ? sc(k, 1 / len(k)) : sc([1, -1, 0], Math.SQRT1_2);
    const m = sc(add(e1, e2), 1 / len(add(e1, e2))), a = Math.cos(w) / Math.cos(h), b = Math.sqrt(Math.max(0, 1 - a * a)); let best = null;
    for (const g of [1, -1]) { const v = add(sc(m, a), sc(k, g * b)), F1 = Math.atan2(-dot(v, N), dot(v, u)); if (F1 >= -1e-9 && (!best || F1 > best[0])) { const p = sc(add(sc(v, Math.cos(w)), sc(e1, -1)), 1 / Math.sin(w)), q = sc(add(e2, sc(v, -Math.cos(w))), 1 / Math.sin(w)); let n = cr(v, e1); n = sc(n, 1 / len(n)); best = [F1, Math.atan2(-dot(q, n), dot(q, p))]; } }
    return best;
  }

  /* leakproof tray: continuous corners folded as webs, optional top flaps */
  function webbox(o) {
    const { L, W, H } = o, a = (o.flare || 0) * D, S = H / Math.cos(a), k = S * Math.sin(a), l0 = L - 2 * H * Math.tan(a), w0 = W - 2 * H * Math.tan(a), l = Math.max(30, l0), w = Math.max(25, w0), P = [], C = blank(), d = Math.atan(Math.sin(a)), end = o.flaps ? .5 : .75;
    const fw = t => (90 * D - a) * stage(t, 0, end), dih = Math.acos(Math.sin(a) ** 2), press = t => stage(t, end, end + .15);
    P.push({ id: 'base', name: 'Base', poly: rect(0, 0, l, w) });
    const def = { F: [[0, 0], [l, 0], [l + k, -S], [-k, -S]], K: [[l, w], [0, w], [-k, w + S], [l + k, w + S]], L: [[0, w], [0, 0], [-S, -k], [-S, w + k]], R: [[l, 0], [l, w], [l + S, w + k], [l + S, -k]] };
    for (const [i, nm] of [['F', 'Front'], ['K', 'Back'], ['L', 'Right side'], ['R', 'Left side']]) P.push({ id: 'w' + i, name: nm, poly: def[i], parent: 'base', hinge: [def[i][0], def[i][1]], fold: fw, face: 1 });
    for (const [A, i, B, j] of [['F', 0, 'L', 1], ['F', 1, 'R', 0], ['K', 1, 'L', 0], ['K', 0, 'R', 1]]) {
      const c = def[A][i], f = def[A][3 - i], s = def[B][3 - j], m = [(f[0] + s[0]) / 2, (f[1] + s[1]) / 2], id = 'g' + A + B;
      P.push({ id, name: '', poly: [c, f, m], parent: 'w' + A, hinge: [c, f], fold: t => { const v = web(d, fw(t))[0]; return v + (dih - v) * press(t); }, layer: 1 });
      P.push({ id: id + '2', name: '', poly: [c, m, s], parent: id, hinge: [c, m], fold: t => web(d, fw(t))[1], layer: 2, flip: 1 });
      C.extra.push([c, s]); C.mates.push([id + '2', s, 'w' + B, s, 1]);
    }
    if (o.flaps) {
      const y = 90 * D + a, up = (u, v) => t => y * stage(t, u, v), q = W * .64, z = Math.min(W * .34, L * .3), T = 6;
      P.push({ id: 'tF', name: 'Top flap', poly: [[l + k, -S], [-k, -S], [-k + T, -S - q], [l + k - T, -S - q]], parent: 'wF', hinge: [[l + k, -S], [-k, -S]], fold: up(.86, 1), face: 1 });
      P.push({ id: 'tK', name: 'Inner flap', poly: [[-k, w + S], [l + k, w + S], [l + k - T, w + S + q], [-k + T, w + S + q]], parent: 'wK', hinge: [[-k, w + S], [l + k, w + S]], fold: up(.76, .92), layer: 1 });
      P.push({ id: 'tL', name: 'Side flap', small: 1, poly: [[-S, -k], [-S, w + k], [-S - z, w + k - z * .35], [-S - z, -k + z * .35]], parent: 'wL', hinge: [[-S, -k], [-S, w + k]], fold: up(.66, .82), layer: 3 });
      P.push({ id: 'tR', name: 'Side flap', small: 1, poly: [[l + S, w + k], [l + S, -k], [l + S + z, -k + z * .35], [l + S + z, w + k - z * .35]], parent: 'wR', hinge: [[l + S, w + k], [l + S, -k]], fold: up(.66, .82), layer: 3 });
    }
    C.dims.push([def.F[3], def.F[2], 'L rim'], [def.R[3], def.R[2], 'W rim'], [[0, w * .5], [l, w * .5], 'Base ' + l.toFixed(1)], [[l * .25, w], [l * .25, w + S], 'Wall ' + S.toFixed(1)]);
    return { panels: P, ...C, problems: l0 < 30 || w0 < 25 ? ['The lean leaves no usable base. Reduce the lean or the height.'] : [], volume: frustum(l, w, L, W, H), stand: 'base' };
  }

  /* corrugated mailer with rolled side walls: pizza and shipping boxes */
  function mailer(o) {
    const { L, W, H, t: th } = o, P = [], C = blank(), r = Math.max(2.4, 2 * th + .4), ear = Math.min(W * .42, 70), g = Math.max(1, th), h2 = H - th, sl = Math.min(40, W * .22), ys = [W * .25, W * .75];
    P.push({ id: 'base', name: 'Base', poly: rect(0, 0, L, W), holes: [] });
    P.push({ id: 'F', name: 'Front', poly: [[0, 0], [L, 0], [L, -H], [0, -H]], parent: 'base', hinge: [[0, 0], [L, 0]], fold: quarter(0, .3), face: 1 });
    P.push({ id: 'K', name: 'Back', poly: [[L, W], [0, W], [0, W + H], [L, W + H]], parent: 'base', hinge: [[L, W], [0, W]], fold: quarter(0, .3), face: 1 });
    for (const [w, y, s] of [['F', 0, -1], ['K', W, 1]]) for (const [x, q] of [[0, -1], [L, 1]]) { const a = [x, y + s * g], b = [x, y + s * (H - g)]; P.push({ id: w + 'e' + q, name: '', poly: [a, b, [x + q * ear, y + s * (H - g - 3)], [x + q * ear, y + s * (g + 3)]], parent: w, hinge: [a, b], fold: quarter(.15, .4), layer: 1 }); }
    for (const [x, q, nm] of [[0, -1, 'Right side'], [L, 1, 'Left side']]) {
      const X = v => x + q * v, id = 's' + q, inset = Math.max(1.5, th);
      P.push({ id, name: nm, poly: [[X(0), 0], [X(0), W], [X(H), W], [X(H), 0]], parent: 'base', hinge: [[X(0), 0], [X(0), W]], fold: quarter(.36, .55), face: 1 });
      P.push({ id: id + 'r', name: '', poly: [[X(H), inset], [X(H), W - inset], [X(H + r), W - inset], [X(H + r), inset]], parent: id, hinge: [[X(H), inset], [X(H), W - inset]], fold: quarter(.52, .66) });
      const e = H + r + h2, tab = th + 1.5, edge = []; for (const y of ys) edge.push([X(e), y - sl / 2], [X(e + tab), y - sl / 2 + 2], [X(e + tab), y + sl / 2 - 2], [X(e), y + sl / 2]);
      P.push({ id: id + 'i', name: '', poly: [[X(H + r), W - inset], [X(H + r), inset], [X(e), inset], ...edge, [X(e), W - inset]], parent: id + 'r', hinge: [[X(H + r), inset], [X(H + r), W - inset]], fold: quarter(.56, .74) });
      for (const y of ys) { const a = x - q * (r - th / 2 - .3), b = x - q * (r + th / 2 + .9); P[0].holes.push(roundRect(Math.min(a, b), y - sl / 2 - 1, Math.max(a, b), y + sl / 2 + 1, .3)); }
      C.mates.push(['F', [x, -H], id, [X(H), 0]], ['K', [x, W + H], id, [X(H), W]]);
    }
    const y1 = W + H, y2 = y1 + W, k = Math.min(o.tuckD || clamp(H * .85, 10, 60), H - 1), c = r + 1; C.auto = { tuckD: k };
    P.push({ id: 'lid', name: 'Lid', poly: rect(0, y1, L, y2), parent: 'K', hinge: [[0, y1], [L, y1]], fold: quarter(.8, 1), face: 1 });
    P.push({ id: 'tuck', name: 'Front tuck', poly: [[c, y2], [L - c, y2], [L - c, y2 + k * .45], [L - c - 8, y2 + k], [c + 8, y2 + k], [c, y2 + k * .45]], parent: 'lid', hinge: [[c, y2], [L - c, y2]], fold: quarter(.7, .84), layer: 3 });
    C.mates.push(['lid', [0, y2], 'F', [0, -H]], ['lid', [L, y2], 'F', [L, -H]]); if (o.window) P.find(p => p.id === 'lid').holes = [win(0, y1, L, y2)];
    C.dims.push([[0, W * .5], [L, W * .5], 'L'], [[L * .82, 0], [L * .82, W], 'W'], [[L * .25, W], [L * .25, y1], 'H']);
    return { panels: P, ...C, problems: H < 14 ? ['Box height must be 14 mm or more for the side walls to roll.'] : [], volume: L * W * H / 1e6, stand: 'base' };
  }

  /* polygon with some corners rounded: each point is [x, y, radius] */
  const soft = pts => pts.flatMap(([x, y, r], i) => {
    if (!r) return [[x, y]]; const A = pts[(i + pts.length - 1) % pts.length], B = pts[(i + 1) % pts.length], u = [A[0] - x, A[1] - y], v = [B[0] - x, B[1] - y], a = Math.hypot(...u), b = Math.hypot(...v), half = Math.acos(clamp((u[0] * v[0] + u[1] * v[1]) / a / b, -1, 1)) / 2, k = Math.min(r / Math.tan(half), a * .48, b * .48), R = k * Math.tan(half);
    const p = [x + u[0] / a * k, y + u[1] / a * k], q = [x + v[0] / b * k, y + v[1] / b * k], m = [u[0] / a + v[0] / b, u[1] / a + v[1] / b], l = Math.hypot(...m), c = [x + m[0] / l * R / Math.sin(half), y + m[1] / l * R / Math.sin(half)], s = Math.atan2(p[1] - c[1], p[0] - c[0]); let d = Math.atan2(q[1] - c[1], q[0] - c[0]) - s; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    return Array.from({ length: 11 }, (_, j) => [c[0] + R * Math.cos(s + d * j / 10), c[1] + R * Math.sin(s + d * j / 10)]);
  });
  /* cake box without glue: notched ears inside the side walls, held by lid tongues pushed through a slit in each side */
  function lockbox(o) {
    const { L, W, H } = o, P = [], C = blank(), y1 = W + H, y2 = y1 + W, s = H / 2 + 1, si = Math.min(s, W * .3), e = Math.min(H, W / 2 - 1), k = Math.min(o.tuckD || clamp(H / 3, 14, 45), H - 2), g = Math.min(o.tongD || clamp(H / 6, 8, 20), H / 2 - 4); C.auto = { tuckD: k, tongD: g }; C.slits = [];
    P.push({ id: 'base', name: 'Base', poly: rect(0, 0, L, W) });
    P.push({ id: 'F', name: 'Front', poly: [[0, 0], [L, 0], [L, -H], [0, -H]], parent: 'base', hinge: [[0, 0], [L, 0]], fold: quarter(0, .3), face: 1 });
    P.push({ id: 'K', name: 'Back', poly: [[L, W], [0, W], [0, y1], [L, y1]], parent: 'base', hinge: [[L, W], [0, W]], fold: quarter(0, .3), face: 1 });
    P.push({ id: 'lid', name: 'Lid', poly: rect(0, y1, L, y2), parent: 'K', hinge: [[0, y1], [L, y1]], fold: quarter(.66, .86), face: 1 });
    const n = k * .176, r = Math.min(k * .56, 24); P.push({ id: 'tuck', name: 'Front tuck', poly: soft([[0, y2], [L, y2], [L - n, y2 + k, r], [n, y2 + k, r]]), parent: 'lid', hinge: [[0, y2], [L, y2]], fold: quarter(.52, .68), layer: 2 });
    for (const [x, q, nm] of [[0, -1, 'Right side'], [L, 1, 'Left side']]) {
      const X = v => x + q * v, id = 's' + q;
      P.push({ id, name: nm, poly: [[X(0), 0], [X(0), W], [X(e * .2), W], [X(H), W], [X(H), 0], [X(e * .2), 0]], parent: 'base', hinge: [[X(0), 0], [X(0), W]], fold: quarter(.36, .55), face: 1 });
      C.slits.push({ a: [X(H / 2 - .8), si], b: [X(H / 2 - .8), W - si] });
      for (const [w, y, d] of [['F', 0, -1], ['K', W, 1]]) P.push({ id: w + 'e' + q, name: '', poly: soft([[X(0), y], [X(0), y + d * H], [X(e), y + d * H], [X(e), y + d * H * .257, Math.min(6, H * .06)], [X(e / 2), y + d * H / 2], [X(e * .2), y]]), parent: w, hinge: [[X(0), y], [X(0), y + d * H]], fold: quarter(.18, .4), layer: 1 });
      P.push({ id: 'f' + q, name: 'Lid flap', small: 1, poly: [[X(0), y1], [X(0), y2], [X(s), y2 - si], [X(s), y1 + si]], parent: 'lid', hinge: [[X(0), y1], [X(0), y2]], fold: quarter(.85, 1), layer: -1 });
      P.push({ id: 't' + q, name: '', poly: soft([[X(s), y1 + si], [X(s), y2 - si], [X(s + g), y2 - si, g * .48], [X(s + g), y1 + si, g * .48]]), parent: 'f' + q, hinge: [[X(s), y1 + si], [X(s), y2 - si]], fold: () => 0, flat: 1, layer: 2 });
    }
    C.mates.push(['lid', [0, y2], 'F', [0, -H]], ['lid', [L, y2], 'F', [L, -H]], ['F', [0, -H], 's-1', [-H, 0]], ['K', [L, y1], 's1', [L + H, W]]);
    if (o.window) P.find(p => p.id === 'lid').holes = [win(0, y1, L, y2)];
    C.dims.push([[0, W * .4], [L, W * .4], 'L'], [[L * .15, 0], [L * .15, W], 'W'], [[L * .25, W], [L * .25, y1], 'H']);
    return { panels: P, ...C, problems: H < 35 ? ['Box height must be 35 mm or more for the side tongues to hold.'] : W < H * 1.2 ? ['Width must be at least ' + Math.ceil(H * 1.2) + ' mm for this height.'] : [], volume: L * W * H / 1e6, stand: 'base' };
  }

  const run = (...p) => p.slice(1).map((q, i) => ({ a: p[i], b: q }));
  /* leakproof lunch box sized at the base: web corners, hooked lid tuck, side flaps that catch notches in the lid */
  function lunchbox(o) {
    const { L: l, W: w, H: S } = o, d = (o.flare ?? 10) * D, k = S * Math.tan(d), a = Math.asin(Math.min(.95, Math.tan(d))), P = [], C = blank(), end = .42;
    const fw = t => (90 * D - a) * stage(t, 0, end), dih = Math.acos(Math.sin(a) ** 2), press = t => stage(t, end, end + .13), y = 90 * D + a, up = (u, v) => t => y * stage(t, u, v);
    const tuck = o.tuckD || clamp(S * .4, 12, 24), side = o.sideD || clamp(S / 3, 10, 22), z = Math.min(1, l / 120, w / 70); let n = 3.5 * z, dv = 5.6 * z, dl = 4.9 * z, half = 13.6 * z, gap = 11 * z, cx = [l * .21, l * .79]; C.slits = [];
    const full = o.web !== 'notch', wide = l >= 165, lidD = o.lidD || w + 2 * k - .37, y1 = w + S, y2 = y1 + lidD, edge = full ? 1 : .668; C.auto = { tuckD: tuck, sideD: side, lidD };
    if (full) { const small = S < 40; n = small ? 3.6 : 4.5; dv = small ? 5.5 : 7.2; dl = small ? 5.4 : 7.4; gap = wide ? 14 : 10.8; half = wide ? 16 : 13.5; const e = Math.min(wide ? 40.5 : 30.8, l * .27), q = Math.min(1, l / 115, w / 80); n *= q; gap *= q; half *= q; cx = [e, l - e]; }
    const def = { F: [[0, 0], [l, 0], [l + k, -S], [-k, -S]], K: [[l, w], [0, w], [-k, w + S], [l + k, w + S]], L: [[0, w], [0, 0], [-S, -k], [-S, w + k]], R: [[l, 0], [l, w], [l + S, w + k], [l + S, -k]] };
    const vee = (c, y, h, q) => [[c + q * n, y], [c, y + h], [c - q * n, y]], at = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    P.push({ id: 'base', name: 'Base', poly: rect(0, 0, l, w) });
    const wall = { F: [def.F[0], def.F[1], def.F[2], ...[cx[1] + gap, cx[1] - gap, cx[0] + gap, cx[0] - gap].flatMap(c => vee(c, -S, dv, 1)), def.F[3]], K: def.K, L: [def.L[0], def.L[1], at(def.L[1], def.L[2], edge), def.L[2], def.L[3], at(def.L[0], def.L[3], edge)], R: [def.R[0], def.R[1], at(def.R[1], def.R[2], edge), def.R[2], def.R[3], at(def.R[0], def.R[3], edge)] };
    for (const [i, nm] of [['F', 'Front'], ['K', 'Back'], ['L', 'Right side'], ['R', 'Left side']]) P.push({ id: 'w' + i, name: nm, poly: wall[i], parent: 'base', hinge: [def[i][0], def[i][1]], fold: fw, face: 1 });
    for (const [A, i, B, j] of [['F', 0, 'L', 1], ['F', 1, 'R', 0], ['K', 1, 'L', 0], ['K', 0, 'R', 1]]) {
      const c = def[A][i], f = def[A][3 - i], s = at(c, def[B][3 - j], edge), wr = full ? o.webR || .76 : .523, u = [B === 'L' ? -1 : 1, A === 'F' ? -1 : 1], m = [c[0] + u[0] * S * wr, c[1] + u[1] * S * wr], tip = [c[0] + u[0] * S * .738, c[1] + u[1] * S * .738], id = 'g' + A + B;
      P.push({ id, name: '', poly: full ? [c, f, m] : [c, f, tip, m], parent: 'w' + A, hinge: [c, f], fold: t => { const v = web(d, fw(t))[0]; return v + (dih - v) * press(t); }, layer: 1 });
      P.push({ id: id + '2', name: '', poly: [c, m, s], parent: id, hinge: [c, m], fold: t => web(d, fw(t))[1], layer: 2, flip: 1 });
      C.extra.push([c, s]); C.mates.push([id + '2', s, 'w' + B, s, 1]);
    }
    const mid = (y1 + y2) / 2, e = [mid + gap, mid - gap], lid = [[-k, y1], [l + k, y1], ...[...e].reverse().flatMap(c => [[l + k, c - n], [l + k - dl, c], [l + k, c + n]]), [l + k, y2], [-k, y2], ...e.flatMap(c => [[-k, c + n], [-k + dl, c], [-k, c - n]])];
    P.push({ id: 'lid', name: 'Lid', poly: lid, parent: 'wK', hinge: [[-k, y1], [l + k, y1]], fold: up(.76, 1), face: 1 });
    P.push({ id: 'tuck', name: 'Front tuck', poly: soft([[-k, y2], [l + k, y2], [l + k - tuck * .2, y2 + tuck, full ? 5.5 : tuck * .55], [-k + tuck * .2, y2 + tuck, full ? 5.5 : tuck * .55]]), parent: 'lid', hinge: [[-k, y2], [l + k, y2]], fold: up(.6, .76), layer: 2 });
    const r = 1.7 * z, arc = (x, y, a0) => ({ c: [x, y], r, a0: a0 * D, a1: (a0 + 90) * D });
    for (const c of cx) { const A = c - half, B = c + half, v0 = y2 + (full ? 6.8 : tuck * .345), v1 = y2 + (full ? 12 : tuck * .725); C.slits.push(...run([A, v1], [A, v0 + r]), arc(A + r, v0 + r, 180), ...run([A + r, v0], [B - r, v0]), arc(B - r, v0 + r, 270), ...run([B, v0 + r], [B, v1])); }
    for (const [id, x, q] of [['L', -S, -1], ['R', l + S, 1]]) {
      P.push({ id: 't' + id, name: 'Side flap', small: 1, poly: soft([[x, -k], [x, w + k], [x + q * side, w + k - side * .13, side * .33], [x + q * side, -k + side * .13, side * .33]]), parent: 'w' + id, hinge: [[x, -k], [x, w + k]], fold: up(.56, .74), layer: 3 });
      const u0 = x + q * (full ? 6.5 : side * .33), u1 = x + q * (full ? 11 : side * .66), A = w / 2 - half, B = w / 2 + half; C.slits.push(...run([u1, A], [u0 + q * r, A]), arc(u0 + q * r, A + r, q > 0 ? 180 : 270), ...run([u0, A + r], [u0, B - r]), arc(u0 + q * r, B - r, q > 0 ? 90 : 0), ...run([u0 + q * r, B], [u1, B]));
    }
    C.mates.push(['lid', [-k, y1 + w + 2 * k], 'wF', def.F[3]], ['lid', [l + k, y1 + w + 2 * k], 'wF', def.F[2]]); if (o.window) P.find(p => p.id === 'lid').holes = [win(0, y1, l, y2)];
    C.dims.push([[0, w * .4], [l, w * .4], 'L'], [[l * .15, 0], [l * .15, w], 'W'], [[l * .25, w], [l * .25, y1], 'Wall'], [[-k, y1 + 5], [l + k, y1 + 5], 'Rim']);
    const rise = S * Math.cos(a); return { panels: P, ...C, problems: k * 2 > w * .6 ? ['The walls lean out too far for this width. Reduce the lean or the wall height.'] : [], volume: frustum(l, w, l + 2 * k, w + 2 * k, rise), stand: 'base' };
  }

  /* leakproof box with four closing flaps and a hook that locks through a slot at the centre */
  function tabbox(o) {
    const { L: l, W: w, H: S } = o, d = (o.flare ?? 5.4) * D, k = S * Math.tan(d), a = Math.asin(Math.min(.95, Math.tan(d))), P = [], C = blank(), end = .42, hx = l / 2 + k, hy = w / 2 + k;
    const fw = t => (90 * D - a) * stage(t, 0, end), dih = Math.acos(Math.sin(a) ** 2), press = t => stage(t, end, end + .12), y = 90 * D + a, up = (u, v) => t => y * stage(t, u, v);
    const cf = Math.min(o.chamD || hy * .45, hy * .8), tl = Math.max(o.slotFD || hy + 23, hy + 8), sl = Math.min(o.sideD || Math.min(hy + 24, hx + 6), 2 * hx - 4), sp = Math.min(o.sideS || 27, sl * .6), z = clamp(.55 + l / 250, .76, 1), wr = o.webR || (S > Math.sqrt(l * w) ? .68 : .72), ch = (o.webC || clamp(.12 + .06 * S / Math.sqrt(l * w) * 2, .16, .32)) * S * Math.SQRT1_2; C.auto = { chamD: cf, slotFD: tl, sideD: sl }; C.slits = [];
    const def = { F: [[0, 0], [l, 0], [l + k, -S], [-k, -S]], K: [[l, w], [0, w], [-k, w + S], [l + k, w + S]], L: [[0, w], [0, 0], [-S, -k], [-S, w + k]], R: [[l, 0], [l, w], [l + S, w + k], [l + S, -k]] };
    P.push({ id: 'base', name: 'Base', poly: rect(0, 0, l, w) });
    for (const [i, nm] of [['F', 'Front'], ['K', 'Back'], ['L', 'Right side'], ['R', 'Left side']]) P.push({ id: 'w' + i, name: nm, poly: def[i], parent: 'base', hinge: [def[i][0], def[i][1]], fold: fw, face: 1 });
    for (const [A, i, B, j] of [['F', 0, 'L', 1], ['F', 1, 'R', 0], ['K', 1, 'L', 0], ['K', 0, 'R', 1]]) {
      const c = def[A][i], f = def[A][3 - i], s = def[B][3 - j], u = [B === 'L' ? -1 : 1, A === 'F' ? -1 : 1], m = [c[0] + u[0] * S * wr, c[1] + u[1] * S * wr], id = 'g' + A + B, p1 = [m[0] - u[0] * ch, m[1] + u[1] * ch], p2 = [m[0] + u[0] * ch, m[1] - u[1] * ch];
      P.push({ id, name: '', poly: [c, f, p1, m], parent: 'w' + A, hinge: [c, f], fold: t => { const v = web(d, fw(t))[0]; return v + (dih - v) * press(t); }, layer: 1 });
      P.push({ id: id + '2', name: '', poly: [c, m, p2, s], parent: id, hinge: [c, m], fold: t => web(d, fw(t))[1], layer: 2, flip: 1 }); C.extra.push([c, s]); C.mates.push([id + '2', s, 'w' + B, s, 1]);
    }
    for (const [id, x, q] of [['L', -S, -1], ['R', l + S, 1]]) { const c = Math.min(sl - sp, hy - 2); P.push({ id: 't' + id, name: 'Side flap', small: 1, poly: [[x, -k], [x, w + k], [x + q * (sl - c), w + k], [x + q * sl, w + k - c], [x + q * sl, -k + c], [x + q * (sl - c), -k]], parent: 'w' + id, hinge: [[x, -k], [x, w + k]], fold: up(.54, .7), layer: 3 }); }
    /* flap with the slot, and its tail that turns down inside */
    const m = l / 2, Y = w + S, slot = hy - 1.6, g = l < 70 ? 14.3 : 17.5, tail = tl - slot, tip = Math.max(7, Math.min(hx - cf, hx - cf - tail)), w1 = hx - cf - Math.max(0, 0), st = Math.max(0, slot - cf);
    P.push({ id: 'slot', name: 'Slot flap', poly: [[-k, Y], [l + k, Y], [l + k, Y + st], [m + w1, Y + slot], [m - w1, Y + slot], [-k, Y + st]], parent: 'wK', hinge: [[-k, Y], [l + k, Y]], fold: up(.68, .84), face: 1 });
    P.push({ id: 'tail', name: '', poly: [[m - w1, Y + slot], [m + w1, Y + slot], [m + tip, Y + slot + Math.min(tail, w1 - tip)], [m - tip, Y + slot + Math.min(tail, w1 - tip)]], parent: 'slot', hinge: [[m - w1, Y + slot], [m + w1, Y + slot]], flat: 1, fold: quarter(.6, .74), layer: 2 });
    C.creases.push([[m - w1, Y + slot], [m - g, Y + slot]], [[m + g, Y + slot], [m + w1, Y + slot]]); C.slits.push(...run([m + g, Y + slot], [m + g, Y + slot + 3], [m - g, Y + slot + 3], [m - g, Y + slot]));
    /* flap with the hook */
    const y0 = -S - hy, q = 26.4 * z, H = v => [m + v[0] * z, y0 - v[1] * z];
    P.push({ id: 'hook', name: 'Lock flap', poly: [[l + k, -S], [-k, -S], [-k, y0 + cf], [m - w1, y0], [m + w1, y0], [l + k, y0 + cf]], parent: 'wF', hinge: [[l + k, -S], [-k, -S]], fold: up(.84, 1), face: 1 });
    const bz = (A, B, Cc, E) => Array.from({ length: 9 }, (_, i) => { const t = i / 8, v = 1 - t; return [0, 1].map(n => v * v * v * A[n] + 3 * v * v * t * B[n] + 3 * v * t * t * Cc[n] + t * t * t * E[n]); });
    if (w1 > q * .98) P.push({ id: 'tab', name: '', poly: [...bz([-17.5, 0], [-12, .2], [-9.5, 2.8], [-7.8, 6]), ...bz([-5.6, 10.1], [-2.5, 15.5], [.5, 18], [3.8, 18.4]), ...bz([3.8, 18.4], [9, 18.9], [13, 18.6], [16.4, 17.9]), [25.5, 8], [26.4, 2.7], [18.9, 2.7], [17.9, 2.3], [17.5, 1.3], [17.9, .4], [18.9, 0]].map(H), parent: 'hook', hinge: [H([18.9, 0]), H([-17.5, 0])], flat: 1, fold: quarter(.9, 1), layer: 3 });
    C.dims.push([[0, w * .4], [l, w * .4], 'L'], [[l * .15, 0], [l * .15, w], 'W'], [[l * .25, w], [l * .25, Y], 'Wall']);
    return { panels: P, ...C, problems: w1 < q ? ['The box is too narrow for the lock tab. Make the length bigger or reduce the chamfer.'] : L2(l, w, S, k) ? ['The walls are too tall for this base.'] : [], volume: frustum(l, w, l + 2 * k, w + 2 * k, S * Math.cos(a)), stand: 'base' };
  }
  const L2 = (l, w, S, k) => S > 2.2 * Math.max(l, w) || k * 2 > w;

  /* pizza box: side ears turn inside a double front wall that rolls over and locks into two slots in the base */
  function pizzabox(o) {
    const { L, W, H, t: th } = o, P = [], C = blank(), e = .6 * th, i = th, j = .95 * th, hs = H - .8 * th, rl = Math.max(3, 3.2 * th), y1 = W + H, y2 = y1 + W - 4 * th, tk = Math.min(o.tuckD || H - 1.5 * th, H), ear = Math.min(2 * H, L / 2 - 1), rN = Math.min(7.5, H * .3), cx = L / 2; C.auto = { tuckD: tk };
    const slot = [.2, .6].map(f => [L * f, L * (f + .2)]), fold = (a, b) => C.creases.push([a, b]);
    P.push({ id: 'base', name: 'Base', poly: rect(0, 0, L, W), holes: slot.map(([a, b]) => roundRect(a, .02, b, rl, rl * .48)) });
    P.push({ id: 'F', name: 'Front', poly: [[0, 0], [L, 0], [L + e, 0], [L + e, -H], [L, -H], [0, -H], [-e, -H], [-e, 0]], parent: 'base', hinge: [[0, 0], [L, 0]], flat: 1, fold: quarter(.36, .52), face: 1 });
    fold([0, 0], [slot[0][0], 0]); fold([slot[0][1], 0], [slot[1][0], 0]); fold([slot[1][1], 0], [L, 0]);
    const g = .55 * th, d = -H - rl, q0 = d - (H - 1.5 * th), tab = Math.max(3, 2.6 * th);
    P.push({ id: 'roll', name: '', poly: [[L, -H], [0, -H], [g, d], [L - g, d]], parent: 'F', hinge: [[L, -H], [0, -H]], fold: quarter(.5, .62) });
    P.push({ id: 'inner', name: 'Inner front', small: 1, poly: [[L - g, d], [g, d], [g, q0], ...slot.flatMap(([a, b]) => [[a + .3, q0], [a + 1.6, q0 - tab], [b - 1.6, q0 - tab], [b - .3, q0]]), [L - g, q0]], parent: 'roll', hinge: [[L - g, d], [g, d]], fold: quarter(.54, .7), layer: 1 });
    P.push({ id: 'K', name: 'Back', poly: [[L, W], [0, W], [-e, W], [-e, y1], [0, y1], [L, y1], [L + e, y1], [L + e, W]], parent: 'base', hinge: [[L, W], [0, W]], fold: quarter(.3, .46), face: 1 });
    for (const [x, q, nm] of [[0, -1, 'Right side'], [L, 1, 'Left side']]) {
      const X = v => x + q * v, id = 's' + q, xl = X(-j);
      P.push({ id, name: nm, poly: [[X(0), i], [X(0), W - i], [X(hs), W - i], [X(hs), i]], parent: 'base', hinge: [[X(0), i], [X(0), W - i]], fold: quarter(0, .22), face: 1 });
      const tip = i - Math.max(ear, H * .5), low = Math.max(-H, tip + 1);
      P.push({ id: 'Fe' + q, name: 'Front ear', small: 1, poly: [[X(hs), i], [X(0), i], [X(0), 0], [X(e), 0], [X(e), low], [X(e + H * .1), tip], [X(hs), tip]], parent: id, hinge: [[X(hs), i], [X(0), i]], fold: quarter(.18, .34), layer: 1 });
      P.push({ id: 'Ke' + q, name: 'Back ear', small: 1, poly: [[X(hs), W - i], [X(0), W - i], [X(0), W], [X(e), W], [X(e), y1], [X(hs), y1]], parent: id, hinge: [[X(hs), W - i], [X(0), W - i]], fold: quarter(.18, .32), layer: 1 });
      const fl = H - th, dy = fl * .355, R = H * .26; P.push({ id: 'f' + q, name: 'Lid flap', small: 1, poly: soft([[xl, y1 + th], [xl, y2], [xl + q * fl, y2 - dy, R], [xl + q * fl, y1 + th + dy, R]]), parent: 'lid', hinge: [[xl, y1 + th], [xl, y2]], fold: quarter(.62, .78), layer: 2 });
    }
    const arc = Array.from({ length: 17 }, (_, n) => [cx + rN * Math.cos(n / 16 * Math.PI), y2 + rN * Math.sin(n / 16 * Math.PI)]);
    P.splice(P.findIndex(p => p.id === 's-1'), 0, { id: 'lid', name: 'Lid', poly: [[0, y1], [L, y1], [L - j, y1 + th], [L - j, y2], ...arc, [j, y2], [j, y1 + th]], parent: 'K', hinge: [[0, y1], [L, y1]], fold: quarter(.76, 1), face: 1 });
    P.push({ id: 'tuck', name: 'Front tuck', poly: [[j, y2], ...[...arc].reverse(), ...soft([[L - j, y2], [L - j - tk * .36, y2 + tk, H * .24], [j + tk * .36, y2 + tk, H * .24], [j, y2]]).slice(0, -1)], parent: 'lid', hinge: [[j, y2], [L - j, y2]], flat: 1, fold: quarter(.62, .78), layer: 2 });
    fold([j, y2], [cx - rN, y2]); fold([cx + rN, y2], [L - j, y2]);
    C.mates.push(['lid', [0, y1 + W], 'F', [0, -H]], ['lid', [L, y1 + W], 'F', [L, -H]]); if (o.window) P.find(p => p.id === 'lid').holes = [win(0, y1, L, y2)];
    C.dims.push([[0, W * .4], [L, W * .4], 'L'], [[L * .15, 0], [L * .15, W], 'W'], [[L * .25, W], [L * .25, y1], 'H']);
    return { panels: P, ...C, problems: L < H * 2.2 || W < H * 2 ? ['The base is too small for this height. Lower the height or use a carton.'] : [], volume: L * W * H / 1e6, stand: 'base' };
  }

  /* regular slotted carton (FEFCO 0201): four walls, glue flap, four equal flaps top and bottom.
     Allowances follow board thickness: slots 2t wide, side flaps creased 2/3 t inside the main flaps. */
  function shipper(o) {
    const { L, W, H, t: th } = o, P = [], C = blank(), sw = Math.max(o.slotD || Math.max(3, 2 * th), 1.5), s = Math.min(th * 2 / 3, sw / 2 - .2, H * .1), e = sw / 2, f = sw / 2 - s, less = Math.min(1, th / 3);
    const g = Math.min(o.glue || clamp(W * .2, 30, 45), W - 2), d = o.flapD || W / 2 + th / 3, xs = [0, L, L + W, 2 * L + W, 2 * L + 2 * W - less], k = Math.min(g * Math.tan(15 * D), H * .3);
    C.auto = { glue: g, slotD: sw, flapD: d };
    /* rounded slot end, from the flap edge down to the slot floor; q = -1 left of a slot, 1 right of it */
    const end = (x, q, top) => Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 90 * D; return [x + q * (f + s * Math.cos(a)), top ? H - s * Math.sin(a) : s * Math.sin(a)]; });
    const main = (a, b) => [...end(a, 1, 0), [a, s], [a, H - s], ...end(a, 1, 1).reverse(), ...end(b, -1, 1), [b, H - s], [b, s], ...end(b, -1, 0).reverse()], q = quarter(0, .45);
    P.push({ id: 'front', name: 'Front', poly: main(xs[0], xs[1]), face: 1 });
    P.push({ id: 'side1', name: 'Right side', poly: rect(xs[1], s, xs[2], H - s), parent: 'front', hinge: [[xs[1], s], [xs[1], H - s]], fold: q, face: 1 });
    P.push({ id: 'back', name: 'Back', poly: main(xs[2], xs[3]), parent: 'side1', hinge: [[xs[2], s], [xs[2], H - s]], fold: q, face: 1 });
    P.push({ id: 'side2', name: 'Left side', poly: rect(xs[3], s, xs[4], H - s), parent: 'back', hinge: [[xs[3], s], [xs[3], H - s]], fold: q, face: 1 });
    P.push({ id: 'glue', name: 'Glue flap', poly: [[0, s], [0, H - s], [-g, H - s - k], [-g, s + k]], parent: 'front', hinge: [[0, s], [0, H - s]], fold: q, glue: 1, layer: 1 });
    for (const [id, a, b, big] of [['front', xs[0], xs[1], 1], ['side1', xs[1], xs[2], 0], ['back', xs[2], xs[3], 1], ['side2', xs[3], xs[4], 0]]) for (const top of [1, 0]) {
      const y = top ? H : 0, z = top ? H + d : -d, i = top ? H - s : s, h = big ? [[a + e, y], [b - e, y]] : [[a + f, i], [b - f, i]];
      P.push({ id: id + (top ? 'T' : 'B'), name: big ? 'Main flap' : 'Side flap', small: 1, poly: big ? [h[0], h[1], [b - e, z], [a + e, z]] : [...end(a, 1, top).reverse(), [a + e, z], [b - e, z], ...end(b, -1, top)], parent: id, hinge: h, fold: big ? (top ? quarter(.84, 1) : quarter(.6, .74)) : (top ? quarter(.74, .86) : quarter(.46, .6)), layer: big ? 0 : 1 });
    }
    C.mates.push(['front', [0, 0], 'side2', [xs[4] + less, 0]], ['front', [0, H], 'side2', [xs[4] + less, H]]);
    C.dims.push([[0, H * .3], [L, H * .3], 'L'], [[L, H * .45], [xs[2], H * .45], 'W'], [[L * .15, 0], [L * .15, H], 'H']);
    return { panels: P, ...C, problems: L < W ? ['Length must be the longer side, so swap length and width.'] : [], volume: L * W * H / 1e6, stand: 'up' };
  }

  function wedge(o) {
    const { A, B, W } = o, P = [], C = blank(), c = Math.hypot(A, B), g = clamp(Math.min(A, B) * .13, 10, 16);
    P.push({ id: 'base', name: 'Bottom', poly: rect(0, 0, W, B) });
    P.push({ id: 'back', name: 'Back', poly: rect(0, B, W, B + A), parent: 'base', hinge: [[0, B], [W, B]], fold: quarter(0, .4), face: 1 });
    const n = [-B / c, -A / c];
    for (const [x, q, nm] of [[0, -1, 'Right side'], [W, 1, 'Left side']]) {
      const p = [x, 0], r = [x, B], s = [x + q * A, B], id = 't' + q, m = (u, v, k) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k], out = (v, d) => [v[0] - q * n[0] * d, v[1] + n[1] * d];
      P.push({ id, name: nm, poly: [p, r, s], parent: 'base', hinge: [p, r], fold: quarter(.05, .45), face: 1 });
      const a = m(r, s, .04), b = m(r, s, .8); P.push({ id: id + 'a', name: '', poly: [a, b, [b[0] - q * g * .6, B + g], [a[0] + q * g * .4, B + g]], parent: id, hinge: [a, b], fold: quarter(.1, .5), glue: 1, layer: 1 });
      const e = m(p, s, .1), f = m(p, s, .86), e2 = m(p, s, .16), f2 = m(p, s, .78); P.push({ id: id + 'b', name: '', poly: [e, f, out(f2, g), out(e2, g)], parent: id, hinge: [e, f], fold: quarter(.3, .6), glue: 1, layer: 1 });
      C.mates.push([id, s, 'back', [x, B + A]], ['front', [x, -c], 'back', [x, B + A]]);
    }
    const front = { id: 'front', name: 'Front', poly: rect(0, -c, W, 0), parent: 'base', hinge: [[0, 0], [W, 0]], fold: t => (Q - Math.atan2(A, B)) * stage(t, .6, 1), face: 1 }; P.push(front);
    P.push({ id: 'lap', name: 'Glue flap', small: 1, poly: [[W - 1, -c], [1, -c], [5, -c - g], [W - 5, -c - g]], parent: 'front', hinge: [[W - 1, -c], [1, -c]], fold: t => (Q - Math.atan2(B, A)) * stage(t, .62, .98), glue: 1, layer: 1 });
    if (o.window) front.holes = [win(0, -c * .92, W, -c * .08)];
    C.dims.push([[0, B * .3], [W, B * .3], 'Width'], [[W * .2, 0], [W * .2, B], 'Base'], [[W * .2, B], [W * .2, B + A], 'Height'], [[W * .2, -c], [W * .2, 0], 'Face ' + c.toFixed(1)]);
    return { panels: P, ...C, problems: [], volume: A * B * W / 2e6, stand: 'base' };
  }

  function scoop(o) {
    const { L, W, H } = o, a = (o.flare || 0) * D, S = H / Math.cos(a), P = [], C = blank(), l0 = L - 2 * H * Math.tan(a), w0 = W - 2 * H * Math.tan(a), l = Math.max(24, l0), w = Math.max(14, w0);
    P.push({ id: 'base', name: 'Base', poly: rect(0, 0, l, w) });
    const d = trayWalls(P, C, 'base', 0, 0, l, w, S, a, 'w', [], t => stage(t, 0, .85), t => stage(t, .1, .85), { F: 'Front', K: 'Back', L: 'Right side', R: 'Left side' }, 20, o.t);
    const curve = (p, q, h) => Array.from({ length: 25 }, (_, i) => { const u = i / 24; return [p[0] + (q[0] - p[0]) * u, p[1] + 4 * u * (1 - u) * h]; }), F = P.find(p => p.id === 'wF'), K = P.find(p => p.id === 'wK'), dip = H * .24, up = H * .26;
    F.poly = [d.F[0], d.F[1], ...curve(d.F[2], d.F[3], dip)]; K.poly = [d.K[0], d.K[1], ...curve(d.K[2], d.K[3], up)];
    C.dims.push([[l * .25, -S * .4], [l * .25 + .001, 0], 'Wall ' + S.toFixed(1)], [[0, w * .5], [l, w * .5], 'Base ' + l.toFixed(1)]); C.dims.shift();
    return { panels: P, ...C, problems: l0 < 24 || w0 < 14 ? ['The lean leaves no usable base. Reduce the lean or the height.'] : [], volume: frustum(l, w, L, W, H), stand: 'base' };
  }

  function carrier(o) {
    const { L, W, H, cup } = o, P = [], C = blank(), xs = tube(P, C, L, H, W, clamp(H * .5, 12, 20), ['Top', 'Side', 'Bottom', 'Other side'], .05, 1), n = +o.cups, nx = n === 1 ? 1 : 2, ny = n === 4 ? 2 : 1, cw = L / nx, ch = W / ny, r = cup / 2;
    P[0].holes = []; const small = []; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { P[0].holes.push(circle((i + .5) * cw, (j + .5) * ch, r)); }
    C.dims.push([[0, 5], [L, 5], 'L'], [[L, W * .6], [xs[2], W * .6], 'H'], [[4, 0], [4, W], 'W'], [[cw / 2 - r, ch / 2], [cw / 2 + r, ch / 2], 'Hole']);
    return { panels: P, ...C, problems: cup > Math.min(cw, ch) - 8 ? ['The cup holes are too close to the edge. Make the carrier larger or the hole smaller.'] : H < 20 ? ['Carrier height must be 20 mm or more to hold a cup.'] : [], volume: 0, stand: 'lie', noVolume: 1 };
  }

  /* flat printed pieces */
  function card(o) {
    const { L, H } = o, r = o.round ? Math.min(L, H) / 2 : clamp(Math.min(L, H) * .06, 1, 6), rr = o.round && Math.abs(L - H) < .5 ? { poly: circle(L / 2, H / 2, L / 2).poly, segs: ring([L / 2, H / 2], L / 2) } : roundRect(0, 0, L, H, r), p = { id: 'front', name: '', poly: rr.poly, face: 1 }, cuts = rr.segs.slice();
    if (o.hole) { const c = [L / 2, H - Math.max(7, H * .1)]; p.holes = [circle(c[0], c[1], 2.5)]; cuts.push(...ring(c, 2.5)); }
    return { panels: [p], polys: [rr.poly], cutsRaw: cuts, creasesRaw: [], guides: [], faces: [{ id: 'front', name: 'Front', c: [L / 2, H / 2], rot: 0, w: L, h: H }], mates: [], problems: [], volume: 0, noVolume: 1, stand: 'up', flatOnly: 1, dims: [[[0, H * .16], [L, H * .16], 'Width'], [[L * .1, 0], [L * .1, H], 'Height']] };
  }

  const grid = (nx, ny, f) => { const g = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) g.push(f(i / nx, j / ny)); return { pts: g, nx, ny }; };
  const line = (a, b) => ({ a, b }), loop = p => p.map((a, i) => line(a, p[(i + 1) % p.length]));

  /* pouches: front, bottom gusset and back in one strip, sealed at the sides */
  function pouch(o) {
    const { W, H } = o, G = o.gusset ? o.G : 0, w = W / 2, g = G / 2, out = rect(-w, -g - H, w, g + H), plump = G ? 0 : Math.min(W, H) * (o.soft || .11);
    const map = (x, y, t) => {
      const k = stage(t, 0, .75), fill = stage(t, .6, 1), u = Math.abs(x) / w, f = y >= 0 ? 1 : -1, s = Math.max(0, Math.abs(y) - g), v = s / H, A = 90 * D * k, T = 90 * D * (1 - k);
      let Y, Z; if (Math.abs(y) < g) { const e = g * (1 - fill * u ** 3); Z = y / g * e; Y = fill * g * .22 * (1 - (y / g) ** 2) * (1 - u * u); } else { const b0 = g * (1 - k * v) * (1 - fill * u ** 3 * (1 - v * .0)); Y = s * Math.sin(A); Z = f * ((G ? (g * (1 - fill * u ** 3)) * (1 - k * v ** 1.2) : 0) + s * Math.cos(A) + plump * fill * (1 - u ** 2.4) * Math.sin(Q * Math.min(1, v * .92 + .02)) ** .8 + .25 * k); if (u > .9995 && k === 1) Z = 0; }
      return [x * (1 - .04 * fill * (1 - Math.min(1, v))), Y * Math.cos(T) + Z * Math.sin(T), Z * Math.cos(T) - Y * Math.sin(T)];
    };
    const ys = [...new Set([...Array.from({ length: 23 }, (_, i) => -g - H + H * i / 22), ...(G ? Array.from({ length: 11 }, (_, i) => -g + G * i / 10) : []), ...Array.from({ length: 23 }, (_, i) => g + H * i / 22)].map(v => +v.toFixed(5)))];
    const folds = G ? [line([-w, g], [w, g]), line([-w, -g], [w, -g]), line([-w, 0], [w, 0])] : [line([-w, 0], [w, 0])], seal = 7, gu = [line([-w + seal, -g - H], [-w + seal, g + H]), line([w - seal, -g - H], [w - seal, g + H])];
    if (o.zip) for (const f of [1, -1]) gu.push(line([-w, f * (g + H - 32)], [w, f * (g + H - 32)]), line([-w, f * (g + H - 36)], [w, f * (g + H - 36)])); if (o.valve) gu.push(...ring([0, g + H * .8], 9));
    let gap = 0; for (let i = 0; i <= 10; i++) for (const s of [1, -1]) gap = Math.max(gap, dist(map(s * w, g + H * i / 10, 1), map(s * w, -g - H * i / 10, 1)));
    return { panels: [], polys: [out], cutsRaw: loop(out), creasesRaw: folds, guides: gu, surf: { ...grid(30, ys.length - 1, (a, b) => [-w + W * a, ys[Math.round(b * (ys.length - 1))]]), map }, seam: gap, faces: [{ id: 'front', name: 'Front', c: [0, g + H * .48], rot: 0, w: W, h: H }, { id: 'back', name: 'Back', c: [0, -g - H * .48], rot: 180, w: W, h: H }], mates: [], problems: G > H ? ['The bottom gusset cannot be deeper than the pouch height.'] : [], volume: 0, noVolume: 1, stand: 'up',
      dims: [[[-w, g + H * .12], [w, g + H * .12], 'W'], [[-w * .8, g], [-w * .8, g + H], 'H']].concat(G ? [[[w * .7, -g], [w * .7, g], 'Gusset']] : []), labels: [[0, g + H * .9, 'Front'], [0, -g - H * .9, 'Back']] };
  }

  /* round formed shapes: the flat circle is measured along the surface */
  function lathe(o) {
    const { kind } = o, R = o.top / 2, H = o.H, p = [[0, 0]], add = (r, z) => p.push([r, z]), S = (a, b, n, f) => { for (let i = 1; i <= n; i++) f(a + (b - a) * i / n); };
    if (kind === 'plate') { const b = R * .7; S(0, b, 10, r => add(r, 0)); S(0, 1, 14, u => add(b + R * .17 * u, (H - 1) * (u * u * (3 - 2 * u)))); S(0, 1, 5, u => add(R * .87 + R * .13 * u, H - 1 + u)); }
    else if (kind === 'lid') { S(0, R * .84, 10, r => add(r, 0)); S(0, 1, 5, u => add(R * .84 + 2 * u, 2.5 * Math.sin(u * Q / 2))); S(0, 1, 6, u => add(R * .84 + 2 + (R * .16 - 3) * u, 2.5)); S(0, 1, 6, u => add(R - 1 + Math.sin(u * Q / 2), 2.5 - H * u)); }
    else { const b = R * .56, w = R * .95; S(0, b, 8, r => add(r, 0)); S(0, 1, 22, u => { const a = u * Q / 2; add(b + (w - b) * Math.sin(a) ** .9, H * (1 - Math.cos(a)) ** .85); }); S(0, 1, 5, u => add(w + (R - w) * u, H + 1 * Math.sin(u * Q))); }
    const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + dist(p[i], p[i - 1])); const T = l[l.length - 1], N = 96;
    const at = q => { let i = 1; while (i < l.length - 1 && l[i] < q) i++; const u = clamp((q - l[i - 1]) / (l[i] - l[i - 1] || 1), 0, 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u]; };
    const map = (x, y, t) => { const q = Math.hypot(x, y); if (q < 1e-9) return [0, 0, 0]; const [r, z] = at(q), k = stage(t, 0, 1), m = (q + (r - q) * k) / q; return [x * m, y * m, z * k]; };
    const flat = kind === 'plate' ? R * .7 : kind === 'lid' ? R * .84 : R * .56; let vol = 0; for (let i = 1; i < p.length; i++) { const dz = p[i][1] - p[i - 1][1]; if (dz > 0) vol += Q * ((p[i][0] + p[i - 1][0]) / 2) ** 2 * dz; }
    return { panels: [], polys: [Array.from({ length: 120 }, (_, i) => [T * Math.cos(i * 3 * D), T * Math.sin(i * 3 * D)])], cutsRaw: ring([0, 0], T), creasesRaw: [], guides: ring([0, 0], flat), surf: { ...grid(N, l.length - 1, (a, b) => { const q = l[Math.round(b * (l.length - 1))], f = -a * 2 * Q; return [q * Math.cos(f), q * Math.sin(f)]; }), map }, faces: [{ id: 'front', name: kind === 'lid' ? 'Top' : 'Centre', c: [0, 0], rot: 0, w: flat * 1.5, h: flat * 1.5 }], mates: [], problems: [], volume: vol / 1e6, noVolume: kind !== 'bowl', stand: 'lie', formed: 1, dims: [[[-T, 0], [T, 0], 'Print circle ' + (2 * T).toFixed(1)]] };
  }

  /* moulded meal trays and clamshells: a height field with rounded wells */
  const WELLS = { 1: [[0, 0, 1, 1]], 3: [[0, 0, 1, .56], [0, .56, .5, 1], [.5, .56, 1, 1]], 4: [[0, 0, .6, .56], [.6, 0, 1, .56], [0, .56, .5, 1], [.5, .56, 1, 1]], 5: [[0, 0, .62, .58], [.62, 0, 1, .29], [.62, .29, 1, .58], [0, .58, .5, 1], [.5, .58, 1, 1]], 8: [[0, 0, .5, .5], [.5, 0, 1, .5], [0, .5, .333, .75], [.333, .5, .667, .75], [.667, .5, 1, .75], [0, .75, .333, 1], [.333, .75, .667, 1], [.667, .75, 1, 1]] };
  const well = (x, y, L, W, H, n) => { const e = 9, l = L - 2 * e, w = W - 2 * e, gap = 5; let z = 0; for (const [a, b, c, d] of WELLS[n]) { const cx = -l / 2 + l * (a + c) / 2, cy = -w / 2 + w * (b + d) / 2, hx = l * (c - a) / 2 - (n > 1 ? gap / 2 : 0), hy = w * (d - b) / 2 - (n > 1 ? gap / 2 : 0), r = Math.min(hx, hy, 24) * .75, qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r, sd = r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0); if (sd > 0) { const u = Math.min(1, sd / (H * .38 + 3)); z = Math.max(z, u * u * (3 - 2 * u)); } } return z; };
  const soften = (a, hw, hh, r) => { let [x, y] = a; const cx = hw - r, cy = hh - r, ax = Math.abs(x) - cx, ay = Math.abs(y) - cy; if (ax > 0 && ay > 0) { const m = Math.max(ax, ay), k = m / Math.hypot(ax, ay); x = Math.sign(x) * (cx + ax * k); y = Math.sign(y) * (cy + ay * k); } return [x, y]; };
  function mealtray(o) {
    const { L, W, H } = o, n = +o.comp, r = 18, rr = roundRect(-L / 2, -W / 2, L / 2, W / 2, r), map = (x, y, t) => [x, y, -H * well(x, y, L, W, H, n) * stage(t, 0, 1)], e = 9;
    const faces = WELLS[n].map(([a, b, c, d], i) => ({ id: i ? 'c' + i : 'front', name: n > 1 ? 'Section ' + (i + 1) : 'Centre', c: [-L / 2 + e + (L - 2 * e) * (a + c) / 2, -W / 2 + e + (W - 2 * e) * (b + d) / 2], rot: 0, w: (L - 2 * e) * (c - a) * .7, h: (W - 2 * e) * (d - b) * .7 }));
    let v = 0; const N = 60; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) v += well(-L / 2 + L * (i + .5) / N, -W / 2 + W * (j + .5) / N, L, W, H, n); 
    return { panels: [], polys: [rr.poly], cutsRaw: rr.segs, creasesRaw: [], guides: faces.flatMap(f => loop(rect(f.c[0] - f.w / 2, f.c[1] - f.h / 2, f.c[0] + f.w / 2, f.c[1] + f.h / 2))), surf: { ...grid(120, 100, (a, b) => soften([-L / 2 + L * a, -W / 2 + W * b], L / 2, W / 2, r)), map }, faces, mates: [], problems: [], volume: v / N / N * L * W * H / 1e6, stand: 'lie', formed: 1, dims: [[[-L / 2, 0], [L / 2, 0], 'L'], [[0, -W / 2], [0, W / 2], 'W']] };
  }
  function mclam(o) {
    const { L, W, H } = o, r = 18, h = H / 2, outl = roundRect(-L / 2, -W, L / 2, W, r), map = (x, y, t) => { const z = h * well(x, Math.abs(y) - W / 2, L, W, h, 1) * stage(t, 0, .4); if (y <= 0) return [x, y, z]; const a = Q * stage(t, .3, 1), c = Math.cos(a), s = Math.sin(a); return [x, y * c + z * s, -y * s + z * c]; };
    return { panels: [], polys: [outl.poly], cutsRaw: outl.segs, creasesRaw: [line([-L / 2, 0], [L / 2, 0])], guides: [], surf: { ...grid(72, 120, (a, b) => soften([-L / 2 + L * a, -W + 2 * W * b], L / 2, W, r)), map }, faces: [{ id: 'front', name: 'Lid', c: [0, -W / 2], rot: 0, w: L * .72, h: W * .72 }], mates: [], problems: [], volume: L * W * H * .72 / 1e6, stand: 'lie', formed: 1, dims: [[[-L / 2, -W * .1], [L / 2, -W * .1], 'L'], [[-L * .42, -W], [-L * .42, 0], 'W']], labels: [[0, -W * .88, 'Lid, outside'], [0, W * .5, 'Base, outside']] };
  }
  function tape(o) {
    const R = o.D / 2, c = Q * R, w = o.W / 2, out = rect(-c, -w, c, w), map = (x, y, t) => { const k = stage(t, 0, 1); if (k < 1e-4) return [x, y, 0]; const q = R / k; return [q * Math.sin(x / q), y, q * (Math.cos(x / q) - 1) - (Math.abs(x) > c - 1e-6 && x > 0 ? .2 : 0)]; };
    return { panels: [], polys: [out], cutsRaw: loop(out), creasesRaw: [], guides: [], surf: { ...grid(120, 2, (a, b) => [-c + 2 * c * a, -w + o.W * b]), map }, seam: 0, faces: [-1, 0, 1].map((i, j) => ({ id: j === 1 ? 'front' : 'p' + j, name: ['Left', 'Front', 'Right'][j], c: [i * c / 2, 0], rot: 0, w: c * .45, h: o.W })), mates: [], problems: [], volume: 0, noVolume: 1, flatOnly: 1, stand: 'up', dims: [[[-c, -w * .7], [c, -w * .7], 'One turn'], [[-c * .97, -w], [-c * .97, w], 'W']] };
  }

  /* slit-base carry bag: gusset, front, gusset, back, glue flap, with four separate base flaps.
     The gusset diagonals and the half-gusset line let the finished bag pack flat. */
  function slitbag(o) {
    const { L, W, H } = o, P = [], C = blank(), over = o.over || 25, d = W / 2 + over, g = o.glue || 25, hem = o.hem ? Math.min(o.hemD || clamp(H * .14, 25, 45), H * .45) : 0, x2 = L + W, x3 = 2 * L + W, body = quarter(.12, .55), rel = 1;
    P.push({ id: 'front', name: 'Front', poly: rect(0, 0, L, H), face: 1 });
    P.push({ id: 'side2', name: 'Left gusset', poly: rect(-W, 0, 0, H), parent: 'front', hinge: [[0, 0], [0, H]], fold: body, face: 1 });
    P.push({ id: 'side1', name: 'Right gusset', poly: rect(L, 0, x2, H), parent: 'front', hinge: [[L, 0], [L, H]], fold: body, face: 1 });
    P.push({ id: 'back', name: 'Back', poly: rect(x2, 0, x3, H), parent: 'side1', hinge: [[x2, 0], [x2, H]], fold: body, face: 1 });
    const gc = Math.min(g, H * .4); P.push({ id: 'glue', name: 'Glue flap', poly: [[x3, 0], [x3 + g, gc], [x3 + g, H], [x3, H]], parent: 'back', hinge: [[x3, 0], [x3, H]], fold: body, glue: 1, layer: 1 });
    C.mates.push(['back', [x3, 0], 'side2', [-W, 0]], ['back', [x3, H], 'side2', [-W, H]]);
    const tm = Math.min(o.taperF || 6, L * .3), ts = Math.min(o.taperG || 10, W * .3);
    /* a = outer edge of the blank there, so no relief is needed */
    for (const [n, a, b, ra, rb, t, u, v, lay, nm] of [['side2', -W, 0, 0, rel, ts, .56, .74, 2, ''], ['side1', L, x2, rel, rel, ts, .56, .74, 2, ''], ['back', x2, x3, rel, 0, tm, .7, .88, 1, 'Base, inner'], ['front', 0, L, rel, rel, tm, .82, 1, 0, 'Base, outer']])
      P.push({ id: n + 'B', name: nm, poly: [[a + ra, 0], [b - rb, 0], [b - rb - t, -d], [a + ra + t, -d]], parent: n, hinge: [[a + ra, 0], [b - rb, 0]], fold: quarter(u, v), layer: lay, glue: lay === 1 });
    const h = W / 2, m1 = -W / 2, m2 = L + W / 2;
    for (const m of [m1, m2]) C.creases.push([[m, -d], [m, H + hem]], [[m - h, 0], [m, h]], [[m + h, 0], [m, h]]);
    C.creases.push([[-W, h], [m1, h]], [[m2, h], [x3 + (h >= gc ? g : g * h / gc), h]]);
    if (hem) [['side2', -W, 0], ['front', 0, L], ['side1', L, x2], ['back', x2, x3]].forEach(([n, a, b], i) => { P.push({ id: n + 'H', name: n === 'front' ? 'Top turn-in' : '', poly: rect(a, H, b, H + hem), parent: n, hinge: [[a, H], [b, H]], fold: t => 179.5 * D * stage(t, 0, .14), layer: 1, flip: 1 }); if (i) C.extra.push([[a, H], [a, H + hem]]); });
    const hs = o.handle, span = clamp(L * .4, 50, 150), y = H - clamp(H * .07, 14, 24), cx = { front: L / 2, back: x2 + L / 2 };
    for (const n of ['front', 'back']) { const c = cx[n], put = (id, q) => { const p = P.find(z => z.id === id); (p.holes = p.holes || []).push(q); };
      if (hs === 'rope') for (const s of [-1, 1]) { put(n, circle(c + s * span / 2, y, 2.5)); if (hem > H - y + 4) put(n + 'H', circle(c + s * span / 2, 2 * H - y, 2.5)); }
      if (hs === 'die') { const w = Math.min(90, L * .5) / 2, q = 12; put(n, roundRect(c - w, y - 2 * q, c + w, y, q)); if (hem > H - y + 2 * q + 4) put(n + 'H', roundRect(c - w, 2 * H - y, c + w, 2 * H - y + 2 * q, q)); } }
    const handle = ['rope', 'twist', 'flat'].includes(hs) ? { span, y: hs === 'rope' ? y : H - 30, rise: clamp(L * .42, 70, 130), kind: hs, cx, H } : null, problems = [];
    if (d > L - 4) problems.push('The base flaps are longer than the bag. Use a length of ' + Math.ceil(d + 4) + ' mm or more, or a smaller base overlap.');
    if (H < W * .8) problems.push('Bag is too short for this gusset. Use a height of ' + Math.ceil(W * .8) + ' mm or more.');
    C.dims.push([[0, H * .52], [L, H * .52], 'L'], [[L, H * .6], [x2, H * .6], 'W'], [[L * .14, 0], [L * .14, H], 'H'], [[x2 + L * .3, -d], [x2 + L * .3, 0], 'Base ' + d.toFixed(1)]);
    return { panels: P, ...C, auto: { glue: g, over, hemD: hem || clamp(H * .14, 25, 45), taperF: tm, taperG: ts }, handle, problems, volume: L * W * H / 1e6, stand: 'up' };
  }
  { const p = PK.PRODUCTS.find(q => q.id === 'bag'), folded = p.make; p.make = o => (o.base === 'slit' ? slitbag : folded)(o); p.def.base = 'fold'; p.def.hem = false; p.opts = ['base', ...p.opts]; }

  Object.assign(PK.BOARD, { pulp: { name: 'Natural bagasse', color: '#cdb088', inside: '#cdb088' }, pulpw: { name: 'White bagasse', color: '#f6f4ec', inside: '#f1eee4' }, clear: { name: 'Matte white film', color: '#f7f7f6', inside: '#d9dbdd' }, flute: { name: 'Brown corrugated', color: '#bd935f', inside: '#b98f5c' }, whitef: { name: 'White corrugated', color: '#f8f7f3', inside: '#bd935f' }, rigid: { name: 'White rigid board', color: '#fbfaf7', inside: '#efece4' } });
  Object.assign(PK.STOCK, { thin: [[40, .05], [50, .06], [70, .08], [90, .11]], film: [[90, .1], [120, .13], [150, .16]], tag: [[90, .1], [200, .26], [300, .4]], pulp: [[350, .6], [450, .8]], corr: [[350, 1.5], [450, 3], [650, 4]], rigid: [[1000, 1.5], [1300, 2]] });
  const rim = [['L', 'Length at rim', 60, 350], ['W', 'Width at rim', 45, 300], ['H', 'Height', 15, 180]], K = ['kraft', 'white', 'wk'], M = ['pulpw', 'pulp'];
  PK.PRODUCTS.push(
    { id: 'square', name: 'Paper container', group: 'Bowls and containers', make: webbox, stock: 'board', gsm: 350, board: 'kraft', fields: rim, def: { L: 150, W: 150, H: 55, flare: 8 }, opts: ['flare'], shop: 'square-kraft-containers' },
    { id: 'lunch', name: 'Lunch box', group: 'Food boxes', make: lunchbox, stock: 'board', gsm: 300, board: 'kraft', fields: [['L', 'Base length', 70, 350], ['W', 'Base width', 60, 300], ['H', 'Wall height', 25, 110]], def: { L: 150, W: 100, H: 45, flare: 10, web: 'full' }, opts: ['web', 'flare', 'window'], show: .84, shop: 'lunch-box' },
    { id: 'noodle', name: 'Noodle box', group: 'Food boxes', make: webbox, stock: 'board', gsm: 300, board: 'white', fields: rim, def: { L: 95, W: 82, H: 92, flare: 7, flaps: true }, opts: ['flare'], show: .8, shop: 'noodle-wok-boxes' },
    { id: 'tabbox', name: 'Lock tab food box', group: 'Food boxes', make: tabbox, stock: 'board', gsm: 300, board: 'kraft', fields: [['L', 'Base length', 60, 300], ['W', 'Base width', 44, 250], ['H', 'Wall height', 35, 140]], def: { L: 142, W: 110.9, H: 64.25, flare: 5.4 }, opts: ['flare'], show: .86, shop: 'lunch-box' },
    { id: 'pizza', name: 'Pizza box', group: 'Food boxes', make: pizzabox, stock: 'corr', gsm: 350, board: 'flute', boards: ['flute', 'whitef'], fields: [['L', 'Length', 120, 500], ['W', 'Width', 120, 500], ['H', 'Height', 25, 80]], def: { L: 254, W: 254, H: 50.8 }, opts: ['window'], show: .87, shop: 'pizza-box' },
    { id: 'wedge', name: 'Sandwich wedge', group: 'Food boxes', make: wedge, stock: 'board', gsm: 300, board: 'kraft', fields: [['A', 'Back height', 80, 200], ['B', 'Base depth', 80, 200], ['W', 'Width', 40, 120]], def: { A: 125, B: 125, W: 80, window: true }, opts: ['window'], shop: 'sandwich-wedge-boxes' },
    { id: 'fries', name: 'Fries box', group: 'Food boxes', make: scoop, stock: 'board', gsm: 300, board: 'kraft', fields: [['L', 'Width at rim', 60, 180], ['W', 'Depth at rim', 35, 100], ['H', 'Height', 50, 170]], def: { L: 105, W: 52, H: 105, flare: 6 }, opts: ['flare'], shop: 'french-fries-box' },
    { id: 'carrier', name: 'Cup carrier', group: 'Cups', make: carrier, stock: 'board', gsm: 400, board: 'kraft', fields: [['L', 'Length', 90, 300], ['W', 'Width', 80, 260], ['H', 'Height', 20, 120], ['cup', 'Cup hole', 45, 100]], def: { L: 210, W: 105, H: 55, cup: 74, cups: '2' }, opts: ['cups'], shop: 'cup-holder' },
    { id: 'lid', name: 'Paper lid', group: 'Cups', make: o => lathe({ ...o, kind: 'lid' }), stock: 'cup', gsm: 300, board: 'white', boards: ['white', 'kraft', 'pulpw'], fields: [['top', 'Diameter', 60, 200], ['H', 'Rim depth', 5, 25]], def: { top: 110, H: 10 }, opts: [], cone: 1, shop: 'paper-cup-lids' },
    { id: 'pouch', name: 'Food pouch', group: 'Bags', make: pouch, stock: 'thin', gsm: 50, board: 'white', boards: ['white', 'kraft'], fields: [['W', 'Width', 50, 1000], ['H', 'Height', 60, 1300]], def: { W: 135, H: 235 }, opts: [], cone: 1, shop: 'heat-sealable-bags' },
    { id: 'coffee', name: 'Stand-up pouch', group: 'Bags', make: pouch, stock: 'film', gsm: 120, board: 'clear', boards: ['clear', 'kraft'], fields: [['W', 'Width', 70, 350], ['H', 'Height', 100, 450], ['G', 'Bottom gusset', 30, 160]], def: { W: 160, H: 230, G: 90, gusset: true, zip: true, valve: true }, opts: ['zip', 'valve'], cone: 1 },
    { id: 'gift', name: 'Magnetic gift box', group: 'Retail and gift', make: o => PK.parts.lidbox({ ...o, mag: true }), stock: 'rigid', gsm: 1000, board: 'rigid', boards: ['rigid', 'kraft'], fields: [['L', 'Length', 80, 450], ['W', 'Width', 80, 400], ['H', 'Height', 30, 180]], def: { L: 254, W: 254, H: 102 }, opts: [], show: .85, shop: 'magnetic-boxes' },
    { id: 'tag', name: 'Gift tag', group: 'Labels and stickers', make: card, stock: 'tag', gsm: 300, board: 'kraft', boards: ['kraft', 'white'], fields: [['L', 'Width', 20, 200], ['H', 'Height', 20, 250]], def: { L: 45, H: 70, hole: true }, opts: ['hole', 'round'], cone: 1 },
    { id: 'label', name: 'Sticker and label', group: 'Labels and stickers', make: card, stock: 'tag', gsm: 90, board: 'white', boards: ['white', 'kraft'], fields: [['L', 'Width', 15, 300], ['H', 'Height', 15, 300]], def: { L: 50, H: 50, round: true }, opts: ['round'], cone: 1, shop: 'pre-printed-stickers' },
    { id: 'wrap', name: 'Wrapping paper', group: 'Labels and stickers', make: card, stock: 'thin', gsm: 40, board: 'white', boards: ['white', 'kraft'], fields: [['L', 'Width', 100, 1000], ['H', 'Height', 100, 1000]], def: { L: 254, H: 254 }, opts: [], cone: 1, shop: 'wrapping-paper' },
    { id: 'tape', name: 'Packing tape', group: 'Shipping', make: tape, stock: 'thin', gsm: 50, board: 'kraft', boards: ['kraft', 'white'], fields: [['W', 'Tape width', 24, 100], ['D', 'Roll diameter', 60, 160]], def: { W: 48, D: 110 }, opts: [], cone: 1, shop: 'packing-tapes' },
    { id: 'mailer', name: 'Mailer box', group: 'Shipping', make: mailer, stock: 'corr', gsm: 450, board: 'flute', boards: ['flute', 'whitef'], fields: [['L', 'Length', 90, 500], ['W', 'Width', 90, 450], ['H', 'Height', 25, 200]], def: { L: 102, W: 102, H: 38 }, opts: [], show: .87, shop: 'shipping-boxes' },
    { id: 'lockbox', name: 'Cake box, no glue', group: 'Food boxes', make: lockbox, stock: 'board', gsm: 350, board: 'white', fields: [['L', 'Length', 100, 500], ['W', 'Width', 100, 500], ['H', 'Height', 40, 200]], def: { L: 254, W: 254, H: 101.6 }, opts: ['window'], show: .84, shop: 'bakery-packaging' },
    { id: 'rsc', name: 'Shipping carton', group: 'Shipping', make: shipper, stock: 'corr', gsm: 450, board: 'flute', boards: ['flute', 'whitef'], fields: [['L', 'Length', 100, 800], ['W', 'Width', 80, 600], ['H', 'Height', 60, 800]], def: { L: 310, W: 230, H: 260 }, opts: [], bleed: 5, show: .9, shop: 'shipping-boxes' },
    { id: 'plate', name: 'Bagasse plate', group: 'Bagasse', make: o => lathe({ ...o, kind: 'plate' }), stock: 'pulp', gsm: 450, board: 'pulpw', boards: M, fields: [['top', 'Diameter', 100, 350], ['H', 'Depth', 8, 45]], def: { top: 229, H: 22 }, opts: [], cone: 1, shop: 'plates' },
    { id: 'round', name: 'Bagasse bowl', group: 'Bagasse', make: o => lathe({ ...o, kind: 'bowl' }), stock: 'pulp', gsm: 450, board: 'pulpw', boards: M, fields: [['top', 'Diameter', 50, 260], ['H', 'Height', 18, 120]], def: { top: 159, H: 70 }, opts: [], cone: 1, shop: 'bowls' },
    { id: 'meal', name: 'Meal tray', group: 'Bagasse', make: mealtray, stock: 'pulp', gsm: 450, board: 'pulpw', boards: M, fields: [['L', 'Length', 120, 400], ['W', 'Width', 100, 350], ['H', 'Depth', 15, 70]], def: { L: 292, W: 241, H: 38, comp: '5' }, opts: ['comp'], cone: 1, shop: 'bagasse-meal-tray' },
    { id: 'clam', name: 'Bagasse clamshell', group: 'Bagasse', make: mclam, stock: 'pulp', gsm: 450, board: 'pulpw', boards: M, fields: [['L', 'Length', 100, 300], ['W', 'Width', 100, 300], ['H', 'Closed height', 40, 120]], def: { L: 230, W: 230, H: 82 }, opts: [], cone: 1, show: .78, shop: 'clam-retired' }
  );
  const SHOP = { bag: 'paper-bags', cup: 'paper-cups', bowl: 'round-containers', burger: 'burger-boxes', tray: 'boat-tray', lidbox: 'bakery-packaging' };
  PK.PRODUCTS.forEach(p => { p.shop = p.shop || SHOP[p.id]; p.boards = p.boards || K; p.sizes = p.sizes || []; if (p.id === 'bowl') p.group = 'Bowls and containers'; if (p.id === 'burger') p.show = .8; if (p.id === 'lidbox') p.show = .87; });
  delete PK.PRODUCTS.find(p => p.id === 'clam').shop;
  root.PK = PK;
})(typeof window === 'undefined' ? globalThis : window);
