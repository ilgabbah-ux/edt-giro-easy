/* v231 · LE BIRRE: boccale di vetro a bugne con la birra dentro, le bollicine che salgono, la condensa e la schiuma che cola.
   Il vetro riflette e rifrange il paesaggio della pista (cielo, orizzonte, terra e sole di quel percorso, a quell'ora, con quel tempo), senza immagini da scaricare.
   Un boccale e' un pezzo solo e tutti i boccali della pista sono un disegno solo: prima erano quattro disegni a boccale. */
import * as T from '../three.module.min.js';
const { sin, cos, abs, min, max, floor, sqrt, hypot, PI } = Math;
const VETRO = 0, SCHIUMA = 1, MANICO = 2, LONTANO = 170;

/* misure in metri, centro a mezz'altezza: alto 0,86, come i boccali di prima (piu' grande del vero: si deve vedere in corsa) */
function forma() {
  const pos = [], nor = [], uv = [], tipo = [], idx = [];
  const unisci = (g, k) => { const o = pos.length / 3; if (!g.attributes.normal) g.computeVertexNormals(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (let i = 0; i < g.attributes.position.count; i++) tipo.push(k); for (const i of g.index.array) idx.push(i + o); };
  unisci(new T.LatheGeometry([[.001, -.375], [.235, -.375], [.268, -.366], [.281, -.342], [.279, -.312], [.265, -.288], [.264, -.2], [.268, 0], [.274, .2], [.281, .315], [.284, .345], [.268, .352]].map(p => new T.Vector2(p[0], p[1])), 32), VETRO);
  { /* la schiuma: cupola a grumi che deborda dal bordo e cola a lingue sul vetro */
    const NA = 60, NR = 11, lingua = (a, c, w, q) => { const d = Math.atan2(sin(a - c), cos(a - c)) / w; return q * (.72 * Math.pow(max(0, 1 - d * d), .45) + .28 * Math.exp(-d * d * 1.2)); }, p = [], u = [], ix = [], grumi = (a, r) => sin(a * 3 + 1) * .4 + sin(a * 5 - r * 7 + 2) * .35 + sin(a * 2 + r * 9) * .3;
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { const a = i / NA * PI * 2, l = .045 + .03 * max(0, sin(a * 4 + .6)) + lingua(a, 2.3, .3, .17) + lingua(a, .75, .2, .1) + lingua(a, 4.4, .25, .13) + lingua(a, 3.2, .17, .07); let r, y;
      if (j <= 6) { const k = j / 6; r = .302 * sin(k * PI / 2); y = .352 + .105 * Math.pow(cos(k * PI / 2), .8) + grumi(a, k) * .016 * (1 - k * .5) + .02 * sin(k * PI); r *= 1 + grumi(a, 1) * .02; }
      else { const k = (j - 6) / (NR - 6); r = (.302 + .008 * sin(k * PI)) * (1 + grumi(a, 1) * .02 * (1 - k)) - .034 * k * k; y = .352 - l * k; }
      p.push(r * cos(a), y, r * sin(a)); u.push(i / NA * 3, j / NR * 1.3); }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
    const n = g.attributes.normal; for (let j = 0; j <= NR; j++) { const a = j * (NA + 1), b = a + NA, v = new T.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }   /* niente riga dove il giro si chiude */
    for (let i = 0; i <= NA; i++) n.setXYZ(i, 0, 1, 0); unisci(g, SCHIUMA); }
  { const c = new T.CatmullRomCurve3([[.25, .235], [.36, .262], [.452, .2], [.476, .04], [.45, -.12], [.36, -.215], [.25, -.232]].map(q => new T.Vector3(q[0], q[1], 0))), g = new T.TubeGeometry(c, 20, .036, 8); g.scale(1, 1, 1.25); unisci(g, MANICO); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('tipo', new T.Float32BufferAttribute(tipo, 1)); g.setIndex(idx); return g;
}

/* una figura sola per i dettagli piccoli: rosso e verde = pendenza delle gocce di condensa, blu = bollicine, alfa = grana della schiuma */
function grana() {
  const N = 256, d = new Uint8Array(N * N * 4), h = new Float32Array(N * N), b = new Float32Array(N * N), s = new Float32Array(N * N); let seme = 4711; const rnd = () => (seme = seme * 16807 % 2147483647) / 2147483647, w = k => ((k % N) + N) % N;
  const tondo = (o, x, y, r, f) => { for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) { const q = hypot(i, j) / r; if (q < 1) { const k = w(floor(y) + j) * N + w(floor(x) + i); o[k] = max(o[k], f(q)); } } };
  for (let i = 0; i < 620; i++) { const r = 1.6 + Math.pow(rnd(), 5) * 6; tondo(h, rnd() * N, rnd() * N, r, q => sqrt(1 - q * q) * r * .5); }
  for (let c = 0; c < 26; c++) { const x = rnd() * N; for (let y = rnd() * 9; y < N; y += 5 + rnd() * 16) { const r = 1.2 + rnd() * 1.6; tondo(b, x + (rnd() - .5) * 7, y, r, q => .45 + .55 * q); } }
  for (let i = 0; i < 2600; i++) { const r = 1.5 + Math.pow(rnd(), 4) * 7; tondo(s, rnd() * N, rnd() * N, r, q => sqrt(1 - q * q) * (.5 + rnd() * .02 + r * .07)); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = y * N + x, dx = h[y * N + w(x + 1)] - h[y * N + w(x - 1)], dy = h[w(y + 1) * N + x] - h[w(y - 1) * N + x]; d[o * 4] = max(0, min(255, 128 - dx * 62)); d[o * 4 + 1] = max(0, min(255, 128 - dy * 62)); d[o * 4 + 2] = b[o] * 255; d[o * 4 + 3] = min(1, s[o]) * 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}

const TESTA_V = 'attribute float tipo; varying float vTi; varying vec3 vLo, vTa, vSu; varying vec2 vUb;\n';
const CORPO_V = `#include <begin_vertex>
vTi = tipo; vLo = position; vUb = uv;
{ mat3 mB = normalMatrix;
#ifdef USE_INSTANCING
mB = mB * mat3(instanceMatrix);
#endif
vTa = mB * vec3(position.z, 0., -position.x); vSu = mB * vec3(0., 1., 0.); }`;
const TESTA_F = `uniform sampler2D uGr; uniform vec3 uOr, uCi, uTe; uniform float uT; varying float vTi; varying vec3 vLo, vTa, vSu; varying vec2 vUb;
/* il paesaggio visto nel vetro: terra, riga scura degli alberi, orizzonte, cielo */
vec3 intorno(vec3 d, float z) { float h = d.y, m = .05 + .035 * sin(d.x * 9.) * sin(d.z * 7. + 1.) + .02 * sin(d.x * 23. + d.z * 17.); vec3 c = mix(uOr, uCi, smoothstep(0., .55, h)); c = mix(uTe * .55, c, smoothstep(m - z, m + z, h)); return mix(uTe, c, smoothstep(-.1 - z * 2., -.02, h)); }
`;
const NORMALE_F = `#include <normal_fragment_maps>
float vic = 1. - smoothstep(14., 60., vViewPosition.z), alto = vLo.y; vec4 gB = texture2D(uGr, vUb * vec2(2., 1.) + vec2(0., alto * .6)); vec3 tB = normalize(vTa), sB = normalize(vSu);
if (vTi < .5) { vec2 q = vec2(vUb.x * 9., (alto + .262) / .245); q.x += .5 * floor(q.y); float ok = step(0., q.y) * step(q.y, 2.); q = fract(q) * 2. - 1.; float e = max(0., 1. - dot(q, q) * 1.02);
  normal = normalize(normal - (tB * q.x + sB * q.y) * e * ok * 1.5 * (.35 + .65 * vic) + (tB * (gB.r - .502) + sB * (gB.g - .502)) * .8 * vic); }   /* le bugne del vetro, due file, e la condensa */
else if (vTi < 1.5) normal = normalize(normal + (tB * (gB.r - .502) + sB * (gB.g - .502)) * .45 * vic);`;
const FINE_F = `{ vec3 luce = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, V = normalize(vViewPosition), sole = vec3(0.), dS = vec3(0., 1., 0.); float nv = saturate(dot(normal, V)), lm = max(luce.r, max(luce.g, luce.b)); luce /= max(1., lm / 1.05); luce *= mix(1., .5 + .5 * nv * nv, smoothstep(1.05, 2.2, lm));   /* sotto il faro, di notte, la birra non deve diventare bianca */
luce = mix(luce, vec3(dot(luce, vec3(.3, .5, .2))), .4);
#if NUM_DIR_LIGHTS > 0
sole = directionalLights[0].color; dS = directionalLights[0].direction;
#endif
vec3 rW = inverseTransformDirection(reflect(-V, normal), viewMatrix), tW = inverseTransformDirection(refract(-V, normal, .74), viewMatrix);
float F = .04 + .96 * pow(1. - nv, 5.), lampo = pow(max(0., dot(reflect(-V, normal), dS)), 260.) * 3.; vec3 riflesso = intorno(rW, .02), dietro = intorno(tW, .16), panna = vec3(1., .93, .79);
if (vTi > .5 && vTi < 1.5) { float g = texture2D(uGr, vUb).a; outgoingLight = panna * luce * mix(1., .72 + .34 * g, .35 + .65 * vic) + panna * intorno(vec3(0., 1., 0.), .1) * .18; diffuseColor.a = 1.; }
else if (vTi > 1.5) { outgoingLight = mix(dietro * vec3(.86, .95, .92) * .9 + luce * .06, riflesso, min(1., F * 1.6)) + sole * lampo; diffuseColor.a = .62 + .38 * smoothstep(.75, .2, nv); }
else { float fondo = smoothstep(-.276, -.292, alto);
  vec3 birra = vec3(dot(dietro, vec3(.35, .45, .2))) * exp(-vec3(.02, .85, 3.4) * (.5 + .7 * nv)) * 1.15 + luce * vec3(.86, .37, .035) * (.42 + .22 * smoothstep(-.28, .28, alto));
  birra += sole * vec3(1., .46, .06) * .16 * pow(max(0., dot(-V, dS)), 2.);   /* controluce la birra si accende */
  vec2 uB = vUb * vec2(3., 1.) + vec2(0., alto * 1.1 - uT * .16); birra *= 1. + .55 * texture2D(uGr, uB).b * vic * (.4 + nv);
  float orlo = .262 + .018 * sin(vUb.x * 37.7) + .012 * sin(vUb.x * 81.); birra = mix(birra, panna * luce * .95 + panna * dietro * .05, smoothstep(orlo - .02, orlo + .016, alto));   /* la schiuma vista attraverso il vetro */
  vec3 vuoto = dietro * vec3(.8, .92, .86) * .8 + luce * vec3(.1, .085, .05); outgoingLight = mix(mix(birra, vuoto, fondo), riflesso, F) + sole * lampo; diffuseColor.a = 1.; } }
#include <opaque_fragment>`;

export function creaBirre(scene, { sole, cielo, terra }) {
  const geo = forma(), u = { uGr: { value: grana() }, uT: { value: 0 }, uOr: { value: new T.Color() }, uCi: { value: new T.Color() }, uTe: { value: new T.Color() } };
  const mat = new T.MeshLambertMaterial({ transparent: true, depthWrite: true });   /* trasparente solo il manico; prima nella lista dei triangoli il boccale, poi la schiuma e il manico */
  mat.onBeforeCompile = q => { Object.assign(q.uniforms, u); q.vertexShader = TESTA_V + q.vertexShader.replace('#include <begin_vertex>', CORPO_V); q.fragmentShader = q.fragmentShader.replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>\n' + TESTA_F).replace('#include <normal_fragment_maps>', NORMALE_F).replace('#include <opaque_fragment>', FINE_F); };
  /* i colori del paesaggio seguono la scena: se arriva l'acquazzone o cambia la luce, cambia anche il riflesso */
  const luci = () => { u.uOr.value.copy(scene.fog ? scene.fog.color : scene.background); u.uCi.value.copy(scene.background.isColor ? scene.background : u.uOr.value); u.uTe.value.copy(terra).multiply(_c.copy(sole.color).multiplyScalar(sole.intensity * .2).add(_d.copy(cielo.color).multiplyScalar(cielo.intensity * .22))); };
  const _c = new T.Color(), _d = new T.Color(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(1, 1, 1);
  const strato = n => { const m = new T.InstancedMesh(geo, mat, max(1, n)); m.frustumCulled = false; m.castShadow = true; m.count = 0; m.userData.o3 = 'Birre'; scene.add(m); return m; };
  luci();
  return { geo, mat, luci, strato, tempo: t => { u.uT.value = t % 1000; },
    /* le birre da prendere: si disegnano solo quelle rimaste e vicine */
    pista(lista) { const posti = [...new Set(lista)], m = strato(posti.length); return cam => { let k = 0; for (const b of posti) { if (!b.visible || b.position.distanceToSquared(cam) > LONTANO * LONTANO) continue; m.setMatrixAt(k++, _m.compose(b.position, _q.setFromEuler(_e.set(b.incl || 0, b.giro, 0)), _s)); } m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; }; } };
}
