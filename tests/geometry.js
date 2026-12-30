/* Builds every preset plus random sizes. Fails if panels overlap, folded edges miss, or a preset cannot be made. */
const Clip = require('clipper-lib'); require('../engine.js');
let n = 0, bad = [];
for (const p of PK.PRODUCTS) {
  const st = PK.STOCK[p.stock].find(s => s[0] === p.gsm);
  const run = (o, preset) => {
    const m = PK.build(p, { ...p.def, ...o, gsm: st[0], t: st[1], basis: o.basis || 'crease' }, Clip); n++;
    if (preset ? !m.ok : !(m.checks[0].ok && m.checks[1].ok) && !m.problems.length) bad.push(p.id + ' ' + JSON.stringify(o));
  };
  run({}, true); p.sizes.forEach(s => run(s[1], true));
  for (let i = 0; i < 400; i++) {
    const o = { basis: ['inner', 'outer', 'crease'][i % 3] };
    p.fields.forEach(f => o[f[0]] = Math.round(f[2] + Math.random() * (f[3] - f[2])));
    if (p.opts.includes('flare')) o.flare = Math.round(Math.random() * 22);
    if (p.opts.includes('window')) o.window = Math.random() > .5;
    if (p.id === 'bag') { o.handle = ['none', 'rope', 'die', 'twist'][i % 4]; o.hem = i % 3 > 0; }
    run(o, false);
  }
}
console.log(n + ' builds, ' + bad.length + ' failed'); bad.slice(0, 10).forEach(b => console.log(b)); process.exit(bad.length ? 1 : 0);
