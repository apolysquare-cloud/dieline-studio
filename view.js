/* 3D view: takes the engine's model and folds the very same panels. Nothing here is modelled separately. */
{
  const T = window.THREE, { STAND, pose, conePoint, stage } = PK;
  class View {
    constructor(canvas, soft = 9, map = 768) {
      this.r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true }); this.r.outputEncoding = T.sRGBEncoding; this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
      this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, 1, 20000); this.yaw = -.6; this.pitch = .42; this.zoom = 1; this.t = 1;
      this.scene.add(new T.HemisphereLight(0xffffff, 0xd9cfb8, .72)); /* several dim suns spread over an arc give a soft studio shadow; maps are redrawn only when the pack moves */
      this.suns = Array.from({ length: soft }, () => { const l = new T.DirectionalLight(0xffffff, .62 / soft); l.castShadow = true; l.shadow.mapSize.set(map, map); l.shadow.radius = 7; this.scene.add(l, l.target); return l; }); this.r.shadowMap.autoUpdate = false;
      this.fill = new T.DirectionalLight(0xffffff, .16); this.scene.add(this.fill);
      this.floor = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: .2 })); this.floor.material.onBeforeCompile = h => { h.fragmentShader = h.fragmentShader.replace('#include <shadowmask_pars_fragment>', T.ShaderChunk.shadowmask_pars_fragment.replace('float shadow = 1.0;', 'float shadow = 0.0;').replace(/shadow \*=/g, 'shadow +=').replace('return shadow;', 'return shadow / float( NUM_DIR_LIGHT_SHADOWS );')); }; this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
      this.root = new T.Group(); this.scene.add(this.root); this.tex = null;
    }
    set(model, art, inside) {
      this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); this.root.clear(); this.m = model; this.parts = [];
      if (this.tex) this.tex.dispose(); this.tex = new T.CanvasTexture(art); this.tex.encoding = T.sRGBEncoding; this.tex.anisotropy = 8;
      const out = new T.MeshStandardMaterial({ map: this.tex, roughness: .82, side: T.FrontSide, shadowSide: T.DoubleSide }), inn = new T.MeshStandardMaterial({ color: inside, roughness: .95, side: T.BackSide, shadowSide: T.DoubleSide });
      const line = new T.LineBasicMaterial({ color: 0x3a2c18, transparent: true, opacity: .16 }), [x0, y0, x1, y1] = model.full, uv = (x, y) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)];
      const both = g => { const a = new T.Mesh(g, out), b = new T.Mesh(g, inn); a.castShadow = true; a.receiveShadow = b.receiveShadow = true; const G = new T.Group(); G.add(a, b); return G; };
      for (const p of model.panels) {
        const v = q => new T.Vector2(q[0], q[1]), sh = new T.Shape(p.poly.map(v)); for (const h of p.holes || []) sh.holes.push(new T.Path(h.poly.map(v)));
        const g = new T.ShapeGeometry(sh), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, ...uv(P.getX(i), P.getY(i)));
        const G = new T.Group(); G.matrixAutoUpdate = false; const inner = both(g); inner.position.z = (p.flip ? .35 : -.35) * (p.layer || 0); G.add(inner);
        if (!p.layer) for (const c of [p.poly, ...(p.holes || []).map(h => h.poly)]) inner.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(c.map(v)), line));
        this.root.add(G); this.parts.push([p.id, G]);
      }
      this.handles = []; this.surf = null;
      if (model.surf) {
        const { pts, nx, ny } = model.surf, g = new T.BufferGeometry(), U = [], ix = [], w = nx + 1; for (const p of pts) U.push(...uv(p[0], p[1])); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * w + i; ix.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(pts.length * 3), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(ix); const G = both(g); G.children.forEach(c => c.frustumCulled = false); this.root.add(G); this.surf = g;
      }
      if (model.handle && model.handle.kind === 'flat') for (const id of ['front', 'back']) {
        const h = model.handle, s = h.span / 2, c = h.cx[id], b = 7, r = h.rise * .8, q = new T.Shape(), arc = (R, y0, rev) => { const a = []; for (let i = 0; i <= 24; i++) { const f = Math.PI * i / 24, k = Math.sign(Math.cos(f)) * Math.abs(Math.cos(f)) ** .6; a.push([c - R * k, y0 + (r - (s - R > 0 ? s - R : 0)) * Math.sin(f) ** .7]); } return rev ? a.reverse() : a; };
        const o = [[c - s - b, h.y], ...arc(s + b, h.H, 0).map(p => [p[0], p[1] + (p[1] > h.H + 1 ? b * 1.6 : 0)]), [c + s + b, h.y], [c + s - b, h.y], ...arc(s - b, h.H, 1), [c - s + b, h.y]]; o.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
        const k = new T.Mesh(new T.ShapeGeometry(q), new T.MeshStandardMaterial({ color: inside, roughness: .95, side: T.DoubleSide })); k.position.z = -1.4; k.castShadow = true; this.parts.find(z => z[0] === id)[1].add(k); this.handles.push(k);
      } else if (model.handle) for (const id of ['front', 'back']) {
        const h = model.handle, s = h.span / 2, c = h.cx[id], pts = [[-s, h.y, -3.2], [-s, h.H, -3.4], [-s * .97, h.H + h.rise * .55, -3.4], [-s * .55, h.H + h.rise * .94, -3.4], [0, h.H + h.rise, -3.4], [s * .55, h.H + h.rise * .94, -3.4], [s * .97, h.H + h.rise * .55, -3.4], [s, h.H, -3.4], [s, h.y, -3.2]].map(q => new T.Vector3(c + q[0], q[1], q[2]));
        if (h.kind === 'rope') { pts.unshift(new T.Vector3(c - s, h.y - 1, 1.6)); pts.push(new T.Vector3(c + s, h.y - 1, 1.6)); }
        const k = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'centripetal'), 90, h.kind === 'rope' ? 2.2 : 1.9, 10), new T.MeshStandardMaterial({ color: h.kind === 'rope' ? 0xf1ece0 : 0xa97b48, roughness: .9 })); k.castShadow = true;
        this.parts.find(q => q[0] === id)[1].add(k); this.handles.push(k);
      }
      this.fan = null;
      if (model.fan) {
        const F = model.fan, qs = [], NF = 128; for (let i = 0; i <= 4 && F.hem; i++) qs.push(F.rb + (F.r0 - F.rb) * i / 4 - (i === 4 ? 1e-4 : 0)); for (let i = 0; i <= 16; i++) qs.push(F.r0 + (F.r1 - F.r0) * i / 16); for (let i = 1; i <= 16 && F.curl; i++) qs.push(F.r1 + F.curl * i / 16);
        const g = new T.BufferGeometry(), U = [], ix = [], QF = []; for (const q of qs) for (let j = 0; j <= NF; j++) { const l = F.lead ? F.lead(q) : 0, f = F.a - l + (F.ph + F.extra(q) + l) * j / NF; QF.push([q, f]); U.push(...uv(q * Math.sin(f), q * Math.cos(f))); }
        const w = NF + 1; for (let i = 0; i < qs.length - 1; i++) for (let j = 0; j < NF; j++) { const a = i * w + j; ix.push(a, a + w + 1, a + 1, a, a + w, a + w + 1); }
        /* wind so the print side faces out */
        for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(QF.length * 3), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(ix); this.fan = { g, QF }; const G = both(g); G.children.forEach(c => c.frustumCulled = false); this.root.add(G);
        if (model.disc) {
          const d = model.disc, rs = [0, d.rad * .5, d.rad - .6, d.rad, d.rad + (d.blank - d.rad) * .5, d.blank], N = 72, dg = new T.BufferGeometry(), u = [], id = []; for (const r of rs) for (let j = 0; j <= N; j++) { const a = j / N * 2 * Math.PI; u.push(...uv(d.c[0] + r * Math.cos(a), d.c[1] + r * Math.sin(a))); }
          for (let i = 0; i < rs.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; id.push(a, b, b + 1, a, b + 1, a + 1); }
          dg.setAttribute('position', new T.BufferAttribute(new Float32Array(rs.length * (N + 1) * 3), 3)); dg.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); dg.setIndex(id); const D = both(dg); D.children.forEach(c => c.frustumCulled = false); this.root.add(D); this.disc = { D, dg, rs, N };
        } else this.disc = null;
      }
      this.fold(this.t);
    }
    fold(t) {
      this.t = t; const m = this.m, M = pose(m, t); for (const [id, G] of this.parts) { G.matrix.set(...M[id]); G.matrixWorldNeedsUpdate = true; }
      this.handles.forEach(h => h.visible = t > .985);
      const S = STAND[m.stand], q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(...S[0], 0, ...S[1], 0, ...S[2], 0, 0, 0, 0, 1)); this.root.quaternion.identity().slerp(q, stage(t, .05, .95)); this.root.position.set(0, 0, 0);
      if (this.surf) { const P = this.surf.attributes.position; m.surf.pts.forEach((p, i) => P.setXYZ(i, ...m.surf.map(p[0], p[1], t))); P.needsUpdate = true; this.surf.computeVertexNormals(); }
      if (this.fan) {
        const F = m.fan, P = this.fan.g.attributes.position, k = stage(t, .5, .7); this.fan.QF.forEach(([q, f], i) => { const p = conePoint(F, q, f, t); if (f > F.a + F.ph - (F.lead ? F.lead(q) + 1e-6 : 0) && k) { const r = Math.hypot(p[0], p[2]), s = 1 - .5 * k / r; p[0] *= s; p[2] *= s; } P.setXYZ(i, ...p); }); P.needsUpdate = true; this.fan.g.computeVertexNormals();
        if (this.disc) { const { D, dg, rs, N } = this.disc, d = m.disc, A = dg.attributes.position, b = stage(t, .15, .35) * (Math.PI / 2 + Math.asin(F.sin)); let i = 0; for (const r of rs) for (let j = 0; j <= N; j++) { const a = j / N * 2 * Math.PI, e = Math.max(0, r - d.rad), R = Math.min(r, d.rad) + e * Math.cos(b); A.setXYZ(i++, R * Math.cos(a), R * Math.sin(a), e * Math.sin(b)); } A.needsUpdate = true; dg.computeVertexNormals();
          const s = stage(t, .3, .7), y = F.r0 * Math.cos(Math.asin(F.sin)) + d.rec; D.rotation.x = Math.PI / 2 * s; D.position.set(0, d.c[1] + (y - d.c[1]) * s, 0); }
      }
      this.root.updateMatrixWorld(true); const b = new T.Box3(), v = new T.Vector3();
      this.root.traverse(o => { if (o.isMesh && o.visible) { const p = o.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 1500)); for (let i = 0; i < p.count; i += st) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); } });
      const c = b.getCenter(new T.Vector3()); this.root.position.copy(c).negate(); this.size = b.getSize(new T.Vector3()); this.rad = this.size.length() / 2; this.floor.position.y = b.min.y - c.y - .4; this.floor.scale.setScalar(this.rad * 14); this.floor.material.opacity = .3 * stage(t, .6, 1); this.lit = 0;
      this.draw();
    }
    draw(w, h) {
      const c = this.r.domElement; if (this.lock) [w, h] = this.lock; w = w || c.clientWidth; h = h || c.clientHeight; if (!w || !h || !this.m) return; if (this.w !== w || this.h !== h) { this.r.setPixelRatio(this.lock ? 1 : Math.min(2, devicePixelRatio)); this.r.setSize(w, h, false); this.w = w; this.h = h; }
      /* inset keeps the pack clear of the panels that float over the canvas: left, right, top, bottom */
      const [l, r, u, b] = this.lock || this.free ? [0, 0, 0, 0] : this.inset || [0, 0, 0, 0], fw = Math.max(80, w - l - r), fh = Math.max(80, h - u - b), R = this.rad, vf = Math.tan(this.cam.fov * Math.PI / 360) * fh / h, d = R / Math.sin(Math.atan(vf * Math.min(1, fw / fh))) * .95 / this.zoom; this.cam.aspect = w / h;
      this.cam.position.set(d * Math.sin(this.yaw) * Math.cos(this.pitch), d * Math.sin(this.pitch), d * Math.cos(this.yaw) * Math.cos(this.pitch)); this.cam.near = Math.max(.5, d - R * 9); this.cam.far = d + R * 12; this.cam.lookAt(0, 0, 0); this.cam.setViewOffset(w, h, (r - l) / 2, (b - u) / 2, w, h); this.cam.updateProjectionMatrix();
      if (!this.lit) { this.lit = 1; this.r.shadowMap.needsUpdate = true; const f = stage(this.t, .1, .9), n = this.suns.length; this.suns.forEach((q, i) => { const k = (i / (n - 1) - .5) * 2; q.position.set(R * (1 + k * .5), R * (3.6 * f + .6 + k * .7 * f), R * (1.5 - k * .3)); const s = q.shadow.camera; s.left = s.bottom = -R * 1.7; s.right = s.top = R * 1.7; s.near = R * .2; s.far = R * 8; s.updateProjectionMatrix(); q.shadow.bias = -.0015; q.shadow.normalBias = R * .006; }); this.fill.position.set(-R * 2, R * .5, R); }
      this.r.render(this.scene, this.cam);
    }
    look(n) { [this.yaw, this.pitch] = { angle: [-.6, .42], front: [0, .06], back: [Math.PI, .06], top: [0, 1.5] }[n]; this.zoom = 1; this.draw(); }
    shot(w, h) { this.free = 1; this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.w = w; this.h = h; this.draw(w, h); const u = this.r.domElement.toDataURL('image/png'); this.w = 0; this.free = 0; return u; }
  }
  window.PackView = View;
}
