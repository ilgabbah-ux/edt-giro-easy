/* v225 · L'OBIETTIVO: quello che ti arriva in faccia. Gocce che fanno da lente (dentro si vede la pista capovolta, come nelle gocce vere), fango in rilievo che cola, rami.
   Le forme si disegnano una volta sola all'avvio, in rilievo e con la luce; in gara si incollano e basta. Tutto sta in un canvas 2D sopra la gara. */
const { random, sin, cos, min, max, hypot, PI, atan2, round, floor, exp, sqrt } = Math, TAU = PI * 2;
const tela = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* luce: 0..1 quanto e' illuminata la scena (notte .3); rgb: colore del fango */
export function creaObiettivo(cv, gara, { luce = 1, rgb = [82, 50, 30], foglie = null } = {}) {
  const x = cv.getContext('2d'), G = [], N = 128; let W = 1, H = 1, sporco = false, giro = 0, lento = false, cara = 0;
  const VISTA = tela(144, 80), vx = VISTA.getContext('2d'); vx.imageSmoothingQuality = 'medium'; let vista = false;
  const misura = () => { const q = lento ? .5 : .85; W = cv.width = max(2, round(innerWidth * q)); H = cv.height = max(2, round(innerHeight * q)); };
  addEventListener('resize', misura); misura();

  /* ---- gocce d'acqua: contorno un po' storto, orlo scuro sopra e chiaro sotto, riflesso ---- */
  const ACQUA = Array.from({ length: 6 }, (_, n) => { const a = .05 + n * .012, f1 = random() * TAU, f2 = random() * TAU, R = t => (1 + a * sin(2 * t + f1) + a * .6 * sin(3 * t + f2)) * .9;
    const via = new Path2D(); for (let i = 0; i <= 40; i++) { const t = i / 40 * TAU, r = R(t) * .97; via[i ? 'lineTo' : 'moveTo'](cos(t) * r, sin(t) * r); } via.closePath();
    const c = tela(N), k = c.getContext('2d'), im = k.createImageData(N, N), D = im.data;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = (i + .5) / N * 2 - 1, v = (j + .5) / N * 2 - 1, p = hypot(u, v) / R(atan2(v, u)); if (p >= 1.03) continue;
      const orlo = max(0, (p - .62) / .38), su = -v / max(.01, hypot(u, v)), scuro = orlo ** 2.2 * (.42 + .3 * su), chiaro = orlo ** 3 * max(0, -su) * .5;
      const h1 = exp(-(((u + .34) / .17) ** 2 + ((v + .42) / .1) ** 2)), h2 = exp(-(((u - .3) / .3) ** 2 + ((v - .55) / .09) ** 2)) * .4, l = min(1, (h1 + h2 + chiaro) * (.25 + .75 * luce));
      const al = min(1, scuro + l) * min(1, (1.03 - p) * 14), m = l / max(.001, scuro + l), o = (j * N + i) * 4; D[o] = 14 + 241 * m; D[o + 1] = 20 + 235 * m; D[o + 2] = 25 + 230 * m; D[o + 3] = al * 255; }
    k.putImageData(im, 0, 0); return { via, c }; });

  /* ---- fango: una botta con le punte e i pallini intorno, in rilievo e lucida di bagnato ---- */
  const M = 176, FANGO = Array.from({ length: 8 }, (_, n) => { const F = new Float32Array(M * M), grumi = n > 4;
    const palla = (px, py, r) => { const R = r * M / 2, cx = (px + 1) * M / 2, cy = (py + 1) * M / 2; for (let j = max(0, floor(cy - R)); j < min(M, cy + R); j++) for (let i = max(0, floor(cx - R)); i < min(M, cx + R); i++) { const d = 1 - ((i - cx) ** 2 + (j - cy) ** 2) / (R * R); if (d > 0) F[j * M + i] += d * d; } };
    /* corpo a grumi irregolari, piu' lungo nel verso in cui e' arrivato (asse x) */
    for (let i = 0; i < 16; i++) { const t = random() * TAU, d = sqrt(random()) * (grumi ? .2 : .3); palla(cos(t) * d * 1.35, sin(t) * d * .85, .09 + random() * .17); }
    for (let i = 0; i < 26; i++) { const t = random() * TAU, d = sqrt(random()) * .42; palla(cos(t) * d * 1.2, sin(t) * d * .8, .02 + random() * .05); }   /* sassolini e zolle: la terra non e' liscia */
    /* lingue: poche, storte, di lunghezze diverse e quasi tutte da una parte */
    for (let i = 0, m = grumi ? 4 : 8; i < m; i++) { let t = (random() + random() - 1) * 2.5 + (random() < .22 ? PI : 0), px = cos(t) * .24, py = sin(t) * .18; const L = .12 + random() ** 1.6 * (grumi ? .25 : .5), w = .05 + random() * .07; for (let q = 0; q < L; q += .025) { t += (random() - .5) * .28; px += cos(t) * .025; py += sin(t) * .025; palla(px, py, w * (1 - q / L * .6)); } if (random() < .6) palla(px, py, w * (.7 + random() * .5)); }
    /* pallini staccati, fitti vicino e radi lontano */
    for (let i = 0; i < 26; i++) { const t = (random() + random() - 1) * 2.8, d = .42 + random() ** 1.5 * .5, r = .012 + random() ** 3 * .07; palla(cos(t) * d, sin(t) * d * .85, r); if (r > .04) palla(cos(t) * (d + r), sin(t) * (d + r) * .85, r * .6); }
    const A = new Float32Array(M * M); for (let i = 0; i < A.length; i++) A[i] = 1 - exp(-F[i] * 1.05) + (F[i] > .3 ? (random() - .5) * .06 : 0);
    const c = tela(M), k = c.getContext('2d'), im = k.createImageData(M, M), D = im.data, L0 = .3 + .7 * luce;
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) { const o = j * M + i, f = F[o]; if (f < .03) continue; const gx = (A[o + 1] - A[o - 1]) * 6.5, gy = (A[o + M] - A[o - M]) * 6.5, l = 1 / hypot(gx, gy, 1), nx = -gx * l, ny = -gy * l, dif = max(0, -.45 * nx - .62 * ny + .64 * l), sp = max(0, -.3 * nx - .46 * ny + .84 * l) ** 40 * .42, b = (.2 + .95 * dif) * L0 * (.86 + .14 * A[o]);
      const q = o * 4; D[q] = min(255, rgb[0] * b + sp * 235 * L0); D[q + 1] = min(255, rgb[1] * b + sp * 225 * L0); D[q + 2] = min(255, rgb[2] * b + sp * 210 * L0); D[q + 3] = min(1, (f - .03) * 5) * (190 + 60 * min(1, f * 1.5)); }
    k.putImageData(im, 0, 0); return c; });
  const tinta = (b, a) => `rgba(${rgb.map(v => round(v * b * (.3 + .7 * luce)))},${a})`;

  /* dove cade: le macchie grosse lasciano libero il centro, dove guardi la pista */
  const posto = grossa => { let px, py, n = 0; do { px = random(); py = .06 + random() * .9; } while (grossa && ++n < 12 && ((px - .5) / .2) ** 2 + ((py - .5) / .34) ** 2 < 1); return [px * W, py * H]; };
  const goccia = (r, vita, torba = 0, p = posto(r > .02)) => G.push({ k: 0, x: p[0], y: p[1], r: r * H, vita, eta: 0, f: floor(random() * 6), fermo: random() * .7, sc: random() * 9, vy: 0, torba, tr: 0 });
  function splat(tipo, n, lato = 0) {
    for (let i = 0; i < n && G.length < 110; i++) {
      if (tipo === 'leaf') { const sx = lato < 0; G.push({ k: 2, x: sx ? -.06 * W : 1.06 * W, y: H * (.15 + random() * .6), vx: (sx ? 1 : -1) * W * (2.6 + random() * 1.6), vy: (random() - .5) * H * .5, r: H * (.05 + random() * .07), vita: .6, rot: (random() - .5) * 1.2, cella: floor(random() * 4), sp: sx ? 1 : -1 }); continue; }
      if (tipo === 'mud') { const g = random() < .34, r = g ? .07 + random() * .075 : .018 + random() * .035, p = posto(g); G.push({ k: 1, x: p[0], y: p[1], r: r * H, vita: (g ? 2.2 : 1.6) + random() * 1.8, eta: 0, f: floor(random() * 8), rot: atan2(p[1] - H * .6, p[0] - W * .5) + (random() - .5) * .9, g, cola: 0, colaV: g && random() < .5 ? .35 + random() * .5 : 0 }); continue; }
      const u = random(), torba = tipo === 'torba' ? .5 : 0; goccia(tipo === 'pioggia' ? (u < .2 ? .02 + random() * .012 : .006 + random() * .009) : u < .1 ? .05 + random() * .03 : u < .38 ? .022 + random() * .02 : .005 + random() * .01, u < .1 && tipo !== 'pioggia' ? .9 + random() * .6 : 1.6 + random() * 2, torba);
    } }

  function acqua(d, dt, vel) {   /* sta ferma, poi scivola a scatti; in velocita' l'aria la spinge in fuori. Lascia una fila di goccioline */
    const gr = d.r / H; d.fermo -= dt * (1 + vel * .05); if (d.fermo < 0 && gr > .013) { d.vy += (H * (.12 + gr * 5) - d.vy) * min(1, dt * 5); if (random() < dt * .9) { d.fermo = .15 + random() * .5; } } else d.vy *= max(0, 1 - dt * 9);
    const y0 = d.y; d.y += d.vy * dt; d.x += (sin(d.y / H * 26 + d.sc) * d.vy * .22 + (d.x / W - .5) * (gr > .013 ? vel * W * .004 : 0)) * dt; d.tr += d.y - y0;
    if (d.tr > d.r * 1.9 && G.length < 104) { d.tr = 0; d.r *= .95; goccia(d.r / H * (.13 + random() * .16), .5 + random() * .7, d.torba, [d.x + (random() - .5) * d.r * .3, d.y - d.r * 1.25]); }
    const fine = min(1, d.vita * 2.4), colpo = 1 - .55 * exp(-d.eta * 26) + .3 * exp(-(((d.eta - .07) / .035) ** 2)), al = .25 + .75 * fine, r = d.r * colpo * (.55 + .45 * fine), st = min(.55, d.vy / H * 1.6), F = ACQUA[d.f];
    x.save(); x.translate(d.x, d.y); x.scale(r * (1 - st * .25), r * (1 + st)); x.globalAlpha = al;
    if (r > 3.5 && vista) { x.save(); x.clip(F.via); const sw = 84, sh = 46; x.drawImage(VISTA, max(0, min(144 - sw, (1 - d.x / W) * 144 - sw / 2)), max(0, min(80 - sh, (1 - d.y / H) * 80 - sh / 2)), sw, sh, -1, -1, 2, 2); if (d.torba) { x.fillStyle = tinta(1, d.torba); x.fillRect(-1, -1, 2, 2); } x.restore(); }
    x.drawImage(F.c, -1, -1, 2, 2); x.restore(); }

  function fango(d, dt, vel) {   /* si spiaccica, resta attaccato, poi la colata scende sotto la macchia */
    const fine = min(1, d.vita * 1.8), sp = 1 - exp(-d.eta * 34), al = fine; if (d.eta > .25 && d.colaV) d.cola += (d.colaV * 2.1 - d.cola) * min(1, dt * .75); if (d.g) d.y += H * .012 * dt;
    x.save(); x.globalAlpha = al; x.translate(d.x, d.y);
    if (d.cola > .1) { const L = d.r * (.2 + d.cola), w = d.r * .06, ox = d.r * (.3 * sin(d.rot * 7)); x.fillStyle = tinta(.72, 1); x.beginPath(); x.moveTo(ox - w * 2.6, 0); x.quadraticCurveTo(ox - w * .6, L * .45, ox - w * .8, L - w); x.bezierCurveTo(ox - w * 2.1, L + w * 2.6, ox + w * 2.1, L + w * 2.6, ox + w * .8, L - w); x.quadraticCurveTo(ox + w * .6, L * .45, ox + w * 2.6, 0); x.fill(); x.strokeStyle = `rgba(255,240,215,${.3 * luce + .04})`; x.lineWidth = max(1, w * .3); x.lineCap = 'round'; x.beginPath(); x.moveTo(ox - w * .5, L); x.lineTo(ox - w * .55, L + w * .5); x.stroke(); }
    x.rotate(d.rot); const r = d.r * (.35 + .65 * sp) * 1.25; x.drawImage(FANGO[d.f], -r, -r, r * 2, r * 2); x.restore(); }

  function ramo(d) { const al = .95 * min(1, d.vita * 6); x.save(); x.translate(d.x, d.y); x.rotate(d.rot);
    if (foglie?.complete && foglie.naturalWidth) { const hw = foglie.naturalWidth / 2, sz = d.r * 9; x.scale(d.sp, 1); for (const [off, a2] of [[-.22, .3], [-.1, .55], [0, 1]]) { x.globalAlpha = al * a2 * .55; x.drawImage(foglie, (d.cella % 2) * hw, floor(d.cella / 2) * hw, hw, hw, -sz / 2 + off * sz, -sz / 2, sz, sz); } }   /* tre copie in scia: il ramo passa veloce e sfocato */
    else { x.fillStyle = `rgba(46,84,34,${al})`; x.beginPath(); x.ellipse(0, 0, d.r * 2.6, d.r * .55, 0, 0, 7); x.fill(); }
    x.restore(); }

  return { splat, gocce: G,
    pulisci() { G.length = 0; },
    lava() { for (const d of G) if (d.k === 1) d.vita = min(d.vita, .5 + random() * .4); },   /* entri nell'acqua: il fango si lava via */
    leggero() { if (!lento) { lento = true; misura(); } },
    /* da chiamare subito dopo il disegno della gara: tiene una copia piccola e capovolta della scena, quella che si vede dentro le gocce */
    guarda() { if (cara > 1 && vista || !G.some(d => d.k === 0 && d.r > 3.5) || giro++ % (lento ? 6 : 3)) return; const t0 = performance.now(); vx.setTransform(-1, 0, 0, -1, 144, 80); vx.drawImage(gara, 0, 0, 144, 80); vista = true; if (performance.now() - t0 > 4) cara++; },   /* cara: su certi telefoni copiare la scena ferma il gioco; dopo due volte le gocce tengono l'ultima immagine */
    disegna(dt, vel, presto = 1) { if (!G.length) { if (sporco) { x.clearRect(0, 0, W, H); sporco = false; } return; }
      x.clearRect(0, 0, W, H); sporco = true; const aria = (1 + vel / 12) * .5 * presto;
      for (const k of [1, 0, 2]) for (let i = G.length - 1; i >= 0; i--) { const d = G[i]; if (d.k !== k) continue; d.vita -= dt * (k === 2 ? 1 : aria); if (d.vita <= 0 || d.y > H * 1.1) { G.splice(i, 1); continue; } d.eta += dt; if (k === 2) { d.x += d.vx * dt; d.y += d.vy * dt; ramo(d); } else (k ? fango : acqua)(d, dt, vel); } } };
}
