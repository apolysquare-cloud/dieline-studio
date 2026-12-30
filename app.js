{
  const $ = i => document.getElementById(i), { PRODUCTS, BOARD, STOCK, build, pathOf, polyPath, bez, dxf, n, D } = PK, Clip = window.ClipperLib;
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), KEY = 'dieline-studio-1', copy = o => JSON.parse(JSON.stringify(o)), uid = () => 'e' + Math.random().toString(36).slice(2, 8);
  const FONTS = { Sans: 'Figtree,Arial,sans-serif', Serif: 'Georgia,serif', Bold: '"Arial Black",Impact,sans-serif', Script: '"Segoe Script","Brush Script MT",cursive' };
  const SHEETS = [['20 × 30 in', 508, 762], ['23 × 36 in', 584, 914], ['25 × 36 in', 635, 914], ['28 × 40 in', 711, 1016]];
  const fresh = p => { const g = STOCK[p.stock].find(s => s[0] === p.gsm); return { spec: { ...p.def, gsm: g[0], t: g[1], basis: 'crease' }, board: p.board, flood: '', bleed: p.bleed || 3, els: [] }; };
  let S = { pid: 'bag', unit: 'mm', show: { dims: true, names: true, safe: false, fill: true }, items: {}, src: {}, tab: 'size', fmt: 'pdf', main: '3d' }, sel = null, model, img = {}, view = null, zoom = { k: 1, x: 0, y: 0 }, past = [], next = [], dlApi = null;
  PRODUCTS.forEach(p => S.items[p.id] = fresh(p));
  const prod = () => PRODUCTS.find(p => p.id === S.pid), it = () => S.items[S.pid], el = () => it().els.find(e => e.id === sel);
  const U = v => S.unit === 'in' ? +(v / 25.4).toFixed(3) : +(+v).toFixed(2), un = v => S.unit === 'in' ? v * 25.4 : +v;

  /* state, undo, storage */
  const light = () => JSON.stringify({ pid: S.pid, unit: S.unit, items: S.items });
  let last = light();
  const commit = () => { const s = light(); if (s === last) return; past.push(last); if (past.length > 80) past.shift(); next = []; last = s; save(); hist(); };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { try { localStorage.setItem(KEY, JSON.stringify({ ...S, src: {}, items: Object.fromEntries(Object.entries(S.items).map(([k, v]) => [k, { ...v, els: v.els.filter(e => e.text) }])) })); } catch (_) { } } };
  const hist = () => { $('undo').disabled = !past.length; $('redo').disabled = !next.length; };
  const travel = (a, b) => { if (!a.length) return; b.push(last); last = a.pop(); Object.assign(S, JSON.parse(last)); if (!el()) sel = null; save(); hist(); controls(); rebuild(); };
  $('undo').onclick = () => travel(past, next); $('redo').onclick = () => travel(next, past);
  addEventListener('keydown', e => { if ($('editor').hidden) return; const typing = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox'; if (typing) return; const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? travel(next, past) : travel(past, next); } else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); travel(next, past); } else if ((k === 'delete' || k === 'backspace') && el() && !$('editor').hidden) { e.preventDefault(); remove(); } });

  /* artwork images. text is drawn once to a bitmap so the flat, 3D and files all match */
  function picture(e) {
    const key = e.text != null ? 'T' + JSON.stringify([e.text, e.font, e.color]) : e.src;
    if (img[key]) return img[key];
    if (e.text != null) { const c = document.createElement('canvas'), g = c.getContext('2d'), f = `600 220px ${FONTS[e.font] || FONTS.Sans}`, L = (e.text || ' ').split('\n'); g.font = f; const w = Math.max(...L.map(l => g.measureText(l).width), 40); c.width = Math.min(8000, w + 40); c.height = L.length * 260 + 40; g.font = f; g.fillStyle = e.color; g.textAlign = 'center'; g.textBaseline = 'middle'; L.forEach((l, i) => g.fillText(l, c.width / 2, 20 + 260 * (i + .5))); return img[key] = { node: c, w: c.width, h: c.height, url: c.toDataURL(), ok: true }; }
    const o = img[key] = { node: new Image(), w: 1, h: 1, url: S.src[e.src] || '', ok: false }; if (!o.url) return o; o.node.onload = () => { o.ok = true; o.w = o.node.naturalWidth || 1000; o.h = o.node.naturalHeight || 1000; paint(); flat(); list(); checks(); }; o.node.src = o.url; return o;
  }
  const hOf = e => { const p = picture(e); return e.w * p.h / p.w; };
  const spots = e => { if (!e.pattern) return [[e.x, e.y]]; const s = Math.max(e.w, hOf(e)) * (e.gap || 1.5), [a, b, c, d] = model.full, o = [], nx = Math.min(40, Math.ceil((c - a) / s) + 1), ny = Math.min(40, Math.ceil((d - b) / s) + 1); const sx = a + ((e.x - a) % s + s) % s, sy = b + ((e.y - b) % s + s) % s; for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) o.push([sx + (i + (j & 1 ? .5 : 0)) * s, sy + j * s]); return o; };
  const base = () => it().flood || BOARD[it().board].color;
  function artCanvas(max, plain, dpi) {
    const [x0, y0, x1, y1] = model.full, w = x1 - x0, h = y1 - y0, k = Math.min(max / Math.max(w, h), dpi ? dpi / 25.4 : 1e9), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'), kx = c.width / w, ky = c.height / h;
    if (plain) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.beginPath(); model.bleedLine.forEach(p => p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] - x0) * kx, (y1 - q[1]) * ky))); g.clip(); }
    g.fillStyle = base(); g.fillRect(0, 0, c.width, c.height);
    if (!it().flood && ['kraft', 'pulp', 'flute'].includes(it().board) && !plain) { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 9000; i++) { g.fillStyle = r() > .5 ? 'rgba(255,235,200,.10)' : 'rgba(70,40,10,.09)'; const a = r() * c.width, b = r() * c.height; g.fillRect(a, b, 1 + r() * 7, 1); } }
    for (const e of it().els) { const p = picture(e); if (!p.ok) continue; const W = e.w * kx, H = hOf(e) * ky; for (const [x, y] of spots(e)) { g.save(); g.translate((x - x0) * kx, (y1 - y) * ky); g.rotate(-e.rot * D); g.drawImage(p.node, -W / 2, -H / 2, W, H); g.restore(); } }
    return c;
  }

  /* 3D */
  let painted = 0; const paint = () => { cancelAnimationFrame(painted); painted = requestAnimationFrame(() => { if (!view || !model) return; const c = artCanvas(2048); view.tex.image = c; view.tex.dispose(); view.tex.needsUpdate = true; view.draw(); }); };
  const solid = () => { if (view) view.set(model, artCanvas(2048), BOARD[it().board].inside); };

  /* flat sheet */
  const X = v => v, Y = v => -v;
  function flat() {
    const small = $('sheet').parentNode.id === 'stagebox', m = model, [x0, y0, x1, y1] = m.full, out = S.show.dims && !small && m.panels.length > 1, pad = Math.max(x1 - x0, y1 - y0) * (out ? .09 : .035) + 4, W = x1 - x0 + 2 * pad, H = y1 - y0 + 2 * pad, k = zoom.k, vb = [x0 - pad + W * (1 - 1 / k) / 2 + zoom.x, -y1 - pad + H * (1 - 1 / k) / 2 + zoom.y, W / k, H / k], box = $('sheet').getBoundingClientRect(), px = Math.max(vb[2] / Math.max(box.width, 1), vb[3] / Math.max(box.height, 1)), fs = 12.5 * px, ns = 'vector-effect="non-scaling-stroke" fill="none"';
    let s = `<svg viewBox="${vb.join(' ')}" role="img" aria-label="Flat keyline of the ${esc(prod().name.toLowerCase())}"><defs><clipPath id="cb"><path d="${polyPath(m.bleedLine, X, Y)}"/></clipPath><pattern id="ht" width="${6 * px}" height="${6 * px}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V${6 * px}" stroke="#0005" stroke-width="${px}"/></pattern></defs>`;
    s += `<g clip-path="url(#cb)"><path d="${polyPath(m.bleedLine, X, Y)}" fill="${S.show.fill === false ? '#fff' : base()}"/>`;
    for (const e of it().els) { const p = picture(e); if (!p.ok) continue; const h = hOf(e); s += `<g class="el" data-id="${e.id}">` + spots(e).map(([x, y]) => `<image href="${esc(p.url)}" x="${-e.w / 2}" y="${-h / 2}" width="${e.w}" height="${h}" preserveAspectRatio="none" transform="translate(${n(x)} ${n(-y)}) rotate(${n(-e.rot)})"/>`).join('') + '</g>'; }
    s += '</g><g pointer-events="none">';
    m.panels.filter(p => p.glue).forEach(p => s += `<path d="${polyPath([p.poly], X, Y)}" fill="url(#ht)"/>`);
    const hole = m.panels.flatMap(p => (p.holes || []).map(h => h.poly)); if (hole.length) s += `<path d="${polyPath(hole, X, Y)}" fill="var(--sheet)"/>`;
    s += `<path d="${polyPath(m.bleedLine, X, Y)}" ${ns} stroke="#1c9a4b" stroke-width="1.2"/><path d="${pathOf(m.folds, X, Y)}" ${ns} stroke="#e0392f" stroke-width="1.4" stroke-dasharray="6 4"/>${m.guides.length ? `<path d="${pathOf(m.guides, X, Y)}" ${ns} stroke="#6a655a" stroke-width="1" stroke-dasharray="2 4"/>` : ''}<path d="${pathOf(m.cuts, X, Y)}" ${ns} stroke="#2b50d6" stroke-width="1.6"/>`;
    if (S.show.safe) s += `<path d="${polyPath(m.safe, X, Y)}" ${ns} stroke="#8a2bd0" stroke-width="1" stroke-dasharray="3 3"/>`;
    const lab = (x, y, t, c, r) => { const w = t.length * fs * .56 + fs * .7; return `<g transform="translate(${n(x)} ${n(-y)})${r ? ' rotate(-90)' : ''}"><rect x="${-w / 2}" y="${-fs * .75}" width="${w}" height="${fs * 1.5}" rx="${fs * .3}" fill="#fffffff0"/><text text-anchor="middle" dy=".35em" font-size="${fs}" font-weight="600" fill="${c}">${esc(t)}</text></g>`; };
    if (S.show.names && !small) m.names.forEach(p => { const w = p.box[2] - p.box[0], h = p.box[3] - p.box[1], L = p.name.length * fs * .6 + fs; if (p.small && Math.max(w, h) < L * 1.1) return; if (w > L && h > fs * 2) s += lab(p.c[0], p.box[1] + h * .78, p.name, '#1d1b16'); else if (h > L && w > fs * 1.8) s += lab(p.c[0], p.box[1] + h * .7, p.name, '#1d1b16', 1); });
    if (S.show.names && !small && m.fan) { s += lab(0, (m.fan.r0 + (m.fan.r1 - m.fan.r0) * .82), 'Wall, front centre', '#1d1b16'); if (m.disc) s += lab(m.disc.c[0], m.disc.c[1], 'Base disc', '#1d1b16'); }
    if (S.show.names && !small) (m.labels || []).forEach(([x, y, t]) => s += lab(x, y, t, '#1d1b16'));
    /* main sizes sit outside the drawing with extension lines, stacked so they never cross */
    const lanes = { x: [], y: [] }, place = (ax, lo, hi) => { let i = 0; const L = lanes[ax]; while ((L[i] || []).some(([p, q]) => lo < q - .5 && hi > p + .5)) i++; (L[i] = L[i] || []).push([lo, hi]); return i; }, ext = (a, b) => `<path d="M${n(a[0])} ${n(-a[1])}L${n(b[0])} ${n(-b[1])}" ${ns} stroke="#8d8390" stroke-width=".8"/>`;
    if (S.show.dims && !small) m.dims.forEach(([a, b, t]) => {
      const hz = Math.abs(a[1] - b[1]) < .5, vt = Math.abs(a[0] - b[0]) < .5;
      if (out && (hz || vt) && !/^Hole/.test(t)) { const gap = 26 * px, off = 18 * px; if (hz) { const y = y0 - off - gap * place('x', Math.min(a[0], b[0]), Math.max(a[0], b[0])); s += ext(a, [a[0], y - 6 * px]) + ext(b, [b[0], y - 6 * px]); a = [a[0], y]; b = [b[0], y]; } else { const x = x0 - off - gap * place('y', Math.min(a[1], b[1]), Math.max(a[1], b[1])); s += ext(a, [x - 6 * px, a[1]]) + ext(b, [x - 6 * px, b[1]]); a = [x, a[1]]; b = [x, b[1]]; } } const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], z = 5 * px, hd = (p, q) => `M${n(p[0] + q * u[0] * z - u[1] * z * .6)} ${n(-(p[1] + q * u[1] * z + u[0] * z * .6))}L${n(p[0])} ${n(-p[1])}L${n(p[0] + q * u[0] * z + u[1] * z * .6)} ${n(-(p[1] + q * u[1] * z - u[0] * z * .6))}`; const nm = /\d/.test(t) ? t.replace(/([\d.]+)$/, v => U(v) + ' ' + S.unit) : t + ' ' + U(l) + ' ' + S.unit; s += `<path d="M${n(a[0])} ${n(-a[1])}L${n(b[0])} ${n(-b[1])}${hd(a, 1)}${hd(b, -1)}" ${ns} stroke="#1d1b16" stroke-width="1.1"/>` + lab((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, nm, '#1d1b16', Math.abs(u[1]) > .7 && l > 90 * px); });
    s += '</g>'; const e = el();
    if (e && picture(e).ok) { const h = hOf(e), r = 8 * px; s += `<g transform="translate(${n(e.x)} ${n(-e.y)}) rotate(${n(-e.rot)})"><rect x="${-e.w / 2}" y="${-h / 2}" width="${e.w}" height="${h}" ${ns} stroke="#2b50d6" stroke-width="1.5"/><path d="M0 ${-h / 2}V${-h / 2 - 3 * r}" ${ns} stroke="#2b50d6" stroke-width="1.5"/><circle data-h="rot" cy="${-h / 2 - 3 * r}" r="${r}" fill="#fff" stroke="#2b50d6" stroke-width="${2 * px}" style="cursor:grab"/>${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => `<rect data-h="size" x="${a * e.w / 2 - r}" y="${b * h / 2 - r}" width="${2 * r}" height="${2 * r}" rx="${2 * px}" fill="#fff" stroke="#2b50d6" stroke-width="${2 * px}" style="cursor:nwse-resize"/>`).join('')}</g>`; }
    $('sheet').innerHTML = s + '</svg>';
  }
  const at = ev => { const g = $('sheet').firstChild, p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(g.getScreenCTM().inverse()); return [p.x, -p.y]; };
  let drag = null;
  $('sheet').addEventListener('pointerdown', ev => {
    const h = ev.target.dataset.h, g = ev.target.closest('.el'), p = at(ev); $('sheet').setPointerCapture(ev.pointerId);
    if (h) drag = { h, e: el(), p }; else if (g) { sel = g.dataset.id; const e = el(); drag = { h: 'move', e, p, o: [e.x, e.y] }; list(); flat(); } else { drag = { h: 'pan', c: [ev.clientX, ev.clientY], o: [zoom.x, zoom.y], k: $('sheet').firstChild.getScreenCTM().a }; if (sel) { sel = null; list(); flat(); } }
  });
  $('sheet').addEventListener('pointermove', ev => {
    if (!drag) return; const { h, e } = drag; if (h === 'pan') { if (zoom.k > 1) { zoom.x = drag.o[0] - (ev.clientX - drag.c[0]) / drag.k; zoom.y = drag.o[1] - (ev.clientY - drag.c[1]) / drag.k; flat(); } return; }
    const p = at(ev);
    if (h === 'move') { let x = drag.o[0] + p[0] - drag.p[0], y = drag.o[1] + p[1] - drag.p[1]; const s = 6 / $('sheet').firstChild.getScreenCTM().a; for (const f of model.faces) { if (Math.abs(f.c[0] - x) < s && Math.abs(f.c[1] - y) < f.h / 2) x = f.c[0]; if (Math.abs(f.c[1] - y) < s && Math.abs(f.c[0] - x) < f.w / 2) y = f.c[1]; } e.x = x; e.y = y; }
    if (h === 'size') { const r = Math.hypot(p[0] - e.x, p[1] - e.y), q = picture(e); e.w = Math.max(3, 2 * r / Math.hypot(1, q.h / q.w)); }
    if (h === 'rot') { let a = Math.atan2(-(p[0] - e.x), p[1] - e.y) / D; for (const s of [-180, -90, 0, 90, 180]) if (Math.abs(a - s) < 4) a = s; e.rot = Math.round(a * 10) / 10; }
    flat(); paint();
  });
  const drop = () => { if (!drag) return; const m = drag.h !== 'pan'; drag = null; if (m) { commit(); edit(); checks(); } }; $('sheet').addEventListener('pointerup', drop); $('sheet').addEventListener('pointercancel', drop);
  $('sheet').addEventListener('wheel', ev => { if (!ev.ctrlKey && !ev.metaKey) return; ev.preventDefault(); setZoom(zoom.k * Math.exp(-ev.deltaY / 300)); }, { passive: false });
  const setZoom = k => { zoom.k = PK.clamp(k, 1, 12); if (zoom.k === 1) zoom.x = zoom.y = 0; flat(); }; $('zi').onclick = () => setZoom(zoom.k * 1.5); $('zo').onclick = () => setZoom(zoom.k / 1.5); $('zf').onclick = () => setZoom(1);

  /* model */
  const ups = ([, a, b]) => { const g = 2 * model.bleed, w = model.box[2] - model.box[0] + g, h = model.box[3] - model.box[1] + g; return Math.max(Math.floor(a / w) * Math.floor(b / h), Math.floor(a / h) * Math.floor(b / w)); };
  function rebuild() { const old = model; model = build(prod(), it().spec, Clip, it().bleed ?? 3); if (old && old.pid !== S.pid) zoom = { k: 1, x: 0, y: 0 }; model.pid = S.pid; $('name').textContent = title(); flat(); solid(); facts(); checks(); }
  function facts() {
    const m = model, w = m.box[2] - m.box[0], h = m.box[3] - m.box[1], best = SHEETS.map(s => [s[0], ups(s), ups(s) * m.area / (s[1] * s[2])]).sort((a, b) => b[2] - a[2])[0], c = prod().cone, vol = m.volume;
    const dp = S.unit === 'in' ? 2 : 0, list = [[`${+U(w).toFixed(dp)} × ${+U(h).toFixed(dp)} ${S.unit}`, m.formed ? 'Print area' : 'Flat size']]; if (!m.formed) list.push([m.weight < 1 ? m.weight.toFixed(2) + ' g' : m.weight.toFixed(1) + ' g', 'Weight each']); if (!m.noVolume) list.push([vol < 1 ? Math.round(vol * 1000) + ' ml' : vol.toFixed(2) + ' litres', c ? 'Holds, to the brim' : 'Inside volume']); if (!m.formed) list.push(best[1] ? [`${best[1]} per sheet`, `On ${best[0]}`] : ['Over 28 × 40 in', 'Needs a larger sheet']);
    $('formed').hidden = !m.formed; $('facts').innerHTML = list.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
  }
  const dpi = e => Math.round(picture(e).w / (e.w / 25.4));
  function checks() {
    const L = model.checks.map(c => ({ ok: c.ok, text: c.ok ? c.text : c.bad })); const im = it().els.filter(e => e.src && picture(e).ok && !/^data:image\/svg/.test(picture(e).url));
    if (im.length) { const lo = im.map(dpi).sort((a, b) => a - b)[0]; L.push({ ok: lo >= 200, text: lo >= 200 ? `Images are sharp enough (${lo} dpi)` : `An image may print blurry (${lo} dpi). Make it smaller or upload a larger file. You can still download.` }); }
    const bad = L.filter(c => !c.ok); $('state').className = bad.length ? 'n' : 'y'; $('state').textContent = bad.length ? bad[0].text : 'Ready to download'; $('fmt').querySelectorAll('[data-x=dxf]').forEach(b => b.hidden = !!model.formed); $('shop').hidden = !prod().shop; if (prod().shop) $('shop').href = 'https://www.packpe.com/collections/' + prod().shop; $('checks').innerHTML = (bad.length ? bad : [{ ok: 1, text: model.formed ? 'Your print area is ready to download.' : 'This pack folds correctly and is ready to download.' }]).map(c => `<li style="color:var(--${c.ok ? 'good' : 'bad'})"><svg viewBox="0 0 20 20" stroke="currentColor" aria-label="${c.ok ? 'Passed' : 'Problem'}"><path d="${c.ok ? 'M3 11l5 5L17 5' : 'M4 4l12 12M16 4L4 16'}"/></svg><span>${esc(c.text)}</span></li>`).join('');
  }

  /* controls */
  const press = (b, v) => `<button data-v="${esc(v)}" aria-pressed="${b}">`;
  const INKS = [['#1d1b16', 'Black'], ['#b3201a', 'Red'], ['#e8762c', 'Orange'], ['#f2b632', 'Yellow'], ['#1f6b45', 'Green'], ['#1f45a8', 'Blue'], ['#e8a9b8', 'Pink'], ['#efe6d2', 'Cream']];
  const strengths = p => STOCK[p.stock].map(([g, t], k) => [g, t, ['Light', 'Medium', 'Strong', 'Extra strong'][k], g === p.gsm ? ', usual for this pack' : '']).concat(p.stock === 'board' ? [[380, 1.6, 'Corrugated', ', E-flute']] : []);
  const OPT = { web: { label: 'Corner style', pick: [['full', 'Full web corners'], ['notch', 'Notched web corners']] }, close: { label: 'Top and bottom', pick: [['reverse', 'Reverse tuck'], ['straight', 'Straight tuck'], ['snap', 'Tuck top, snap-lock bottom'], ['auto', 'Tuck top, auto-lock bottom']] }, base: { label: 'Base style', pick: [['fold', 'Folded base, one piece'], ['slit', 'Slit base, four flaps']] }, handle: { label: 'Handle', pick: [['twist', 'Twisted paper'], ['flat', 'Flat paper'], ['rope', 'Rope through holes'], ['die', 'Punched grip'], ['none', 'No handle']] }, hem: { label: 'Fold the top edge in for strength' }, flare: { label: 'How far the walls lean out', max: 25 }, window: { label: 'Window cut-out' }, cups: { label: 'Cups to hold', pick: [['1', 'One'], ['2', 'Two'], ['4', 'Four']] }, comp: { label: 'Sections', pick: [['1', 'One'], ['3', 'Three'], ['4', 'Four'], ['5', 'Five'], ['8', 'Eight']] }, hole: { label: 'Hole for string' }, round: { label: 'Rounded shape' }, zip: { label: 'Show zip lock lines' }, valve: { label: 'Show valve position' } };
  const PART = { glue: ['Glue flap', 6, 60], hemD: ['Top fold-in', 15, 90], over: ['Base overlap', 4, 40], taperF: ['Front flap taper', 1, 30], taperG: ['Gusset flap taper', 1, 30], tuckD: ['Tuck flap', 8, 90], sideD: ['Side flap', 6, 120], lidD: ['Lid depth', 40, 420], chamD: ['Flap corner cut', 4, 120], slotFD: ['Slot flap', 30, 260], tongD: ['Lock tongue', 5, 60], stripD: ['Edge strip', 0, 10], slotD: ['Slot width', 2, 20], flapD: ['Flap length', 20, 320], curlD: ['Rim curl', 3, 16], footD: ['Base fold', 4, 16], lapD: ['Side overlap', 4, 25] };
  /* construction details: blank means the usual value, worked out from the size */
  function details() {
    const A = build(prod(), it().spec, Clip).auto || {}, keys = Object.keys(A); $('parts').hidden = !keys.length;
    $('partf').innerHTML = keys.map(k => `<label class="f">${PART[k][0]}, mm<input id="p-${k}" type="number" step=".5" min="${PART[k][1]}" max="${PART[k][2]}" placeholder="${+A[k].toFixed(1)}" value="${it().spec[k] ?? ''}"></label>`).join('');
    keys.forEach(k => $('p-' + k).onchange = e => { const v = parseFloat(e.target.value); if (v >= PART[k][1] && v <= PART[k][2]) it().spec[k] = v; else { delete it().spec[k]; e.target.value = ''; } rebuild(); commit(); });
  }
  let due = 0; const soon = () => { cancelAnimationFrame(due); due = requestAnimationFrame(rebuild); };
  const chips = () => $('sizes').innerHTML = prod().sizes.map(([nm, o], k) => press(Object.keys(o).every(q => o[q] === it().spec[q]), k) + esc(nm) + `<span>${prod().fields.map(f => U(o[f[0]])).join(' × ')}</span></button>`).join('');
  function controls() {
    const p = prod(), i = it(), sp = i.spec; $('unit').value = S.unit; document.querySelectorAll('#prods button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.pid));
    chips();
    $('dims').innerHTML = p.fields.map(f => `<div class="dim"><label for="d-${f[0]}">${f[1]}</label><input id="d-${f[0]}" type="number" inputmode="decimal" step="${S.unit === 'in' ? .01 : 1}" value="${U(sp[f[0]])}"><input type="range" id="r-${f[0]}" aria-label="${f[1]} slider" min="${f[2]}" max="${f[3]}" value="${sp[f[0]]}"></div>`).join(''); $('dimerr').textContent = '';
    p.fields.forEach(f => { const q = $('d-' + f[0]), z = $('r-' + f[0]); q.oninput = () => { const v = un(parseFloat(q.value)), ok = v >= f[2] - .01 && v <= f[3] + .01; $('dimerr').textContent = ok ? '' : `${f[1]} can be ${U(f[2])} to ${U(f[3])} ${S.unit}.`; if (ok) { sp[f[0]] = v; z.value = v; rebuild(); } }; q.onchange = () => { q.value = U(sp[f[0]]); $('dimerr').textContent = ''; commit(); chips(); }; z.oninput = () => { sp[f[0]] = +z.value; q.value = U(sp[f[0]]); $('dimerr').textContent = ''; soon(); }; z.onchange = () => { commit(); chips(); }; });
    { const b = $('sizes').querySelector('[aria-pressed=true]'); $('sizes').scrollTop = b ? b.offsetTop - $('sizes').offsetTop - 8 : 0; }
    $('basis').value = sp.basis;
    $('opts').innerHTML = p.opts.map(k => { const q = OPT[k]; return q.pick ? `<label class="f">${q.label}<select id="o-${k}">${q.pick.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>` : q.max ? `<label class="f">${q.label}<input type="range" id="o-${k}" min="0" max="${q.max}"><span class="sub" id="lean"></span></label>` : `<label class="chk"><input type="checkbox" id="o-${k}">${q.label}</label>`; }).join('');
    for (const k of p.opts) { const q = $('o-' + k); if (q.type === 'checkbox') q.checked = !!sp[k]; else q.value = sp[k]; const show = () => { if (k === 'flare') $('lean').textContent = sp.flare + '°'; }; show(); q.oninput = () => { sp[k] = q.type === 'checkbox' ? q.checked : q.type === 'range' ? +q.value : q.value; show(); soon(); }; q.onchange = () => { commit(); chips(); }; }
    details();
    $('boards').innerHTML = prod().boards.map(k => [k, BOARD[k]]).map(([k, b]) => `<button class="pick" data-v="${k}" aria-pressed="${i.board === k}"><i style="background:linear-gradient(120deg,${b.color} 55%,${b.inside} 55%)"></i><b>${b.name}</b></button>`).join('');
    $('gsms').innerHTML = strengths(p).map(([g, t, nm, d], k) => `<button class="pick" data-v="${g}" aria-pressed="${sp.gsm === g}"><u style="height:${3 + k * 3}px"></u><b>${nm}<span>${g} gsm${d}</span></b></button>`).join('');
    $('thick').value = sp.t; const cs = i.flood.toLowerCase(); $('sw').innerHTML = `<button class="plain" data-v="" aria-pressed="${!cs}">No colour</button>` + INKS.map(([c, nm]) => `<button data-v="${c}" aria-label="${nm}" title="${nm}" aria-pressed="${cs === c}" style="background:${c}"></button>`).join('') + `<label class="row sub" style="gap:6px"><input type="color" id="flood" value="${i.flood || '#ffffff'}">Any colour</label>`;
    $('flood').oninput = e => { it().flood = e.target.value; flat(); paint(); }; $('flood').onchange = () => { commit(); controls(); };
    $('bleed').value = i.bleed ?? 3; tabs(); list();
  }
  const STEPS = [['products', 'Product'], ['size', 'Size'], ['material', 'Material'], ['art', 'Artwork'], ['files', 'Download']];
  const tabs = () => { let k = STEPS.findIndex(q => q[0] === S.tab); if (k < 0) { k = 1; S.tab = 'size'; } document.querySelectorAll('[data-tab]').forEach(q => q.hidden = q.dataset.tab !== S.tab); document.querySelectorAll('#rail button').forEach(b => { b.setAttribute('aria-selected', b.dataset.v === S.tab); b.toggleAttribute('data-done', STEPS.findIndex(q => q[0] === b.dataset.v) < k); }); $('prev').hidden = !k; $('next').hidden = k === 4; $('next').textContent = k < 4 ? 'Next: ' + STEPS[k + 1][1] : ''; $('pane').scrollTop = 0; };
  const step = d => { S.tab = STEPS[STEPS.findIndex(q => q[0] === S.tab) + d][0]; tabs(); }; $('next').onclick = () => step(1); $('prev').onclick = () => step(-1);
  $('fmt').innerHTML = [['png', 'Picture for your customer', '3D view as a PNG, clear background'], ['pdf', 'Print file for your factory', 'PDF at real size, with your artwork'], ['video', 'Short video', '6 seconds, the pack folds and turns'], ['dxf', 'Die maker file', 'DXF with cut, fold and bleed lines'], ['svg', 'Designer file', 'SVG for Illustrator, in layers'], ['spec', 'Copy the details', 'Size, board and weight as text']].map(([k, a, c], i) => `<button class="dlr${i < 2 ? ' go' : ''}" data-x="${k}">${a}<span>${c}</span></button>`).join('');
  const pick = id => { S.pid = id; sel = null; controls(); rebuild(); commit(); try { history.replaceState(null, '', '#' + id); } catch (_) { } }, chip = (id, f) => $(id).onclick = e => { const b = e.target.closest('button'); if (b) f(b.dataset.v); };
  chip('prods', pick); chip('sizes', k => { Object.keys(PART).forEach(q => delete it().spec[q]); Object.assign(it().spec, prod().sizes[k][1]); controls(); rebuild(); commit(); }); chip('boards', k => { it().board = k; controls(); rebuild(); commit(); });
  $('unit').onchange = e => { S.unit = e.target.value; controls(); rebuild(); commit(); }; $('basis').onchange = e => { it().spec.basis = e.target.value; rebuild(); commit(); };
  chip('gsms', g => { const q = it().spec; q.gsm = +g; q.t = strengths(prod()).find(z => z[0] === +g)[1]; controls(); rebuild(); commit(); });
  $('thick').onchange = e => { const v = parseFloat(e.target.value); if (v >= .05 && v <= 4) it().spec.t = v; e.target.value = it().spec.t; rebuild(); commit(); };
  chip('sw', c => { it().flood = c; controls(); flat(); paint(); commit(); });
  chip('rail', k => { S.tab = k; tabs(); }); $('bleed').onchange = e => { const v = parseFloat(e.target.value); if (v >= 0 && v <= 15) it().bleed = v; e.target.value = it().bleed; rebuild(); commit(); };
  for (const k of ['dims', 'names', 'safe', 'fill']) $('s-' + k).onchange = e => { S.show[k] = e.target.checked; flat(); save(); };

  /* elements */
  const place = (e, f, full) => { const q = picture(e), a = q.w / q.h, k = full ? 1 : .55; e.x = f.c[0]; e.y = f.c[1]; e.rot = +f.rot.toFixed(2); e.w = Math.min(f.vw * k, f.vh * k * a); };
  function add(e) { e.id = uid(); e.name = e.name || ''; if (e.src) it().els = it().els.filter(q => !(q.id === 'e0' && q.text === 'Your brand')); it().els.push(e); sel = e.id; const go = () => { place(e, model.faces.find(f => prod().id === 'carrier' ? f.id === 'side2' : /^(front|lid|top)$/.test(f.id)) || model.faces[0]); list(); flat(); paint(); checks(); commit(); }; const p = picture(e); p.ok ? go() : p.node.addEventListener('load', go, { once: true }); }
  $('addtext').onclick = () => add({ text: 'Your brand', font: 'Sans', color: '#1d1b16', w: 60, x: 0, y: 0, rot: 0 });
  function remove() { it().els = it().els.filter(e => e.id !== sel); sel = null; list(); flat(); paint(); checks(); commit(); }
  function files(fs) { for (const f of fs) { if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type)) { $('dimerr').textContent = ''; $('drop').querySelector('.sub').textContent = f.name + ' is not a PNG, JPG, SVG or WebP. Export it as one of these first.'; continue; } const r = new FileReader(); r.onload = () => { const k = uid(), done = u => { S.src[k] = u; add({ src: k, name: f.name, w: 50, x: 0, y: 0, rot: 0 }); }; done(r.result); }; r.readAsDataURL(f); } $('file').value = ''; }
  $('file').onchange = e => files([...e.target.files]); for (const t of ['dragover', 'dragleave', 'drop']) $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.toggle('over', t === 'dragover'); if (t === 'drop') files([...e.dataTransfer.files]); });
  function list() { $('els').innerHTML = it().els.map(e => `<button data-v="${e.id}" class="${e.id === sel ? 'on' : ''}" aria-pressed="${e.id === sel}"><img alt="" src="${esc(picture(e).url)}"><span>${esc(e.text != null ? e.text.replace(/\n/g, ' ') : e.name || 'Image')}</span></button>`).join(''); edit(); }
  chip('els', id => { sel = sel === id ? null : id; list(); flat(); });
  function edit() {
    const e = el(), b = $('edit'); b.hidden = !e; if (!e) { b.innerHTML = ''; return; }
    b.innerHTML = (e.text != null ? `<label class="f">Text<input id="e-text" value="${esc(e.text)}"></label><div class="row"><label class="f grow">Style<select id="e-font">${Object.keys(FONTS).map(f => `<option${f === e.font ? ' selected' : ''}>${f}</option>`).join('')}</select></label><input type="color" id="e-color" aria-label="Text colour" value="${esc(e.color)}" style="align-self:end"></div>` : '') +
      `<p class="sub">Put it on</p><div class="chips" id="e-face">${model.faces.map((f, i) => `<button data-v="${i}" aria-pressed="${Math.hypot(f.c[0] - e.x, f.c[1] - e.y) < 1}">${esc(f.name)}</button>`).join('')}<button data-v="all">Whole sheet</button></div><label class="f">Size<input type="range" id="e-size" min="5" max="${Math.round(Math.max(...model.faces.map(f => f.vw)) * 1.2)}" value="${e.w}"></label>${model.faces.some(f => f.id === 'back') && !e.pattern ? '<button id="e-both">Add to the back too</button>' : ''}<label class="chk"><input type="checkbox" id="e-pat"${e.pattern ? ' checked' : ''}>Repeat as a pattern</label><p class="sub">To move it freely, drag it on the flat dieline.</p><details><summary>Exact size and angle</summary><div class="f2"><label class="f">Width, ${S.unit}<input id="e-w" type="number" step="any" value="${U(e.w)}"></label><label class="f">Turn, degrees<input id="e-rot" type="number" step="any" value="${+e.rot.toFixed(1)}"></label></div><button id="e-up">Bring to front</button></details><div class="row"><button id="e-dup" class="grow">Duplicate</button><button id="e-del" class="grow">Delete</button></div>`;
    const re = () => { flat(); paint(); }; if (e.text != null) { $('e-text').oninput = v => { const h = hOf(e) / 1; e.text = v.target.value; const p = picture(e); e.w = h * p.w / p.h; re(); }; $('e-text').onchange = () => { commit(); list(); }; $('e-font').onchange = v => { e.font = v.target.value; re(); list(); commit(); }; $('e-color').oninput = v => { e.color = v.target.value; re(); }; $('e-color').onchange = () => { commit(); list(); }; }
    $('e-size').oninput = v => { e.w = +v.target.value; re(); }; $('e-size').onchange = () => { commit(); edit(); checks(); }; if ($('e-both')) $('e-both').onclick = () => { const B = model.faces.find(f => f.id === 'back'), c = { ...copy(e), id: uid() }; place(c, B); c.w = e.w; it().els.push(c); re(); list(); commit(); }; $('e-face').onclick = v => { const b = v.target.closest('button'), x = b && b.dataset.v; if (!b) return; if (x === 'all') { const [a, c, d, f] = model.full; e.x = (a + d) / 2; e.y = (c + f) / 2; e.rot = 0; e.w = d - a; } else place(e, model.faces[+x]); re(); edit(); checks(); commit(); };
    $('e-w').onchange = v => { const w = un(parseFloat(v.target.value)); if (w >= 3 && w <= 3000) e.w = w; re(); edit(); checks(); commit(); }; $('e-rot').onchange = v => { const r = parseFloat(v.target.value); if (isFinite(r)) e.rot = r % 360; re(); edit(); commit(); };
    $('e-pat').onchange = v => { e.pattern = v.target.checked; if (e.pattern && e.w > 60) e.w = 40; re(); edit(); commit(); }; $('e-del').onclick = remove; $('e-dup').onclick = () => { const c = { ...copy(e), id: uid(), x: e.x + 10, y: e.y - 10 }; it().els.push(c); sel = c.id; list(); re(); commit(); }; $('e-up').onclick = () => { const L = it().els, i = L.indexOf(e); if (i < L.length - 1) { L.splice(i, 1); L.splice(i + 1, 0, e); } re(); list(); commit(); };
  }

  /* files */
  const title = () => `${prod().name} ${prod().fields.map(f => U(it().spec[f[0]])).join(' x ')} ${S.unit}`, fname = () => title().toLowerCase().replace(/ /g, '-').replace(/\./g, '_');
  const spec = () => { const s = it().spec, m = model; return [title(), 'Sizes given: ' + $('basis').selectedOptions[0].text.toLowerCase(), ...prod().fields.map(f => `${f[1]}: ${U(s[f[0]])} ${S.unit}`), `Material: ${BOARD[it().board].name}, ${s.gsm} gsm, ${s.t} mm`, `Blank: ${n(m.box[2] - m.box[0])} x ${n(m.box[3] - m.box[1])} mm plus ${m.bleed} mm bleed`, `Weight: ${m.weight.toFixed(1)} g each`, `Cutting rule: ${(m.cutLen / 1000).toFixed(2)} m, creasing rule: ${(m.foldLen / 1000).toFixed(2)} m`, ...SHEETS.map(q => `${q[0].replace('×', 'x')} sheet: ${ups(q)} up`), ...(m.notes || []).map(q => q.replace('Ø', 'dia'))].join('\n'); };
  function svgFile() {
    const [x0, y0, x1, y1] = model.full, fx = v => v - x0, fy = v => y1 - v, w = x1 - x0, h = y1 - y0, g = (id, d, c, x = '') => `<g id="${id}" fill="none" stroke="${c}" stroke-width="0.25"${x}><path d="${d}"/></g>\n`;
    const art = it().els.filter(e => picture(e).ok).map(e => { const H = hOf(e); return spots(e).map(([x, y]) => `<image href="${picture(e).url}" x="${n(-e.w / 2)}" y="${n(-H / 2)}" width="${n(e.w)}" height="${n(H)}" preserveAspectRatio="none" transform="translate(${n(fx(x))} ${n(fy(y))}) rotate(${n(-e.rot)})"/>`).join(''); }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}mm" height="${n(h)}mm" viewBox="0 0 ${n(w)} ${n(h)}"><title>${esc(title())}</title><clipPath id="c"><path d="${polyPath(model.bleedLine, fx, fy)}"/></clipPath>\n<g id="ARTWORK" clip-path="url(#c)">${it().flood ? `<path d="${polyPath(model.bleedLine, fx, fy)}" fill="${it().flood}"/>` : ''}${art}</g>\n` + g('BLEED', polyPath(model.bleedLine, fx, fy), '#1c9a4b') + g('CREASE', pathOf(model.folds, fx, fy), '#e2352b', ' stroke-dasharray="3 2"') + g('CUT', pathOf(model.cuts, fx, fy), '#1f45d8') + '</svg>';
  }
  function pdfFile() {
    const K = 72 / 25.4, mg = 15, ft = 26, [x0, y0, x1, y1] = model.full, w = Math.max(x1 - x0 + 2 * mg, 190), h = y1 - y0 + 2 * mg + ft, ox = mg - x0, oy = mg + ft - y0, q = v => n(v * K), P = a => q(a[0] + ox) + ' ' + q(a[1] + oy);
    const segs = L => L.map(s => s.c ? bez(s).map((b, i) => (i ? '' : P(b[0]) + ' m ') + P(b[1]) + ' ' + P(b[2]) + ' ' + P(b[3]) + ' c').join(' ') : P(s.a) + ' m ' + P(s.b) + ' l').join('\n') + ' S\n', poly = L => L.map(p => p.map((a, i) => P(a) + (i ? ' l' : ' m')).join(' ') + ' h').join('\n') + ' S\n';
    const line = '0.7 w\n0.11 0.6 0.29 RG [] 0 d\n' + poly(model.bleedLine) + '0.89 0.21 0.17 RG [8 5] 0 d\n' + segs(model.folds) + '[] 0 d 0.12 0.27 0.85 RG\n' + segs(model.cuts);
    const tx = (x, y, z, s) => `BT /F1 ${z} Tf ${q(x)} ${q(y)} Td (${s.replace(/[^\x20-\x7e]/g, '').replace(/[\\()]/g, '\\$&')}) Tj ET\n`, s = it().spec;
    const foot = p => '0 g 0 G\n' + tx(mg, 27, 12, title()) + tx(mg, 21, 9, `${BOARD[it().board].name}, ${s.gsm} gsm, ${s.t} mm. Blank ${n(model.box[2] - model.box[0])} x ${n(model.box[3] - model.box[1])} mm. ${p}`) + tx(mg, 15.5, 9, 'Blue cut, red crease, green bleed. Print at 100%.') + `0.8 w ${q(mg)} ${q(9)} m ${q(mg + 100)} ${q(9)} l ${q(mg)} ${q(7)} m ${q(mg)} ${q(11)} l ${q(mg + 100)} ${q(7)} m ${q(mg + 100)} ${q(11)} l S\n` + tx(mg + 103, 7.8, 9, 'This bar is 100 mm');
    const c = artCanvas(5000, true, 300), j = atob(c.toDataURL('image/jpeg', .93).split(',')[1]), enc = new TextEncoder(), parts = [], off = []; let len = 0; const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (i, d, st) => { off[i] = len; put(`${i} 0 obj\n${d}\n`); if (st != null) { put('stream\n'); put(st); put('\nendstream\n'); } put('endobj\n'); }, jb = Uint8Array.from(j, z => z.charCodeAt(0));
    const p1 = line + foot('Keyline, page 1 of 2.'), p2 = `q ${q(x1 - x0)} 0 0 ${q(y1 - y0)} ${q(x0 + ox)} ${q(y0 + oy)} cm /A Do Q\n` + line + foot('Artwork proof, page 2 of 2.'), pg = k => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${q(w)} ${q(h)}] /Contents ${k} 0 R /Resources << /Font << /F1 7 0 R >> /XObject << /A 8 0 R >> >> >>`;
    put('%' + 'PDF-1.4\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>'); obj(3, pg(5)); obj(4, pg(6)); obj(5, `<< /Length ${p1.length} >>`, p1); obj(6, `<< /Length ${p2.length} >>`, p2); obj(7, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'); obj(8, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jb.length} >>`, jb);
    const xr = len; put('xref\n0 9\n0000000000 65535 f \n' + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size 9 /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF\n`); return new Blob(parts, { type: 'application/pdf' });
  }
  function zip(name, text) {
    const e = new TextEncoder(), d = e.encode(text), f = e.encode(name); let c = -1; for (const b of d) { c ^= b; for (let i = 0; i < 8; i++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } c = ~c >>> 0;
    const u = (...a) => { const o = []; for (const [v, k] of a) for (let i = 0; i < k; i++) o.push(v >>> 8 * i & 255); return new Uint8Array(o); }, mid = [[20, 2], [0, 2], [0, 2], [0, 2], [0x21, 2], [c, 4], [d.length, 4], [d.length, 4], [f.length, 2], [0, 2]], L = 30 + f.length + d.length;
    return new Blob([u([0x04034b50, 4], ...mid), f, d, u([0x02014b50, 4], [20, 2], ...mid, [0, 2], [0, 2], [0, 2], [0, 4], [0, 4]), f, u([0x06054b50, 4], [0, 2], [0, 2], [1, 2], [1, 2], [46 + f.length, 4], [L, 4], [0, 2])], { type: 'application/zip' });
  }
  const make = { pdf: () => [fname() + '.pdf', pdfFile()], svg: () => [fname() + '.svg', new Blob([svgFile()], { type: 'image/svg+xml' })], dxf: () => [fname() + '-dxf.zip', zip(fname() + '.dxf', dxf(model))], png: () => { const u = view.shot(2400, 1800), b = atob(u.split(',')[1]); view.draw(); return [fname() + '-3d.png', new Blob([Uint8Array.from(b, c => c.charCodeAt(0))], { type: 'image/png' })]; } };
  window.studioFiles = make;
  /* video: records the live 3D view while it folds and turns */
  async function video() {
    const c = $('gl'), ty = ['video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)); if (!ty || !c.captureStream) throw { message: 'This browser cannot record video.' };
    const T = THREE, big = $('view').classList.contains('big'), y = view.yaw, p = view.pad; view.scene.background = new T.Color(getComputedStyle($('view')).backgroundColor); view.pad = 0; view.r.setPixelRatio(1); view.r.setSize(1280, 960, false); view.w = 1280; view.h = 960; view.lock = [1280, 960];
    const st = c.captureStream(30), rec = new MediaRecorder(st, { mimeType: ty, videoBitsPerSecond: 8e6 }), out = []; rec.ondataavailable = e => e.data.size && out.push(e.data); const done = new Promise(r => rec.onstop = r); rec.start(); const s0 = performance.now();
    await new Promise(r => { const f = () => { const t = (performance.now() - s0) / 1000; view.yaw = -.6 + Math.max(0, t - 3) * 2.0944; setT(Math.min(1, t / 3)); t < 6 ? requestAnimationFrame(f) : r(); }; f(); });
    rec.stop(); await done; view.scene.background = null; view.lock = null; view.w = 0; view.yaw = y; view.pad = p; setT(1); return [fname() + (ty.includes('mp4') ? '.mp4' : '.webm'), new Blob(out, { type: ty.split(';')[0] })];
  }
  $('fmt').onclick = e => { const b = e.target.closest('button'); if (b) { S.fmt = b.dataset.x; $('msg').textContent = ''; download(); } };
  async function download() {
    const k = S.fmt, say = t => $('msg').textContent = t;
    if (k === 'spec') { try { await navigator.clipboard.writeText(spec()); say('Spec copied.'); } catch (_) { say(spec()); } return; }
    if (!model.ok) return say('This size cannot be made yet. Go back to Size and fix the note in red.');
    if ((k === 'png' || k === 'video') && !view) return say('This needs the 3D view, which this browser cannot show.');
    const lock = v => $('fmt').querySelectorAll('button').forEach(b => b.disabled = v); lock(true);
    try {
      if (k === 'video') say('Recording, about 6 seconds.'); const [filename, data] = k === 'video' ? await video() : make[k]();
      if (window.claude && window.claude.use) { if (!dlApi) dlApi = await window.claude.use('downloads'); if (!dlApi) say('Downloads are not available in this view. Open the page on claude.ai while signed in.'); else { await dlApi.save({ filename, data }); say('Saved ' + filename); } }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); say('Saved ' + filename); }
    } catch (x) { say(x && x.code === 'declined' ? 'Download cancelled.' : 'That file could not be saved. ' + (x && x.message || '')); }
    lock(false);
  }
  $('dl').onclick = () => { S.tab = 'files'; tabs(); };
  const fit = () => { if (!view) return; const big = S.main !== 'flat', wide = big && innerWidth >= 1000, w = q => wide ? $(q).offsetWidth + 24 : 0; view.pad = big ? .12 : .16; view.inset = [w('ctl'), w('side'), big ? document.querySelector('.tools').offsetHeight + 24 : 0, big ? 92 : 50]; };
  function main(v) { S.main = v; const big = v === '3d'; (big ? $('mainbox') : $('stagebox')).append($('view')); (big ? $('stagebox') : $('mainbox')).append($('sheet')); $('swapt').textContent = big ? 'Flat dieline' : '3D pack'; $('flatkit').hidden = big; $('cams').hidden = !big; $('seg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); fit(); if (model) { flat(); if (view) view.draw(); } }
  chip('seg', v => { main(v); save(); }); $('swap').onclick = () => { main(S.main === '3d' ? 'flat' : '3d'); save(); };
  $('reset').onclick = () => { S.items[S.pid] = fresh(prod()); sel = null; controls(); rebuild(); commit(); };
  $('vbg').oninput = e => $('view').style.setProperty('--vbg', e.target.value);

  /* start */
  /* catalogue: every card is a real, buildable design */
  const CARDS = CATALOG;
  let group = 'All'; const GROUPS = ['All', ...new Set(PRODUCTS.map(p => p.group))], WORDS = { tabbox: 'noodle rice biryani takeaway snack hook leakproof ktab ksb', bag: 'carry shopping takeaway paper kraft grocery', cup: 'coffee tea hot drink paper', dwrap: 'coffee tea cup jacket fan ripple', csleeve: 'coffee jacket wrap', bowl: 'soup salad container round', burger: 'clamshell', lockbox: 'cake pastry bakery lock corner glueless window', lidbox: 'sweet mithai pastry bakery', tray: 'fries snack', rsc: 'carton corrugated courier rsc slotted 0201 master ecommerce', carton: 'tuck end box kathi roll corrugated', sleeve: 'wrap belly band', square: 'rectangle curry kraft', lunch: 'meal takeaway', noodle: 'wok chinese', pizza: 'corrugated', wedge: 'triangle', fries: 'chips scoop', carrier: 'coffee holder', lid: 'cover', pouch: 'heat seal envelope', coffee: 'zip valve stand up', gift: 'luxury rigid hamper', tag: 'label', label: 'sticker thermal vinyl', wrap: 'burger wrap butter paper', tape: 'bopp', mailer: 'shipping corrugated ecommerce', plate: 'moulded sugarcane', round: 'moulded sugarcane serving', meal: 'moulded compartment thali', clam: 'moulded burger takeaway' };
  $('groups').innerHTML = GROUPS.map(g => press(g === 'All', g) + g + `<span>${g === 'All' ? CARDS.length : CARDS.filter(c => c.group === g).length}</span></button>`).join('');
  $('cards').innerHTML = CARDS.map((c, i) => `<button class="card" data-v="${i}"><div><svg></svg><img alt="" hidden></div><b>${esc(c.name)}</b><span>${PRODUCTS.find(p => p.id === c.pid).fields.map(f => +(+c.o[f[0]]).toFixed(1)).join(' × ')} mm${c.typ ? ', typical' : ''}</span></button>`).join('');
  const filter = () => { const w = $('q').value.toLowerCase().split(/\s+/).filter(Boolean); let k = 0; [...$('cards').children].forEach((b, i) => { const c = CARDS[i], t = (c.name + ' ' + c.group + ' ' + WORDS[c.pid]).toLowerCase(), ok = (group === 'All' || c.group === group) && w.every(x => t.includes(x)); b.hidden = !ok; k += ok; }); $('count').textContent = k ? k + (k === 1 ? ' template' : ' templates') : 'Nothing matches. Try bag, cup, bowl, cake or tray.'; $('groups').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === group)); };
  $('q').oninput = filter; chip('groups', g => { group = g; filter(); });
  $('prods').innerHTML = [...new Set(PRODUCTS.map(p => p.group))].map(g => `<h4>${g}</h4>` + PRODUCTS.filter(p => p.group === g).map(p => `<button data-v="${p.id}"><img alt="" data-t="${p.id}">${p.name}</button>`).join('')).join('');
  const specOf = c => { const f = fresh(PRODUCTS.find(p => p.id === c.pid)); f.spec = { ...f.spec, ...c.o }; f.board = c.board; f.flood = c.flood; return f; };
  chip('cards', i => { const c = CARDS[i], f = specOf(c); f.els = S.items[c.pid].els; S.items[c.pid] = f; S.tab = 'size'; open(c.pid); });
  function thumbs() {
    let v = null; try { v = new PackView(document.createElement('canvas'), 7, 512); } catch (_) { }
    if (v) ['cup', 'bag', 'burger'].forEach(id => { const p = PRODUCTS.find(q => q.id === id), f = fresh(p), k = document.createElement('canvas'), g = k.getContext('2d'); if (id === 'cup') f.board = 'white'; k.width = k.height = 4; g.fillStyle = BOARD[f.board].color; g.fillRect(0, 0, 4, 4); v.t = id === 'burger' ? .84 : 1; v.set(build(p, f.spec, Clip), k, BOARD[f.board].inside); v.yaw = -.6; v.pitch = .3; const im = new Image(); im.alt = ''; im.src = v.shot(560, 640); $('pics').append(im); });
    const pic = (p, f, m) => { const k = document.createElement('canvas'); k.width = k.height = 4; const g = k.getContext('2d'); g.fillStyle = f.flood || BOARD[f.board].color; g.fillRect(0, 0, 4, 4); v.t = p.show || 1; v.set(m, k, BOARD[f.board].inside); v.yaw = m.flatOnly ? -.45 : -.6; v.pitch = m.stand === 'lie' && m.surf ? .75 : p.cone ? .3 : .42; v.zoom = .9; const u = v.shot(320, 340); v.zoom = 1; return u; };
    const draw = i => { const c = CARDS[i], f = specOf(c), p = PRODUCTS.find(q => q.id === c.pid), m = build(p, f.spec, Clip), b = $('cards').children[i], [x0, y0, x1, y1] = m.box, pd = (x1 - x0) * .02;
      b.querySelector('svg').outerHTML = `<svg viewBox="${x0 - pd} ${-y1 - pd} ${x1 - x0 + 2 * pd} ${y1 - y0 + 2 * pd}" aria-hidden="true"><path stroke="var(--fold)" d="${pathOf(m.folds, X, Y)}"/><path stroke="var(--cut)" d="${pathOf(m.cuts, X, Y)}"/></svg>`;
      if (v) { const q = b.querySelector('img'); q.src = pic(p, f, m); q.hidden = false; } };
    /* pictures are drawn one at a time, and only for cards near the screen */
    const queue = []; let busy = 0; const pump = () => { const j = queue.shift(); if (!j) { busy = 0; return; } busy = 1; j(); setTimeout(pump, 0); }, ask = j => { queue.push(j); if (!busy) pump(); };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); ask(() => draw(+e.target.dataset.v)); } }), { rootMargin: '500px' }); [...$('cards').children].forEach(b => io.observe(b));
    if (v) PRODUCTS.forEach(p => ask(() => { const f = fresh(p), c = CARDS.find(q => q.pid === p.id); if (c) f.flood = c.flood; const u = pic(p, f, build(p, f.spec, Clip)); document.querySelectorAll(`[data-t=${p.id}]`).forEach(z => z.src = u); }));
  }
  function open(pid) {
    S.pid = pid; sel = null; $('home').hidden = true; $('editor').hidden = false; scrollTo(0, 0);
    if (!view && $('wait')) { try { view = new PackView($('gl')); $('wait').remove(); fit(); } catch (e) { $('wait').textContent = 'This browser cannot show 3D. The keyline and files still work.'; } }
    main(S.main === 'flat' ? 'flat' : '3d'); controls(); rebuild(); commit(); if (location.hash !== '#' + pid) try { history.pushState(null, '', '#' + pid); } catch (_) { }
  }
  const home = () => { $('editor').hidden = true; $('home').hidden = false; if (location.hash) try { history.pushState(null, '', location.pathname + location.search); } catch (_) { } };
  $('home-b').onclick = home; $('cont').onclick = () => open(S.pid);
  const route = () => { const h = location.hash.slice(1); if (PRODUCTS.some(p => p.id === h)) { if ($('editor').hidden || S.pid !== h) open(h); } else if (!$('editor').hidden) home(); };
  addEventListener('popstate', route); addEventListener('hashchange', route);
  function start(d) {
    let o = d && d.S; try { o = o || JSON.parse(localStorage.getItem(KEY)); } catch (_) { }
    /* products redrawn from factory keylines measure differently, so sizes saved by an older version start again; artwork is kept */
    if (o && o.items && o.v !== 8) { for (const k of ['bag', 'lunch', 'tray', 'burger', 'cup', 'bowl', 'csleeve', 'dwrap', 'pizza']) { const p = PRODUCTS.find(p => p.id === k), old = o.items[k]; if (p && old) o.items[k] = { ...fresh(p), els: old.els || [], flood: old.flood || '', board: p.boards.includes(old.board) ? old.board : p.board }; } }
    if (o) o.v = 8; S.v = 8;
    if (o && o.items) { S = { ...S, ...o, items: { ...S.items, ...o.items }, src: o.src || {} }; if (!prod()) S.pid = 'bag'; } else { S.items.bag.els.push({ id: 'e0', text: 'Your brand', font: 'Sans', color: '#1d1b16', w: 130, x: 125, y: 105, rot: 0 }); $('cont').hidden = true; }
    for (const k of ['dims', 'names', 'safe', 'fill']) $('s-' + k).checked = S.show[k] !== false; last = light(); hist(); filter();
    const ro = new ResizeObserver(() => { if (!model || $('editor').hidden) return; flat(); fit(); if (view) view.draw(); }); ro.observe($('sheet')); ro.observe($('view'));
    if (d && d.open) open(S.pid); else route(); setTimeout(thumbs, 30);
    document.fonts && document.fonts.ready.then(() => { for (const k in img) if (k[0] === 'T') delete img[k]; if (model) { flat(); paint(); list(); } });
  }
  const gl = $('gl'); let g0 = null; const pts = new Map(); gl.addEventListener('pointerdown', e => { gl.setPointerCapture(e.pointerId); $('hint').hidden = true; pts.set(e.pointerId, [e.clientX, e.clientY]); });
  gl.addEventListener('pointermove', e => { if (!pts.has(e.pointerId) || !view) return; const p = pts.get(e.pointerId); if (pts.size === 1) { view.yaw -= (e.clientX - p[0]) * .008; view.pitch = PK.clamp(view.pitch + (e.clientY - p[1]) * .008, -1.4, 1.5); } pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (g0) view.zoom = PK.clamp(view.zoom * d / g0, .5, 5); g0 = d; } view.draw(); }); for (const t of ['pointerup', 'pointercancel']) gl.addEventListener(t, e => { pts.delete(e.pointerId); g0 = null; });
  gl.addEventListener('wheel', e => { if (!view) return; e.preventDefault(); view.zoom = PK.clamp(view.zoom * Math.exp(-e.deltaY / 600), .5, 5); view.draw(); }, { passive: false });
  $('cams').onclick = e => { const b = e.target.closest('button'); if (b && view) view.look(b.dataset.c); };
  let run = 0; const setT = t => { $('fold').value = t * 1000; $('play').textContent = t > .5 ? 'Unfold' : 'Fold'; view && view.fold(t); }; $('fold').oninput = e => { cancelAnimationFrame(run); setT(e.target.value / 1000); };
  $('play').onclick = () => { if (!view) return; cancelAnimationFrame(run); const a = view.t, b = a > .5 ? 0 : 1; if (matchMedia('(prefers-reduced-motion:reduce)').matches) return setT(b); let s; const f = t => { s = s || t; const k = Math.min(1, (t - s) / 2600); setT(a + (b - a) * k); if (k < 1) run = requestAnimationFrame(f); }; run = requestAnimationFrame(f); }; 
  const h = window.claude && window.claude.hot; if (h && h.snapshot) h.snapshot(() => ({ S, open: !$('editor').hidden })); if (h && h.ready) h.ready(start); else start(h && h.data);
  window.studio = { get S() { return S; }, get model() { return model; }, get view() { return view; }, pick, open, setT, add };
}
