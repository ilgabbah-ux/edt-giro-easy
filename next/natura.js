// NATURA (v224) · alberi, cespugli, erba e sassi della pista 3D.
// Ogni albero e' un tronco con decine di rametti veri attorno (figure in natura/, disegnate da tools/natura.py), illuminato dal sole del gioco.
// Vicino si vede l'albero intero, lontano una sagoma leggera fotografata dallo stesso albero (tools/natura-lontani.js). Tutto e' diviso in riquadri: si disegna solo quello che serve.
import * as T from '../three.module.min.js';
const V = 2, VL = 3, CELL = 60, UP = new T.Vector3(0, 1, 0);
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const WIND = { value: 0 }, LOD = { value: 60 };   /* LOD: fin dove (metri dalla camera) l'albero e' intero; oltre c'e' la sagoma */

// ---------- geometrie ----------
const hsh = x => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s); };
class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(p, n, u, v, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c, c, c); return this.p.length / 3 - 1; }
  /* un rametto: due pezzi che si piegano verso il basso. nrm(p) = normale della chioma in quel punto (tonda, non quella del foglio), ao(p) = quanta luce arriva */
  card(a, dir, side, len, wid, cell, bend, nrm, ao0) {
    const f = .7 + .5 * hsh(a.y * 91 + dir.x * 37 + dir.z * 53), ao = (p, t) => ao0(p, t) * f;   /* ogni rametto ha la sua luce: la chioma si legge a strati, non come una massa piena */
    const u0 = (cell % 2) * .5 + .004, v0 = 1 - Math.floor(cell / 2) * .375, B = [];
    for (let k = 0; k < 3; k++) { const t = k / 2, c = a.clone().addScaledVector(dir, len * t); c.y -= bend * len * t * t;
      for (const s of [-1, 1]) { const q = c.clone().addScaledVector(side, s * wid * .5); B.push(this.v(q, nrm(q), u0 + t * .492, v0 - .1875 - s * .178, ao(q, t))); } }
    for (let k = 0; k < 2; k++) { const o = k * 2; this.i.push(B[o], B[o + 2], B[o + 1], B[o + 1], B[o + 2], B[o + 3]); }
  }
  /* tronco o ramo grosso, con la corteccia dell'atlante (striscia in basso) */
  tubo(a, b, r0, r1, n, c0 = .8, c1 = .6, rep = 1) { const d = b.clone().sub(a).normalize(), e = Math.abs(d.y) > .9 ? new T.Vector3(1, 0, 0) : UP.clone(), s = e.cross(d).normalize(), f = d.clone().cross(s), o = this.p.length / 3;
    for (let k = 0; k < 2; k++) for (let j = 0; j <= n; j++) { const an = j / n * Math.PI * 2, w = s.clone().multiplyScalar(Math.cos(an)).addScaledVector(f, Math.sin(an)); this.v((k ? b : a).clone().addScaledVector(w, k ? r1 : r0), w, k * .98 * rep + .01, .01 + .23 * (j / n), k ? c1 : c0); }
    for (let j = 0; j < n; j++) { const q = o + j, w = q + n + 1; this.i.push(q, w, q + 1, q + 1, w, w + 1); } }
  fine() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
/* conifera alta 1, chioma da y0 in su; R = raggio della chioma; rada = quanto cielo si vede in mezzo */
function conifera(seed, y0, R, giri, rami, piega) {
  const r = rng(seed), G = new Geo(), H = 1 - y0; G.tubo(new T.Vector3(0, -.02, 0), new T.Vector3(0, .5, 0), .016, .0105, 7, .75, .6); G.tubo(new T.Vector3(0, .5, 0), new T.Vector3(0, .97, 0), .0105, .002, 5, .55, .5);
  const rag = y => R * Math.pow(Math.max(0, 1 - (y - y0) / H), .8) + .012, nrm = p => new T.Vector3(p.x, .05 + .5 * Math.hypot(p.x, p.z), p.z).normalize(), ao = (p, t) => (.2 + .85 * Math.pow(Math.min(1, Math.hypot(p.x, p.z) / (rag(p.y) * .95)), 1.3)) * (.74 + .3 * (p.y - y0) / H);
  if (y0 > .2) for (let k = 0; k < 28; k++) r();   /* v256 · via i rametti secchi dal fusto nudo: sembravano spine (Moreno, 29/12). I numeri a caso si consumano lo stesso, cosi' la chioma resta quella di prima */
  for (let g = 0; g < giri; g++) { const t = Math.pow(g / (giri - .2), .92), y = y0 + H * .96 * t, L0 = rag(y), n = Math.max(3, Math.round(rami * (1 - t * .45))), off = r() * 6.283;
    for (let k = 0; k < n; k++) { const a = off + (k + (r() - .5) * .5) / n * 6.283, L = L0 * (.62 + r() * .55), el = -.3 + t * .95 + (r() - .5) * .34, d = new T.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), s = new T.Vector3(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(d, (r() < .5 ? -1 : 1) * (.45 + r() * .95)); G.card(new T.Vector3(0, y + (r() - .5) * 1.5 * H / giri, 0), d, s, L, L * (.8 + .3 * r()) + .03, Math.floor(r() * 4), piega, nrm, ao); } }
  for (let k = 0; k < 3; k++) { const a = k * 1.05; G.card(new T.Vector3(0, .87, 0), UP.clone(), new T.Vector3(Math.cos(a), 0, Math.sin(a)), .135, .075, k, 0, nrm, () => 1); }   // la punta
  return G.fine(); }
/* latifoglia alta 1: fusto, quattro branche, chioma a nuvole */
function latifoglia(seed, y0, R, n) {
  const r = rng(seed), G = new Geo(), hb = y0 + .1; G.tubo(new T.Vector3(0, -.02, 0), new T.Vector3(.01, hb, .01), .026, .017, 7, .8, .65);
  const cy = (y0 + 1) / 2 + .02, ry = (1 - y0) / 2, nubi = [[0, cy + ry * .34, 0, .74]]; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + r(), q = R * (.5 + r() * .15); nubi.push([Math.cos(a) * q, cy - ry * (.32 - r() * .5), Math.sin(a) * q, .58 + r() * .12]); }
  for (const [x, y, z] of nubi) G.tubo(new T.Vector3(.01, hb - .04, .01), new T.Vector3(x * .8, y, z * .8), .011, .004, 4, .6, .45);
  const nrm = p => new T.Vector3(p.x / R, (p.y - cy) / ry * .9 + .25, p.z / R).normalize(), ao = p => { const q = Math.hypot(p.x / R, (p.y - cy) / ry, p.z / R); return (.36 + .64 * Math.min(1, q * 1.05)) * (.8 + .22 * clamp((p.y - y0) / (1 - y0))); };
  for (let k = 0; k < n; k++) { const nb = nubi[k % nubi.length], u = r() * 2 - 1, a = r() * 6.283, w = Math.sqrt(1 - u * u), d = new T.Vector3(w * Math.cos(a), Math.max(-.55, u), w * Math.sin(a)).normalize(), rr = R * nb[3], b = new T.Vector3(nb[0], nb[1], nb[2]).addScaledVector(d, rr * .16), s = new T.Vector3().crossVectors(d, Math.abs(d.y) > .85 ? new T.Vector3(1, 0, 0) : UP).normalize().applyAxisAngle(d, r() * 3.14), L = rr * (.8 + r() * .25); G.card(b, d, s, L, L * .95, Math.floor(r() * 4), .12, nrm, ao); }
  return G.fine(); }
const clamp = v => Math.max(0, Math.min(1, v));
/* cespuglio basso e tondo, largo e alto circa 1 */
function cespuglio(seed, n) { const r = rng(seed), G = new Geo(), nrm = p => new T.Vector3(p.x, p.y * .8 + .3, p.z).normalize(), ao = p => .42 + .62 * clamp(Math.hypot(p.x, p.y * .6, p.z) / .5);
  for (let k = 0; k < n; k++) { const a = (k + r() * .6) / n * 6.283 * 2, el = .15 + r() * 1.15, d = new T.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), s = new T.Vector3(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(d, r() * 3.14), L = .55 + r() * .3; G.card(new T.Vector3(d.x * .06, -.08, d.z * .06), d, s, L, L * .85, Math.floor(r() * 4), .25, nrm, ao); } return G.fine(); }
/* v242 · sulla neve il cespuglio e' un abetino imbiancato: tre palchi di rami e la punta (i rami sdraiati sembravano macchie sulla neve) */
function abetino(seed) { const r = rng(seed), G = new Geo(), nrm = p => new T.Vector3(p.x, .35, p.z).normalize(), ao = p => .62 + .42 * clamp(Math.hypot(p.x, p.z) / .4);
  for (const [y, L, m, el] of [[.12, .62, 6, .12], [.42, .47, 5, .3], [.7, .33, 4, .55]]) for (let k = 0; k < m; k++) { const a = (k + r() * .5) / m * 6.283 + y * 5, e = el + r() * .2, d = new T.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), s = new T.Vector3(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(d, (r() - .5) * 1.6 + (k % 2 ? .8 : -.8)); G.card(new T.Vector3(0, y, 0), d, s, L, L * .95, Math.floor(r() * 4), .2, nrm, ao); }
  for (const a of [0, 1.57]) G.card(new T.Vector3(0, .72, 0), UP, new T.Vector3(Math.cos(a), 0, Math.sin(a)), .5, .34, 1, .05, nrm, ao); return G.fine(); }
/* sagoma lontana: piani incrociati, ciascuno con la foto dell'albero da quel lato; riga 0 = chioma da terra, riga 1 = fusto nudo */
function sagoma(larg, riga, piani) { const G = new Geo(); for (let k = 0; k < 4; k += 4 / piani) { const a = k * Math.PI / 4, X = Math.cos(a), Z = -Math.sin(a), o = G.p.length / 3; for (const y of [0, 1]) for (const s of [-1, 1]) G.v(new T.Vector3(X * s * larg / 2, y * 1.04 - .02, Z * s * larg / 2), new T.Vector3(X * s * .8 - Z * .25, .45, Z * s * .8 + X * .25).normalize(), (k + (s + 1) / 2 * .98 + .01) / 4, 1 - (riga ? 2 - (y ? .014 : .994) : y ? .014 : .994) / 2 /* la riga sotto e' capovolta: base contro base, cosi' le punte non prendono sbavature */, 1); G.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } return G.fine(); }
/* sasso: tondo ma irregolare, con qualche faccia piana; muschio sopra, ombra sotto */
export function sassoGeo(seed, det = 2, muschio = 1) { const r = rng(seed * 7919 + 3), base = new T.IcosahedronGeometry(1, det).attributes.position, map = new Map(), pos = [], idx = [], tagli = Array.from({ length: 7 }, () => [new T.Vector3(r() - .5, r() - .35, r() - .5).normalize(), .62 + r() * .26]), v = new T.Vector3();
  for (let i = 0; i < base.count; i++) { v.fromBufferAttribute(base, i); const k = v.toArray().map(q => Math.round(q * 1e3)).join(); if (!map.has(k)) { map.set(k, pos.length / 3); v.normalize(); let q = 1 + .1 * Math.sin(v.x * 4 + seed) * Math.sin(v.y * 5 + seed * 2) + .07 * Math.sin(v.z * 9 + seed * 3); for (const [n, h] of tagli) { const d = v.dot(n) * q; if (d > h) q *= h / d; } v.multiplyScalar(q); pos.push(v.x, v.y, v.z); } idx.push(map.get(k)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal, uv = [], col = [];
  for (let i = 0; i < n.count; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], m = muschio * clamp((n.getY(i) - .35) * 1.6) * clamp(.5 + Math.sin(x * 5 + seed) * .8), b = .62 + .38 * clamp(y * .9 + .7); uv.push(x * .42 + y * .16 + seed * .13, z * .42 + y * .31); col.push(b * (1 - .42 * m), b * (1 - .16 * m), b * (1 - .62 * m)); }
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g; }

// ---------- materiali ----------
/* foglie: la luce segue la forma tonda della chioma (non il singolo foglio), il vento le muove appena, e da lontano non si diradano */
function fogliame(map, { px = 1024, vento = .012, sfuma = 0, alphaTest = .42, nf, lod = 0, luce = 1, taglio = 0 } = {}) {
  const m = new T.MeshLambertMaterial({ map, alphaTest, side: T.DoubleSide, vertexColors: true }); m.color.setScalar(luce); if (nf) m.userData.nf = nf;
  m.onBeforeCompile = sh => { sh.uniforms.uT9 = WIND; sh.uniforms.uL9 = LOD;
    sh.vertexShader = 'uniform float uT9, uL9;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{ vec3 o9 = vec3(instanceMatrix[3]); float h9 = max(0., transformed.y); ${lod ? `if (${lod > 0 ? 'distance(o9.xz, cameraPosition.xz) > uL9' : 'distance(o9.xz, cameraPosition.xz) <= uL9'}) transformed *= 0.; ` : ''}${sfuma ? `transformed *= 1. - smoothstep(${(sfuma * .62).toFixed(1)}, ${sfuma.toFixed(1)}, distance(o9, cameraPosition)); ` : ''}transformed.x += sin(uT9 * 1.3 + o9.x * .35 + o9.z * .21 + position.y * 3.) * h9 * h9 * ${vento.toFixed(3)}; transformed.z += cos(uT9 * 1.05 + o9.z * .3 + position.x * 4.) * h9 * h9 * ${(vento * .7).toFixed(3)}; }
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 a9 = dFdx(vMapUv) * ${px.toFixed(1)}, b9 = dFdy(vMapUv) * ${px.toFixed(1)}; diffuseColor.a *= 1. + .1 * max(0., .5 * log2(max(dot(a9, a9), dot(b9, b9)) + 1e-6)); ${taglio ? 'vec3 g9 = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (vMapUv.y > .25) diffuseColor.a *= smoothstep(.1, .34, abs(dot(g9, normalize(vViewPosition))));' : ''} }`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
  m.customProgramCacheKey = () => 'natura' + m.uuid; return m; }

// ---------- riquadri ----------
export function creaNatura(scene, tl) {
  const tex = (f, v = V) => { const t = tl.load(`natura/${f}.webp?v=${v}`); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const ZONE = [], SP = {}, m4 = new T.Matrix4(), q4 = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), col = new T.Color(); let qual = 1, tutto = [];
  const ombra = (im, map) => { im.castShadow = true; im.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: .4, side: T.DoubleSide }); };
  const inCelle = list => { const M = new Map(); for (const o of list) { const k = Math.floor(o.x / CELL) + ',' + Math.floor(o.z / CELL); let a = M.get(k); if (!a) M.set(k, a = []); a.push(o); } return M; };
  const mesh = (geo, mat, a, scala) => { const im = new T.InstancedMesh(geo, mat, a.length); a.forEach((o, i) => { if (o.q) q4.copy(o.q); else q4.setFromAxisAngle(UP, o.r || 0); v1.set(o.x, o.y, o.z); const s = scala ? scala(o) : o.s; v2.set(o.sx || s, o.sy || s, o.sz || s); im.setMatrixAt(i, m4.compose(v1, q4, v2)); if (o.c) im.setColorAt(i, col.setRGB(o.c[0], o.c[1], o.c[2])); }); im.userData.noShadow = 1; scene.add(im); tutto.push(im); return im; };
  const specie = n => { if (SP[n]) return SP[n]; const neve = n.endsWith('-neve'), b = n.replace('-neve', ''), S = {}; const con = b === 'abete' || b === 'larice', map = tex(n), imp = tex(n + '-lontano', con ? VL : V);   /* v256 · sagome delle conifere rifatte senza spine */
    S.larg = LARG[b]; const luce = b === 'abete' ? (neve ? 1.3 : 1.85) : b === 'larice' ? 1.2 : b === 'faggio' ? 1.25 : 1.45; S.luce = luce; S.mat = fogliame(map, { lod: 1, luce, taglio: 1 })   /* taglio: i rametti visti di costa spariscono, sennò sembrano strisce */; S.map = map; S.matL = fogliame(imp, { vento: 0, alphaTest: .4, luce }); S.matV = fogliame(imp, { vento: 0, alphaTest: .4, lod: -1, luce }); S.geo = {}; S.g = (alto, k) => S.geo[alto + '' + k] ||= albero(n, alto, k); S.gl = [sagoma(S.larg, 0, 4), sagoma(S.larg, 1, 4), sagoma(S.larg, 0, 2)]; return SP[n] = S; };
  return {
    fogliame,
    /* alberi vicini alla pista: lista di { x, y, z, h (altezza), r (giro), alto (fusto nudo), c (tinta) }; ritorna i disegni, per chi deve togliere un albero */
    alberi(nome, list) { const S = specie(nome), out = []; let k = 0; for (const alto of [0, 1]) { const L = list.filter(o => (o.alto ? 1 : 0) === alto); if (!L.length) continue; for (const a of inCelle(L).values()) { const im = mesh(S.g(alto, k++ % 2), S.mat, a, o => o.h); im.receiveShadow = true; ombra(im, S.map); zona(a, [im], 1e3); out.push(im); } const il = mesh(S.gl[alto], S.matV, L, o => o.h); il.frustumCulled = false; out.push(il); } return out; },
    /* boschi sulle colline: solo sagome */
    boschi(nome, list) { const S = specie(nome); for (const a of inBig(list).values()) mesh(S.gl[2], S.matL, a, o => o.h); },
    cespugli(nome, list) { const S = specie(nome), nv = nome.endsWith('-neve') ? 1 : 0, g = nv ? [abetino(3), abetino(8)] : [cespuglio(3, 13), cespuglio(8, 13)], mat = fogliame(S.map, { vento: .03, nf: [3.4, 1.8], luce: S.luce, taglio: nv ? 0 : 1 }), out = []; let k = 0; for (const a of inCelle(list).values()) { const im = mesh(g[k++ % 2], mat, a); im.receiveShadow = true; ombra(im, S.map); zona(a, [im], 100); out.push(im); } return out; },
    erba(list) { const map = tex('erba'), mat = fogliame(map, { px: 512, vento: .22, sfuma: 58, alphaTest: .38, nf: [1.1, 1.2] }), G = new Geo(); [[0, 0], [1.05, 1], [2.1, 2]].forEach(([a, c]) => { const X = Math.cos(a), Z = Math.sin(a), o = G.p.length / 3, u0 = (c % 2) * .5, v0 = 1 - Math.floor(c / 2) * .5; for (const y of [0, 1]) for (const s of [-1, 1]) G.v(new T.Vector3(X * s * .55 - Z * .08, y, Z * s * .55 + X * .08), new T.Vector3(0, 1, 0), u0 + (s + 1) / 2 * .496 + .002, v0 - .497 + y * .494, y ? 1.12 : .62); G.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }); const g = G.fine();
      const r = rng(77); for (const a of inCelle(list).values()) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }   /* mescolati: quando se ne disegnano meno, si diradano dappertutto e non a buchi */ const im = mesh(g, mat, a); im.receiveShadow = true; zona(a, [im], 58, 1); } },
    /* foglie cadute, distese per terra */
    foglie(list) { const mat = fogliame(tex('foglie'), { px: 256, vento: 0, sfuma: 50, alphaTest: .4, nf: [.6, .8] }); mat.polygonOffset = true; mat.polygonOffsetFactor = -3; mat.polygonOffsetUnits = -3; const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.setAttribute('color', new T.Float32BufferAttribute(new Array(12).fill(1), 3)); for (const a of inCelle(list).values()) { const im = mesh(g, mat, a); im.receiveShadow = true; zona(a, [im], 50); } },
    sassi(list, map, color, vista = 90, ombre = true) { const mat = new T.MeshLambertMaterial({ map, color, vertexColors: true }); mat.color.multiplyScalar(1.45);
      /* v228 · la pietra non si stira piu' sui fianchi: la figura arriva da tre lati (sopra, davanti, di fianco) e ha la stessa grana sui massi grandi e sui sassi piccoli */
      mat.onBeforeCompile = sh => { sh.vertexShader = 'varying vec3 vS9, vM9;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 k9 = vec3(1.);\n#ifdef USE_INSTANCING\nk9 = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vS9 = instanceMatrix[3].xyz * .37;\n#else\nvS9 = vec3(0.);\n#endif\nvS9 += position * k9 * .42; vM9 = normal / k9;');
        sh.fragmentShader = 'varying vec3 vS9, vM9;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'vec3 w9 = pow(abs(normalize(vM9)), vec3(4.)); w9 /= w9.x + w9.y + w9.z; diffuseColor *= texture2D(map, vS9.zy) * w9.x + texture2D(map, vS9.xz) * w9.y + texture2D(map, vS9.xy) * w9.z;'); };
      const g = [1, 2, 3].map(k => sassoGeo(k, vista > 100 ? 2 : 1)); let k = 0; for (const a of inCelle(list).values()) { const im = mesh(g[k++ % 3], mat, a); im.receiveShadow = true; im.castShadow = ombre; zona(a, [im], vista); } },
    /* a ogni fotogramma: quali riquadri mostrare */
    passo(x, z, dt) { WIND.value += dt; for (const Z of ZONE) { const dx = Math.max(Z.x0 - x, 0, x - Z.x1), dz = Math.max(Z.z0 - z, 0, z - Z.z1), d = Math.hypot(dx, dz), vic = d < (Z.d === 1e3 ? LOD.value : Z.d); for (const o of Z.a) o.visible = vic; if (Z.erba && vic) Z.a[0].count = Math.ceil(Z.a[0].userData.n * qual * (d < 1 ? 1 : .8)); } },
    /* telefono lento: alberi interi piu' vicini e meno erba */
    leggero() { qual = .5; LOD.value = 34; }, get qual() { return qual; }, ZONE, quanti: () => tutto.length };
  function zona(a, vicini, d, erba = 0) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const o of a) { x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); z0 = Math.min(z0, o.z); z1 = Math.max(z1, o.z); } if (erba) vicini[0].userData.n = a.length; ZONE.push({ x0, x1, z0, z1, a: vicini, d, erba }); }
  function inBig(list) { const M = new Map(); for (const o of list) { const k = Math.floor(o.x / 260) + ',' + Math.floor(o.z / 260); let a = M.get(k); if (!a) M.set(k, a = []); a.push(o); } return M; }
}
export const LARG = { abete: .62, larice: .62, faggio: .95, quercia: .95 };
/* l'albero intero: alto = 1 per quelli a ridosso della pista, col fusto nudo e la chioma sopra la testa */
export function albero(nome, alto, k = 0) { const b = nome.replace('-neve', ''); return b === 'abete' ? conifera(11 + k * 7, alto ? .36 : .07, alto ? .2 : .25, alto ? 13 : 18, 8, .2) : b === 'larice' ? conifera(23 + k * 7, alto ? .38 : .14, alto ? .19 : .23, alto ? 12 : 16, 7, .1) : latifoglia(31 + k * 7, alto ? .42 : .24, alto ? .3 : .38, alto ? 78 : 92); }
