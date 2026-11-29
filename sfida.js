// v184 · Sfida dal vivo fino a 4 piloti, come in EDT Kingdom: niente collegamento diretto tra i telefoni,
// tutto passa da un database Firebase (progetto edt-kingdom, sezione separata "giro"), quindi funziona anche in 4G/5G.
// Ogni sfida e' /giro/sfide/<id>: t (creata), cerca (1 se aperta a sconosciuti), p/<pid> {n, r, m, v, num, liv, j (entrato), t (vivo)},
// go {n, mode, seed} (gara numero n), rdy/<pid> = n, st = n (via), x/<pid> {s, d, v, l, k, n} (posizione), e/<pid> {n, w, tm, c, s, j} (arrivo).
// Lettura dal vivo con EventSource (si ricollega da solo se la linea cade), scrittura con fetch.
const DB = 'https://edt-kingdom-default-rtdb.europe-west1.firebasedatabase.app/giro/';
const ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
const rid = n => Array.from({ length: n }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
export const MAX = 4;
export const me = (() => { try { let p = sessionStorage.getItem('edt-sfida-pid'); if (!p) { p = rid(8); sessionStorage.setItem('edt-sfida-pid', p); } return p; } catch { return rid(8); } })();
const req = (path, method = 'GET', val) => fetch(DB + path + '.json', { method, body: val === undefined ? undefined : JSON.stringify(val), keepalive: method !== 'GET' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });

let room = null;   // { id, es, m, hb, cerca, sent: {k: ms}, k, rtt, seen: {pid: {at, k}} }
let onState = () => {};
export const on = fn => { onState = fn; };
export const id = () => room?.id || '';
export const inRoom = () => !!room;
export const state = () => room?.m || {};
export const rtt = () => room?.rtt || 0;
export const seenAt = pid => room?.seen[pid]?.at || 0;

function listen(r) {
  const es = new EventSource(DB + 'sfide/' + r.id + '.json');
  const set = (path, data, merge) => {
    const ks = path.split('/').filter(Boolean);
    if (!ks.length) { r.m = merge ? { ...r.m, ...data } : (data || {}); return; }
    let o = r.m; for (const k of ks.slice(0, -1)) o = o[k] = o[k] && typeof o[k] === 'object' ? o[k] : {};
    const last = ks[ks.length - 1];
    if (merge) o[last] = { ...(o[last] || {}), ...data }; else if (data === null) delete o[last]; else o[last] = data;
  };
  for (const ev of ['put', 'patch']) es.addEventListener(ev, e => {
    if (room !== r) return;
    try { const d = JSON.parse(e.data); set(d.path, d.data, ev === 'patch'); } catch { return; }
    const now = performance.now(), x = r.m.x || {};
    for (const pid in x) { const k = x[pid]?.k; if (k == null) continue; const sv = r.seen[pid]; if (!sv || sv.k !== k) r.seen[pid] = { at: now, k }; }
    const mine = x[me]; if (mine && r.sent[mine.k]) { r.rtt = r.rtt ? r.rtt * .7 + (now - r.sent[mine.k]) * .3 : now - r.sent[mine.k]; delete r.sent[mine.k]; }
    try { onState(r.m); } catch (err) { console.warn('sfida', err); }
  });
  return es;
}
function enter(rid_, info, cerca) {
  leave(true);
  const r = { id: rid_, m: {}, sent: {}, k: 0, rtt: 0, seen: {}, cerca, hb: 0 };
  room = r; r.es = listen(r);
  r.hb = setInterval(() => { if (room !== r) return; req('sfide/' + r.id + '/p/' + me + '/t', 'PUT', Date.now()).catch(() => {}); if (r.cerca && isHost()) advertise(); }, 5000);
  return r;
}
const pinfo = info => ({ ...info, n: String(info.n || 'PILOTA').slice(0, 16), t: Date.now() });

// presenti: entrati e vivi negli ultimi 20 s (o che stanno correndo), in ordine di arrivo
export function players(m = state()) {
  const p = m.p || {}, now = Date.now();
  return Object.keys(p).filter(k => p[k] && (now - (p[k].t || 0) < 20000 || k === me)).sort((a, b) => (p[a].j || 0) - (p[b].j || 0) || (a < b ? -1 : 1));
}
export const host = (m = state()) => players(m)[0] || '';
export const isHost = () => !!room && host() === me;

// crea una sfida nuova (per un amico, o aperta a chi cerca)
export async function create(info, cerca = false) {
  const nid = rid(8);
  await req('sfide/' + nid, 'PUT', { t: Date.now(), cerca: cerca ? 1 : 0, p: { [me]: { ...pinfo(info), j: Date.now() } } });
  enter(nid, info, cerca);
  if (cerca) advertise();
  return nid;
}
// entra nella sfida di un altro: false se piena o sparita
export async function join(rid_, info) {
  const d = await req('sfide/' + rid_);
  if (!d || !d.p) throw new Error('sparita');
  if (Date.now() - (d.t || 0) > 6 * 3600e3) throw new Error('scaduta');
  if (players(d).length >= MAX && !d.p[me]) throw new Error('piena');
  await req('sfide/' + rid_ + '/p/' + me, 'PUT', { ...pinfo(info), j: d.p[me]?.j || Date.now() });
  const d2 = await req('sfide/' + rid_ + '/p');
  const tmp = { p: d2 || {} };
  if (players(tmp).indexOf(me) >= MAX) { req('sfide/' + rid_ + '/p/' + me, 'DELETE').catch(() => {}); throw new Error('piena'); }
  enter(rid_, info, !!d.cerca);
  return true;
}
// cerca avversario: entra nella prima sfida aperta con posto, altrimenti ne apre una e aspetta
export async function search(info) {
  let list = {}; try { list = await req('cerca') || {}; } catch {}
  const now = Date.now();
  const open = Object.entries(list).filter(([k, v]) => v && now - (v.t || 0) < 15000 && (v.c || 0) < MAX && !v.g).sort((a, b) => (b[1].c || 0) - (a[1].c || 0));
  for (const [k, v] of open) { try { await join(k, info); return k; } catch {} }
  for (const [k, v] of Object.entries(list)) if (!v || now - (v.t || 0) > 60000) req('cerca/' + k, 'DELETE').catch(() => {});   // pulizia
  return create(info, true);
}
function advertise() {
  if (!room?.cerca) return;
  const m = room.m, n = players(m).length, racing = !!m.go && !allEnded(m);
  if (n >= MAX || racing) req('cerca/' + room.id, 'DELETE').catch(() => {});
  else req('cerca/' + room.id, 'PUT', { t: Date.now(), c: n }).catch(() => {});
}
export function allEnded(m = state()) { const n = m.go?.n; if (!n) return true; const e = m.e || {}; return players(m).every(pid => e[pid]?.n === n); }
export function setInfo(info) { if (room) req('sfide/' + room.id + '/p/' + me, 'PATCH', pinfo(info)).catch(() => {}); }
export function go(mode, seed) { if (!room) return; const n = (room.m.go?.n || 0) + 1; req('sfide/' + room.id + '/go', 'PUT', { n, mode, seed }).catch(() => {}); if (room.cerca) req('cerca/' + room.id, 'DELETE').catch(() => {}); return n; }
export function ready(n) { if (room) req('sfide/' + room.id + '/rdy/' + me, 'PUT', n).catch(() => {}); }
export function startRace(n) { if (room) req('sfide/' + room.id + '/st', 'PUT', n).catch(() => {}); }
let lastPos = 0;
export function pos(o, n) {
  if (!room) return; const now = performance.now(); if (now - lastPos < 120) return; lastPos = now;
  const k = ++room.k; room.sent[k] = now; if (k % 50 === 0) for (const q in room.sent) if (now - room.sent[q] > 8000) delete room.sent[q];
  req('sfide/' + room.id + '/x/' + me, 'PUT', { ...o, k, n }).catch(() => {});
}
export function end(res, n) { if (room) req('sfide/' + room.id + '/e/' + me, 'PUT', { ...res, n }).catch(() => {}); }
// esce dalla sfida (silent: senza toccare il database, usato quando si entra in un'altra)
export function leave(silent) {
  const r = room; if (!r) return; room = null;
  try { r.es.close(); } catch {} clearInterval(r.hb);
  if (silent === true) return;
  const left = players(r.m).filter(p => p !== me);
  if (!left.length) { req('sfide/' + r.id, 'DELETE').catch(() => {}); req('cerca/' + r.id, 'DELETE').catch(() => {}); }
  else req('sfide/' + r.id + '/p/' + me, 'DELETE').catch(() => {});
}
addEventListener('pagehide', () => { if (room) { const r = room; fetch(DB + 'sfide/' + r.id + '/p/' + me + '/t.json', { method: 'PUT', body: '0', keepalive: true }).catch(() => {}); } });
