// v212 · CARTELLI IN 3D: tavola con spessore, cornice, rinforzi dietro, pali con tappo, morsetti e plinto.
// La faccia stampata e' illuminata dal sole ma ha anche la sua luce (pellicola rifrangente): si legge all'ombra e di notte col fanale.
// Tutti i cartelli del gioco passano da qui: guarda verso +z, il piede del palo sta a y = 0.
import * as T from '../three.module.min.js';
import { mergeGeometries } from '../BufferGeometryUtils.js';

let K = null;
const kit = () => K || (K = (() => {
  const L = o => new T.MeshLambertMaterial(o);
  const woodTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#7a5434'; g.fillRect(0, 0, 64, 256); let sd = 5; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 60; i++) { g.fillStyle = rn() < .6 ? `rgba(40,24,12,${.15 + rn() * .3})` : `rgba(170,130,90,${.1 + rn() * .2})`; g.fillRect(rn() * 64, 0, 1 + rn() * 3, 256); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
  return {
    metal: L({ color: 0xc3c8cd }), metalDk: L({ color: 0x6f757b }), back: L({ color: 0x9aa0a6 }), black: L({ color: 0x1c1c1c }),
    wood: L({ color: 0xffffff, map: woodTex }), woodDk: L({ color: 0x9a8a7a, map: woodTex }), concrete: L({ color: 0xa7a39b }),
    post: new T.CylinderGeometry(1, 1, 1, 10), cap: new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), cone: new T.ConeGeometry(1, 1, 4), box: new T.BoxGeometry(1, 1, 1), foot: new T.CylinderGeometry(1, 1.15, 1, 10),
  };
})());
const sh = (m, c = true) => { m.castShadow = c; return m; };
const bx = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(kit().box, m); o.scale.set(w, h, d); o.position.set(x, y, z); return o; };

/* la faccia: canvas disegnato da fn, poi lucentezza, un filo di sporco e i bulloni */
export function face(w, h, fn, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h);
  if (o.sheen !== false) { const gr = g.createLinearGradient(0, 0, w * .4, h); gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.10)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  if (o.dirt !== false) { let sd = (w * 7 + h) | 0; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(70,55,40,${.03 + rn() * .05})`; const r = 2 + rn() * 9; g.beginPath(); g.arc(rn() * w, h * (.55 + rn() * .45), r, 0, 7); g.fill(); } }
  if (o.bolts) { const r = Math.max(5, h * .022); for (const [x, y] of [[r * 3, r * 3], [w - r * 3, r * 3], [r * 3, h - r * 3], [w - r * 3, h - r * 3]]) { const gr = g.createRadialGradient(x - r * .3, y - r * .3, 1, x, y, r); gr.addColorStop(0, '#f4f4f4'); gr.addColorStop(1, '#7c8086'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* scritta che ci sta tutta, con un filo d'ombra per staccarla dal fondo */
export function text(g, s, x, y, maxW, size, color, font = 'Impact, Anton, sans-serif', o = {}) {
  let f = size; g.font = `bold ${f}px ${font}`; while (g.measureText(s).width > maxW && f > 14) { f -= 2; g.font = `bold ${f}px ${font}`; }
  g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
  if (o.shadow !== false) { g.fillStyle = o.shadowCol || 'rgba(0,0,0,.28)'; g.fillText(s, x + f * .035, y + f * .045); }
  g.fillStyle = color; g.fillText(s, x, y);
}
export function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* materiale della faccia stampata */
export function faceMat(map, o = {}) {
  const m = new T.MeshLambertMaterial({ map, color: new T.Color().setScalar(o.lit ?? .78), emissive: 0xffffff, emissiveMap: map, emissiveIntensity: o.glow ?? .4, transparent: !!o.alpha, alphaTest: o.alpha ? .45 : 0, side: o.side || T.FrontSide });
  m.userData.sign = 1; return m;
}

/* la tavola: spessore, faccia davanti (e dietro se both), cornice e i due correnti dietro */
export function panel(map, W, H, o = {}) {
  const k = kit(), g = new T.Group(), D = o.d ?? .05, fm = o.mat || faceMat(map, o), edge = o.frame === 'wood' ? k.woodDk : o.frame === 'black' ? k.black : k.back;
  const body = sh(new T.Mesh(new T.BoxGeometry(W, H, D), o.both ? edge : k.back)); g.add(body); g.userData.c3 = 1;
  const pg = new T.PlaneGeometry(W, H), fr0 = new T.Mesh(pg, fm); fr0.position.z = D / 2 + .003; g.add(fr0); if (o.both) { const b0 = new T.Mesh(pg, fm); b0.rotation.y = Math.PI; b0.position.z = -D / 2 - .003; g.add(b0); }   /* la faccia stampata a parte: tutto il resto si fonde con gli altri cartelli */
  if (o.frame !== false) { const t = o.ft ?? Math.max(.035, Math.min(.11, Math.min(W, H) * .04)), fz = D + .03, fr = o.frame === 'wood' ? k.wood : o.frame === 'black' ? k.black : k.metal;
    g.add(sh(bx(W + 2 * t, t, fz, fr, 0, H / 2 + t / 2)), sh(bx(W + 2 * t, t, fz, fr, 0, -H / 2 - t / 2)), sh(bx(t, H, fz, fr, -W / 2 - t / 2)), sh(bx(t, H, fz, fr, W / 2 + t / 2))); }
  if (!o.both && o.rails !== false) for (const y of [-H * .28, H * .28]) g.add(sh(bx(W * .9, Math.min(.09, H * .07), .045, k.metalDk, 0, y, -D / 2 - .025)));
  g.userData.W = W; g.userData.H = H; g.userData.D = D; return g;
}

/* i pali: piantati nel plinto di cemento (o nella terra se di legno), col tappo e i morsetti alla tavola */
export function posts(g, xs, top, o = {}) {
  g.userData.c3 = 1; for (const x of xs) (g.userData.urti ||= []).push([x, o.z ?? -.06, o.r ?? .06]);   /* v239 · dove stanno i pali: ci si sbatte contro, uguale in tutti i circuiti */ const k = kit(), r = o.r ?? .06, wood = o.wood, m = o.mat || (wood ? k.wood : k.metal), y0 = o.y0 ?? -.4, h = top - y0;
  for (const x of xs) {
    const p = sh(new T.Mesh(wood ? new T.BoxGeometry(1, 1, 1) : k.post, m)); p.scale.set(wood ? r * 1.7 : r, h, wood ? r * 1.7 : r); p.position.set(x, y0 + h / 2, o.z ?? -.06); g.add(p);
    if (wood) { const c = new T.Mesh(k.cone, m); c.scale.set(r * 1.25, r * 1.6, r * 1.25); c.rotation.y = Math.PI / 4; c.position.set(x, top + r * .8, o.z ?? -.06); g.add(c); }
    else { const c = new T.Mesh(k.cap, k.metalDk); c.scale.setScalar(r * 1.15); c.position.set(x, top, o.z ?? -.06); g.add(c);
      if (o.foot !== false) { const f = sh(new T.Mesh(k.foot, k.concrete)); f.scale.set(r * 2.6, .26, r * 2.6); f.position.set(x, .05, o.z ?? -.06); g.add(f); } }
    for (const y of o.clamps || []) g.add(bx(r * 2.6, .07, r * 2.6, k.metalDk, x, y, o.z ?? -.06));
  }
  return g;
}

/* v239 · tavola piu' bassa del casco: si sbatte anche contro quella, non solo contro i pali */
export function tavola(g, x0, x1) { const n = Math.max(1, Math.ceil((x1 - x0) / .45)); for (let i = 0; i <= n; i++) (g.userData.urti ||= []).push([x0 + (x1 - x0) * i / n, 0, .04, 1]); }

/* cartello completo su due pali (o uno): tavola alta 'hb' da terra */
export function sign(map, W, H, hb, o = {}) {
  const g = new T.Group(), p = panel(map, W, H, o); p.position.y = hb + H / 2; g.add(p);
  const n = o.poles ?? (W > 1.6 ? 2 : 1), xs = n === 1 ? [0] : [-W / 2 + Math.min(.45, W * .12), W / 2 - Math.min(.45, W * .12)];
  posts(g, xs, hb + H + (o.over ?? .08), { r: o.r ?? (W > 3 ? .085 : .06), wood: o.frame === 'wood', z: -(p.userData.D / 2 + (o.r ?? .07)), clamps: [hb + H * .22, hb + H * .78] });
  if (hb < 1.9) tavola(g, -W / 2, W / 2); g.userData.panel = p; return bake(g);
}

/* tavola sagomata (freccia, triangolo, cerchio): corpo estruso col bordo smussato e la faccia stampata davanti */
export function shaped(shape, map, o = {}) {
  const k = kit(), g = new T.Group(), D = o.d ?? .04; g.userData.c3 = 1;
  const body = sh(new T.Mesh(new T.ExtrudeGeometry(shape, { depth: D, bevelEnabled: true, bevelThickness: .012, bevelSize: o.rim ?? .025, bevelSegments: 2, curveSegments: 24 }), o.rimMat || k.metal)); body.position.z = -D / 2; g.add(body);
  const fg = new T.ShapeGeometry(shape, 32); fg.computeBoundingBox(); const b = fg.boundingBox, uv = fg.attributes.uv, p = fg.attributes.position, [u0, v0, u1, v1] = o.uv || [0, 0, 1, 1];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * (p.getX(i) - b.min.x) / (b.max.x - b.min.x), v0 + (v1 - v0) * (p.getY(i) - b.min.y) / (b.max.y - b.min.y));
  const f = new T.Mesh(fg, o.mat || faceMat(map, o)); f.position.z = D / 2 + .013; g.add(f);
  if (o.both) { const f2 = new T.Mesh(fg, f.material); f2.rotation.y = Math.PI; f2.position.z = -D / 2 - .013; f2.scale.x = -1; g.add(f2); }
  return g;
}
export const arrowShape = (W, H, dir) => { const s = new T.Shape(), a = H * .62, x0 = -W / 2, x1 = W / 2; if (dir > 0) { s.moveTo(x0, -H / 2); s.lineTo(x1 - a, -H / 2); s.lineTo(x1, 0); s.lineTo(x1 - a, H / 2); s.lineTo(x0, H / 2); } else { s.moveTo(x1, -H / 2); s.lineTo(x1, H / 2); s.lineTo(x0 + a, H / 2); s.lineTo(x0, 0); s.lineTo(x0 + a, -H / 2); } s.closePath(); return s; };
export const triShape = r => { const s = new T.Shape(), c = r * .12; const P = [0, 1, 2].map(i => [Math.cos(Math.PI / 2 + i * 2.0944) * r, Math.sin(Math.PI / 2 + i * 2.0944) * r]); s.moveTo((P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2); for (let i = 0; i < 3; i++) { const a = P[i], b = P[(i + 1) % 3]; s.quadraticCurveTo(a[0], a[1], a[0] + (b[0] - a[0]) * c / r * .9, a[1] + (b[1] - a[1]) * c / r * .9); } s.closePath(); return s; };
export const circShape = r => { const s = new T.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2, false); return s; };

/* striscione di stoffa tra due pali: un po' gonfio dal vento, corde agli angoli */
export function banner(map, W, H, top, o = {}) {
  const k = kit(), g = new T.Group(), gg = new T.PlaneGeometry(W, H, 24, 3), p = gg.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / W + .5, v = p.getY(i) / H + .5; p.setZ(i, Math.sin(u * Math.PI) * .18 + Math.sin(u * Math.PI * 5) * .03); p.setY(i, p.getY(i) - Math.sin(u * Math.PI) * .12 * (1 - v * .4)); }
  gg.computeVertexNormals(); const m = faceMat(map, { glow: .32, lit: .85, side: o.both ? T.FrontSide : T.DoubleSide }), y = top - H / 2 - .1;
  const f = new T.Mesh(gg, m); f.position.y = y; f.castShadow = true; g.add(f);
  if (o.both) { const m2 = m.clone(); m2.side = T.BackSide; const b2 = new T.Mesh(gg, m2); b2.scale.x = -1; b2.position.set(0, y, -.006); g.add(b2); }   /* dietro si legge dritto anche lui */
  const px = W / 2 + .25; posts(g, [-px, px], top + .25, { r: o.r ?? .09, wood: o.wood, z: 0 });
  const lm = new T.LineBasicMaterial({ color: 0x2a2a2a }); for (const sx of [-1, 1]) for (const y of [top - .1, top - H - .1]) { const gq = new T.BufferGeometry().setFromPoints([new T.Vector3(sx * W / 2, y, .02), new T.Vector3(sx * px, y + .05, 0)]); g.add(new T.Line(gq, lm)); }
  return g;
}

/* un cartello sono 10-15 pezzi: quelli con lo stesso materiale si fondono in uno solo, cosi' sul telefono costa come prima */
export function bake(g) {
  g.updateMatrixWorld(true); const inv = new T.Matrix4().copy(g.matrixWorld).invert(), by = new Map(), rm = [];
  g.traverse(o => { if (!o.isMesh || Array.isArray(o.material) || o.material.userData.sign || !o.geometry.index || o.geometry.groups.length > 1) return; const k = o.material; if (!by.has(k)) by.set(k, []); by.get(k).push(o); });
  for (const [m, list] of by) { if (list.length < 2) continue; const gs = list.map(o => { const q = o.geometry.clone(); for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); q.clearGroups(); return q.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)); }); const mg = mergeGeometries(gs); if (!mg) continue; const mm = new T.Mesh(mg, m); mm.castShadow = list.some(o => o.castShadow); g.add(mm); rm.push(...list); }
  for (const o of rm) o.parent.remove(o); return g;
}

/* tutti i pezzi grigi, di legno e di cemento di TUTTI i cartelli della pista diventano un oggetto per materiale: restano da disegnare solo le facce */
export function bakeAll(scene) {
  scene.updateMatrixWorld(true); const by = new Map(), seen = new Set();
  scene.traverse(o => { if (!o.userData.c3 || o.userData.c3done) return; o.userData.c3done = 1; o.traverse(c => { if (!c.isMesh || seen.has(c) || Array.isArray(c.material) || c.material.userData.sign || c.material.transparent) return; seen.add(c); if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(c); }); });
  for (const [m, list] of by) { const gs = list.map(c => { let q = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); if (!q.attributes.uv) q.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); q.clearGroups(); return q.applyMatrix4(c.matrixWorld); }); const mg = mergeGeometries(gs); if (!mg) continue; mg.computeBoundingSphere(); const mm = new T.Mesh(mg, m); mm.castShadow = list.some(c => c.castShadow); mm.receiveShadow = true; scene.add(mm); for (const c of list) c.parent.remove(c); }
}
