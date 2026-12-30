/* Builds every preset plus random sizes. Fails if panels overlap, folded edges miss, or a preset cannot be made. */
const Clip = require('clipper-lib'); require('../engine.js'); require('../shapes.js'); require('../catalog.js');
let n = 0, bad = [];
for (const p of PK.PRODUCTS) {
  const st = PK.STOCK[p.stock].find(s => s[0] === p.gsm);
  const run = (o, preset) => {
    const m = PK.build(p, { ...p.def, ...o, gsm: st[0], t: st[1], basis: o.basis || 'crease' }, Clip); n++;
    if (preset ? !m.ok : !(m.checks[0].ok && m.checks[1].ok) && !m.problems.length) bad.push(p.id + ' ' + JSON.stringify(o));
  };
  run({}, true); CATALOG.filter(c => c.pid === p.id).forEach(c => run(c.o, true));
  for (let i = 0; i < 400; i++) {
    const o = { basis: ['inner', 'outer', 'crease'][i % 3] };
    p.fields.forEach(f => o[f[0]] = Math.round(f[2] + Math.random() * (f[3] - f[2])));
    if (p.opts.includes('flare')) o.flare = Math.round(Math.random() * 22);
    if (p.opts.includes('window')) o.window = Math.random() > .5;
    if (p.opts.includes('cups')) o.cups = '124'[i % 3]; if (p.opts.includes('comp')) o.comp = '1 3 4 5 8'.split(' ')[i % 5];
    if (p.id === 'lunch') o.web = i % 2 ? 'full' : 'notch'; if (p.id === 'tray') { o.RL = o.L + 6 + Math.random() * 60; o.RW = o.W + 6 + Math.random() * 50; }
    if (p.id === 'carton') o.close = ['reverse', 'straight', 'snap', 'auto'][i % 4];
    if (p.id === 'bag') { o.handle = ['none', 'rope', 'die', 'twist', 'flat'][i % 5]; o.hem = i % 3 > 0; o.base = i % 2 ? 'slit' : 'fold'; }
    run(o, false);
  }
}
/* joined edges must stay joined at every stage of the fold, not only when shut */
for (const p of PK.PRODUCTS) { const st = PK.STOCK[p.stock].find(s => s[0] === p.gsm), m = PK.build(p, { ...p.def, gsm: st[0], t: st[1], basis: 'crease' }, Clip); for (const t of [.15, .4, .7, .9]) { const M = PK.pose(m, t); for (const [a, x, b, y, live] of m.mates) if (live) { const g = PK.dist(PK.apply(M[a], x), PK.apply(M[b], y)); if (g > .05) bad.push(p.id + ' opens ' + g.toFixed(2) + ' mm at ' + t); } } }
console.log(CATALOG.length + ' templates'); console.log(n + ' builds, ' + bad.length + ' failed'); bad.slice(0, 10).forEach(b => console.log(b)); process.exit(bad.length ? 1 : 0);
