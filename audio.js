// EDT Giro Easy · v18
// Audio: incitamenti MP3 (mai sovrapposti), motore sintetizzato ed effetti.
// Tutto parte dopo il primo tocco dell'utente, come richiedono i browser.

import { createRadio } from './radio.js?v=73322af3';   // v240 · la diretta di Radio EDT

// v89 · voci caricate dopo il menu (il gioco si apre prima); chi le usa aspetta vociReady
let VOCI = {};
let vociP = null;   // v107.2 · le voci arrivano al primo tocco (o dopo 12 s), non durante il caricamento del menu
const vociReady = () => vociP || (vociP = import('./voci.js?v=ac86f558').then(m => { VOCI = m.VOCI; }).catch(() => { vociP = null; }));

const VOICE_FILES = {
  vai: 'audio/vai-ciccio.mp3',
  success: 'audio/cosi-si-fa.mp3',
  gas: 'audio/dai-gas.mp3',
};

let ctx = null, master = null, sfxBus = null, voiceBus = null;
let enabled = true;
const buffers = new Map();
let loading = null, voiceSource = null, voiceGeneration = 0;
let engine = null, noiseBuffer = null, duckBus = null, voiceEnd = 0;
const VOICE_URLS = { vai: 'audio/vai-ciccio.mp3', success: 'audio/cosi-si-fa.mp3', gas: 'audio/dai-gas.mp3', yeehaw: 'audio/voce-yeehaw.mp3', campa: 'audio/voce-campa-giu.mp3' };
// Riproduce una voce: ferma l'eventuale voce precedente e abbassa motore ed effetti per la sua durata.
function playVoice(buf) {
  stopVoice();
  const src = ctx.createBufferSource(); src.buffer = buf; src.connect(voiceBus);
  voiceSource = src; voiceEnd = ctx.currentTime + buf.duration;
  const t0 = ctx.currentTime;
  src.onended = () => { dbg('fine voce dopo ' + (ctx.currentTime - t0).toFixed(2) + 's'); if (voiceSource === src) voiceSource = null; };
  src.start();
  const t = ctx.currentTime;
  duckBus.gain.cancelScheduledValues(t);
  duckBus.gain.setTargetAtTime(.28, t, .03);
  duckBus.gain.setTargetAtTime(1, t + buf.duration, .2);
}
// Diagnosi (pannello #debug): ultimi eventi audio.
const dlog = [];
function dbg(msg) { dlog.push((performance.now() / 1000).toFixed(1) + ' ' + msg); if (dlog.length > 8) dlog.shift(); }
export function debugInfo() {
  return { state: ctx ? ctx.state : 'nessun contesto', enabled, song: music ? (music.src ? 'suona ' + music.style.file : 'in attesa ' + music.style.file) : 'nessuna', voci: [...buffers.keys()].join(','), extra: Object.entries(extraState).map(([k, v]) => k + ':' + (v ? 'ok' : v === null ? 'NO' : '?')).join(' '), log: dlog };
}
const voiceBusy = () => voiceSource && ctx && ctx.currentTime < voiceEnd;
// Piano B se il contesto audio non parte (alcuni browser): elemento <audio> classico.
function playHtml(key) {
  try { const a = new Audio(VOCI[key] ? 'data:audio/mpeg;base64,' + VOCI[key] : VOICE_URLS[key]); a.volume = 1; a.play().catch(() => {}); } catch {}
}

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    // iPhone/iPad: senza questo, con l'interruttore del silenzioso attivo il gioco resta muto.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = enabled ? 1 : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    // duckBus: motore ed effetti passano di qui e si abbassano mentre parla una voce.
    duckBus = ctx.createGain(); duckBus.gain.value = 1; duckBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = .55; sfxBus.connect(duckBus);
    voiceBus = ctx.createGain(); voiceBus.gain.value = 1.35; voiceBus.connect(master);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    loadRealEngine();
    // v106.2 · tornando nel gioco (cambio app, schermo spento) l'audio riparte al primo tocco
    const wake = () => { if (ctx && enabled && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); };
    // v109.7 · gioco in secondo piano (altra app, schermo spento, altra scheda): silenzio totale; al ritorno riprende
    const sleep = () => { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) sleep(); else wake(); if (radioWant) radioSync(); });
    window.addEventListener('pagehide', sleep);
    for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, wake, { passive: true, capture: true });
  }
  // v106.2 · anche 'interrupted' (iPhone dopo una chiamata, un'altra app o lo schermo spento): si riprende
  if (enabled && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {});
  return ctx;
}

export function unlock() {
  if (!ensure()) return;
  loadVoices().catch(() => {});
}

export function setEnabled(v) {
  enabled = v;
  try { if (ctx) { if (v) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {}); } else ctx.suspend().catch(() => {}); } } catch {}   // v109.8 · audio spento = motore audio fermo (non solo volume a zero): meno lavoro per il telefono
  if (master) master.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, .03);
  if (!v) stopVoice();
  if (radioWant && ctx) radioSync();
}
export function isEnabled() { return enabled; }

function loadVoices() {
  if (loading) return loading;
  loading = vociReady().then(() => Promise.all(Object.entries(VOICE_FILES).map(async ([key, url]) => {
    if (VOCI[key]) {
      const bin = atob(VOCI[key]), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      buffers.set(key, await ctx.decodeAudioData(bytes.buffer));
      return;
    }
    const res = await fetch(url);
    if (!res.ok) throw Error('audio');
    const buf = await res.arrayBuffer();
    buffers.set(key, await ctx.decodeAudioData(buf));
  }))).catch(e => { loading = null; throw e; });
  return loading;
}

export function stopVoice() {
  voiceGeneration++;
  if (voiceSource) { try { voiceSource.stop(); } catch {} voiceSource = null; }
}

// Sceglie la clip in base al testo dell'incitamento. Non sovrappone mai le voci.
export async function speak(text) {
  if (!enabled || !ensure()) return false;
  const generation = voiceGeneration;
  try {
    const key = /gas/i.test(text) ? 'gas' : /così|cosi/i.test(text) ? 'success' : 'vai';
    dbg('speak ' + key + ' ' + ctx.state);
    if (ctx.state !== 'running') { playHtml(key); return true; }
    await loadVoices();
    if (!enabled || generation !== voiceGeneration || voiceBusy()) return false;
    playVoice(buffers.get(key));
    return true;
  } catch { return false; }
}

// ---------- Effetti ----------
function env(node, t, a, peak, d) {
  node.gain.setValueAtTime(0.0001, t);
  node.gain.exponentialRampToValueAtTime(peak, t + a);
  node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function tone(freq, dur = .1, type = 'triangle', vol = .25, when = 0, slideTo = null) {
  if (!enabled || !ensure()) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  env(g, t, .006, vol, dur);
  o.connect(g); g.connect(sfxBus);
  o.start(t); o.stop(t + dur + .05);
}
function noise(dur = .2, freq = 1200, q = 1, vol = .3, type = 'bandpass', when = 0, sweepTo = null) {
  if (!enabled || !ensure()) return;
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = ctx.createGain(); env(g, t, .005, vol, dur);
  src.connect(f); f.connect(g); g.connect(sfxBus);
  src.start(t, Math.random() * .5); src.stop(t + dur + .05);
}

// ---------- Voci extra: "Campa giù!" e "Yee-haw!" ----------
// Se esistono audio/campa-giu.mp3 e audio/yeehaw.mp3 li usa; altrimenti la voce sintetica del dispositivo.
const EXTRA = {
  campa: { file: 'audio/voce-campa-giu.mp3', text: 'Campa giù!', lang: 'it-IT', pitch: .85, rate: 1.15 },
  yeehaw: { file: 'audio/voce-yeehaw.mp3', text: 'Yee-haaaw!', lang: 'en-US', pitch: 1.5, rate: 1.05 },
  acqua: { file: null, text: 'Acqua?! Ma sei matto?', lang: 'it-IT', pitch: 1.1, rate: 1.2 },
};
const extraState = {};
async function loadExtra(key) {
  if (extraState[key] !== undefined) return extraState[key];
  extraState[key] = null;
  await vociReady();
  // Voci incorporate: decodifica diretta, senza rete.
  if (VOCI[key]) {
    try {
      const bin = atob(VOCI[key]), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      extraState[key] = await ctx.decodeAudioData(bytes.buffer);
      return extraState[key];
    } catch (e) { console.warn('EDT voce incorporata non decodificata:', key, e); }
  }
  if (!EXTRA[key].file) return null;
  try {
    const res = await fetch(EXTRA[key].file, { method: 'GET' });
    if (!res.ok) { console.warn('EDT voce non trovata:', EXTRA[key].file, res.status); return null; }
    extraState[key] = await ctx.decodeAudioData(await res.arrayBuffer());
  } catch (e) { extraState[key] = null; console.warn('EDT voce non caricata:', key, e); }
  return extraState[key];
}
// Senza un MP3 registrato non usiamo voci sintetiche (suonano finte): solo un effetto sonoro.
function fallbackSfx(key) {
  if (key === 'yeehaw') { noise(.08, 3000, 1, .35, 'highpass'); tone(700, .18, 'sine', .14, .08, 1400); tone(1400, .22, 'sine', .12, .26, 900); }
  else if (key === 'campa') { tone(1500, .55, 'sine', .14, 0, 380); noise(.5, 900, .7, .12, 'bandpass', 0, 300); }
  else if (key === 'acqua') sfx.water();
}
let lastSay = 0;
export async function say(key) {
  dbg('say ' + key + ' (audio ' + (enabled ? 'on' : 'off') + ', ' + (ctx ? ctx.state : '-') + ')');
  if (!enabled || !ensure() || !EXTRA[key]) return;
  const now = performance.now();
  if (now - lastSay < 1200) return;
  lastSay = now;
  let buf = extraState[key];
  if (buf === undefined || (buf === null && VOCI[key])) { extraState[key] = undefined; buf = await loadExtra(key); }
  if (ctx.state !== 'running' && VOICE_URLS[key]) { dbg('-> html ' + key); playHtml(key); }
  else if (buf) { dbg('-> play ' + key + ' ' + buf.duration.toFixed(2) + 's'); playVoice(buf); }
  else { dbg('-> NESSUN BUFFER ' + key); fallbackSfx(key); }
}
// Prova voci: le fa sentire tutte una dopo l'altra (pulsante nel menu).
export async function testVoices(onStep) {
  if (!ensure()) return;
  try { await ctx.resume(); } catch {}
  await loadVoices().catch(() => {});
  for (const k of Object.keys(EXTRA)) await loadExtra(k);
  const seq = [['vai', buffers.get('vai')], ['success', buffers.get('success')], ['gas', buffers.get('gas')], ['yeehaw', extraState.yeehaw], ['campa', extraState.campa]];
  for (const [k, b] of seq) {
    onStep?.(k, !!b, ctx.state);
    dbg('prova ' + k + ' ' + (b ? b.duration.toFixed(2) + 's' : 'MANCANTE') + ' ' + ctx.state);
    if (b) { playVoice(b); await new Promise(r => setTimeout(r, b.duration * 1000 + 350)); }
  }
  onStep?.('fine', true, ctx.state);
}
// v145 · Giro di prova: le spiegazioni con la voce del Gabbah (MP3 in audio/scuola/, caricati quando parte la scuola)
const schoolBuf = new Map();
function schoolClip(key) {
  if (schoolBuf.has(key)) return schoolBuf.get(key);
  const p = fetch('audio/scuola/' + key + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && ensure() ? ctx.decodeAudioData(b) : null).catch(() => null);
  schoolBuf.set(key, p); return p;
}
export function preloadSchool(keys) { if (ensure()) for (const k of keys) schoolClip(k); }
export async function saySchool(key) {
  if (!enabled || !ensure()) return 0;
  const buf = await schoolClip(key);
  if (!buf || !enabled) return 0;
  playVoice(buf); return buf.duration;
}
// ---------- Battute dei piloti (voci registrate su ElevenLabs) ----------
// Chiavi: <pilota>_start (partenza), <pilota>_hit (botta), <pilota>_win (arrivo).
// v80 · le battute (670 KB) si caricano dopo il menu, non bloccano l'avvio
let VOCI_PILOTI = {}, vpLoad = null;
export function loadRiderVoices() { return vpLoad || (vpLoad = import('./voci-piloti.js?v=58b11a40').then(m => { VOCI_PILOTI = m.VOCI_PILOTI; }).catch(() => { vpLoad = null; })); }
// v116 · prima apertura più leggera: le voci (≈1,3 MB) non si scaricano più nel menu ma dopo il via del primo giro
let voicesAsked = false;
export function voicesSoon() { if (voicesAsked) return; voicesAsked = true; setTimeout(vociReady, 2500); setTimeout(loadRiderVoices, 30000); }
setTimeout(voicesSoon, 90000);   // se resti nel menu, arrivano comunque con calma
const riderBuf = new Map();
export const hasRiderVoice = key => !!VOCI_PILOTI[key];
function decodeRider(key) {
  if (riderBuf.has(key)) return riderBuf.get(key);
  if (!vpLoad || !Object.keys(VOCI_PILOTI).length) return loadRiderVoices().then(() => Object.keys(VOCI_PILOTI).length ? decodeRider(key) : null);
  if (!ctx || !VOCI_PILOTI[key]) return Promise.resolve(null);
  const p = (async () => {
    const bin = atob(VOCI_PILOTI[key]), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    try { return await ctx.decodeAudioData(bytes.buffer); } catch { return null; }
  })();
  riderBuf.set(key, p);
  return p;
}
export function preloadRider(id) { if (ensure()) for (const k of ['start', 'hit', 'win']) decodeRider(id + '_' + k); if (id === 'erika' && ensure()) decodeRider('giacu_save'); }
export async function sayRider(key) {
  if (!Object.keys(VOCI_PILOTI).length) await loadRiderVoices();
  if (!enabled || !ensure() || !VOCI_PILOTI[key]) return false;
  dbg('pilota ' + key);
  if (ctx.state !== 'running') { try { const a = new Audio('data:audio/mpeg;base64,' + VOCI_PILOTI[key]); a.play().catch(() => {}); } catch {} return true; }
  const buf = await decodeRider(key);
  if (!buf || !enabled) return false;
  playVoice(buf);
  return true;
}
// v41 · battute degli avversari ("Suuuka!") e di Angelo sul taglio: non interrompono una voce già in corso
// e, se manca la clip del pilota, usano quella generica.
export async function sayRival(key) {
  if (!Object.keys(VOCI_PILOTI).length) await loadRiderVoices();
  if (!enabled || !ensure()) return false;
  const k = VOCI_PILOTI[key] ? key : key.endsWith('_suka') && VOCI_PILOTI.suka ? 'suka' : null;
  if (!k) { if (key.includes('suka')) { tone(320, .5, 'sawtooth', .1, 0, 180); } return false; }
  if (voiceBusy()) return false;
  if (ctx.state !== 'running') { try { const a = new Audio('data:audio/mpeg;base64,' + VOCI_PILOTI[k]); a.play().catch(() => {}); } catch {} return true; }
  const buf = await decodeRider(k);
  if (!buf || !enabled) return false;
  playVoice(buf);
  return true;
}
export function preloadRivals(names) { if (ensure()) { for (const n of names) decodeRider(n + '_suka'); decodeRider('suka'); decodeRider('angelo_taglio'); } }
export function preloadExtras() { if (ctx) for (const k of Object.keys(EXTRA)) loadExtra(k); }

export const sfx = {
  thunder() { noise(1.8, 140, .6, .55, 'lowpass', 0, 50); noise(.5, 400, .8, .25, 'lowpass', .05, 90); },   // v84 · tuono nel buio di MotoFogna
  horn() { tone(196, .32, 'sawtooth', .11); tone(247, .32, 'sawtooth', .09); tone(196, .45, 'sawtooth', .11, .42); tone(247, .45, 'sawtooth', .09, .42); },   // v81 · clacson del trattore del Gusta
  whistle() { tone(2850, .09, 'sine', .11); tone(3150, .09, 'sine', .11, .11); tone(2850, .3, 'sine', .11, .22, 3200); },   // v57 · fischietto delle GEV
  cap(mult = 1) { const b = 880 * Math.pow(1.06, mult * 2); tone(b, .07, 'square', .07); tone(b * 1.5, .12, 'triangle', .12, .05); },
  air() { tone(1320, .08, 'square', .07); tone(1760, .16, 'triangle', .12, .06); },
  jump() { noise(.28, 600, .7, .14, 'bandpass', 0, 2200); },
  land(k = 1) { k = Math.max(.6, Math.min(1.8, k)); noise(.16 + k * .06, 220, .8, .3 * k, 'lowpass'); tone(70, .14 + k * .05, 'sine', .26 * k); if (k > 1.1) noise(.22, 900, .9, .1 * k, 'bandpass', .03, 300); },   // v109.2 · più alto il salto, più botta (sospensioni a pacco)
  perfect() { [0, 4, 7, 12].forEach((s, i) => tone(660 * Math.pow(2, s / 12), .12, 'square', .08, i * .055)); },
  scrub() { noise(.22, 3000, 1.5, .12, 'bandpass', 0, 900); tone(990, .1, 'triangle', .1, .04); },
  near() { noise(.18, 2500, 2, .1, 'highpass'); },
  hit() { noise(.45, 400, .6, .55, 'lowpass', 0, 120); tone(110, .35, 'sawtooth', .18, 0, 45); },
  splash() { noise(.5, 1400, .8, .32, 'bandpass', 0, 350); },
  turbo() { tone(180, .6, 'sawtooth', .14, 0, 720); noise(.6, 800, .5, .18, 'bandpass', 0, 4000); },
  power() { [0, 5, 9, 12, 17].forEach((s, i) => tone(520 * Math.pow(2, s / 12), .1, 'triangle', .16, i * .05)); },
  lane(l) { tone(200 + l * 50, .045, 'triangle', .06); },
  count(final) { tone(final ? 880 : 440, final ? .45 : .18, 'square', .1); },
  mission() { [0, 7, 12].forEach((s, i) => tone(700 * Math.pow(2, s / 12), .16, 'triangle', .16, i * .08)); },
  fanfare() { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(523 * Math.pow(2, s / 12), .2, 'square', .09, i * .11)); },
  lose() { [7, 4, 0, -5].forEach((s, i) => tone(330 * Math.pow(2, s / 12), .24, 'triangle', .14, i * .16)); },
  click() { tone(600, .04, 'square', .05); },
  beer() { noise(.09, 2400, 3, .1, 'bandpass'); tone(520, .07, 'sine', .14, .02, 380); tone(880, .1, 'triangle', .1, .07); },
  wine() { [0, 3, 7, 10, 15].forEach((s, i) => tone(392 * Math.pow(2, s / 12), .18, 'triangle', .14, i * .06)); },
  grappa() { tone(220, .5, 'sawtooth', .12, 0, 880); noise(.5, 600, .6, .2, 'bandpass', 0, 5000); [0, 7, 12, 19].forEach((s, i) => tone(523 * Math.pow(2, s / 12), .14, 'square', .08, .2 + i * .06)); },
  water() { [12, 7, 3, 0, -5].forEach((s, i) => tone(440 * Math.pow(2, s / 12), .16, 'sine', .14, i * .09)); },
  ears() { tone(1200, .08, 'sine', .12, 0, 2400); tone(1600, .1, 'sine', .1, .1, 3000); },
  wheelie() { tone(140, .5, 'sawtooth', .1, 0, 420); },
};

// ---------- Motore (v38) ----------
// Monocilindrico da enduro 4T: un ciclo di scoppi registrato in un buffer (scoppio + risonanza dello scarico
// + rumore), suonato in loop con playbackRate = regime. Sopra: aspirazione/catena, distorsione dello scarico,
// marce con cambiata (taglio di gas e calo di giri), "bap-bap" in rilascio e fuori giri in volo.
const FIRE_HZ = 25;          // frequenza di scoppio del buffer a playbackRate 1 (≈3000 giri/min)
let engineBuf = null;
// v106.1 · motore vero: monocilindrico 4T registrato (ElevenLabs), in loop, intonato col regime.
// Se il file non arriva si usa il motore sintetico qui sotto.
let realEngBuf = null;
async function loadRealEngine() {
  try {
    const res = await fetch('musica/motore.mp3?v=1061'); if (!res.ok) return;
    const b = await ctx.decodeAudioData(await res.arrayBuffer());
    // normalizza: picco ≈ .8
    const d = b.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i += 7) pk = Math.max(pk, Math.abs(d[i]));
    if (pk > 0) for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] *= .8 / pk; }
    realEngBuf = b;
  } catch {}
}
function makeEngineBuffer() {
  const sr = ctx.sampleRate, cycles = 12, per = Math.round(sr / FIRE_HZ), n = per * cycles;
  const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  let lp = 0;
  for (let c = 0; c < cycles; c++) {
    const amp = .82 + Math.random() * .3, ph = Math.random() * .4, res = 95 + Math.random() * 18;
    for (let i = 0; i < per; i++) {
      const t = i / sr, k = c * per + i;
      // scoppio: impulso rapido che decade + risonanza della marmitta + "cra" di rumore filtrato
      const env = Math.exp(-t * 55), env2 = Math.exp(-t * 140);
      const thump = Math.sin(2 * Math.PI * (FIRE_HZ * 1.6) * t + ph) * env;
      const ring = Math.sin(2 * Math.PI * res * t) * env * .55 + Math.sin(2 * Math.PI * res * 2.03 * t) * env2 * .25;
      lp += ((Math.random() * 2 - 1) - lp) * .18;
      d[k] = (thump * 1.1 + ring + lp * env * 1.6 + lp * .05) * amp;
    }
  }
  // giunture morbide tra ultimo e primo ciclo
  for (let i = 0; i < 64; i++) { const a = i / 64; d[n - 64 + i] = d[n - 64 + i] * (1 - a) + d[i] * a; }
  return b;
}
function shaperCurve(k = 6) {
  const c = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
  return c;
}
const GEARS = [0, .42, .72, 1.02, 1.34, 1.7, 9];   // soglie di velocità per marcia (1ª…6ª)
// v96 · ogni moto ha il suo motore: tono (rate), "corpo" (body), colpo allo scarico (bark), ruvidità (k) e aspirazione (nz)
const ENGINE_PROFILES = {
  edt250: { rate: 1, body: 900, bark: 180, barkG: 5, k: 4, drive: 1, nz: 1 },
  gp125: { rate: 1.65, body: 1500, bark: 330, barkG: 3, k: 7, drive: .9, nz: 1.8 },     // 2 tempi piccolo: stridulo
  trial: { rate: .9, body: 700, bark: 150, barkG: 4, k: 3, drive: .8, nz: .8 },
  ts300: { rate: 1.3, body: 1300, bark: 260, barkG: 7, k: 8, drive: 1.2, nz: 1.6 },     // 2 tempi cattivo
  mulo450: { rate: .72, body: 650, bark: 115, barkG: 9, k: 5, drive: 1.5, nz: .9 },    // 4 tempi grosso: cupo e pieno
  vintage: { rate: .82, body: 560, bark: 135, barkG: 6, k: 3, drive: 1.1, nz: 1.5 },   // vecchia gloria: rauca
  boanal: { rate: 1.08, body: 1150, bark: 200, barkG: 9, k: 6, drive: 1.7, nz: 1.2 },  // la più potente
  electric: { rate: 2.4, body: 2600, bark: 60, barkG: .5, k: 1, drive: .35, nz: .15 },   // v97 · elettrica: fischio, niente scoppi
  dakar: { rate: .78, body: 700, bark: 125, barkG: 8, k: 4, drive: 1.4, nz: 1 },        // rally 450: cupa e lunga
  pitbike: { rate: 1.9, body: 1800, bark: 380, barkG: 3, k: 6, drive: .8, nz: 2 },      // v106.6 · pit bike: zanzara
  bestia: { rate: .64, body: 600, bark: 105, barkG: 10, k: 5, drive: 1.6, nz: .9 },     // 690: cupa e piena
  hard300: { rate: 1.28, body: 1350, bark: 260, barkG: 8, k: 8, drive: 1.55, nz: 1.5 }, // 2 tempi da Erzberg
  factory: { rate: 1.35, body: 1400, bark: 280, barkG: 8, k: 8, drive: 1.6, nz: 1.4 },   // ufficiale: due tempi tirato
};
let EP = ENGINE_PROFILES.edt250;
export function setEngineProfile(id) { EP = ENGINE_PROFILES[id] || ENGINE_PROFILES.edt250; if (engine) { engine.shaper.curve = shaperCurve(EP.k); engine.bark.gain.value = EP.barkG; } }
export function engineStart() {
  if (!enabled || !ensure() || engine) return;
  const real = !!realEngBuf && EP !== ENGINE_PROFILES.electric;
  if (!real && !engineBuf) engineBuf = makeEngineBuffer();
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = real ? realEngBuf : engineBuf; src.loop = true; src.playbackRate.value = .5;
  if (real) { src.loopStart = .06; src.loopEnd = realEngBuf.duration - .06; }
  const drive = ctx.createGain(); drive.gain.value = 1.4;
  const shaper = ctx.createWaveShaper(); shaper.curve = shaperCurve(EP.k); shaper.oversample = '2x';
  const body = ctx.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 900; body.Q.value = 1.2;
  const bark = ctx.createBiquadFilter(); bark.type = 'peaking'; bark.frequency.value = EP.bark; bark.gain.value = EP.barkG; bark.Q.value = 1.4;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 38;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .35);
  // registrazione vera: niente distorsione sintetica, solo il colore della moto (bark/body)
  if (real) src.connect(bark); else { src.connect(drive); drive.connect(shaper); shaper.connect(bark); }
  bark.connect(body); body.connect(hp); hp.connect(g); g.connect(duckBus);
  // aspirazione + catena: rumore filtrato che sale con i giri
  const nz = ctx.createBufferSource(); nz.buffer = noiseBuffer; nz.loop = true;
  const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1400; nf.Q.value = .9;
  const ng = ctx.createGain(); ng.gain.value = .0;
  nz.connect(nf); nf.connect(ng); ng.connect(g);
  // v109.2 · motore più pieno: un basso sotto lo scarico che segue i giri
  // v109.2 · rumore delle gomme sul fondo: fango, sassi, sabbia, ghiaccio, terra (sale con la velocità, sparisce in aria)
  // v110 · sui tablet lenti questi due strati non si creano (il test sull'iPad: l'audio costava circa 3 FPS)
  let sub = null, sg = null, tz = null, tf = null, tg = null;
  if (!liteAudio) {
    sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 45;
    sg = ctx.createGain(); sg.gain.value = 0; sub.connect(sg); sg.connect(g);
    tz = ctx.createBufferSource(); tz.buffer = noiseBuffer; tz.loop = true; tz.playbackRate.value = .9;
    tf = ctx.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 500; tf.Q.value = .8;
    tg = ctx.createGain(); tg.gain.value = 0; tz.connect(tf); tf.connect(tg); tg.connect(duckBus);
    sub.start(); tz.start();
  }
  // v152 · vento in faccia: fruscio che cresce quando vai forte e col turbo (si sente la velocità)
  const wz = ctx.createBufferSource(); wz.buffer = noiseBuffer; wz.loop = true; wz.playbackRate.value = .7;
  const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 700; wf.Q.value = .55;
  const wg = ctx.createGain(); wg.gain.value = 0; wz.connect(wf); wf.connect(wg); wg.connect(duckBus);
  src.start(); nz.start(); wz.start();
  engine = { src, drive, shaper, body, bark, g, nf, ng, nz, sub, sg, tz, tf, tg, wz, wf, wg, real, rpm: .3, gear: 1, shiftT: 0, lastGas: false, popT: 0 };
  engineUpdate(.2, false, false, false);
}
const SURF = { dirt: [520, .7, .05], mud: [260, 1.1, .085], rock: [1500, .9, .06], sand: [2400, .5, .07], ice: [5200, 1.6, .045], snow: [3400, .7, .05] };   // frequenza, Q, volume
export function engineUpdate(speed, gas, turbo, airborne, surface = 'dirt') {
  if (!engine || !ctx) return;
  const e = engine, t = ctx.currentTime;
  // marcia in base alla velocità; cambiata = breve taglio e giri che scendono
  let gear = 1; while (gear < 6 && speed > GEARS[gear]) gear++;
  if (gear !== e.gear) {
    const up = gear > e.gear; e.gear = gear;
    if (up) { e.shiftT = .16; e.rpm *= .62; }
  }
  e.shiftT = Math.max(0, e.shiftT - 1 / 60);
  const lo = GEARS[gear - 1], hi = Math.min(GEARS[gear], 2.2);
  const frac = Math.max(0, Math.min(1, (speed - lo) / Math.max(.2, hi - lo)));
  let target = .55 + frac * 1.9 + (gas ? .25 : 0) + (turbo ? .35 : 0);
  if (airborne) target = 2.9;                       // in aria la ruota gira libera: fuori giri
  if (speed < .05) target = .5;                     // minimo
  e.rpm += (target - e.rpm) * (airborne ? .08 : .14);
  const load = e.shiftT > 0 ? .35 : (gas || turbo ? 1 : .72) * (airborne ? .6 : 1);
  // vero: la registrazione è già a medio regime → intervallo di intonazione più stretto (.7 minimo … 1.75 fuori giri)
  e.src.playbackRate.setTargetAtTime(e.real ? (.5 + e.rpm * .43) * Math.sqrt(EP.rate) : e.rpm * EP.rate, t, .04);
  e.body.frequency.setTargetAtTime(e.real ? (1400 + e.rpm * 1600 * load) * EP.body / 900 + (turbo ? 1200 : 0) : (500 + e.rpm * 900 * load) * EP.body / 900 + (turbo ? 900 : 0), t, .05);
  e.bark.frequency.setTargetAtTime((110 + e.rpm * 70) * EP.bark / 180, t, .08);
  e.drive.gain.setTargetAtTime((.9 + load * 1.8) * EP.drive, t, .05);
  e.g.gain.setTargetAtTime((.11 + load * .1) * (e.shiftT > 0 ? .55 : 1) * (e.real ? 1.25 : 1), t, .04);
  e.nf.frequency.setTargetAtTime(900 + e.rpm * 1300, t, .1);
  e.ng.gain.setTargetAtTime((.012 + e.rpm * .018) * EP.nz + (turbo ? .03 : 0), t, .1);
  if (e.sub) {
    e.sub.frequency.setTargetAtTime(32 + e.rpm * 26, t, .06); e.sg.gain.setTargetAtTime((.05 + load * .06) * (e.shiftT > 0 ? .5 : 1), t, .06);
    const sf = SURF[surface] || SURF.dirt, sp = Math.max(0, Math.min(1.4, speed));
    e.tf.frequency.setTargetAtTime(sf[0] * (.8 + sp * .25), t, .15); e.tf.Q.setTargetAtTime(sf[1], t, .15);
    e.tg.gain.setTargetAtTime(airborne || speed < .05 ? 0 : sf[2] * sp, t, airborne ? .03 : .12);
  }
  { const fast = Math.max(0, Math.min(1, (speed - .6) / .8));
    e.wg.gain.setTargetAtTime(speed < .05 ? 0 : fast * fast * .085 + (turbo ? .05 : 0) + (airborne ? .02 : 0), t, .25);
    e.wf.frequency.setTargetAtTime(500 + fast * 900 + (turbo ? 500 : 0), t, .3); }
  // rilascio del gas a giri alti: scoppiettii allo scarico
  e.popT -= 1 / 60;
  if (e.lastGas && !gas && e.rpm > 1.4 && e.popT <= 0) { e.popT = .8; for (let i = 0; i < 3; i++) noise(.035, 400 + Math.random() * 300, 2, .16, 'bandpass', .05 + i * (.06 + Math.random() * .05)); }
  e.lastGas = gas;
}
export function engineStop() {
  if (!engine || !ctx) return;
  const e = engine; engine = null;
  const t = ctx.currentTime;
  e.src.playbackRate.setTargetAtTime(.35, t, .25);
  e.g.gain.cancelScheduledValues(t);
  e.g.gain.setTargetAtTime(0.0001, t + .1, .18);
  e.tg?.gain.setTargetAtTime(0, t, .1); e.sg?.gain.setTargetAtTime(0, t, .1); e.wg.gain.setTargetAtTime(0, t, .1);
  setTimeout(() => { try { e.src.stop(); e.nz.stop(); e.wz.stop(); e.sub?.stop(); e.tz?.stop(); } catch {} }, 1200);
}

// ---------- Musica (v38) ----------
// Una colonna sonora diversa per ogni percorso, generata dal vivo: batteria, basso, chitarra distorta e
// un riff. Si abbassa quando parlano le voci; si spegne col pulsante dell'audio o con MUSICA nella pausa.
const NOTE = m => 440 * Math.pow(2, (m - 69) / 12);
// Ogni stile: bpm, tonalità (MIDI della tonica), giro di accordi [semitoni, 'm'|'M'], ritmi su 16 sedicesimi.
// k cassa · s rullante · h charleston (o = aperto) · b basso (x tonica, o ottava, 5 quinta) · g chitarra
// (x stoppata, X accordo lungo) · l riff (cifre = nota dell'accordo 0..4, - = tieni).
export const STYLES = [
  { name: 'Giro easy · rock della domenica', bpm: 126, root: 40, prog: [[0, 'M'], [5, 'M'], [7, 'M'], [5, 'M']],
    k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: 'x.x.x.x.x.x.x.o.', g: 'X.......X...x.x.', l: '0...2...4.3.2...', swing: 0 },
  { name: 'Dopo migliora · punk da sterrato', bpm: 168, root: 45, prog: [[0, 'M'], [0, 'M'], [5, 'M'], [7, 'M']],
    k: 'x.x...x.x.x...x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: 'xxxxxxxxxxxxxxxx', g: 'xxxxxxxxxxxxxxxx', l: '', swing: 0 },
  { name: 'Il taglio di Angelo · rock scuro', bpm: 138, root: 40, prog: [[0, 'm'], [0, 'm'], [3, 'M'], [-2, 'M']],
    k: 'x..x..x...x..x..', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: 'x..x..x...x..x..', g: 'x..x..x...X.....', l: '0.0.3.0.2.0.1...', swing: 0 },
  { name: 'Sfida del giorno · funk del rifugio', bpm: 112, root: 43, prog: [[0, 'm'], [5, 'M'], [0, 'm'], [7, 'm']],
    k: 'x.....x...x.....', s: '....x..x.x..x...', h: 'xxoxxxoxxxoxxxox', b: 'x..o..x.x.5..o..', g: '..x...x...x.x...', l: '4.3.2...0...2.3.', swing: .12 },
  { name: 'Il muro dell’Assietta · epica in salita', bpm: 92, root: 38, prog: [[0, 'm'], [-4, 'M'], [-2, 'M'], [0, 'm']],
    k: 'x.x.....x.x.x...', s: '........x.......', h: 'x...x...x...x...', b: 'x---------------', g: 'X---------------', l: '0---2---4---3-2-', swing: 0 },
  { name: 'Il pantano · blues paludoso', bpm: 96, root: 40, prog: [[0, 'M'], [5, 'M'], [0, 'M'], [7, 'M']],
    k: 'x.....x.x.....x.', s: '....x.......x...', h: 'x.xx.xx.xx.xx.x.', b: 'x.x.o.x.5.x.o.x.', g: 'x.x.x.x.x.x.x.x.', l: '..3.2.0...0.2...', swing: .22 },
  { name: 'Mulattiera infinita · polka alpina', bpm: 150, root: 43, prog: [[0, 'M'], [7, 'M'], [7, 'M'], [0, 'M']],
    k: 'x...x...x...x...', s: '..x...x...x...x.', h: '................', b: 'x...5...x...5...', g: '..x...x...x...x.', l: '0.1.2.3.4.3.2.1.', swing: 0 },
  { name: 'Giro a caso · synth da notturna', bpm: 116, root: 45, prog: [[0, 'm'], [-4, 'M'], [-7, 'M'], [-2, 'M']],
    k: 'x...x...x...x...', s: '....x.......x...', h: '..o...o...o...o.', b: 'xoxoxoxoxoxoxoxo', g: 'X.......X.......', l: '0.2.4.2.3.2.4.2.', swing: 0 },
  { name: 'Il giro della morte · metal', bpm: 184, root: 38, prog: [[0, 'm'], [1, 'M'], [0, 'm'], [-2, 'M']],
    k: 'xxxxxxxxxxxxxxxx', s: '....x.......x...', h: 'x...x...x...x...', b: 'xxxxxxxxxxxxxxxx', g: 'xxx.xxx.xx.xX---', l: '', swing: 0 },
  { name: 'Ice Scrofy · eurodance sul ghiaccio', bpm: 134, root: 42, prog: [[0, 'm'], [-4, 'M'], [-2, 'M'], [-7, 'M']],
    k: 'x...x...x...x...', s: '....x.......x...', h: '..o...o...o...o.', b: '.x.x.x.x.x.x.x.x', g: '', l: '0.2.4.3.4.2.4.2.', swing: 0 },
  { name: 'MotoFogna · grunge di fango', bpm: 88, root: 38, prog: [[0, 'm'], [1, 'M'], [-2, 'M'], [0, 'm']],
    k: 'x..x....x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: 'x---..x-x---..x.', g: 'X-----..X---x.x.', l: '', swing: .08 },
  { name: 'Valle Argentera · folk di montagna', bpm: 122, root: 43, prog: [[0, 'M'], [5, 'M'], [7, 'M'], [0, 'M']],
    k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.', b: 'x...5...x...5.o.', g: '..x.x...x.x...x.', l: '0.1.2...4.3.2...', swing: .1 },
  { name: 'MontaFiga · surf tra gli alberi', bpm: 172, root: 40, prog: [[0, 'M'], [5, 'M'], [0, 'M'], [7, 'M']],
    k: 'x.x...x.x.x...x.', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', b: 'x.o.x.o.x.o.x.o.', g: 'x.xxx.xxx.xxx.xx', l: '4.3.2.1.0.1.2.3.', swing: 0 },
  // v57 · Anti-GEV: la canzone vera del GaBbAH. Finché l'MP3 non è caricato suona un rock veloce di riserva.
  { name: 'Supereroi contro le GEV · Il GaBbAH', file: 'musica/supereroi-contro-le-gev.mp3', bpm: 160, root: 40, prog: [[0, 'M'], [-2, 'M'], [3, 'M'], [5, 'M']],
    k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: 'x.x.x.x.x.x.x.x.', g: 'x.xxx.xxx.xxx.xx', l: '', swing: 0 },
];
// v59 · canzoni vere del GaBbAH per quasi tutti i percorsi (il ritmo sintetico resta come riserva finché l'MP3 non è caricato)
STYLES[14] = { ...STYLES[0] };   // Gusta Ranch
const SONGS = {
  0: ['giro-easy', 'Giro Easy · Il GaBbAH'],   // v105.4 · le canzoni della Motovigna 2026
  4: ['salita-infame', 'Salita Infame · Il GaBbAH'],
  6: ['brindisi-easy', 'Brindisi Easy · Il GaBbAH'],
  7: ['vai-ciccio', 'Vai Ciccio · Il GaBbAH'],
  12: ['bosco-veloce', 'Bosco Veloce · Il GaBbAH'],
  5: ['costa-vs-linus', 'Costa vs Linus · Il GaBbAH'],   // v105.4 · solo canzoni vere del GaBbAH, niente più musica sintetica
  8: ['sergione-vs-renard', 'EDT Battle: Sergione vs Renard · Il GaBbAH'],
  1: ['lenduro-non-e-reato', 'L’enduro non è reato · Il GaBbAH'],
  2: ['angelo-potter', 'Angelo Potter · Il GaBbAH'],
  3: ['enduro-is-not-a-crime', 'Enduro is not a crime · Il GaBbAH'],
  9: ['suka-suka', 'Suka Suka · Il GaBbAH'],
  10: ['hell-can-wait', 'Hell can wait · Il GaBbAH'],
  11: ['kick-up-the-dust', 'Kick up the dust · Il GaBbAH'],
  14: ['gusta-ranch', 'Gusta Ranch'],
};
for (const [i, [f, n]] of Object.entries(SONGS)) STYLES[i] = { ...STYLES[i], file: 'musica/' + f + '.mp3', name: n };
STYLES[15] = { ...STYLES[10], file: 'musica/same-blood.mp3', name: 'Same Blood · Il GaBbAH' };   // v105.4 · Notturna con le frontali: Same Blood
STYLES[16] = { ...STYLES[0], file: 'musica/ethereal-hammer.mp3', name: 'Ethereal Hammer · Il GaBbAH' };
STYLES[17] = { ...STYLES[0], file: 'musica/christmas-madness.mp3', name: 'Christmas Madness · Il GaBbAH' };   // v127 · evento di Natale
STYLES[18] = { ...STYLES[0], file: 'musica/angelo-vs-gabbah.mp3', name: 'Angelo vs Gabbah · Il GaBbAH' };   // v105.4 · sfide a due (duello) · v127 spostata da 17 a 18
export const DUEL_STYLE = 18;
// v131 · RADIO EDT: altre canzoni del GaBbAH, da sbloccare giocando (19 = inno del Campionato EDT)
STYLES[19] = { ...STYLES[0], file: 'musica/re-dell-ignoranza.mp3', name: 'Il Re dell’Ignoranza · Il GaBbAH' };
STYLES[20] = { ...STYLES[0], file: 'musica/bosco-dell-ignoranza.mp3', name: 'Il Bosco dell’Ignoranza · Il GaBbAH' };
STYLES[21] = { ...STYLES[0], file: 'musica/mirco-e-gabbah-fest-v2.mp3', name: 'Mirco e Gabbah Fest Edition · Il GaBbAH' };
STYLES[22] = { ...STYLES[0], file: 'musica/leventino-2026.mp3', name: 'Leventino 2026 · Il GaBbAH' };
STYLES[23] = { ...STYLES[0], file: 'musica/orto-bio.mp3', name: 'Orto Bio · Il GaBbAH' };
STYLES[24] = { ...STYLES[0], file: 'musica/gas-a-martello.mp3', name: 'Gas a martello (Gusta Ranch Reloaded) · Il GaBbAH' };
export const CHAMP_STYLE = 19;
for (let i = 0; i < STYLES.length; i++) if (!STYLES[i].file) STYLES[i] = { ...STYLES[i], file: 'musica/giro-easy.mp3', name: 'Giro Easy · Il GaBbAH' };
// v209 · RADIO EDT: 3 canzoni nuove scelte dal Gabbah tra quelle della Radio EDT (da 25 in poi, subito libere)
export const RADIO_NEW0 = STYLES.length;
for (const [f, n] of [
  ["christmas-madness-2.m4a", "Christmas Madness 2"],
  ["christmas-madness-2-irish.m4a", "Christmas Madness Irish"],
  ["the-saviour.m4a", "The Saviour"],
]) STYLES.push({ ...STYLES[0], file: 'musica/' + f, name: n + ' · Il GaBbAH' });
// v57 · brani registrati (MP3): caricati una volta sola; la canzone riparte da dove si era fermata al giro prima.
const songBuf = {}, songPos = {}, songLoad = {};
// v106.2 · il caricamento in corso è una promessa condivisa: prima, se la canzone stava ancora scaricando
// (precaricata al via), la partenza della musica trovava "null" e la canzone non partiva più per quel giro.
function loadSong(file) {
  if (songBuf[file]) return Promise.resolve(songBuf[file]);
  if (songLoad[file]) return songLoad[file];
  songLoad[file] = (async () => {
    for (let k = 0; k < 2; k++) {   // un secondo tentativo se la rete singhiozza
      try {
        const res = await fetch(file);
        if (!res.ok) throw new Error(res.status);
        songBuf[file] = await ctx.decodeAudioData(await res.arrayBuffer());
        return songBuf[file];
      } catch (e) { console.warn('EDT canzone non caricata:', file, e); }
    }
    return null;
  })().finally(() => { songLoad[file] = null; });
  return songLoad[file];
}
// v240 · RADIO EDT IN DIRETTA (opzione): al posto delle canzoni del gioco, finché c'è rete; se cade tornano le canzoni
let radioWant = false, radioGain = null, radioOff = 0, radioFn = null;
try { radioWant = localStorage.getItem('edt-radio-live') === '1'; } catch {}
const radio = createRadio({
  onLive() { if (music) { if (!music.radio) toRadio(music); radioVol(); } radioFn?.(); },
  onDown() { toSong(); radioFn?.(); },
  onTitle() { radioFn?.(); },
});
export const isRadioOn = () => radioWant;
export const radioLive = () => radio.live;
export const radioTitle = () => radio.title;
export function onRadio(fn) { radioFn = fn; }
const radioCan = () => radioWant && musicOn && enabled && !document.hidden;
function radioVol() { radioGain?.gain.setTargetAtTime(music?.radio ? SONG_VOL * (music.menu ? MENU_VOL : 1) : 0, ctx.currentTime, .3); }
function toSong() { if (music?.radio) { music.radio = false; songStart(music); } }
function toRadio(m) { stopSong(m, true); clearInterval(m.timer); m.timer = 0; dropSong(m); freeCoda(m); m.radio = true; }
// accende o spegne la diretta secondo lo stato: musica, audio, gioco in primo piano. Tra menu e gara resta agganciata.
function radioSync() {
  if (!radioCan() || !music) { clearTimeout(radioOff); radio.stop(); return; }
  clearTimeout(radioOff);
  if (!radioGain) { radioGain = ctx.createGain(); radioGain.gain.value = 0; radioGain.connect(musicBus); radio.link(ctx, radioGain); }
  if (!radio.wanted) setTimeout(() => { if (radio.wanted && !radio.live) toSong(); }, 5000);   // si aggancia piano: intanto la canzone del gioco
  radio.start();
}
export function setRadio(v) {
  radioWant = v; try { localStorage.setItem('edt-radio-live', v ? '1' : '0'); } catch {}
  radioSync();
  if (!v) toSong();
}
export function preloadSong(styleId) { const st = STYLES[styleId % STYLES.length]; return st?.file && ensure() ? loadSong(st.file) : Promise.resolve(null); }
function playSong(m) {
  const buf = songBuf[m.style.file];
  if (!buf || music !== m || m.src || m.radio) return;
  clearInterval(m.timer); m.timer = 0;   // basta riserva: parte la canzone vera
  let off = Math.max(0, m.menu ? MENU_OFF : m.dopo ? 0 : songPos[m.style.file] || 0); if (off > buf.duration - (m.dopoFn ? 45 : 20)) off = 0;   /* v221 · fermata subito dopo la partenza la posizione veniva negativa e start() dava errore */
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = !m.dopoFn;
  const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(m.menu ? SONG_VOL * MENU_VOL : SONG_VOL, ctx.currentTime, m.menu ? .8 : .25);
  src.connect(g); g.connect(musicBus); src.start(ctx.currentTime + .03, off);
  m.src = src; m.songGain = g; m.songT0 = ctx.currentTime + .03 - off;
  if (!m.dopoFn) return;
  // v234 · in gara la canzone non ricomincia: quando finisce ne parte un'altra a caso (si scarica negli ultimi 30 secondi)
  m.coda = null;
  m.timer = setInterval(() => { if (music === m && m.src === src && !m.coda && musicOn && ctx.currentTime - m.songT0 > buf.duration - 30) songAfter(m); }, 2000);
  src.onended = () => { if (music !== m || m.src !== src) return; m.src = null; clearInterval(m.timer); m.timer = 0; songEnded(m); };
}
function songAfter(m) {
  const st = STYLES[m.dopoFn(m.style.file)];
  if (!st?.file) return;
  const had = !!songBuf[st.file];
  m.coda = { st, had, p: loadSong(st.file) };
}
async function songEnded(m) {
  const old = m.style.file;
  if (!m.dopo) songPos[old] = 0;   // al prossimo giro la canzone del percorso riparte dall'inizio
  if (!m.coda && musicOn) songAfter(m);
  const c = m.coda, buf = c && await c.p;
  if (music !== m) { freeCoda(m); return; }
  if (buf) { dropSong(m); m.style = c.st; m.dopo = true; m.tmp = !c.had; }   // senza rete o a musica spenta: si ripete quella di prima
  m.coda = null; playSong(m);
}
// una canzone decodificata occupa circa 70 MB: quelle arrivate a caso si buttano appena finite (quella del percorso resta, serve alla clip del giro)
function dropSong(m) { if (m.tmp) { delete songBuf[m.style.file]; m.tmp = false; } }
function freeCoda(m) { const c = m.coda; m.coda = null; if (c && !c.had) c.p.then(() => { if (music?.style.file !== c.st.file) delete songBuf[c.st.file]; }); }
function stopSong(m, fade) {
  if (!m.src) return;
  const buf = songBuf[m.style.file];
  if (buf && !m.menu && !m.dopo) songPos[m.style.file] = (ctx.currentTime - m.songT0) % buf.duration;
  const src = m.src, g = m.songGain; m.src = null;
  if (fade) { g.gain.setTargetAtTime(0, ctx.currentTime, .3); setTimeout(() => { try { src.stop(); } catch {} }, 1400); }
  else try { src.stop(); } catch {}
}
const SONG_VOL = 1.35;
const MENU_OFF = 37.5, MENU_VOL = .5;   // v109 · nel menu: "Tranquilli, è un giro easy" in sottofondo, dal "Gas aperto" prima del ritornello
let musicBus = null, gtrIn = null, music = null, musicOn = true;
try { musicOn = localStorage.getItem('edt-music') !== '0'; } catch {}
let liteAudio = false;
export function setLiteAudio(v) { liteAudio = !!v; }
export const isMusicOn = () => musicOn;
export const audioState = () => (enabled ? (ctx?.state || 'off') : 'muto');
export function setMusic(v) {
  musicOn = v; try { localStorage.setItem('edt-music', v ? '1' : '0'); } catch {}
  if (musicBus) musicBus.gain.setTargetAtTime(v ? MUSIC_VOL : 0, ctx.currentTime, .1);
  if (radioWant && ctx) radioSync();
}
const MUSIC_VOL = .34;
function musicGraph() {
  if (musicBus) return;
  musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? MUSIC_VOL : 0;
  musicBus.connect(duckBus);
  gtrIn = ctx.createGain(); gtrIn.gain.value = 2.2;
  const sh = ctx.createWaveShaper(); sh.curve = shaperCurve(9); sh.oversample = 'none';   // v109.8 · era 4x: costava sempre, anche con le canzoni vere
  const cab = ctx.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 3200; cab.Q.value = .8;
  const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 800; mid.gain.value = -5;
  const out = ctx.createGain(); out.gain.value = .16;
  gtrIn.connect(sh); sh.connect(mid); mid.connect(cab); cab.connect(out); out.connect(musicBus);
}
function chordTones(root, q) { return [0, q === 'm' ? 3 : 4, 7, 12, q === 'm' ? 15 : 16].map(x => root + x); }
function mKick(t, v = 1) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .12);
  g.gain.setValueAtTime(.9 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .28);
  o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + .3);
}
function mNoise(t, dur, f, type, vol, q = 1) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuffer;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(musicBus); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
function mSnare(t) { mNoise(t, .16, 1900, 'bandpass', .5, .7); const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(160, t + .08); g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .1); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + .12); }
function mHat(t, open) { mNoise(t, open ? .22 : .045, 8000, 'highpass', open ? .16 : .12); }
function mBass(t, midi, dur) {
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.value = NOTE(midi);
  f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + dur); f.Q.value = 3;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.42, t + .008); g.gain.setTargetAtTime(.0001, t + dur * .85, .03);
  o.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + .15);
}
function mGtr(t, root, dur, muted) {
  // power chord: tonica + quinta + ottava, due oscillatori leggermente stonati per corda
  for (const iv of [0, 7, 12]) for (const det of [-6, 7]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = NOTE(root + 12 + iv); o.detune.value = det;
    const len = muted ? Math.min(dur, .09) : dur;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .006);
    g.gain.setTargetAtTime(.0001, t + len * .8, muted ? .02 : .08);
    o.connect(g); g.connect(gtrIn); o.start(t); o.stop(t + len + .3);
  }
}
function mLead(t, midi, dur, wave) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = wave; o.frequency.value = NOTE(midi);
  const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 5.5; vg.gain.value = 4; v.connect(vg); vg.connect(o.detune);
  f.type = 'lowpass'; f.frequency.value = 2600;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.09, t + .01); g.gain.setTargetAtTime(.0001, t + dur * .85, .05);
  o.connect(f); f.connect(g); g.connect(musicBus); o.start(t); v.start(t); o.stop(t + dur + .3); v.stop(t + dur + .3);
}
function holdLen(str, i, step) { let n = 1; while (str[i + n] === '-') n++; return n * step; }
// legato: la nota dura fino alla successiva della stessa riga (massimo `max` sedicesimi)
function untilNext(str, i, step, max = 4) { let n = 1; while (n < max && i + n < 16 && (str[i + n] === '.' || str[i + n] === '-')) n++; return n * step; }
function scheduleStep(m, i, t) {
  const st = m.style, step = m.step, bar = Math.floor(m.n / 16) % st.prog.length;
  const [off, q] = st.prog[bar], root = st.root + off + (m.transpose || 0), tones = chordTones(root, q);
  const fill = m.n % 64 >= 60;                         // ogni 4 battute un piccolo stacco di rullante
  const intense = m.intensity;
  if (st.k[i] === 'x' && !(fill && i > 12)) mKick(t, .9);
  if (st.s[i] === 'x' || (fill && i >= 12)) mSnare(t);
  if (intense > .3 || st.h.trim()) { if (st.h[i] === 'x') mHat(t, false); else if (st.h[i] === 'o') mHat(t, true); }
  const bc = st.b[i];
  if (bc && bc !== '.' && bc !== '-') mBass(t, root - 12 + (bc === 'o' ? 12 : bc === '5' ? 7 : 0), untilNext(st.b, i, step, 4) * .95);
  const gc = st.g[i];
  if (gc === 'x' || gc === 'X') mGtr(t, root, gc === 'X' ? untilNext(st.g, i, step, 16) : step, gc === 'x');
  const lc = st.l[i];
  if (lc && /\d/.test(lc) && (intense > .45 || m.n % 32 >= 16)) mLead(t, tones[Number(lc)] + 12, untilNext(st.l, i, step, 4) * .9, st === STYLES[7] || st === STYLES[9] ? 'square' : 'triangle');
  if (m.n % 64 === 0 && m.n > 0) mNoise(t, 1.2, 6000, 'highpass', .12);   // piatto a inizio frase
}
export function musicStart(styleId = 0, opts = {}) {
  if (!ensure()) return;
  musicGraph();
  musicStop(true);
  const style = STYLES[styleId] || STYLES[styleId % STYLES.length];
  const m = { menu: !!opts.menu, style, n: 0, step: 60 / style.bpm / 4, next: ctx.currentTime + .08, transpose: opts.transpose || 0, intensity: .5, timer: 0, dopoFn: opts.next || null };   // next: a canzone finita dice quale mettere dopo
  music = m;
  if (radioWant) { m.radio = radioCan() && !radio.down; radioSync(); radioVol(); }
  if (!m.radio) songStart(m);
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setTargetAtTime(musicOn ? MUSIC_VOL : 0, ctx.currentTime, .2);
}
// la canzone del gioco (o il ritmo di riserva se il percorso non ne ha una)
function songStart(m) {
  const style = m.style;
  m.next = ctx.currentTime + .08;
  if (!style.file) m.timer = setInterval(() => {
    if (!ctx || music !== m) return;
    while (m.next < ctx.currentTime + .14) {
      const i = m.n % 16, sw = (i % 2 === 1) ? style.swing * m.step * 2 : 0;
      scheduleStep(m, i, m.next + sw);
      m.next += m.step; m.n++;
    }
  }, 30);
  if (style.file) { if (songBuf[style.file]) playSong(m); else loadSong(style.file).then(() => playSong(m)); }
}
export function musicRush(on) { try { if (musicBus && musicOn) musicBus.gain.setTargetAtTime(MUSIC_VOL * (on ? 1.35 : 1), ctx.currentTime, .3); } catch {} }   // v137 · volata finale: la canzone sale di volume (prima accelerava e sembrava un difetto)
export function musicIntensity(x) { if (music) music.intensity = Math.max(0, Math.min(1, x)); }
export function musicStop(now = false) {
  if (!music) return;
  const m = music; music = null;
  if (radio.wanted) { radioVol(); clearTimeout(radioOff); radioOff = setTimeout(() => { if (!music) radio.stop(); }, 6000); }   // pausa breve o fine giro: resta agganciata, muta
  stopSong(m, !now); dropSong(m); freeCoda(m);
  if (now) { clearInterval(m.timer); return; }
  musicBus.gain.setTargetAtTime(0, ctx.currentTime, .35);
  setTimeout(() => { clearInterval(m.timer); if (!music && musicBus) musicBus.gain.value = musicOn ? MUSIC_VOL : 0; }, 1500);
}
export const musicPlaying = () => !!music;
// v109 · musica del menu: la canzone del gioco a volume basso, continua finché non parti
export function menuMusic(on = true) {
  if (!on) { if (music?.menu) musicStop(); return; }
  if (!musicOn || music?.menu || !ensure()) return;
  if (ctx.state === 'suspended') ctx.resume?.().catch?.(() => {});
  musicStart(MENU_SONGS[menuTurn++ % MENU_SONGS.length], { menu: true });   // v136 · menu: prima Giro Easy, poi a turno Brindisi Easy e Bosco Veloce
}
const MENU_SONGS = [0, 6, 12];
let menuTurn = 0;
// v107.2 · colonna sonora della clip del giro: la canzone del tracciato (dal ritornello circa), dentro il video e nelle casse
export function clipAudio(styleId) {
  if (!ensure() || !ctx.createMediaStreamDestination) return null;
  const st = STYLES[styleId] || STYLES[styleId % STYLES.length], buf = st?.file && songBuf[st.file];
  if (!buf) return null;
  const dest = ctx.createMediaStreamDestination(), t = ctx.currentTime + .05;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.95, t + .5);
  src.connect(g); g.connect(dest); g.connect(master);
  src.start(t, Math.min(buf.duration * .3, 45));
  return { stream: dest.stream, fade(sec) { g.gain.setTargetAtTime(0, ctx.currentTime, sec / 3); }, stop() { try { src.stop(); } catch {} } };
}
export function clipSongReady(styleId) { const st = STYLES[styleId] || STYLES[styleId % STYLES.length]; return !!(st?.file && songBuf[st.file]); }

