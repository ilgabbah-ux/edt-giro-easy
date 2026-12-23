/* v226 · LE TRACCE DELLE GOMME: battistrada a tasselli, solco lisciato quando la ruota slitta, graffi dei chiodi sul ghiaccio.
   Non hanno un colore loro: scuriscono o schiariscono il terreno che c'e' sotto (moltiplicazione doppia), cosi' vanno bene su ogni fondo, all'ombra, di notte e nella nebbia.
   Il rilievo (tasselli affondati, terra spinta ai lati) si vede dalla parte del sole. */
import * as T from '../three.module.min.js';
const { floor, sin, abs, min, max, exp, hypot, PI } = Math, H = 256, WC = 128, PASSO_V = .52;   /* una piastrella = 52 cm di gomma */
const clamp = (v, a, b) => max(a, min(b, v)), sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const TASSELLI = 0, LISCIA = 1, CHIODI = 2;

/* tre disegni affiancati: rosso = chiaro/scuro, verde e blu = pendenza, alfa = quanto si vede */
function figura() {
  const rnd = (i, j) => { const n = sin(i * 127.1 + j * 311.7) * 43758.5453; return n - floor(n); }, W = WC * 3;
  const nz = (x, y, p) => { const xi = floor(x), yi = floor(y), a = x - xi, b = y - yi, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = k => ((k % p) + p) % p; return (rnd(xi, q(yi)) * (1 - u) + rnd(xi + 1, q(yi)) * u) * (1 - v) + (rnd(xi, q(yi + 1)) * (1 - u) + rnd(xi + 1, q(yi + 1)) * u) * v; };
  const h = new Float32Array(W * H), sh = new Float32Array(W * H), al = new Float32Array(W * H);
  const blocco = (u, v, cu, cv, a, b) => { let dv = abs(v - cv); dv = min(dv, 1 - dv); return (1 - sm(a * .72, a, abs(u - cu))) * (1 - sm(b * .7, b, dv)); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const c = floor(i / WC), u = ((i % WC) + .5) / WC * 2 - 1, v = (j + .5) / H, a = abs(u), o = j * W + i;
    const g1 = nz(i * .09, v * 24, 24), g2 = nz(i * .3 + 40, v * 80, 80), orlo = a + (g1 - .5) * .22;
    if (c === TASSELLI) { let k = 0; for (let r = 0; r < 4; r++) { const cv = (r + .25) / 4, o2 = cv + .125; k = max(k, blocco(u, v, -.17, cv, .14, .062), blocco(u, v, .17, cv, .14, .062), blocco(u, v, 0, o2 % 1, .12, .045), blocco(u, v, -.46, o2 % 1, .13, .07), blocco(u, v, .46, o2 % 1, .13, .07)); }
      const fondo = 1 - sm(.56, .68, orlo), argine = exp(-(((orlo - .76) / .1) ** 2)); h[o] = -.45 * fondo - .75 * k * fondo * (.75 + .5 * g1) + argine * (.55 + .5 * g2) + (g2 - .5) * .16; sh[o] = 1 - fondo * (.3 + .4 * k) + argine * (.2 + .34 * g1); al[o] = max(fondo, argine * (.6 + .5 * g1)) * (1 - sm(.84, .98, a)); }
    else if (c === LISCIA) { const righe = nz(i * .42, v * 3, 3) * .6 + nz(i * .85 + 9, v * 6, 6) * .4, fondo = 1 - sm(.5, .7, orlo), argine = exp(-(((orlo - .75) / .12) ** 2)); h[o] = -1.05 * fondo + (righe - .5) * .5 * fondo + argine * (.8 + .7 * g2) + (g2 - .5) * .14; sh[o] = 1 - fondo * (.42 + .34 * (1 - righe)) + argine * (.25 + .4 * g1); al[o] = max(fondo, argine * (.6 + .5 * g1)) * (1 - sm(.86, .99, a)); }
    else { const f = nz(i * .55 + 70, v * 2, 2), r = sm(.5, .66, f) * (1 - sm(.5, .8, a)) * (.5 + .5 * nz(i * .55, v * 9, 9)), velo = (1 - sm(.35, .75, a)) * .28; h[o] = -r * .5; sh[o] = 1 + r * .75 + velo * .3; al[o] = max(r, velo); } }
  const d = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = j * W + i, c0 = i - i % WC, e = min(i + 1, c0 + WC - 1), w = max(i - 1, c0), n = ((j + 1) % H) * W + i, s = ((j + H - 1) % H) * W + i, q = o * 4;
    d[q] = clamp(sh[o] * .5, 0, 1) * 255; d[q + 1] = clamp(.5 - (h[j * W + e] - h[j * W + w]) * .9, 0, 1) * 255; d[q + 2] = clamp(.5 - (h[n] - h[s]) * .9, 0, 1) * 255; d[q + 3] = al[o] * 255; }
  const t = new T.DataTexture(d, W, H, T.RGBAFormat); t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }

/* quota(s, d): altezza del terreno disegnato; sole: direzione della luce; forza: quanto e' netta (nuvole, notte) */
export function creaTracce(scene, { quota, sole, forza = 1 }) {
  const L = new T.Vector2(sole.x, sole.z); if (L.lengthSq() > 0) L.normalize();
  const comuni = { uF: { value: figura() }, uL: { value: L }, uK: { value: forza } };
  const materiale = N => new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
    blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    uniforms: { ...comuni, uN: { value: 0 }, uC: { value: N } },
    vertexShader: `attribute vec2 aDir; attribute vec4 aTin; attribute float aNum; uniform float uN; uniform float uC; varying vec2 vUv; varying vec4 vT; varying vec2 vD;
      void main(){ vUv = uv; vT = aTin; vD = aDir; if (uC > 0.) vT.a *= 1. - smoothstep(uC * .6, uC - 4., uN - aNum); vec4 mv = modelViewMatrix * vec4(position, 1.); vT.a *= 1. - smoothstep(45., 105., -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uF; uniform vec2 uL; uniform float uK; varying vec2 vUv; varying vec4 vT; varying vec2 vD;
      void main(){ vec4 t = texture2D(uF, vUv); float a = t.a * vT.a; if (a < .01) discard; vec2 n = (t.gb - .5) * 2.; vec2 d = normalize(vD), r = vec2(-d.y, d.x);
        float lu = n.x * dot(r, uL) + n.y * dot(d, uL); vec3 c = t.r * vT.rgb * (1. + lu * uK); if (vUv.x < .6667) c = min(c, vec3(.55));   // v242 · la terra spinta ai lati prende luce, ma non si accende: su neve, sabbia e Fest sembrava un bordo al neon; i graffi dei chiodi restano chiari
        gl_FragColor = vec4(mix(vec3(.5), clamp(c, 0., 1.), a), 1.); }` });
  const attr = (n, k, dyn) => { const a = new T.BufferAttribute(new Float32Array(n * k), k); if (dyn) a.setUsage(T.DynamicDrawUsage); return a; };
  const monta = (n, idx, N, dyn) => { const g = new T.BufferGeometry(), A = { p: attr(n, 3, dyn), u: attr(n, 2, dyn), d: attr(n, 2, dyn), t: attr(n, 4, dyn), k: attr(n, 1, dyn) }; g.setAttribute('position', A.p); g.setAttribute('uv', A.u); g.setAttribute('aDir', A.d); g.setAttribute('aTin', A.t); g.setAttribute('aNum', A.k); g.setIndex(idx);
    const m = new T.Mesh(g, N ? materiale(N) : FISSO); m.renderOrder = 1.6; m.userData.noShadow = 1; m.castShadow = m.receiveShadow = false; return { m, A }; };
  const FISSO = materiale(0), quad = (idx, a, b) => idx.push(a, a + 1, b, a + 1, b + 1, b);
  /* due punti, sinistra e destra della ruota. fx, fz = verso di marcia; s, d = posizione sulla pista; ds, dd = quanto cambiano andando a destra di un metro */
  function metti(A, i, x, z, s, d, fx, fz, ds, dd, st, larg, v, al, num) { const rx = -fz, rz = fx, w = larg / 2;
    for (let q = 0; q < 2; q++) { const g = q ? 1 : -1, o = i * 2 + q; A.p.setXYZ(o, x + rx * w * g, quota(s + ds * w * g, d + dd * w * g), z + rz * w * g); A.u.setXY(o, (st.c + (q ? .985 : .015)) / 3, v); A.d.setXY(o, fx, fz); A.t.setXYZW(o, st.t[0], st.t[1], st.t[2], al); A.k.setX(o, num); } }

  /* la scia viva dietro una ruota: un nastro ad anello di N pezzi, l'ultimo segue la ruota a ogni fotogramma */
  function scia(N, passo) { const idx = []; for (let i = 0; i < N; i++) quad(idx, i * 2, ((i + 1) % N) * 2); const { m, A } = monta(N * 2, idx, N, true); m.frustumCulled = false; scene.add(m);
    let k = 0, su = false, v = 0, lx = 0, lz = 0, u = null, col = 0; const i = () => k % N;
    const scrivi = (P, al) => { metti(A, i(), P.x, P.z, P.s, P.d, P.fx, P.fz, P.ds, P.dd, P.st, P.w, v, al, k); const nx = (k + 1) % N; for (let q = 0; q < 2; q++) { const a = i() * 2 + q, b = nx * 2 + q; A.p.setXYZ(b, A.p.getX(a), A.p.getY(a), A.p.getZ(a)); A.t.setW(b, 0); A.k.setX(b, k); }
      for (const n in A) { const z = A[n].itemSize; A[n].addUpdateRange(i() * 2 * z, 2 * z); A[n].addUpdateRange(nx * 2 * z, 2 * z); A[n].needsUpdate = true; } m.material.uniforms.uN.value = k; };
    return { mesh: m, passa(P) {
        if (!P) { if (su) { scrivi(u, 0); k++; su = false; } return; }
        const salto = su && hypot(P.x - lx, P.z - lz) > 6; if (salto) { scrivi(u, 0); k++; su = false; }
        if (!su) { su = true; scrivi(P, 0); k++; lx = P.x; lz = P.z; col = P.st.c; u = P; return; }
        const L = hypot(P.x - lx, P.z - lz), v0 = v; v += L / PASSO_V; if (P.st.c !== col) { col = P.st.c; scrivi(P, P.st.a); k++; lx = P.x; lz = P.z; u = P; return; }
        scrivi(P, P.st.a); u = P; if (L > passo) { k++; lx = P.x; lz = P.z; } else v = v0; },
      azzera() { A.t.array.fill(0); A.t.clearUpdateRanges(); A.t.needsUpdate = true; su = false; k += N; m.material.uniforms.uN.value = k; } }; }

  /* le tracce di chi e' passato prima: strisce ferme, un pezzo di mondo ogni 120 m. righe = [[{x,z,s,d,fx,fz,st,w,al}, ...], ...] */
  function fisse(righe) { const pezzi = new Map(); for (const R of righe) for (let i = 0; i < R.length - 1; i++) { if (R[i].al <= .02 && R[i + 1].al <= .02) continue; const c = floor(R[i].s / 120); if (!pezzi.has(c)) pezzi.set(c, []); pezzi.get(c).push([R, i]); }
    for (const Q of pezzi.values()) { const idx = [], n = Q.length, { m, A } = (() => { for (let i = 0; i < n; i++) quad(idx, i * 4, i * 4 + 2); return monta(n * 4, idx, 0, false); })();
      Q.forEach(([R, i], j) => { const a = R[i], b = R[i + 1]; metti(A, j * 2, a.x, a.z, a.s, a.d, a.fx, a.fz, 0, 1, a.st, a.w, a.v, a.al, 0); metti(A, j * 2 + 1, b.x, b.z, b.s, b.d, b.fx, b.fz, 0, 1, a.st, b.w, b.v, b.al, 0); }); m.geometry.computeBoundingSphere(); scene.add(m); } }
  return { scia, fisse, PASSO_V };
}
