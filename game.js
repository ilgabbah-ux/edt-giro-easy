// EDT Giro Easy · v18 — logica di gioco, interfaccia e condivisione
import { iceBend, ranchBend, trackShape, JUMP_DURATION, JUMP_HEIGHT, SUPER_JUMP, OBSTACLE_HEIGHT, GAME_LENGTH, SECTIONS, clearsObstacle, isPerfectJump, jumpHeight, routeAt, paceFor, makeRng, setLayout, randomLayout, layoutSegments, SECTION_NAMES } from './physics.js?v=b9c35116';
import * as A from './audio.js?v=2947a272';
import * as P from './progress.js?v=5efa0ed4';
import { createMud } from './mudfx.js?v=ae45cf9e';
import { TRACK_INFO, DAILY_RULES } from './percorsi.js?v=11764199';   // v89 · schede dei percorsi e regole del giorno in un file a parte
import { icon, iconize, iconizeEl, hasEmoji } from './icons.js?v=fcc14503';
import * as C from './classifica.js?v=018bd4f8';
import * as N from './push.js?v=13d13cf1';   // v154 · notifiche "ti hanno superato"
for (const m of P.MODES) if (![0, 1, 2, 3, 4, 8, 9, 13, 14, 15, 16, 17, 18, 20, 21, 22].includes(m.id)) m.hidden = true;   // v2 · per ora solo i percorsi gia' rifatti in 3D
{ const L = { 0: 150, 1: 158, 2: 135, 8: 205, 9: 150, 13: 185, 14: 140, 15: 136, 16: 155, 17: 138, 18: 165, 20: 124, 21: 198, 4: 200 }; for (const m of P.MODES) if (L[m.id]) m.limit = L[m.id]; }   // v2 · tempi dei percorsi nuovi: cosi' tempo massimo, stelle e missioni parlano dei tempi veri della pista 3D
const V2_DAILY = (() => { const k = +P.todayKey() || 0, T = [[0, 'g'], [1, 'i'], [18, 'l'], [14, 'r'], [16, 'd'], [13, 'a']], R = ['rain', 'fog', 'night', 'rush'], t = T[(k * 5 + Math.floor(k / 4)) % T.length]; return { m: t[0], p: t[1], r: R[k % R.length] }; })();   // v2 · SFIDA DEL GIORNO sulla pista 3D: ogni giorno un percorso diverso con la regola del giorno (diluvio, nebbia, notturna, di corsa), uguale per tutti
{ const m3 = P.MODES.find(x => x.id === 3); if (m3) m3.limit = P.MODES.find(x => x.id === V2_DAILY.m).limit - (V2_DAILY.r === 'rush' ? 6 : 0); }
{ const m = P.MODES.find(x => x.id === 8); if (m) { m.hidden = false; m.name = 'Addio al celibato di Sergione'; m.short = 'SPOSO'; m.song = 23;   /* v185 · Orto Bio */ m.desc = 'Il giro vero dell’addio al celibato, dalla traccia GPS: Sergione vestito da sposa sulla T7 con la bambola legata dietro e la bandiera SPOSO. Guadi del torrente, fango dei laghetti e il salitone nel bosco. Nei salti e nelle cadute la sposa vola via: ripassaci sopra o torna a prenderla.'; m.difficulty = 2; m.unlock = 1; m.layout = [{ t: 1, len: 6, name: 'IL TORRENTE' }, { t: 1, len: 6, name: 'I LAGHETTI' }, { t: 3, len: 10, climb: 1, name: 'IL SALITONE' }, { t: 2, len: 6, name: 'L’ARCO DEGLI SPOSI' }]; } }   // v180 · il percorso 8 (vuoto in classifica) diventa l'Addio al celibato di Sergione
{ const m = P.MODES.find(x => x.id === 1); if (m) { m.name = 'Salita Infame'; m.short = 'INFAME'; m.desc = 'Il muro coi gradoni, la pietraia in salita, i tornanti di mulattiera e la cresta in single track. Poi giù a rotta di collo.'; } }
if (!P.BIKES.some(b => b.id === 'shadow')) P.BIKES.push({ id: 'shadow', name: 'Shadow chiodata', price: 0, level: 99, icon: '❄', top: true, shadow: true, desc: 'La Shadow chiodata dell’EDT: bobber bicilindrico con l’estintore al posto del serbatoio e le gomme piene di viti. Pesante e lenta a girare, ma sul ghiaccio morde come nessuna. Si sblocca con una medaglia su Ice Scrofy.', ideal: 'Ice Scrofy', stats: { speed: .02, steer: -.15, climb: -.1, grip: .14, drift: .3 }, look: { paint: { plastic: '#b3221b', accent: '#e8eef0', side: '#b3221b', frame: '#b3221b', seat: '#151515', ink: '#e8eef0' }, scale: 1, big: true } });
if (!P.BIKES.some(b => b.id === 'purcello')) P.BIKES.push({ id: 'purcello', name: 'Domi di Purcello', price: 0, level: 1, icon: '🐷', top: true, purcello: true, desc: 'La Dominator di Purcello: blu, nera e giallo fluo, col maialino sul parafango e «Purcello» sui paracolpi della forcella. Mono 650 con le forcelle Showa: in salita tira come un trattore e sullo sconnesso assorbe tutto, ma è pesante da buttare in curva. In regalo per tutti.', ideal: 'Leventino, Salita Infame, Cef Adventure', stats: { speed: .05, climb: .45, turbo: .1, wheelie: .9, steer: -.06 }, look: { paint: { plastic: '#1f3fa8', accent: '#d8ff1a', side: '#151515', frame: '#2a52d6', seat: '#151515', ink: '#d8ff1a' }, scale: 1, big: true } });   // v172 · la Dominator di Purcello, in regalo per tutti
if (!P.ownsBike('purcello')) { P.profile.owned['bike:purcello'] = true; P.save(); }
{ const NB = [   // v175 · le moto degli amici: Domi di Angelo col bauletto, KTM 990 di Miti, XR 600R, Suzuki DR 350. In regalo per tutti
  { id: 'domiangelo', name: 'Domi di Angelo', price: 0, level: 1, icon: '🧳', top: true, desc: 'La Dominator rossa di Angelo, coi cerchi oro, il cupolino e il bauletto nero dietro: dentro ci stanno le birre, i panini e il kit di pronto soccorso (serve). Mono 650 che tira forte in salita, ma col bauletto in curva è un armadio. In regalo per tutti.', ideal: 'Salita Infame, Cef Adventure, Leventino', stats: { speed: .04, climb: .4, turbo: .1, wheelie: .75, steer: -.09 }, look: { paint: { plastic: '#c8231c', accent: '#f2f2f2', side: '#c8231c', frame: '#c8231c', seat: '#c8231c', ink: '#f2f2f2' }, scale: 1, big: true } },
  { id: 'ktmmiti', name: 'KTM 990 di Miti', price: 0, level: 1, icon: '🐯', top: true, desc: 'La KTM 990 Adventure S di Miti in livrea Dakar: blu con le strisce arancio, paracolpi arancio e doppio scarico. Bicilindrico mille: sul dritto e sul veloce non la prende nessuno, nello stretto e nel bosco bisogna sudarsela. In regalo per tutti.', ideal: 'Desertone, Cef Adventure, Leventino', stats: { speed: .22, climb: .2, turbo: .25, wheelie: .8, steer: -.14 }, look: { paint: { plastic: '#2a3aa8', accent: '#ff6a00', side: '#2a3aa8', frame: '#ff6a00', seat: '#151515', ink: '#ff6a00' }, scale: 1, big: true } },
  { id: 'xr600', name: 'XR 600R', price: 0, level: 1, icon: '3️⃣', top: true, desc: 'La Honda XR 600R col numero 3: bianca, rossa e nera, sella «600R Dall’Ara», scarico Arrow e paramani Acerbis. Mono 600 ad aria: tira come un mulo, impenna con niente e in salita non molla mai. In regalo per tutti.', ideal: 'Salita Infame, Gusta Ranch, Angelo Potter', stats: { speed: .1, climb: .45, turbo: .15, wheelie: 1.25, steer: -.04 }, look: { paint: { plastic: '#f2f2f2', accent: '#d42a1e', side: '#151515', frame: '#f2f2f2', seat: '#d42a1e', ink: '#d42a1e' }, scale: 1, big: true } },
  { id: 'dr350', name: 'Suzuki DR 350', price: 0, level: 1, icon: '💛', top: true, desc: 'La Suzuki DR 350 anni 90: bianca, sella gialla e grafiche viola. Leggera e facile, gira dove vuoi e nel single track è una bicicletta; sul veloce però la passano tutti. In regalo per tutti.', ideal: 'Giro Easy, Gusta Ranch, Notturna', stats: { speed: -.02, climb: .2, turbo: .05, wheelie: 1, steer: .1 }, look: { paint: { plastic: '#f2f2f2', accent: '#7a2fb0', side: '#f2f2f2', frame: '#151515', seat: '#f2c400', ink: '#7a2fb0' }, scale: 1, big: true } },
  { id: 'harleyjohn', name: 'Harley di John', price: 0, level: 1, icon: '🐕', top: true, desc: 'La Harley Sportster 1200 di John, blu scuro e nera col logo del centenario, cromata dappertutto, con le gomme a fascia bianca e la borsa laterale. Nella borsa sul serbatoio viaggia Zena, la bassotta, col muso in avanti a guardare la strada. Bicilindrico che rimbomba: sul dritto va, ma in enduro è un divano, gira poco e non impenna. In regalo per tutti.', ideal: 'Cef Adventure, Leventino, Desertone', stats: { speed: .12, climb: -.1, turbo: .2, wheelie: .5, steer: -.15 }, look: { paint: { plastic: '#1b2a4a', accent: '#d9dde2', side: '#151515', frame: '#151515', seat: '#151515', ink: '#d9dde2' }, scale: 1, big: true } },
  { id: 'vstronz', name: 'Suzuki V-Stronz', price: 0, level: 1, icon: '💙', top: true, desc: 'La Suzuki V-Strom di Alex vestita da rally: azzurra con le grafiche GP Mucci, torre navigazione col cupolino trasparente, paramotore in alluminio e gomme tassellate. Bicilindrico che sul veloce tira come un treno; nello stretto pesa, ma Alex parte sempre a razzo. In regalo per tutti.', ideal: 'Desertone, Cef Adventure, Leventino', stats: { speed: .2, climb: .22, turbo: .22, wheelie: .85, steer: -.12 }, look: { paint: { plastic: '#1e8fe0', accent: '#f2f2f2', side: '#151515', frame: '#151515', seat: '#2aa8e8', ink: '#f2f2f2' }, scale: 1, big: true } },
  { id: 'rx50', name: 'Aprilia RX 50 di Maggie', price: 0, level: 1, icon: '🖤', desc: 'L’Aprilia RX 50 di Maggie: tutta nera, adesivi Monster e Bardahl, due tempi 50 che strilla. Sul dritto la passano tutti, ma è leggerissima: nello stretto gira su se stessa e impenna con niente. In regalo per tutti.', ideal: 'Angelo Potter, Notturna, Gusta Ranch', stats: { speed: -.08, climb: -.03, turbo: .05, wheelie: 1.4, steer: .22 }, look: { paint: { plastic: '#151515', accent: '#f5c400', side: '#151515', frame: '#151515', seat: '#151515', ink: '#f2f2f2' }, scale: .9, twoStroke: true } },
]; for (const b of NB) { if (!P.BIKES.some(x => x.id === b.id)) P.BIKES.push(b); if (!P.ownsBike(b.id)) { P.profile.owned['bike:' + b.id] = true; P.save(); } } }
if (!P.BIKES.some(b => b.id === 'analk')) P.BIKES.push({ id: 'analk', name: 'Anal K di Gusta', price: 0, level: 99, icon: '🦄', top: true, analk: true, desc: 'La KTM 450 di Gusta dopo lo scherzo dell’EDT: carta rosa, unicorno col corno d’oro sul faro, pompon sul parafango e la sella firmata. Quattro tempi che tira forte e sale dappertutto; l’unicorno davanti non aiuta a vedere dove vai. Si sblocca con una medaglia al Gusta Ranch.', ideal: 'Gusta Ranch, Mirco e Gabbah Fest', stats: { speed: .1, climb: .4, turbo: .15, wheelie: 1.2, steer: -.04 }, look: { paint: { plastic: '#fff4f8', accent: '#ff5fa8', side: '#fff4f8', frame: '#ff6a13', seat: '#151515', ink: '#ff3d94' }, scale: 1, big: true } });
import * as SF from './sfida.js?v=9efb1ce7';

const $ = id => document.getElementById(id);
const canvas = $('canvas');
let world = null, worldError = null;
/* v254 · IPHONE E MEMORIA: il Gabbah il 26/12, «Si è verificato ripetutamente un errore» all'apertura. Aprendo il menu, senza toccare niente, partivano insieme il 3D del menu e tutta la pista
   preparata di nascosto (v198): l'iPhone non dice quanta memoria ha (deviceMemory non c'e') e passava per un telefono capiente. Su iPhone e iPad ora: pista solo quando tocchi ACCENDI, figure piu' piccole,
   menu svuotato mentre corri e pista buttata quando torni al menu.
   Anche la moto 3D del menu parte solo aprendo il garage: da sola triplicava la memoria dell'apertura (prova nel motore di Safari), e senza c'e' la foto.
   Se la pagina si e' chiusa da sola mentre la guardavi (il segno 'edt-vivo' e' rimasto), per 7 giorni anche la pista parte piu' leggera: MEM 2 */
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const MEM = !IOS ? 0 : (() => { try {
  if (localStorage.getItem('edt-vivo')) localStorage.setItem('edt-crollo', String(Date.now()));
  const segna = () => { try { if (document.hidden) localStorage.removeItem('edt-vivo'); else localStorage.setItem('edt-vivo', '1'); } catch {} };
  segna(); document.addEventListener('visibilitychange', segna); addEventListener('pageshow', segna); addEventListener('pagehide', () => { try { localStorage.removeItem('edt-vivo'); } catch {} });
  return Date.now() - (Number(localStorage.getItem('edt-crollo')) || 0) < 7 * 864e5 ? 2 : 1;
} catch { return 1; } })();
// v89 · foto dei piloti caricate dopo il menu: il gioco si apre prima, poi le iniziali diventano foto
let FOTO = {};
import('./piloti.js?v=8bcd4edd').then(m => {
  FOTO = m.FOTO; world?.setGustaFace?.(FOTO.gusta);
  document.querySelectorAll('.avatar.initials[aria-label]').forEach(el => { const n = el.getAttribute('aria-label'), u = photoURL(n); if (u) { el.classList.remove('initials'); el.innerHTML = `<img src="${u}" alt="Foto di ${n}">`; } });
}).catch(() => {});
// v151 · il 3D si carica DOPO che la home è a schermo: chi apre il link vede subito il tasto per partire
let worldP = null;
function bootWorld() {
  return worldP || (worldP = import('./scene3d.js?v=1b0f1e6f').then(({ createWorld }) => {
    try { world = createWorld(canvas); window.__world = world; } catch (e) { worldError = e; console.error('3D non disponibile', e); return; }
    world.onAutoLite = () => setTimeout(() => toast('⚙ GRAFICA LEGGERA ACCESA DA SOLA PER ANDARE PIÙ FLUIDO · LA TOGLI DALLE IMPOSTAZIONI', 'green'), 0);
    try { preview = world.makePreview?.(document.getElementById('bikepreview')); } catch (e) { console.warn('anteprima moto non disponibile', e); }
    try { mountStage(); } catch (e) { console.warn('vetrina 3D non disponibile', e); }   // v216
    if (FOTO.gusta) world.setGustaFace?.(FOTO.gusta);
  }).catch(e => { worldError = e; console.error('3D non disponibile', e); }));
}
// v109.2 · se scatta, la grafica leggera si accende da sola: lo dico una volta, si toglie dalla pausa
// v112 · nessuna emoji vera accanto alle icone: qualsiasi testo scritto nella pagina (anche dopo, anche con textContent) viene convertito
{ const fixNode = n => { if (n.nodeType === 3) { if (hasEmoji(n.nodeValue) && n.parentElement && !n.parentElement.closest('svg, textarea, input, script, style')) iconizeEl(n.parentElement); } else if (n.nodeType === 1 && !n.closest('svg, script, style') && hasEmoji(n.textContent || '')) iconizeEl(n); };
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') fixNode(m.target); else for (const n of m.addedNodes) fixNode(n); } }).observe(document.body, { childList: true, subtree: true, characterData: true });
  iconizeEl(document.body); }
// v52 · moto in anteprima nel garage (gira da sola, si può trascinare per girarla)
let preview = null;
{ const pv = document.getElementById('bikepreview'); let px0 = null;
  if (pv) { pv.addEventListener('pointerdown', e => { px0 = e.clientX; try { pv.setPointerCapture(e.pointerId); } catch {} });
    pv.addEventListener('pointermove', e => { if (px0 === null) return; preview?.spin((e.clientX - px0) * .012); px0 = e.clientX; });
    for (const ev of ['pointerup', 'pointercancel']) pv.addEventListener(ev, () => px0 = null); } }

// ---------- Piloti (abbinamenti foto conservati dalla v14) ----------
const RIDERS = ['Il Gabbah', 'Angelo', 'Miti', 'Claudio', 'Max', 'Purcello', 'Ciprian', 'Costa', 'Linus', 'Mirco', 'Luigi', 'Renard', 'Paletta', 'Andrea', 'Brizio', 'Sergio', 'Albo', 'Alex', 'Albertone', 'Erika', 'Maggie', 'Guccio', 'Gusta', 'Daniel', 'Siro'];
const PHOTOS = { 'Il Gabbah': 'gabbah', 'Angelo': 'angelo', 'Linus': 'linus', 'Costa': 'costa', 'Purcello': 'purcello', 'Renard': 'renard', 'Miti': 'miti', 'Mirco': 'mirco', 'Max': 'max', 'Paletta': 'paletta',
  'Claudio': 'claudio', 'Ciprian': 'ciprian', 'Luigi': 'luigi', 'Andrea': 'andrea', 'Brizio': 'brizio', 'Sergio': 'sergio', 'Albo': 'albo', 'Alex': 'alex', 'Erika': 'erika-face', 'Albertone': 'albertone', 'Maggie': 'maggie', 'Guccio': 'guccio', 'Gusta': 'gusta', 'Daniel': 'daniel', 'Siro': 'siro' };
// Piloti con la loro voce (battute registrate su ElevenLabs): partenza, botta, arrivo.
const RIDER_VOICE = { 'Il Gabbah': 'gabbah', 'Angelo': 'angelo', 'Miti': 'miti', 'Costa': 'costa', 'Linus': 'linus', 'Purcello': 'purcello', 'Mirco': 'mirco', 'Renard': 'renard', 'Gusta': 'gusta', 'Alex': 'alex', 'Erika': 'erika', 'Maggie': 'maggie' };   // v107.3 · voci clonate di Alex ed Erika (+ Giacu che la rimette in sella)
const riderVoice = () => RIDER_VOICE[profile.rider];
let lastRiderHit = -99;
function riderLine(kind) {
  const rv = riderVoice(); if (!rv) return false;
  lastVoice = performance.now() / 1000;
  // v48 · Il Gabbah dopo una botta dice "Dopo migliora!" (registrazione nuova in arrivo: per ora solo la scritta)
  if (rv === 'gabbah' && kind === 'hit') bigCall('DOPO MIGLIORA!');   // v56 · ora con la sua voce (ElevenLabs, ILGABBAH)
  A.sayRider(rv + '_' + kind);
  return true;
}
// Abilità speciale di ogni pilota: cambia davvero il modo di giocare.
const SKILLS = {
  'Il Gabbah': { id: 'steady', icon: '🧭', name: 'Guida / tour operator', desc: 'Porta il gruppo: la combo dura 2 s in più e un errore la dimezza invece di azzerarla.' },
  'Angelo': { id: 'stones', icon: '🪨', name: 'Amico delle pietre', desc: 'Le rocce e i gradoni non gli costano la moto: lo rallentano e basta.' },
  'Miti': { id: 'drifter', icon: '⛸️', name: 'Re delle derapate', desc: 'Sul ghiaccio le derapate valgono il 50% in più.' },
  'Claudio': { id: 'sommelier', icon: '🍷', name: 'Sommelier', desc: 'Il vino dura il doppio e con il vino le birre valgono il triplo.' },
  'Max': { id: 'turbo', icon: '⚡', name: 'Turbo facile', desc: 'Il turbo si carica il 40% più in fretta.' },
  'Purcello': { id: 'nose', icon: '🍑', name: 'Ingroppatore', desc: 'Si attacca a tutto: prende le birre anche dalla corsia accanto.' },
  'Ciprian': { id: 'climb', icon: '⛰️', name: 'Salitone', desc: 'In salita non perde velocità, come se tenesse sempre il gas.' },
  'Costa': { id: 'amphibious', icon: '🐸', name: 'Anfibio', desc: 'Le pozzanghere non lo rallentano e non gli rompono la combo.' },
  'Linus': { id: 'scrub', icon: '🌀', name: 'Scrubber', desc: 'Due scrub per salto e punti tripli.' },
  'Mirco': { id: 'lion', icon: '🦁', name: 'Giovane leone', desc: 'Parte con una moto in più.' },
  'Luigi': { id: 'downhill', icon: '🔧', name: 'Spedivellatore', desc: 'In discesa spedivella: va il 25% più forte e fa punti doppi.' },
  'Renard': { id: 'veteran', icon: '👴', name: 'Il vecchio', desc: '+4 s di tempo massimo e 1 s in più di protezione dopo un urto.' },
  'Paletta': { id: 'spring', icon: '🐰', name: 'Bunny boy', desc: 'Salta come un coniglio: salti più alti del 15% e più lunghi del 10%.' },
  'Andrea': { id: 'precise', icon: '✴️', name: 'Precisione', desc: 'Salti perfetti molto più facili e pagati il doppio.' },
  'Brizio': { id: 'wheelie', icon: '🤘', name: 'Re dell’impennata', desc: 'Impennate fino a 6 s, punti doppi, Yee-haw a ogni impennata.' },
  'Sergio': { id: 'schettino', icon: '⚓', name: 'Capitan Schettino', desc: 'Abbandona la nave per primo: dopo ogni botta riparte con 2 s di turbo.' },
  'Alex': { id: 'rocket', icon: '🚀', name: 'Partenza a razzo', desc: 'Parte con il turbo già carico e nei primi 8 s va il 10% più forte.' },
  'Albertone': { id: 'tank', icon: '🐻', name: 'Carrarmato', desc: 'Le botte lo fermano la metà del tempo e la protezione dopo un urto dura 1 s in più.' },
  'Erika': { id: 'angel', icon: '💘', name: 'Ci pensa Giacu', desc: 'La prima botta di ogni giro non le costa la moto: arriva Giacu e la rimette in sella.' },
  'Maggie': { id: 'sprint', icon: '⚡', name: 'Sprint finale', desc: 'Nell’ultimo quarto di giro va il 10% più forte e fa punti doppi.' },
  'Guccio': { id: 'blessed', icon: '⛪', name: 'Benedetto da San Braulio', desc: 'La grappa dura il 50% in più e gli ricarica metà turbo.' },
  'Gusta': { id: 'mulcher', icon: '🚜', name: 'Trinciatutto', desc: 'Alberi, tronchi e ceppi non gli costano la moto: li trincia e fa punti. Al Gusta Ranch la sua trincia lo lascia passare.' },
  'Daniel': { id: 'slip', icon: '⚡', name: 'Re della scia', desc: 'Prende la scia anche da lontano e più larga, in scia va più forte e il sorpasso in scia vale +600.' },
  'Siro': { id: 'nimble', icon: '🛞', name: 'Sgusciante', desc: 'Sterza il 25% più rapido ovunque: cambia corsia in un lampo e passa nei buchi.' },
  'Albo': { id: 'dry', icon: '🚱', name: 'Acqua? Mai', desc: 'Immune alla bottiglia d’acqua: la spacca e fa punti.' },
};
let skill = '';
const has = id => skill === id;
const photoURL = name => PHOTOS[name] ? (FOTO[PHOTOS[name]] || null) : null;
// v107.1 · schede piloti "ufficiali": ritratto da studio, numero di gara, fascia col nome, abilità con icona a linea
const SKILL_IC = { steady: 'compass', stones: 'rock', drifter: 'snow', sommelier: 'wine', turbo: 'bolt', nose: 'magnet', climb: 'mountain', amphibious: 'wave', scrub: 'scrub', lion: 'helmetplus', downhill: 'downhill', veteran: 'stopwatch', spring: 'spring', precise: 'target', wheelie: 'wheelie', schettino: 'anchor', rocket: 'rocket', tank: 'shield', angel: 'heart', sprint: 'flag', blessed: 'chapel', mulcher: 'tractor', dry: 'nowater', slip: 'chevrons', nimble: 'tyre' };
function riderCardHTML(name, i) {
  const k = PHOTOS[name], sk = SKILLS[name] || {}, nm = name.replace('Il ', '');
  const pic = k ? `<img class="rc-photo" src="img/piloti/${k}.webp" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=window.__edtFoto('${k}')">` : profile.custom?.photo && name === profile.custom.name ? `<img class="rc-photo rc-me" src="${profile.custom.photo}" alt="">` : profile.custom?.av && name === profile.custom.name ? `<span class="rc-photo rc-av">${avSVG(profile.custom.av - 1)}</span>` : `<span class="rc-photo rc-initials">${nm.slice(0, 2).toUpperCase()}</span>`;
  return `${pic}<span class="rc-num">${String(i + 1).padStart(2, '0')}</span><span class="rc-tag">IN SELLA</span>
    <span class="rc-bar"><b class="rc-name">${name.startsWith('Il ') ? '<small>IL</small>' : ''}${nm}</b><span class="rc-skill" title="${sk.desc || ''}">${icon(SKILL_IC[sk.id] || 'star')}<span>${sk.name || ''}</span></span></span>`;
}
window.__edtFoto = k => FOTO[k] || '';
// v125 · avatar per i piloti creati: caschi da enduro disegnati, 12 combinazioni colore/grafica
const AV = [
  ['#e3301c', '#f2efe6', 'stripe', '#ff9b3d'], ['#f2c230', '#1d1d1b', 'bolt', '#3aa0ff'], ['#2f6fe0', '#f2efe6', 'star', '#ff9b3d'],
  ['#3ddc84', '#1d1d1b', 'twin', '#c46bff'], ['#ff7a1a', '#1d1d1b', 'check', '#3aa0ff'], ['#f2efe6', '#e3301c', 'chev', '#3a3a3a'],
  ['#26262a', '#f2c230', 'bolt', '#ffcf3a'], ['#8a4fe0', '#f2efe6', 'dots', '#3ddcc4'], ['#ff4f9a', '#f2efe6', 'twin', '#3a3a3a'],
  ['#1fb5b0', '#f2c230', 'stripe', '#ff9b3d'], ['#7c7f4a', '#f2c230', 'beer', '#3a3a3a'], ['#b8bcc4', '#e3301c', 'flame', '#3aa0ff'],
];
function avSVG(i) {
  i = Math.max(0, i | 0);
  const [c, a, p, l] = AV[i % AV.length], id = 'g' + i;
  const pat = {
    stripe: `<path d="M44 9h12v30H44z" fill="${a}"/>`,
    twin: `<path d="M37 10h6v30h-6zM57 10h6v30h-6z" fill="${a}"/>`,
    star: `<path d="M50 13l4.2 8.6 9.4 1.4-6.8 6.6 1.6 9.4L50 34.6l-8.4 4.4 1.6-9.4-6.8-6.6 9.4-1.4z" fill="${a}"/>`,
    bolt: `<path d="M55 10L40 28h9l-5 13 16-19h-9z" fill="${a}"/>`,
    chev: `<path d="M28 18l22 10 22-10v8l-22 10-22-10z" fill="${a}"/>`,
    dots: `<g fill="${a}"><circle cx="38" cy="24" r="3.6"/><circle cx="50" cy="18" r="3.2"/><circle cx="62" cy="24" r="3.2"/><circle cx="44" cy="32" r="3"/><circle cx="56" cy="32" r="2.6"/></g>`,
    check: `<g fill="${a}"><path d="M20 39h8v-5h-8zM36 34h8v-5h-8zM52 29h8v5h-8zM68 34h8v5h-8zM28 34h8v-5h-8z" opacity="0"/><path d="M44 9h6v6h-6zM50 15h6v6h-6zM44 21h6v6h-6zM50 27h6v6h-6zM44 33h6v6h-6z"/></g>`,
    beer: `<g><path d="M42 14h13v20H42z" fill="${a}"/><path d="M42 14h13v5H42z" fill="#fff"/><path d="M55 19h4a4 4 0 0 1 0 11h-4v-3h4v-5h-4z" fill="${a}"/></g>`,
    flame: `<path d="M20 42c4-11 10-8 11-17 4 6 3 9 8 5 1-7-2-11 3-18 3 8 9 8 6 20 5-2 7-7 9-12 6 8 7 13 9 22z" fill="${a}"/>`,
  }[p] || '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".45" stop-color="${l}"/><stop offset="1" stop-color="#1a1a1a"/></linearGradient><clipPath id="${id}c"><path d="M17 64C14 27 31 9 50 9s36 18 33 55z"/></clipPath></defs>
<circle cx="50" cy="50" r="50" fill="#2b2c28"/><circle cx="50" cy="50" r="50" fill="${c === '#26262a' ? a : c}" opacity=".22"/>
<path d="M17 64C14 27 31 9 50 9s36 18 33 55z" fill="${c}"/><g clip-path="url(#${id}c)">${pat}<path d="M17 64C14 27 31 9 50 9s36 18 33 55z" fill="#000" opacity=".12" transform="translate(6 4)"/></g>
<path d="M13 41Q50 23 87 41l-4 7Q50 32 17 48z" fill="${c}" stroke="#0006" stroke-width="1.5"/><path d="M13 41Q50 23 87 41l-1.3 2.4Q50 26 14.4 43.4z" fill="${a}"/>
<path d="M18 52h64v6H18z" fill="#1d1d1b"/><rect x="27" y="45" width="46" height="20" rx="8" fill="#1d1d1b"/><rect x="30" y="48" width="40" height="14" rx="6" fill="url(#${id})"/><path d="M33 50h12l-6 10h-6z" fill="#fff" opacity=".35"/>
<path d="M28 66h44l-7 21q-15 7-30 0z" fill="${c}" stroke="#0006" stroke-width="1.5"/><path d="M38 71h24l-3 10H41z" fill="#1d1d1b"/><g fill="${a}"><rect x="41" y="73" width="3" height="6" rx="1"/><rect x="48.5" y="73" width="3" height="6" rx="1"/><rect x="56" y="73" width="3" height="6" rx="1"/></g>
</svg>`;
}
const myAv = () => (profile.custom?.av | 0);
const avSpan = (n, cls = '', label = '') => `<span class="avatar avsvg ${cls}"${label ? ` aria-label="${label}"` : ''}>${avSVG(n - 1)}</span>`;
// voce di classifica: pilota EDT → foto; pilota creato con casco scelto → casco; altrimenti cerchio vuoto
// v126 · foto profilo caricata dal giocatore (vale per il suo nome in classifica, prima di tutto il resto)
const phSpan = (url, cls = '', n = '') => `<span class="avatar ${cls}"${n ? ` data-pn="${n}"` : ''}><img src="${url}" alt=""></span>`;
const entryAv = (e, cls = '') => { const pn = String(e?.n || '').toLowerCase(), ph = C.photoOf(pn); if (ph) return phSpan(ph, cls, pn);
  const base = RIDERS.includes(e?.r) ? avatarHTML(e.r, cls) : e?.av > 0 ? avSpan(e.av, cls) : '<i class="noav"></i>';
  return pn ? base.replace(/^<(span|i) class="/, `<$1 data-pn="${pn}" data-pc="${cls}" class="`) : base; };
// quando arrivano foto nuove dal server, le voci già a schermo si aggiornano da sole
function swapPhotos(root = document) { root.querySelectorAll?.('[data-pn]').forEach(el => { if (el.querySelector('img[data-ph]')) return; const ph = C.photoOf(el.dataset.pn); if (!ph) return; const cls = el.dataset.pc ?? [...el.classList].filter(c => c === 'tiny' || c === 'big').join(' '); const n = document.createElement('span'); n.className = 'avatar ' + cls; n.dataset.pn = el.dataset.pn; n.innerHTML = `<img data-ph="1" src="${ph}" alt="">`; el.replaceWith(n); }); }
C.onPhotos(() => swapPhotos());
// v146 · Play Store: ogni foto caricata dai giocatori si può aprire e segnalare
document.addEventListener('click', e => {
  const sp = e.target.closest?.('[data-pn]'); if (!sp || !sp.querySelector('img')) return;
  const pn = sp.dataset.pn, ph = C.photoOf(pn); if (!ph || pn === String(C.getNick() || '').toLowerCase()) return;
  e.preventDefault(); e.stopPropagation();
  const m = document.createElement('div'); m.className = 'phmodal';
  m.innerHTML = `<div class="phbox"><img src="${ph}" alt=""><b>${pn.toUpperCase()}</b><small>Foto caricata da un giocatore</small><div class="phbtns"><button type="button" class="secondary" id="phrep">🚩 SEGNALA FOTO</button><button type="button" class="primary" id="phok">CHIUDI</button></div></div>`;
  document.body.appendChild(m); A.sfx?.click?.();
  const close = () => m.remove();
  m.addEventListener('click', ev => { if (ev.target === m) close(); });
  m.querySelector('#phok').onclick = close;
  m.querySelector('#phrep').onclick = () => { C.reportPhoto(pn); close(); toast('🚩 FOTO SEGNALATA: NON LA VEDI PIÙ. GRAZIE!', 'green'); document.querySelectorAll(`[data-pn="${pn}"] img`).forEach(i => i.remove()); };
}, true);
const myPhoto = () => (isCustom() && profile.custom?.photo) || '';
// nel campo "pilota" della classifica il casco viaggia in coda al nome (Nome~7): niente modifiche al foglio
// v125.3 · chi ha corso: il nome in classifica, col pilota scelto se è diverso («Pizzi con Il Gabbah»)
const whoRan = () => { const n = C.getNick(), r = profile.rider; return n && n.toLowerCase() !== r.toLowerCase() && !isCustom() ? `${n} <small>con ${r}</small>` : r; };
const riderTag = () => isCustom() && myAv() ? profile.rider.slice(0, 16) + '~' + myAv() : profile.rider;
function avatarHTML(name, cls = '') {
  if (name && profile.custom?.photo && name === profile.custom.name && !RIDERS.includes(name)) return phSpan(profile.custom.photo, cls);   // v126
  if (name && profile.custom?.av && name === profile.custom.name && !RIDERS.includes(name)) return avSpan(profile.custom.av, cls, name);
  const url = photoURL(name);
  return url
    ? `<span class="avatar ${cls}"><img src="${url}" alt="Foto di ${name}"></span>`
    : `<span class="avatar initials ${cls}" aria-label="${name}">${name.replace('Il ', '').slice(0, 2).toUpperCase()}</span>`;
}

// ---------- Stato ----------
const profile = P.profile;
// v108.3 · chi non è dell'EDT si crea il suo pilota (nome e numero) e può correre anche coi piloti EDT
// v229 · nome scelto in classifica: se è quello di un pilota EDT si aggiunge il numero di gara
function takeNick(n) {
  if (!C.isEdt() && isEdtName(n)) { const nn = C.cleanNick(n + ' ' + riderNum()); toast(`${n.toUpperCase()} È GIÀ UN PILOTA EDT: IN CLASSIFICA SARAI «${nn.toUpperCase()}»`, 'gold'); n = nn; }
  C.setNick(n); return n;
}
const isEdtName = n => RIDERS.some(r => r.toLowerCase() === String(n).toLowerCase() || r.replace('Il ', '').toLowerCase() === String(n).toLowerCase());   // v112
const isCustom = () => !!profile.custom && profile.rider === profile.custom.name && !RIDERS.includes(profile.rider);
const riderNum = () => isCustom() ? profile.custom.num : RIDERS.indexOf(profile.rider) + 1;
if (!RIDERS.includes(profile.rider) && !isCustom()) profile.rider = RIDERS[0];
// v108.3 · due classifiche: chi giocava già prima di questa versione è dell'EDT; i nuovi entrano con la parola segreta o il link d'invito
if (!C.edtDecided()) C.setEdt((profile.xp || 0) > 0 && !profile.custom);
const grpLabel = () => C.isEdt() ? 'CLASSIFICA EDT' : 'CLASSIFICA DI TUTTI';
let mode = Math.min(P.MODES.length - 1, Math.max(0, profile.mode | 0));
if (P.MODES[mode]?.event && !P.eventOn(P.MODES[mode].event)) mode = 0;   // v127 · evento finito: si torna all'Easy
if (P.MODES[mode]?.hidden) mode = 0;   // v59 · percorso tolto: si torna al Giro easy
if (!P.isUnlocked(P.MODES[mode])) mode = 0;
// v106.5 · link "batti il mio fantasma": ?fantasma=Nome&p=percorso
let ghostWant = null;
{ const q = new URLSearchParams(location.search), n = (q.get('fantasma') || '').slice(0, 24), m = +q.get('p');
  if (n && P.MODES[m] && !P.MODES[m].hidden) { ghostWant = { n, m }; mode = m; setTimeout(() => { if (state === 'ready') toast('👻 ' + n.toUpperCase() + ' TI SFIDA SU ' + P.MODES[m].name.toUpperCase() + ': PREMI VIA E BATTI IL SUO FANTASMA', 'gold'); }, 2500); } }
// ---------- Tracciato del percorso scelto ----------
let runSeed = 1;
function layoutFor(m, fresh = false) {
  const md = P.MODES[m];
  if (md.random === 'daily') return randomLayout(makeRng(P.todayKey() * 7 + 13));
  if (md.random === 'run') { if (fresh) runSeed = (Date.now() ^ (Math.random() * 1e9)) >>> 0; return randomLayout(makeRng(runSeed)); }
  return variantLayout(md.layout, variantOf(m));
}
// v97 · VARIANTE DELLA SETTIMANA: ogni lunedì i percorsi fissi cambiano ordine dei tratti e curve (uguale per tutti)
const VARIANT_NAMES = ['A', 'B', 'C'];
function variantOf(m) { const md = P.MODES[m]; if (!md?.layout || md.ice || md.leap || md.random || md.story) return 0; return ((P.weekKey() % 9973) + m * 31) % 3; }
function variantLayout(layout, v) {
  if (!v || !layout || layout.length < 3) return layout;
  const first = layout[0], rest = layout.slice(1);
  if (v === 1) return [first, ...rest.slice().reverse()];
  const k = Math.ceil(rest.length / 2), rot = rest.slice(k).concat(rest.slice(0, k));
  return [first, ...rot.map(x => (x.t === 0 || x.t === 1) && !x.climb ? { ...x, down: x.down ? 0 : 1 } : x)];
}
const SEG_SHORT = ['BOSCO', 'POZZE', 'SALITA', 'MULA'];
function renderTrackbar() {
  const segs = layoutSegments();
  $('trackbar').querySelectorAll('.seg').forEach(e => e.remove());
  const html = segs.map(g => `<span class="seg s${g.t}${g.climb && g.t !== 2 ? ' up' : ''}${g.down ? ' down' : ''}" style="flex:${(g.to - g.from).toFixed(2)}" title="${g.name}">${P.MODES[mode].ice || P.MODES[mode].id >= 10 ? (g.to - g.from > 5 ? g.name.split(' ')[0] : '') : g.to - g.from > 9 ? SECTION_NAMES[g.t].split(' ')[0] : g.to - g.from > 5 ? SEG_SHORT[g.t] : ''}</span>`).join('');
  $('trackbar').insertAdjacentHTML('afterbegin', html);
}
function applyLayout(fresh = false) { setLayout(layoutFor(mode, fresh)); renderTrackbar(); }
// Mini-altimetria per le schede dei percorsi.
function stripHTML(layout) {
  const tot = layout.reduce((a, x) => a + x.len, 0);
  return `<span class="strip">${layout.map(x => `<i class="s${x.t}${x.climb && x.t !== 2 ? ' up' : ''}${x.down ? ' down' : ''}" style="flex:${(x.len / tot * 100).toFixed(1)}"></i>`).join('')}</span>`;
}
const ghostKey = () => P.MODES[mode].leap ? null : P.MODES[mode].random === 'daily' ? 'd' + P.todayKey() : P.MODES[mode].random ? null : String(mode) + (variantOf(mode) ? 'v' + variantOf(mode) : '');
let state = 'ready';
let lane = 1, px = 1, jump = 0, jumpBuffer = 0, elapsed = 0, score = 0, lives = 3, objects = [], spawn = 0, invincible = 0, last = 0, roadTime = 0;
let toastTime = 0, gas = false, wet = 0, routePhase = -1, countdown = 0, countStep = 0;
let combo = 0, comboTime = 0, charge = 0, turbo = 0, magnet = 0, wave = 0, prevSafe = 1, lastBigLog = -9, fxSerial = 0, fxKind = 'coin';
let speedSm = .4, lean = 0, bodyLean = 0, suspension = 0, springVelocity = 0, wheelPhase = 0, whip = 0, scrubbed = 0, shake = 0, speedNow = 1;
let timeOfDay = '', heroDir = '', slideT = 0, speedFx = null;
let rng = Math.random, run = null, announced = new Set(), missionCheck = 0, lastCheer = -10;
// v16: percorso a distanza con tempo massimo, moto con dinamica laterale, caduta e rallentatore.
// Fantasma del record: dove eri, secondo per secondo, nel tuo giro migliore arrivato al rifugio.
const GHOST_KEY = 'edt-ghost-v1';
let ghosts = {}; try { ghosts = JSON.parse(localStorage.getItem(GHOST_KEY) || '{}') || {}; } catch { ghosts = {}; }
let ghostSplits = [], ghostPassed = false, ghostNextSplit = 0;
function ghostCourse(t) {
  const k = ghostKey(), g = k && ghosts[k]; if (!g || !g.splits?.length) return null;
  const i = t * 2, a = Math.floor(i);
  if (a >= g.splits.length - 1) return GAME_LENGTH;
  return g.splits[a] + (g.splits[a + 1] - g.splits[a]) * (i - a);
}
let course = 0, vx = 0, crash = 0, fallT = 0, stun = 0, slowmo = 0, slowScale = 1, timeLimit = 70, kmh = 0, warned = false;
const courseLength = diff => (P.MODES[mode]?.school ? 5 : 1) * (60 * (1 + diff * .35) + 16);   // v145.2 · il giro di prova è lungo 5 volte: la strada non finisce prima delle tappe // distanza del percorso (unità di strada)
// v17: birre, vino (calamita), grappa (super salto), acqua (malus), orecchie da coniglio, impennata, discese.
let grappa = 0, waterT = 0, earsT = 0, earsPermanent = false, errors = 0;
let wheelie = false, wheelieHeld = false, wheelieT = 0, wheelieCD = 0, lastYee = -10, downAnnounced = false, lastSpecial = -9;
let jumpDur = JUMP_DURATION, jumpH = JUMP_HEIGHT;
let bs = {}; // v44 · caratteristiche della moto scelta in officina
// v46 · Ice Scrofy: derapate sul ghiaccio con le gomme chiodate
let slalomN = 0, lastFord = -9, lastAnimal = -9, turboReadyT = 0;
// v84 · Dopo migliora: la salita si fa dosando il gas (trazione); se ti pianti si spinge la moto
let grip = .5, stallT = 0, stalled = false, pushP = 0, spinMsgAt = -9, tractOn = false;
let desert = false, sandT = 0, sandStuck = false, flat = false, fixP = 0;
let firstRun = false, retryGift = false;   // v164 · firstRun = primo giro in assoluto (non si può perdere) · retryGift = +10 s chiesti col tasto RIPROVA
let tutDoneAt = -99, easyRun = false, tutRunNow = false, rookieT = 0, xgAt = [];   // xgAt · v127 quando escono i pacchi d'oro   // rookieT · v125.4 secondi in più nei primi giri sull'Easy di chi arriva da fuori
   // easyRun · v109.4 primo giro di chi arriva da fuori: ostacoli più radi nella prima parte   // v109.4 · quando è finito il giro guidato (per non coprirne l'ultimo messaggio)   // v106.7 · Desertone: sabbia sulle dune e gomma bucata
let wasTract = false, lastWaveFlash = -9, barT = 0, barsLeft = 0, nextBar = 0;   // v84 · sosta al bar (Giro easy)
// v84 · Sfida del giorno: una regola diversa ogni giorno, uguale per tutti
const dailyRule = () => { const r = DAILY_RULES.find(x => x.id === V2_DAILY.r); return { ...r, desc: 'Oggi si corre su «' + P.MODES.find(x => x.id === V2_DAILY.m).name + '». ' + (r.id === 'rush' ? 'Tempo limite 6 secondi più corto.' : r.id === 'fog' ? 'Nebbia per tutto il giro: si vede poco davanti.' : r.desc) }; };
const rule = id => mode === 3 && dailyRule().id === id;
const feat = k => !!P.MODES[mode][k] || rule(k);
// v58 · ogni percorso ha la sua immagine (img/track-N.webp); alcune sono illustrazioni dedicate
const TRACK_ART_FILE = { 8: 'track-8', 1: 'salita-infame', 2: 'angelo-potter-card', 9: 'ice-scrofy', 13: 'anti-gev', 14: 'gusta-ranch', 17: 'christmas-madness', 18: 'leventino', 20: 'mirco-gabbah-fest', 21: 'leventino-vietnam-2', 22: 'track-0' };   // v160 · 22 = giro di prova: prima chiedeva un'immagine che non esiste
const psOf = m => Math.max(1, P.SHOWN().indexOf(m) + 1);   // v59 · numero di prova speciale contando solo i percorsi in menu
const CARTE3D = new Set([1, 2, 4, 8, 9, 13, 14, 15, 16, 17, 18, 20, 21]);   /* v221 · tutte le carte dei percorsi nello stesso stile 3D della carta del Giro Easy (rifatte con Higgsfield partendo dalla vecchia immagine di ognuno: foto, loghi e locandine erano stili diversi) */
const trackArtOf = m => CARTE3D.has(m.id) ? 'img/carte3d/t-' + m.id + '.webp?v=1' : m.id === 4 ? 'next/menu/t-e.webp?v=8' : 'img/' + (TRACK_ART_FILE[m.id] || 'track-' + m.id) + '.webp?t=1';
// v57 · Anti-GEV: jeep delle Guardie Ecologiche Volontarie a bordo pista (z in metri davanti alla moto, negativo = davanti)
// v59 · salto di Angelo
let leapMul = 1, leapZRate = .5, leapFree = 1, canyonX0 = null, canyonLen = 400, canyonLand = 0, leapTurbo = false, leapV = 10;
let leap = false, leapState = 0, leapPow = 0, leapPitch = 0, leapW = 0, leapStartT = 0, leapStartKmh = 0, leapDist = 0, leapBest = 0, lastHopAt = -9, leapEndT = 0, leapPerfect = false;
let travelRate = 25;
let gev = false, gevZ = 8, gevThrow = 4, gevArm = 0, gevLost = 0, gevGone = false, gevShout = 0, gevSide = 1, gevFine = 0, gevPresa = false, gevMulte = 0;   // v248 · gevPresa = giro chiuso dalle guardie, gevMulte = multe da 10 secondi prese in pista
const GEV_OFF = 1.72;   // v125.2 · la jeep corre sul bordo della pista, non più sopra la staccionata (era 2,15)
const GEV_SHOUTS = ['📢 FERMO! GUARDIE ECOLOGICHE!', '📢 ACCOSTI LA MOTO!', '📢 DOCUMENTI E LIBRETTO!', '📢 QUI NON SI PUÒ PASSARE!', '📢 HA VISTO IL CARTELLO?', '📢 SCENDA DALLA MOTO!'];
const GEV_SOFT = new Set(['pigpen', 'hayCart', 'forkShort', 'forkSafe', 'gevmark', 'bar', 'ristoro', 'coin', 'helmet', 'wine', 'grappa', 'water', 'sgap', 'shortcut', 'gate', 'ramp', 'ford']);
// v48 · fantasma del primo nella classifica del gruppo
let gGhost = null, gGhostPassed = false;
// v50 · guida libera: la moto va dove la porti (niente più corsie fisse).
// steer = -1..1 (frecce, pulsanti, dito tenuto a lato, joypad) · aimPx = punto dove andare (mouse, dito trascinato).
let keyAt = { l: 0, r: 0 }, btnAt = { l: 0, r: 0 };
const TAP_MS = 190;   // tocco breve = una corsia intera (come prima); tenuto = sterzo libero
let keyL = false, keyR = false, btnL = false, btnR = false, zoneSteer = 0, padSteer = 0, aimPx = null, lastSteerDir = 0, edgeT = 0, lastEdgeMsg = -9;
const steerNow = () => Math.max(-1, Math.min(1, (keyR ? 1 : 0) - (keyL ? 1 : 0) + (btnR ? 1 : 0) - (btnL ? 1 : 0) + zoneSteer + padSteer + tiltSteer));
// v62 · sterzo inclinando il telefono (giroscopio): si attiva dal menu; lo "zero" è la posizione del telefono al via.
// v106.2 · vibrazione del telefono mentre giochi (Android: l'iPhone non la permette alle pagine web). Si spegne dal menu.
let hapticOn = true, lastBuzz = 0, rumbleT = 0;
try { hapticOn = localStorage.getItem('edt-vibra') !== '0'; } catch {}
function buzz(p) {
  if (!hapticOn || !navigator.vibrate) return false;
  const now = performance.now();
  // impulsi troppo corti molti telefoni li ignorano: minimo 22 ms e un filo più forti
  const pat = (Array.isArray(p) ? p : [p]).map((v, i) => i % 2 ? v : Math.max(22, Math.round(v * 1.4)));
  if (pat.length === 1 && pat[0] < 60 && now - lastBuzz < 70) return false;
  lastBuzz = now; try { return navigator.vibrate(pat); } catch { return false; }
}
let tiltOn = false, tiltSteer = 0, tiltZero = null, tiltRaw = 0;
let lefty = false; try { lefty = localStorage.getItem('edt-lefty') === '1'; } catch {}
let btnSize = 'm'; try { btnSize = localStorage.getItem('edt-btnsize') || 'm'; } catch {}   // v115 · tasti piccoli / medi / grandi   // v114 · tasti invertiti per i mancini
try { const st = localStorage.getItem('edt-tilt'); tiltOn = st === '1' || (st === null && (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0)); } catch {}
// v108.9 · sterzo inclinando = modo principale su telefono e tablet: si riaccende una volta per tutti (si spegne sempre dalla pausa)
try { if (!localStorage.getItem('edt-tilt-v2') && (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0)) { localStorage.setItem('edt-tilt-v2', '1'); localStorage.setItem('edt-tilt', '1'); tiltOn = true; } } catch {}   // v101.1 · sul telefono si sterza inclinando di serie (chi l'ha spento resta senza)
function tiltAngle(e) {
  const a = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
  if (a === 90) return e.beta;          // orizzontale, tasto home a destra
  if (a === -90 || a === 270) return -e.beta;
  return e.gamma;                       // verticale
}
let tiltSeen = 0, tiltOriSeen = 0;
// v149 · sensibilità dello sterzo inclinando: bassa (serve inclinare di più), media, alta (basta poco)
const thumbOn = () => { try { return localStorage.getItem('edt-steer') === 'p'; } catch { return false; } };   // v200 · sterzo col pollice sul GAS (solo guida nuova)
/* v222 · JOYPAD VIRTUALE (richiesto da un giocatore il 21/12: «più figo del telefono da inclinare»): levetta sotto il pollice sinistro, GAS e FRENO a destra.
   edt-steer: 'j' joypad, 'p' pollice sul GAS, 't' inclinando. Chi non ha mai scelto parte col joypad (JOY_DEF) */
const JOY_DEF = true;
const steerPref = () => { try { const v = localStorage.getItem('edt-steer'); if (v === 'j' || v === 'p' || v === 't') return v; } catch {} return JOY_DEF ? 'j' : 't'; };
const steerLabel = () => '🕹 COMANDI: ' + ({ j: 'JOYPAD', p: 'POLLICE SUL GAS', t: 'INCLINANDO' }[steerPref()]);
let tiltSens = 'm'; try { tiltSens = localStorage.getItem('edt-tilt-sens') || 'm'; } catch {}
const sensLabel = () => '🎚 STERZO: ' + ({ s: 'MORBIDO', m: 'MEDIO', h: 'RAPIDO' }[tiltSens] || 'MEDIO');
function cycleSens() { tiltSens = { s: 'm', m: 'h', h: 's' }[tiltSens] || 'm'; try { localStorage.setItem('edt-tilt-sens', tiltSens); } catch {} return sensLabel(); }
function tiltApply(raw) {
  tiltRaw = raw;
  if (tiltZero === null) tiltZero = tiltRaw;
  const d = tiltRaw - tiltZero, dead = tiltSens === 'h' ? 2.5 : 3, full = { s: 22, m: 16, h: 11 }[tiltSens] || 16;   // v149 · sensibilità regolabile   // 3° di zona morta, sterzata piena a 16°
  // v106.2 · curva più dolce al centro (correzioni fini precise) e filtro sul tremolio del sensore
  const lin = Math.abs(d) < dead ? 0 : Math.max(-1, Math.min(1, (d - Math.sign(d) * dead) / (full - dead)));
  const tgt = Math.sign(lin) * Math.pow(Math.abs(lin), 1.35);
  tiltSteer = Math.abs(tgt) < .02 ? 0 : tiltSteer + (tgt - tiltSteer) * .45;
}
// v102.2 · sterzo "a volante" in qualunque posizione: si misura la rotazione del telefono attorno all'asse dello schermo
// rispetto a come lo tenevi al VIA (quaternioni, niente angoli di Eulero). Così funziona anche sdraiati a letto
// o col telefono sopra la faccia, dove gamma/beta non cambiano e alpha sì.
const D2R = Math.PI / 180;
function oriQuat(a, b, g) {   // W3C: Z(alpha) · X'(beta) · Y''(gamma)
  const ca = Math.cos(a * D2R / 2), sa = Math.sin(a * D2R / 2), cb = Math.cos(b * D2R / 2), sb = Math.sin(b * D2R / 2), cg = Math.cos(g * D2R / 2), sg = Math.sin(g * D2R / 2);
  return [ca * cb * cg - sa * sb * sg, ca * sb * cg - sa * cb * sg, ca * cb * sg + sa * sb * cg, ca * sb * sg + sa * cb * cg];   // w, x, y, z
}
let tiltQ0 = null, tiltA0 = 0;
function twistDeg(q) {   // rotazione attorno all'asse z del telefono rispetto al riferimento tiltQ0
  const [w0, x0, y0, z0] = tiltQ0, [w, x, y, z] = q;
  const rw = w0 * w + x0 * x + y0 * y + z0 * z, rz = w0 * z - z0 * w - x0 * y + y0 * x;   // conj(q0) · q
  let d = 2 * Math.atan2(rz, rw) / D2R; if (d > 180) d -= 360; if (d < -180) d += 360; return d;
}
window.addEventListener('deviceorientation', e => {
  if (e.gamma === null || e.gamma === undefined) return;
  tiltSeen = tiltOriSeen = performance.now();
  const q = oriQuat(e.alpha || 0, e.beta || 0, e.gamma || 0);
  // v142 · la bussola (alpha) dei telefoni Android sbanda dopo qualche minuto e lo sterzo impazziva: se il telefono non è piatto
  // si misura la rotazione solo con la gravità (beta/gamma, niente bussola); la bussola resta solo per chi gioca sdraiato col telefono piatto
  const bR = (e.beta || 0) * D2R, gR = (e.gamma || 0) * D2R, ux = -Math.sin(gR) * Math.cos(bR), uy = Math.sin(bR), upA = Math.atan2(ux, uy) / D2R, flat = Math.hypot(ux, uy) < .3;
  if (tiltZero === null || !tiltQ0) { tiltQ0 = q; tiltA0 = upA; }
  let raw;
  if (!flat) { let d = upA - tiltA0; if (d > 180) d -= 360; if (d < -180) d += 360; raw = -d; }
  else raw = -twistDeg(q);   // a destra = come girare un volante verso destra
  if (!tiltOn) { tiltSteer = 0; tiltRaw = raw; return; }
  tiltApply(raw);
});
// v65 · riserva: alcuni telefoni non mandano l'orientamento ma solo l'accelerometro (gravità)
window.addEventListener('devicemotion', e => {
  const g = e.accelerationIncludingGravity; if (!g || g.x === null || g.x === undefined) return;
  tiltSeen = performance.now();
  if (!tiltOn) { tiltSteer = 0; return; }
  if (performance.now() - tiltOriSeen < 600) return;   // l'orientamento c'è: uso quello
  const a = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
  const ax = a === 90 ? g.y : (a === -90 || a === 270) ? -g.y : -g.x;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? -1 : 1;   // v106.5 · anche iPad (si presenta come Mac)
  tiltApply(Math.asin(Math.max(-1, Math.min(1, ios * ax / 9.81))) * 180 / Math.PI);
});
// v65 · iPhone: dopo un ricaricamento il permesso ai sensori va richiesto di nuovo con un tocco
// v106.5 · su iPhone il permesso vale solo da un tocco "completo" (touchend/click), non da pointerdown
const askTilt = () => {
  if (tiltOn && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function' && performance.now() - tiltSeen > 1000)
    DeviceOrientationEvent.requestPermission().catch(() => {});
};
for (const ev of ['touchend', 'click']) document.addEventListener(ev, askTilt, { passive: true });
// v109 · musica del menu: parte al primo tocco (prima il browser non lascia suonare) e resta in sottofondo finché non si parte
let quietMenu = false;   // v109.7 · dopo "ESCI DAL GIOCO" la musica del menu non riparte da sola
document.addEventListener('click', () => { if ((state === 'ready' || state === 'ended') && !howPlaying() && !quietMenu) { A.unlock(); A.menuMusic(); } }, { passive: true });
// v109.9 · TEST FLUIDITÀ: 5 prove da 4 secondi (normale, senza audio, terreno fermo, scenario fermo, niente 3D) e una tabella da fotografare
async function runDiag() {
  if (!world?.dbg) return;
  const D = world.dbg, ov = $('overlay'), wasSound = A.isEnabled();
  const box = document.createElement('div'); box.className = 'diagbox'; box.innerHTML = '<b>TEST FLUIDITÀ</b><span id="diagstep">preparo…</span>'; $('game').appendChild(box);
  ov.classList.add('hidden');
  const measure = ms => new Promise(res => { const ts = diagStamps = []; const t0 = performance.now(); const tick = t => { if (t - t0 < ms) requestAnimationFrame(tick); else { diagStamps = null; if (ts.length < 2) { res({ fps: 0, worst: 0, med: 0 }); return; } const d = []; for (let i = 1; i < ts.length; i++) d.push(ts[i] - ts[i - 1]); d.sort((a, b) => a - b); res({ fps: Math.round((ts.length - 1) * 1000 / (ts[ts.length - 1] - ts[0])), worst: Math.round(d[d.length - 1] || 0), med: Math.round(d[Math.floor(d.length / 2)] || 0) }); } }; requestAnimationFrame(tick); });
  const steps = [['normale', () => {}], ['senza audio', () => A.setEnabled(false)], ['terreno fermo', () => { D.noTerrain = true; }], ['terreno + scenario fermi', () => { D.noScenery = true; }], ['niente 3D', () => { diagNoDraw = true; }]];
  const out = [];
  for (const [name, set] of steps) { set(); $('diagstep').textContent = name + '…'; await measure(600); const r = await measure(4000); out.push([name, r]); }
  D.noTerrain = D.noScenery = false; diagNoDraw = false; A.setEnabled(wasSound); ov.classList.remove('hidden');
  const q = world.perfInfo ? world.perfInfo() : {};
  box.innerHTML = `<b>TEST FLUIDITÀ · v${GAME_VERSION}</b><table>${out.map(([n, r]) => `<tr><td>${n}</td><td>${r.fps} FPS</td><td>mediana ${r.med} ms</td><td>peggiore ${r.worst} ms</td></tr>`).join('')}</table><small>Q${q.q ?? '?'}${q.lite ? ' leggera' : ''} · ×${q.pr ?? '?'} · ${innerWidth}×${innerHeight}@${devicePixelRatio} · inclina ${tiltOn ? 'sì' : 'no'}</small><button type="button" class="secondary" id="diagok">CHIUDI</button>`;
  $('diagok').onclick = () => box.remove();
}
// v109.7 · ESCI DAL GIOCO: chiude il giro, spegne tutti i suoni, esce dallo schermo intero e torna in cima alla pagina
function exitGame() {
  quietMenu = true; A.engineStop(); A.stopVoice(); A.musicStop(true);
  state = 'ready'; setDisabled(false); renderReady();
  if (inFull()) exitFull();
  setTimeout(() => { window.scrollTo({ top: 0, behavior: 'auto' }); toast('A PRESTO! QUANDO VUOI RIPARTIRE TOCCA ACCENDI LA MOTO', 'green'); }, 350);
}
function howPlaying() { return !!document.querySelector('.howmodal') || [...document.querySelectorAll('.howvideo video')].some(v => !v.paused); }
document.querySelectorAll('.howvideo video').forEach(v => { v.addEventListener('play', () => A.menuMusic(false)); v.addEventListener('pause', () => { if (state === 'ready' || state === 'ended') A.menuMusic(); }); });
setInterval(() => {   // v66 · il pulsante del menu mostra se il telefono manda l'inclinazione
  const b = document.getElementById('tiltmenu'); if (!b || !b.offsetParent) return;
  const live = performance.now() - tiltSeen < 1200;
  b.innerHTML = iconize('📱 STERZO INCLINANDO: ' + (tiltOn ? 'SÌ' + (live ? ' · ' + Math.round(tiltRaw) + '°' : '') : 'NO'));
}, 300);
async function setTilt(on) {
  if (on && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    try { if (await DeviceOrientationEvent.requestPermission() !== 'granted') { toast('📱 PERMESSO AL GIROSCOPIO NEGATO', 'red'); on = false; } } catch { on = false; }
  }
  tiltOn = on; tiltZero = null; tiltSteer = 0;
  if (on) setTimeout(() => {   // v65 · se il telefono non manda i sensori lo dico chiaramente
    if (!tiltOn) return;
    if (performance.now() - tiltSeen > 1500) toast(window.top !== window ? '📱 QUI I SENSORI SONO BLOCCATI: APRI IL GIOCO DAL SITO ilgabbah-ux.github.io/edt-giro-easy' : '📱 IL TELEFONO NON MANDA I DATI DI INCLINAZIONE (CONTROLLA I PERMESSI DEI SENSORI DI MOVIMENTO)', 'red');
    else toast('📱 INCLINAZIONE OK: ' + Math.round(tiltRaw) + '°', 'gold');
  }, 1600);
  try { localStorage.setItem('edt-tilt', on ? '1' : '0'); } catch {}
  return on;
}
let wasClimb = false, throttleSlip = 0, overT = 0, wasSweet = false, gasLock = false, gasDownAt = 0, noClimbT = 0;
let ice = false, drift = 0, driftT = 0, driftSum = 0, driftPend = 0, driftChain = 0, driftGap = 9, driftScore = 0, driftBest = 0, driftCount = 0, snowT = 0, bendNow = 0, lastWall = -9, driftM = 0, driftMP = 0;   // v92 · metri percorsi di traverso
// v41 · avversari EDT in pista, scorciatoie di Angelo e meteo che cambia
let draftT = 0, draftR = null, draftSaid = -9, lastDraftAt = -9, catchT = 0;   // v107 · scia dietro ai compagni e rimonta
let peloAt = -99, volata = 0, champRun = false, icyWarn = 0, ristoroDone = 0, sweatAt = 6, ristLane = 0, ristAt = 0, ristShown = false;   // v130 · v132
let rivals = [], lastSuka = -99, shortcutsDone = 0, nextShortcut = 0, shownPos = '';
let dirtK = 0, dirtShown = 0;   // v149 · fango addosso
let trickT = 0, trickDone = false, trickName = '', trickSide = 1, trickN = 0;   // v149 · trucchi in volo
const TRICK_DUR = .4;
const TRICKS = ['WHIP', 'SUPERMAN', 'NAC-NAC', 'TABLETOP', 'HEEL CLICKER', 'CAN-CAN'];
let weather = { rain: 0, fog: 0, dusk: 0, night: 0, flash: 0 }, nextFlash = 5, weatherPlan = [], weatherSaid = '', lastRainMud = 0;
const curLift = () => jumpHeight(jump, jumpDur, jumpH);
// Potenziamenti dell'officina (letti a inizio giro) e premi del rifugio.
let up = { engine: 0, susp: 0, tank: 0, tyres: 0, helmet: 0, nose: 0, balance: 0, grit: 0, clutch: 0, ecu: 0, damper: 0, skid: 0, wings: 0, camel: 0, eyes: 0 }, skidLeft = 0, maxLives = 3, startBoosts = [];
const turboMax = () => 3 + up.tank * .4;
const comboMax = () => 4.5 + up.grit * .5 + (has('steady') ? 2 : 0) + (bs.combo || 0);
function breakCombo() { if (has('steady')) { combo = Math.floor(combo / 2); comboTime = combo ? comboMax() : 0; } else combo = comboTime = 0; }
const earsOn = () => earsPermanent || earsT > 0;

const newRun = () => ({ caps: 0, airCaps: 0, jumps: 0, perfect: 0, scrubs: 0, near: 0, maxMult: 1, turbos: 0, splashes: 0, hits: 0, magnets: 0, helmets: 0, grappas: 0, waters: 0, wheelies: 0, wheelieMax: 0, errors: 0, score: 0, ramps: 0, cleanSectors: 0 });

// ---------- Audio e incitamenti ----------
A.setEnabled(profile.sound !== false);
// Le voci MP3 sono preziose: almeno 12 s tra una voce e l'altra e 30 s prima di ripetere la stessa.
let lastVoice = -99; const lastClip = {};
function voice(text, force = false) {
  const key = /gas/i.test(text) ? 'gas' : /così|cosi/i.test(text) ? 'success' : 'vai';
  const now = performance.now() / 1000;
  if (!force && (now - lastVoice < 12 || now - (lastClip[key] ?? -99) < 30)) return;
  lastVoice = now; lastClip[key] = now;
  A.speak(text);
}
function cheer(text, force = false, withVoice = false) {
  if (!force && elapsed - lastCheer < 5) return;
  lastCheer = elapsed;
  toast(text);
  if (withVoice) voice(text);
}

// ---------- Messaggi a schermo ----------
// I messaggi scorrono in una colonna a sinistra, sotto il punteggio: la strada al centro resta libera.
let lastToast = '', lastToastAt = 0;
// v89 · un avviso alla volta: coda con priorità (rosso > oro > resto), i vecchi scadono
const toastQ = []; let toastBusy = false;
function toast(t, kind = '') {
  const now = performance.now();
  if (t === lastToast && now - lastToastAt < 1500) return;
  if (toastQ.some(q => q.t === t)) return;
  lastToast = t; lastToastAt = now;
  toastQ.push({ t, kind, at: now, pri: kind === 'red' ? 3 : kind === 'gold' ? 2 : 1 });
  toastQ.sort((a, b) => b.pri - a.pri || a.at - b.at);
  if (toastQ.length > 3) toastQ.length = 3;
  pumpToast();
}
function pumpToast() {
  if (toastBusy) return;
  const now = performance.now();
  while (toastQ.length && now - toastQ[0].at > 4500) toastQ.shift();
  if (!toastQ.length) return;
  const { t, kind } = toastQ.shift();
  const feed = $('feed');
  feed.replaceChildren();
  const el = document.createElement('div');
  el.className = 'msg ' + kind;
  el.innerHTML = iconize(t);
  feed.appendChild(el);
  toastBusy = true; toastTime = 2.2;
  const hold = toastQ.length ? 1500 : 2100;
  setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); toastBusy = false; pumpToast(); }, 300); }, hold);
}
const FALL_LINES = ['TRANQUILLI, È UN GIRO EASY!', 'ASSAGGIO DI STERRATO!', 'CHIAMATE MIRCO!', 'ATTERRAGGIO DI FACCIA!', 'TUTTO BENE? PIÙ O MENO.', 'BACIO ALLA TERRA!'];
function bigCall(text) {
  if (window.__v2Dopo) return;   // v2 · dietro i risultati della gara nuova il motore vecchio gira ancora: niente scritte come «BIVIO IN ARRIVO»
  const el = $('bigcall'); if (!el) return;
  el.textContent = text; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
function pop(text, kind = 'gold') {
  const layer = $('pops');
  while (layer.childElementCount > 2) layer.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'pop ' + kind;
  el.innerHTML = iconize(text);
  layer.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}
function flash(kind) {
  const g = $('game');
  g.classList.remove('flash-hit', 'flash-gold', 'flash-blue');
  void g.offsetWidth;
  g.classList.add('flash-' + kind);
}

// ---------- HUD ----------
let shownScore = -1, shownLives = -1;
function multiplier() { return Math.min(4, 1 + Math.floor(combo / 3)); }
let lastPU = '', segErrors = 0;
// v109 · gomma bucata o moto insabbiata: un riquadro fisso al centro dice cosa fare (prima c'era solo un avviso che spariva)
let fixShown = '';
function fixPanel() {
  let el = $('fixpanel');
  if (!el) { el = document.createElement('div'); el.id = 'fixpanel'; el.className = 'fixpanel'; el.hidden = true; $('game').appendChild(el); }
  const how = touchDevice ? 'TOCCA LO SCHERMO' : 'PREMI SPAZIO (o clic)';
  const k = state !== 'playing' ? '' : flat ? 'f' + Math.round(fixP * 6) : sandStuck ? 's' + Math.round(pushP * 5) : '';
  if (k === fixShown) return; fixShown = k;
  el.hidden = !k; if (!k) return;
  const n = flat ? Math.round(fixP * 6) : Math.round(pushP * 5), tot = flat ? 6 : 5;
  el.innerHTML = iconize(flat
    ? `<b>🔧 HAI FORATO!</b><span><em>${how} ${tot - n} ${tot - n === 1 ? 'VOLTA' : 'VOLTE'}</em> per cambiare la camera d'aria, poi riparti</span>`
    : `<b>💪 INSABBIATO!</b><span><em>${how} ${tot - n} ${tot - n === 1 ? 'VOLTA' : 'VOLTE'}</em> per spingere fuori la moto, poi GAS</span>`)
    + `<i><s style="width:${Math.round(n / tot * 100)}%"></s></i>`;
}
function hud() {
  fixPanel();
  { const g = $('game'), tm = touchDevice && tiltOn; if (g.classList.contains('tiltmode') !== tm) g.classList.toggle('tiltmode', tm); if (g.classList.contains('lefty') !== lefty) g.classList.toggle('lefty', lefty); if (!g.classList.contains('bs-' + btnSize)) { g.classList.remove('bs-s', 'bs-m', 'bs-l'); g.classList.add('bs-' + btnSize); } }   // v114 · tasti per i pollici
  const s = Math.floor(score);
  if (s !== shownScore) {
    $('score').textContent = String(s).padStart(5, '0');
    if (s - shownScore > 40) { $('scorebox').classList.remove('bump'); void $('scorebox').offsetWidth; $('scorebox').classList.add('bump'); }
    shownScore = s;
  }
  if (lives !== shownLives) {
    shownLives = lives;
    $('lives').innerHTML = Array.from({ length: Math.max(3, maxLives) }, (_, i) => `<i class="helmet ${i < lives ? '' : 'lost'}"></i>`).join('');
    $('lives').setAttribute('aria-label', lives + ' moto rimaste');
  }
  const live = state === 'playing' || state === 'countdown' || state === 'paused';
  $('posbox').hidden = !live || !rivals.length;
  if (live && rivals.length) { const p = racePos() + '°' + (ice ? '❄' : ''); if (p !== shownPos) { shownPos = p; $('pos').textContent = p; $('posof').textContent = 'DI ' + (rivals.length + 1); $('posbox').classList.remove('bump'); void $('posbox').offsetWidth; $('posbox').classList.add('bump'); } }
  const m = multiplier();
  $('multiplier').textContent = '×' + m;
  $('combocount').textContent = combo ? combo + ' IN SERIE' : 'COMBO';
  $('combobox').className = 'combobox m' + m + (comboTime > 0 && combo ? '' : ' idle');
  $('combotimer').style.transform = `scaleX(${combo ? comboTime / comboMax() : 0})`;
  const fill = turbo > 0 ? turbo / turboMax() * 100 : charge;
  $('chargefill').style.width = fill + '%'; $('boost').style.setProperty('--chg', Math.round(fill) + '%');
  $('boost').disabled = state !== 'playing' || charge < 100 || turbo > 0;
  $('boost').classList.toggle('ready', charge >= 100 && turbo <= 0 && state === 'playing');
  $('boostlabel').textContent = turbo > 0 ? (ice ? 'TRAVERSO ×2' : 'GAAAS! ×2') : ice && charge >= 100 ? 'TURBO TRAVERSO' : charge >= 100 ? 'TURBO PRONTO' : 'TURBO ' + Math.floor(charge) + '%';
  $('jump').classList.toggle('airborne', jump > 0);
  $('game').classList.toggle('boosting', state === 'playing' && (turbo > 0 || (has('sprint') && course > GAME_LENGTH * .75)));   // v96 · anche lo sprint finale di Maggie
  $('game').classList.toggle('magnet', state === 'playing' && magnet > 0);
  $('game').classList.toggle('grappa', state === 'playing' && grappa > 0);
  $('game').classList.toggle('watery', state === 'playing' && waterT > 0);
  $('wheelie').classList.toggle('active', wheelie);
  const leapAir = leap && leapState === 2 && jump > 0 && state === 'playing';   // v114.2 · Angelo Potter: in volo IMPENNA tiene su il muso
  $('wheelie').textContent = leapAir ? (wheelieHeld ? 'MUSO SU…' : 'TIENI QUI') : wheelie ? 'YEE-HAW! ' + wheelieT.toFixed(1) + 's' : 'IMPENNA';
  $('wheelie').classList.toggle('tutpulse', leapAir && !wheelieHeld && leapPitch < -.1);
  const left = Math.max(0, (state === 'ready' ? P.MODES[mode].limit : timeLimit) - elapsed);
  $('timer').textContent = P.MODES[mode].school ? '∞' : left < 10 && state === 'playing' ? left.toFixed(1) : Math.ceil(left);   // v145 · giro di prova senza cronometro
  $('timerbox').classList.toggle('final', state === 'playing' && left <= 10 && !P.MODES[mode].school);
  $('trackmarker').style.left = (course / GAME_LENGTH * 100) + '%';
  $('pacemarker').style.left = Math.min(100, elapsed / timeLimit * 100) + '%';
  const gcHud = state === 'playing' || state === 'paused' ? ghostCourse(elapsed) : null;
  $('ghostmarker').hidden = gcHud === null;
  if (!gGhost || !(state === 'playing' || state === 'paused' || state === 'countdown')) { $('gghost').hidden = true; $('ghostchip').hidden = true; }
  if (gcHud !== null) { $('ghostmarker').style.left = (gcHud / GAME_LENGTH * 100) + '%'; $('ghostmarker').title = 'Record di ' + ghosts[ghostKey()].rider + ': ' + ghosts[ghostKey()].time.toFixed(1) + 's'; }
  $('trackbar').classList.toggle('behind', state === 'playing' && elapsed / timeLimit > course / GAME_LENGTH);
  $('kmh').textContent = Math.round(kmh * 1.45);   // v89 · scala del tachimetro più realistica (solo visualizzazione)
  const route = routeAt(course, roadTime * 19.5);
  document.querySelectorAll('#trackbar .seg').forEach((el, i) => el.classList.toggle('active', i === route.seg && state !== 'ready'));
  $('tracklabel').textContent = route.name + (wet > 0 ? ' · IMPANTANATO' : route.grade > .05 ? ' · SALITA ' + Math.round(route.grade * 100) + '%' : route.grade < -.05 ? ' · DISCESA ' + Math.round(-route.grade * 100) + '%' : '');
  const needGas = state === 'playing' && (ice || route.climb > .05 || route.rough > .05);
  if (needGas && !ice && !P.profile.gasHint && (P.profile.totals?.runs || 0) < 4 && !tut && !coachOn && elapsed - tutDoneAt > 3.5) {   // v109.4 · aspetta che il giro guidato abbia finito di parlare   // v109.2 · prima salita: cosa fare, col pulsante GAS che lampeggia
    P.profile.gasHint = true; P.save(); tutSay(`${icon('mountain')} SALITA! IL <b>GAS</b> VA DA SOLO: TU STERZA E SALTA · TOCCALO PER MOLLARE`, false);   // v109.4 · in salita il gas si blocca da solo
    $('gas').classList.add('tutpulse'); setTimeout(() => $('gas').classList.remove('tutpulse'), 4000);
  }
  $('gas').hidden = !needGas;
  $('gas').classList.toggle('held', gas);
  $('gas').setAttribute('aria-pressed', String(gas));
  $('gas').textContent = stalled || (desert && sandStuck) ? 'SPINGI! TOCCA TOCCA' : desert && flat ? 'FORATO' : desert && (routeAt(course, roadTime * 19.5).climb > .3) && !gas ? 'GAS O TI INSABBI' : ice ? (overT > .1 ? 'TROPPO! MOLLA' : gas ? 'TRAVERSO!' : 'GAS = DERAPA') : gasLock ? 'GAS AUTOMATICO' : gas ? 'GAS APERTO!' : 'TIENI GAS';
  $('gas').classList.toggle('locked', gasLock);
  { const warn = tractOn && state === 'playing' && !stalled && (grip > .94 || grip < .2); $('gas').classList.toggle('warn', warn); if (tractOn && state === 'playing' && !stalled) $('gas').textContent = grip > .94 ? 'PATTINA: MOLLA!' : grip < .2 ? 'DAI GAS!' : gas ? 'COSÌ! DOSA' : 'GAS'; }
  { const tb = $('tractbox'); if (tb) { tb.hidden = !(tractOn && state === 'playing'); if (!tb.hidden) { tb.style.setProperty('--g', grip.toFixed(3)); tb.className = 'tractbox ' + (stalled ? 'stall' : grip > .94 ? 'spin' : grip < .12 ? 'low' : grip >= .28 && grip <= .84 ? 'ok' : ''); tb.querySelector('b').textContent = stalled ? 'SPINGI!' : grip > .94 ? 'PATTINA' : grip < .12 ? 'SI PIANTA' : grip >= .28 && grip <= .84 ? 'TRAZIONE' : 'GAS'; } } }
  if (leap && live) {   // v59 · riquadro del salto: assetto della moto e metri
    $('driftbox').hidden = false;
    $('driftlabel').textContent = leapState === 2 ? (leapPitch < -.25 ? 'TIENI IMPENNA: MUSO GIÙ!' : leapPitch > .25 ? 'MOLLA IMPENNA: MUSO SU!' : 'COSÌ! MOTO DRITTA') : leapState >= 3 ? 'SALTO' : 'VELOCITÀ DI RINCORSA';
    $('driftpts').textContent = leapState >= 2 ? (leapState === 2 ? leapDist : leapBest).toFixed(1).replace('.', ',') + ' m' : Math.round(kmh * 1.45) + ' km/h';
    $('driftneedle').style.transform = `rotate(${(leapState === 2 ? -leapPitch * 70 : 0).toFixed(1)}deg)`;
    $('driftbox').classList.toggle('on', leapState === 2);
    $('driftbox').classList.toggle('sweet', leapState === 2 && Math.abs(leapPitch) < .5);
    $('driftchain').textContent = leapPerfect ? 'STACCO ★' : '';
  } else $('driftbox').hidden = !ice || !live;
  if (ice && live) {
    $('driftpts').textContent = driftT > 0 ? '+' + Math.round(driftPend).toLocaleString('it-IT') : Math.round(driftScore).toLocaleString('it-IT');
    $('driftlabel').textContent = driftT > 0 ? 'IN DERAPATA' : 'PUNTI DERAPATA';
    $('driftbox').classList.toggle('on', driftT > 0);
    $('driftbox').classList.toggle('sweet', driftT > 0 && Math.abs(drift) >= .3 && Math.abs(drift) <= .62);
    $('driftneedle').style.transform = `rotate(${(drift * 75).toFixed(1)}deg)`;
    $('driftchain').textContent = '×' + driftMult().toFixed(2).replace(/0$/, '').replace('.', ',') + ' · ' + Math.round(driftM + driftMP) + ' m';
  }
  const pu = [];
  if (magnet > 0) pu.push(`<span class="pu wine">🍷 VINO ${magnet.toFixed(1)}s</span>`);
  if (grappa > 0) pu.push(`<span class="pu grappa">🔥 GRAPPA ${grappa.toFixed(1)}s</span>`);
  if (waterT > 0) pu.push(`<span class="pu water">💧 ACQUA ${waterT.toFixed(1)}s</span>`);
  if (earsOn() && state === 'playing') pu.push('<span class="pu ears">🐰 ORECCHIE</span>');
  const html = pu.join('');
  if (lastPU !== html) { lastPU = html; $('powerups').innerHTML = iconize(html); }
}

// ---------- Punti e combo ----------
function reward(points, label, kind = 'coin', chain = true) {
  if (chain) { combo++; comboTime = comboMax(); }
  const m = multiplier();
  if (run) run.maxMult = Math.max(run.maxMult, m);
  const earned = Math.round(points * m * (turbo > 0 ? 2 : 1) * (1 + (bs.points || 0)) * (rule('jumps') && (kind === 'jump' || kind === 'perfect' || kind === 'trick') ? 2 : 1));
  score += earned;
  if ((kind === 'perfect' || ((kind === 'jump' || kind === 'trick' || kind === 'smash') && earned >= 150)) && !/COMBO|BIRR|BRAVO/.test(label)) markHighlight(label, earned * (kind === 'perfect' ? 1.6 : 1));   // v107.2 · solo i momenti da far vedere (niente combo e birre)
  if (turbo <= 0) charge = Math.min(100, charge + ({ jump: 20, perfect: 26, trick: 10, near: 8, smash: 0 }[kind] ?? 6) * (1 + up.tank * .1) * (has('turbo') ? 1.4 : 1) * (1 + (bs.turbo || 0)));
  fxKind = kind; fxSerial++;
  pop(label + ' +' + earned, kind === 'jump' || kind === 'perfect' ? 'white' : kind === 'trick' ? 'blue' : kind === 'near' ? 'small' : 'gold');
  if (kind === 'perfect') cheer('SÌÌÌ, COSÌ SI FA!', false, true);
  else if (chain && combo > 0 && combo % 9 === 0) { cheer('NON MOLLARE!', true); flash('gold'); }
  if (chain && combo === 9) toast('COMBO ×4 — MANICO VERO!', 'gold');
}

function boost() {
  if (state !== 'playing' || charge < 100 || turbo > 0 || rule('noturbo')) return;
  charge = 0; turbo = turboMax(); run.turbos++;
  if (ice) { toast('❄ TURBO TRAVERSO: DERAPATE ×2 E NIENTE TESTACODA', 'gold'); bigCall('TURBO TRAVERSO!'); } else { toast('DAI GAS CICCIO!'); voice('Dai gas Ciccio!'); }
  A.sfx.turbo(); buzz([40, 40, 70]); flash('gold'); shake = .5;
  hud();
}

// ---------- Avvio, conto alla rovescia, fine ----------
function setDisabled(v) {
  document.querySelectorAll('[data-rider],[data-livery]').forEach(b => b.disabled = v);
}
let v2Momenti = [];   /* v214 · foto/video dei momenti della gara 3D (dichiarate qui: il menu le usa prima di arrivare in fondo al file) */
function vidOn() { try { return localStorage.getItem('edt-vid') === '1'; } catch { return false; } }
function resetRun() { v2Momenti = [];
  window.__v2Dopo = false;
  gas = false; wet = 0; routePhase = -1; lane = px = 1; jump = jumpBuffer = elapsed = score = spawn = invincible = 0; lives = 3; objects = [];
  combo = comboTime = charge = turbo = magnet = wave = 0; prevSafe = 1; lastBigLog = -9; lastCheer = -10; roadTime = 0;
  lean = bodyLean = suspension = springVelocity = wheelPhase = whip = shake = 0; scrubbed = 0;
  replayBuf = []; recClock = 0; recLast = 0; replay = null; highlights = []; hlPend = [];
  volata = 0; peloAt = -99; icyWarn = 0; ristoroDone = 0; sweatAt = 6; ristAt = 0; ristShown = false; volataShow(null); ghostSplits = [0]; ghostPassed = false; ghostNextSplit = .5; course = vx = crash = fallT = stun = slowmo = kmh = 0; slowScale = 1; warned = false; timeLimit = P.MODES[mode].limit; skill = SKILLS[profile.rider]?.id || ''; if (has('veteran')) timeLimit += 4;
  grappa = waterT = earsT = errors = wheelieT = wheelieCD = segErrors = 0; earsPermanent = wheelie = wheelieHeld = downAnnounced = false; lastYee = -10; lastSpecial = -9; lastRiderHit = -99;
  jumpDur = JUMP_DURATION; jumpH = JUMP_HEIGHT;
  for (const k of Object.keys(up)) { const l = P.upgradeLevel(k); up[k] = l <= P.LEGEND_FROM ? l : P.LEGEND_FROM + (l - P.LEGEND_FROM) * .4; }   // v106.6 · livelli Leggenda: +0,4 l'uno
  skidLeft = up.skid >= 5 ? 2 : up.skid > 0 ? 1 : 0;   // v96 · paramotore
  maxLives = 3 + (up.helmet >= 2 ? 1 : 0) + (up.helmet >= 4 ? 1 : 0) + (has('lion') ? 1 : 0);
  const b = P.takeBoosts(); startBoosts = [];
  if (b.helmet) { maxLives++; startBoosts.push('CASCO DI SCORTA'); }
  lives = maxLives;
  if (b.turbo) { charge = 100; startBoosts.push('TURBO CARICO'); }
  if (has('rocket')) charge = 100;
  if (b.grappa) { grappa = 6; startBoosts.push('GRAPPA DEL RIFUGISTA'); }
  if (b.wine) { magnet = 7 + up.nose; startBoosts.push('BOTTIGLIA DI ROSSO'); }
  toastQ.length = 0; run = newRun(); announced = new Set(); shownScore = -1; shownLives = -1; mudFx.clear();
  rng = duel?.racing ? makeRng(duel.seed) : mode === 3 ? makeRng(P.todayKey()) : makeRng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  applyLayout(true);
  bs = P.currentStats();
  ice = !!P.MODES[mode].ice; desert = !!P.MODES[mode].desert; sandT = 0; sandStuck = flat = false; fixP = 0;
  slalomN = 0; draftT = catchT = 0; draftR = null; draftSaid = lastDraftAt = -9; lastFord = lastAnimal = lastTractor = -9; grip = .5; stallT = 0; stalled = false; pushP = 0; tractOn = false; wasTract = false; lastWaveFlash = -9; barT = 0; barsLeft = P.MODES[mode].vigne ? 1 : rule('bar') ? 2 : 0; nextBar = 15 + rng() * 8; setupGroupGhost();
  if (P.MODES[mode].ranch) objects.push({ l: -2.6, z: .78, type: 'farm', hit: false });   // v59 · la cascina del Gusta Ranch alla partenza
  leap = !!P.MODES[mode].leap; canyonX0 = null; canyonLand = 0; leapTurbo = false; leapMul = 1; leapZRate = .5; leapFree = 1; leapState = 0; leapPitch = leapW = leapDist = leapBest = 0; lastHopAt = -9; leapEndT = 0; leapPerfect = false;
  gev = !!P.MODES[mode].gev; gevZ = 9; gevThrow = 4.5; gevArm = gevLost = 0; gevGone = false; gevShout = 0; gevSide = 1; gevFine = 0; gevPresa = false; gevMulte = 0;
  keyL = keyR = btnL = btnR = false; zoneSteer = padSteer = 0; aimPx = null; lastSteerDir = 0; edgeT = 0;
  throttleSlip = overT = noClimbT = 0; wasSweet = gasLock = wasClimb = false;
  drift = driftT = driftSum = driftPend = driftChain = driftScore = driftBest = driftCount = snowT = bendNow = driftM = driftMP = 0; corner = { t: 0, in: 0, s: 0, out: 0 }; cornerLine = 0; speedSm = .4; driftGap = 9; lastWall = -9;
  setupRace();
  if (rule('rush')) timeLimit -= 4;
  if (duel?.racing) { rivals = [duel.entry]; gGhost = null; duel.opp.c = 0; duel.opp.end = null; duel.me = null; duel.ahead = false; Object.assign(duel.entry, { gap: 0, lx: 1, lift: 0 }); }
}
let startWait = false;
function markWait() { const sb = $('start'); if (!startWait || !sb) return false; sb.disabled = true; sb.classList.add('waitpista'); sb.innerHTML = '<span class="st"><span>CARICO LA PISTA…</span><small>un attimo e si parte</small></span>'; return true; }   // v151
function start() {
  if (NEXT_PISTA[mode] !== undefined) { startNext(); return; }   // v172 · anche la sfida 1 contro 1 dal vivo si corre con la guida nuova   // v2 · questi percorsi si corrono con la guida nuova
  if (!world && !worldError) {   // v151 · tocco prima che la pista sia pronta: parte appena è caricata
    if (touchDevice) goFull();
    if (!startWait) { startWait = true; if (!markWait()) toast('🏍 CARICO LA PISTA…', 'gold'); worldGo().then(() => { startWait = false; if (world && (state === 'ready' || state === 'ended')) start(); }); }
    return;
  }
  trickT = 0; trickDone = false; trickN = 0; dirtK = dirtShown = 0; world?.setDirt?.(0);   // v149
  quietMenu = false;
  A.voicesSoon?.();
  { const md = P.MODES[mode]; world?.preloadObstacles?.(['log', 'bigLog', ...Object.values(md.obs || {}).flat(), ...SECTION_OBS.flat(), ...(md.ranch ? ['cow', 'trincia', 'hen', 'hay'] : [])]); }   // v146 · solo gli ostacoli di questo percorso
  try { world?.warmUp?.(); } catch {}
  C.hit('play', String(GAME_VERSION)); if (P.MODES[mode].school) C.hit('sch', String(GAME_VERSION));   // v164 · sch = scuola iniziata
  world?.resetPerf?.();   // v108 · shader e texture pronti prima del via: niente scatti alla prima apparizione
  if (!world) return;
  if (touchDevice) goFull();
  const inApp = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Bytedance|Line\//i.test(navigator.userAgent);   // v109.4 · nel browser di Instagram/TikTok "Aggiungi a Home" non esiste
  if (!fsOK && isIOS && !standalone && !iosHinted && !inApp && P.profile.tutorialDone) { iosHinted = true; setTimeout(() => toast('SCHERMO INTERO: CONDIVIDI → AGGIUNGI A HOME'), 4200); }
  A.setLiteAudio?.(!!world?.isUltra?.());   // v110 · tablet lenti: audio più leggero
  A.unlock(); A.stopVoice(); A.preloadExtras(); if (riderVoice()) A.preloadRider(riderVoice());
  A.preloadRivals(Object.values(RIDER_VOICE)); if (!A.radioLive()) A.preloadSong(mode === 17 || mode === 21 ? songOf(mode) : mode);   // v209 · a Christmas Madness precarica la canzone di Natale di questo giro
  resetRun(); perfRun = null;
  state = 'countdown'; countdown = 3.2; countStep = 4; holePre = holeDone = false;
  { const tc = $('tipcard'), nb = (P.profile.totals?.runs || 0) < 3 && !C.isEdt();   // v108.8 · nei primi giri di chi arriva da fuori: i comandi a colpo d'occhio mentre parte il via
    if (tc) { tc.innerHTML = nb ? `<small>COME SI GUIDA</small>${touchDevice ? (tiltOn ? '<b>Inclina il telefono</b> a sinistra/destra per sterzare · <b>SALTA</b> sui tronchi · scorri giù per impennare' : 'Dito a <b>sinistra/destra</b> per sterzare · <b>SALTA</b> sui tronchi · scorri giù per impennare') : '<b>← →</b> per sterzare · <b>SPAZIO</b> per saltare i tronchi · <b>↓</b> impenna · <b>B</b> turbo'}<br>Prendi le birre e arriva al rifugio prima del tempo!` : ''; tc.classList.toggle('show', nb); } }
  easyRun = (P.profile.totals?.runs || 0) < 3;   // v151 · anche per chi entra dal gruppo EDT
  tutRunNow = !P.profile.tutorialDone;   // v125.4 · ostacoli più radi nei primi 3 giri (prima solo il primo)
  // v125.4 · rodaggio: sull'Easy, nei primi 5 giri di chi arriva da fuori, 8 s in più (il bonus tempo resta calcolato sul tempo normale, la classifica non cambia)
  { const md0 = P.MODES[mode], n0 = P.profile.totals?.runs || 0; rookieT = rookieNow() && !duel?.racing && !md0.leap && !md0.ice ? (n0 < 2 ? 15 : 10) : 0; }   // v138 · finché non arrivi la prima volta al rifugio: +15 s (+10 dal 3° giro)
  { const md0 = P.MODES[mode]; const plain = !md0.school && !md0.leap && !md0.ice && !duel?.racing && !champRun;   // v164
    firstRun = plain && (P.profile.totals?.runs || 0) === 0;   // il primo giro in assoluto arriva sempre al rifugio
    if (retryGift && plain) rookieT += 10;   // RIPROVA CON +10 SECONDI: come il rodaggio, non danno punti
    retryGift = false; }
  if (rookieT) { timeLimit += rookieT; setTimeout(() => { if (state === 'countdown' || state === 'playing') toast('⏱ RODAGGIO: +' + rookieT + ' s PER I PRIMI GIRI', 'green'); }, 1400); }
  const plainStart = !P.profile.tutorialDone && !P.MODES[mode].ice;   // v109.4 · primo giro guidato: al via solo "come si guida", niente varianti, sfide lampo e consigli
  if (!plainStart) setTimeout(() => { if (state === 'countdown') toast('🚀 TOCCA SALTA AL VIA = PARTENZA A RAZZO', 'gold'); }, 600);
  // v89 · primo giro su un percorso: il consiglio della sua meccanica sta nella cartolina del via (sparisce al VIA, non copre la gara)
  let firstTip = '';
  { const seen = P.profile.seenTracks || (P.profile.seenTracks = {}); if (!plainStart && !seen[mode] && TRACK_INFO[mode]?.consiglio) { seen[mode] = 1; P.save(); firstTip = TRACK_INFO[mode].consiglio; countdown += 2.5; } }   // 2,5 s in più prima del 3-2-1 per leggerlo
  { const md = P.MODES[mode], ti = $('trackintro');   // v58 · cartolina del percorso durante il via
    ti.innerHTML = `<img src="${trackArtOf(md)}" alt=""><div><span>PS${psOf(md)} · ${md.limit} s</span><b>${md.id === 3 ? 'SFIDA DEL ' + P.todayLabel() : md.name}</b>${plainStart ? '' : `${variantOf(md.id) ? `<em class="tivar">🔄 VARIANTE ${VARIANT_NAMES[variantOf(md.id)]} DELLA SETTIMANA</em>` : ''}${timeOfDay ? `<em class="tivar">${timeOfDay}</em>` : ''}${md.id === P.weeklyTrack() ? '<em class="tivar">🔥 PERCORSO DELLA SETTIMANA: BIRRE ×2</em>' : ''}${runPlan?.flash ? `<em class="tiflash">🎯 SFIDA LAMPO: ${runPlan.flash.text} (+${FLASH_BEERS} 🍺)</em>` : ''}`}<small>${md.id === 3 ? dailyRule().icon + ' REGOLA DI OGGI: ' + dailyRule().name + ' — ' + dailyRule().desc : md.desc}</small>${gGhost ? `<em class="tighost">👻 CORRI CONTRO IL FANTASMA DI ${gGhost.name.toUpperCase()} (${gGhost.challenge ? 'TI HA SFIDATO' : C.isEdt() ? '1° NEL GRUPPO' : '1° IN CLASSIFICA'}${gGhost.time ? ' · ' + C.fmtTime(gGhost.time) : ''})</em>` : ''}${firstTip ? `<em class="titip">💡 PRIMO GIRO QUI: ${firstTip}</em>` : ''}</div>`;
    ti.className = 'trackintro'; void ti.offsetWidth; ti.className = plainStart ? 'trackintro' : 'trackintro show'; }   // v122 · primo giro guidato: solo "come si guida", la cartolina del percorso arriva dal secondo giro
  $('overlay').classList.add('hidden');
  setMenu(false);
  $('pops').innerHTML = '';
  $('pause').innerHTML = icon('pause'); $('pause').setAttribute('aria-label', 'Pausa');
  setDisabled(true);
  (A.setEngineProfile(P.currentBike().id), A.engineStart());
  startMusic();
  hud();
}
// v38 · una colonna sonora per percorso; la Sfida del giorno cambia tonalità ogni giorno, Giro a caso ogni giro.
function startMusic() {
  const md = P.MODES[mode];
  const transpose = md.random === 'daily' ? (P.todayKey() % 5) - 2 : md.random === 'run' ? Math.floor(Math.random() * 5) - 2 : 0;
  const rs = radioPick();
  A.musicStart(duel?.racing ? A.DUEL_STYLE : champRun ? A.CHAMP_STYLE : rs ?? songOf(mode), { transpose: rs == null ? transpose : 0, next: songNext });   // v131 · campionato: «Il Re dell'Ignoranza» · radio EDT   // v105.4 · nel duello suona "Angelo vs Gabbah"
  if (mode === 17 && rs == null && !duel?.racing && !champRun) { xmasK++; try { localStorage.setItem('edt-xmas-k', String(xmasK)); } catch {} }   // v209 · al prossimo giro di Christmas Madness la canzone di Natale dopo
}
function go() {
  $('tipcard')?.classList.remove('show');
  state = 'playing'; tiltZero = null;   // v62 · lo zero del giroscopio è la posizione al VIA
  if (tiltOn) { let seen = '1'; try { seen = localStorage.getItem('edt-tilt-hint'); localStorage.setItem('edt-tilt-hint', '1'); } catch {} if (!seen) setTimeout(() => toast('📱 INCLINA IL TELEFONO PER STERZARE · SI SPEGNE DAL MENU', 'green'), 900); }
  if (holePre) setTimeout(() => { if (state === 'playing' && !holeDone) holeshot(); }, 0);
  $('countdown').className = 'countdown go';
  $('trackintro').className = 'trackintro out';
  $('countdown').textContent = 'VIA!'; buzz(90);
  if (isChamp() && !run.champSaid) { run.champSaid = 1; setTimeout(() => toast('👑 CASCO D’ORO: HAI VINTO LA COPPA DELLA SETTIMANA SCORSA', 'gold'), 1400); }
  setTimeout(() => { if (state !== 'countdown') $('countdown').className = 'countdown'; }, 700);
  toast('VAI CICCIO!'); if (!riderLine('start')) voice('Vai Ciccio!', true);
  if (touchDevice && !tiltOn) { let seen = '1'; try { seen = localStorage.getItem('edt-tilt-tip'); localStorage.setItem('edt-tilt-tip', '1'); } catch {} if (!seen) setTimeout(() => toast('📱 PUOI STERZARE INCLINANDO: ATTIVALO DALLA PAUSA', 'gold'), 3500); }   // v107.6
  if (startBoosts.length) setTimeout(() => toast('🎁 ' + startBoosts.join(' · '), 'green'), 1500);
  if (gev) { setTimeout(() => { if (state === 'playing') { bigCall('ARRIVANO LE GEV!'); A.sfx.whistle(); explainOnce('gev'); } }, 900); setTimeout(() => { if (state === 'playing') toast(`HAI ${lives} TENTATIVI: FINITI QUELLI ARRIVA LA MULTA`, 'red'); }, 2600); }
}

// v98 · finestre in primo piano (video, podio, sorpasso): dentro il gioco, che sul telefono e a schermo intero copre il resto della pagina
// v149 · PROGRESSI NEL CLOUD: dopo ogni giro (e quando chiudi l'app) livello, birre, officina e garage vanno online col tuo nome.
// Su un telefono nuovo: nome + codice pilota → il gioco li trova e ti chiede se rimetterli. Prima di aver controllato
// che online non ci sia qualcosa di meglio, questo telefono non sovrascrive niente (edt-cloud-ok = nome già controllato).
const CLOUD_OK = 'edt-cloud-ok';
const cloudOkFor = () => { try { return localStorage.getItem(CLOUD_OK) || ''; } catch { return ''; } };
function cloudOk(key) { try { localStorage.setItem(CLOUD_OK, key); } catch {} cloudSig = ''; setTimeout(() => cloudBackup(true), 1500); }
let cloudLast = 0, cloudSig = '', cloudBusy = false;
async function cloudBackup(force = false) {
  const n = C.getNick(); if (!C.enabled() || !n || cloudOkFor() !== n.toLowerCase() || cloudBusy) return;
  const snap = P.cloudSnapshot(); snap.dev = C.deviceId(); snap.at = Date.now();
  const d = snap.data, sig = JSON.stringify([d.xp, d.beers, d.upgrades, d.owned, d.parts, d.bike, d.livery, d.totals?.runs, d.stars, d.trophies, d.missionsDone]);
  if (sig === cloudSig) return;
  if (!force && Date.now() - cloudLast < 60000) { clearTimeout(cloudBackup.t); cloudBackup.t = setTimeout(() => cloudBackup(true), 60000); return; }
  cloudLast = Date.now(); cloudBusy = true;
  try { const r = await C.cloudSave(await C.packData(snap), P.levelInfo().level, d.beers); if (r.saved || r.sent) { cloudSig = sig; try { localStorage.setItem('edt-cloud-at', String(Date.now())); } catch {} } } catch {} finally { cloudBusy = false; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cloudBackup(true); });
async function cloudCheck(n, fromForm = false) {
  n = C.cleanNick(n); if (!n || !C.enabled()) return;
  const key = n.toLowerCase();
  let r; try { r = await C.cloudLoad(n); } catch { return; }
  if (!r || r.unsupported || r.err) return;
  if (r.wrong) { if (fromForm) toast('🔒 CODICE NON GIUSTO PER ' + n.toUpperCase() + ': CONTROLLALO SULL’ALTRO TELEFONO', 'red'); return; }
  if (r.joinedEdt) { setTimeout(() => toast('👑 PILOTA EDT RICONOSCIUTO: SEI NELLA CLASSIFICA DEGLI AMICI', 'green'), fromForm ? 1800 : 0); syncShare?.(); C.load(true).then(() => renderSide()).catch(() => {}); }
  if (r.none || !r.data) { cloudOk(key); return; }
  let snap = null; try { snap = await C.unpackData(r.data); } catch {}
  if (!snap?.data || snap.dev === C.deviceId() || P.progressScore(snap.data) <= P.progressScore()) { cloudOk(key); return; }
  if (state !== 'ready' && state !== 'ended') return;   // in gara non si disturba: si richiede alla prossima apertura
  showRestore(snap, r, key);
}
function showRestore(snap, r, key) {
  $('cloudpop')?.remove();
  const d = snap.data, lvC = P.levelInfo(d.xp || 0).level, lvH = P.levelInfo().level, when = r.at ? new Date(r.at) : null;
  const el = document.createElement('div'); el.className = 'podium chestpop cloudpop'; el.id = 'cloudpop';
  el.innerHTML = `<div class="podbox chestbox"><small>PROGRESSI ONLINE</small><b class="podtitle">BENTORNATO!</b>
    <div class="cloudcmp"><div><small>ONLINE${when ? ' · ' + String(when.getDate()).padStart(2, '0') + '/' + String(when.getMonth() + 1).padStart(2, '0') : ''}</small><b>LIV ${lvC}</b><span>${d.beers || 0} 🍺 · ${d.totals?.runs || 0} giri</span></div>
    <div><small>SU QUESTO TELEFONO</small><b>LIV ${lvH}</b><span>${P.profile.beers || 0} 🍺 · ${P.profile.totals?.runs || 0} giri</span></div></div>
    <p>Online c’è il tuo pilota con più progressi: livello, birre, officina, moto e maglie. Li rimetto su questo telefono?</p>
    <button class="primary" type="button" id="cloudyes"><span>RIMETTI I MIEI PROGRESSI</span></button>
    <button class="secondary" type="button" id="cloudno">TENGO QUELLI DI QUESTO TELEFONO</button>
    <p class="note">Se tieni questi, il salvataggio online verrà sostituito da quelli di questo telefono.</p></div>`;
  (document.fullscreenElement || document.webkitFullscreenElement || document.body).appendChild(el); iconizeEl(el); requestAnimationFrame(() => el.classList.add('open'));   // v149 · sopra a tutta la pagina (anche al pannello piloti)
  $('cloudyes').onclick = () => { A.sfx.click(); if (P.cloudApply(snap)) { try { localStorage.setItem(CLOUD_OK, key); } catch {} toast('☁ PROGRESSI RIMESSI: RIPARTO…', 'green'); setTimeout(() => location.reload(), 900); } else toast('NON SONO RIUSCITO A RIMETTERLI, RIPROVA', 'red'); };
  $('cloudno').onclick = () => { A.sfx.click(); el.remove(); cloudOk(key); toast('OK: TENGO I PROGRESSI DI QUESTO TELEFONO', 'gold'); };
}
function showCloudInfo() {
  const n = C.getNick(); let at = 0; try { at = Number(localStorage.getItem('edt-cloud-at')) || 0; } catch {}
  const ok = n && cloudOkFor() === n.toLowerCase();
  const when = at ? new Date(at) : null, ws = when ? `${String(when.getDate()).padStart(2, '0')}/${String(when.getMonth() + 1).padStart(2, '0')} alle ${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}` : '';
  toast(!n ? '☁ SCEGLI UN NOME IN CLASSIFICA: DA LÌ I PROGRESSI SI SALVANO ONLINE' : ok ? `☁ PROGRESSI DI ${n.toUpperCase()} SALVATI ONLINE${ws ? ' IL ' + ws : ': AL PROSSIMO GIRO'} · SU UN ALTRO TELEFONO: NOME + CODICE ${C.getCode().toUpperCase()}` : '☁ CONTROLLO I PROGRESSI ONLINE…', 'green');
  if (n && !ok) cloudCheck(n, true); else if (ok) cloudBackup(true);
}
// v149 · SEGNALA UN PROBLEMA: due righe e arriva nel foglio, con telefono, versione e fluidità
function showProblem(fb = false) {   // v194 · fb = commento dei tester dell'app del Play Store, si scrive direttamente qui
  $('bugpop')?.remove();
  const el = document.createElement('div'); el.className = 'podium chestpop bugpop'; el.id = 'bugpop';
  el.innerHTML = `<div class="podbox chestbox"><small>AIUTACI A MIGLIORARE</small><b class="podtitle">${fb ? 'COSA NE PENSI?' : 'SEGNALA UN PROBLEMA'}</b>
    <p>${fb ? 'Scrivi cosa ti piace e cosa non va: arriva direttamente al Gabbah e ci aiuta a uscire sul Play Store.' : 'Cosa non va? Scrivi cosa stavi facendo (percorso, menu…). Il modello del telefono e la versione del gioco li mando io.'}</p>
    <textarea id="bugtext" maxlength="1000" rows="4" placeholder="${fb ? 'es. mi piace la sfida delle 21, ma sul Leventino si vede poco' : 'es. su MotoFogna va a scatti dopo il ponte'}"></textarea>
    <button class="primary" type="button" id="bugsend"><span>INVIA</span></button><button class="secondary" type="button" id="bugclose">ANNULLA</button>${fb ? `<a class="linkbtn" href="${STORE_APP}" target="_blank" rel="noopener" style="display:block;margin-top:10px;font-size:13px">oppure scrivilo anche sul Play Store (tocca «Visualizza dettagli») ›</a>` : ''}</div>`;
  (document.fullscreenElement || document.webkitFullscreenElement || document.body).appendChild(el); iconizeEl(el); requestAnimationFrame(() => el.classList.add('open'));   // v149 · sopra a tutta la pagina (anche al pannello piloti)
  el.addEventListener('click', e => { if (e.target === el) el.remove(); });
  $('bugclose').onclick = () => { A.sfx.click(); el.remove(); };
  $('bugsend').onclick = async () => {
    errFlush(); const txt = ((fb ? '[COMMENTO TESTER] ' : '') + $('bugtext').value.trim()).slice(0, 760) + (errSeen.length && !fb ? '\n[ULTIMI ERRORI] ' + errSeen.slice(-2).join(' | ').slice(0, 230) : '');   // v200 · con gli ultimi errori del telefono if ($('bugtext').value.trim().length < 3) { toast(fb ? 'SCRIVI DUE PAROLE' : 'SCRIVI DUE PAROLE SUL PROBLEMA', 'red'); return; }
    A.sfx.click(); $('bugsend').disabled = true;
    const q = world?.perfInfo ? world.perfInfo() : {};
    const ok = await C.sendProblem(txt, { v: String(GAME_VERSION), scr: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, perf: `${q.fps || '?'}fps Q${q.q ?? '?'}${q.lite ? ' leggera' : ''} x${q.pr ?? '?'}`, app: document.referrer.startsWith('android-app://') ? 'playstore' : standalone ? 'installata' : 'browser' });
    el.remove(); toast(ok ? (fb ? '🍺 GRAZIE! COMMENTO ARRIVATO AL GABBAH' : '🐞 GRAZIE! SEGNALAZIONE ARRIVATA AL GABBAH') : 'NIENTE RETE: RIPROVA TRA POCO', ok ? 'green' : 'red');
  };
}
// v200 · ERRORI AL FOGLIO: quelli raccolti da index.html (menu) e dalla gara finiscono nel foglio Problemi come «[ERRORE AUTOMATICO]».
// Al massimo 3 al giorno per telefono, mai lo stesso due volte nello stesso giorno, niente rumore dei browser. Gli ultimi errori si allegano anche a SEGNALA UN PROBLEMA
const errSeen = [];
function errFlush() { const Q = window.__edtErrQ; if (!Q || !Q.length) return; const day = P.todayKey(); let st; try { st = JSON.parse(localStorage.getItem('edt-err-day') || 'null'); } catch {} if (!st || st.d !== day) st = { d: day, k: [] };
  while (Q.length) { const [m, f, l, w] = Q.shift(); if (!m || /^Script error|ResizeObserver|extension|chrome-extension|AbortError|The play\(\) request|NotAllowedError/i.test(m + ' ' + f)) continue;
    const key = (w + m + f + l).slice(0, 160); errSeen.push(w + ' · ' + m + ' @ ' + f + ':' + l); if (errSeen.length > 5) errSeen.shift();
    if (st.k.includes(key) || st.k.length >= 3) continue; st.k.push(key);
    C.sendProblem('[ERRORE AUTOMATICO] ' + w + ' · ' + m + ' @ ' + f + ':' + l + ' · stato ' + state, { v: String(GAME_VERSION), scr: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, perf: '', app: document.referrer.startsWith('android-app://') ? 'playstore' : standalone ? 'installata' : 'browser' }); }
  try { localStorage.setItem('edt-err-day', JSON.stringify(st)); } catch {} }
setInterval(errFlush, 15000); addEventListener('pagehide', errFlush);
function topLayer() { return document.fullscreenElement || document.webkitFullscreenElement || $('game') || document.body; }
function finish(win, reason = '') {
  $('trackintro').className = 'trackintro'; $('countdown').className = 'countdown';   // v153 · niente cartolina del via sotto i risultati
  if (state === 'playing') C.hit('run', String(GAME_VERSION));   // v108.6 · contatore: giro finito
  if (state === 'playing' && win) C.hit('win', String(GAME_VERSION));   // v129 · contatore: arrivato al rifugio (per la pagina dei numeri)
  if (win && state === 'playing') { course = GAME_LENGTH; checkFlash(); }   // v97 · la sfida lampo 'seconda metà pulita' si chiude all'arrivo
  if ($('flashchip')) $('flashchip').hidden = true;
  forkHud(0); $('speedfx')?.classList.remove('on');
  if (twaApp && state === 'playing') { try { localStorage.setItem('edt-twa-giro', String(P.todayKey())); } catch {} }   // v193
  if (seraBot && state === 'playing') { seraBot = false; if (win) seraWin('contro i piloti EDT'); }   // v192
  if (duel?.racing) { duel.me = { s: Math.round(score), w: win ? 1 : 0, tm: +elapsed.toFixed(2), c: +course.toFixed(2), j: leap ? leapBest : 0 }; SF.end(duel.me, duel.n); }
  state = 'ended';
  A.engineStop(); A.stopVoice(); A.musicStop();
  setTimeout(() => { if (state === 'ended' || state === 'ready') A.menuMusic(); }, 4000);   // v109 · dopo l'arrivo torna la canzone del menu
  setDisabled(false);
  if (ice) endDrift(true);
  const timeBonus = win && !leap ? Math.max(0, Math.round((timeLimit - rookieT - elapsed) * (ice ? 40 : 100))) : 0;   // v125.4 · i secondi del rodaggio non danno punti
  if (win) score += lives * 250 + timeBonus;
  checkDailyGoal(win);
  if (leap) score = win ? Math.round(leapBest * 100) + (leapPerfect ? 500 : 0) + 7 : 0;   // v67 · il 7 finale segna i punteggi col salto in metri nel campo tempo   // v59 · al Taglio di Angelo conta solo il salto: 100 punti a metro (+500 stacco perfetto)
  run.timeLeft = win ? Math.floor(timeLimit - elapsed) : 0;
  run.finishTime = win ? elapsed : 0;
  run.timeBonus = timeBonus; run.reason = reason;
  if (win && ghostKey() && (!ghosts[ghostKey()] || elapsed < ghosts[ghostKey()].time)) {
    ghostSplits.push(GAME_LENGTH);
    ghosts[ghostKey()] = { time: +elapsed.toFixed(2), rider: profile.rider, splits: ghostSplits.map(v => +v.toFixed(2)) };
    try { localStorage.setItem(GHOST_KEY, JSON.stringify(ghosts)); } catch {}
    run.ghostRecord = true;
  }
  run.position = nextRes ? (ice && nextRes.pos && rivals.length ? racePos() : nextRes.pos) : rivals.length ? racePos() : 0;
  if (win && run.position === 1 && !leap) score += 500;
  if (mode === 17 && P.xmasDouble() && !leap) { score *= 2; run.xmasDouble = 1; }
  if (mode === 20 && P.festDouble() && !leap) { score *= 2; run.festDouble = 1; }   // v132 · 1° marzo: il compleanno vero vale doppio   // v127 · 21 dicembre: la notte della Christmas Madness vale doppio
  run.fitBonus = 0; if (win && !leap && !tut && !P.MODES[mode].school && P.bikeFits(P.currentBike().id, mode)) { run.fitBonus = Math.round(score * P.FIT_BONUS); score += run.fitBonus; }   // v150 · moto giusta per il percorso: +10%
  score = Math.floor(score);
  run.score = score;
  const finished = win ? 1 : 0;
  Object.assign(run, {
    mode, rider: profile.rider,
    clean: finished && run.hits === 0 ? 1 : 0,
    dry: finished && run.splashes === 0 ? 1 : 0,
    angeloFinish: finished && mode === 2 ? 1 : 0,
    dailyFinish: finished && mode === 3 ? 1 : 0,
    drift: ice ? Math.round(driftScore) : 0,
  });
  run.km = Math.round(roadTime * 19.5) / 1000;   // v96 · per le statistiche
  const res = P.recordRun(run);
  if ((res.trophiesNew || []).some(t => t.id === 'vip')) setTimeout(() => { voice('Sììì, così si fa!', true); }, 1800);   // v201 · spilla Very Ignorant Person
  if (win && !tut && !P.MODES[mode].school) { const sg = P.claimSeasonGift(); if (sg) { res.seasonGift = sg; res.wallet = P.profile.beers; } }   // v150 · regalo di stagione 11
  if (P.MODES[mode].school && win && !P.profile.schoolPrize) { P.profile.schoolPrize = 1; P.profile.beers = (P.profile.beers || 0) + 300; res.schoolPrize = 300; }   // v145 · 300 birre a chi finisce il giro di prova
  if (P.MODES[mode].school && win) { res.school = !P.profile.schoolDone; P.profile.schoolDone = 1; P.profile.tutorialDone = true; P.save(); }   // v140 · diploma: si apre la carriera
  A.musicRush(false); volata = 0; volataShow(null);
  if (!tut && !duel?.racing && !champRun) { res.stars = P.recordStars(mode, win, elapsed, run.hits); if (res.stars?.prizes?.length) res.wallet = P.profile.beers; }   // v130 · tre stelle
  if (champRun) { res.champ = champFinish(win); res.wallet = P.profile.beers; }   // v130 · campionato EDT
  { const dw = derbyCheck(win); if (dw) { P.profile.beers += dw.beers; P.profile.derbyDay = P.todayKey(); P.save(); res.wallet = P.profile.beers; res.derby = dw; if (dw.jab) setTimeout(() => toast('⚔ ' + dw.jab.toUpperCase(), 'gold'), 1800); } }
  if (gev && gevPresa) {   // v57 · fermato dalle GEV: multa in birre
    gevFine = Math.min(20, P.profile.beers); P.profile.beers -= gevFine; P.save(); res.wallet = P.profile.beers;
  }
  hud();
  $('banner').classList.remove('show');
  renderResult(win, res, reason, timeBonus);
  if (!tut) setTimeout(() => cloudBackup(), 5000);   // v149 · progressi nel cloud dopo ogni giro
  if (!tut) { const chest = P.claimDaily() || pendingChest; pendingChest = null; if (chest) setTimeout(() => { if (state === 'ended' && !$('chestpop')) showChest(chest); else pendingChest = chest; }, win ? 2200 : 1100); }
  if (gev) A.sfx.whistle();
  if (win) buzz([60, 70, 60, 70, 160]);
  if (win && !nextRes) celebrate(mode === 17 || mode === 20 ? 'fuochi' : P.currentParts().festa?.id);   // v221 · dopo la gara 3D la festa c'e' gia' stata, vera, nella pista
  if (win && mode === 20) setTimeout(() => bigCall('TANTI AUGURI!'), 600);
  if (win && mode === 20 && run.position === 1 && P.markFestWin()) setTimeout(() => toast('👑 MAGLIE «SUPER GABBAH» E «SUPER MIRCO» SBLOCCATE: LE TROVI NEL GARAGE', 'gold'), 2500);   // v132
  if (win && mode === 18 && run.position === 1 && P.markLevWin()) setTimeout(() => toast('💖 MAGLIA «LEVENTINO GIRL» SBLOCCATA: PARRUCCA ROSA COMPRESA, LA TROVI NEL GARAGE', 'gold'), 2500);   // v132
  setTimeout(() => { if (win && mode === 0) starterTick('easy'); if (run.jumps >= 2) starterTick('perfect'); P.starterAuto().forEach(starterTick); }, 1800);   // v129
  setTimeout(() => P.radioNew().forEach((id, k) => setTimeout(() => toast('📻 NUOVA CANZONE IN RADIO EDT: ' + songName(id).split(' · ')[0].toUpperCase(), 'gold'), k * 2600)), 3400);   // v131
  if (win && mode === 17 && P.markXmasWin()) setTimeout(() => toast('🎅 MAGLIA «BABBO NATALE» SBLOCCATA: LA TROVI NEL GARAGE', 'gold'), 2500);   // v127 · Christmas Madness: fuochi d'artificio all'arrivo
  if (win || res.isRecord) { A.sfx.fanfare(); if (win) setTimeout(() => { if (!riderLine('win')) voice('Sììì, così si fa!', true); }, 900); }
  else A.sfx.lose();
  renderSide();
}

// v108 · pausa: grafica leggera a mano e contatore di fluidità (fotogrammi al secondo, scatti) da mandare a Claude con una foto
const liteLabel = () => '⚙ LEGGERA: ' + (world?.isLite?.() ? 'SÌ' : 'NO');
const perfLabel = () => '⏱ CONTATORE: ' + (perfOn ? 'SÌ' : 'NO');
let perfOn = false, perfAt = 0, pausedDrawn = false, diagNoDraw = false;
const perfT = { js: 0, gl: 0, n: 0 };
// v109.6 · riepilogo di fluidità del giro (col contatore acceso): si mostra nella schermata dei risultati
let perfRun = null;
const perfRunReset = () => { perfRun = { n: 0, ms: 0, js: 0, gl: 0, hitch: 0, worst: 0, secN: 0, secMs: 0, minFps: 999, lastT: 0 }; };
try { perfOn = localStorage.getItem('edt-perf') === '1'; } catch {}
function perfHud(force) {
  const el = $('perfhud'); if (!el) return;
  el.hidden = !perfOn; if (!perfOn || !world?.perfInfo) return;
  const now = performance.now(); if (!force && now - perfAt < 1000) return; perfAt = now;
  const r = world.perfInfo();
  el.className = 'perfhud ' + (r.fps >= 50 ? 'ok' : r.fps >= 30 ? 'mid' : 'bad');
  const n = perfT.n || 1, js = perfT.js / n, gl = perfT.gl / n, frameMs = r.fps ? 1000 / r.fps : 0; perfT.js = perfT.gl = perfT.n = 0;
  el.textContent = `${r.fps} FPS · picco ${r.worst} ms · scatti ${r.hitches} · Q${r.q}${r.lite ? ' leggera' : ''} · ×${r.pr} · ${r.calls} oggetti · JS ${js.toFixed(1)} · 3D ${gl.toFixed(1)} · resto ${Math.max(0, frameMs - js - gl).toFixed(0)} ms · ${innerWidth}×${innerHeight}@${devicePixelRatio}`;
}
const sizeLabel = () => '🎮 TASTI: ' + ({ s: 'PICCOLI', m: 'MEDI', l: 'GRANDI' }[btnSize] || 'MEDI');
const leftyLabel = () => '👆 SALTA A ' + (lefty ? 'SINISTRA' : 'DESTRA');
function pause() {
  if (state === 'playing' || state === 'countdown') {
    gas = false; A.stopVoice(); A.engineStop(); A.musicStop();
    state = 'paused'; $('game').classList.add('paused');
    $('overlay').classList.remove('hidden'); $('coach').classList.remove('show'); $('tipcard')?.classList.remove('show');
    $('card').innerHTML = `<div class="eyebrow">SOSTA TECNICA</div><h1>ASPETTIAMO<br><em>IL GRUPPO.</em></h1>
      <p>Nessuno resta indietro.</p>
      <button class="primary" id="resume"><span>RIPARTIAMO</span>${icon('chevrons')}</button>
      <div class="pausegrid"><button class="secondary" id="musictoggle" type="button">${A.isMusicOn() ? '🎵 MUSICA: SÌ' : '🔇 MUSICA: NO'}</button><button class="secondary" id="radiopause" type="button">${radioLabel()}</button>
      ${touchDevice ? `<button class="secondary" id="tiltpause" type="button">📱 INCLINA: ${tiltOn ? 'SÌ' : 'NO'}</button><button class="secondary" id="senspause" type="button">${sensLabel()}</button>` : ''}
      <button class="secondary" id="litepause" type="button">${liteLabel()}</button>
      ${touchDevice ? `<button class="secondary" id="leftypause" type="button">${leftyLabel()}</button><button class="secondary" id="sizepause" type="button">${sizeLabel()}</button>` : ''}
      <button class="secondary" id="advpause" type="button">AVANZATE ›</button>
      <div class="pauseadv" id="pauseadv" hidden><button class="secondary" id="perfpause" type="button">${perfLabel()}</button>
      <button class="secondary" id="diagpause" type="button">TEST FLUIDITÀ (25 s)</button></div>
      <button class="secondary" id="restartpause" type="button">↻ RIPARTI DA CAPO</button><button class="secondary" id="quit">ABBANDONA IL GIRO</button><button class="secondary" id="exitgame" type="button">ESCI DAL GIOCO</button></div>`;
    if ($('sizepause')) $('sizepause').onclick = () => { btnSize = { s: 'm', m: 'l', l: 's' }[btnSize] || 'm'; try { localStorage.setItem('edt-btnsize', btnSize); } catch {} $('sizepause').innerHTML = iconize(sizeLabel()); hud(); };
    if ($('leftypause')) $('leftypause').onclick = () => { lefty = !lefty; try { localStorage.setItem('edt-lefty', lefty ? '1' : '0'); } catch {} $('leftypause').innerHTML = iconize(leftyLabel()); hud(); };
    $('advpause').onclick = () => { const a = $('pauseadv'); a.hidden = !a.hidden; $('advpause').textContent = a.hidden ? 'AVANZATE ›' : 'AVANZATE ‹'; };   // v112 · strumenti tecnici nascosti
    $('resume').onclick = pause;
    $('radiopause').onclick = () => { radioSet(!A.isRadioOn()); radioDraw(); $('radiopause').innerHTML = iconize(radioLabel()); $('musictoggle').innerHTML = iconize(A.isMusicOn() ? '🎵 MUSICA: SÌ' : '🔇 MUSICA: NO'); };   // v240
    $('musictoggle').onclick = () => { A.setMusic(!A.isMusicOn()); $('musictoggle').innerHTML = iconize(A.isMusicOn() ? '🎵 MUSICA: SÌ' : '🔇 MUSICA: NO'); };
    if ($('tiltpause')) $('tiltpause').onclick = async () => { const on = await setTilt(!tiltOn); $('tiltpause').innerHTML = iconize('📱 INCLINA: ' + (on ? 'SÌ' : 'NO')); if (on) toast('📱 INCLINA IL DISPOSITIVO A DESTRA E SINISTRA PER STERZARE', 'green'); };   // v107.6 · il giroscopio si accende anche dalla pausa
    if ($('senspause')) $('senspause').onclick = () => { $('senspause').innerHTML = iconize(cycleSens()); };   // v149
    $('restartpause').onclick = () => { state = 'ready'; $('game').classList.remove('paused'); setDisabled(false); renderReady(); start(); };   // v149 · ripartenza veloce, senza passare dal menu
    $('quit').onclick = () => { state = 'ready'; $('game').classList.remove('paused'); setDisabled(false); renderReady(); };
    $('exitgame').onclick = exitGame;
    $('diagpause').onclick = () => { state = 'ready'; setDisabled(false); renderReady(); setTimeout(runDiag, 300); };   // v109.9 · il test gira con la pista che scorre dietro al menu
    $('litepause').onclick = () => { world?.setLite?.(!world.isLite()); $('litepause').innerHTML = iconize(liteLabel()); toast(world?.isLite?.() ? '⚙ GRAFICA LEGGERA: MENO OMBRE E DETTAGLI, PIÙ FLUIDO' : '✨ GRAFICA PIENA', 'green'); };   // v108
    $('perfpause').onclick = () => { perfOn = !perfOn; try { localStorage.setItem('edt-perf', perfOn ? '1' : '0'); } catch {} $('perfpause').innerHTML = iconize(perfLabel()); perfHud(true); };
    $('pause').innerHTML = icon('play'); $('pause').setAttribute('aria-label', 'Riprendi');
    hud();
  } else if (state === 'paused') {
    if (touchDevice) goFull();
    state = countdown > 0 ? 'countdown' : 'playing';
    $('game').classList.remove('paused');
    (A.setEngineProfile(P.currentBike().id), A.engineStart()); startMusic();
    $('overlay').classList.add('hidden');
    $('pause').innerHTML = icon('pause'); $('pause').setAttribute('aria-label', 'Pausa');
    hud();
  }
}

// ---------- Comandi ----------
function move(d) {
  if (state !== 'playing') return;
  const from = aimPx ?? Math.round(px);
  aimPx = Math.max(0, Math.min(2, Math.round(from) + d));
}
// v105 · Gusta Ranch (v106.1 · tutti i tracciati veri): le curve si fanno davvero (v105.1 · niente spinta automatica: la moto la guidi solo tu).
// La corda (corsia interna) è più corta e veloce, l'esterno è largo e lento; a fine curva un premio se hai tenuto la corda.
let corner = { t: 0, in: 0, s: 0, out: 0 }, cornerLine = 0;
function curBend() { const md = P.MODES[mode], ts = md.ranch ? null : trackShape(mode, variantOf(mode), courseLength(md.difficulty) * 19.5); return md.ranch ? ranchBend(roadTime * 19.5) : ts ? ts.bend(roadTime * 19.5) : 0; }
function ranchCorner(dt) {
  const b = curBend(), k = Math.abs(b);
  if (k > .55 && crash <= 0) {
    const inside = b > 0 ? 0 : 2, d = Math.abs(px - inside);
    cornerLine = d < .6 ? 1 : d > 1.35 ? -1 : 0;
    if (!corner.t) { corner.s = Math.sign(b); corner.in = corner.out = 0; }
    corner.t += dt; if (cornerLine > 0) corner.in += dt; if (cornerLine < 0) corner.out += dt;
  } else {
    cornerLine = 0;
    if (corner.t > 1.4) {
      const q = corner.in / corner.t;
      if (q > .7) { reward(Math.round(50 + q * 70), q > .9 ? 'CORDA PERFETTA!' : 'BELLA CORDA!', 'trick', false); run.corners = (run.corners || 0) + 1; if (q > .9) A.sfx.scrub(); }
      else if (corner.out / corner.t > .6) pop('LARGO… TIENI LA CORDA', 'small');
    }
    corner.t = 0;
  }
}
// Scrub: sterzare in volo (cambio di direzione mentre sei in aria).
function scrubCheck(dir) {
  if (dir && dir !== lastSteerDir && jump > 0 && scrubbed < (has('scrub') ? 2 : 1) && curLift() > .6) {
    scrubbed++; whip = dir; run.scrubs++;
    A.sfx.scrub();
    reward(has('scrub') ? 180 : 60, 'SCRUB!', 'trick', false);
  }
  lastSteerDir = dir;
}
// Sterzo libero: velocità laterale verso quella voluta, con accelerazione (più lenta su sassi e fango).
function steerStep(dt, route) {
  const st = steerNow();
  if (st) aimPx = null;
  const maxLat = 4.1 * (1 + (bs.steer || 0)) * (1 + up.tyres * .05) * (touchDevice ? 1.08 : 1) * (1 - route.rough * .18) * (1 - weather.rain * .12) * (has('mule') && route.rough > .4 ? 1.3 : 1) * (has('nimble') ? 1.25 : 1);
  // v106.2 · senza comandi la moto si assesta piano al centro della corsia più vicina (niente più "a metà" tra due corsie)
  const want = st ? st * maxLat : aimPx !== null ? Math.max(-maxLat, Math.min(maxLat, (aimPx - px) * 7.5)) : (Math.round(Math.max(0, Math.min(2, px))) - px) * 2.6;
  const acc = (14 - route.rough * 3.5) * (wet > 0 ? .6 : 1) * (1 + (bs.steer || 0) * .5) * (1 - (route.icy || 0) * .55);   // v132 · sul ghiaccio la moto risponde in ritardo
  if ((route.icy || 0) > .5 && !icyWarn && state === 'playing') { icyWarn = 1; bigCall('GHIACCIO!'); toast('❄ LASTRA DI GHIACCIO: STERZA DOLCE, LA MOTO SCIVOLA', 'gold'); } else if ((route.icy || 0) < .2) icyWarn = 0;
  vx += (want - vx) * Math.min(1, dt * acc);
  px += vx * dt;
  if (barT > 0) px += Math.sin(elapsed * 4.2) * 1.8 * (1 - up.damper * .12) * dt * Math.min(1, barT);   // v84 · dopo la birra la moto balla
  { const slick = Math.max(wet > 0 ? 1 : 0, route.wet * weather.rain, route.wet * .35);   // v104 · sul fango e nelle pozze la moto scivola un filo di lato: va tenuta
    if ((route.icy || 0) > .05 && jump <= 0) { slideT += dt; px += (Math.sin(slideT * 2.2) + Math.sin(slideT * 5.1) * .5) * .55 * route.icy * (1 - up.tyres * .1) * dt; }   // v132 · ghiaccio: si scivola di lato
    if (slick > .05 && jump <= 0) { slideT += dt; px += (Math.sin(slideT * 3.1) + Math.sin(slideT * 7.3) * .4) * .28 * slick * (1 - up.tyres * .12) * dt; } }
  if (!ice && !leap) ranchCorner(dt);   // v106.1 · la corda conta su tutti i tracciati veri, non solo al Gusta Ranch
  if (aimPx !== null && Math.abs(aimPx - px) < .02 && Math.abs(vx) < .15) { px += (aimPx - px) * .5; }
  const dir = st || (aimPx !== null && Math.abs(aimPx - px) > .25 ? Math.sign(aimPx - px) : 0);
  scrubCheck(dir);
  // bordi della pista: la fettuccia ti tiene dentro e rallenta un attimo
  if (px < -.45 || px > 2.45) {
    px = Math.max(-.45, Math.min(2.45, px)); vx = 0; edgeT = .35;
    if (elapsed - lastEdgeMsg > 3) { lastEdgeMsg = elapsed; pop('FETTUCCIA!', 'small'); if (touchDevice && navigator.vibrate) try { buzz(15); } catch {} }
  }
  edgeT = Math.max(0, edgeT - dt);
}
// v149 · TRUCCHI IN VOLO: in aria ritocchi SALTA → whip / superman / nac-nac. Se lo chiudi prima di toccare terra: punti e turbo.
// Se atterri mentre lo stai ancora facendo: atterraggio storto, perdi la combo e rallenti.
function startTrick() { trickT = TRICK_DUR; trickName = TRICKS[Math.floor(rng() * TRICKS.length)]; trickSide = rng() < .5 ? -1 : 1; A.sfx.scrub?.(); buzz(12); }
function trickStep(dt) {
  if (trickT <= 0) return;
  trickT -= dt;
  if (trickT <= 0) { trickT = 0; trickDone = true; trickN++; run.tricks = (run.tricks || 0) + 1; try { localStorage.setItem('edt-trick-tip', '9'); } catch {} reward(260 + Math.min(trickN, 5) * 60, trickName + '!', 'trick'); fxKind = 'trick'; fxSerial++; }
}
function trickLand() {
  if (trickT > 0) { trickT = 0; breakCombo(); stun = Math.max(stun, .45); shake = Math.max(shake, .5); pop('TRUCCO A METÀ: ATTERRAGGIO STORTO!', 'small'); buzz([30, 40, 60]); }
  trickDone = false;
}
function takeoff() {
  const sup = grappa > 0;
  jumpDur = (sup ? SUPER_JUMP.duration : JUMP_DURATION) * (1 + up.susp * .03); jumpH = (sup ? SUPER_JUMP.height : JUMP_HEIGHT) * (1 + up.susp * .05) * (has('spring') ? 1.15 : 1) * (1 + (bs.jump || 0)); if (has('spring')) jumpDur *= 1.1;
  jump = jumpDur; scrubbed = 0; A.sfx.jump(); buzz(18);
  try { const k = +(localStorage.getItem('edt-trick-tip') || 0); if (k < 4 && !ice && state === 'playing') { localStorage.setItem('edt-trick-tip', String(k + 1)); setTimeout(() => { if (jump > .35 && trickT <= 0) pop('IN VOLO RITOCCA SALTA: TRUCCO!', 'small'); }, 120); } } catch {}   // v149 · i primi salti spiegano il trucco
  if (wheelie) endWheelie(false);
}
// v78 · PARTENZA A RAZZO: tocca SALTA proprio al VIA (da mezzo secondo prima a mezzo secondo dopo) = turbo e +150
let holePre = false, holeDone = false;
function holeshot() {
  holeDone = true; holePre = false; turbo = Math.max(turbo, 2.2 + up.clutch * .3); score += 150; run.holeshot = 1;
  A.sfx.turbo(); buzz([40, 40, 70]); shake = Math.max(shake, .25); bigCall('PARTENZA A RAZZO!'); pop('+150 PARTENZA', 'gold'); markHighlight('PARTENZA A RAZZO!', 700); fxKind = 'trick'; fxSerial++;
}
// v107 · SALTO TOLLERANTE: se un ostacolo saltabile ti arriva addosso a terra, hai ancora 0,12 s per premere SALTA
const GRACE = .1;
function graceWait(o) {
  const h = OBSTACLE_HEIGHT[o.type];
  if (h === undefined || h + .06 > JUMP_HEIGHT || leap || o.fly > 0) return false;
  if (turbo > 0 || grappa > 0 || invincible > 0 || crash > 0 || (wheelie && (o.type === 'root' || o.type === 'puddle'))) return false;
  if (o.graceAt === undefined) { if (jump > 0) return false; o.graceAt = elapsed; }
  if (jump > 0 && elapsed - o.graceAt > 0 && jumpDur - jump < GRACE + .02) { o.graceJump = true; return false; }   // ha saltato durante la tolleranza
  if (elapsed - o.graceAt < GRACE && jump <= 0) { o.hit = false; return true; }   // aspetta ancora un attimo
  return false;
}
function hop() {
  if (state === 'countdown') { if (countdown < .5 + up.clutch * .1 && !holeDone) holePre = true; return; }
  if (state !== 'playing') return;
  if (flat) {   // v106.7 · cambio della camera d'aria: ogni tocco è un pezzo del lavoro
    fixP += 1 / 6; A.sfx.click?.(); shake = Math.max(shake, .12); buzz(15);
    const steps = ['SMONTI LA RUOTA', 'TOGLI IL COPERTONE', 'CAMERA NUOVA', 'RIMONTI', 'GONFI', 'STRINGI I DADI'];
    if (fixP >= .999) { flat = false; fixP = 0; toast('✅ CAMERA D’ARIA CAMBIATA: VAI!', 'green'); reward(60, 'MECCANICO DEL DESERTO!', 'trick', false); }
    else toast('🔧 ' + steps[Math.min(5, Math.round(fixP * 6) - 1)] + ' · ' + Math.round(fixP * 6) + '/6', 'gold');
    return;
  }
  if (sandStuck) {   // v106.7 · fuori dalla sabbia a spinte
    pushP += .2; shake = Math.max(shake, .2); A.sfx.click?.(); buzz(12);
    if (pushP >= 1) { sandStuck = false; sandT = 0; reward(80, 'FUORI DALLA SABBIA!', 'trick', false); toast('💪 FUORI! E ADESSO GAS', 'green'); }
    else toast('💪 SPINGI! ' + Math.round(pushP * 100) + '%', 'gold');
    return;
  }
  if (stalled) {   // v84 · moto piantata in salita: ogni tocco è una spinta
    pushP += .2; shake = Math.max(shake, .2); A.sfx.click?.();
    if (pushP >= 1) { stalled = false; grip = .5; stallT = 0; reward(100, 'SPINTA EROICA!', 'trick', false); toast('💪 RIPARTITO! DOSA IL GAS', 'green'); }
    else toast('💪 SPINGI! ' + Math.round(pushP * 100) + '%', 'gold');
    return;
  }
  if (!holeDone && elapsed < .5 + up.clutch * .1) { holeshot(); return; }
  lastHopAt = elapsed;
  if (leap && leapState === 2) return;   // v59 · in volo dal trampolino non si risalta
  if (jump <= 0) takeoff();
  else if (jump < .24) jumpBuffer = .26;
  else if (trickT <= 0 && !trickDone && jump > .42 && !ice) startTrick();   // v149 · in volo ritocchi SALTA: trucco   // v107 · buffer più largo // premuto un attimo prima di atterrare: salta appena tocca terra
}

// Impennata: tieni premuto IMPENNA (o S / freccia giù). Più dura, più punti; oltre 3 secondi la ruota torna giù.
function startWheelie() {
  wheelieHeld = true;
  if (state !== 'playing' || jump > 0 || wheelie || wheelieCD > 0 || crash > 0) return;
  wheelie = true; wheelieT = 0; run.wheelies++;
  A.sfx.wheelie();
  if (elapsed - lastYee > (has('wheelie') ? 2 : 8)) { lastYee = elapsed; A.say('yeehaw'); pop('YEE-HAW!', 'white'); }
}
function endWheelie(tooLong) {
  if (!wheelie) return;
  wheelie = false; wheelieCD = .5;
  run.wheelieMax = Math.max(run.wheelieMax, wheelieT);
  if (wheelieT > .4) reward(Math.round(wheelieT * 110), 'IMPENNATA ' + wheelieT.toFixed(1).replace('.', ',') + 's', 'trick');
  if (tooLong) pop('TROPPO LUNGA! GIÙ LA RUOTA', 'small');
}
function stopWheelieInput() { wheelieHeld = false; }

// Errori (urti e pozzanghere): dopo più di 3, orecchie da coniglio fino al rifugio.
// Orecchie da coniglio fino al rifugio al 3° errore (urti, pozzanghere, acqua) o quando resta l'ultima moto.
function mistake() {
  errors++; run.errors = errors; if (course > GAME_LENGTH / 2) run.errors2 = (run.errors2 || 0) + 1;
  if (!earsPermanent && (errors >= 3 || lives === 1)) {
    earsPermanent = true; A.sfx.ears();
    setTimeout(() => toast(lives === 1 ? '🐰 ULTIMA MOTO: ORECCHIE DA CONIGLIO!' : '🐰 TRE ERRORI: ORECCHIE DA CONIGLIO!', 'pink'), 900);
  }
}

// v49 · GAS: tieni premuto = gas finché tieni; un tocco veloce = GAS BLOCCATO fino alla fine della salita (sul ghiaccio solo tenuto: va dosato)
$('gas').onpointerdown = e => { e.preventDefault(); if (state === 'playing' && (stalled || sandStuck || flat)) { hop(); return; }   // v107.9 · moto piantata: anche il tasto GAS spinge (prima serviva SALTA e su iPad non si capiva)
  if (state === 'playing') { gas = true; gasDownAt = performance.now(); $('gas').setPointerCapture(e.pointerId); } };
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('gas').addEventListener(ev, () => {
  if (!gasDownAt) return;
  const tap = performance.now() - gasDownAt < 230; gasDownAt = 0;
  if (tap && !ice && !feat('traction') && state === 'playing') { gasLock = !gasLock; noClimbT = 0; if (gasLock) toast('⛽ GAS AUTOMATICO: TOCCA ANCORA PER MOLLARE', 'green'); }
  gas = gasLock;
});
window.addEventListener('keyup', e => {
  if (['ArrowLeft', 'a', 'A'].includes(e.key) && keyL) { keyL = false; if (performance.now() - keyAt.l < TAP_MS) move(-1); }
  if (['ArrowRight', 'd', 'D'].includes(e.key) && keyR) { keyR = false; if (performance.now() - keyAt.r < TAP_MS) move(1); } if (['w', 'v', 'n'].includes(e.key.toLowerCase())) gas = false; if (['s', 'S', 'ArrowDown'].includes(e.key)) stopWheelieInput(); });
window.addEventListener('blur', () => { gas = false; keyL = keyR = btnL = btnR = false; zoneSteer = 0; if (state === 'playing') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && (state === 'playing' || state === 'countdown')) pause(); });
$('left').onpointerdown = e => { e.preventDefault(); btnL = true; btnAt.l = performance.now(); try { $('left').setPointerCapture(e.pointerId); } catch {} };
$('right').onpointerdown = e => { e.preventDefault(); btnR = true; btnAt.r = performance.now(); try { $('right').setPointerCapture(e.pointerId); } catch {} };
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  $('left').addEventListener(ev, () => { if (btnL && performance.now() - btnAt.l < TAP_MS) move(-1); btnL = false; });
  $('right').addEventListener(ev, () => { if (btnR && performance.now() - btnAt.r < TAP_MS) move(1); btnR = false; });
}
$('jump').onpointerdown = e => { e.preventDefault(); hop(); };
['.controls', '#gas'].forEach(q => document.querySelector(q)?.addEventListener('pointerdown', e => { if (touchDevice && tiltOn && e.target.closest('button') && !e.target.closest('button').disabled) buzz(12); }, true));   // v115 · vibrazione leggera a ogni tasto
$('boost').onpointerdown = e => { e.preventDefault(); boost(); };
$('wheelie').onpointerdown = e => { e.preventDefault(); $('wheelie').setPointerCapture(e.pointerId); startWheelie(); };
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('wheelie').addEventListener(ev, stopWheelieInput);
$('pause').onclick = pause;
$('sound').onclick = () => {
  const on = !A.isEnabled();
  A.unlock(); A.setEnabled(on); profile.sound = on; P.save();
  syncSound();
  if (on) { A.sfx.click(); if (state === 'playing') (A.setEngineProfile(P.currentBike().id), A.engineStart()); } else A.engineStop();
};
function syncSound() {
  const on = A.isEnabled();
  $('sound').classList.toggle('off', !on);
  $('sound').innerHTML = icon(on ? 'speaker' : 'mute');
  $('sound').setAttribute('aria-pressed', String(on));
  $('sound').setAttribute('aria-label', on ? 'Disattiva audio e incitamenti' : 'Attiva audio e incitamenti');
  $('sound').title = on ? 'Audio attivo' : 'Audio disattivato';
}
syncSound();
// v34 · Schermo intero: su telefono e tablet parte da solo quando si accende la moto.
const fsTarget = $('game');
let iosHinted = false;
const fsOK = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const touchDevice = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
// v252 · nell'app installata lo schermo è già tutto del gioco: chiedere lo schermo intero serviva solo a far comparire ogni volta l'avviso di Chrome
// («per uscire dalla modalità a schermo intero…», che una pagina non può nascondere). Lì #game o la scheda riempiono la finestra con la classe .appfull.
let appFullEl = null;
const realFull = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const fullEl = () => realFull() || appFullEl;
const inFull = () => !!fullEl();
const isAppFull = () => touchDevice && !realFull() && window.matchMedia('(display-mode: fullscreen)').matches;
function setAppFull(el) {
  if (appFullEl === el) return;
  appFullEl?.classList.remove('appfull'); appFullEl = el; el?.classList.add('appfull');
  if (el && !history.state?.edtFull) try { history.pushState({ edtFull: 1 }, ''); } catch {}   // il tasto Indietro toglie lo schermo intero, come prima, e non chiude l'app
  onFsChange();
}
window.addEventListener('popstate', () => { if (appFullEl) setAppFull(null); });
function goFull() {
  if (!fsOK || inFull()) return;
  if (isAppFull()) { setAppFull(fsTarget); return; }
  try {
    const r = (fsTarget.requestFullscreen || fsTarget.webkitRequestFullscreen).call(fsTarget, { navigationUI: 'hide' });
    r?.catch?.(() => {});
  } catch {}
}
function exitFull() { if (appFullEl) setAppFull(null); if (realFull()) try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch {} }
if (!fsOK) $('fullscreen').hidden = $('ovfull').hidden = true;
// v47 · schermo intero anche dai menu (officina, classifica, risultati): pulsante fisso in alto a destra
$('ovfull').onclick = () => { if (inFull()) exitFull(); else goFull(); };
// v106.6 · il pulsante dello schermo intero sparisce quando scorri le schede (copriva i prezzi in officina)
$('overlay').addEventListener('scroll', e => { const y = e.target.scrollTop || 0; $('overlay').classList.toggle('scrolled', y > 30); }, { capture: true, passive: true });
// v112 · ogni schermata nuova parte dall'alto (prima restava lo scorrimento della precedente); l'officina dopo un acquisto resta dov'era
let keepCardScroll = false;
new MutationObserver(() => { $('overlay').classList.remove('scrolled'); if (keepCardScroll) { keepCardScroll = false; return; } $('card').scrollTop = 0; }).observe($('card'), { childList: true });
// v109 · iPad: dopo aver fatto scorrere la pagina, il riquadro del menu (che scorre per conto suo) a volte non risponde più al dito.
// A pagina ferma lo "risveglio" (Safari ricostruisce lo strato che scorre) e lo riporto in cima se la pagina è tornata in alto.
{ let st = 0; window.addEventListener('scroll', () => { if (!touchDevice) return; clearTimeout(st); st = setTimeout(() => {
  const c = $('card'); if (!c || state === 'playing') return;
  const top = c.scrollTop; c.style.overflowY = 'hidden'; void c.offsetHeight; c.style.overflowY = ''; c.scrollTop = top;
}, 180); }, { passive: true }); }
// v48 · i pannelli a destra (pilota, garage, classifica, come si sopravvive) si aprono a tutto schermo con un tocco
// e hanno il pulsante per tornare al menu principale.
let maxPanel = null, panelFull = false;   // v247 · panelFull: la scheda e' entrata davvero a schermo intero
function openPanel(sec) {
  if (maxPanel) closePanel(false);
  maxPanel = sec; panelFull = false; sec.classList.add('panelmax'); document.body.classList.add('panelopen');
  sec.scrollTop = 0;
  if (fsOK && isAppFull()) setAppFull(sec);
  else if (fsOK) try { const r = (sec.requestFullscreen || sec.webkitRequestFullscreen).call(sec, { navigationUI: 'hide' }); r?.catch?.(() => {}); } catch {}
  A.unlock(); A.sfx.click();
}
function closePanel(toMenu = true) {
  const sec = maxPanel; if (!sec) return;
  maxPanel = null; sec.classList.remove('panelmax'); document.body.classList.remove('panelopen');
  if (inFull()) exitFull();
  if (toMenu) {
    if (state === 'ready' || state === 'ended') { state = 'ready'; renderReady(); }
    setTimeout(() => window.scrollTo({ top: Math.max(0, $('game').getBoundingClientRect().top + window.scrollY - 6), behavior: 'auto' }), 350);
  }
}
document.querySelectorAll('aside > .panel').forEach(sec => {
  const bar = document.createElement('div'); bar.className = 'panelbar';
  bar.innerHTML = `<button type="button" class="panelback">⬅ MENU PRINCIPALE</button><button type="button" class="icon panelexp" aria-label="Apri a schermo intero" title="Apri a schermo intero">${icon('expand')}</button>`;
  sec.prepend(bar);
  bar.querySelector('.panelexp').onclick = () => maxPanel === sec ? closePanel() : openPanel(sec);
  bar.querySelector('.panelback').onclick = () => closePanel(true);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && maxPanel) closePanel(true); });
// v53 · i pannelli a lato sono schede: se ne vede una alla volta
function extraOpen() { try { return localStorage.getItem('edt-extra') === '1'; } catch { return false; } }   // v148 · sfide ed extra: chiuse di base, si ricorda se le apri
function showHub(name) {
  $('hub').dataset.hub = name;
  document.querySelectorAll('[data-hubtab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.hubtab === name)));
  try { localStorage.setItem('edt-hub', name); } catch {}
  if (name === 'garage') preview?.refresh?.();
}
// v247 · a schermo intero si vede solo #game: far scorrere la pagina fino alla scheda non mostrava nulla (il tasto GARAGE sembrava morto dopo una gara).
// Si aspetta di uscire davvero dallo schermo intero, poi la scheda si apre a tutto schermo col suo tasto per tornare al menu.
function openHub(name, panel = inFull()) {
  showHub(name);
  const sec = document.querySelector(`.panel[data-hub="${name}"]`); if (!sec) return;
  if (!panel) { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (!inFull()) { openPanel(sec); return; }
  // non a tempo fisso: su un telefono lento l'uscita arriva tardi, e onFsChange richiuderebbe la scheda appena aperta
  const t0 = performance.now(), wait = () => { if (!inFull()) setTimeout(() => { if (!maxPanel) openPanel(sec); }, 80); else if (performance.now() - t0 < 6000) setTimeout(wait, 60); };
  exitFull(); setTimeout(wait, 60);
}
document.querySelectorAll('[data-hubtab]').forEach(b => b.onclick = () => { if (maxPanel) closePanel(false); showHub(b.dataset.hubtab); A.sfx.click(); });
try { const h = localStorage.getItem('edt-hub'); if (h && document.querySelector(`[data-hubtab="${h}"]`)) showHub(h); } catch {}
$('fullscreen').onclick = () => { if (inFull()) exitFull(); else goFull(); };
function onFsChange() {
  if (maxPanel && fullEl() === maxPanel) panelFull = true;
  if (!inFull() && maxPanel && panelFull) closePanel(true);   // v247 · un'uscita in ritardo dalla schermata di prima non richiude piu' la scheda appena aperta
  document.body.classList.toggle('isfull', inFull());
  $('ovfull').innerHTML = icon(inFull() ? 'shrink' : 'expand'); $('ovfull').setAttribute('aria-label', inFull() ? 'Esci dallo schermo intero' : 'Schermo intero');
  if (state === 'ready' && !$('shoptitle') && $('start')) renderReady();
  setTimeout(() => world?.resize(), 60); setTimeout(() => world?.resize(), 400);
  if (!inFull() && state === 'playing' && touchDevice) pause();
}
document.addEventListener('fullscreenchange', onFsChange);
document.addEventListener('webkitfullscreenchange', onFsChange);

window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key;
  if (['w', 'v', 'n'].includes(k.toLowerCase())) { e.preventDefault(); if (state === 'playing') { gas = true; if (!e.repeat && (stalled || sandStuck)) hop(); } return; }   // v143 · gas anche con V e N (vicino al turbo B); da tastiera il gas spinge la moto piantata
  if (['s', 'S', 'ArrowDown'].includes(k)) { e.preventDefault(); if (!e.repeat) startWheelie(); return; }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ', 'a', 'A', 'd', 'D', 'p', 'P', 'Shift', 'b', 'B', 'Enter'].includes(k)) {
    if (k === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON' && state !== 'playing') return;
    e.preventDefault();
    if (e.repeat) return;
    if (['ArrowLeft', 'a', 'A'].includes(k)) { keyL = true; keyAt.l = performance.now(); }
    if (['ArrowRight', 'd', 'D'].includes(k)) { keyR = true; keyAt.r = performance.now(); }
    if ([' ', 'ArrowUp', 'Enter'].includes(k)) { if (state === 'ready' || state === 'ended') start(); else hop(); }
    if (k.toLowerCase() === 'p') pause();
    if (k === 'Shift' || k.toLowerCase() === 'b') boost();
  }
});

let touch = null;
// ---------- Mouse (PC): la moto segue il puntatore ----------
// Muovi il mouse a destra/sinistra = corsia · clic sinistro = salto · tasto destro tenuto = GAS in salita
// (impennata in piano) · rotellina o clic centrale = turbo.
let mouseOn = false, rightHeld = false, lastWheel = 0;
// Mouse: la moto va dove punti (centro dello schermo = centro pista).
function mouseAim(x) {
  const r = canvas.getBoundingClientRect(), u = (x - r.left) / r.width;
  return Math.max(-.4, Math.min(2.4, 1 + (u - .5) * 4.4));
}
canvas.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || state !== 'playing') return;
  if (!mouseOn) { mouseOn = true; $('game').classList.add('mouseon'); }
  aimPx = mouseAim(e.clientX);
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
// v35 · tenendo premuto su telefono non deve aprirsi il menu di Chrome (Scarica/Stampa/Condividi).
['contextmenu', 'selectstart', 'dragstart'].forEach(t => $('game').addEventListener(t, e => { if (!e.target.closest?.('input, textarea, a[href]')) e.preventDefault(); }, true));
// v36 · Chrome Android apre il menu della pagina con la pressione lunga anche così: si blocca alla radice.
// touchstart annullato su comandi e strada = niente pressione lunga (i comandi vanno con i pointer event).
const noLongPress = e => { if (e.cancelable) e.preventDefault(); };
[canvas, document.querySelector('.controls'), $('gas')].forEach(el => el && ['touchstart', 'touchmove', 'touchend'].forEach(t => el.addEventListener(t, noLongPress, { passive: false })));
window.addEventListener('contextmenu', e => { if (state === 'playing' || state === 'countdown' || e.target.closest?.('.game, .controls')) { e.preventDefault(); e.stopPropagation(); } }, true);
canvas.addEventListener('wheel', e => { if (state !== 'playing') return; e.preventDefault(); const now = performance.now(); if (now - lastWheel > 400) { lastWheel = now; boost(); } }, { passive: false });
function rightDown() {
  rightHeld = true;
  const r = routeAt(course, roadTime * 19.5);
  if (ice || r.climb > .05 || r.rough > .05) gas = true; else startWheelie();
}
function rightUp() { if (!rightHeld) return; rightHeld = false; gas = false; stopWheelieInput(); }
window.addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 2) rightUp(); });
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') {
    e.preventDefault();
    if (state !== 'playing') return;
    mouseOn = true; $('game').classList.add('mouseon');
    if (e.button === 0) hop();
    else if (e.button === 2) rightDown();
    else if (e.button === 1) boost();
    return;
  }
  // v44 · Touch più sensibile: tocca a sinistra/destra = corsia subito; trascina il dito = una corsia ogni ~1 cm
  // (anche più corsie di fila, senza staccare il dito); scorri in su = salto immediato; tocco al centro = salto.
  if (state !== 'playing') return;
  if (touchDevice && tiltOn && !(flat || sandStuck || stalled)) {   // v114 · dito appena fuori da un tasto: conta come quel tasto
    let best = null, bd = 30;
    for (const id of ['jump', 'wheelie', 'boost', 'gas']) { const b = $(id); if (!b || b.hidden || !b.offsetParent) continue; const q = b.getBoundingClientRect();
      const d = Math.hypot(Math.max(q.left - e.clientX, 0, e.clientX - q.right), Math.max(q.top - e.clientY, 0, e.clientY - q.bottom)); if (d < bd) { bd = d; best = b; } }
    if (best) { e.preventDefault(); if (best.id === 'boost' && best.disabled) return; buzz(12); best.onpointerdown?.(e); return; }
    // v115 · mezzo schermo è un tasto: lato SALTA = salto, altro lato = turbo (se carico)
    const rr = canvas.getBoundingClientRect();
    if (e.clientY > rr.top + rr.height * .25) {
      e.preventDefault();
      const right = (e.clientX - rr.left) / rr.width > .5;
      if (right !== lefty) { buzz(12); hop(); return; }
      if (charge >= 100 && turbo <= 0) { buzz(18); boost(); return; }
      return;
    }
  }
  if (flat || sandStuck || stalled) { hop(); return; }   // v109 · forato o insabbiato: ogni tocco sullo schermo è una spinta / un pezzo del lavoro
  const r = canvas.getBoundingClientRect(), u = (e.clientX - r.left) / r.width;
  // v50 · guida libera: tieni il dito a sinistra/destra = sterzi finché tieni; trascina = la moto segue il dito
  touch = { x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, t: performance.now(), id: e.pointerId, zone: u < .36 ? -1 : u > .64 ? 1 : 0, drag: false, jumped: false, startPx: px };
  zoneSteer = touch.zone;
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});
canvas.addEventListener('pointercancel', () => { touch = null; zoneSteer = 0; });
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' || !touch || e.pointerId !== touch.id || state !== 'playing') return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.ay;
  // trascinando: la moto segue il dito (circa 1 corsia ogni 2,7 cm di schermo... in proporzione alla larghezza)
  if (touch.drag || (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(e.clientY - touch.y) * .8)) {
    if (!touch.drag) { touch.drag = true; touch.startPx = px; touch.x = e.clientX; }
    zoneSteer = 0;
    const lanePx = Math.max(60, canvas.getBoundingClientRect().width * .2);
    aimPx = Math.max(-.4, Math.min(2.4, touch.startPx + (e.clientX - touch.x) / lanePx));
  }
  // scatto in su: salto subito, senza aspettare che il dito si stacchi
  if (!touch.jumped && e.clientY - touch.ay < -38 && Math.abs(e.clientY - touch.ay) > Math.abs(e.clientX - touch.ax) * 1.2) { touch.jumped = true; touch.drag = true; hop(); }
});
canvas.addEventListener('pointerup', e => {
  if (e.pointerType === 'mouse') { if (e.button === 2) rightUp(); return; }
  if (!touch || e.pointerId !== touch.id) return;
  zoneSteer = 0;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y, quick = performance.now() - touch.t < 600;
  if (!touch.drag && touch.zone && performance.now() - touch.t < TAP_MS + 30) move(touch.zone);   // tocco breve a lato = una corsia
  if (!touch.drag) {
    if (dy > 40 && Math.abs(dy) > Math.abs(dx)) { startWheelie(); setTimeout(stopWheelieInput, 1400); } // in giù: impennata
    else if (!touch.zone && quick && Math.abs(dx) < 18 && Math.abs(dy) < 18) hop();       // tocco al centro: salto
  }
  touch = null;
});

// ---------- Joypad (Xbox/PlayStation/Switch su PC, Android, iPad) ----------
// Stick o croce = corsia · A/✕ = salta (e parti) · B/○ = impenna · RT/R2 = gas · X/□ o RB = turbo · Start = pausa.
const padPrev = {};
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const pad of pads) {
    if (!pad) continue;
    const b = i => !!(pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > .5));
    const ax = pad.axes[0] || 0;
    const now = { left: b(14) || ax < -.55, right: b(15) || ax > .55, a: b(0), b: b(1), x: b(2) || b(5), rt: b(7) || b(6), start: b(9) };
    const prev = padPrev[pad.index] || {};
    const pressed = k => now[k] && !prev[k];
    padSteer = Math.abs(ax) > .18 ? Math.max(-1, Math.min(1, (Math.abs(ax) - .18) / .62 * Math.sign(ax))) : b(14) ? -1 : b(15) ? 1 : 0;   // v50 · stick analogico
    if (pressed('a')) { if (state === 'ready' || state === 'ended') start(); else hop(); }
    if (pressed('b')) startWheelie();
    if (!now.b && prev.b) stopWheelieInput();
    if (pressed('x')) boost();
    if (state === 'playing' && now.rt !== !!prev.rt) gas = now.rt;
    if (pressed('start')) pause();
    padPrev[pad.index] = now;
  }
}
window.addEventListener('gamepadconnected', () => toast('🎮 JOYPAD COLLEGATO: A SALTA · B IMPENNA · RT GAS', 'green'));

// ---------- Ondate di ostacoli ----------
// Ogni fila lascia sempre una corsia libera, indicata dalle birre. Ogni sezione ha i suoi ostacoli.
const SECTION_OBS = [
  ['log', 'rock', 'root', 'stump', 'stump'],   // sottobosco: tronchi, radici, ceppi
  ['puddle', 'hay', 'puddle', 'log'],          // pozzanghere: pozze e balle di fieno
  ['step', 'rock', 'cairn', 'step'],           // salitone: gradoni, massi, ometti di pietra
  ['rock', 'step', 'goat', 'root', 'goat'],    // mulattiera: sassi, gradoni, capre
];
function pick(list) { return list[Math.floor(rng() * list.length)]; }
// v46 · Ice Scrofy: poche file di ostacoli (balle di fieno e pupazzi di neve), birre e "porte" da passare in derapata.
function spawnIceWave() {
  const add = (l, z, type, extra = {}) => objects.push({ l, z, type, hit: false, ...extra });
  let safe = Math.floor(rng() * 3);
  if (safe === prevSafe && rng() < .5) safe = (safe + 1 + Math.floor(rng() * 2)) % 3;
  prevSafe = safe;
  // v106.2 · ogni tanto una fila di tre porte che attraversa la pista: prese tutte di traverso valgono un premio grosso
  if (wave > 2 && wave - (run.gateSeqW ?? -9) > 3 && rng() < .3) {
    run.gateSeqW = wave; const dir = rng() < .5 ? 1 : -1, id = wave;
    for (let i = 0; i < 3; i++) add(dir > 0 ? i : 2 - i, .08 - i * .26, 'gate', { seq: id });
    prevSafe = dir > 0 ? 2 : 0; toast('⛳ SLALOM DI PORTE: PRENDILE TUTTE E 3 DI TRAVERSO', 'blue'); wave++; return;
  }
  if (wave > 0 && rng() < .55) add(safe, .08, 'gate');
  for (let i = 0; i < 3; i++) add(safe, (wave > 0 && i === 0 ? .0 : .08) - i * .1, i === 1 && wave > 3 && lives < maxLives && rng() < .08 ? 'helmet' : 'coin');
  // v88 · niente ostacoli: sul ghiaccio si derapa e basta (il pericolo è il muro di neve nei curvoni)
  wave++;
}
// v46 · MontaFiga: slalom continuo tra gli alberi, il varco si sposta di una corsia a ogni fila.
function spawnSlalomWave() {
  const add = (l, z, type, extra = {}) => objects.push({ l, z, type, hit: false, ...extra });
  let g = prevSafe + (rng() < .5 ? -1 : 1);
  if (g < 0) g = 1; if (g > 2) g = 1;
  if (wave > 6 && prevSafe !== 1 && rng() < .3) g = 2 - prevSafe;   // v89 · ogni tanto il varco salta da un lato all'altro
  if (wave < 2) g = 1;
  prevSafe = g;
  for (let l = 0; l < 3; l++) if (l !== g) add(l, .08, 'tree', { lean: (rng() - .5) * .3 });
  add(g, .08, 'sgap');
  if (wave % 3 !== 2) add(g, .02, 'coin');   // v89 · MontaFiga: birre su due file ogni tre (faceva quasi il doppio dei punti degli altri percorsi)   // v81 · MontaFiga: meno birre (dava il doppio dei punti degli altri percorsi)
  if (wave > 3 && rng() < .07) add(g, -.12, lives < maxLives ? 'helmet' : 'wine');
  wave++;
}
// v46 · Valle Argentera: guado su tutta la pista (da saltare) e animali selvatici che attraversano.
function spawnWildSpecial(section) {
  const add = (l, z, type, extra = {}) => objects.push({ l, z, type, hit: false, ...extra });
  if ((section === 1 || rng() < .3) && wave - lastFord > 2 && rng() < .45) {
    lastFord = wave;
    add(1, .08, 'ford');
    for (let k = -2; k <= 2; k++) { const dz = k * .05, lift = 2.05 * Math.max(0, Math.cos(dz / .5 / JUMP_DURATION * Math.PI)) + .1; add(prevSafe, .08 - dz, 'coin', { air: true, lift: Math.max(.35, lift) }); }
    if (wave - lastAnimal > 3) toast('GUADO! SALTA O TI BAGNI I PIEDI', 'blue');
    wave++; return true;
  }
  if (wave - lastAnimal > 2 && rng() < .32) {
    lastAnimal = wave;
    const type = pick(['ibex', 'ibex', 'chamois', 'chamois', 'goat']);
    const lEnd = Math.floor(rng() * 3), dir = rng() < .5 ? 1 : -1, k = dir * 2.4 / .83;
    add(lEnd - (.91 - .08) * k, .08, type, { roll: true, lEnd, k, cross: dir });
    const beerLane = (lEnd + 1 + Math.floor(rng() * 2)) % 3;
    add(beerLane, .02, 'coin'); add(beerLane, -.08, 'coin');
    toast({ ibex: 'STAMBECCO IN PISTA!', chamois: 'CAMOSCIO! OCCHIO!', goat: 'CAPRA SELVATICA!' }[type], 'gold');
    prevSafe = beerLane; wave++; return true;
  }
  return false;
}
// v106.7 · Desertone: i cammelli attraversano la pista (uno o una piccola carovana), non si saltano
let lastCamel = -9;
function spawnDesertSpecial() {
  if (wave - lastCamel < 3 || rng() > .3) return false;
  lastCamel = wave;
  const add = (l, z, type, extra = {}) => objects.push({ l, z, type, hit: false, ...extra });
  const dir = rng() < .5 ? 1 : -1, n = rng() < .4 ? 2 : 1, first = Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) { const lEnd = i ? (first + 1 + Math.floor(rng() * 2)) % 3 : first, k = dir * 2.0 / .83; add(lEnd - (.91 - (.08 - i * .2)) * k, .08 - i * .2, 'camel', { roll: true, lEnd, k, cross: dir }); }
  const beerLane = [0, 1, 2].find(l => l !== first) ?? 1;
  add(beerLane, .02, 'coin'); add(beerLane, -.08, 'coin');
  toast(n > 1 ? '🐪 CAROVANA DI CAMMELLI IN PISTA!' : '🐪 CAMMELLO IN PISTA!', 'gold');
  prevSafe = beerLane; wave++; return true;
}
function puncture() {
  if (flat) return;
  flat = true; fixP = 0; run.flats = (run.flats || 0) + 1; breakCombo(); mistake(); A.sfx.hit(); shake = Math.max(shake, .5); buzz([40, 60, 40]);
  bigCall('FORATO!'); hud();
}
// v81 · Gusta Ranch: il Gusta passa con il trattore e la trincia di traverso alla pista, a dare fastidio
let lastTractor = -9;
function spawnRanchSpecial(force = false) {
  if (!force && (wave < 2 || wave - lastTractor < 4 || rng() > .42)) return false;
  const add = (l, z, type, extra = {}) => objects.push({ l, z, type, hit: false, ...extra });
  lastTractor = wave;
  const lEnd = Math.floor(rng() * 3), dir = rng() < .5 ? 1 : -1, k = dir * 1.9 / .83;
  add(lEnd - (.91 - .08) * k, .08, 'trincia', { roll: true, lEnd, k, cross: dir });
  const beerLane = (lEnd + 1 + Math.floor(rng() * 2)) % 3;
  add(beerLane, .02, 'coin'); add(beerLane, -.08, 'coin');
  toast('🚜 ARRIVA IL GUSTA CON LA TRINCIA!', 'gold'); gustaPop(); A.sfx.horn?.(); setTimeout(() => A.sayRival('gusta_trincia'), 450);   // v83 · con la sua voce (ElevenLabs)
  prevSafe = beerLane; wave++; return true;
}
let gustaAt = -99, gustaTimer = 0;
function gustaPop(line) {
  const el = $('gustapop'); if (!el || elapsed - gustaAt < 9) return; gustaAt = elapsed;
  const img = el.querySelector('img'); if (!img.src && FOTO.gusta) img.src = FOTO.gusta;
  el.querySelector('.bubble').textContent = line || 'LEVATI DAI PIEDI CHE TRINCIO TUTTO!';
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(gustaTimer); gustaTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------- v97 · GIRO SEMPRE DIVERSO: imprevisti, bivi, tratti flow e pietraia, sfida lampo ----------
let runPlan = null, forkPath = null, forkInfo = null;   // v103 · bivio vero: la strada si divide in due rami (sinistra e destra) che poi si ricongiungono
const FLASH_POOL = [
  { id: 'jumps', text: 'Fai 6 salti', goal: 6, val: () => run.jumps },
  { id: 'combo', text: 'Arriva a combo ×5', goal: 5, val: () => run.maxMult },
  { id: 'climbcaps', text: 'Prendi 5 birre in salita', goal: 5, val: () => run.climbCaps || 0 },
  { id: 'air', text: 'Prendi 3 birre al volo', goal: 3, val: () => run.airCaps },
  { id: 'short', text: 'Prendi la pietraia a un bivio', goal: 1, val: () => run.forkShort || 0 },
  { id: 'clean2', text: 'Seconda metà del giro senza errori', goal: 1, val: () => course >= GAME_LENGTH - .3 && !run.errors2 ? 1 : 0 },
];
const FLASH_BEERS = 15;
function makeRunPlan() {
  const md = P.MODES[mode], plan = { events: [], forks: [], zones: [], gold: [], flash: null, flashDone: false };
  forkPath = null; forkInfo = null; forkHud(0); $('flashchip')?.classList.remove('done');
  if (!md.leap) {   // v104 · boccali d'oro: posti fissi per tutta la settimana (uguali per tutti), quelli già trovati non tornano
    const gr = makeRng(P.weekKey() * 31 + md.id * 977), found = P.goldFound(md.id), spots = ['left', 'air', 'right'].sort(() => gr() - .5);
    plan.gold = [0, 1, 2].map(i => ({ i, at: 8 + i * 15 + gr() * 11, kind: spots[i], l: spots[i] === 'left' ? -.38 : spots[i] === 'right' ? 2.38 : Math.floor(gr() * 3) })).filter(g => !found[g.i]);
  }
  if (md.ice || md.leap || md.slalom) return plan;
  const pool = FLASH_POOL.filter(f => f.id !== 'climbcaps' || layoutSegments().some(g => g.climb > .3));
  plan.flash = pool[Math.floor(rng() * pool.length)];
  if (md.gev) { plan.flash = pool.find(f => f.id === 'combo'); const nb = 1 + (rng() < .5 ? 1 : 0); for (let i = 0; i < nb; i++) plan.events.push({ kind: 'blocco', at: 14 + (i + .3 + rng() * .4) * (34 / nb) }); return plan; }
  // v103 · imprevisti tipici di ogni percorso: almeno uno a giro, poi quelli di sempre
  const own = { 0: ['vendemmia'], 10: ['tombini', 'ondata'], 11: ['mucche', 'elicottero'], 15: ['cinghiali', 'cervo'] }[md.id] || [];
  const kinds = md.ranch ? ['galline', 'rotoballe', 'porcile', 'carro', ...(md.event === 'xmas' ? [] : ['pioggia'])] : ['gregge', 'albero', 'frana', 'pioggia', 'dolmen'];   // v102 · al Gusta Ranch: ignoranza pura
  if (!md.ranch) kinds.push('trattore');
  if (!md.wild && !md.ranch) kinds.push('guado');
  if (feat('night') || md.rainy) kinds.splice(kinds.indexOf('pioggia'), 1);
  const n = md.ranch ? 3 + (rng() < .5 ? 1 : 0) : 2 + (rng() < .5 ? 1 : 0);
  const firstOwn = own.length ? own[Math.floor(rng() * own.length)] : null, ownSlot = Math.floor(rng() * n);
  if (own.length) for (const k of own) if (k !== firstOwn) kinds.push(k);
  for (let i = 0; i < n; i++) { const k = i === ownSlot && firstOwn ? firstOwn : kinds.splice(Math.floor(rng() * kinds.length), 1)[0]; plan.events.push({ kind: k, at: 9 + (i + .2 + rng() * .6) * (40 / n) }); }
  const near = (at, d) => plan.events.some(e => Math.abs(e.at - at) < d) || plan.forks.some(f => Math.abs(f.at - at) < d + 4) || plan.zones.some(z => at > z.from - d && at < z.to + d);
  const nf = 1 + (rng() < .45 ? 1 : 0);
  for (let i = 0; i < nf; i++) { let at = 0, tries = 0; do { at = 15 + rng() * 32; } while (++tries < 40 && (near(at, 5) || (md.ristoro && Math.abs(at - ristoroAt()) < 8))); if (!near(at, 5) || !i) plan.forks.push({ at }); }
  plan.forks.sort((a, b) => a.at - b.at);
  for (const kind of ['flow', 'pietraia']) { let at = 0, tries = 0; do { at = 11 + rng() * 40; } while (++tries < 40 && near(at, 4)); plan.zones.push({ kind, from: at, to: at + 4 + rng() * 1.5, said: false }); }
  return plan;
}
function spawnEvent(kind) {
  const add = (l, z, type, extra = {}) => objects.push({ l, z, type, hit: false, ...extra });
  const beer = l => { add(l, .02, 'coin'); add(l, -.08, 'coin'); prevSafe = l; };
  if (kind === 'pioggia') { weatherPlan.push({ kind: 'rain', from: elapsed, to: elapsed + 14 }); toast('🌧 ACQUAZZONE IMPROVVISO! FANGO OVUNQUE', 'blue'); return false; }
  if (kind === 'trattore') return spawnRanchSpecial(true);
  if (kind === 'guado') {
    add(1, .08, 'ford');
    for (let k = -2; k <= 2; k++) { const dz = k * .05, lift = 2.05 * Math.max(0, Math.cos(dz / .5 / JUMP_DURATION * Math.PI)) + .1; add(prevSafe, .08 - dz, 'coin', { air: true, lift: Math.max(.35, lift) }); }
    toast('🌊 GUADO IMPROVVISO! SALTA O TI BAGNI I PIEDI', 'blue'); wave++; return true;
  }
  // v102 · Gusta Ranch: galline in fuga, rotoballe lanciate dal Gusta, il porcile, il carro del fieno
  if (kind === 'galline') {
    const free = Math.floor(rng() * 3), dir = rng() < .5 ? 1 : -1; let i = 0;
    for (let l = 0; l < 3; l++) if (l !== free) for (let h = 0; h < 2; h++) { const k = dir * (2.3 + h * .5) / .83; add(l - (.91 - .08) * k, .08 - i * .05 - h * .03, 'hen', { roll: true, lEnd: l, k, cross: dir }); i++; }
    beer(free); toast('🐔 GALLINE IN FUGA! COCCODÈ!', 'gold'); A.sfx.horn?.(); wave++; return true;
  }
  if (kind === 'rotoballe') {
    for (let i = 0; i < 2; i++) { const lEnd = Math.floor(rng() * 3), dir = rng() < .5 ? 1 : -1, k = dir * 2.8 / .83; add(lEnd - (.91 - .08) * k, .08 - i * .18, 'rollHay', { roll: true, lEnd, k, cross: dir }); }
    toast('🌾 IL GUSTA TI TIRA LE ROTOBALLE!', 'red'); gustaPop('TIÈ, BECCATI LA ROTOBALLA!'); wave++; return true;
  }
  if (kind === 'porcile') {
    add(1, .08, 'pigpen');
    for (let k = -2; k <= 2; k++) { const dz = k * .05, lift = 2.05 * Math.max(0, Math.cos(dz / .5 / JUMP_DURATION * Math.PI)) + .1; add(prevSafe, .08 - dz, 'coin', { air: true, lift: Math.max(.35, lift) }); }
    toast('🐷 IL PORCILE DEL GUSTA! SALTALO… O BUTTATI DENTRO', 'gold'); wave++; return true;
  }
  if (kind === 'carro') {
    const l = Math.floor(rng() * 3); add(l, .08, 'hayCart');
    for (let k = 1; k <= 5; k++) add(l, .08 - k * .055, 'coin', { air: true, lift: 1.2 + Math.sin(k / 6 * Math.PI) * 2.6 });
    toast('🌾 CARRO DEL FIENO! PRENDILO IN PIENO E VOLA', 'gold'); prevSafe = l; wave++; return true;
  }
  // v103 · imprevisti dei singoli percorsi
  if (kind === 'vendemmia') {
    const free = Math.floor(rng() * 3);
    for (let l = 0; l < 3; l++) if (l !== free) { add(l, .08, 'grapeCrate'); if (rng() < .6) add(l, -.12, 'grapeCrate'); }
    beer(free); add(free, -.18, 'coin'); toast('🍇 VENDEMMIA! CASSETTE D’UVA IN PISTA', 'gold'); wave++; return true;
  }
  if (kind === 'mucche') {
    const free = Math.floor(rng() * 3), dir = rng() < .5 ? 1 : -1; let i = 0;
    for (let l = 0; l < 3; l++) if (l !== free) { const k = dir * 1.5 / .83; add(l - (.91 - .08) * k, .08 - i * .1, 'cow', { roll: true, lEnd: l, k, cross: dir }); i++; }
    beer(free); toast('🐄 MANDRIA AL PASCOLO! LE MUCCHE NON SI SALTANO', 'red'); A.sfx.horn?.(); wave++; return true;
  }
  if (kind === 'elicottero') {
    add(1, .02, 'heli');
    const l = Math.floor(rng() * 3); for (let k = 0; k < 6; k++) add(l, .0 - k * .06, 'coin', { air: k % 2 === 1, lift: 1.4 });
    bigCall('🚁 SOCCORSO ALPINO!'); toast('🚁 L’ELICOTTERO VI LANCIA LE BIRRE!', 'gold'); prevSafe = l; wave++; return true;
  }
  if (kind === 'tombini') {
    for (let r = 0; r < 2; r++) { const free = Math.floor(rng() * 3); for (let l = 0; l < 3; l++) if (l !== free) add(l, .08 - r * .2, 'manhole'); add(free, .08 - r * .2, 'coin'); }
    toast('🕳 SALTANO I TOMBINI! OCCHIO AI BUCHI', 'red'); wave++; return true;
  }
  if (kind === 'ondata') {
    add(1, .08, 'pigpen', { sludge: true });
    for (let k = -2; k <= 2; k++) { const dz = k * .05, lift = 2.05 * Math.max(0, Math.cos(dz / .5 / JUMP_DURATION * Math.PI)) + .1; add(prevSafe, .08 - dz, 'coin', { air: true, lift: Math.max(.35, lift) }); }
    toast('💩 ONDATA DI FANGO DALLA FOGNA! SALTALA', 'gold'); wave++; return true;
  }
  if (kind === 'cinghiali') {
    const dir = rng() < .5 ? 1 : -1, free = Math.floor(rng() * 3); let i = 0;
    for (let l = 0; l < 3; l++) if (l !== free) for (let h = 0; h < 2; h++) { const k = dir * (2.6 + h * .4) / .83; add(l - (.91 - .08) * k, .08 - i * .06 - h * .04, 'boar', { roll: true, lEnd: l, k, cross: dir }); i++; }
    beer(free); toast('🐗 CINGHIALI IN PISTA!', 'red'); wave++; return true;
  }
  if (kind === 'cervo') {
    const dir = rng() < .5 ? 1 : -1, lEnd = 1, k = dir * 3.4 / .83; add(lEnd - (.91 - .08) * k, .08, 'deer', { roll: true, lEnd, k, cross: dir });
    bigCall('🦌 UN CERVO NEL FARO!'); wave++; return true;
  }
  if (kind === 'dolmen') {   // v103 · i dolmen di Costa: due pietroni preistorici in pista, una sola corsia libera
    const free = Math.floor(rng() * 3);
    for (let l = 0; l < 3; l++) if (l !== free) add(l, .08 - (l % 2) * .06, 'dolmen');
    run.dolmens = (run.dolmens || 0) + 1; beer(free); toast('🗿 I DOLMEN DI COSTA! NON SI SALTANO, SI SCHIVANO', 'red'); wave++; return true;
  }
  if (kind === 'blocco') {
    const free = Math.floor(rng() * 3);
    for (let r = 0; r < 2; r++) for (let l = 0; l < 3; l++) if (l !== free) add(l, .08 - r * .14, 'barrier');
    beer(free); toast('🚧 POSTO DI BLOCCO DELLE GEV! PASSA DOVE C’È IL BUCO', 'red'); A.sfx.whistle?.(); wave++; return true;
  }
  if (kind === 'gregge') {
    const free = Math.floor(rng() * 3), dir = rng() < .5 ? 1 : -1; let i = 0;
    for (let l = 0; l < 3; l++) if (l !== free) { const k = dir * 2 / .83; add(l - (.91 - .08) * k, .08 - i * .07, 'goat', { roll: true, lEnd: l, k, cross: dir }); i++; }
    beer(free); toast('🐐 GREGGE IN PISTA! PASSA DOVE C’È LA BIRRA', 'gold'); wave++; return true;
  }
  if (kind === 'albero') {
    const free = Math.floor(rng() * 3);
    for (let l = 0; l < 3; l++) if (l !== free) { add(l, .08, 'tree', { lean: (l - free) * .4 }); add(l, -.06, 'log'); }
    beer(free); toast('🌲 ALBERO CADUTO! UNA SOLA CORSIA LIBERA', 'red'); wave++; return true;
  }
  if (kind === 'frana') {
    for (let i = 0; i < 2; i++) { const lEnd = Math.floor(rng() * 3), k = 3.2 / .83; add(lEnd - (.91 - .08) * k, .08 - i * .16, 'rollRock', { roll: true, lEnd, k }); }
    toast('⛰ FRANA! DUE SASSI IN ARRIVO', 'red'); wave++; return true;
  }
  return false;
}
function spawnFork(ss) {
  const shortSide = ss || (rng() < .5 ? -1 : 1), t0 = roadTime * 19.5, x0 = t0 + (.91 - .04) * 55, len = 5 / GAME_LENGTH * courseLength(P.MODES[mode].difficulty) * 19.5;
  objects = objects.filter(o => o.z > .3 || o.type === 'coin' || o.type === 'goldMug');   // v106.2 · prima del bivio: niente ostacoli fino al cartello
  objects.push({ l: 1, z: .04, type: 'forkSplit', shortSide, hit: false });
  forkInfo = { x0, x1: x0 + len, side: 0, shortSide };
  const side = d => d < 0 ? 'SINISTRA' : 'DESTRA';
  forkHud(shortSide); bigCall('🔀 BIVIO: SCEGLI IL LATO!');
  wave++;
}
function takeFork(kind) {
  for (const o of objects) if (o.type === 'forkShort' || o.type === 'forkSafe') o.collected = true;
  forkPath = { kind, until: course + 5 };
  objects = objects.filter(o => o.z > .8);
  if (kind === 'short') { run.forkShort = (run.forkShort || 0) + 1; bigCall('🪨 PIETRAIA CORTA!'); A.sfx.near(); }
  else { bigCall('🍺 STRADA LUNGA'); A.sfx.beer(); }
}
function spawnRockWave(dense) {
  const add = (l, z, type, extra = {}) => objects.push({ l, z, type, hit: false, ...extra });
  let free = prevSafe + (rng() < .5 ? -1 : 1); if (free < 0) free = 1; if (free > 2) free = 1; prevSafe = free;
  for (let l = 0; l < 3; l++) if (l !== free) { add(l, .08, 'rock'); if (dense && rng() < .5) add(l, -.04, 'rock'); }
  add(free, .06, 'coin'); wave++;
}
function spawnFlowWave() {
  const add = (l, z, type, extra = {}) => objects.push({ l, z, type, hit: false, ...extra });
  const l = prevSafe;
  add(l, .08, 'ramp');
  for (let k = 1; k <= 4; k++) add(l, .08 - k * .055, 'coin', { air: true, lift: Math.max(.6, Math.sin(Math.min(1, k / 5) * Math.PI) * 2.6 + .1) });
  wave++;
}
function spawnBeerLine() {
  const l = prevSafe = (prevSafe + (rng() < .5 ? 0 : rng() < .5 ? 1 : 2)) % 3;
  for (let i = 0; i < 3; i++) objects.push({ l, z: .08 - i * .1, type: 'coin', hit: false });
  wave++;
}
// pianificazione del giro, chiamata da spawnWave: true = l'ondata l'ha già fatta lei
function planWave() {
  if (!runPlan) return false;
  if (forkInfo && roadTime * 19.5 > forkInfo.x1 + 60) forkInfo = null;
  if (forkPath) {
    if (course >= forkPath.until) {
      if (forkPath.kind === 'short') { const jw = courseLength(P.MODES[mode].difficulty) * 19.5 * .045; roadTime += jw / 19.5; for (const r of rivals) r.gap -= jw; score += 300; pop('⏱ PIETRAIA SUPERATA: SEI PIÙ AVANTI! +300', 'gold'); }
      forkPath = null;
    } else { if (forkPath.kind === 'short') spawnRockWave(true); else spawnBeerLine(); return true; }
  }
  if (runPlan.forks.length && course >= runPlan.forks[0].at) { const f = runPlan.forks.shift(); spawnFork(f.shortSide); return true; }
  if (runPlan.events.length && course >= runPlan.events[0].at) { const ev = runPlan.events.shift(); if (spawnEvent(ev.kind)) return true; }
  const zone = runPlan.zones.find(z => course >= z.from && course < z.to);
  if (zone) {
    if (!zone.said) { zone.said = true; toast(zone.kind === 'flow' ? '🌊 TRATTO FLOW: DOSSI E SALTI IN FILA' : '🪨 PIETRAIA TECNICA: OCCHIO ALLE LINEE', zone.kind === 'flow' ? 'green' : 'red'); }
    if (zone.kind === 'flow') spawnFlowWave(); else spawnRockWave(false);
    return true;
  }
  return false;
}
// v103 · bivio annunciato prima: cartello a schermo con i due lati finché non scegli
function forkHud(ss) {
  const h = $('forkhud'); if (!h) return;
  if (!ss) { h.hidden = true; return; }
  const lab = sd => sd === ss ? '<b>PIETRAIA</b><small>⏱ CORTA · DURA</small>' : '<b>STRADA LUNGA</b><small>🍺 PULITA · BIRRE</small>';
  h.innerHTML = `<span class="fh ${ss < 0 ? 'short' : 'long'}"><i>◀</i>${lab(-1)}</span><span class="fhc">🔀 BIVIO</span><span class="fh ${ss > 0 ? 'short' : 'long'}">${lab(1)}<i>▶</i></span>`;
  h.hidden = false;
}
function forkWarn() {
  const f = runPlan?.forks?.[0];
  if (f && !f.warned && course >= f.at - 2.5) { f.warned = true; f.shortSide = f.shortSide || (rng() < .5 ? -1 : 1); forkHud(f.shortSide); bigCall('🔀 BIVIO IN ARRIVO!'); A.sfx.click?.(); }
  const h = $('forkhud'); if (!h || h.hidden) return;
  if (forkInfo?.side) { forkHud(0); return; }
  const ss = f?.shortSide || forkInfo?.shortSide || 1, sel = px < .97 ? -1 : px > 1.03 ? 1 : -ss, sp = h.querySelectorAll('.fh');
  if (sp.length === 2) { sp[0].classList.toggle('sel', sel < 0); sp[1].classList.toggle('sel', sel > 0); }
}
function checkFlash() {
  forkWarn();
  const f = runPlan?.flash; if (!f || runPlan.flashDone) return;
  const v = f.val(), ch = $('flashchip');
  if (ch) { ch.hidden = state !== 'playing'; ch.innerHTML = `🎯 ${f.text}<b>${Math.min(v, f.goal)}/${f.goal}</b>`; }
  if (v >= f.goal) { runPlan.flashDone = true; run.caps += FLASH_BEERS; run.flash = f.text; flash('gold'); A.sfx.perfect?.(); bigCall('🎯 SFIDA LAMPO!'); toast(`🎯 SFIDA LAMPO FATTA: ${f.text.toUpperCase()} · +${FLASH_BEERS} 🍺`, 'gold'); if (ch) ch.classList.add('done'); }
}
function duelNoPlan() { return false; }
// v106.2 · gli ostacoli compaiono più lontano (≈63 m invece di ≈45 m): mezzo secondo in più per vederli e decidere.
// Le distanze tra loro non cambiano; restano dove sono i cartelli legati al paesaggio (bivio) e le cose lanciate.
const Z_AHEAD = .32, Z_FIXED = new Set(['forkSplit', 'forkShort', 'forkSafe', 'heli', 'gevmark', 'landpad', 'mboard', 'bigRamp', 'speedpad']);
// v145 · GIRO DI PROVA (Scuola di enduro EDT): ogni tappa ha un cartello fisso e la voce del Gabbah,
// aspetta che tu ci riesca e, se sbagli, la rifà. Chi la finisce prende il diploma e 300 birre.
const STEER_TXT = () => touchDevice ? (tiltOn ? 'inclina il telefono a sinistra o a destra' : 'tieni il dito a sinistra o a destra dello schermo') : 'sterza con le frecce ← →';
const JUMP_TXT = () => touchDevice ? 'tocca SALTA' : 'premi SPAZIO (o tocca SALTA)';
const WHEELIE_TXT = () => touchDevice ? 'tieni premuto IMPENNA (o tieni il dito in giù)' : 'tieni premuto S';
const TURBO_TXT = () => touchDevice ? 'tocca TURBO' : 'premi B';
const SCHOOL = [
  { k: 'intro', ic: 'book', t: 'BENVENUTO AL GIRO DI PROVA', s: () => 'il Gabbah ti insegna tutto: ostacoli, punti e trucchi. Qui non c’è il cronometro e le cadute non contano', wait: 6.5 },
  { k: 'steer', ic: 'beer', t: 'STERZA E PRENDI LE BIRRE', s: () => STEER_TXT() + ': ogni birra vale 100 punti', pulse: 'steer', add: a => [1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2].forEach((l, i) => a(l, -.07 * i, 'coin')), ok: d => d.caps >= 8, fail: 'ne hai prese troppo poche', max: 3 },
  { k: 'jump', ic: 'log', t: 'TRONCO: SALTALO', s: () => JUMP_TXT() + ' quando il tronco ti arriva vicino', pulse: 'jump', add: a => a(1, 0, 'log'), ok: d => d.hits === 0, fail: 'l’hai preso in pieno', max: 4 },
  { k: 'perfect', ic: 'star', t: 'SALTO PERFETTO', s: () => 'salta all’ultimo, quando il gradone è proprio sotto la ruota: i punti valgono una volta e mezza', pulse: 'jump', add: a => a(1, 0, 'step'), ok: d => d.perfect > 0, soft: d => d.hits === 0, fail: 'troppo presto: aspetta ancora un attimo', max: 3 },
  { k: 'puddle', ic: 'drop', t: 'POZZA: SALTALA O GIRALE INTORNO', s: () => 'se ci finisci dentro ti infanghi, rallenti e perdi la combo', add: a => a(1, 0, 'puddle'), ok: d => d.splashes === 0, fail: 'sei finito nel fango', max: 4 },
  { k: 'rocks', ic: 'rock', t: 'SASSI: PASSA NEL VARCO', s: () => 'i massi grossi si schivano: cerca il buco libero', pulse: 'steer', add: a => { a(0, 0, 'rock'); a(2, 0, 'rock'); }, ok: d => d.hits === 0, fail: 'il sasso era più duro di te', max: 4 },
  { k: 'pelo', ic: 'eye', t: 'PER UN PELO', s: () => 'passa vicinissimo a un ostacolo senza toccarlo: PELO! vale 150 punti', add: a => { a(0, 0, 'rock'); a(2, -.22, 'rock'); a(0, -.44, 'rock'); }, ok: d => d.pelo > 0, soft: d => d.hits === 0, fail: 'troppo lontano: avvicinati di più', max: 3 },
  { k: 'water', ic: 'water', t: 'ACQUA: SALTALA O SCHIVALA', s: () => 'l’acqua è il nemico dell’EDT: se la prendi ti spuntano le orecchie da coniglio e perdi turbo', add: a => { a(1, 0, 'coin'); a(1, -.1, 'coin'); a(1, -.2, 'water'); }, ok: d => d.waters === 0, fail: 'hai bevuto acqua. Vergogna!', max: 4 },
  { k: 'ramp', ic: 'spring', t: 'RAMPA: PRENDILA IN PIENO', s: () => 'non serve saltare: la rampa ti lancia e in aria prendi le birre al volo (150 l’una)', add: a => { a(1, 0, 'ramp'); for (let k = 1; k <= 4; k++) a(1, -k * .055, 'coin', { air: true, lift: [1.6, 2.6, 2.8, 2.2][k - 1] }); }, ok: d => d.ramps > 0, fail: 'la rampa era nella corsia in mezzo', max: 3 },
  { k: 'bonus', ic: 'wine', t: 'BONUS: VINO E GRAPPA', s: () => 'vino rosso: le birre arrivano da sole e valgono doppio. Grappa: super salto e sei invincibile', add: a => { a(1, 0, 'wine'); a(1, -.25, 'grappa'); }, ok: d => d.magnets + d.grappas > 0, fail: 'li hai lasciati lì', max: 3 },
  { k: 'combo', ic: 'flame', t: 'COMBO: BIRRE IN FILA', s: () => 'birre una dietro l’altra = combo ×2, ×3, ×4. Se sbatti o ti infanghi riparte da zero', add: a => [1, 1, 1, 0, 0, 0, 0, 1, 1, 1].forEach((l, i) => a(l, -.07 * i, 'coin')), ok: d => d.caps >= 7, fail: 'ne hai perse troppe per strada', max: 3 },
  { k: 'wheelie', ic: 'wheelie', t: 'IMPENNA', s: () => WHEELIE_TXT() + ' sul dritto: più la tieni, più punti. Sulle radici e nelle pozze vale doppio', pulse: 'wheelie', add: a => { for (let i = 0; i < 4; i++) a(1, -.07 * i, 'coin'); a(1, -.36, 'root'); }, ok: d => d.wheelieMax >= 1, fail: 'tienila su almeno un secondo', max: 3 },
  { k: 'turbo', ic: 'bolt', t: 'TURBO PIENO: USALO!', s: () => 'la barra si riempie con birre, salti e sorpassi. Quando è piena ' + TURBO_TXT(), pulse: 'boost', turbo: true, ok: d => d.turbos > 0, fail: 'il turbo era pieno, usalo!', max: 3, waitMax: 7 },
  { k: 'bar', ic: 'beers', t: 'IL BAR: PASSA SOTTO', s: () => 'un giro di birre e +500, ma dopo la moto balla un po’', bar: true, ok: d => d.bars > 0, fail: 'il bar era dall’altra parte', max: 3 },
  { k: 'helmet', ic: 'helmet', t: 'CADUTE E CASCHI', s: () => 'se sbatti cadi: perdi tempo e un casco (li vedi in alto). Finiti i caschi, giro finito. Il casco blu in pista ti ridà una moto', add: a => a(1, 0, 'helmet'), ok: d => d.helmets > 0, soft: () => true, max: 1 },
  { k: 'race', ic: 'swords', t: 'NELLE GARE VERE', s: () => 'c’è il cronometro: arriva al rifugio prima che scada. Sorpassa gli amici EDT (+250) e stagli in scia: vai più forte e il sorpasso vale +400', wait: 8.5 },
  { k: 'climb', ic: 'climb', t: 'IN SALITA', s: () => 'se ti pianti e la ruota gira a vuoto, ' + (touchDevice ? 'tocca SALTA' : 'premi SPAZIO o V') + ' più volte per spingere la moto', wait: 6.5 },
  { k: 'final', ic: 'flag', t: 'ULTIMA PROVA', s: () => 'tronco, pozze e birre: fammi vedere cosa hai imparato', add: a => { a(1, 0, 'log'); a(0, -.3, 'puddle'); a(2, -.3, 'puddle'); a(1, -.3, 'coin'); a(1, -.4, 'coin'); a(1, -.5, 'coin'); }, ok: d => d.hits === 0 && d.splashes === 0, fail: 'quasi! Ancora una', max: 4 },
];
const SCHOOL_KEYS = ['caps', 'jumps', 'perfect', 'splashes', 'hits', 'pelo', 'waters', 'ramps', 'grappas', 'magnets', 'turbos', 'bars', 'helmets', 'wheelies'];
const RETRY_V = ['retry1', 'retry2', 'retry3'], GOOD_V = ['good1', 'good2', 'good3'];
let schoolStep = 0, sch = null;
function spawnSchool() {}   // v145 · le tappe le gestisce schoolTick
function schoolCard(st, extra = '') {
  const el = $('lesson'); if (!el) return;
  const n = SCHOOL.indexOf(st);
  el.innerHTML = `<small>GIRO DI PROVA · ${n + 1}/${SCHOOL.length}</small><b>${icon(st.ic)} ${st.t}</b><span>${st.s()}</span>${extra}`;
  el.classList.remove('show', 'ok', 'no', 'mini'); void el.offsetWidth; el.classList.add('show');
}
function schoolSnap() { const o = {}; for (const k of SCHOOL_KEYS) o[k] = run[k] || 0; o.wm = run.wheelieMax || 0; return o; }
function schoolBegin(i) {
  schoolStep = i; const st = SCHOOL[i];
  if (!st) { sch = null; $('lesson')?.classList.remove('show'); A.saySchool('diploma'); course = GAME_LENGTH; return; }
  if (i === 9 && !(sch && sch.st === st)) C.hit('sch9', String(GAME_VERSION));   // v164 · sch9 = arrivato a metà scuola
  sch = { st, t: 0, tries: sch && sch.st === st ? sch.tries : 0, phase: 'talk', snap: schoolSnap(), objs: [] };
  schoolCard(st); tutPulse(st.pulse || null);
  A.saySchool(st.k);
}
function schoolSpawn() {
  const st = sch.st, before = new Set(objects);
  const add = (l, z, type, extra = {}) => objects.push({ l, z: z - Z_AHEAD * .6, type, hit: false, ...extra });
  if (st.bar) spawnBar('bar', 1);
  else if (st.turbo) { charge = 100; hud(); }
  else if (st.add) st.add(add);
  sch.objs = objects.filter(o => !before.has(o));
  sch.snap = schoolSnap(); sch.phase = 'run'; sch.t = 0;
  if (innerWidth > innerHeight) $('lesson')?.classList.add('mini');   // v145.1 · in orizzontale, mentre guidi, solo il titolo
}
function schoolTick(dt) {
  if (!P.MODES[mode].school || state !== 'playing') return;
  timeLimit = elapsed + 999;   // niente cronometro
  if (!sch) { if (schoolStep === 0 && elapsed > .6 && course < GAME_LENGTH) { A.preloadSchool(SCHOOL.map(s => s.k).concat(RETRY_V, GOOD_V, ['diploma'])); schoolBegin(0); } return; }
  sch.t += dt;
  const st = sch.st;
  if (sch.phase === 'talk') {
    if (st.wait) { if (sch.t > st.wait) schoolBegin(schoolStep + 1); return; }
    if (sch.t > (sch.tries ? .8 : 1.6)) schoolSpawn();
    return;
  }
  if (sch.phase === 'run') {
    const live = sch.objs.some(o => objects.includes(o) && !o.collected);
    const timedOut = st.waitMax && sch.t > st.waitMax;
    const turboDone = st.turbo && turbo <= 0 && (run.turbos || 0) > sch.snap.turbos;
    if ((st.turbo ? !(turboDone || timedOut) : live && sch.t < 14) || sch.t < 1) return;
    if (crash > 0 || fallT > 0) return;   // aspetta che si rialzi
    const d = {}; for (const k of SCHOOL_KEYS) d[k] = (run[k] || 0) - sch.snap[k];
    d.wheelieMax = (run.wheelieMax || 0) > sch.snap.wm ? run.wheelieMax : 0;
    const ok = st.ok(d), last = sch.tries + 1 >= st.max, pass = ok || (last && (!st.soft || st.soft(d) || true));
    const el = $('lesson');
    if (ok) { el?.classList.add('ok'); A.saySchool(GOOD_V[schoolStep % 3]); bigCall(['BRAVO!', 'COSÌ SI FA!', 'MANICO VERO!'][schoolStep % 3]); }
    else if (pass) { el?.classList.add('ok'); A.saySchool('good2'); toast('🎓 VA BENE COSÌ: CI PRENDERAI LA MANO', 'gold'); }
    else { sch.tries++; el?.classList.add('no'); A.saySchool(RETRY_V[(sch.tries - 1) % 3]); bigCall('RIPROVA!'); toast('🎓 ' + st.fail.toUpperCase() + ' · RIPROVIAMO', 'red'); }
    sch.phase = 'next'; sch.t = 0; sch.pass = pass;
    return;
  }
  if (sch.phase === 'next' && sch.t > 1.6) {
    if (sch.pass) { sch.tries = 0; schoolBegin(schoolStep + 1); }
    else { sch.phase = 'talk'; sch.t = 0; schoolCard(st, '<i>RIPROVA ' + (sch.tries + 1) + '/' + st.max + '</i>'); }
  }
}
function spawnWave() {
  if (tut || (coachOn && !ice && !leap && !duel?.racing)) return;   // v107.2 · giro guidato: niente ostacoli finché non hai provato le mosse
  const before = new Set(objects);
  spawnWaveCore();
  if (leap) return;
  for (const o of objects) if (!before.has(o) && !o.fly && !o.of && !Z_FIXED.has(o.type)) o.z -= Z_AHEAD;
}
function spawnWaveCore() {
  if (P.MODES[mode].school) return spawnSchool();   // v140
  if (leap) return spawnLeapWave();
  if (P.MODES[mode].ranch && spawnRanchSpecial()) return;
  if (ice) return spawnIceWave();
  if (P.MODES[mode].slalom) return spawnSlalomWave();
  if (P.MODES[mode].gev && !duelNoPlan() && runPlan?.events.length && course >= runPlan.events[0].at) { const ev = runPlan.events.shift(); if (spawnEvent(ev.kind)) { checkFlash(); return; } }
  if (!P.MODES[mode].gev && !duelNoPlan() && planWave()) { checkFlash(); return; }
  checkFlash();
  { const rr = routeAt(course, roadTime * 19.5);   // v85 · in salita con la trazione si pensa solo al gas: niente ostacoli, solo birre
    if (feat('traction') && (rr.climb > .3 || rr.grade > .04) && !leap) { const l = Math.floor(rng() * 3); for (let i = 0; i < 3; i++) objects.push({ l, z: -.08 * i, type: 'coin', hit: false }); wave++; return; } }
  if (P.MODES[mode].wild && wave > 1 && spawnWildSpecial(routeAt(course, roadTime * 19.5).id)) return;
  if (desert && wave > 1 && spawnDesertSpecial()) return;
  const r = routeAt(course, roadTime * 19.5), section = r.id, diff = P.MODES[mode].difficulty;
  const add = (l, z, type, extra = {}) => objects.push({ l, z, type, hit: false, ...extra });
  const md = P.MODES[mode];
  const obs = () => pick(md.obs?.[section] || SECTION_OBS[section]);
  const zSpeed = (1 + diff * .35 + elapsed / 100) * speedNow * 19.5 / 55;

  // Mulattiera: frana! Un sasso rotola giù dalla parete e attraversa le corsie.
  if (section === 3 && !md.desert && wave > 1 && wave - lastSpecial > 2 && rng() < .3 + diff * .07) {
    lastSpecial = wave;
    const lEnd = Math.floor(rng() * 3), k = 3.2 / .83;
    add(lEnd - (.91 - .08) * k, .08, 'rollRock', { roll: true, lEnd, k });
    const beerLane = (lEnd + 1 + Math.floor(rng() * 2)) % 3;
    add(beerLane, .02, 'coin'); add(beerLane, -.08, 'coin');
    toast('FRANA! OCCHIO AI SASSI', 'red');
    prevSafe = beerLane; wave++;
    return;
  }

  // Rampa: sulla linea buona, con una fila di birre al volo. Le altre corsie sono chiuse.
  if (!md.ranch && section !== 3 && wave > 3 && wave - lastBigLog > 2 && rng() < .13) {
    lastBigLog = wave;
    const l = prevSafe;
    add(l, .08, 'ramp');
    for (let k = 1; k <= 5; k++) {
      const dz = k * .055, dt = dz / zSpeed, ph = Math.min(1, dt / 1.45);
      add(l, .08 - dz, 'coin', { air: true, lift: Math.max(.6, Math.sin(ph * Math.PI) * 3.0 + .1) });
    }
    for (let o = 0; o < 3; o++) if (o !== l) add(o, -.06, obs());
    wave++;
    return;
  }

  // Tronco di traverso: si passa solo saltando, con birre al volo come premio.
  if (!md.ranch && !md.desert && (section === 0 || section === 2) && wave > 2 && wave - lastBigLog > 3 && rng() < .2 + diff * .04) {
    lastBigLog = wave;
    add(1, .08, 'bigLog');
    for (let k = -2; k <= 2; k++) {
      const dz = k * .05, dt = dz / zSpeed;
      const lift = 2.05 * Math.max(0, Math.cos(dt / JUMP_DURATION * Math.PI)) + .1;
      add(prevSafe, .08 - dz, 'coin', { air: true, lift: Math.max(.35, lift) });
    }
    wave++;
    return;
  }

  // Chicane: due file sfalsate, la linea buona si sposta di una corsia a metà ondata. In mulattiera è più frequente.
  if (section !== 1 && wave > (section === 3 ? 1 : 5) && rng() < (section === 3 ? .34 : .16) + diff * .05) {
    const s1 = prevSafe, s2 = s1 === 1 ? (rng() < .5 ? 0 : 2) : 1;
    for (let l = 0; l < 3; l++) if (l !== s1) add(l, .08, obs());
    add(s1, -.14, obs());
    if (rng() < .3 + diff * .2 + (section === 3 ? .25 : 0)) add(3 - s1 - s2, -.14, obs());
    add(s1, .08, 'coin'); add(s1, -.02, 'coin'); add(s2, -.14, 'coin'); add(s2, -.24, 'coin');
    prevSafe = s2; wave++;
    return;
  }

  let safe;
  if (section === 3) {
    // Mulattiera: la linea buona cambia sempre, ma resta raggiungibile.
    safe = prevSafe === 1 ? (rng() < .5 ? 0 : 2) : 1;
  } else {
    safe = Math.floor(rng() * 3);
    if (safe === prevSafe && rng() < .5) safe = (safe + 1 + Math.floor(rng() * 2)) % 3;
  }
  prevSafe = safe;
  const other = (safe + 1 + Math.floor(rng() * 2)) % 3, third = 3 - safe - other;

  // Birre sulla linea buona; in mezzo a volte un bonus (casco, vino, grappa).
  // A volte l'ultima è una bottiglia d'acqua: da saltare o schivare.
  const waterChance = md.ranch ? 0 : wave > 2 ? .1 + diff * .03 + (section === 3 ? .1 : 0) : 0;
  for (let i = 0; i < 3; i++) {
    let type = 'coin';
    if (i === 1 && wave > 3) {
      const roll = rng();
      if (lives < 3 && roll < .06) type = 'helmet';
      else if (roll > .94) type = 'wine';
      else if (roll > (has('grappino') ? .82 : .9)) type = 'grappa';
    }
    if (i === 2 && rng() < waterChance) type = 'water';
    add(safe, .08 - i * .10, type);
  }

  const thirdChance = .4 + diff * .17 + (md.dense || 0);
  add(other, .08, obs());
  if (section === 3) {
    add(third, .08, obs());
    if (rng() < .35 + diff * .1) add(other, -.12, obs()); // seconda fila sfalsata
  } else if (rng() < thirdChance + (section === 1 ? .2 : 0)) add(third, .08, obs());
  if (!md.ranch && section !== 3 && rng() < .06) add(third, -.05, 'water'); // acqua "trappola" su un'altra corsia
  // v91 · di notte un lampo illumina la fila nuova appena compare in fondo (al massimo uno ogni 2 s)
  if (weather.night > .5 && !weather.lamp && elapsed - lastWaveFlash > 2) { lastWaveFlash = elapsed; weather.flash = Math.max(weather.flash, .8); nextFlash = Math.max(nextFlash, 3); setTimeout(() => A.sfx.thunder?.(), 350 + Math.random() * 500); }
  wave++;
}

// ---------- v59 · Il taglio di Angelo: rincorsa, trampolino, salto nel vuoto ----------
function spawnLeapWave() {
  // v64 · partenza, discesa a tutta sulle frecce di spinta, poi il burrone (niente rampa: finisce la montagna)
  const add = (l, z, type, extra = {}) => objects.push({ l, z, type, hit: false, ...extra });
  if (leapState === 0 && course > 9) {
    leapState = 1; add(1, .08, 'bigRamp');
    canyonX0 = roadTime * 19.5 + (.91 - .08) * 55;
    canyonLen = 400;   // finché non stacchi il burrone non finisce
    for (let k = 1; k <= 3; k++) add(1, .08 + k * .08, 'speedpad');
    toast(charge >= 100 && turbo <= 0 ? '🏔 IL BURRONE! TURBO ADESSO · IN VOLO TIENI IMPENNA PER LA MOTO DRITTA' : '🏔 ARRIVA IL BURRONE · IN VOLO TIENI IMPENNA PER TENERE DRITTA LA MOTO', 'gold'); if (charge >= 100 && turbo <= 0) bigCall('TURBO ADESSO!'); wave++; return;
  }
  if (leapState >= 1) return;
  const l = wave < 2 ? 1 : Math.max(0, Math.min(2, prevSafe + (rng() < .5 ? -1 : 1)));
  prevSafe = l;
  add(l, .08, 'speedpad');
  const o = (l + 1 + Math.floor(rng() * 2)) % 3;
  add(o, .02, 'coin'); add(o, -.06, 'coin');
  if (wave > 2 && rng() < .18) add(o, -.14, 'grappa');
  wave++;
}
function leapTakeoff() {
  const perfect = elapsed - lastHopAt < .5;
  leapPerfect = perfect; leapTurbo = turbo > 0;
  leapStartKmh = Math.max(20, kmh * (leapTurbo ? .8 : 1));   // v86 · il turbo allunga il salto, ma senza raddoppiarlo
  const k = Math.max(0, Math.min(1.6, (leapStartKmh - 35) / 50)) * (perfect ? 1.12 : 1) * (leapTurbo ? 1.1 : 1);   // v86 · stacco col turbo acceso
  const v = Math.max(8, leapZRate * 55) * .42;   // unità di mondo al secondo in volo (scorrimento rallentato)
  leapV = v;   // v87 · in volo il mondo scorre a velocità fissa: si arriva sempre dove previsto, anche se il turbo finisce a metà volo
  jumpDur = Math.max(2.2 + k * 2.2, 30 / v);
  jumpH = 3.5 + k * 5.5; jump = jumpDur; scrubbed = 0;
  // v86 · burrone di larghezza fissa: chi salta di più atterra più in là sul pendio, oltre i cartelli dei metri
  const Dw = v * jumpDur, mPerU = (leapStartKmh / 3.6) / v;
  canyonLand = Dw; canyonLen = Math.max(14, Math.min(Dw - 8, 24));
  if (wheelie) endWheelie(false);
  leapState = 2; leapStartT = elapsed; leapPitch = .1; leapW = 0;
  objects = objects.filter(o => o.type === 'bigRamp');
  // campo di pietroni dove atterri: due corsie piene, una libera col bersaglio verde. Si sceglie sterzando in volo.
  leapFree = Math.floor(rng() * 3);
  const zLand = .91 - v / 55 * jumpDur;
  for (let r = -3; r <= 3; r++) {
    const z = zLand + r * .04;
    for (let l = 0; l < 3; l++) if (l !== leapFree) objects.push({ l, z: z + (rng() - .5) * .015, type: 'boulder', hit: false });   // v69 · due corsie piene di pietroni, la terza libera fino in fondo
  }
  objects.push({ l: leapFree, z: zLand, type: 'landpad', hit: false });
  // cartelli dei metri lungo il pendio d'arrivo (ogni 5 m), più quello del tuo record
  const rec = Math.floor(Math.max(0, (P.bestFor(mode) || 0) - 7) / 100);
  let side = 0;
  for (let d = Math.ceil((canyonLen + 2) * mPerU / 5) * 5; d <= (Dw + 18) * mPerU && side < 40; d += 5) objects.push({ l: side++ % 2 ? 3.1 : -1.1, z: .91 - d / mPerU / 55, type: 'mboard', m: d, hit: false });
  if (rec > 0 && rec / mPerU > canyonLen) objects.push({ l: -1.6, z: .91 - rec / mPerU / 55, type: 'mboard', m: rec, rec: true, hit: false });
  A.sfx.jump(); A.sfx.turbo(); shake = .6; flash('gold');
  bigCall(leapTurbo ? 'STACCO COL TURBO!' : perfect ? 'STACCO PERFETTO!' : 'NEL VUOTO!');
  setTimeout(() => { if (leapState === 2) tutSay(`${icon('wheelie')} TIENI PREMUTO <b>IMPENNA</b> PER TENERE DRITTA LA MOTO`, true); }, 700);   // v114.2 · istruzione grande al centro per tutto il volo
  setTimeout(() => { if (leapState === 2) toast('TIENI PREMUTO IMPENNA = MUSO SU · MOLLA = MUSO GIÙ · LANCETTA NEL VERDE E STERZA SUL BERSAGLIO', 'gold'); }, 400);
}
function leapStep(dt) {
  if (leapState < 2) leapMul = Math.max(1, Math.min(1.75, leapMul + dt * (turbo > 0 ? .08 : gas ? .04 : -.02)));   // v86 · col turbo la rincorsa sale di più   // la discesa spinge, col gas di più
  if (leapState === 2 && jump > 0) {
    // v64 · assetto semplice: col gas (o impenna) il muso sale, mollando scende piano. Verde = |muso| < 0,5
    const noseUp = gas || wheelieHeld;
    leapPitch = Math.max(-1.2, Math.min(1.2, leapPitch + (noseUp ? .5 : -.3) * dt));
    if (up.wings) leapPitch -= leapPitch * Math.min(1, dt * up.wings * .12);   // v96 · ali: si raddrizza da sola
    leapDist = (elapsed - leapStartT) * leapStartKmh / 3.6;
  }
  if (leapState === 2 && jump <= 0) {   // atterraggio
    $('coach').classList.remove('show', 'hold');
    leapState = 3; leapEndT = elapsed + 2.6;
    const m = Math.round(leapDist * 10) / 10, upright = Math.abs(leapPitch) < .5 + up.wings * .03, clear = Math.abs(px - leapFree) < .6 + up.wings * .06;
    if (upright && clear && crash <= 0) {
      leapBest = m; run.leap = m;
      reward(Math.round(m * 120) + (leapPerfect ? 1500 : 0), `IN PIEDI! ${m.toFixed(1).replace('.', ',')} m`, 'perfect');
      shake = Math.min(1.4, .45 + m / 70); A.sfx.land(); mud(Math.min(.8, .2 + m / 150)); if (navigator.vibrate) try { buzz(Math.min(120, 30 + m)); } catch {}   // v86 · più lungo il volo, più botta all'atterraggio
      bigCall(`${m.toFixed(1).replace('.', ',')} METRI!`); A.sfx.perfect(); flash('gold');
    } else {
      run.leap = 0;
      if (crash <= 0) { lives--; run.hits++; crash = 1; stun = .9; shake = 1; A.sfx.hit(); flash('hit'); mistake(); fallT = .001; run.fallLine = 'ATTERRAGGIO DI FACCIA!'; }   // v120 · anche nel salto sbagliato la caduta è vera
      bigCall(!clear ? 'SUI PIETRONI!' : leapPitch > 0 ? 'DI CODA!' : 'DI MUSO!');
      toast(!clear ? 'SALTO NULLO: ATTERRA SUL BERSAGLIO VERDE' : 'SALTO NULLO: LANCETTA NEL VERDE QUANDO TOCCHI', 'red');
      if (lives <= 0) { hud(); finish(false); return; }
    }
  }
  if (leapState === 3 && elapsed >= leapEndT) { leapState = 4; finish(leapBest > 0); }
}

// ---------- v57 · Anti-GEV: la jeep delle Guardie Ecologiche Volontarie ----------
// Tiene il passo a bordo pista e lancia birilli, copertoni, cartelli e transenne sulla tua corsia.
// Col turbo o con la grappa la semini per qualche secondo; quando prendi una botta ti si avvicina.
function gevStep(dt, diff) {
  if (turbo > 0 || grappa > 0) gevLost = 2.5; else gevLost = Math.max(0, gevLost - dt);
  const tgt = gevLost > 0 ? 34 : crash > 0 ? -5 : -10 + Math.sin(elapsed * .6) * 3;
  gevZ += (tgt - gevZ) * Math.min(1, dt * (tgt > gevZ ? .8 : .55));
  if (gevLost > 0 && gevZ > 10 && !gevGone) { gevGone = true; reward(200, 'SEMINATE LE GEV!', 'trick', false); }
  if (gevZ < -4 && gevGone) { gevGone = false; toast('🚙 LE GEV SONO DI NUOVO QUI!', 'red'); A.sfx.whistle(); }
  gevArm = Math.max(0, gevArm - dt);
  gevThrow -= dt;
  if (gevThrow <= 0) {
    gevThrow = 1;
    if (gevZ < -6 && course > 2 && course < GAME_LENGTH * .95) { gevThrowNow(); gevThrow = Math.max(2.3, 3.6 - course * .012 - diff * .25) + rng() * 1.3; }
  }
  if (gevZ < -6 && elapsed - gevShout > 8 && rng() < dt * .5) { gevShout = elapsed; toast(pick(GEV_SHOUTS), 'gold'); A.sfx.whistle(); }
}
function gevThrowNow() {
  // v116 · lanci più giusti: mentre l'oggetto vola la pista scorre, quindi lo faccio cadere più avanti; tocca terra a ≈ 1,2 s da te (prima a ≈ 0,5 s)
  const target = Math.max(0, Math.min(2, Math.round(px))), zT = Math.max(-.45, .2 - travelRate * .9 / 55), zJ = .91 + gevZ / 55;
  // mai tutte e tre le corsie chiuse: se serve, la fila che c'era su un'altra corsia sparisce e restano le birre
  const hard = objects.filter(o => !GEV_SOFT.has(o.type) && Math.abs(o.z - zT) < .12);
  const blocked = new Set(hard.map(o => Math.round(o.lT ?? o.l))); blocked.add(target);
  if (blocked.size >= 3) {
    const free = [0, 1, 2].filter(l => l !== target)[Math.floor(rng() * 2)];
    objects = objects.filter(o => !(hard.includes(o) && Math.round(o.lT ?? o.l) === free));
    objects.push({ l: free, z: zT, type: 'coin', hit: false });
  }
  const type = pick(['cone', 'cone', 'tyre', 'tyre', 'sign', 'barrier']);
  const thrown = { l: 1 + gevSide * GEV_OFF, z: zJ, type, hit: false, fly: .9, flyT: .9, l0: 1 + gevSide * GEV_OFF, lT: target, z0: zJ, zT, lift: 1.5 };
  objects.push(thrown, { l: target, z: zT, type: 'gevmark', hit: false, of: thrown });   // v89 · cerchio rosso a terra dove cadrà l'oggetto
  gevArm = .6; run.gevThrows = (run.gevThrows || 0) + 1;
  toast({ cone: '⚠ BIRILLO IN ARRIVO!', tyre: '⚠ TI TIRANO UN COPERTONE!', sign: '⚠ CARTELLO DI DIVIETO IN PISTA!', barrier: '⚠ TRANSENNA IN ARRIVO!' }[type], 'red');
}
function gevVerbale() {
  const n = String(1000 + Math.floor(Math.random() * 9000));
  return `<div class="verbale"><div class="vtop"><b>VERBALE N. EDT/${n}</b><span>GUARDIE ECOLOGICHE VOLONTARIE</span></div>
    <div class="vrow"><small>TRASGRESSORE</small><b>${profile.rider}</b></div>
    <div class="vrow"><small>VIOLAZIONE</small><b>Fuoristrada con eccesso di divertimento${run.caps ? ` e trasporto di ${run.caps} birre` : ''}</b></div>
    <div class="vrow"><small>SANZIONE</small><b>${gevMulte ? `${gevMulte} ${gevMulte > 1 ? 'multe' : 'multa'}: +${gevMulte * 10} secondi sul tempo${gevFine ? ` e ${gevFine} 🍺 ${gevFine > 1 ? 'sequestrate' : 'sequestrata'}` : ''}` : gevFine ? gevFine + ' 🍺 sequestrate' : 'nessuna birra da sequestrare (che tristezza)'}</b></div>
    <i class="vfirma">Firma della GEV: illeggibile</i></div>`;
}

// ---------- v41 · Avversari, scorciatoie, meteo ----------
const RIVAL_LIVERIES = [
  { plastic: '#ff6a13', accent: '#1d2b52', jersey: '#ff7a1f', pants: '#1d2b52', helmet: '#ff7a1f' },
  { plastic: '#1d5fd1', accent: '#f2f2ee', jersey: '#1d5fd1', pants: '#f2f2ee', helmet: '#f2f2ee' },
  { plastic: '#2f9e44', accent: '#efe9d4', jersey: '#2f9e44', pants: '#202a20', helmet: '#efe9d4' },
  { plastic: '#d01f2a', accent: '#f4f4f0', jersey: '#f4f4f0', pants: '#d01f2a', helmet: '#d01f2a' },
  { plastic: '#f2f2ee', accent: '#6c2bd9', jersey: '#6c2bd9', pants: '#1c1c1c', helmet: '#f2f2ee' },
];
function setupRace() {
  // Tre compagni di giro: uno parte dietro (e ti passerà con un bel "Suuuka!"), due davanti.
  const others = RIDERS.filter(r => r !== profile.rider).sort(() => rng() - .5).slice(0, 3);
  const chC = champRun && P.champ();   // v130 · al campionato sempre gli stessi tre
  if (chC) { const fx = chC.rivals.filter(n => n !== profile.rider); others.splice(0, 3, ...fx, ...others.filter(n => !fx.includes(n))); others.length = 3; }
  else if (P.MODES[mode].fest) { const fx = ['Mirco', 'Il Gabbah'].filter(n => n !== profile.rider); const rest = RIDERS.filter(n => n !== profile.rider && !fx.includes(n)).sort(() => rng() - .5); others.splice(0, 3, ...fx, ...rest); others.length = 3; }   // v132 · alla Fest ci sono sempre i festeggiati
  // v107.4 · derby del giorno: i due piloti del derby sono sempre tra i compagni (senza toccare il caso, così la sfida del giorno resta uguale per tutti)
  const dz = P.MODES[mode].leap || duel?.racing || chC || P.MODES[mode].fest ? [] : derbyPair().filter(n => n !== profile.rider);
  dz.forEach((n, k) => { const j = others.indexOf(n); if (j >= 0) others.splice(j, 1); others.splice(1 + k, 0, n); });
  others.length = 3;
  const starts = [-7, 26, 58], lvSoft = P.levelInfo().level <= 2 ? .955 : P.levelInfo().level <= 4 ? .98 : 1, skills = [1.09, 1.04, .99].map(k => k * lvSoft);   // v81 · ai primi livelli i compagni vanno un filo più piano   // v48 · un filo più forti (salite più dure anche per loro)
  rivals = P.MODES[mode].leap || P.MODES[mode].school ? [] : others.map((name, i) => ({ name, gap: starts[i], lane: [2, 0, 2][i], lx: [2, 0, 2][i], skill: skills[i] + (rng() - .5) * .05, ahead: starts[i] > 0, laneT: 2 + rng() * 3, livery: RIVAL_LIVERIES[(i + Math.floor(rng() * 5)) % 5], number: RIDERS.indexOf(name) + 1, lean: 0 }));
  for (const r of rivals) if (dz.includes(r.name)) r.derby = true;
  for (const r of rivals) if (r.name === 'Maggie') r.livery = { plastic: '#f3a6c6', accent: '#5a3426', jersey: '#f4f1ec', pants: '#6b4030', helmet: '#f3a6c6' };   // v107.5 · Maggie con la sua tuta bianca, marrone e rosa
  { const ch = champRival(); for (const r of rivals) if (r.name === ch) { r.champ = true; r.livery = { ...r.livery, helmet: '#e3b021' }; } }
  if (P.MODES[mode].fest) for (const r of rivals) { const sv = P.LIVERIES.find(l => l.id === (r.name === 'Mirco' ? 'supermirco' : r.name === 'Il Gabbah' ? 'supergabbah' : '')); if (sv) r.livery = { ...r.livery, ...sv }; }   // v132 · alla Fest i festeggiati corrono vestiti da supereroi
  if (P.MODES[mode].wigs) rivals.forEach((r, i) => { r.wig = ['#ff4fc0', '#3fd0ff', '#ff8fd0'][i % 3]; r.livery = { ...r.livery, jersey: ['#e8217a', '#2f9fe0', '#f5a9c8'][i % 3] }; });   // v132 · Leventino Girls
  xgAt = mode === 17 ? [16 + rng() * 10, 36 + rng() * 10] : [];
  if (mode === 17) for (const r of rivals) { r.santa = 1; r.livery = { ...r.livery, jersey: '#d21f2a', pants: '#d21f2a', helmet: r.champ ? '#e3b021' : '#f6f4ee' }; }   // v127 · alla Christmas Madness sono tutti Babbi Natale   // v107.3 · il pilota del campione della settimana corre col casco d'oro
  coachStep = 0; tutDoneAt = -99; tut = null; tutPulse(null); coachOn = P.MODES[mode].school ? false : ice ? !P.profile.iceTutorial52 : !P.profile.tutorialDone; schoolStep = 0; sch = null; $('lesson')?.classList.remove('show'); $('coach')?.classList.remove('show');
  lastSuka = -99; shortcutsDone = 0; nextShortcut = 14 + rng() * 8; shownPos = '';
  // Meteo: un cambio a metà giro (pioggia, nebbia o tramonto), diverso a ogni gara; la Sfida del giorno è uguale per tutti.
  const kinds = ['rain', 'fog', 'dusk'], k = kinds[Math.floor(rng() * 3)];
  const at = 14 + rng() * 14;
  weatherPlan = [{ kind: k, from: at, to: at + 16 + rng() * 8 }];
  if (mode === 5) weatherPlan.push({ kind: 'rain', from: 6, to: 22 });        // il pantano: piove sempre un po'
  if (mode === 2 || mode === 8) weatherPlan.push({ kind: 'dusk', from: 30, to: 999 }); // Angelo e Morte: arriva il buio
  if (P.MODES[mode].rainy) weatherPlan = [{ kind: 'rain', from: 0, to: 999 }, { kind: 'fog', from: 20 + rng() * 15, to: 45 + rng() * 10 }];
  if (rule('rain')) weatherPlan = [{ kind: 'rain', from: 0, to: 999 }];
  if (rule('fog')) weatherPlan = [{ kind: 'fog', from: 0, to: 999 }];
  if (feat('night')) weatherPlan.push({ kind: 'night', from: 0, to: 999 });
  if (mode === 17) weatherPlan = [{ kind: 'dusk', from: 24 + rng() * 10, to: 999 }];
  if (P.MODES[mode].fest) weatherPlan = [{ kind: 'dusk', from: 18 + rng() * 10, to: 999 }];
  if (P.MODES[mode].look === 'viet') weatherPlan = [{ kind: 'rain', from: 0, to: 999 }];   // v134 · Vietnam: diluvio sì, nebbia no (se no le risaie non si vedono)   // v132 · la Fest finisce col buio e le lucine   // v127 · Christmas Madness: niente pioggia, scende la sera   // v84 · MotoFogna (e la notturna del giorno)
  // v97 · ora e meteo diversi a ogni giro: tramonto o nebbia del mattino a caso, così lo stesso percorso cambia faccia
  timeOfDay = '';
  if (!P.MODES[mode].ice && !P.MODES[mode].leap && !feat('night') && !P.MODES[mode].rainy && mode !== 3 && !weatherPlan.length) {
    const r = rng();
    if (r < .22) { weatherPlan.push({ kind: 'dusk', from: 0, to: 999 }); timeOfDay = '🌅 GIRO AL TRAMONTO'; }
    else if (r < .38) { weatherPlan.push({ kind: 'fog', from: 0, to: 12 + rng() * 10 }); timeOfDay = '🌫 NEBBIA DEL MATTINO'; }
  }
  if (rule('noturbo')) rivals.forEach(r => r.skill *= .96);
  if (ice) {
    // sul ghiaccio niente pioggia: al massimo nebbia o il sole che cala dietro al lago
    weatherPlan = [{ kind: rng() < .5 ? 'fog' : 'dusk', from: at, to: at + 18 }];
    const targets = [23000, 18400, 14200];   // v88 · curvoni a U: si derapa di più, anche i compagni   // v50 · guida libera: ≈ 9.000 · 6.800 · 4.800 punti a fine gara
    rivals.forEach((r, i) => { r.drift = 0; r.dTarget = targets[i] * (.92 + rng() * .16); r.driftAhead = false; r.slip = 3 + rng() * 6; });
  }
  runPlan = makeRunPlan();
  weather = { rain: 0, fog: 0, dusk: 0, night: 0, flash: 0, lamp: feat('frontali') ? 1 : 0 }; weatherSaid = ''; nextFlash = 4 + rng() * 4;
  for (const w of weatherPlan) if (w.from === 0 && w.kind !== 'dusk') weather[w.kind] = 1;   // v84 · meteo da inizio gara: già pieno al via
}
function rivalSay(r) {
  if (elapsed - lastSuka < 3.5) return;
  lastSuka = elapsed;
  const key = RIDER_VOICE[r.name];
  A.sayRival(key ? key + '_suka' : 'suka');
}
// v149 · cadute dei compagni: battuta col nome, come in gruppo
const RIVAL_FALL_LINES = {
  Mirco: ['MIRCO A TERRA: «CAMPA GIÙ!»', 'MIRCO CADE: DOMANI È IN MUTUA', 'MIRCO STESO: «IO LO DICEVO DI CAMPARE GIÙ»'],
  Purcello: ['PURCELLO A TERRA: STAVOLTA NESSUNO LO INGROPPA', 'PURCELLO NEL FANGO: CHI LO AIUTA?'],
  Costa: ['COSTA SCIVOLA COME UN PESCE', 'COSTA A TERRA: HA VISTO UNA TROTA'],
  Angelo: ['ANGELO HA TROVATO UN ALTRO PIETRONE'],
  Svetlana: ['SVETLANA A TERRA: TUTTI A SOCCORRERLA'],
};
const FALL_ANY = ['{n} È A TERRA!', '{n} STESO NEL FANGO!', '{n}: «TRANQUILLI, È UN GIRO EASY»', '{n} BACIA LO STERRATO!', '{n} GIÙ! VAI CHE LO PASSI'];
function rivalFall(r) { const L = RIVAL_FALL_LINES[r.name]; pop((L && rng() < .7 ? rpick(L) : rpick(FALL_ANY).replace('{n}', r.name.toUpperCase())), 'white'); }
function updateRivals(dt, travelStep, route, diff) {
  const base = (1 + diff * .35 + elapsed / 100) * 19.5;
  for (const r of rivals) {
    if (r.duel) continue;   // v68 · l'avversario dal vivo si muove da solo
    // ritmo del compagno: segue la pendenza come te (sempre col gas aperto), con un "elastico" per restare in gara
    const rr = routeAt(course, (roadTime * 19.5) + r.gap);
    let pace = paceFor(rr, true, 0, 0) * r.skill * (1 - rr.rough * .06);
    if (r.gap > 70) pace *= .85; else if (r.gap > 40) pace *= .92; else if (r.gap < -30) pace *= 1.25;   // v107 · se ti staccano troppo rallentano prima: resti in gara
    // v45 · anche i compagni danno gas: ogni tanto uno scatto di turbo
    r.turboT = (r.turboT ?? 6 + rng() * 10) - dt;
    if (r.turboT < 0) { pace *= 1.3; if (r.turboT < -2.5) r.turboT = 8 + rng() * 10; }
    if (elapsed < 2.5) pace *= .9 + elapsed * .04;
    // v149 · avversari più vivi: ogni tanto cadono (di più su sassi e fango), si rialzano e ripartono
    if (r.down > 0) { r.down = Math.max(0, r.down - dt / 1.9); pace *= r.down > .3 ? 0 : .55; }
    else if (!ice && !leap && !tut && state === 'playing' && elapsed > 6 && r.gap > -30 && r.gap < 50 && (r.fallCD = (r.fallCD ?? 12 + rng() * 22) - dt) < 0) {
      r.fallCD = 20 + rng() * 32;
      if (rng() < .3 + rr.rough * .35 + (rr.wet || 0) * .25) { r.down = 1; r.downSide = rng() < .5 ? -1 : 1; if (r.gap > -14 && r.gap < 40) rivalFall(r); }
    }
    const prev = r.gap;
    if (tut && tut.r !== r) { r.gap += 0; continue; }   // v107.2 · durante il giro guidato i compagni ti aspettano
    r.gap += (dt * base * pace) - travelStep;
    // cambi di corsia: mai addosso al giocatore quando lo affianca
    r.laneT -= dt;
    if (r.laneT <= 0) { r.laneT = 2.5 + rng() * 4; r.lane = Math.floor(rng() * 3); }
    if (Math.abs(r.gap) < 4 && r.lane === lane) r.lane = lane === 1 ? (rng() < .5 ? 0 : 2) : 1;
    // v149 · se gli stai dietro, ogni tanto ti chiude la traiettoria (ma tu puoi sfruttare la scia)
    if (!ice && !r.down && !r.blocked && r.gap > 4.5 && r.gap < 10 && Math.abs(r.lx - px) > .6 && jump <= 0 && state === 'playing' && rng() < dt * .4) { r.lane = Math.max(0, Math.min(2, Math.round(px))); r.laneT = 2.4; r.blocked = 1; pop(r.name.toUpperCase() + ' TI CHIUDE LA TRAIETTORIA!', 'small'); }
    const before = r.lx; r.lx += (r.lane - r.lx) * Math.min(1, dt * 2.6); r.lean = (r.lx - before) / Math.max(dt, .001);
    if (ice) {
      // punti derapata dei compagni: più nelle curve, ogni tanto ne buttano via una
      const bendR = Math.abs(iceBend((roadTime * 19.5) + r.gap));
      r.drift += dt * r.dTarget / (P.MODES[mode].limit * .82 * 1.16) * (.4 + bendR * 1.2) * (.85 + Math.sin(elapsed * .7 + r.number) * .15);
      r.slip -= dt; if (r.slip <= 0) { r.slip = 5 + rng() * 8; r.drift = Math.max(0, r.drift - 150 - rng() * 200); }
      const ahead = r.drift > driftScore;
      if (ahead && !r.driftAhead && elapsed > 3) { pop(r.name.toUpperCase() + (r.name === 'Maggie' ? ': CHE CAPRA! PIÙ TRAVERSO DI TE' : ': SUUUKA! PIÙ TRAVERSO DI TE'), 'white'); rivalSay(r); }
      else if (!ahead && r.driftAhead) { pop('PIÙ DERAPATE DI ' + r.name.toUpperCase() + '!', 'gold'); A.sfx.near(); run.passes = (run.passes || 0) + 1; }
      r.driftAhead = ahead;
      continue;
    }
    // sorpassi
    if (prev < 0 && r.gap >= 0) { // ti passa lui
      pop(r.name.toUpperCase() + (r.name === 'Maggie' ? ': CHE CAPRA!' : ': SUUUKA!'), 'white'); rivalSay(r); if (r.name !== 'Maggie') suuka();
      if (r.champ && !r.champSaid1) { r.champSaid1 = 1; setTimeout(() => toast('👑 ' + rpick(CHAMP_PASS_ME).replace('{n}', r.name.toUpperCase()), 'gold'), 900); }
    } else if (prev > 0 && r.gap <= 0) { // lo passi tu
      if (!r.champ && !r.patchSaid && r.name !== 'Maggie' && Math.random() < .45) { r.patchSaid = 1; setTimeout(() => { if (state === 'playing') toast('🤧 ' + rpick(PATCH_LINES).replace('{n}', r.name.toUpperCase()), 'white'); }, 900); }   // v162 · il compagno superato ti accusa
      if (r.champ && !r.champSaid2) { r.champSaid2 = 1; run.champPass = 1; setTimeout(() => toast('👑 ' + rpick(CHAMP_PASSED).replace('{n}', r.name.toUpperCase()), 'green'), 700); }
      if (volata && state === 'playing') { score += 300; run.volataPass = (run.volataPass || 0) + 1; setTimeout(() => { if (state === 'playing') bigCall('SORPASSO IN VOLATA!'); }, 250); }   // v130
      const sc = elapsed - lastDraftAt < 1.2, scv = has('slip') ? 600 : 400; score += sc ? scv : 250; run.passes = (run.passes || 0) + 1; if (sc) run.draftPasses = (run.draftPasses || 0) + 1; pop(sc ? '⚡ SORPASSO IN SCIA SU ' + r.name.toUpperCase() + ' +' + scv : 'SORPASSO SU ' + r.name.toUpperCase() + ' +250', 'gold'); markHighlight(sc ? 'SORPASSO IN SCIA SU ' + r.name.toUpperCase() : 'SORPASSO SU ' + r.name.toUpperCase(), sc ? 1300 : 800); A.sfx.near(); if (sc) buzz([10, 30, 10]);
    }
  }
}
function setupGroupGhost() {
  gGhost = null; gGhostPassed = false;
  if (ice || P.MODES[mode].random === 'run' || P.MODES[mode].leap) return;
  const bl = C.cached()?.boards?.[mode] || [], ob = C.cachedGroup(C.myGrp() === 'edt' ? 'pub' : 'edt')?.boards?.[mode] || [];
  const want = ghostWant && ghostWant.m === mode ? [...bl, ...ob].find(e => e.g && e.g.length > 8 && e.n.toLowerCase() === ghostWant.n.toLowerCase()) : null;   // v106.5 · sfida da link
  const top = want || bl.find(e => e.g && e.g.length > 8);
  if (!top) return;
  const pts = C.decodeGhost(top.g); if (pts.length < 5) return;
  gGhost = { name: top.n, pts, rider: top.r, time: top.bt || top.t || 0, entry: { name: '👻 ' + top.n.toUpperCase(), ghost: true, gap: 0, lane: 1, lx: 1, lean: 0, number: Math.max(1, RIDERS.indexOf(top.r) + 1), livery: { plastic: '#f2c230', accent: '#ffffff', jersey: '#f2c230', pants: '#202020', helmet: '#ffffff' } } };
  if (gGhost) gGhost.challenge = !!want;
}
function groupGhostCourse(t) {
  if (!gGhost) return null;
  const p = gGhost.pts, a = Math.floor(t);
  if (a >= p.length - 1) return p[p.length - 1];
  return p[a] + (p[a + 1] - p[a]) * (t - a);
}
function updateGroupGhost() {
  if (!gGhost) return;
  const gc = groupGhostCourse(elapsed), e = gGhost.entry;
  const before = e.lx;
  e.gap = (gc - course) / GAME_LENGTH * courseLength(P.MODES[mode].difficulty) * 19.5;
  e.lx = 1 + Math.sin(elapsed * .3 + 1) * .7; e.lean = (e.lx - before) * 60;
  // v97 · distacco in secondi dal fantasma: quando lui era nel punto dove sei tu adesso
  { const p = gGhost.pts; let a = 0; while (a < p.length - 1 && p[a + 1] < course) a++;
    const tg = a >= p.length - 1 ? p.length - 1 : a + Math.max(0, Math.min(1, (course - p[a]) / Math.max(.001, p[a + 1] - p[a])));
    const gap = elapsed - tg, ch = $('ghostchip');
    if (elapsed > 1.5) { ch.hidden = false; ch.className = 'ghostchip ' + (gap > 0 ? 'behind' : 'ahead'); ch.innerHTML = `👻 ${gGhost.name.toUpperCase()}<b>${gap > 0 ? '+' : '−'}${Math.abs(gap).toFixed(1).replace('.', ',')} s</b>`; } }
  if (!gGhostPassed && elapsed > 3 && course > gc + .3) { gGhostPassed = true; pop('👻 HAI PASSATO IL FANTASMA ' + (/^il /i.test(gGhost.name) ? 'DEL ' + gGhost.name.slice(3) : 'DI ' + gGhost.name).toUpperCase() + '!', 'gold'); A.sfx.near(); }
  if (gGhostPassed && course < gc - 1.5) { gGhostPassed = false; pop('👻 ' + gGhost.name.toUpperCase() + ' TI HA RIPRESO', 'small'); }
  $('gghost').hidden = false; $('gghost').style.left = Math.min(100, gc / GAME_LENGTH * 100) + '%'; $('gghost').title = 'Fantasma di ' + gGhost.name + ' (1° nel gruppo)';
}
function racePos() { return ice ? 1 + rivals.filter(r => r.drift > driftScore).length : 1 + rivals.filter(r => r.gap > 0).length; }

// ---------- v46 · Derapate sul ghiaccio ----------
const DRIFT_NAMES = [[1600, 'TRAVERSO LEGGENDARIO'], [900, 'DERAPATONA'], [420, 'BEL TRAVERSO'], [0, 'DERAPATINA']];
function endDrift(ok) {
  if (driftT <= 0) return;
  const t = driftT, avg = driftSum / Math.max(.001, driftT);
  let pts = driftPend;
  const mp = driftMP; driftMP = 0;
  driftT = driftSum = driftPend = 0; driftGap = 0;
  if (ok) { driftM += mp; run.driftM = driftM; }
  if (!ok) { if (pts > 60) { pop('DERAPATA BUTTATA! −' + Math.round(pts), 'small'); } driftChain = 0; return; }
  if (t < .35 || pts < 25) return;
  let tag = '';
  if (avg >= .3 && avg <= .62) { pts *= 1.3; tag = ' PULITA'; }       // angolo giusto: la derapata "bella"
  else if (avg > .72) { pts *= .85; tag = ' (TROPPO DI TRAVERSO)'; }
  pts = Math.round(pts * (1 + (bs.points || 0)));
  driftScore += pts; score += pts; driftCount++; driftBest = Math.max(driftBest, pts);
  run.drifts = driftCount; run.driftBest = driftBest;
  driftChain = Math.min(8, driftChain + 1);
  if (turbo <= 0) charge = Math.min(100, charge + Math.min(30, pts / 40) * (1 + (bs.turbo || 0)));
  const name = DRIFT_NAMES.find(([v]) => pts >= v)[1];
  pop(name + tag + ' +' + pts.toLocaleString('it-IT'), pts >= 900 ? 'gold' : 'blue');
  fxKind = 'trick'; fxSerial++;
  if (pts >= 1600) { cheer('MA CHE TRAVERSO!', false, true); flash('gold'); }
  if (driftChain === 4) toast('❄ CATENA DI DERAPATE ×1,6', 'blue');
  if (driftChain === 8) toast('❄ CATENA ×2,2 — RE DEL GHIACCIO!', 'gold');
}
const driftMult = () => (1 + Math.min(8, driftChain) * .15) * (has('drifter') ? 1.5 : 1);   // v59 · Miti re delle derapate
// v49 · derapata vera: il GAS si dosa. Tenendolo premuto la ruota dietro slitta sempre di più (angolo che cresce),
// lasciandolo l'angolo torna giù. Zona verde = punti pieni; troppo traverso → la moto scivola fuori e alla fine TESTACODA.
// v52 · derapata come sul ghiaccio vero: il GAS fa uscire il posteriore (muso verso l'interno della curva),
// lo STERZO gira il muso; per tenere la linea si dosa il gas e si controsterza. drift = angolo del muso rispetto alla pista.
function iceStep(dt) {
  const grip = Math.min(.8, bs.grip || 0);
  bendNow = iceBend(roadTime * 19.5);   // + = la curva spinge verso destra
  { const ahead = iceBend(roadTime * 19.5 + 40); if (Math.abs(ahead) > 1.45 && elapsed - (run.uCallAt ?? -99) > 6) { run.uCallAt = elapsed; bigCall('TORNANTE A ' + (ahead > 0 ? 'SINISTRA' : 'DESTRA') + '!'); toast('↩ CURVONE A U: ENTRA DI TRAVERSO E TIENI IL GAS', 'blue'); } }   // v88
  if (gas && jump <= 0 && crash <= 0) throttleSlip = Math.min(1, throttleSlip + dt * (.9 + (bs.drift || 0) * .3) * (turbo > 0 ? 1.6 : 1));   // v106.3 · col turbo traverso la ruota parte prima
  else throttleSlip = Math.max(0, throttleSlip - dt * (1.6 + grip * .8));
  let st = steerNow(); if (st) aimPx = null;
  else if (aimPx !== null) st = Math.max(-1, Math.min(1, (aimPx - px) * 1.3 - vx * .3));
  const yawT = Math.max(-1.1, Math.min(1.1, st * (.32 + .55 * throttleSlip) - bendNow * (.18 + .5 * throttleSlip)));
  drift += (yawT - drift) * Math.min(1, dt * (2.6 + grip * 2 + (gas ? 0 : 1.5)));
  // la traiettoria segue il muso ma la curva spinge fuori; i chiodi danno aderenza (la moto risponde prima)
  const lat = 4.2 * Math.min(1.2, speedNow);
  const vxT = (drift + bendNow * .45) * lat;
  vx += (vxT - vx) * Math.min(1, dt * (2.1 + grip * 2.2));
  px += vx * dt;
  // v106.2 · cuscino di neve: vicino al bordo la neve frena e rimanda verso il centro (il muro vero arriva solo se insisti)
  { const edge = px < -.16 ? px + .16 : px > 2.16 ? px - 2.16 : 0;
    if (edge) { vx -= edge * 20 * dt; vx *= 1 - Math.min(.5, 1.6 * dt); snowT = Math.max(snowT, .12); throttleSlip *= 1 - Math.min(.5, 2 * dt);   /* nella neve morbida niente punti derapata */ if (elapsed - lastWall > 1.2 && elapsed - (run.edgeWarn ?? -9) > 1.6) { run.edgeWarn = elapsed; pop('❄ BORDO! CONTROSTERZA', 'small'); if (touchDevice && navigator.vibrate) try { buzz(10); } catch {} } } }
  scrubCheck(Math.abs(st) > .3 ? Math.sign(st) : 0);
  // muro di neve ai bordi: si rimbalza, si rallenta e la derapata va persa
  if (px < -.42 || px > 2.42) {
    px = Math.max(-.42, Math.min(2.42, px)); vx = -vx * .25; snowT = .7 * (1 - up.damper * .08); throttleSlip *= .3;
    if (elapsed - lastWall > .8) { lastWall = elapsed; endDrift(false); fxKind = 'snow'; fxSerial++; shake = Math.max(shake, .45); A.sfx.splash(); toast('❄ NEL MURO DI NEVE!', 'blue'); mistake(); if (navigator.vibrate) try { buzz(40); } catch {} }
  }
  // testacoda: troppo di traverso troppo a lungo
  if (Math.abs(drift) > .88 + grip * .06 + up.damper * .03 + Math.max(0, Math.abs(bendNow) - .8) * .35 && jump <= 0 && turbo <= 0) overT += dt; else overT = Math.max(0, overT - dt * 2);
  if (overT > .62) {   // v106.2 · un filo più di margine prima del testacoda (il pulsante avvisa: TROPPO! MOLLA)
    overT = 0; endDrift(false); throttleSlip = 0; drift *= .2; stun = .6; snowT = .4; shake = Math.max(shake, .6);
    fxKind = 'snow'; fxSerial++; A.sfx.hit(); toast('🌀 TESTACODA! MOLLA UN PO’ IL GAS', 'red'); mistake();
    if (navigator.vibrate) try { buzz([30, 40, 30]); } catch {}
  }
  const q = Math.abs(drift), sweet = q >= .3 && q <= .62;
  const active = jump <= 0 && crash <= 0 && snowT <= 0 && q > .2 && throttleSlip > .2 && speedNow > .45;   // senza gas non è derapata
  if (active) {
    if (driftT === 0) A.sfx.scrub();
    driftT += dt; driftSum += q * dt; if (q >= .3) driftMP += dt * kmh * 1.45 / 3.6;   // contano solo i metri fatti davvero di traverso (e solo se la derapata va a buon fine)
    const uTurn = Math.abs(bendNow) > 1.2;   // v106.2 · nei tornanti a U la derapata vale una volta e mezza
    if (uTurn && elapsed - (run.uZoneAt ?? -9) > 4) { run.uZoneAt = elapsed; pop('🔥 TORNANTE ×1,5', 'gold'); }
    driftPend += dt * Math.min(q, .7) * 260 * speedNow * driftMult() * (1 + (bs.drift || 0) * .3) * (sweet ? 1.25 : q > .7 ? .7 : 1) * (uTurn ? 1.5 : 1) * (turbo > 0 ? 2 : 1);
    driftGap = 0;
    if (sweet && !wasSweet && touchDevice && navigator.vibrate) try { buzz(6); } catch {}
  } else {
    if (driftT > 0) endDrift(true);
    driftGap += dt; if (driftGap > 1.8 && driftChain) driftChain = 0;
  }
  wasSweet = active && sweet;
  snowT = Math.max(0, snowT - dt);
}
// Scorciatoia: bivio su una corsia laterale con il cartello del "taglio".
function spawnShortcut() {
  const l = rng() < .5 ? 0 : 2;
  objects.push({ l, z: -.05, type: 'shortcut', hit: false });
  toast('BIVIO! TAGLIO DI ANGELO A ' + (l === 0 ? 'SINISTRA' : 'DESTRA'), 'gold');
}
// v84 · sosta al bar: si passa sotto il tendone, birra al volo e punti, ma per qualche secondo la moto balla
function ristoroAt() { const s = layoutSegments().find(x => /RISTORO/.test(x.name)); return s ? s.from : 30; }
function spawnBar(type = 'bar', lane = -1) {
  const l = lane >= 0 ? lane : rng() < .5 ? 0 : 2;
  objects.push({ l, z: -.05, type, hit: false });
  if (type !== 'ristoro') toast('🍺 BAR ' + (l === 0 ? 'A SINISTRA' : l === 1 ? 'IN MEZZO' : 'A DESTRA') + ': PASSA SOTTO PER UNA BIONDA', 'gold');
}
function takeBar(rist) {
  barT = 4.5; run.caps += 5; run.bars = (run.bars || 0) + 1;
  A.sfx.beer(); reward(500, rist ? 'BIRRA E SALAME!' : 'SOSTA AL BAR!', 'trick', false);
  flash('gold'); bigCall('🍺 ALLA SALUTE!');
  setTimeout(() => { if (state === 'playing') toast('🥴 OCCHIO: LA MOTO BALLA UN PO’', 'gold'); }, 700);
}
function takeShortcut() {
  shortcutsDone++;
  const jumpWorld = courseLength(P.MODES[mode].difficulty) * 19.5 * .07;   // salta il 7% del giro
  roadTime += jumpWorld / 19.5;
  for (const r of rivals) r.gap -= jumpWorld;
  objects = objects.filter(o => o.z > .95);   // il taglio è pulito: niente ostacoli subito dopo
  spawn = 1.2;
  score += 400; run.shortcuts = (run.shortcuts || 0) + 1;
  flash('gold'); shake = Math.max(shake, .5);
  bigCall('IL TAGLIO!');
  angelo();
  A.sayRival('angelo_taglio');
}
let angeloTimer = 0, suukaAt = -99;
// v53 · quando un compagno ti passa compare il bollino "Angelo Suuuka"
// v108.8 · chi non è dell'EDT: la prima volta che sente una vostra battuta, mezza riga di spiegazione
const EXPLAIN = { gev: 'LE GEV SONO LE GUARDIE ECOLOGICHE: SE TI PRENDONO, GIRO FINITO. SEMINALE!', suka: '«SUUUKA!» È L’URLO DI ANGELO QUANDO C’È UN SORPASSO', migliora: '«DOPO MIGLIORA» È QUELLO CHE SI DICE IN OGNI SALITA… E NON MIGLIORA MAI', campa: '«CAMPA GIÙ» = BUTTATI GIÙ A TUTTO GAS: IL MOTTO DI MIRCO IN DISCESA' };
function explainOnce(k) {
  if (C.isEdt() || !EXPLAIN[k]) return;
  try { const s = JSON.parse(localStorage.getItem('edt-explained') || '{}'); if (s[k]) return; s[k] = 1; localStorage.setItem('edt-explained', JSON.stringify(s)); } catch { return; }
  setTimeout(() => { if (state === 'playing') toast(EXPLAIN[k], 'blue'); }, 1400);
}
function suuka() {
  const el = $('suuka'); if (!el || elapsed - suukaAt < 8) return; suukaAt = elapsed;
  explainOnce('suka');
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
function angelo() {
  const el = $('angelo'); if (!el) return;
  const img = el.querySelector('img');
  if (!img.src && FOTO['angelo-face']) img.src = FOTO['angelo-face'];
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(angeloTimer); angeloTimer = setTimeout(() => el.classList.remove('show'), 2800);
}
const WEATHER_MSG = { rain: '🌧 ARRIVA LA PIOGGIA! FANGO OVUNQUE', fog: '🌫 NEBBIA IN QUOTA! OCCHI APERTI', dusk: '🌇 SI FA SERA… ACCENDI IL CERVELLO', night: '🌑 NOTTE FONDA: SI VEDE SOLO COL FARO' };
function updateWeather(dt) {
  const target = { rain: 0, fog: 0, dusk: 0, night: 0 };
  for (const w of weatherPlan) if (elapsed >= w.from && elapsed < w.to) {
    target[w.kind] = Math.max(target[w.kind], w.kind === 'dusk' ? Math.min(1, (elapsed - w.from) / 20) : 1);
    if (weatherSaid !== w.kind + w.from) { weatherSaid = w.kind + w.from; toast(WEATHER_MSG[w.kind], w.kind === 'rain' ? 'blue' : 'gold'); }
  }
  for (const w of weatherPlan) {   // v104 · il meteo si annuncia prima e si saluta quando passa
    if (w.kind === 'rain' && w.from > 2 && !w.warned && elapsed >= w.from - 3 && elapsed < w.from) { w.warned = 1; toast('⛈ TEMPORALE IN ARRIVO: SI SENTE TUONARE', 'blue'); A.sfx.thunder?.(); }
    if ((w.kind === 'rain' || w.kind === 'fog') && w.to < 900 && !w.cleared && elapsed >= w.to && elapsed - w.to < 2) { w.cleared = 1; toast(w.kind === 'rain' ? '☀ SCHIARITA! MA IL FANGO RESTA' : '☀ LA NEBBIA SI ALZA', 'gold'); }
  }
  for (const k of ['rain', 'fog', 'dusk', 'night']) weather[k] += (target[k] - weather[k]) * Math.min(1, dt * .5);
  // v84 · fulmini nel buio: lampo che illumina tutto e tuono subito dopo
  weather.flash = Math.max(0, weather.flash - dt * (3 - up.eyes * .3));
  if (weather.night > .5 && weather.rain > .3) { nextFlash -= dt; if (nextFlash <= 0) { nextFlash = 6 + Math.random() * 5; weather.flash = 1; setTimeout(() => { if (weather.flash < .5) weather.flash = .6; }, 120); setTimeout(() => A.sfx.thunder?.(), 500 + Math.random() * 600); } }
  // sotto la pioggia ogni tanto arriva uno schizzo sull'obiettivo
  if (weather.rain > .5 && weather.night < .5 && elapsed - lastRainMud > 5 + Math.random() * 4) { lastRainMud = elapsed; mud(.22); }
}

// ---------- v45 · Seconda possibilità e allenatore per il primo giro ----------
const CONTINUE_COST = 25;
let continueTimer = 0;
function offerContinue() {
  state = 'continue'; gas = false; A.engineStop(); A.musicStop(); $('coach').classList.remove('show');
  if (wheelie) endWheelie(false);
  $('overlay').classList.remove('hidden');
  let left = 6;
  const draw = () => {
    $('card').innerHTML = `<div class="santino"><img src="img/san-miti.webp" alt="San Miti, protettore dell'EDT" width="427" height="640"><div>
      <div class="eyebrow">MOTO A TERRA · ULTIMA POSSIBILITÀ</div>
      <h1>SAN MITI<br><em>TI RIMETTE IN SELLA.</em></h1>
      <p>Il protettore dell'EDT ti fa ripartire da qui con una moto per <b>${CONTINUE_COST} 🍺</b> (ne hai ${P.profile.beers}). Una grazia per giro.</p></div></div>
      <div class="actions"><button class="primary big" id="contyes"><span>CONTINUA · ${left}</span>${icon('chevrons')}</button>
      <button class="secondary" id="contno">BASTA COSÌ</button></div>`;
    iconizeEl($('card'));
    $('contyes').onclick = () => { clearInterval(continueTimer); doContinue(); };
    $('contno').onclick = () => { clearInterval(continueTimer); finish(false); };
  };
  draw();
  clearInterval(continueTimer);
  continueTimer = setInterval(() => { left--; if (state !== 'continue') { clearInterval(continueTimer); return; } if (left <= 0) { clearInterval(continueTimer); finish(false); } else draw(); }, 1000);
}
const rookieNow = () => (P.profile.totals?.wins || 0) < 3 && (P.profile.totals?.runs || 0) < 12;   // v151 · per tutti (anche EDT) finché non arrivi 3 volte al rifugio: i nuovi perdevano il primo giro e non tornavano   // v138 · nuovo giocatore che non è ancora arrivato al rifugio
function freeRevive() {   // v138 · nei primi giri San Miti ti rimette in sella gratis, una volta
  run.continued = true; lives = 1; invincible = 3; crash = 0; stun = 0; shownLives = -1;
  objects = objects.filter(o => o.z > .95 || o.z < .5);
  bigCall('SAN MITI TI SALVA!'); toast('⛑ PRIMI GIRI: SAN MITI TI RIMETTE IN SELLA GRATIS', 'green'); hud();
}
function doContinue() {
  if (state !== 'continue') return;
  P.profile.beers -= CONTINUE_COST; P.save();
  run.continued = true; lives = 1; invincible = 3; crash = 0; stun = 0; shownLives = -1;
  objects = objects.filter(o => o.z > .95 || o.z < .5);
  $('overlay').classList.add('hidden');
  state = 'playing'; (A.setEngineProfile(P.currentBike().id), A.engineStart()); startMusic(); if (touchDevice) goFull();
  toast('⛑ DI NUOVO IN SELLA! NON SPRECARLA', 'green'); hud();
}
// Primo giro in assoluto: consigli grandi al centro, uno alla volta.
const COACH = () => touchDevice ? [
  [0.6, '👆 TIENI IL DITO A SINISTRA O A DESTRA<br>(o trascinalo): la moto va dove vuoi'],
  [4.8, '🍺 SEGUI LE BIRRE:<br>indicano la linea libera'],
  [9.2, '🪵 OSTACOLO? SCORRI IN SU<br>o tocca al centro per saltare'],
  [14, '⚡ TURBO PIENO? premi TURBO<br>e spacca tutto'],
  [19, '⛰ IN SALITA IL GAS VA DA SOLO<br>tu sterza e salta · tocca GAS per mollare'],
] : [
  [0.6, '⬅ ➡ TIENI LE FRECCE o muovi il MOUSE<br>per sterzare'],
  [4.8, '🍺 SEGUI LE BIRRE:<br>indicano la linea libera'],
  [9.2, '🪵 OSTACOLO? SPAZIO o CLIC<br>per saltare'],
  [14, '⚡ TURBO PIENO? premi B<br>o la rotellina'],
];
let coachStep = 0, coachOn = false;
const ICE_COACH = () => [
  [0.8, '❄ SUL GHIACCIO LA MOTO SCIVOLA: CAMBIA CORSIA IN ANTICIPO'],
  [5, touchDevice ? '🔥 GAS IN CURVA: IL POSTERIORE ESCE · CONTROSTERZA PER TENERE LA LINEA' : '🔥 W IN CURVA: IL POSTERIORE ESCE · CONTROSTERZA CON LE FRECCE'],
  [10, '🎯 GAS + STERZO: TIENI L’AGO NEL VERDE E LA MOTO IN PISTA'],
  [15, '🌀 TROPPO GAS = SCIVOLI FUORI E FAI TESTACODA'],
  [20, '🚩 PASSA LE PORTE BLU DI TRAVERSO PER IL BONUS'],
];
// v107.2 · PRIMO GIRO GUIDATO: ogni passo aspetta che tu faccia la mossa; il gioco prepara la situazione e il cronometro resta fermo
let tut = null;
function tutSay(html, hold = true) {
  const el = $('coach'); el.innerHTML = html; el.classList.remove('show', 'hold'); void el.offsetWidth; el.classList.add(hold ? 'hold' : 'show');
}
function tutPulse(id) { for (const b of ['jump', 'boost', 'left', 'right', 'wheelie']) $(b)?.classList.toggle('tutpulse', b === id || (id === 'steer' && (b === 'left' || b === 'right'))); }
function tutStart() {
  tut = { step: 0, t: 0, px0: px, tries: 0, log: null, jumps0: run.jumps };
  objects = objects.filter(o => OBSTACLE_HEIGHT[o.type] === undefined && o.type !== 'tree');   // pista pulita per le prove
  tutSay(`<b class="tstep">1/5</b> ${icon('chevrons')} ${touchDevice ? (tiltOn ? '<span class="tiltdemo">' + icon('phone') + '</span> STERZA: INCLINA IL TELEFONO A SINISTRA O A DESTRA' : 'STERZA: TIENI IL DITO A SINISTRA O A DESTRA') : 'STERZA CON LE FRECCE ← →'}`); tutPulse('steer');
}
function tutEnd() {
  tutDoneAt = elapsed; tut = null; tutPulse(null); coachOn = false; P.profile.tutorialDone = true; P.save();
  tutSay(`${icon('flag')} SEI PRONTO! ADESSO È GARA VERA`, false); A.sfx.mission?.();
}
function tutUpdate(dt) {
  const T = tut; T.t += dt; timeLimit += dt;   // il giro guidato non consuma il tempo
  if (T.step === 0) {
    if ((Math.abs(px - T.px0) > .8 && T.t > 2) || T.t > 8) { T.step = 1; T.t = 0; tutSay(`<b class="tstep">2/5</b> ${icon('log')} TRONCO IN ARRIVO: ${touchDevice ? 'TOCCA SALTA' : 'PREMI SPAZIO'} QUANDO TI ARRIVA SOTTO`); tutPulse('jump'); }
  } else if (T.step === 1) {
    if (!T.log) { T.log = { l: Math.round(px), z: -.05, type: 'log', hit: false }; objects.push(T.log); T.jumps0 = run.jumps; }
    else if (T.log.z > .86 && run.jumps === T.jumps0 && jump <= 0 && !T.miss) { invincible = Math.max(invincible, .5); T.miss = true; }   // mancato: niente botta, si riprova
    else if (T.log.z > 1 || T.log.collected || T.log.hit && T.log.z > .95) {
      if (run.jumps > T.jumps0) { T.step = 2; T.t = 0; reward(100, 'BRAVO!', 'trick', false); tutPulse(null);
        const r = [...rivals].filter(r => !r.duel).sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap))[0];
        if (r) { r.gap = 11; r.lane = Math.round(px); r.lx = r.lane; r.laneT = 9; T.r = r; tutSay(`<b class="tstep">3/5</b> ${icon('bolt')} ${!C.isEdt() ? 'METTITI DIETRO AL PILOTA DAVANTI A TE' : `METTITI DIETRO ${/^[AEIOU]/i.test(r.name) ? 'AD' : 'A'} ${r.name.toUpperCase()}`}, NELLA SUA CORSIA: PRENDI LA SCIA`); }
        else { T.step = 3; }
      } else { T.log = null; T.miss = false; T.tries++; tutSay(`<b class="tstep">2/5</b> ${icon('log')} RIPROVA: ${touchDevice ? 'TOCCA SALTA' : 'PREMI SPAZIO'} UN ATTIMO PRIMA DEL TRONCO`); if (T.tries > 2) { T.step = 2; T.t = 9; } }
    }
  } else if (T.step === 2) {
    if (T.r) { T.r.laneT = Math.max(T.r.laneT, 2); if (T.r.gap < 6) T.r.gap += dt * 6; }   // il compagno ti aspetta finché non sei in scia
    if (draftT > .6 && !T.inDraft) { T.inDraft = true; T.t = 0; tutSay(`<b class="tstep">3/5</b> ${icon('bolt')} SEI IN SCIA: VAI PIÙ FORTE!`); }
    if ((T.inDraft && T.t > 2.4) || T.t > 12) { T.step = 3; T.t = 0; }
  } else if (T.step === 3) {
    if (T.t < .1) { charge = 100; tutSay(`<b class="tstep">4/5</b> ${icon('rocket')} TURBO PIENO: ${touchDevice ? 'TOCCA TURBO' : 'PREMI B'}`); tutPulse('boost'); }
    if ((turbo > 0 && T.t > 1.2) || T.t > 10) { T.step = 4; T.t = 0; T.w0 = run.wheelies; tutSay(`<b class="tstep">5/5</b> ${icon('wheelie')} IMPENNA: ${touchDevice ? 'SCORRI IL DITO IN GIÙ (o tieni IMPENNA)' : 'TIENI PREMUTO S o ↓'} · PASSI SOPRA RADICI E POZZE`); tutPulse('wheelie'); }
  } else if (T.step === 4) {   // v109.2 · quinto passo: l'impennata
    if ((run.wheelies > T.w0 && T.t > 1) || T.t > 10) tutEnd();
  }
}
function coachUpdate() {
  if (!coachOn) return;
  if (!ice && !leap && !duel?.racing) { if (!tut && elapsed > .8) tutStart(); if (tut) tutUpdate(lastDt); return; }
  const list = ice ? ICE_COACH() : COACH();
  if (coachStep < list.length && elapsed >= list[coachStep][0]) {
    const el = $('coach'); el.innerHTML = list[coachStep][1].replace('<br>', ' '); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    coachStep++;
    if (coachStep >= list.length) { coachOn = false; if (ice) P.profile.iceTutorial52 = true; else P.profile.tutorialDone = true; P.save(); }
  }
}

// ---------- Ciclo di gioco ----------
let lastDt = 1 / 60;
function update(dt) {
  lastDt = dt;
  if (state === 'countdown') {
    countdown -= dt;
    const n = Math.ceil(countdown);
    if (n !== countStep && n > 0 && n <= 3) {
      countStep = n;
      $('countdown').textContent = n; $('countdown').className = 'countdown';
      void $('countdown').offsetWidth; $('countdown').className = 'countdown show';
      A.sfx.count(false);
    }
    if (countdown <= 0) { countdown = 0; A.sfx.count(true); go(); }
    A.engineUpdate(.15 + Math.sin(performance.now() / 180) * .1 + .1, false, false, false);
    wheelPhase += dt * 20;
    hud();
    return;
  }
  if (state !== 'playing') return;
  if (mode === 17 && xgAt.length && course >= xgAt[0] && !duel) { xgAt.shift(); objects.push({ l: Math.floor(rng() * 3), z: .02, type: 'goldGift', hit: false }); }   // v127 · pacchi d'oro della Christmas Madness
  if (runPlan?.gold?.length && course >= runPlan.gold[0].at && !duel) { const g = runPlan.gold.shift(); objects.push({ l: g.l, z: .02, type: 'goldMug', hit: false, gi: g.i, air: g.kind === 'air', lift: g.kind === 'air' ? 1.65 : .35 }); }
  // Rallentatore breve su salti perfetti e cadute.
  // v119 · caduta: finché il pilota è a terra si ferma tutto (pista, cronometro, avversari, GEV): la botta costa come prima
  if (fallT > 0) { fallT += dt; if (fallT < 1.5) { A.engineUpdate(.05, false, false, false); hud(); return; } fallT = 0; crash = Math.min(crash, .25); }
  if (slowmo > 0) { slowmo -= dt; dt *= slowScale; }
  const diff = P.MODES[mode].difficulty;
  elapsed = Math.min(timeLimit, elapsed + dt);
  turbo = Math.max(0, turbo - dt); wet = Math.max(0, wet - dt); magnet = Math.max(0, magnet - dt);
  { const sf = speedFx || (speedFx = $('speedfx')); const on = turbo > 0 || grappa > 0; if (sf && sf.classList.contains('on') !== on) sf.classList.toggle('on', on); }   // v104 · scie di velocità col turbo
  // v81 · insegna il turbo: chi non lo usa arriva ultimo senza capire perché
  if (charge >= 100 && turbo <= 0 && state === 'playing' && !(leap && leapState >= 2)) {
    turboReadyT += dt;
    if (turboReadyT < dt * 1.5 && (P.profile.turboTaught || 0) < 3) { P.profile.turboTaught = (P.profile.turboTaught || 0) + 1; P.save(); bigCall('TURBO PRONTO!'); toast(ice ? '⚡ TURBO TRAVERSO PRONTO: DERAPATE ×2 PER QUALCHE SECONDO' : touchDevice ? '⚡ TOCCA IL PULSANTE TURBO: VAI IL DOPPIO PIÙ FORTE' : '⚡ TURBO PRONTO: TASTO B, ROTELLINA O PULSANTE TURBO', 'gold'); }
    if (turboReadyT > 6 && !run.turboNag && !leap) { run.turboNag = 1; toast('⚡ IL TURBO È CARICO: USALO, I COMPAGNI LO FANNO!', 'gold'); }
  } else turboReadyT = 0;
  crash = Math.max(0, crash - dt * 1.5); stun = Math.max(0, stun - dt);
  grappa = Math.max(0, grappa - dt); waterT = Math.max(0, waterT - dt); earsT = Math.max(0, earsT - dt);
  wheelieCD = Math.max(0, wheelieCD - dt);
  if (wheelie) {
    if (!wheelieHeld || jump > 0 || crash > 0) endWheelie(false);
    else {
      wheelieT += dt; score += dt * 60 * multiplier() * (1 + up.balance * .15) * (has('wheelie') ? 2 : 1);
      if (turbo <= 0) charge = Math.min(100, charge + dt * 9);
      if (wheelieT >= 3.2 + up.balance * .5 + (has('wheelie') ? 2.8 : 0) + (bs.wheelie || 0)) endWheelie(true);
    }
  }
  shake = Math.max(0, shake - dt * 2.4);
  whip *= Math.pow(.02, dt);
  jumpBuffer = Math.max(0, jumpBuffer - dt);

  const route = routeAt(course, roadTime * 19.5);
  // v84 · trazione (Dopo migliora): gas sempre aperto = la ruota pattina; poco gas = ti pianti; giusto = vai più forte
  let tractMul = 1;
  tractOn = feat('traction') && (route.climb > .3 || route.grade > .04) && !leap;
  if (tractOn && !wasTract) objects = objects.filter(o => o.z > .75 || o.type === 'coin' || o.type === 'farm' || o.type === 'goldMug');   // v85 · inizio salita: pista sgombra
  wasTract = tractOn;
  if (tractOn && !run.tractHint) { run.tractHint = 1; bigCall('SALITA: DOSA IL GAS!'); toast('⛽ APRI E CHIUDI IL GAS: TIENI LA LANCETTA NEL VERDE', 'gold'); explainOnce('migliora'); }
  if (tractOn && !stalled) {
    grip = Math.max(0, Math.min(1, grip + (gas ? .36 : -.6) * dt));
    if (grip > .94) { tractMul = .72; if (elapsed - spinMsgAt > 2.5) { spinMsgAt = elapsed; toast('🔥 PATTINA! MOLLA UN FILO IL GAS', 'red'); } }
    else if (grip < .12 - up.ecu * .015) { tractMul = .45; stallT += dt; if (stallT > 2.2 + up.ecu * .15) { stalled = true; pushP = 0; breakCombo(); bigCall('SPINGI! DOPO MIGLIORA!'); explainOnce('migliora'); toast('👆 PIANTATO! TOCCA PIÙ VOLTE GAS O SALTA PER SPINGERE', 'gold'); } }
    else { stallT = 0; if (grip >= .28 - up.ecu * .03 && grip <= .84 + up.ecu * .03) { tractMul = 1.08; score += dt * 40; } }
  } else if (!tractOn) { grip += (.5 - grip) * Math.min(1, dt * 2); stallT = 0; stalled = false; }
  if (stalled) tractMul = .04;
  // v106.7 · Desertone: sulle dune senza gas la moto affonda e si pianta; con la gomma a terra si sta fermi a ripararla
  if (desert && state === 'playing') {
    const dune = route.climb > .3 || route.grade > .03;
    if (dune && !run.duneHint) { run.duneHint = 1; bigCall('DUNA: GAS APERTO!'); toast('🏜 SULLE DUNE TIENI IL GAS (TOCCA GAS PER BLOCCARLO) O TI INSABBI', 'gold'); }
    if (dune && !gas && !sandStuck && jump <= 0 && turbo <= 0) sandT += dt; else sandT = Math.max(0, sandT - dt * 1.5);
    if (sandT > .15 && !sandStuck) tractMul *= Math.max(.3, 1 - sandT * .5);
    if (sandT > 1.5 && !sandStuck) { sandStuck = true; pushP = 0; breakCombo(); A.sfx.splash(); bigCall('INSABBIATO!'); toast('👆 TOCCA SALTA PER SPINGERE FUORI LA MOTO', 'gold'); buzz(60); }
    if (sandStuck) tractMul = .03;
    if (flat) tractMul = 0;
  }
  if (rule('noturbo')) charge = 0;
  if (barT > 0) barT = Math.max(0, barT - dt);
  if (has('sprint') && course > GAME_LENGTH * .75 && !run.sprintCall && state === 'playing') { run.sprintCall = 1; bigCall('SPRINT FINALE!'); toast('⚡ ULTIMO QUARTO: +10% VELOCITÀ E PUNTI DOPPI', 'gold'); A.sfx.turbo(); A.sayRider?.('maggie_sprint'); }   // v96
  // v107 · SCIA: stai dietro a un compagno, nella sua corsia, e vai più forte (poi lo passi)
  { let dr = null;
    if (!ice && !leap && crash <= 0) for (const r of rivals) if (r.gap > 2.5 && r.gap < (has('slip') ? 26 : 17) && Math.abs(r.lx - px) < (has('slip') ? .8 : .55)) { dr = r; break; }
    draftT = dr ? draftT + dt : Math.max(0, draftT - dt * 2.5); if (dr) draftR = dr;
    if (draftT > .5) { lastDraftAt = elapsed; if (elapsed - draftSaid > 6) { draftSaid = elapsed; pop('⚡ IN SCIA ' + (/^il /i.test(draftR.name) ? 'AL ' + draftR.name.slice(3) : 'A ' + draftR.name).toUpperCase() + '!', 'white')   /* v125.4 · «al Gabbah», non «a il Gabbah» */; buzz(10); } }
    // v107 · RIMONTA: ultimo e staccato (dopo una botta) = un filo di spinta per rientrare in gara
    const ahead = rivals.filter(r => r.gap > 0 && !r.duel), far = !ice && !leap && rivals.length && ahead.length === rivals.length && Math.min(...ahead.map(r => r.gap)) > 30;
    catchT = far ? Math.min(1, catchT + dt * .5) : Math.max(0, catchT - dt); }
  const speedT = (P.MODES[mode].school ? .72 : 1) * (draftT > .5 ? (has('slip') ? 1.1 : 1.07) : 1) * (1 + catchT * .05) * tractMul * paceFor(route, gas || has('climb'), ice ? 0 : turbo, has('amphibious') ? 0 : wet) * (has('downhill') ? 1 + route.down * .25 : 1) * (has('mule') ? 1 + route.rough * .08 : 1) * (stun > 0 ? .45 : 1) * (waterT > 0 ? .62 : 1) * (wheelie ? 1.08 : 1) * (has('rocket') && elapsed < 8 ? 1.1 : 1) * (has('sprint') && course > GAME_LENGTH * .75 ? 1.1 : 1) * (snowT > 0 ? .62 : 1) * (edgeT > 0 ? .85 : 1) * (cornerLine > 0 ? 1.07 : cornerLine < 0 ? .93 : 1) * (leap ? leapMul * (leapState >= 2 ? .42 : 1) : 1);   // v62 · Taglio di Angelo: la discesa ti fa prendere velocità
  // Discesa: "Campa giù!"
  if (route.down > .45 && !downAnnounced) { downAnnounced = true; if (profile.rider === 'Mirco') riderLine('start'); else A.say('campa'); bigCall('CAMPA GIÙ!'); explainOnce('campa'); }
  if (route.down < .15) downAnnounced = false;
  // v105.4 · la moto ha massa: col gas prende velocità in un attimo ma non di colpo, mollando rallenta gradualmente; i colpi frenano subito
  if (leap || stun > 0 || waterT > 0 || snowT > 0) speedSm = Math.min(speedSm, speedT);
  speedSm += (speedT - speedSm) * Math.min(1, dt * (speedT > speedSm ? 2.2 : 3.2));
  if (leap) speedSm = speedT;
  const speed = speedSm;
  speedNow = speed;
  if (route.seg !== routePhase) {
    const prevSeg = layoutSegments()[routePhase];
    if (routePhase >= 0) flash('gold');
    // Controllo orario: settore senza errori = +1 secondo sul tempo massimo (v48).
    if (prevSeg && errors === segErrors && state === 'playing') { timeLimit += 1; run.cleanSectors = (run.cleanSectors || 0) + 1; A.sfx.mission(); toast('⏱ SETTORE PULITO +1 s', 'green'); }
    segErrors = errors;
    routePhase = route.seg;
    const cur = layoutSegments()[route.seg];
    const hints = ['SOTTOBOSCO! OCCHIO AI TRONCHI', 'POZZANGHERE! SCHIVA O SALTA', 'SALITONE HARD! TIENI GAS', 'MULATTIERA HARD! SEGUI LE BIRRE'];
    const named = P.MODES[mode].id >= 10;
    const text = named ? cur.name + '!' : ice ? '❄ ' + cur.name + (cur.name.startsWith('CURV') || cur.name.startsWith('ESSE') ? '! GAS IN CURVA = TRAVERSO' : '!') : cur.t === 3 && cur.climb ? 'MULATTIERA IN SALITA! GAS E SANGUE FREDDO' : hints[cur.t];
    if (prevSeg && (ice || named ? prevSeg.name !== cur.name : prevSeg.t !== cur.t || prevSeg.climb !== cur.climb)) cheer(text, true, !ice && (cur.t === 2 || (cur.t === 3 && cur.climb)));
  }
  score += dt * 12 * (turbo > 0 ? 2 : 1) * (has('downhill') && route.down > .4 ? 2 : 1) * (has('sprint') && course > GAME_LENGTH * .75 ? 2 : 1);
  // In mulattiera non si va più veloci: è stretta, sassosa e con ondate più dure.
  const travelStep = leap && leapState === 2 ? dt * leapV : dt * (1.1 + diff * .35 + elapsed / 118) * speed * 19.5 * (1 - route.rough * .06) * (1 + up.engine * .025) * (1 + (bs.speed || 0)) * (1 + (bs.climb || 0) * Math.max(0, route.grade));
  if (dt > 0) travelRate = travelRate * .9 + (travelStep / dt) * .1;   // v116 · velocità media di scorrimento (serve ai lanci delle GEV)
  roadTime += travelStep / 19.5;
  if (leap && leapState < 2 && dt > 0) leapZRate = travelStep / 55 / dt;
  course = Math.min(GAME_LENGTH, roadTime / courseLength(diff) * GAME_LENGTH);
  if (P.MODES[mode].school && sch) course = Math.min(course, GAME_LENGTH * .96);   // v145.2 · la moto non si ferma più: si blocca solo la barra   // v145 · il giro di prova finisce quando hai fatto tutte le tappe
  kmh = Math.round(travelStep / dt / 19.5 * 31);
  if (leap && leapState === 2) kmh = Math.round(leapStartKmh);   // v64 · in volo il mondo scorre più piano (si vede l'atterraggio), la velocità resta quella dello stacco
  updateRivals(dt, travelStep, route, diff);
  updateWeather(dt);
  updateGroupGhost();
  updateDuel(dt);
  // v105.5 · salite più semplici: all'inizio di ogni salita il gas si apre da solo (resta il tasto per mollarlo);
  // al Dopo migliora la trazione resta da dosare, ma con una zona verde più larga e la ruota che risponde più piano
  { const climbNow = state === 'playing' && !ice && !feat('traction') && (route.climb > .05 || route.rough > .05);
    if (climbNow && !wasClimb && !gasLock && !gasDownAt) { gasLock = true; gas = true; noClimbT = 0; if (!run.autoGasHint) { run.autoGasHint = 1; toast('⛽ IN SALITA IL GAS VA DA SOLO · TOCCA PER MOLLARE', 'green'); } }
    wasClimb = climbNow; }
  if (gasLock) { noClimbT = route.climb > .05 || route.rough > .05 ? 0 : noClimbT + dt; if (noClimbT > 2.5) { gasLock = false; if (!gasDownAt) gas = false; } }
  coachUpdate(); schoolTick(dt);
  if (gev) gevStep(dt, diff);
  if (leap) { leapStep(dt); if (state !== 'playing') return; }
  if (!ice && !P.MODES[mode].slalom && !P.MODES[mode].ranch && !P.MODES[mode].leap && !P.MODES[mode].school && shortcutsDone < 2 && elapsed > nextShortcut && course > 12 && !objects.some(o => (o.type === 'bar' || o.type === 'ristoro') && !o.hit) && course < GAME_LENGTH * .8 && route.id !== 3) { nextShortcut = elapsed + 18 + rng() * 10; spawnShortcut(); }
  if (P.MODES[mode].ristoro && !ristoroDone && !leap && /RISTORO/.test(route.name) && state === 'playing') {   // v135 · il ristoro arriva appena entri nel tratto «IL RISTORO»
    ristoroDone = 1; ristLane = rng() < .5 ? 0 : 2; ristAt = elapsed + 1.8; toast('🍺 RISTORO DEL LEVENTINO IN ARRIVO: CORSIA ' + (ristLane === 0 ? 'SINISTRA' : 'DESTRA'), 'gold'); }
  if (ristoroDone === 1 && ristAt && elapsed >= ristAt) { ristAt = 0; spawnBar('ristoro', ristLane); }
  { const rs = objects.find(o => o.type === 'ristoro' && !o.hit && !o.collected) || (ristoroDone === 1 && ristAt ? { l: ristLane, z: -1 } : null);   // v135 · ristoro ben segnalato: cartello a schermo e corsia sgombra
    ristShown = !!rs;
    if (rs) { for (const o of objects) if (o !== rs && !o.hit && o.l === rs.l && OBSTACLE_HEIGHT[o.type] !== undefined && o.z > rs.z - .55 && o.z < rs.z + .2) o.collected = true;
      if (!volata) volataShow(`<small>RISTORO</small><span>${rs.l === 0 ? icon('back') + ' CORSIA <b>SINISTRA</b>' : 'CORSIA <b>DESTRA</b> ' + icon('chevrons')}</span><em>${icon('beers')}</em>`, 'rist'); }
    else if (ristoroDone === 1) { ristoroDone = 2; if (!volata) volataShow(null); } }   // v132 · Leventino: il ristoro coi gazebo a metà giro
  if (barsLeft > 0 && !leap && !P.MODES[mode].school && elapsed > nextBar && course > 10 && course < GAME_LENGTH * .85 && !objects.some(o => o.type === 'shortcut' && !o.hit)) { barsLeft--; nextBar = elapsed + 16 + rng() * 6; spawnBar(); }
  while (elapsed >= ghostNextSplit) { ghostSplits.push(course); ghostNextSplit += .5; }
  const gc = ghostCourse(elapsed);
  if (gc !== null && !ghostPassed && elapsed > 3 && course > gc + .4) { ghostPassed = true; pop('👻 SUPERATO IL FANTASMA!', 'white'); }
  if (gc !== null && ghostPassed && course < gc - 1.5) ghostPassed = false;
  if (!warned && timeLimit - elapsed <= 10) { warned = true; toast('ULTIMI 10 SECONDI! DAI GAS!', 'red'); voice('Dai gas Ciccio!'); }
  comboTime = Math.max(0, comboTime - dt);
  if (comboTime === 0) combo = 0;

  // Spostamento laterale a molla: la moto accelera, piega e si raddrizza in modo naturale.
  const kLat = (118 - route.rough * 32) * (touchDevice ? 1.35 : 1) * (1 - weather.rain * .18) * (1 + up.tyres * .08) * (1 + (bs.steer || 0)) * (has('mule') && route.rough > .4 ? 1.35 : 1) * (has('nimble') ? 1.25 : 1), cLat = 2 * Math.sqrt(kLat) * .9;
  if (ice) iceStep(dt);
  else steerStep(dt, route);
  { const ts = P.MODES[mode].ranch ? null : trackShape(mode, variantOf(mode), courseLength(P.MODES[mode].difficulty) * 19.5), ahead = P.MODES[mode].ranch ? ranchBend(roadTime * 19.5 + 45) : ts ? ts.bend(roadTime * 19.5 + 45) : 0;   // v103 · tornanti annunciati su tutti i tracciati veri
    if (Math.abs(ahead) > 1.45 && elapsed - (run.uCallAt ?? -99) > 5) { run.uCallAt = elapsed; bigCall(P.MODES[mode].ranch ? 'TORNANTE A ' + (ahead < 0 ? 'DESTRA' : 'SINISTRA') + '!' : 'TORNANTE ' + (ahead < 0 ? 'A DESTRA!' : 'A SINISTRA!')); if (!run.cordaHint || P.MODES[mode].ranch) { run.cordaHint = 1; toast((ahead < 0 ? '↱' : '↰') + ' STAI ALL’INTERNO: LA CORDA È PIÙ VELOCE', 'blue'); } } }   // v102 · l'anello dei tornanti
  { const nl = Math.max(0, Math.min(2, Math.round(px))); if (nl !== lane) { lane = nl; A.sfx.lane(lane); } }
  const wasAirborne = jump > 0;
  jump = Math.max(0, jump - dt);
  if (jump > 0) trickStep(dt);
  dirtStep(dt, route);
  if (wasAirborne && jump === 0) {
    trickLand();
    const hk = Math.min(1.8, .7 + jumpDur * .6);   // v109.2 · atterraggio: suono e vibrazione in base a quanto eri in aria
    springVelocity = 95; A.sfx.land(hk); shake = Math.max(shake, .25); if (touchDevice && navigator.vibrate) try { buzz(Math.round(10 + hk * 22)); } catch {}
    if (jumpBuffer > 0) { jumpBuffer = 0; takeoff(); }
  }
  const bump = jump > 0 ? 0 : Math.sin(roadTime * 27) * (18 + route.rough * 40);
  // v106.2 · sui sassi, nel fango e in derapata il telefono "trema" piano col terreno
  { const rr = ice ? (driftT > 0 ? .55 : 0) : Math.max(route.rough, route.wet * .5, wet > 0 ? .6 : 0); rumbleT -= dt;
    if (rr > .25 && jump <= 0 && crash <= 0 && speed > .3 && rumbleT <= 0) { rumbleT = .42 - rr * .15; buzz(10 + rr * 10); } }
  springVelocity += (bump - suspension * 150 - springVelocity * 13) * dt;
  suspension += springVelocity * dt;
  wheelPhase += dt * (180 + diff * 45) * speed;
  invincible = Math.max(0, invincible - dt);
  toastTime -= dt;
  if (toastTime < 0) $('banner').classList.remove('show');
  { const rt = routeAt(course, roadTime * 19.5), surf = ice ? 'ice' : desert ? 'sand' : wet > 0 ? 'mud' : rt.rough > .05 ? 'rock' : weather.rain > .3 ? 'mud' : 'dirt';   // v109.2 · il rumore delle gomme cambia col fondo
    A.engineUpdate(speed * (1 + elapsed / 200) * (ice ? 1 + throttleSlip * .55 : 1), gas, turbo > 0, jump > 0 || (ice && throttleSlip > .5), surf); }   // v49 · sul ghiaccio la ruota pattina: giri alti
  A.musicIntensity(turbo > 0 ? 1 : .35 + (multiplier() - 1) * .15);
  volataTick();
  if (P.MODES[mode].look === 'viet' && state === 'playing' && elapsed > sweatAt) { sweatAt = elapsed + 9 + rng() * 6; sweatFx(); }   // v133 · Vietnam Edition: il sudore ti cola negli occhi

  spawn -= dt * speed;
  if (spawn <= 0) {
    spawn = ice ? 2.2 - Math.min(.5, course * .006) : P.MODES[mode].slalom ? Math.max(.72, 1.0 - course * .004) : Math.max(.95, (1.8 - diff * .16 - course * .002) * (route.id === 3 ? .8 : 1));
    if (easyRun && course < GAME_LENGTH * ((P.profile.totals?.runs || 0) < 2 ? 1 : .6)) spawn *= 1.35;   // v138 · nei primi 2 giri ostacoli radi per tutto il percorso
    if (P.MODES[mode].school) spawn = 2.9;   // v140 · scuola: un ostacolo alla volta, con calma
    spawnWave();
  }

  const lift = curLift(), phase = jump > 0 ? 1 - jump / jumpDur : 0;
  const pull = magnet > 0 ? 1.7 : 0;
  for (const o of objects) {
    o.z += travelStep / 55;
    if (o.fly > 0) {   // v57 · oggetto lanciato dalla jeep delle GEV: vola a parabola fino alla corsia
      o.z0 += travelStep / 55; o.zT += travelStep / 55; o.fly = Math.max(0, o.fly - dt);
      const k = 1 - o.fly / o.flyT;
      o.z = o.z0 + (o.zT - o.z0) * k; o.l = o.l0 + (o.lT - o.l0) * k; o.lift = (1 - k) * 1.5 + 4.4 * k * (1 - k);
      if (o.fly === 0) { o.lift = 0; o.landed = true; A.sfx.land(); }
    }
    if (o.roll) o.l = o.lEnd - (.91 - o.z) * o.k;
    if (o.type === 'gevmark' && o.of) { o.z = o.of.zT; if (!o.of.fly) o.collected = true; }
    if (o.type === 'trincia' && !o.sprayed && o.z > .8 && Math.abs(px - o.l) < 1.5) { o.sprayed = 1; mud(.3); }   // v81 · la trincia spara erba e terra
    if (o.hit || o.z < .91) continue;
    o.hit = true;
    const gap = o.type === 'bigLog' || o.type === 'ford' || o.type === 'pigpen' ? 0 : o.type === 'trincia' ? Math.max(0, Math.abs(px - o.l) - .28) : Math.abs(px - o.l);   // v81 · il trattore è largo
    if (o.type === 'sgap') {
      if (Math.abs(px - o.l) < .5 && crash <= 0) { slalomN++; run.slaloms = Math.max(run.slaloms || 0, slalomN); reward(10 + Math.min(slalomN, 10) * 3, slalomN >= 5 ? 'SLALOM ×' + slalomN + '!' : 'SLALOM!', 'trick', false); if (slalomN === 10) cheer('SEI UN CANGURO DEL BOSCO!', false, true); }
      else slalomN = 0;
      o.collected = true; continue;
    }
    if (o.type === 'pigpen') {   // v102 · il porcile: saltarlo paga, ma buttarsi dentro col gas è ignoranza pura (e paga lo stesso)
      o.collected = true;
      if (lift > .55) { run.jumps++; reward(220, o.sludge ? 'ONDATA SALTATA!' : 'PORCILE SALTATO!', 'jump'); }
      else { reward(160, o.sludge ? 'NELLA FOGNA FINO AL CASCO!' : 'IGNORANZA PURA! 🐷', 'trick'); mud(1); fxKind = 'splash'; fxSerial++; A.sfx.splash(); flash('gold'); run.splashes++; toast(o.sludge ? '💩 CHE PROFUMO… LAVATI PRIMA DEL RIFUGIO' : '🐷 SEI PIÙ SPORCO DEI MAIALI', 'gold'); }
      continue;
    }
    if (o.type === 'ford') {
      o.collected = true;
      if (lift > .55) { run.jumps++; reward(200, 'GUADO SALTATO!', 'jump'); }
      else if (has('amphibious')) { reward(90, 'ANFIBIO!', 'trick'); mud(.35); fxKind = 'splash'; fxSerial++; A.sfx.splash(); }
      else { wet = 1.5 - up.tyres * .15; mud(.7); fxKind = 'splash'; fxSerial++; A.sfx.splash(); flash('blue'); run.splashes++; toast('NEL GUADO! SCARPONI PIENI D’ACQUA', 'blue'); }
      continue;
    }
    if (o.type === 'gate') {
      if (Math.abs(px - o.l) < .75 && crash <= 0) {
        o.collected = true;
        if (driftT > 0 && Math.abs(drift) > .22 && o.seq) { const k = run.gateSeq?.id === o.seq ? run.gateSeq.n + 1 : 1; run.gateSeq = { id: o.seq, n: k }; if (k === 3) { driftPend += 900 * driftMult(); bigCall('SLALOM DI PORTE PERFETTO!'); flash('gold'); } }
        if (driftT > 0 && Math.abs(drift) > .22) { driftPend += 260 * driftMult(); A.sfx.perfect(); pop('PORTA IN TRAVERSO! ❄', 'gold'); fxKind = 'trick'; fxSerial++; if (touchDevice && navigator.vibrate) try { buzz([8, 30, 8]); } catch {} }
        else { score += 50; A.sfx.near(); pop('PORTA +50 · PASSALA DI TRAVERSO!', 'small'); }
      }
      continue;
    }
    if (o.type === 'bar' || o.type === 'ristoro') { if (Math.abs(px - o.l) < .6 && crash <= 0) { o.collected = true; takeBar(o.type === 'ristoro'); } continue; }
    if (o.type === 'shortcut') { if (Math.abs(px - o.l) < .6 && crash <= 0) { o.collected = true; takeShortcut(); return; } continue; }
    if (o.type === 'forkShort' || o.type === 'forkSafe') { if (Math.abs(px - o.l) < .6 && crash <= 0 && !o.collected) takeFork(o.type === 'forkShort' ? 'short' : 'safe'); continue; }
    if (o.type === 'goldGift') {   // v127 · pacco regalo d'oro: lo prendi passandoci sotto, dentro c'è una sorpresa
      if (Math.abs(px - o.l) < .45 && crash <= 0) {
        o.collected = true; const k = Math.floor(rng() * 3); run.xgifts = (run.xgifts || 0) + 1;
        if (k === 0) { run.caps += 25; toast('🎁 SORPRESA: 25 BIRRE!', 'gold'); }
        else if (k === 1) { charge = 100; toast('🎁 SORPRESA: TURBO PIENO!', 'gold'); }
        else { score += 1500; toast('🎁 SORPRESA: +1500 PUNTI!', 'gold'); }
        A.sfx.power(); flash('gold'); fxKind = 'power'; fxSerial++; bigCall('🎁 PACCO D’ORO!');
      } else o.collected = true;
      continue;
    }
    if (o.type === 'goldMug') {   // v104 · boccale d'oro: sul bordo della fettuccia o in aria (serve un salto)
      const near = Math.abs(px - o.l) < (o.air ? .5 : .32);
      if (near && (!o.air || lift > 1.15) && crash <= 0) {
        o.collected = true; const n = P.findGold(mode, o.gi); run.gold = (run.gold || 0) + 1; run.caps += 10; score += 1000;
        A.sfx.power(); A.sfx.perfect?.(); flash('gold'); fxKind = 'power'; fxSerial++; slowmo = .25; slowScale = .5;
        bigCall(`🏆 BOCCALE D'ORO ${n}/3!`); markHighlight('BOCCALE D’ORO ' + n + '/3!', 1800); toast(n === 3 ? '🏆 TUTTI E 3 I BOCCALI D’ORO DI QUESTO PERCORSO! +10 🍺' : '🏆 BOCCALE D’ORO TROVATO! +1000 · +10 🍺', 'gold');
        if (touchDevice && navigator.vibrate) try { buzz([20, 50, 20, 50, 60]); } catch {}
      } else { o.collected = true; if (!run.goldMiss) { run.goldMiss = 1; pop(o.air ? '🏆 BOCCALE D’ORO IN ARIA: SALTA!' : '🏆 BOCCALE D’ORO SUL BORDO!', 'gold'); } }
      continue;
    }
    if (o.type === 'heli') continue;
    if (o.type === 'forkSplit') {   // v103 · al bivio decide da che parte sei: a sinistra o a destra del cartello (al centro tiri dritto sulla strada lunga)
      o.collected = true; const side = px < .97 ? -1 : px > 1.03 ? 1 : -o.shortSide; if (touchDevice && navigator.vibrate) try { buzz(20); } catch {}
      if (forkInfo) forkInfo.side = side; takeFork(side === o.shortSide ? 'short' : 'safe'); continue;
    }
    if (o.type === 'landpad' || o.type === 'mboard' || o.type === 'gevmark' || (o.type === 'boulder' && leap)) continue;   // v64 · i pietroni si valutano all'atterraggio (corsia)
    if (o.type === 'speedpad') {   // v67 · scopa volante di Angelo Potter: più velocità per il salto
      if (Math.abs(px - o.l) < .6) { o.collected = true; leapMul = Math.min(2.2, leapMul + .12); if (turbo <= 0) charge = Math.min(100, charge + 30); A.sfx.turbo(); shake = Math.max(shake, .2); pop('🧹 SCOPA! ' + Math.round(kmh * 1.45 * 1.07) + ' km/h', 'gold'); fxKind = 'trick'; fxSerial++; }
      continue;
    }
    if (o.type === 'bigRamp') { o.collected = true; if (leapState === 1) leapTakeoff(); continue; }
    if (o.type === 'ramp' || o.type === 'hayCart') {
      // Rampa di terra: se ci passi sopra a terra, decolli con un salto lunghissimo. v102 · il carro del fieno ti lancia ancora più su
      if (gap < .5 && jump <= 0 && crash <= 0) {
        if (wheelie) endWheelie(false);
        const cart = o.type === 'hayCart';
        jumpDur = (cart ? 1.7 : 1.45) * (1 + up.susp * .03); jumpH = (cart ? 3.8 : 3.0) * (1 + up.susp * .05) * (1 + (bs.jump || 0)); jump = jumpDur; scrubbed = 0;
        A.sfx.jump(); run.ramps = (run.ramps || 0) + 1; shake = Math.max(shake, .3);
        reward(cart ? 250 : 120, cart ? 'DECOLLO DAL CARRO DEL FIENO!' : 'RAMPA!', 'trick');
      }
      continue;
    }
    if (o.type === 'coin') {
      const val = magnet > 0 ? (has('sommelier') ? 3 : 2) : 1;
      if (o.air) {
        if (gap < .5 && lift > .8) { o.collected = true; run.caps++; run.airCaps++; A.sfx.air(); reward(150 * val, 'BIRRA AL VOLO!', 'coin'); }
      } else if (gap < .4 + up.nose * .05 || gap < pull || (has('nose') && gap < 1.05)) {
        o.collected = true; run.caps++; A.sfx.beer(); buzz(9); reward(100 * val, combo >= 2 ? 'COMBO!' : 'BIRRA!');
        if (routeAt(course, roadTime * 19.5).climb > .3) run.climbCaps = (run.climbCaps || 0) + 1;
      }
    } else if (o.type === 'helmet' || o.type === 'wine' || o.type === 'grappa') {
      if (gap < .5 || gap < pull) {
        o.collected = true; fxKind = 'power'; fxSerial++;
        if (o.type === 'helmet') {
          A.sfx.power(); flash('blue'); run.helmets++;
          if (lives < maxLives) { lives++; toast('CASCO DI SCORTA! +1 MOTO', 'green'); }
          else { score += 300; pop('CASCO +300', 'blue'); }
        } else if (o.type === 'wine') {
          A.sfx.wine(); flash('wine'); run.magnets++; magnet = (7 + up.nose) * (has('sommelier') ? 2 : 1);
          toast('🍷 VINO ROSSO! BIRRE ATTIRATE E DOPPIE', 'wine');
        } else {
          A.sfx.grappa(); flash('gold'); run.grappas++; grappa = has('grappino') ? 12 : has('blessed') ? 9 : 6; shake = .4;
          if (has('blessed')) charge = Math.min(100, charge + 50);
          toast('🔥 GRAPPA! SUPER SALTO E INVINCIBILE', 'gold'); braulio();
        }
      }
    } else if (o.type === 'thorns') {   // v106.7 · spine del Desertone: saltale o buchi
      if (gap < .42 && graceWait(o)) continue;
      if (gap < .42) { o.collected = true;
        if (o.graceJump || clearsObstacle('thorns', lift)) { run.jumps++; reward(120, 'SPINE SALTATE!', 'jump'); }
        else if (grappa > 0 || turbo > 0 || crash > 0 || invincible > 0) reward(30, 'SPINE SCHIVATE', 'near', false);
        else puncture(); }
    } else if (o.type === 'water') {
      if (gap < .42 && has('dry')) { o.collected = true; reward(150, 'ACQUA? MAI!', 'trick', false); A.sfx.hit(); }
      else if (gap < .42 && lift < OBSTACLE_HEIGHT.water + .06 && turbo <= 0 && grappa <= 0) {
        o.collected = true; run.waters++; mistake();
        waterT = 3 * (1 - up.camel * .15); earsT = Math.max(earsT, 8); if (up.camel < 3) breakCombo(); charge = Math.max(0, charge - 30 * (1 - up.camel * .15));
        fxKind = 'splash'; fxSerial++; A.sfx.water(); A.say('acqua'); flash('blue');
        toast('💧 ACQUA?! ORECCHIE DA CONIGLIO!', 'blue');
      } else if (gap < .42) { o.collected = true; reward(80, lift > .5 ? 'ACQUA SALTATA!' : 'ACQUA SPACCATA!', 'near', false); }
    } else if (gap < (ice ? .33 : .37) && graceWait(o)) { continue;
    } else if (o.graceJump && gap < (ice ? .33 : .37)) {   // v107 · salto al volo: premuto un attimo in ritardo, vale lo stesso
      o.collected = true; run.jumps++; run.lateJumps = (run.lateJumps || 0) + 1; reward(o.type === 'puddle' ? 60 : 100, o.type === 'puddle' ? 'ASCIUTTO AL VOLO!' : 'SALTO AL VOLO!', 'jump');
    } else if (gap < (ice ? .33 : .37)) {   // v49 · ostacoli un filo più tolleranti (sul ghiaccio ancora di più)
      if (turbo > 0 || grappa > 0) { o.collected = true; reward(50, grappa > 0 ? 'GRAPPA POWER!' : 'GAS A MARTELLO!', 'smash', false); shake = Math.max(shake, .35); }
      else if (clearsObstacle(o.type, lift)) {
        run.jumps++;
        const perfect = has('precise') ? phase > .2 && phase < .8 : isPerfectJump(phase);
        const base = o.type === 'rock' || o.type === 'rollRock' || o.type === 'rollHay' || o.type === 'ibex' ? 200 : o.type === 'bigLog' ? 250 : o.type === 'goat' ? 220 : 150;
        const names = { cake: 'TORTA SALTATA!', gift: 'PACCO SALTATO!', rock: 'ROCCIA SUPERATA!', puddle: 'ASCIUTTO!', step: 'GRADONE SUPERATO!', bigLog: 'TRONCO VOLATO!', goat: 'CAPRA SALTATA!', hen: 'GALLINA SALTATA!', grapeCrate: 'CASSETTA SALTATA!', dolmen: 'DOLMEN VOLATO!', manhole: 'TOMBINO SALTATO!', boar: 'CINGHIALE SALTATO!', barrier: 'BLOCCO SALTATO!', rollHay: 'ROTOBALLA SALTATA!', hay: 'SOPRA IL FIENO!', stump: 'CEPPO SUPERATO!', cairn: 'OMETTO SALTATO!', rollRock: 'SCHIVATA LA FRANA!', ibex: 'STAMBECCO SALTATO!', chamois: 'CAMOSCIO SALTATO!', marmot: 'MARMOTTA SALVA!', snowman: 'PUPAZZO SALTATO!', cone: 'BIRILLO SALTATO!', tyre: 'COPERTONE SALTATO!', sign: 'DIVIETO IGNORATO!', barrier: 'TRANSENNA VOLATA!' };
        if (perfect) { run.perfect++; A.sfx.perfect(); if (touchDevice && navigator.vibrate) try { buzz([10, 40, 10]); } catch {} reward(Math.round(base * (has('precise') ? 2 : 1.5)), 'SALTO PERFETTO!', 'perfect'); flash('gold'); slowmo = .3; slowScale = .45; }
        else { reward(base, names[o.type] || 'BEL SALTO!', 'jump'); if (touchDevice && navigator.vibrate) try { buzz(8); } catch {} }
      } else if (wheelie && (o.type === 'root' || o.type === 'puddle')) {
        reward(140, o.type === 'root' ? 'IMPENNATA SULLA RADICE!' : 'IMPENNATA NELLA POZZA!', 'trick'); if (o.type === 'puddle') mud(.35);
      } else if (o.type === 'puddle' && has('amphibious')) {
        reward(90, 'ANFIBIO!', 'trick'); mud(.35); fxKind = 'splash'; fxSerial++; A.sfx.splash();
      } else if (o.type === 'puddle') {
        wet = 1.8 - up.tyres * .2; breakCombo(); run.splashes++; mud(); mistake();
        fxKind = 'splash'; fxSerial++; A.sfx.splash(); flash('blue');
        toast('PLOF! FANGO FINO AL CASCO', 'blue');
      } else if (has('mulcher') && ((o.type === 'tree' && P.MODES[mode].ranch) || o.type === 'log' || o.type === 'stump' || o.type === 'bigLog' || o.type === 'trincia')) {
        // v81 · Gusta, trinciatutto: legno trinciato, niente botta (lo rallenta un attimo)
        o.collected = true; stun = Math.max(stun, .25); shake = Math.max(shake, .4); A.sfx.hit(); fxKind = 'smash'; fxSerial++; mud(.25);
        reward(120, o.type === 'trincia' ? 'IL TRATTORE È SUO!' : '🚜 TRINCIATO!', 'smash', false);
      } else if (invincible <= 0 && has('stones') && (o.type === 'rock' || o.type === 'step' || o.type === 'cairn' || o.type === 'rollRock')) {
        // v59 · Angelo, amico delle pietre: la roccia lo rallenta ma non gli costa la moto
        invincible = 1; crash = .5; stun = .5; shake = .5; breakCombo(); mistake(); A.sfx.hit(); fxKind = 'hit'; fxSerial++;
        toast('🪨 AMICO DELLE PIETRE: SOLO UN BACIO', 'green');
      } else if (invincible <= 0 && has('angel') && !run.angelUsed) {
        // v49 · Erika: la prima botta del giro non costa la moto
        run.angelUsed = true; invincible = 1.6; crash = .6; stun = .4; shake = .7; jump = 0; breakCombo(); mistake();
        fxKind = 'hit'; fxSerial++; A.sfx.hit(); flash('hit');
        if (o.type === 'log' || o.type === 'bigLog' || o.type === 'tree') erika();
        toast('💘 CI PENSA GIACU! MOTO SALVA', 'green');
        if (A.hasRiderVoice?.('giacu_save')) { lastRiderHit = elapsed; A.sayRider('erika_hit'); setTimeout(() => A.sayRider('giacu_save'), 1700); }
      } else if (invincible <= 0 && skidLeft > 0) {
        // v96 · paramotore: la botta si prende ma la moto resta
        skidLeft--; invincible = 1.4; crash = .5; stun = .45; shake = .7; jump = 0; breakCombo(); mistake(); A.sfx.hit(); fxKind = 'hit'; fxSerial++; flash('hit');
        if (ice) endDrift(false);
        toast('🛡 PARAMOTORE: MOTO SALVA' + (skidLeft ? ' (NE RESTA UNO)' : ''), 'green');
      } else if (invincible <= 0) {
        if (elapsed - lastRiderHit > 5) { lastRiderHit = elapsed; riderLine('hit'); }
        if (ice) endDrift(false);
        markHighlight('BOTTA!', 650);
        lives--; if (P.MODES[mode].school) { lives = Math.max(lives, 1); toast('NIENTE PAURA: A SCUOLA LE CADUTE NON CONTANO', 'green'); } else if (firstRun && lives < 1) { lives = 1; if (!run.firstLife) { run.firstLife = 1; toast('⛑ PRIMO GIRO: I CASCHI NON FINISCONO, PUNTA AL RIFUGIO', 'green'); } }   // v164 run.hits++; invincible = 1.5 + up.helmet * .25 + (has('veteran') ? 1 : 0) + (bs.protect || 0); breakCombo(); charge = Math.max(0, charge - 10); mistake();
        fxKind = 'hit'; fxSerial++; shake = 1; A.sfx.hit(); flash('hit');
        // v58 · dopo una botta la fila subito dopo si apre: niente botte a catena mentre la moto riparte
        for (const q of objects) if (q !== o && !q.hit && q.z > .66 && q.z < .91 && OBSTACLE_HEIGHT[q.type] !== undefined && q.type !== 'water') q.collected = true;
        crash = 1; stun = .65 * (bs.protect ? .7 : 1) * (has('tank') ? .5 : 1); if (has('tank')) invincible += 1; slowmo = .35; slowScale = .4; jump = 0;
        fallT = .001; slowmo = 0; { const fl = FALL_LINES[Math.floor(Math.random() * FALL_LINES.length)]; run.fallLine = fl; if (lives > 0 && Math.random() < .5) setTimeout(() => { if (state === 'playing') bigCall(fl); }, 380); }   // v122 · la frase resta per la schermata finale   // v119 · caduta vera: il pilota vola giù dalla moto
        if (wheelie) endWheelie(false);
        if (o.type === 'dolmen') run.dolmenHit = 1;
        const lines = { cake: 'TORTA IN FACCIA. TANTI AUGURI!', gift: 'REGALO APERTO IN ANTICIPO.', snowman: 'PUPAZZO ABBATTUTO. NATALE ROVINATO.', trincia: 'TRINCIATO DAL GUSTA.', rock: 'NON ERA UN SASSOLINO.', bigLog: 'IL TRONCO HA VINTO.', goat: 'LA CAPRA NON SI È SPOSTATA.', hen: 'COCCODÈ. PIUME OVUNQUE.', grapeCrate: 'MOSTO DAPPERTUTTO.', dolmen: 'IL DOLMEN DI COSTA NON SI SPOSTA.', cow: 'MUUU. LA MUCCA HA VINTO.', manhole: 'DENTRO IL TOMBINO.', boar: 'IL CINGHIALE NON PERDONA.', deer: 'CORNA DEL CERVO.', rollHay: 'ARROTOBALLATO DAL GUSTA.', hay: 'FIENO DAPPERTUTTO.', rollRock: 'TRAVOLTO DALLA FRANA.', stump: 'CEPPO 1 — PILOTA 0.', cairn: 'HAI SMONTATO L’OMETTO.', ibex: 'LO STAMBECCO HA LE CORNA DURE.', chamois: 'IL CAMOSCIO TI GUARDA MALE.', marmot: 'LA MARMOTTA FISCHIA. DI RABBIA.', tree: 'L’ALBERO NON SI SPOSTA.', snowman: 'PUPAZZO ESPLOSO.', boulder: 'DRITTO SUL PIETRONE.', cone: 'BIRILLO DELLE GEV IN FACCIA.', tyre: 'COPERTONE DELLE GEV.', sign: 'DIVIETO DI TRANSITO… ANCHE PER TE.', barrier: 'LA TRANSENNA DELLE GEV HA VINTO.' };
        if (o.type === 'tree') slalomN = 0;
        // v49 · Erika anche su ogni albero di MontaFiga
        if (o.type === 'log' || o.type === 'bigLog' || o.type === 'tree') erika(); else toast(lines[o.type] || 'DOPO MIGLIORA… DICONO.', 'red');
        if (navigator.vibrate) try { buzz(120); } catch {}
        if (has('schettino') && lives > 0) { turbo = Math.max(turbo, 2); setTimeout(() => toast('⚓ CAPITAN SCHETTINO ABBANDONA LA NAVE!', 'gold'), 600); }
        if (gev && lives > 0) setTimeout(() => toast(lives === 1 ? '🚨 ULTIMO TENTATIVO! POI È MULTA' : `🚨 TENTATIVI RIMASTI: ${lives}`, 'red'), 700);
        if (lives <= 0) { hud(); if (!run.continued && rookieT) { freeRevive(); return; } if (!run.continued && P.profile.beers >= CONTINUE_COST) offerContinue(); else finish(false); return; }
      }
    } else if (o.type !== 'puddle' && gap < (has('fox') ? .9 : .68) && invincible <= 0 && o.type !== 'bigLog') {
      run.near++; A.sfx.near();
      if (gap < .5 && crash <= 0 && elapsed - peloAt > 2) { peloAt = elapsed; run.pelo = (run.pelo || 0) + 1; reward(has('fox') ? 300 : 150, 'PELO!', 'near', false); slowmo = .32; slowScale = .38; flash('gold'); buzz([8, 30, 8]); shake = Math.max(shake, .18); markHighlight('PELO!', 500); }   // v130 · «PELO!»: lo sfiori davvero = rallentatore e +150
      else reward(has('fox') ? 105 : 35, 'PER UN PELO!', 'near', false);
    }
  }
  objects = objects.filter(o => o.z < 1.13 && !o.collected);

  missionCheck -= dt;
  if (missionCheck <= 0) {
    missionCheck = .3;
    run.score = Math.floor(score);
    for (const m of profile.missions) {
      if (announced.has(m.id) || ['clean', 'dry', 'angelo', 'daily'].includes(m.id)) continue;
      if (P.missionProgress(m, run) >= m.target) { announced.add(m.id); A.sfx.mission(); toast('✔ MISSIONE: ' + P.missionText(m).toUpperCase(), 'green'); }
    }
  }

  hud();
  if (course >= GAME_LENGTH && !leap) finish(true);
  else if (leap && course >= GAME_LENGTH && leapState < 2) finish(false, 'time');
  else if (elapsed >= timeLimit && rookieT && !run.timeSaved && course > GAME_LENGTH * .4) { run.timeSaved = 1; timeLimit += 15; bigCall('+15 SECONDI!');   // v151 · salvataggio dal 40% del percorso, 15 s
    toast('⏱ RODAGGIO: 15 SECONDI IN REGALO, ARRIVA AL RIFUGIO!', 'green'); }   // v138
  else if (elapsed >= timeLimit && firstRun) { timeLimit += 10; rookieT += 10;   // v164 · primo giro in assoluto: il tempo non scade (i secondi in più non danno punti)
    if (!run.firstTime) { run.firstTime = 1; bigCall('TRANQUILLO!'); toast('⏱ PRIMO GIRO: IL TEMPO NON SCADE, ARRIVA AL RIFUGIO', 'green'); } }
  else if (elapsed >= timeLimit) finish(false, 'time');
}

// Schizzi di fango sullo schermo dopo una pozzanghera.
const mudFx = createMud($('game'));
// Tronco preso in pieno: spunta Erika.
let erikaTimer = 0;
// v55 · San Braulio benedice ogni grappa (al massimo una volta ogni 12 s)
let braulioTimer = 0, braulioAt = -99;
function braulio() {
  const el = $('braulio'); if (!el || elapsed - braulioAt < 12) return; braulioAt = elapsed;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(braulioTimer); braulioTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
function erika() {
  const el = $('erika'); if (!el) return;
  const img = el.querySelector('img');
  if (!img.src && FOTO['erika-face']) img.src = FOTO['erika-face'];
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(erikaTimer); erikaTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
function mud(intensity = 1) { mudFx.splash(intensity * (weather.night > .5 ? .4 : 1)); dirtK += intensity * .09; }
// v149 · fango addosso: cresce con pozze, pioggia e fango, si vede sulla moto e sul pilota fino al giro dopo
function dirtStep(dt, route) {
  if (ice || leap) return;
  dirtK += dt * ((route.wet || 0) * .008 + weather.rain * .005 + (P.MODES[mode].ranch ? .003 : 0));
  if (Math.abs(dirtK - dirtShown) > .015) { dirtShown = dirtK; world?.setDirt?.(dirtK); }
}   // v91 · di notte meno fango sullo schermo: si deve vedere la pista
function mudOld() {
  const layer = $('mud');
  layer.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const b = document.createElement('i');
    const size = 50 + Math.random() * 110;
    Object.assign(b.style, { width: size + 'px', height: size * (.7 + Math.random() * .5) + 'px', left: Math.random() * 92 + '%', top: (Math.random() < .5 ? Math.random() * 30 : 55 + Math.random() * 35) + '%', animationDelay: Math.random() * .1 + 's' });
    layer.appendChild(b);
  }
  layer.classList.remove('show'); void layer.offsetWidth; layer.classList.add('show');
}

function drawState() {
  return ({
    mode, vigne: !!P.MODES[mode].vigne, ranch: !!P.MODES[mode].ranch, fork: forkInfo, state, lane, px, vx: vx + (barT > 0 ? Math.sin(elapsed * 4.2) * 2.2 * Math.min(1, barT) : 0), jump, lift: curLift(), jumpPhase: jump > 0 ? 1 - jump / jumpDur : 0, elapsed: course,
    wheelie: wheelie ? 1 : 0, ears: earsOn(), grappa, water: waterT,
    courseScale: GAME_LENGTH / (courseLength(P.MODES[mode].difficulty) * 19.5), objects, invincible, roadTime, wheelPhase, turbo, combo, fxKind, fxSerial,
    gas, wet, magnet, whip, shake, crash, fall: fallT, speed: speedNow,
    riderName: profile.rider, riderNumber: riderNum(),
    livery: raceLivery(), look: P.MODES[mode].look || '', preset: P.MODES[mode].sky, bikeLook: P.currentBike().look, bikeId: P.currentBike().id, parts: P.currentParts(), sight: (bs.sight || 0) + up.eyes * .06, eyes: up.eyes,
    leapPitch: leap && leapState === 2 ? leapPitch : undefined, leapCam: leap && leapState === 2, canyon: leap && canyonX0 !== null ? { x0: canyonX0, len: canyonLen, land: canyonLand } : null,
    gev: gev ? { L: 1 + gevSide * GEV_OFF, z: gevZ, arm: gevArm, t: elapsed } : null,
    ice, drift, driftOn: driftT > 0, snowHit: snowT, trick: trickT > 0 ? 1 - trickT / TRICK_DUR : 0, trickSide, studs: P.currentParts().studs, variant: variantOf(mode),
    rivals: (state === 'playing' || state === 'paused' || state === 'countdown' || state === 'ended' || state === 'continue') ? (gGhost && state !== 'ended' ? [...rivals, gGhost.entry] : rivals) : [], weather,
  });
}
function draw() { const s = drawState(); world?.render(s); if (state === 'playing') recordReplay(s); }

// v97 · REPLAY: gli ultimi 10 secondi del giro (fotografie dello stato a 30 al secondo), da rivedere e da mandare come video
const REPLAY_SEC = 10;
let replayBuf = [], recClock = 0, recLast = 0, replay = null;
function cloneSnap(s) {
  return { ...s, objects: (s.objects || []).map(o => ({ ...o })), rivals: (s.rivals || []).map(r => ({ ...r })), gev: s.gev && { ...s.gev }, canyon: s.canyon && { ...s.canyon }, weather: s.weather && { ...s.weather }, parts: s.parts && { ...s.parts } };
}
function recordReplay(s) {
  const now = performance.now() / 1000;
  if (now - recLast < 1 / 30) return;
  const step = Math.min(now - recLast, .1); recLast = now;
  pushSnap(s, step);
}
function pushSnap(s, step) {
  recClock += step;
  replayBuf.push({ t: recClock, s: cloneSnap(s) });
  while (replayBuf.length && replayBuf[0].t < recClock - REPLAY_SEC) replayBuf.shift();
  for (const p of hlPend.splice(0)) {   // v107.2 · un momento forte finito: si tengono i suoi 4 s per la clip
    if (recClock < p.at + HL_POST) { hlPend.push(p); continue; }
    const frames = replayBuf.filter(f => f.t >= p.at - HL_PRE && f.t <= p.at + HL_POST);
    if (frames.length < 40) continue;
    const near = highlights.find(h => Math.abs(h.at - p.at) < 3.2);
    if (near) { if (near.w >= p.w) continue; highlights.splice(highlights.indexOf(near), 1); }
    highlights.push({ ...p, frames });
    if (highlights.length > 3) highlights.splice(highlights.indexOf(highlights.reduce((a, b) => a.w <= b.w ? a : b)), 1);
  }
}
// v107.2 · CLIP DEL GIRO: i momenti forti (salti perfetti, sorpassi, boccali, botte…) diventano un video verticale da condividere
const HL_PRE = 2.6, HL_POST = 1.4;
let highlights = [], hlPend = [];
function markHighlight(label, w) {
  if (state !== 'playing' || replay || clip) return;
  const last = hlPend[hlPend.length - 1];
  if (last && recClock - last.at < 1.2) { if (w > last.w) Object.assign(last, { label, w }); return; }
  hlPend.push({ label, w, at: recClock });
}
const replayReady = () => replayBuf.length > 30;
function startReplay(rec = false) {
  if (!replayReady() || replay) return;
  replay = { t: replayBuf[0].t, i: 0, speed: 1, rec: rec ? makeRecorder() : null };
  if (rec && !replay.rec) { replay = null; toast('📵 QUESTO TELEFONO NON SA REGISTRARE IL VIDEO', 'red'); return; }
  $('overlay').classList.add('hidden');
  const b = $('replaybar'); b.hidden = false; b.classList.toggle('rec', !!rec);
  $('rpslow').hidden = !!rec; $('rpslow').innerHTML = iconize('🐢 RALLENTA');
  $('rplabel').innerHTML = iconize(rec ? '● REC' : '🎬 REPLAY');
  A.sfx.click?.();
}
function replayStep(dt) {
  const r = replay; r.t += dt * r.speed;
  while (r.i < replayBuf.length - 1 && replayBuf[r.i + 1].t <= r.t) r.i++;
  const snap = replayBuf[r.i].s;
  world?.render(snap);
  if (r.rec) r.rec.frame();
  $('rpfill').style.width = Math.min(100, (r.t - replayBuf[0].t) / (replayBuf[replayBuf.length - 1].t - replayBuf[0].t) * 100) + '%';
  if (r.i >= replayBuf.length - 1) endReplay();
}
function endReplay(cancel = false) {
  const r = replay; if (!r) return;
  replay = null; $('replaybar').hidden = true;
  if (r.rec) r.rec.stop(cancel);
  renderResultAgain();
}
// video: la scena 3D più una fascia EDT, disegnate su una tela 2D che il telefono registra
function makeRecorder() {
  if (!window.MediaRecorder || !canvas.captureStream) return null;
  const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const type = types.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch { return false; } });
  if (!type) return null;
  const W = Math.min(720, canvas.width), H = Math.round(W * canvas.height / canvas.width) & ~1;
  const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
  const g = c2.getContext('2d');
  const stream = c2.captureStream(30), chunks = [];
  let mr; try { mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 3500000 }); } catch { return null; }
  mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const info = lastVideoInfo();
  mr.start(250);
  let cancelled = false;
  mr.onstop = () => { if (cancelled || !chunks.length) return; const ext = type.includes('mp4') ? 'mp4' : 'webm'; offerVideo(new File(chunks, 'giro-easy-replay.' + ext, { type: type.split(';')[0] }), info); };
  return {
    frame() {
      g.drawImage(canvas, 0, 0, W, H);
      const fh = Math.round(H * .13), fs = Math.round(fh * .34);
      const gr = g.createLinearGradient(0, H - fh * 1.6, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.8)');
      g.fillStyle = gr; g.fillRect(0, H - fh * 1.6, W, fh * 1.6);
      g.fillStyle = '#ffcf16'; g.font = `900 ${fs}px Anton, Impact, sans-serif`; g.textBaseline = 'alphabetic';
      g.fillText('EDT · GIRO EASY', fs * .6, H - fh * .55);
      g.fillStyle = '#fff'; g.font = `700 ${Math.round(fs * .62)}px system-ui, sans-serif`;
      g.fillText(info.line, fs * .6, H - fh * .12);
      g.fillStyle = '#e3301c'; g.beginPath(); g.arc(W - fs * 2.9, fs * 1.05, fs * .22, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = `900 ${Math.round(fs * .6)}px system-ui, sans-serif`; g.fillText('REPLAY', W - fs * 2.5, fs * 1.25);
    },
    stop(cancel) { cancelled = cancel; try { mr.stop(); } catch {} },
  };
}
function lastVideoInfo() {
  const md = P.MODES[mode], who = C.getNick() || profile.rider;
  const res = ice ? Math.round(driftM) + ' m di traverso' : leap ? C.fmtJump(leapBest || 0) : run.finishTime ? run.finishTime.toFixed(1).replace('.', ',') + ' s' : score.toLocaleString('it-IT') + ' punti';
  return { line: `${who} · ${md.id === 3 ? 'Sfida del giorno' : md.name} · ${res}`, text: `🎬 ${who} su ${md.id === 3 ? 'Sfida del giorno' : md.name}: ${res}. Guarda che giro! Prova a fare meglio 👉 ` };
}

// ----- v107.2 · clip verticale: intro con la scheda del pilota, i 3 momenti migliori, l'arrivo, il risultato -----
let clip = null;
const CLIP_W = 720, CLIP_H = 1280;
function clipSegments() {
  const segs = [{ kind: 'intro', dur: 1.8 }];
  const hl = [...highlights].sort((a, b) => a.at - b.at);
  for (const h of hl) segs.push({ kind: 'play', frames: h.frames, label: h.label });
  const lastAt = hl.length ? hl[hl.length - 1].at + HL_POST : -99;
  const tail = replayBuf.filter(f => f.t >= Math.max(lastAt, recClock - (hl.length ? 3.2 : 9)));
  if (tail.length > 30) segs.push({ kind: 'play', frames: tail, label: hl.length ? (run.finishTime ? 'AL RIFUGIO!' : 'FINALE') : '' });
  segs.push({ kind: 'outro', dur: 3 });
  return segs;
}
async function startClip() {
  if (!replayReady() || replay || clip) return;
  const sid = duel?.racing ? A.DUEL_STYLE : mode;
  if (!A.clipSongReady(sid)) { toast('PREPARO LA CANZONE PER LA CLIP…', 'gold'); await Promise.race([A.preloadSong(sid), new Promise(r => setTimeout(r, 6000))]); if (replay || clip) return; }
  if (!window.MediaRecorder || !canvas.captureStream) { toast('📵 QUESTO TELEFONO NON SA REGISTRARE IL VIDEO', 'red'); return; }
  const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const type = types.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch { return false; } });
  if (!type) { toast('📵 QUESTO TELEFONO NON SA REGISTRARE IL VIDEO', 'red'); return; }
  const c2 = document.createElement('canvas'); c2.width = CLIP_W; c2.height = CLIP_H;
  const g = c2.getContext('2d');
  const vs = c2.captureStream(30), song = A.clipAudio(duel?.racing ? A.DUEL_STYLE : songOf(mode));
  const stream = new MediaStream([...vs.getVideoTracks(), ...(song ? song.stream.getAudioTracks() : [])]);
  let mr; try { mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4500000 }); } catch { song?.stop(); toast('📵 QUESTO TELEFONO NON SA REGISTRARE IL VIDEO', 'red'); return; }
  const chunks = []; mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const info = clipInfo();
  const photo = new Image(); const k = PHOTOS[profile.rider]; if (k) { photo.src = 'img/piloti/' + k + '.webp'; photo.onerror = () => { photo.onerror = null; photo.src = FOTO[k] || ''; }; }
  const segs = clipSegments(), total = segs.reduce((a, s) => a + (s.dur || (s.frames[s.frames.length - 1].t - s.frames[0].t)), 0);
  clip = { segs, si: 0, t: 0, all: 0, total, g, c2, mr, chunks, info, photo, song, type, cancelled: false };
  mr.onstop = () => { const c = clip || {}; song?.stop(); if (c.cancelled || !chunks.length) return; const ext = type.includes('mp4') ? 'mp4' : 'webm'; offerVideo(new File(chunks, 'giro-easy-clip.' + ext, { type: type.split(';')[0] }), info); };
  $('overlay').classList.add('hidden');
  const b = $('replaybar'); b.hidden = false; b.classList.add('rec'); $('rpslow').hidden = true; $('rplabel').textContent = '● CLIP';
  mr.start(250); A.sfx.click?.();
}
function clipInfo() {
  const md = P.MODES[mode], who = C.getNick() || profile.rider, i = RIDERS.indexOf(profile.rider);
  const big = ice ? Math.round(driftM) + ' m' : leap ? C.fmtJump(leapBest || 0) : run.finishTime ? run.finishTime.toFixed(1).replace('.', ',') + ' s' : score.toLocaleString('it-IT');
  const sub = ice ? 'DI TRAVERSO' : leap ? 'DI SALTO' : run.finishTime ? 'AL RIFUGIO' : 'PUNTI EDT';
  return { who, rider: profile.rider, num: String(riderNum()).padStart(2, '0'), skill: SKILLS[profile.rider]?.name || '', track: md.id === 3 ? 'Sfida del giorno' : md.name,
    big, sub, pos: run.position && !ice && !leap ? run.position + '° SU ' + (rivals.length + 1) : '', pts: Math.floor(score).toLocaleString('it-IT'),
    line: `${who} · ${md.id === 3 ? 'Sfida del giorno' : md.name} · ${big}`, text: `🎬 ${who} su ${md.id === 3 ? 'Sfida del giorno' : md.name}: ${big}${run.position && !ice && !leap ? ' (' + run.position + '°)' : ''}. Battimi se ci riesci 👉 ` };
}
function clipStep(dt) {
  const c = clip, seg = c.segs[c.si];
  c.t += dt; c.all += dt;
  let lt = c.t, done = false;
  if (seg.kind === 'play') {
    const f0 = seg.frames[0].t, f1 = seg.frames[seg.frames.length - 1].t;
    let i = 0; while (i < seg.frames.length - 1 && seg.frames[i + 1].t - f0 <= lt) i++;
    world?.render(seg.frames[i].s);
    done = lt >= f1 - f0;
  } else {
    const ref = (c.segs.find(s => s.kind === 'play') || {}).frames, last = [...c.segs].reverse().find(s => s.kind === 'play')?.frames;
    const fr = seg.kind === 'intro' ? ref?.[0] : last?.[last.length - 1];
    if (fr) world?.render(fr.s);
    done = lt >= seg.dur;
  }
  clipDraw(c, seg, lt);
  $('rpfill').style.width = Math.min(100, c.all / c.total * 100) + '%';
  if (seg.kind === 'outro' && lt > seg.dur - 1) c.song?.fade(1);
  if (done) { c.si++; c.t = 0; if (c.si >= c.segs.length) endClip(false); }
}
function endClip(cancel) {
  const c = clip; if (!c) return;
  c.cancelled = cancel; clip = null; $('replaybar').hidden = true; $('replaybar').classList.remove('rec');
  try { c.mr.stop(); } catch {} if (cancel) c.song?.stop();
  renderResultAgain();
}
// disegno della clip (tela 720×1280): la scena 3D ritagliata in verticale + grafica EDT
function clipDraw(c, seg, lt) {
  const g = c.g, W = CLIP_W, H = CLIP_H, sw = canvas.width, sh = canvas.height;
  let cw = sw, ch = sh; if (sw / sh > W / H) cw = sh * W / H; else ch = sw * H / W;
  g.drawImage(canvas, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, W, H);
  const Y = '#ffcf16', R = '#e3301c', D = 'Anton, Impact, sans-serif', U = '"Barlow Condensed", "Arial Narrow", sans-serif';
  const ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
  const grad = (y0, y1, a0, a1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, `rgba(10,10,8,${a0})`); gr.addColorStop(1, `rgba(10,10,8,${a1})`); g.fillStyle = gr; g.fillRect(0, y0, W, y1 - y0); };
  const slant = (x, y, w, h, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x + h * .35, y); g.lineTo(x + w, y); g.lineTo(x + w - h * .35, y + h); g.lineTo(x, y + h); g.closePath(); g.fill(); };
  g.textBaseline = 'alphabetic';
  if (seg.kind === 'play') {
    grad(0, 190, .75, 0); grad(H - 330, H, 0, .85);
    // testata: EDT e numero del pilota
    slant(28, 40, 300, 54, Y); g.fillStyle = '#111'; g.font = `italic 400 34px ${D}`; g.fillText('EDT · GIRO EASY', 52, 80);
    g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = `italic 400 58px ${D}`; g.fillText(c.info.num, W - 30, 96);
    g.font = `italic 700 26px ${U}`; g.fillStyle = Y; g.fillText(c.info.rider.toUpperCase(), W - 30, 128); g.textAlign = 'left';
    // didascalia del momento
    if (seg.label) {
      const a = ease(lt / .35), x = -60 + a * 60;
      g.globalAlpha = a; g.font = `italic 400 ${seg.label.length > 22 ? 52 : 64}px ${D}`;
      const tw = Math.min(W - 60, g.measureText(seg.label).width + 70);
      slant(x + 24, H - 290, tw, 86, R); g.fillStyle = '#fff'; g.fillText(seg.label, x + 56, H - 224); g.globalAlpha = 1;
    }
    g.font = `italic 700 30px ${U}`; g.fillStyle = '#fffd'; g.fillText(c.info.track.toUpperCase(), 40, H - 120);
    g.fillStyle = Y; g.fillRect(40, H - 104, 120, 6);
  } else {
    g.fillStyle = 'rgba(12,12,10,.72)'; g.fillRect(0, 0, W, H);
    g.save(); g.globalAlpha = .12; g.fillStyle = Y; g.translate(W * .62, 0); g.rotate(.32); g.fillRect(0, -200, 70, H * 1.6); g.restore();
    const a = ease(lt / .5);
    if (seg.kind === 'intro') {
      // scheda del pilota
      const px = 110, py = 210 + (1 - a) * 60, pw = 500, ph = 560;
      g.globalAlpha = a;
      g.save(); g.beginPath(); g.moveTo(px, py); g.lineTo(px + pw, py); g.lineTo(px + pw, py + ph - 40); g.lineTo(px + pw - 40, py + ph); g.lineTo(px, py + ph); g.closePath(); g.clip();
      g.fillStyle = '#1a1b17'; g.fillRect(px, py, pw, ph);
      if (c.photo.complete && c.photo.naturalWidth) g.drawImage(c.photo, px, py, pw, pw);
      const gr = g.createLinearGradient(0, py + pw * .55, 0, py + pw); gr.addColorStop(0, 'rgba(20,21,18,0)'); gr.addColorStop(1, 'rgba(20,21,18,1)'); g.fillStyle = gr; g.fillRect(px, py, pw, pw);
      g.restore();
      g.fillStyle = R; g.fillRect(px, py + pw - 6, pw, 8);
      g.textAlign = 'right'; g.lineWidth = 3; g.strokeStyle = '#fff'; g.font = `italic 400 120px ${D}`; g.strokeText(c.info.num, px + pw - 22, py + 120); g.textAlign = 'left';
      g.fillStyle = '#fff'; g.font = `italic 400 76px ${D}`; g.fillText(c.info.rider.toUpperCase(), px + 24, py + ph + 20 - 4);
      g.fillStyle = Y; g.font = `italic 700 30px ${U}`; g.fillText(c.info.skill.toUpperCase(), px + 26, py + ph + 62);
      g.globalAlpha = ease((lt - .3) / .5);
      slant(60, 1010, 600, 70, Y); g.fillStyle = '#111'; g.font = `italic 400 44px ${D}`; g.fillText(c.info.track.toUpperCase().slice(0, 24), 96, 1061);
      g.fillStyle = '#fff'; g.font = `italic 700 30px ${U}`; g.fillText('ENDURO DRINKING TEAM · GIRO EASY', 64, 1130);
      g.globalAlpha = 1;
    } else {
      g.globalAlpha = a;
      g.fillStyle = Y; g.font = `italic 700 38px ${U}`; g.fillText(c.info.track.toUpperCase(), 60, 300);
      g.fillStyle = '#fff'; g.font = `italic 400 ${c.info.big.length > 8 ? 150 : 190}px ${D}`; g.fillText(c.info.big, 52, 500);
      g.fillStyle = Y; g.font = `italic 400 48px ${D}`; g.fillText(c.info.sub, 60, 566);
      if (c.info.pos) { slant(50, 620, 360, 96, R); g.fillStyle = '#fff'; g.font = `italic 400 64px ${D}`; g.fillText(c.info.pos, 90, 690); }
      g.fillStyle = '#fffc'; g.font = `italic 700 34px ${U}`; g.fillText(c.info.who.toUpperCase() + ' · ' + c.info.pts + ' PUNTI', 60, 780);
      g.globalAlpha = ease((lt - .6) / .5);
      slant(40, 930, 640, 120, Y); g.fillStyle = '#111'; g.font = `italic 400 66px ${D}`; g.fillText('BATTIMI SE CI RIESCI', 80, 1012);
      g.fillStyle = '#fff'; g.font = `700 30px ${U}`; g.fillText(publicGameURL.replace(/^https?:\/\//, '').replace(/\/$/, ''), 60, 1110);
      g.globalAlpha = 1;
    }
  }
}
let replayFile = null;
function offerVideo(file, info) {
  replayFile = { file, info };
  const el = document.createElement('div'); el.className = 'podium vidready'; el.id = 'vidready';
  const url = URL.createObjectURL(file);
  el.innerHTML = `<div class="podbox"><small>IL TUO REPLAY</small><b class="podtitle">VIDEO PRONTO</b>
    <video src="${url}" autoplay loop muted playsinline></video>
    <button class="primary" type="button" id="vidshare"><span>📲 MANDALO NEL GRUPPO</span></button>
    <div class="grow"><a class="linkbtn" id="vidsave" href="${url}" download="${file.name}">salva sul telefono</a><button class="linkbtn" type="button" id="vidclose">chiudi</button></div></div>`;
  topLayer().appendChild(el);
  $('vidclose').onclick = () => { el.remove(); URL.revokeObjectURL(url); };
  $('vidshare').onclick = async () => {
    // v98 · prima il solo video (+ testo), che Android e WhatsApp accettano; se il telefono rifiuta: salva il video e apre WhatsApp col messaggio pronto
    const text = info.text + publicGameURL;
    for (const data of [{ files: [file], text }, { files: [file] }]) {
      if (!navigator.share || !navigator.canShare?.(data)) continue;
      try { await navigator.share(data); return; } catch (e) { if (e?.name === 'AbortError') return; }
    }
    $('vidsave').click();
    toast('💾 VIDEO SALVATO: SCEGLI IL GRUPPO E ALLEGALO DALLA GALLERIA', 'green');
    setTimeout(() => { const a = document.createElement('a'); a.href = waLink(text); a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }, 1200);
  };
}
document.addEventListener('click', e => {
  const id = e.target.closest?.('button')?.id;
  if (id === 'replaybtn') startReplay(false);
  else if (id === 'replayvid') startClip();
  else if (id === 'rpclose') { if (clip) endClip(true); else endReplay(true); }
  else if (id === 'rpslow' && replay) { replay.speed = replay.speed === 1 ? .4 : 1; $('rpslow').innerHTML = iconize(replay.speed === 1 ? '🐢 RALLENTA' : '▶ VELOCITÀ NORMALE'); }
});

let capT = 0, diagStamps = null; const gameEl = $('game');
let menuT = 0, gameVis = true; const ovEl = $('overlay');   // v214 · col menu aperto sopra, la scena dietro (velata) gira a 8 fotogrammi al secondo: il telefono scalda e consuma meno
 try { new IntersectionObserver(es => { gameVis = es[0].isIntersecting; }).observe(gameEl); } catch {}   // v208 · dietro al menu la scena gira a 20 fotogrammi al secondo (prima a pieno ritmo: scaldava e scaricava il telefono) e quasi ferma quando hai scrollato giu' fino ai piloti
function frame(t) {
  if (state === 'next') { last = t; requestAnimationFrame(frame); return; }   // v2 · mentre si corre nella guida nuova il gioco vecchio sta fermo
  // v110.1 · tablet lenti: 30 fotogrammi al secondo fissi (uno ogni due aggiornamenti dello schermo) invece di un ritmo che balla
  if (world?.isUltra?.() && !replay && !clip) { if (t - capT < 25) { requestAnimationFrame(frame); return; } capT = t; }
  if (diagStamps) diagStamps.push(t);
  if ((state === 'paused') !== gameEl.classList.contains('paused')) gameEl.classList.toggle('paused', state === 'paused');   // v112 · in pausa niente comandi di gara sopra il menu   // il test di fluidità conta i fotogrammi veri del gioco
  // v43 · fino a 15 fotogrammi al secondo il gioco va alla stessa velocità (prima sotto i 25 rallentava)
  const dt = Math.min(.066, (t - last) / 1000 || 0);
  last = t;
  pollPad();
  if (replay) { replayStep(dt); mudFx.update(dt); requestAnimationFrame(frame); return; }
  if (clip) { clipStep(dt); mudFx.update(dt); requestAnimationFrame(frame); return; }
  if ((state === 'ready' || state === 'ended') && !diagStamps && !perfOn) { if (t - menuT < (gameVis ? 48 : 500)) { last = t - dt * 1000; requestAnimationFrame(frame); return; } menuT = t; }
  const pa = performance.now();
  update(dt);
  mudFx.update(dt);
  if (state === 'ready' || state === 'ended') roadTime += dt * .25; // il sentiero scorre piano dietro ai menu
  const pb = performance.now();
  if ((state !== 'paused' || !pausedDrawn) && !diagNoDraw) draw();   // v109.6 · in pausa la scena è ferma: basta disegnarla una volta
  pausedDrawn = state === 'paused';
  if (perfOn) { const pc = performance.now(); perfT.js += pb - pa; perfT.gl += pc - pb; perfT.n++; perfHud();
    if (state === 'playing') { if (!perfRun) perfRunReset(); const R = perfRun; if (R.lastT) { const fd = pa - R.lastT; if (fd < 1000) { R.n++; R.ms += fd; R.js += pb - pa; R.gl += pc - pb; if (fd > 50) R.hitch++; if (fd > R.worst) R.worst = fd; R.secN++; R.secMs += fd; if (R.secMs >= 1000) { R.minFps = Math.min(R.minFps, R.secN * 1000 / R.secMs); R.secN = 0; R.secMs = 0; } } } R.lastT = pa; }
    else if (perfRun) perfRun.lastT = 0; }
  requestAnimationFrame(frame);
}

// ---------- Schermate ----------
function levelBar(info) {
  return `<div class="levelbar"><span>LIV ${info.level} · ${info.grade.toUpperCase()}</span><i><b style="width:${Math.round(info.pct * 100)}%"></b></i><small>${info.into}/${info.need} XP</small></div>`;
}
function missionsHTML(runStats = null) {
  return P.ensureMissions().map(m => {
    const p = P.missionProgress(m, runStats);
    return `<li><span class="mtext">${P.missionText(m)}</span><span class="mprog">${m.target > 1 ? ((Number.isInteger(p) ? p : p.toFixed(1)) + '/' + m.target).replace(/\./g, ',') : ''}</span><span class="mxp">+${P.missionXp(m)} XP</span></li>`;
  }).join('');
}
function setMenu(on) { $('game').classList.toggle('menu', on); if (on) $('coach')?.classList.remove('show'); }

// ---------- Officina: si spendono le birre per potenziare moto e pilota ----------
let shopTab = 'upg';
function statBars(st, ideal = '') {   // v149 · sei barre (anche salita e impennata) e il percorso dove la moto rende di più
  const rows = [['VELOCITÀ', st.speed || 0, .18], ['STERZO', st.steer || 0, .3], ['SALTO', st.jump || 0, .2], ['TURBO', st.turbo || 0, .5], ['SALITA', st.climb || 0, .6], ['IMPENNATA', (st.wheelie || 0) / 4, .62]];
  const notes = [st.protect ? 'regge le botte' : '', st.combo ? 'combo più lunghe' : '', st.beers ? '+' + Math.round(st.beers * 100) + '% birre' : '', st.points ? '+' + Math.round(st.points * 100) + '% punti' : ''].filter(Boolean);
  return `<div class="bstats">${rows.map(([n, v, max]) => `<span class="bs"><small>${n}</small><span class="bar"><span class="fill ${v > 0 ? 'up' : v < 0 ? 'down' : ''}" style="width:${Math.max(8, Math.min(100, Math.round(50 + v / max * 50)))}%"></span></span></span>`).join('')}${notes.map(x => `<span class="bnote">${x}</span>`).join('')}${ideal ? `<span class="bideal">🎯 Ideale: ${ideal}</span>` : ''}</div>`;
}
function renderShop(back, tab = shopTab) {
  if (tab === shopTab && $('card').querySelector('.shoptabs')) keepCardScroll = true;
  shopTab = tab;
  state = 'ready'; setMenu(true);
  $('overlay').classList.remove('hidden');
  const lvlNow = P.levelInfo().level;
  const card = (u) => {
    const lvl = P.upgradeLevel(u.id), cost = P.upgradeCost(u.id), can = cost != null && P.profile.beers >= cost;
    return `<div class="upg ${lvl >= P.MAX_UPGRADE ? 'max' : ''}">
      <span class="ui">${u.icon}</span>
      <span class="ut"><b>${u.name}</b><small>${u.desc}</small><i class="pips">${Array.from({ length: P.MAX_UPGRADE }, (_, k) => `<u class="${k < lvl ? 'on' : ''} ${k >= P.LEGEND_FROM ? 'leg' : ''}"></u>`).join('')}</i>${lvl >= P.LEGEND_FROM ? `<em class="legtag">${lvl >= P.MAX_UPGRADE ? 'LEGGENDA COMPLETA' : lvl > P.LEGEND_FROM ? 'LEGGENDA ' + (lvl - P.LEGEND_FROM) + '/3' : 'PROSSIMO: LIVELLI LEGGENDA'}</em>` : ''}</span>
      <span class="ubtns"><button type="button" class="buy" data-buy="${u.id}" ${can ? '' : 'disabled'}>${cost == null ? 'MAX' : cost + ' 🍺'}</button>${lvl ? `<button type="button" class="sell" data-sell="${u.id}" title="Togli un livello e riprendi l'80% delle birre">− 1 · +${P.upgradeRefund(u.id)} 🍺</button>` : ''}</span>
    </div>`;
  };
  const cur = P.currentBike();
  const bikeCard = b => {
    const owned = P.ownsBike(b.id), inUse = cur.id === b.id, locked = lvlNow < b.level, can = owned || (!locked && P.profile.beers >= b.price);
    const label = inUse ? 'IN SELLA' : owned ? 'USA' : b.shadow && !owned ? '🔒 MEDAGLIA SU ICE' : b.analk && !owned ? '🔒 MEDAGLIA AL RANCH' : locked ? '🔒 LIV ' + b.level : b.price + ' 🍺';
    return `<div class="upg bikecard ${inUse ? 'max' : ''} ${b.boanal ? 'boanal' : ''}"><span class="ui bimg"><img src="img/bike-${b.id}.webp?t=${b.id === 'purcello' ? 2 : 1}" alt="${b.name}" loading="lazy"></span>
      <span class="ut"><b>${b.name}</b><small>${b.desc}</small>${statBars(b.stats, b.ideal)}</span>
      <button type="button" class="buy" data-bike="${b.id}" ${inUse || !can ? 'disabled' : ''}>${label}</button></div>`;
  };
  const parts = P.currentParts();
  const partRow = p => `<div class="ugroup">${p.name}</div><div class="chips">${p.items.map(it => {
    const owned = P.ownsPart(p.slot, it.id), on = parts[p.slot].id === it.id, can = owned || P.profile.beers >= it.price;
    return `<button type="button" class="chip ${on ? 'on' : ''} ${it.boanal || it.factory ? 'boanal' : ''}" data-part="${p.slot}:${it.id}" ${!on && !can ? 'disabled' : ''}>${it.color ? `<i style="background:${it.color}"></i>` : ''}<span>${it.name}${it.stats ? `<em class="chipstat">${P.statLabel(it.stats)}</em>` : ''}</span><small>${on ? '✔' : owned ? 'USA' : it.price + ' 🍺'}</small></button>`;
  }).join('')}</div>`;
  const studs = P.PARTS.find(p => p.slot === 'studs');
  const studCard = it => {
    const owned = P.ownsPart('studs', it.id), on = parts.studs.id === it.id, can = owned || P.profile.beers >= it.price;
    const g = it.stats?.grip || 0, d = it.stats?.drift || 0;
    return `<div class="upg bikecard ${on ? 'max' : ''} ${it.boanal || it.factory ? 'boanal' : ''}"><span class="ui">${it.factory ? '🏁' : it.boanal ? '💎' : it.id === 'none' ? '🛞' : '❄'}</span>
      <span class="ut"><b>${it.name}</b><small>${it.desc || ''}</small><div class="bstats"><span class="bs"><small>GRIP</small><span class="bar"><span class="fill ${g ? 'up' : ''}" style="width:${Math.min(100, Math.max(8, Math.round(g / .8 * 100)))}%"></span></span></span><span class="bs"><small>DERAPATA</small><span class="bar"><span class="fill ${d ? 'up' : ''}" style="width:${Math.min(100, Math.max(8, Math.round(d / .62 * 100)))}%"></span></span></span></div></span>
      <button type="button" class="buy" data-part="studs:${it.id}" ${on || !can ? 'disabled' : ''}>${on ? 'MONTATI' : owned ? 'MONTA' : it.price + ' 🍺'}</button></div>`;
  };
  const tabs = [['upg', '🔧 POTENZIAMENTI'], ['bikes', '🏍 MOTO'], ['parts', '🎨 ACCESSORI'], ['ice', '❄ CHIODI'], ['style', '✨ STILE']];
  $('card').innerHTML = `<div class="eyebrow">OFFICINA EDT · SPENDI LE BIRRE</div>
    <h1 class="shoptitle">${tab === 'style' ? 'FATTI<br><em>NOTARE.</em>' : tab === 'ice' ? 'CHIODI PER<br><em>ICE SCROPHY.</em>' : tab === 'bikes' ? 'SCEGLI<br><em>LA MOTO.</em>' : tab === 'parts' ? 'FALLA<br><em>TUA.</em>' : 'POTENZIA<br><em>MOTO E PILOTA.</em>'}</h1>
    <div class="wallet">🍺 <b>${P.profile.beers}</b> birre in cassa<small class="insella">In sella: ${cur.icon} ${cur.name}</small>${Object.keys(P.currentStats()).length ? `<small class="totstat">In gara: ${P.statLabel(P.currentStats())}</small>` : ''}</div>
    <div class="shoptabs">${tabs.map(([k, n]) => `<button type="button" class="${k === tab ? 'active' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
    ${(tab === 'parts' || tab === 'style') && P.partsRefundValue(tab) ? `<div class="respec"><span><b>${tab === 'style' ? 'Stile da rifare?' : 'Accessori da rifare?'}</b><small>Torna tutto ${tab === 'style' ? 'di serie (casco, fiamma, festa)' : 'di serie'} e riprendi l'80% delle birre spese. ${tab === 'style' ? 'Le collezioni ripartono da zero.' : ''}</small></span><button type="button" class="secondary" id="respecparts"><span>AZZERA · +${P.partsRefundValue(tab)}</span>${icon('beer')}</button></div>` : ''}
    ${tab === 'upg' && P.refundAllValue() ? `<div class="respec"><span><b>Vuoi cambiare strada?</b><small>Togli i potenziamenti e riprendi l'80% delle birre: poi potenzi altro o compri un'altra moto.</small></span><button type="button" class="secondary" id="respec"><span>RICOMINCIA · +${P.refundAllValue()}</span>${icon('beer')}</button></div>` : ''}
    ${tab === 'upg' ? ['MOTO', 'PILOTA', 'SPECIALI'].map(g => `<div class="ugroup">${g === 'SPECIALI' ? 'SPECIALI · PER CHI HA FINITO TUTTO' : g}</div><div class="upgs">${P.UPGRADES.filter(u => u.group === g).map(card).join('')}</div>`).join('')
      : tab === 'bikes' ? `<div class="upgs">${P.BIKES.map(bikeCard).join('')}</div><p class="tip">Ogni moto cambia davvero la guida. I potenziamenti valgono per tutte.</p>`
      : tab === 'style' ? `${P.PARTS.filter(p => p.style).map(partRow).join('')}<p class="tip">Lo stile non dà vantaggi in gara: si vede e basta (in gara, nel garage e al traguardo).</p>
        <div class="ugroup">🏆 COLLEZIONI · COMPLETALE PER UN TITOLO E UN PREMIO</div><div class="colls">${P.COLLECTIONS.map(c => { const pr = P.collectionProgress(c), done = pr.have >= pr.tot; return `<div class="coll ${done ? 'done' : ''}"><span class="ci">${c.icon}</span><span class="ct"><b>${c.name}</b><small>${c.desc} · premio ${c.prize} 🍺</small><span class="cbar"><span style="width:${Math.round(pr.have / pr.tot * 100)}%"></span></span></span><em>${done ? '✔' : pr.have + '/' + pr.tot}</em></div>`; }).join('')}</div>`
      : tab === 'ice' ? `<div class="upgs">${studs.items.map(studCard).join('')}</div><p class="tip">I chiodi contano solo su Ice Scrofy: <b>grip</b> = la moto tiene la linea e non finisce nel muro di neve; <b>derapata</b> = più punti per ogni traverso.</p>`
      : `${P.PARTS.filter(p => !p.ice && !p.style).map(partRow).join('')}<p class="tip">Gli accessori si vedono sulla moto (e dietro a questo menu). Una volta comprati restano tuoi.</p>`}
    <p class="tip">Le birre si guadagnano raccogliendole in gara (+20 se arrivi al rifugio, +10 per ogni missione). Sul <b>percorso della settimana</b> (${P.MODES.find(m => m.id === P.weeklyTrack())?.name}) valgono il doppio.</p>
    <div class="actions"><button class="primary big" id="shopgo">PARTI</button><button class="secondary" id="shopback">INDIETRO</button></div>`;
  iconizeEl($('card'));
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { A.sfx.click(); renderShop(back, b.dataset.tab); });
  document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    if (P.buyUpgrade(b.dataset.buy)) { A.unlock(); A.sfx.power(); renderShop(back); renderSide(); starterTick('upgrade'); }
  });
  // v109.4 · togli un livello (80% delle birre indietro) o ricomincia da capo con due tocchi (il primo chiede conferma)
  document.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => { const r = P.sellUpgrade(b.dataset.sell); if (r) { A.unlock(); A.sfx.click(); toast(`+${r} 🍺 TORNATE IN CASSA`, 'gold'); renderShop(back); renderSide(); } });
  if ($('respec')) $('respec').onclick = () => {
    const b = $('respec');
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.classList.add('hot'); b.innerHTML = `<span>SICURO? TOCCA ANCORA · +${P.refundAllValue()}</span>${icon('beer')}`; setTimeout(() => { if (b.isConnected && b.dataset.sure) { delete b.dataset.sure; b.classList.remove('hot'); b.innerHTML = `<span>RICOMINCIA · +${P.refundAllValue()}</span>${icon('beer')}`; } }, 4000); return; }
    const r = P.resetUpgrades(); A.unlock(); A.sfx.power(); toast(`POTENZIAMENTI TOLTI: +${r} 🍺 IN CASSA`, 'gold'); renderShop(back); renderSide();
  };
  if ($('respecparts')) $('respecparts').onclick = () => {   // v128 · azzera accessori o stile (due tocchi: il primo chiede conferma)
    const b = $('respecparts');
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.classList.add('hot'); b.innerHTML = `<span>SICURO? TOCCA ANCORA</span>${icon('beer')}`; setTimeout(() => { if (b.isConnected && b.dataset.sure) { delete b.dataset.sure; b.classList.remove('hot'); b.innerHTML = `<span>AZZERA · +${P.partsRefundValue(tab)}</span>${icon('beer')}`; } }, 3500); return; }
    const r = P.resetParts(tab); A.unlock(); A.sfx.power(); toast(`${tab === 'style' ? 'STILE' : 'ACCESSORI'} AZZERATI: +${r} 🍺 IN CASSA`, 'gold'); renderShop(back, tab); renderSide();
  };
  document.querySelectorAll('[data-bike]').forEach(b => b.onclick = () => {
    const was = P.ownsBike(b.dataset.bike);
    if (P.buyBike(b.dataset.bike)) { A.unlock(); was ? A.sfx.click() : A.sfx.power(); if (!was) toast('🏍 NUOVA MOTO: ' + P.currentBike().name.toUpperCase(), 'gold'); renderShop(back); renderSide(); }
  });
  document.querySelectorAll('[data-part]').forEach(b => b.onclick = () => {
    const [slot, id] = b.dataset.part.split(':'), was = P.ownsPart(slot, id);
    if (P.buyPart(slot, id)) { A.unlock(); was ? A.sfx.click() : A.sfx.power(); renderShop(back); renderSide(); }
  });
  $('shopgo').onclick = start;
  $('shopback').onclick = back;
  { const got = P.claimCollections(); if (got.length) { const c = got[0]; A.sfx.fanfare?.(); bigCall(c.icon + ' COLLEZIONE COMPLETA!'); toast(`🏅 ${c.name.toUpperCase()}: +${c.prize} 🍺 E IL TITOLO ACCANTO AL PILOTA`, 'gold'); renderShop(back); } }
}
// v129 · chi non ha mai potenziato e ha già le birre: invito chiaro a passare in Officina
function shopNudgeHTML() {
  if (P.totalUpgrades() > 0 || (P.profile.totals?.runs || 0) < 2 || P.profile.beers < P.cheapestUpgrade()) return '';
  return `<button type="button" class="shopnudge" id="shopnudge">${icon('wrench')}<span><small>HAI ${P.profile.beers} BIRRE DA SPENDERE</small><b>Potenzia la moto in Officina</b><em>con ${P.cheapestUpgrade()} birre il motore va più forte: arrivi prima al rifugio</em></span>${icon('chevrons')}</button>`;
}
// v129 · missioni del pilota nuovo in home (spariscono quando sono finite)
function starterHTML() {
  const s = P.starter(); if (!s || s.seen) return '';
  const done = P.STARTER.filter(m => s.d[m.id]).length;
  if (s.claimed) return '';
  const nx = P.STARTER.find(m => !s.d[m.id]);   // v214 · menu piu' corto: si vede solo la prossima missione, la lista si apre toccando
  return `<details class="starter"><summary class="sthead"><small>MISSIONI DEL PILOTA NUOVO</small><b>${done}/${P.STARTER.length}</b>${nx ? `<span class="stnext">${icon(nx.icon)} ${nx.name} <i>›</i></span>` : ''}</summary>
    <ul>${P.STARTER.map(m => `<li class="${s.d[m.id] ? 'ok' : ''}">${icon(s.d[m.id] ? 'check' : m.icon)}<span>${m.name}</span></li>`).join('')}</ul>
    <p class="stprize">${icon('shirt')} In premio: la maglia <b>Debuttante EDT</b></p></details>`;
}
function starterTick(id) {
  const r = P.markStarter(id); if (!r) return;
  const m = P.STARTER.find(x => x.id === id);
  if (r === 'all') setTimeout(() => toast('🎓 MISSIONI FINITE! MAGLIA «DEBUTTANTE EDT» SBLOCCATA NEL GARAGE', 'gold'), 1200);
  else toast('✅ MISSIONE FATTA: ' + m.name.toUpperCase(), 'green');
}
// v127 · Christmas Madness: banner in home durante l'evento (tocca e vai sul percorso)
// v130 · STELLE, VOLATA e CAMPIONATO EDT
const starsHTML = (n, cls = '') => `<span class="stars ${cls}" aria-label="${n} stelle su 3">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">${icon('star')}</i>`).join('')}</span>`;
const fmtS = s => s.toFixed(1).replace('.', ',');
function starGoal(m) {
  const n = P.starsFor(m), t = P.starTimes(m);
  return n >= 3 ? 'TUTTE E TRE: SEI UN MANICO' : n === 2 ? `3ª STELLA: SOTTO I ${t.gold} s SENZA CADUTE` : n === 1 ? `2ª STELLA: SOTTO I ${t.silver} s` : '1ª STELLA: ARRIVA AL RIFUGIO';
}
const SWEAT_LINES = ['SUDORE NEGLI OCCHI!', 'UMIDITÀ AL 110%', 'IL CASCO È UNA SAUNA', 'MAGLIA DA STRIZZARE', 'ACQUA SOPRA, FANGO SOTTO', 'CHI HA DETTO GIRO EASY?'];
function sweatFx() { const gm = $('game'); gm.classList.remove('sweat'); void gm.offsetWidth; gm.classList.add('sweat'); pop('💦 ' + SWEAT_LINES[Math.floor(rng() * SWEAT_LINES.length)], 'small'); setTimeout(() => gm.classList.remove('sweat'), 2700); }
function volataShow(t, cls = '') {
  let el = $('volata');
  if (!t) { if (el) el.hidden = true; return; }
  if (!el) { el = document.createElement('div'); el.id = 'volata'; $('game').appendChild(el); }
  el.hidden = false; el.className = 'volata ' + cls; if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = t; }
}
function volataTick() {
  if (state !== 'playing' || ice || leap || tut || !rivals.length || course < GAME_LENGTH - 10 || course >= GAME_LENGTH) { if (volata) { volata = 0; A.musicRush(false); } if (!ristShown) volataShow(null); return; }
  let r = null; for (const x of rivals) if (!r || Math.abs(x.gap) < Math.abs(r.gap)) r = x;
  const sec = Math.abs(r.gap) / Math.max(5, kmh * 19.5 / 31), close = sec < (volata ? 5 : 3.5);
  if (!close) { if (volata) { volata = 0; A.musicRush(false); } volataShow(null); return; }
  if (!volata) { volata = 1; A.musicRush(true); if (!run.volataCall) { run.volataCall = 1; bigCall('VOLATA FINALE!'); voice('Dai gas, volata!', true); buzz([20, 40, 20]); } }
  const nm = r.name.toUpperCase(), ahead = r.gap > 0;
  volataShow(`<small>VOLATA</small><span>${ahead ? 'DAVANTI' : 'DIETRO'} <b>${nm}</b></span><em>${ahead ? '+' : '−'}${fmtS(sec)} s</em>`, ahead ? 'chase' : 'lead');
}
const champName = n => n === '__me' ? profile.rider : n;
const champRank = c => Object.entries(c.pts).sort((a, b) => b[1] - a[1] || (a[0] === '__me' ? -1 : b[0] === '__me' ? 1 : 0));
const champPos = c => champRank(c).findIndex(e => e[0] === '__me') + 1;
function champTable(c, before) {
  return `<ol class="champtable">${champRank(c).map(([n, pt], k) => { const d = before ? pt - (before[n] || 0) : 0; return `<li class="${n === '__me' ? 'me' : ''}"><i>${k + 1}°</i>${avatarHTML(champName(n))}<span>${champName(n)}${n === '__me' ? ' <small>TU</small>' : ''}</span>${d ? `<em>+${d}</em>` : ''}<b>${pt}</b></li>`; }).join('')}</ol>`;
}
function champFinish(win) {
  const c0 = P.champ(); if (!c0) return null;
  const before = { ...c0.pts }, ent = rivals.map(r => ({ n: r.name, g: r.gap })).concat({ n: '__me', g: 0 }).sort((a, b) => b.g - a.g);
  let order = nextRes?.ord ? v2Order(c0, nextRes.ord) : ent.map(e => e.n); if (!win) order = order.filter(n => n !== '__me').concat('__me');
  const c = P.champRecord(order, !win);
  return { c, before, race: c.i, pos: order.indexOf('__me') + 1, dnf: !win };
}
function champChipHTML() {
  const c = P.champ(), tot = P.totalStars();
  return `<div class="homeduo"><button class="champchip ${c ? 'on' : ''}" id="champchip" type="button">${icon('trophy')}<span><small>CAMPIONATO EDT</small><b>${c ? `GARA ${c.i + 1} DI ${c.tracks.length} · SEI ${champPos(c)}°` : '5 GARE · 3 RIVALI · 1 COPPA'}</b></span></button>
    <button class="starchip" id="starchip" type="button">${icon('star')}<span><small>STELLE</small><b>${tot}<i>/${P.maxStars()}</i></b></span></button>
    <button class="radiochip" id="radiochip" type="button">${icon('speaker')}<span><small>RADIO</small><b>EDT</b></span></button></div>`;
}
function renderStars() {
  state = 'ready'; setMenu(true); $('overlay').classList.remove('hidden');
  const tot = P.totalStars(), nx = P.STAR_PRIZES.find(z => tot < z.at), lv = P.levelInfo().level;
  $('card').innerHTML = `<div class="eyebrow">TRE STELLE PER PERCORSO</div><h1 class="shoptitle">${tot} STELLE<br><em>SU ${P.maxStars()}.</em></h1>
    <p class="starlegend">${starsHTML(1, 'mini')} arrivi al rifugio · ${starsHTML(2, 'mini')} tempo d'argento · ${starsHTML(3, 'mini')} tempo d'oro senza cadute</p>
    <div class="starprizes">${P.STAR_PRIZES.map(z => `<div class="${tot >= z.at ? 'got' : ''}"><b>${z.at}</b>${icon('star')}<span>${z.text}</span>${tot >= z.at ? icon('check') : ''}</div>`).join('')}</div>
    ${nx ? `<p class="starnext">Prossimo premio tra <b>${nx.at - tot} stelle</b>.</p>` : ''}
    <div class="starlist">${P.STAR_MODES.map(m => { const md = P.MODES[m], open = P.isUnlocked(md, lv), t = P.starTimes(m); return `<button type="button" class="starrow ${open ? '' : 'locked'}" data-star="${m}"><span><b>${md.name}</b><small>${open ? `argento ${t.silver} s · oro ${t.gold} s` : P.lockText(md)}</small></span>${starsHTML(P.starsFor(m))}</button>`; }).join('')}</div>
    <button class="secondary" id="starback" type="button">⬅ MENU</button>`;
  iconizeEl($('card'));
  $('starback').onclick = () => { A.sfx.click(); renderReady(); };
  document.querySelectorAll('[data-star]').forEach(b => b.onclick = () => { const md = P.MODES[+b.dataset.star]; if (!P.isUnlocked(md)) { toast('🔒 ' + P.lockText(md).toUpperCase(), 'red'); return; } A.sfx.click(); mode = md.id; profile.mode = mode; P.save(); renderReady(); renderSide(); });
}
function renderChamp() {
  champRun = false; state = 'ready'; setMenu(true); $('overlay').classList.remove('hidden');
  const c = P.champ(), last = P.lastChamp();
  if (!c) {
    const open = P.champOpen();
    $('card').innerHTML = `<div class="eyebrow">CAMPIONATO EDT</div><h1 class="shoptitle">5 GARE.<br><em>UNA COPPA.</em></h1>
      <p>Cinque percorsi di fila contro gli stessi tre piloti dell'EDT. A ogni arrivo <b>10 punti</b> al primo, 6 al secondo, 4 al terzo, 2 al quarto. Chi non arriva al rifugio fa zero.</p>
      <div class="champprize"><span>${icon('trophy')} CAMPIONE <b>+400 🍺</b></span><span>2° <b>+200</b></span><span>3° <b>+100</b></span></div>
      ${P.profile.champWins ? `<p class="champwins">${icon('crown')} Campionati vinti: <b>${P.profile.champWins}</b></p>` : ''}
      ${last?.over && !last.quit ? `<p class="champlast">Ultimo campionato: <b>${champPos(last)}°</b> con ${last.pts.__me} punti.</p>` : ''}
      ${open ? `<button class="primary big" id="champgo" type="button"><span>INIZIA IL CAMPIONATO</span>${icon('chevrons')}</button>` : `<p class="champlock">${icon('lock')} Si apre al livello ${P.champLevel()}: servono almeno 3 percorsi aperti.</p>`}
      <button class="secondary" id="champback" type="button">⬅ MENU</button>`;
  } else {
    const md = P.MODES[c.tracks[c.i]];
    $('card').innerHTML = `<div class="eyebrow">CAMPIONATO EDT · GARA ${c.i + 1} DI ${c.tracks.length}</div><h1 class="shoptitle">${c.i ? 'PROSSIMA:' : 'SI PARTE:'}<br><em>${md.name.toUpperCase()}.</em></h1>
      <ol class="champtracks">${c.tracks.map((m, k) => `<li class="${k < c.i ? 'done' : k === c.i ? 'now' : ''}"><i>${k + 1}</i>${P.MODES[m].short}</li>`).join('')}</ol>
      ${champTable(c)}
      <button class="primary big" id="champgo" type="button"><span class="st"><span>VIA ALLA GARA ${c.i + 1}</span><small>${md.name} · ${md.limit} s</small></span>${icon('chevrons')}</button>
      <button class="secondary" id="champback" type="button">⬅ MENU</button>
      <button class="linkbtn champquit" id="champquit" type="button">ABBANDONA IL CAMPIONATO</button>`;
  }
  iconizeEl($('card'));
  $('champback').onclick = () => { A.sfx.click(); renderReady(); };
  if ($('champquit')) $('champquit').onclick = e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'SICURO? TOCCA ANCORA E PERDI I PUNTI'; return; } P.champQuit(); renderChamp(); };
  if ($('champgo')) $('champgo').onclick = () => {
    A.unlock(); A.sfx.click();
    let cc = P.champ(); if (!cc) { cc = P.champStart(['Il Gabbah', 'Angelo', 'Miti', 'Costa', 'Linus', 'Purcello', 'Mirco', 'Renard', 'Gusta', 'Alex', 'Erika', 'Maggie'], profile.rider);   /* v2 · v167: tre avversari a caso tra i piloti EDT che parlano, fissi per tutto il campionato */ renderChamp(); return; }
    mode = cc.tracks[cc.i]; profile.mode = mode; P.save();
    if (duel) duel.racing = false;
    renderReady(); champRun = true; start();
  };
}
// v150 · NOVITÀ: alla prima apertura dopo un aggiornamento, cosa è cambiato (anche le versioni saltate)
const NEWS = {
  240: [['📻', 'Radio EDT in diretta', 'col tasto 📻 nel menu, o in gara accanto alla pausa, puoi correre con la radio vera al posto delle canzoni del gioco: serve internet, e se la rete cade tornano le canzoni']],
  229: [['🍺', 'Birre a ogni giro', 'su Ice Scrofy, Gusta Ranch, Fest e Christmas Madness i boccali tornano anche al secondo giro'],
    ['🏁', 'Missioni', 'il tasto MISSIONI adesso apre la lista in primo piano'],
    ['🏆', 'Il tuo nome in classifica', 'lo scegli anche dalla pagina Classifica, e se sei fuori dai primi 10 vedi quanti punti ti mancano']],
  214: [['🏁', 'Posizione grande in gara', 'in alto vedi subito se sei 1°, 2°… e sotto chi hai davanti e quanti secondi ti mancano'],
    ['📸', 'Le foto del giro', 'a fine gara trovi la foto del tuo salto più lungo e della caduta più veloce, pronte da mandare nel gruppo (e se vuoi anche il video: lo accendi in Impostazioni)'],
    ['🌲', 'Piantato nel bosco?', 'dopo 3 secondi fermo fuori dal sentiero tocca RIENTRA: torni in pista con 2 secondi in più'],
    ['🚀', 'Salti più veri', 'i dossi non ti sparano più in cielo: si vola lungo, non alto'],
    ['🎮', 'Joypad', 'da computer si guida anche col joypad: stick per sterzare, RT gas, LT freno, X impenna']],
  209: [['📻', 'Canzoni nuove in radio', 'a Christmas Madness ogni giro suona una delle tre canzoni di Natale, il Leventino Vietnam ha The Saviour; nella Radio EDT del menu ci sono anche Christmas Madness 2, Christmas Madness Irish e The Saviour']],
  201: [['🌕', 'Spilla Very Ignorant Person', 'a 100 voli dalla moto sblocchi il trofeo e il codice per la spilla vera (40 pezzi): mandalo al Gabbah su WhatsApp e la spilla è tua']],
  200: [['👍', 'Sterzo col pollice', 'nuovo modo di guidare: tieni il pollice sul GAS e scorri a destra e sinistra per sterzare. Lo accendi in Impostazioni › STERZO COL POLLICE SUL GAS']],
  187: [['🖤', 'Aprilia RX 50 di Maggie', 'il due tempi 50 di Maggie, in regalo per tutti: lento sul dritto, ma gira e impenna come nessuna. In gara Maggie corre con lei']],
  170: [['🔓', 'Moto sbloccata', 'quando sblocchi una moto bonus adesso te lo dice un riquadro, e puoi salirci subito']],
  169: [['🦄', 'Anal K di Gusta', 'la KTM 450 di Gusta dopo lo scherzo: prendi una medaglia al Gusta Ranch e te la trovi in garage']],
  166: [['🏍', 'Guida nuova in 3D', 'piste vere, ricalcate dalle tracce GPS dei nostri giri'],
    ['🗺', 'Cef Adventure', 'da Piacenza a Rapallo, e a fine giro si dorme in spiaggia con le tende'],
    ['⚡', 'Piste rifatte', 'Angelo Potter con la saetta, Notturna con le frontali, Fest al tramonto coi fuochi d’artificio'],
    ['🏆', 'Stagione 12', 'record e classifiche ripartono da zero, tutti alla pari'],
    ['🔧', 'MotoFogna, Valle Argentera e MontaFiga', 'tornano presto, rifatte in 3D']],
  164: [['🏁', 'Primo giro più facile', 'chi comincia parte subito con un Giro easy vero; la scuola di enduro resta in Home per chi la vuole'],
    ['⏱', 'Riprova con +10 secondi', 'finché non sei arrivato tre volte al rifugio, dopo un giro perso il tasto grande ti regala 10 secondi']],
  163: [['🏍️', 'Pilota più vero', 'sposta il peso in frenata e in discesa, guarda dentro la curva, mette giù il piede nelle curve strette'],
    ['💥', 'Cadute nuove', 'niente più manichino: in volo braccia e gambe si agitano'],
    ['✨', 'Moto più viva', 'sospensioni che lavorano in frenata e nei salti, fango che si accumula durante il giro']],
  162: [['🤧', 'Coppa Piagnina', 'tocca TROVA UNA SCUSA quando perdi: la scusa va nel gruppo e sali nella classifica dei piagnoni'],
    ['👑', 'Sfottò sempre diversi', 'frasi nuove per sfottere il campione, e il campione può rispondere ai piagnoni'],
    ['😤', 'I compagni ti accusano', 'superali e ti diranno che hai le patch']],
  149: [['🏍', 'Ogni moto ha il suo carattere', 'sei barre vere (velocità, sterzo, salto, turbo, salita, impennata) e il percorso dove rende di più'],
    ['🤸', 'Trucchi in volo', 'premi SALTA quando sei in aria: punti extra, ma se atterri a metà cadi'],
    ['😵', 'Compagni più vivi', 'cadono, ti chiudono la traiettoria e ti sfottono'],
    ['💩', 'Fango addosso', 'nei percorsi bagnati moto e pilota si sporcano sempre di più'],
    ['☁', 'Progressi online', 'cambi telefono? metti nome e codice pilota e ritrovi tutto'],
    ['🎚', 'Sterzo regolabile e Riparti da capo', 'nelle impostazioni e in pausa']],
  150: [['🎯', 'Moto giusta = +10% punti', 'ogni moto ha i suoi percorsi: guarda il 🎯 sul percorso e nel garage'],
    ['🎁', 'Regalo della stagione 11', 'arriva al rifugio entro il {gift}: maglia «Stagione 11» + birre'],
    ['🏍', 'La moto in classifica', 'accanto al nome vedi con che moto ti hanno battuto'],
    ['🎄', 'Christmas Madness', 'si apre il 1° dicembre']],
};
const NEWS_KEY = 'edt-news-seen';
let newsTried = false;
function maybeNews() {
  if (newsTried) return; newsTried = true;
  let seen = 0; try { seen = Number(localStorage.getItem(NEWS_KEY)) || 0; } catch {}
  const mark = () => { try { localStorage.setItem(NEWS_KEY, String(GAME_VERSION)); } catch {} };
  if (seen >= GAME_VERSION) return;
  if (!(P.profile.totals?.runs > 0)) { mark(); return; }   // chi gioca per la prima volta non ha niente di «nuovo»
  const vs = Object.keys(NEWS).map(Number).filter(v => v > (seen || 148) && v <= GAME_VERSION).sort((a, b) => b - a);
  const items = vs.flatMap(v => NEWS[v]).slice(0, 8);
  if (!items.length) { mark(); return; }
  setTimeout(() => {
    if (state !== 'ready' || document.querySelector('.podium.open, .chestpop, #restorepop')) { newsTried = false; return; }
    mark(); showNews(items);
  }, 1400);
}
// v170 · MOTO SBLOCCATA: un riquadro vero, non una scritta che passa. Vale per le moto bonus (Shadow chiodata, Anal K di Gusta); se l'hai sbloccata e non l'hai visto, te lo dice alla prima apertura
const UNLOCK_BIKES = { shadow: 'con la medaglia su Ice Scrofy', analk: 'con la medaglia al Gusta Ranch', purcello: 'in regalo per tutti', domiangelo: 'in regalo per tutti', ktmmiti: 'in regalo per tutti', xr600: 'in regalo per tutti', dr350: 'in regalo per tutti', harleyjohn: 'in regalo per tutti', vstronz: 'in regalo per tutti', rx50: 'in regalo per tutti' };
function maybeUnlock() {
  if ($('unlockpop') || $('newspop')) return;
  const nuove = Object.keys(UNLOCK_BIKES).filter(id => { let seen = '1'; try { seen = localStorage.getItem('edt-unlock-seen:' + id); } catch {} return P.ownsBike(id) && !seen && P.BIKES.some(x => x.id === id); });
  if (nuove.length === 1) showUnlock(nuove[0]); else if (nuove.length > 1) showUnlockMany(nuove);   // v199 · più moto insieme = un riquadro solo, non uno dopo l'altro
}
function showUnlockMany(ids) {
  ids.forEach(id => { try { localStorage.setItem('edt-unlock-seen:' + id, '1'); } catch {} });
  let pick = null;
  const el = document.createElement('div'); el.className = 'podium chestpop newspop'; el.id = 'unlockpop';
  el.innerHTML = `<div class="podbox chestbox"><small>🔓 ${ids.length} MOTO IN GARAGE</small><b class="podtitle">MOTO SBLOCCATE!</b>
    <p>Tocca quella che vuoi usare subito: le altre ti aspettano in garage.</p>
    <div class="unlockgrid">${ids.map(id => { const b = P.BIKES.find(x => x.id === id); return `<button type="button" data-id="${id}"><img src="img/bike-${id}.webp?t=${id === 'purcello' ? 2 : 1}" alt="" loading="lazy"><b>${b.name}</b><small>${UNLOCK_BIKES[id]}</small></button>`; }).join('')}</div>
    <button class="primary" type="button" id="unlockgo"><span>OK</span></button></div>`;
  (document.fullscreenElement || document.webkitFullscreenElement || document.body).appendChild(el); requestAnimationFrame(() => el.classList.add('open'));
  try { A.sfx.power(); } catch {}
  const close = () => { el.remove(); };
  el.addEventListener('click', e => { if (e.target === el) close(); });
  el.querySelectorAll('.unlockgrid button').forEach(btn => btn.onclick = () => {
    A.sfx.click(); pick = btn.dataset.id;
    el.querySelectorAll('.unlockgrid button').forEach(x => x.classList.toggle('on', x === btn));
    $('unlockgo').querySelector('span').textContent = 'USA ' + P.BIKES.find(x => x.id === pick).name.toUpperCase();
  });
  $('unlockgo').onclick = () => { A.sfx.click(); if (pick && P.currentBike().id !== pick) { const b = P.BIKES.find(x => x.id === pick); P.buyBike(pick); toast('🏍 IN SELLA: ' + b.name.toUpperCase(), 'gold'); try { renderSide(); } catch {} } close(); };
}
function showUnlock(id) {
  const b = P.BIKES.find(x => x.id === id); if (!b) return;
  try { localStorage.setItem('edt-unlock-seen:' + id, '1'); } catch {}
  const el = document.createElement('div'); el.className = 'podium chestpop newspop'; el.id = 'unlockpop';
  el.innerHTML = `<div class="podbox chestbox"><small>🔓 ${UNLOCK_BIKES[id].toUpperCase()}</small><b class="podtitle">MOTO SBLOCCATA!</b>
    <img src="img/bike-${b.id}.webp?t=${b.id === 'purcello' ? 2 : 1}" alt="${b.name}" style="display:block;width:min(260px,70%);margin:6px auto 4px">
    <b style="display:block;font:26px/1.1 var(--display);color:var(--y);margin-bottom:6px">${b.name.toUpperCase()}</b><p>${b.desc}</p>
    <button class="primary" type="button" id="unlockgo"><span>${P.currentBike().id === id ? 'OK' : 'USALA SUBITO'}</span></button>${P.currentBike().id === id ? '' : '<button class="secondary" type="button" id="unlockclose">DOPO, È IN GARAGE</button>'}</div>`;
  (document.fullscreenElement || document.webkitFullscreenElement || document.body).appendChild(el); requestAnimationFrame(() => el.classList.add('open'));
  try { A.sfx.power(); } catch {}
  const close = () => { el.remove(); setTimeout(maybeUnlock, 300); };
  el.addEventListener('click', e => { if (e.target === el) close(); });
  if ($('unlockclose')) $('unlockclose').onclick = () => { A.sfx.click(); close(); };
  $('unlockgo').onclick = () => { A.sfx.click(); if (P.currentBike().id !== id) { P.buyBike(id); toast('🏍 IN SELLA: ' + b.name.toUpperCase(), 'gold'); try { renderSide(); } catch {} } close(); };
}
function showNews(items) {
  $('newspop')?.remove();
  const el = document.createElement('div'); el.className = 'podium chestpop newspop'; el.id = 'newspop';
  el.innerHTML = `<div class="podbox chestbox"><small>VERSIONE ${GAME_VERSION}</small><b class="podtitle">NOVITÀ NEL GIOCO</b>
    <ul class="newslist">${items.map(([ic, t, d]) => `<li><i>${ic}</i><span><b>${t}</b>${d.replace('{gift}', giftDay())}</span></li>`).join('')}</ul>
    <button class="primary" type="button" id="newsgo"><span>PROVALE SUBITO</span></button><button class="secondary" type="button" id="newsclose">DOPO</button></div>`;
  (document.fullscreenElement || document.webkitFullscreenElement || document.body).appendChild(el); iconizeEl(el); requestAnimationFrame(() => el.classList.add('open'));
  const close = () => { el.remove(); A.sfx.click(); setTimeout(maybeUnlock, 400); };
  el.addEventListener('click', e => { if (e.target === el) close(); });
  $('newsclose').onclick = close;
  $('newsgo').onclick = () => { close(); $('start')?.click(); };
}
// v150 · MOTO GIUSTA: nel riquadro del percorso dice se la moto in sella prende il +10%, o quale moto lo prende
function fitHTML(md) {
  if (md.school || md.leap || md.random === 'run') return '';
  const fits = P.fitBikes(md.id); if (!fits.length) return '';
  const cur = P.currentBike();
  if (fits.some(b => b.id === cur.id)) return `<span class="thfit on">🎯 MOTO GIUSTA: <b>+10% PUNTI</b> all’arrivo</span>`;
  const own = fits.find(b => P.ownsBike(b.id));
  if (own) return `<button type="button" class="thfit" id="thfit" data-bike="${own.id}">🎯 Con la <b>${own.name}</b> qui fai +10% punti · <u>PRENDILA</u></button>`;
  return `<span class="thfit off">🎯 Moto giusta qui: <b>${fits.map(b => b.name).join(' o ')}</b> (+10% punti)</span>`;
}
// v150 · REGALO DI STAGIONE 11 (fino a SEASON_GIFT.until)
const giftDay = () => String(P.SEASON_GIFT.until % 100).padStart(2, '0') + '/' + String(Math.floor(P.SEASON_GIFT.until / 100) % 100).padStart(2, '0');
const giftChipHTML = () => P.seasonGiftOpen() ? `<div class="goalchip giftchip"><span class="chi">🎁</span><span class="cht"><small>REGALO DELLA STAGIONE 11</small><b>Arriva al rifugio su un percorso qualsiasi entro il ${giftDay()}</b><em>maglia «Stagione 11» + ${P.SEASON_GIFT.beers} 🍺</em></span></div>` : '';
// v146 · risultati più corti: al massimo 2 avvisi in vista, gli altri chiusi in «ALTRE NOVITÀ»
function resNudges(list) {
  const l = list.filter(h => h && h.trim());
  if (l.length <= 1) return l.join('');   /* v214 · risultati piu' corti: un consiglio aperto, il resto chiuso */
  return l[0] + `<details class="resmore"><summary>${icon('chevrons')} ALTRE NOVITÀ (${l.length - 1})</summary>${l.slice(1).join('')}</details>`;
}
// v146 · dopo l'arrivo: «PROSSIMO PERCORSO» per far girare i giocatori su tutti i tracciati
function nextTrack() {
  const md = P.MODES[mode]; if (md.school || md.id === 3 || champRun || duel?.racing || md.leap) return null;
  const list = P.SHOWN().filter(m => m.id !== 3 && !m.leap && P.isUnlocked(m, P.levelInfo().level));
  const i = list.findIndex(m => m.id === mode); if (i < 0 || list.length < 2) return null;
  const fresh = list.find((m, k) => k > i && !P.bestFor(m.id)) || list.find(m => m.id !== mode && !P.bestFor(m.id));
  return fresh || list[(i + 1) % list.length];
}
function nextTrackHTML(win) {
  if (!win) return ''; const n = nextTrack(); if (!n) return '';
  return `<button class="nexttrack" id="nexttrack" type="button"><img src="${trackArtOf(n)}" alt=""><span><small>PROSSIMO PERCORSO</small><b>${n.name}</b><em>${n.limit} s · ${TRACK_INFO[n.id]?.tipo || ''}${P.bestFor(n.id) ? '' : ' · mai fatto'}</em></span>${icon('chevrons')}</button>`;
}
function nextTrackGo() { const n = nextTrack(); if (!n) return; A.sfx.click(); mode = n.id; profile.mode = mode; P.save(); renderReady(); start(); }
// v164 · finché non sei arrivato 3 volte al rifugio, dopo un giro perso il tasto grande regala 10 secondi
const retryOk = () => { const md = P.MODES[mode]; return (P.profile.totals?.wins || 0) < 3 && !md.school && !md.leap && !md.ice && !duel?.racing && !champRun; };
function againGo() {
  if (P.MODES[mode].school && P.profile.schoolDone) { mode = 0; profile.mode = 0; P.save(); renderReady(); start(); return; }   // v140 · dopo il diploma si parte col Giro Easy
  if (champRun && P.champ()) { renderChamp(); return; }
  champRun = false;
  if (duel?.racing && SF.inRoom()) renderDuel(); else { if (duel) duel.racing = false; start(); }
}
// v139 · chi gioca fuori dall'EDT con il nome di un pilota EDT (es. «Linus9»): invito a entrare nella classifica degli amici
const normName = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').replace(/^il/, '');
function edtTwin() {
  if (C.isEdt()) return '';
  const mine = [C.getNick(), profile.custom?.name].map(normName).filter(n => n.length >= 3);
  return RIDERS.find(r => mine.includes(normName(r))) || '';
}
window.__edtTwin = () => edtTwin();
function edtNudgeHTML() {
  const r = edtTwin(); if (!r) return '';
  return `<div class="edtnudge">${icon('crown')}<span><b>SEI DELL'EDT?</b><small>Questo giro è finito nella classifica di tutti. Metti la parola segreta e corri in quella degli amici.</small>
    <form class="nickrow pform" id="edtnform"><input id="edtnword" maxlength="40" autocomplete="off" placeholder="parola segreta"><button class="primary" type="submit"><span>ENTRA</span></button></form></span></div>`;
}
// v140 · SUUUKA EDITION · BATTI IL GABBAH: chi batte il tempo del Gabbah sul percorso della sfida vince il maxi adesivo Sukaediscion
function sukaInfo() {
  const d = C.isEdt() ? C.cached() : C.cachedGroup('edt'); if (!d?.boards) return null;
  const gt = m => { const e = (d.boards[m] || []).find(x => normName(x.n) === 'gabbah' && x.w && (x.bt || x.t) > 20); return e ? +(e.bt || e.t) : 0; };
  const cand = [P.weeklyTrack(), 0, 18, 1, 14, 20].filter((m, i, a) => a.indexOf(m) === i && P.STAR_MODES.includes(m) && P.isUnlocked(P.MODES[m]));
  for (const m of cand) { const t = gt(m); if (t) return { m, t }; }
  return null;
}
window.__suka = () => sukaInfo();
const iAmGabbah = () => normName(C.getNick() || profile.rider) === 'gabbah';
function schoolChipHTML() {   // v145 · il giro di prova, in Home finché non l'hai finito
  if (P.profile.schoolPrize || !(P.profile.totals?.runs > 0)) return '';
  return `<button class="sukachip school" id="schoolchip" type="button">${icon('book')}<span><small>NUOVO · GIRO DI PROVA COL GABBAH</small><b>Ostacoli, punti e trucchi</b><em>finiscilo e prendi 300 birre</em></span>${icon('chevrons')}</button>`;
}
function sukaChipHTML() {
  const s = sukaInfo(); if (!s) return '';
  if (iAmGabbah()) return `<button class="sukachip mine" id="sukachip" type="button">${icon('shield')}<span><small>SUUUKA EDITION · DIFENDI IL TUO TEMPO</small><b>${P.MODES[s.m].name}: ${fmtS(s.t)} s</b><em>chi ti batte vince il maxi adesivo Sukaediscion</em></span>${icon('chevrons')}</button>`;   // v141 · versione del Gabbah
  return `<button class="sukachip" id="sukachip" type="button">${icon('crown')}<span><small>SUUUKA EDITION · BATTI IL GABBAH</small><b>${P.MODES[s.m].name}: sotto i ${fmtS(s.t)} s</b><em>in palio il maxi adesivo Sukaediscion</em></span>${icon('chevrons')}</button>`;
}
function sukaGo() { const s = sukaInfo(); if (!s) return; A.unlock(); A.sfx.click(); mode = s.m; profile.mode = mode; P.save(); if (iAmGabbah()) { renderReady(); toast('🛡 DIFENDI IL TUO ' + fmtS(s.t) + ' s: MIGLIORALO E NESSUNO TI PRENDE', 'gold'); return; } ghostWant = { n: 'Il Gabbah', m: s.m }; renderReady(); toast('👻 IL FANTASMA DEL GABBAH TI ASPETTA: BATTI ' + fmtS(s.t) + ' s', 'gold'); }
function sukaCode() { const s = (C.getNick() || profile.rider) + '|' + P.weekKey?.() + '|' + elapsed.toFixed(1); let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 'SUKA-' + h.toString(36).toUpperCase().slice(-5); }
function sukaResHTML(win) {
  const s = sukaInfo(); if (!s || s.m !== mode || iAmGabbah() || leap || ice) return '';
  if (win && elapsed < s.t) {
    const code = sukaCode(), msg = `SUUUKA! 🏆 Ho battuto il Gabbah a «Tranquilli, è un Giro Easy!» su ${P.MODES[mode].name}: ${fmtS(elapsed)} s contro i suoi ${fmtS(s.t)} s. Codice vincita ${code}. Voglio il mio maxi adesivo Sukaediscion da mettere sulla moto! 😂`;
    return `<div class="sukares win">${icon('crown')}<span><small>SUUUKA EDITION</small><b>HAI BATTUTO IL GABBAH!</b><em>${fmtS(elapsed)} s contro ${fmtS(s.t)} s · codice <b>${code}</b></em><a class="primary sukawa" href="${waLink(msg)}" target="_blank" rel="noopener">${icon('phone')} MANDALO AL GABBAH E RITIRA L’ADESIVO</a></span></div>`;
  }
  return `<div class="sukares">${icon('crown')}<span><small>SUUUKA EDITION · BATTI IL GABBAH</small><b>${win ? 'Ti mancano ' + fmtS(elapsed - s.t) + ' s' : 'Arriva al rifugio sotto i ' + fmtS(s.t) + ' s'}</b><em>batti il Gabbah e vinci il maxi adesivo Sukaediscion</em></span></div>`;
}
// v201 · SPILLA VERY IGNORANT PERSON: a 100 voli dalla moto (cadute di sempre) si sblocca il codice per la spilla vera
const VIP_FALLS = 100;
function vipCode() { const s = 'VIP|' + (C.getNick() || profile.rider) + '|' + (P.trophies().vip || ''); let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 'VIP-' + h.toString(36).toUpperCase().slice(-5); }
function vipMsg() { return `SIIIII COSÌ SI FA! 🌕 Ho fatto ${VIP_FALLS} voli dalla moto a «Tranquilli, è un Giro Easy!» col pilota ${C.getNick() || profile.rider}. Codice ${vipCode()}: voglio la spilla Very Ignorant Person! 😂`; }
function vipResHTML(res) {
  if (tut) return '';
  const got = P.trophies().vip, n = P.stats().hits || 0;
  if ((res.trophiesNew || []).some(t => t.id === 'vip')) return `<div class="vipres win"><img src="./img/spilla-vip.webp" alt="Spilla Very Ignorant Person"><span><small>SPILLA VERY IGNORANT PERSON · 40 PEZZI</small><b>SIIIII COSÌ SI FA!</b><em>${VIP_FALLS} voli dalla moto: sei una Very Ignorant Person · codice <b>${vipCode()}</b></em><a class="primary sukawa" href="${waLink(vipMsg())}" target="_blank" rel="noopener">${icon('phone')} MANDALO AL GABBAH E RITIRA LA SPILLA</a></span></div>`;
  if (got || n < 10) return '';
  return `<div class="vipres"><img src="./img/spilla-vip.webp" alt=""><span><small>SPILLA VERY IGNORANT PERSON · 40 PEZZI</small><b>Voli dalla moto: ${n}/${VIP_FALLS}</b><em>a ${VIP_FALLS} voli vinci la spilla vera: il codice lo mandi al Gabbah</em></span></div>`;
}
function schoolResHTML(win, res) {
  if (!P.MODES[mode].school) return '';
  if (!win) return '';
  const tips = [['beer', 'Birre in fila', 'la combo moltiplica fino a ×4'], ['star', 'Salto perfetto', 'salta all’ultimo: vale una volta e mezza'], ['eye', 'Per un pelo', 'sfiora gli ostacoli: +150'], ['swords', 'Sorpassi in scia', 'stai dietro, poi passa: +400'], ['wheelie', 'Impennate lunghe', 'più dura, più punti']];
  return `<div class="schoolres">${icon('book')}<span><small>GIRO DI PROVA · SCUOLA DI ENDURO EDT</small><b>DIPLOMA DI ENDURISTA EASY!</b><em>${res?.schoolPrize ? '<strong>+300 birre</strong> di premio. ' : ''}I 5 modi per fare più punti:</em><ol class="schooltips">${tips.map(t => `<li>${icon(t[0])}<b>${t[1]}</b><i>${t[2]}</i></li>`).join('')}</ol></span></div>`;
}
function tomorrowHTML() {   // v138 · motivi per tornare domani
  const d0 = P.dailyInfo(); if (tut) return '';
  const d = { streak: d0.done ? d0.streak : d0.next };   // il forziere di oggi si apre subito dopo i risultati
  const nx = P.LIVERIES.filter(l => l.streak && l.streak > d.streak).sort((a, b) => a.streak - b.streak)[0], toGold = 7 - d.streak, tb = P.CHEST[Math.min(d.streak + 1, P.CHEST.length) - 1];
  const extra = [toGold > 1 ? `tra ${toGold} giorni il <b>forziere d'oro</b> (${P.CHEST[6]} birre)` : toGold === 1 ? `domani il <b>forziere d'oro</b>!` : '', nx ? `tra ${nx.streak - d.streak} ${nx.streak - d.streak > 1 ? 'giorni' : 'giorno'} la maglia «${nx.name}»` : ''].filter(Boolean).join(' · ');
  return `<div class="tomorrow">${icon('calendar')}<span><small>DOMANI TI ASPETTA</small><b>Forziere del giorno ${d.streak + 1}: +${tb} birre e una sfida del giorno nuova</b>${extra ? `<em>${extra}</em>` : ''}</span></div>`;
}
function installNudgeHTML(win) {   // v138 · dopo il primo arrivo al rifugio: mettilo nella schermata Home
  if (!win || standalone || window.EDT_PUBLIC_URL || (P.profile.totals?.wins || 0) > 2) return '';
  return `<button class="installnudge" id="installnudge" type="button">${icon('phone')}<span><b>${playStore() ? 'SCARICA L’APP DAL PLAY STORE' : 'METTI IL GIOCO NELLA HOME'}</b><small>la prossima volta parte con un tocco${playStore() ? ' e ti arrivano le notifiche' : ", come un'app"}</small></span>${icon('chevrons')}</button>`;
}
function champResHTML(ch) {
  if (!ch) return '';
  const c = ch.c, my = (c.pts.__me || 0) - (ch.before.__me || 0);
  let fin = '';
  if (c.over) { const pos = c.final.indexOf('__me') + 1; fin = `<div class="champfinal p${pos}">${icon(pos === 1 ? 'trophy' : 'flag')}<span><b>${pos === 1 ? 'CAMPIONE EDT!' : pos + '° NEL CAMPIONATO'}</b><small>${pos === 1 ? 'La coppa è tua. ' : ''}${c.prize ? '+' + c.prize + ' 🍺 in cassa' : 'Niente premio: la prossima volta.'}</small></span></div>`; }
  return `<div class="champres"><div class="champhead">${icon('trophy')} CAMPIONATO EDT · GARA ${ch.race} DI ${c.tracks.length}<b>${ch.dnf ? 'NON ARRIVATO · 0 PUNTI' : ch.pos + '° · +' + my + ' PUNTI'}</b></div>${champTable(c, ch.before)}${fin}</div>`;
}
function starResHTML(res) {
  if (!P.STAR_MODES.includes(mode) || champRun || duel?.racing) return '';
  const st = res.stars, n = P.starsFor(mode), nw = st && st.got > st.before;
  return `<div class="starres ${nw ? 'new' : ''}">${starsHTML(n)}<span><b>${nw ? (st.got - st.before > 1 ? 'NUOVE STELLE!' : 'NUOVA STELLA!') : n ? 'LE TUE STELLE QUI' : 'NESSUNA STELLA ANCORA'}</b><small>${starGoal(mode)} · totale ${P.totalStars()}/${P.maxStars()}</small></span></div>${(st?.prizes || []).map(z => `<div class="unlock trophy"><i class="ic-holder">${icon('star')}</i><span>PREMIO DELLE ${z.at} STELLE: <b>${z.text}</b>${z.livery ? ' · la trovi nel garage' : ''}</span></div>`).join('')}`;
}

// v131 · RADIO EDT: scegli la canzone del giro (quella del percorso o una sbloccata)
const songName = i => (A.STYLES[i] || A.STYLES[0]).name;
let xmasK = 0; try { xmasK = Number(localStorage.getItem('edt-xmas-k')) || 0; } catch {}
const XMAS_SONGS = [17, A.RADIO_NEW0, A.RADIO_NEW0 + 1];   // v209 · Christmas Madness: a ogni giro una delle tre di Natale (Christmas Madness, 2, Irish)
const songOf = m => m === 17 ? XMAS_SONGS[xmasK % 3] : m === 21 ? A.RADIO_NEW0 + 2 : P.MODES[m]?.song ?? m;   // v209 · Leventino Vietnam: The Saviour   // v132 · i percorsi nuovi suonano una canzone fuori sequenza
const radioPick = () => { const r = profile.radio; return r != null && A.STYLES[r]?.file && P.radioOpen(r) ? r : null; };
// v234 · finita la canzone del percorso, in gara ne parte una a caso tra quelle sbloccate (quelle di Natale solo a dicembre), senza ripetere le ultime sentite
const songHeard = [];
function songNext(file) {
  const L = radioList().filter(s => s.open && A.STYLES[s.id].file !== file && (new Date().getMonth() === 11 || !XMAS_SONGS.includes(s.id)));
  while (songHeard.length > L.length / 2) songHeard.shift();
  const F = L.filter(s => !songHeard.includes(s.id)), id = F[Math.floor(Math.random() * F.length)]?.id;
  if (id != null) songHeard.push(id);
  return id;
}
function radioList() {
  const seen = new Set(), out = [];
  for (const x of P.RADIO_EXTRA) out.push({ id: x.id, open: x.ok(), how: x.how, extra: true });   // prima le canzoni nuove da sbloccare
  for (const i of [...Array(19).keys(), 22, 21]) { const f = A.STYLES[i]?.file; if (!f || seen.has(f)) continue; seen.add(f); out.push({ id: i, open: true }); }
  for (let i = A.RADIO_NEW0; i < A.STYLES.length; i++) out.push({ id: i, open: true, nuova: true });   // v209 · canzoni nuove della Radio EDT, in fondo e subito libere
  return out;
}
// v240 · RADIO EDT IN DIRETTA: opzione al posto delle canzoni del gioco (menu, pausa e pagina Radio EDT). Scegliendola si accende anche la musica
const radioLabel = () => '📻 RADIO IN DIRETTA: ' + (A.isRadioOn() ? 'SÌ' : 'NO');
const radioInfo = () => A.radioTitle() ? 'in onda: ' + A.radioTitle() : A.isRadioOn() ? 'mi collego… senza rete restano le canzoni del gioco' : 'quella vera, con TG e dediche · serve internet, circa 35 MB l’ora';
function radioSet(v) { if (v && !A.isMusicOn()) A.setMusic(true); A.setRadio(v); if (v) toast('📻 RADIO EDT IN DIRETTA: SERVE INTERNET, CIRCA 35 MB L’ORA', 'green'); }
// tasto 📻 diretto: nel menu sotto ACCENDI LA MOTO e in gara accanto alla pausa (la gara e' in un riquadro: lo chiama da li')
const radioAcc = () => A.isRadioOn() && A.isMusicOn();
function radioDraw() {
  const el = $('radioinfo'); if (el) el.textContent = radioInfo();
  const b = $('radiobar');
  if (b) { const on = radioAcc(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.innerHTML = `<span class="qi">📻</span><b>RADIO EDT</b><small></small><i>${on ? 'ACCESA' : 'SPENTA'}</i>`; b.querySelector('small').textContent = on ? A.radioTitle() || 'mi collego…' : 'la diretta, mentre giochi'; iconizeEl(b); }
  try { nextFrame?.contentWindow?.__radioDraw?.(); } catch {}
}
function radioTap() { radioSet(!radioAcc()); radioDraw(); }
window.__edtRadio = { get on() { return radioAcc(); }, get title() { return A.radioTitle(); }, tap: radioTap };
A.onRadio(radioDraw);
function renderRadio() {
  state = 'ready'; setMenu(true); $('overlay').classList.remove('hidden');
  const live = A.isRadioOn(), cur = live ? 'live' : radioPick(), L = radioList(), nOpen = L.filter(s => s.open).length;
  $('card').innerHTML = `<div class="eyebrow">RADIO EDT · ${nOpen} CANZONI SU ${L.length}</div><h1 class="shoptitle">COSA SI<br><em>ASCOLTA?</em></h1>
    <p>Scegli la canzone dei tuoi giri: tocca per sentirla. Le canzoni nuove del GaBbAH si sbloccano giocando.</p>
    <div class="radiolist">
      <button type="button" class="radiorow ${live ? 'on' : ''}" data-radio="live">${icon(live ? 'check' : 'play')}<span><b>RADIO EDT IN DIRETTA</b><small id="radioinfo"></small></span><i class="rnew">LIVE</i></button>
      <button type="button" class="radiorow auto ${cur == null ? 'on' : ''}" data-radio="auto">${icon('shuffle')}<span><b>LA CANZONE DEL PERCORSO</b><small>ogni tracciato la sua (consigliato)</small></span></button>
      ${L.map(s => { const [t, a] = songName(s.id).split(' · '); return `<button type="button" class="radiorow ${s.open ? '' : 'locked'} ${cur === s.id ? 'on' : ''} ${s.extra ? 'extra' : ''}" data-radio="${s.id}">${icon(s.open ? (cur === s.id ? 'check' : 'play') : 'lock')}<span><b>${t}</b><small>${s.open ? (s.extra ? 'sbloccata · ' : '') + (a || '') : s.how}</small></span>${(s.extra || s.nuova) && s.open ? '<i class="rnew">NUOVA</i>' : ''}</button>`; }).join('')}
    </div>
    <button class="primary" id="radiook" type="button"><span>FATTO</span></button>`;
  iconizeEl($('card'));
  $('radioinfo').textContent = radioInfo();
  $('radiook').onclick = () => { A.sfx.click(); renderReady(); };
  document.querySelectorAll('[data-radio]').forEach(b => b.onclick = () => {
    const v = b.dataset.radio;
    if (v === 'live') { A.unlock(); if (!live) { radioSet(true); A.menuMusic(); } renderRadio(); return; }
    if (live && (v === 'auto' || L.find(x => x.id === +v)?.open)) A.setRadio(false);
    if (v === 'auto') { profile.radio = null; P.save(); A.unlock(); A.musicStart(0, { menu: true }); renderRadio(); return; }
    const id = +v, s = L.find(x => x.id === id);
    if (!s.open) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); toast('🔒 PER SBLOCCARLA: ' + s.how.toUpperCase(), 'red'); return; }
    profile.radio = id; P.save(); A.unlock(); if (A.isMusicOn()) A.musicStart(id, { menu: true }); else toast('🔇 LA MUSICA È SPENTA: ACCENDILA DAL MENU', 'red');
    renderRadio();
  });
}

function xmasChipHTML() {
  if (P.xmasTeaser()) { const dd = Math.ceil((new Date(new Date().getFullYear(), 11, 1) - new Date()) / 864e5); return `<div class="xmaschip soon">${icon('gift')}<span><small>IN ARRIVO</small><b>CHRISTMAS MADNESS</b><em>il percorso di Natale si apre tra <b>${dd} ${dd === 1 ? 'giorno' : 'giorni'}</b>: 1° dicembre</em></span></div>`; }
  if (!P.xmasOn()) return '';
  const d = new Date(), y = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(), night = new Date(y, 11, 21), days = Math.ceil((night - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  const sub = P.xmasDouble() ? '<b>STASERA PUNTI DOPPI</b> · è la notte della Madness' : days > 0 ? `mancano <b>${days} ${days === 1 ? 'giorno' : 'giorni'}</b> alla notte del 21: punti doppi` : 'fino all’Epifania · Re del Natale in classifica';
  return `<button type="button" class="xmaschip" id="xmaschip">${icon('gift')}<span><small>EVENTO DI NATALE</small><b>CHRISTMAS MADNESS</b><em>${sub}</em></span>${icon('chevrons')}</button>`;
}
// v216 · idea 2 del Gabbah: i percorsi come carte in 3D che scorrono (quella scelta grande e accesa, le vicine
// inclinate ai lati), ognuna con la sua immagine; accanto la tua moto vera in 3D, piccola, senza podio.
const artImg = (src, cls) => `<img class="${cls}" src="${src}" alt="" decoding="async" onerror="if(!this.dataset.r){this.dataset.r=1;setTimeout(()=>this.src=this.src+'&r='+Date.now(),1500)}">`;
function deckHTML(md, list) {
  const i = list.findIndex(m => m.id === md.id), n = list.length;
  const side = (d, cls) => { if (n < 2 || i < 0) return ''; const m = list[(i + d + n) % n]; return `<button type="button" class="dcard ${cls}" data-go="${d}" aria-label="${m.name}">${artImg(trackArtOf(m), 'dart')}<b>${m.id === 3 ? 'SFIDA' : m.short}</b></button>`; };
  return `<div class="deck">${n > 2 ? side(-1, 'side l') : ''}${n > 1 ? side(1, 'side r') : ''}<div class="dcard cur">${artImg(trackArtOf(md), 'dart')}<span class="dsel">${md.id === 3 ? 'SFIDA DEL ' + P.todayLabel() : md.name}</span>${P.STAR_MODES.includes(md.id) ? `<span class="dstars">${starsHTML(P.starsFor(md.id))}</span>` : ''}</div><span class="deckbike" id="thstage" role="button" aria-label="La tua moto: tocca per il garage"></span></div>`;
}
// v216 · la tua moto vera (col pilota e la livrea) gira in 3D accanto alle carte dei percorsi;
// il percorso tiene la sua immagine. Il canvas è uno solo e si sposta nel riquadro a ogni ridisegno del menu.
let stageCv = null, stage = null, stageDrag = 0;
function mountStage() {
  const box = $('thstage'); if (!box) return;
  if (!stageCv) {
    stageCv = document.createElement('canvas'); stageCv.className = 'stagecv'; stageCv.setAttribute('aria-label', 'La tua moto in 3D: trascina per girarla');
    let x0 = null;
    stageCv.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });   // non cambia percorso mentre giri la moto
    stageCv.addEventListener('touchend', e => e.stopPropagation(), { passive: true });
    stageCv.addEventListener('pointerdown', e => { x0 = e.clientX; stageDrag = 0; try { stageCv.setPointerCapture(e.pointerId); } catch {} });
    stageCv.addEventListener('pointermove', e => { if (x0 === null) return; stageDrag += Math.abs(e.clientX - x0); stage?.spin((e.clientX - x0) * .012); x0 = e.clientX; });
    for (const ev of ['pointerup', 'pointercancel']) stageCv.addEventListener(ev, () => x0 = null);
    // la moto 3D serve solo se resti nel menu: il 3D parte 1,5 s dopo che la vetrina è a schermo (chi tocca subito ACCENDI non aspetta)
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) setTimeout(() => { if (state === 'ready' && !document.hidden && stageCv.isConnected && !MEM) worldGo(); }, 1500); }).observe(stageCv);
  }
  box.prepend(stageCv);
  if (!stage && world?.makeStage) stage = world.makeStage(stageCv, { bare: true });
  const md = P.MODES[mode];
  stage?.setLook(md.ice ? 'ice' : md.desert ? 'des' : md.id === 10 || md.id === 15 ? 'night' : md.id === 17 ? 'snow' : md.id === 1 || md.id === 21 || md.id === 20 ? 'mud' : '');
  stage?.wake();
  $('trackhero')?.classList.toggle('live', !!stage);
}
function renderReady() { v2Photo(null); if (IOS && !duel) viaPista(); schedulePrep(); clearTimeout(renderReady.wt); renderReady.wt = setTimeout(() => { if (state === 'ready' && !document.hidden && !MEM) worldGo(); }, 12000);   /* v190 · il 3D del menu (sfondo e garage) si carica solo se resti nel menu: chi parte subito usa tutta la rete per la pista */
  if (dirtShown) { dirtK = dirtShown = 0; world?.setDirt?.(0); }   // v149 · in menu la moto torna pulita
  champRun = false;   // v130
  try { P.starterAuto().forEach(starterTick); } catch {}   // v129
  try { window.__edtCheckUpdate?.(); } catch {}   // v125.3 · a ogni ritorno al menu controlla se c'è una versione nuova
  state = 'ready';
  $('tipcard')?.classList.remove('show');
  applyLayout(false);
  setMenu(true);
  turbo = 0; elapsed = 0; course = 0;
  $('overlay').classList.remove('hidden');
  $('countdown').className = 'countdown';
  $('trackintro').className = 'trackintro';
  const info = P.levelInfo(), md = P.MODES[mode], best = P.bestFor(mode);
  // v53 · menu ordinato: testata, pilota, percorso scelto in evidenza, partenza, azioni rapide, elenco percorsi a scorrimento
  const sk = SKILLS[profile.rider] || { icon: '✴', name: 'Pilota libero' };   // v112 · anche il pilota creato ha la sua riga
  const missions = P.ensureMissions();
  const trackArt = trackArtOf;
  const art = trackArt(md);
  const heroList = P.SHOWN().filter(m => P.isUnlocked(m, info.level));
  $('card').classList.toggle('newbie', (P.profile.totals?.runs || 0) < 3 && !C.isEdt()); $('card').classList.toggle('veteran', (P.profile.totals?.runs || 0) >= 1);   // v146 · chi ha già giocato: testata su una riga   // v108.6 · ai primi giri di chi arriva da fuori: menu essenziale
  const heroLead = d => { const top = d?.boards?.[mode]?.[0]; return top ? `👑 1° ${C.isEdt() ? 'NEL GRUPPO' : 'IN CLASSIFICA'}: <b>${top.n}</b> · ${top.s.toLocaleString('it-IT')}` : '👑 NESSUNO IN CLASSIFICA: IL PRIMO SEI TU'; };
  const thInfo = `
      <div class="thtext"><span class="ps">PS${psOf(md)} · ${md.limit} s</span><b>${md.id === 3 ? 'SFIDA DEL ' + P.todayLabel() : md.name}</b><small>${md.id === 3 ? `<span class="dayrule">${dailyRule().icon} REGOLA DI OGGI: ${dailyRule().name}</span> ${dailyRule().desc}` : md.desc}</small>
      ${P.STAR_MODES.includes(md.id) ? `<span class="thstars" title="${starGoal(md.id)}">${starsHTML(P.starsFor(md.id))}</span>` : ''}<span class="thchips"><span title="Difficoltà">🔥 ${'★'.repeat((md.difficulty || 0) + 1)}<i class="stoff">${'★'.repeat(2 - (md.difficulty || 0))}</i></span>${md.id === P.weeklyTrack() ? '<span class="wkchip">🔥 PERCORSO DELLA SETTIMANA · BIRRE ×2</span>' : ''}${variantOf(md.id) ? `<span class="var">🔄 VARIANTE ${VARIANT_NAMES[variantOf(md.id)]} DELLA SETTIMANA</span>` : ''}${!md.leap ? `<span class="gold" title="Boccali d’oro nascosti questa settimana">🏆 ${P.goldFound(md.id).filter(Boolean).length}/3 BOCCALI D’ORO</span>` : ''}${TRACK_INFO[md.id]?.tipo ? `<span class="tipo">${TRACK_INFO[md.id].tipo.split(' (')[0]}</span>` : ''}</span>
      ${md.random === 'run' ? '<span class="strip rnd"><i></i></span>' : stripHTML(layoutFor(md.id))}
      <span class="record">${icon('trophy')} ${best ? `RECORD${md.id === 3 ? ' DI OGGI' : ''}: <b>${best.toLocaleString('it-IT')}</b>` : 'NESSUN RECORD: È IL MOMENTO'}</span>
      ${fitHTML(md)}
      ${C.enabled() ? `<span class="thlead" id="thlead">${heroLead(C.cached())}</span>` : ''}</div>`;   // v216 · dettagli del percorso: con le carte 3D vanno sotto ai tasti
  $('card').innerHTML = `
    <div class="menuhead">
      <img class="menushield" src="img/edt-shield.webp" alt="" width="453" height="520">
      <div><div class="eyebrow"><span class="ebar"></span>ENDURO DRINKING TEAM · STAGIONE ${new Date().getFullYear()}</div>
      <h1 class="title"><span class="t1">TRANQUILLI,</span><span class="t2">È UN GIRO <em>EASY.</em></span></h1></div>
    </div>
    <div class="profilerow">
      <button class="pilotchip" id="pilotchip" type="button"><span class="platenum">${String(riderNum()).padStart(2, '0')}</span>${avatarHTML(profile.rider)}<span class="pctext"><small>PILOTA · CAMBIA</small><b>${profile.rider}</b><em class="skillline"><span class="">${sk.icon || ''}</span> ${sk.name || ''}</em>${P.bestTitle() ? `<em class="colltitle">${P.bestTitle()}</em>` : ''}</span></button>
      <div class="lvlbox"><span class="lvlnum"><small>LIV</small>${info.level}</span><span class="lvltext"><b>${info.grade.toUpperCase()}</b><i><u style="width:${Math.round(info.pct * 100)}%"></u></i><small>${info.into}/${info.need} XP</small></span></div>
    </div>
    <div class="trackhero sky${md.sky ?? 0} ${md.ice ? 'icy' : ''} ${art ? 'deckhero' : ''} ${heroDir ? 'in' + heroDir : ''}" id="trackhero">
       ${art ? deckHTML(md, heroList) : ''}
      ${art ? '' : thInfo}
      ${heroList.length > 1 ? `<button class="thnav prev" id="thprev" type="button" aria-label="Percorso precedente">‹</button><button class="thnav next" id="thnext" type="button" aria-label="Percorso successivo">›</button>
` : ''}
    </div>
    ${diffHTML()}
    <button class="primary big startbtn" id="start"><span class="st"><span>ACCENDI LA MOTO</span><small>${P.pendingBoosts().length ? '🎁 ' + P.pendingBoosts().map(k => P.PRIZES.find(x => x.id === k)?.name).join(' · ') : 'musica: ' + (A.isRadioOn() && A.isMusicOn() ? 'Radio EDT in diretta' : songName(radioPick() ?? songOf(mode)))}</small></span>${icon('chevrons')}</button>
    <button class="radiobar" id="radiobar" type="button"></button>
    <button class="duelhero${seraNow() && !(duel && SF.inRoom()) ? ' sera' : ''}" id="duelbtn" type="button"><span class="dhi">⚔️</span><span class="dht"><b>${seraNow() && !(duel && SF.inRoom()) ? 'SFIDA DELLA SERA' : 'SFIDA DAL VIVO'}</b><small>${duel && SF.inRoom() ? 'SIETE IN ' + SF.players().length + ' · TORNA ALLA SFIDA' : seraNow() ? 'SI CORRE ORA · fino alle 21:30 tocca e trovi gli altri piloti' : 'contro gli amici o chi è online · ogni sera alle 21 la sfida della sera'}</small></span>${icon('chevrons')}</button>
    ${twaCardHTML()}
    <div class="quickrow">
      <button class="qbtn" id="opengarage" type="button"><span class="qi">🎨</span><b>GARAGE</b><small>livree e moto</small></button>
      <button class="qbtn" id="openshop" type="button"><span class="qi">🔧</span><b>OFFICINA</b><small>${P.profile.beers} 🍺</small></button>
      ${C.enabled() ? '<button class="qbtn" id="opengroup" type="button"><span class="qi">🏆</span><b>CLASSIFICA</b><small id="grouplead">' + (C.isEdt() ? 'del gruppo' : 'di tutti') + '</small></button>' : ''}
      <button class="qbtn" id="openmissions" type="button" aria-haspopup="dialog"><span class="qi">🏁</span><b>MISSIONI</b><small>${missions.length} attive · 🗓 ${P.weeklyMissions().filter(m => m.done).length}/3</small></button>
    </div>
    ${art ? `<div class="trackhero deckinfo sky${md.sky ?? 0} ${md.ice ? 'icy' : ''}">${thInfo}</div>` : ''}
    <div class="mhead tracks${art ? ' only' : ''}">${art ? '' : icon('flag') + ' ALTRI PERCORSI '}<button class="linkbtn alltracks" id="alltracks" type="button">📋 TUTTI I TRACCIATI ›</button></div>
    <div class="modes" role="radiogroup" aria-label="Percorso">
      ${P.SHOWN().map(m => { const open = P.isUnlocked(m, info.level), ta = trackArt(m); return `<button type="button" role="radio" class="mode sky${m.sky ?? 0} ${m.id === mode ? 'active' : ''} ${m.id === 3 ? 'daily' : ''} ${m.ice ? 'icy' : ''} ${open ? '' : 'locked'}" data-mode="${m.id}" aria-checked="${m.id === mode}" ${open ? '' : 'aria-disabled="true"'}>
        ${ta ? `<img class="modeart" loading="lazy" decoding="async" src="${ta}" alt="" onerror="if(!this.dataset.r){this.dataset.r=1;setTimeout(()=>this.src=this.src+'&r='+Date.now(),1500)}">` : ''}<span class="ps">PS${psOf(m)}</span><b>${m.id === 3 ? 'SFIDA ' + P.todayLabel() : m.short}</b><small>${open ? '⏱ ' + m.limit + ' s' : '🔒 ' + P.lockText(m)}</small>${open && P.STAR_MODES.includes(m.id) ? starsHTML(P.starsFor(m.id), 'mini') : ''}${m.id === P.weeklyTrack() ? '<i class="wktrack">🔥 BIRRE ×2</i>' : ''}</button>`; }).join('')}
    </div>
    <div class="hsec">${icon('calendar')} OGGI</div>
    <div class="oggibox">${giftChipHTML()}${dailyChipHTML()}${goalChipHTML()}${P.MODES[mode].leap ? '' : derbyChipHTML()}</div>
    ${C.enabled() ? '<button class="cupbar" id="cupbar" type="button" hidden><span class="cupi">🏆</span><span class="cupt"><small>COPPA DELLA SETTIMANA</small><b id="cuplead">…</b><em id="cupme"></em></span><span class="cupx" id="cupprev"></span></button>' : ''}
    ${xmasChipHTML()}
    ${starterHTML()}
    ${schoolChipHTML()}
    <details class="extrabox" id="extrabox"${extraOpen() ? ' open' : ''}><summary>${icon('swords')} SFIDE, CAMPIONATO ED EXTRA<span class="exsub">campionato · rivale · stelle · radio</span></summary>
    ${C.enabled() ? '<div class="potw" id="potw" hidden></div><button class="rivalbar" id="rivalbar" type="button" hidden></button>' : ''}
    ${sukaChipHTML()}${champChipHTML()}
    ${C.enabled() ? `<p class="playercount" id="playercount">${playerCountHTML(C.cached())}</p>` : ''}
    </details>
    <details class="menufoot setbox"><summary>${icon('gear')} IMPOSTAZIONI</summary>
      <button class="mini" id="schoolmenu" type="button">${icon('book')} GIRO DI PROVA</button><button class="mini" id="rulesmenu" type="button">📖 REGOLE</button><button class="mini ${world?.isLite?.() ? 'on' : ''}" id="litemenu" type="button">⚙ GRAFICA LEGGERA: ${world?.isLite?.() ? 'SÌ' : 'NO'}</button><button class="mini" id="cloudmenu" type="button">☁ PROGRESSI ONLINE</button><button class="mini" id="bugmenu" type="button">🐞 SEGNALA UN PROBLEMA</button><button class="mini" id="testvoci" type="button">🔊 PROVA VOCI</button><button class="mini" id="musicmenu" type="button">${A.isMusicOn() ? '🎵 MUSICA: SÌ' : '🔇 MUSICA: NO'}</button><button class="mini ${A.isRadioOn() ? 'on' : ''}" id="radiomenu" type="button">${radioLabel()}</button>${touchDevice ? `<button class="mini ${tiltOn ? 'on' : ''}" id="tiltmenu" type="button">📱 STERZO INCLINANDO: ${tiltOn ? 'SÌ' : 'NO'}</button><button class="mini" id="sensmenu" type="button">${sensLabel()}</button><button class="mini on" id="thumbmenu" type="button">${steerLabel()}</button>` : ''}${touchDevice && navigator.vibrate ? `<button class="mini ${hapticOn ? 'on' : ''}" id="vibramenu" type="button">📳 VIBRAZIONE: ${hapticOn ? 'SÌ' : 'NO'}</button><button class="mini ${vidOn() ? 'on' : ''}" id="vidmenu" type="button">🎬 VIDEO DEI MOMENTI: ${vidOn() ? 'SÌ' : 'NO'}</button>` : ''}
      ${inFull() ? '<button class="mini" id="homebtn" type="button">🏠 ESCI DA SCHERMO INTERO</button>' : ''}${N.state() !== 'no' && C.enabled() ? `<button class="mini ${N.state() === 'on' ? 'on' : ''}" id="pushmenu" type="button">${N.state() === 'on' ? '🔔 NOTIFICHE: SÌ' : '🔕 NOTIFICHE: NO'}</button>` : ''}<a class="mini" href="privacy.html" target="_blank" rel="noopener">🔒 PRIVACY</a><a class="mini" href="https://endurodrinkingteam.com/shop.html" target="_blank" rel="noopener">👕 SHOP EDT</a>
    </details>
    <p class="menuver">Giro Easy · versione <b>${GAME_VERSION}</b></p>
    ${(P.profile.totals?.runs || 0) < 3 ? `<p class="tip"><span class="desktophint">⌨ ↑ gas · ← → sterzo · ↓ freno · E impenna — o col joypad</span><span class="mobilehint">${tiltOn ? '📱 Tieni GAS e inclina il telefono per sterzare · IMPENNA sui tronchi' : '👆 Tieni GAS e tocca lo schermo a sinistra o a destra per sterzare · IMPENNA sui tronchi'}</span></p>` : ''}`;
  $('openmissions').onclick = () => { A.sfx.click(); showMissions(); };
  requestAnimationFrame(() => { const act = document.querySelector('.modes .mode.active'); if (act) act.parentElement.scrollLeft = act.offsetLeft - act.parentElement.clientWidth / 2 + act.offsetWidth / 2; });
  iconizeEl($('card'));
  mountStage();   // v216 · la tua moto in 3D
  if ($('thstage')) $('thstage').onclick = e => { e.stopPropagation(); if (stageDrag > 8) { stageDrag = 0; return; } $('opengarage')?.click(); };
  $('start').onclick = () => { if (duel) duel.racing = false; start(); };
  maybeNews();   // v150
  setTimeout(maybeUnlock, 900);   // v170
  $('pushmenu')?.addEventListener('click', async e => { A.sfx.click(); if (!C.getNick()) { notice('🏁 PRIMA FAI UN GIRO IN CLASSIFICA CON IL TUO NOME', 'gold'); return; } await pushToggle(e.currentTarget); renderReady(); });   // v154
  $('thfit')?.addEventListener('click', e => { e.stopPropagation(); const id = $('thfit').dataset.bike; if (P.ownsBike(id)) { P.buyBike(id); A.sfx.click(); toast('🎯 IN SELLA: ' + P.currentBike().name.toUpperCase() + ' · +10% PUNTI QUI', 'green'); renderReady(); renderSide(); } });   // v150
  document.querySelectorAll('.diffb').forEach(b => b.onclick = () => { try { localStorage.setItem('edt-diff', b.dataset.diff); } catch {} A.sfx.click(); document.querySelectorAll('.diffb').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); toast(['😎 EASY: TRANQUILLI, È UN GIRO EASY', 'NORMALE: AVVERSARI VERI', '🔥 HARD EDT: VANNO A TUTTA'][+b.dataset.diff], 'gold'); });   // v195
  if ($('twafb')) $('twafb').onclick = () => { A.sfx.click(); showProblem(true); };   // v194
  $('duelbtn').onclick = () => { A.sfx.click(); if (SF.inRoom()) SF.setInfo(duelInfo()); renderDuel(); if (seraNow() && !SF.inRoom()) $('duelfind')?.click(); };   // v191 · nella sfida della sera si entra subito nella ricerca   // v172 · rientrando nella sfida l'altro sa con che moto corri adesso
  $('extrabox')?.addEventListener('toggle', e => { try { localStorage.setItem('edt-extra', e.target.open ? '1' : '0'); } catch {} });
  $('thumbmenu')?.addEventListener('click', async () => { A.sfx.click(); const nx = { j: 't', t: 'p', p: 'j' }[steerPref()]; try { localStorage.setItem('edt-steer', nx); } catch {} if (nx === 't' && !tiltOn) { await setTilt(true); const tb = $('tiltmenu'); if (tb) tb.classList.toggle('on', tiltOn); } $('thumbmenu').innerHTML = steerLabel(); toast({ j: '🕹 LEVETTA A SINISTRA PER STERZARE · GAS E FRENO A DESTRA', t: '📱 INCLINA IL TELEFONO A DESTRA E SINISTRA PER STERZARE', p: '👍 TIENI IL POLLICE SUL GAS E SCORRI A DESTRA E SINISTRA PER STERZARE' }[nx], 'gold'); schedulePrep(); });   // v222 · joypad / inclinando / pollice
  $('sensmenu')?.addEventListener('click', () => { A.sfx.click(); $('sensmenu').innerHTML = iconize(cycleSens()); toast({ s: '🎚 STERZO MORBIDO: INCLINA DI PIÙ, PIÙ PRECISO', m: '🎚 STERZO MEDIO', h: '🎚 STERZO RAPIDO: BASTA INCLINARE POCO' }[tiltSens], 'green'); });   // v149
  $('litemenu')?.addEventListener('click', () => { A.sfx.click(); const on = world?.setLite?.(!world.isLite()); const b = $('litemenu'); b.classList.toggle('on', !!on); b.innerHTML = iconize('⚙ GRAFICA LEGGERA: ' + (on ? 'SÌ' : 'NO')); toast(on ? '⚙ GRAFICA LEGGERA: MENO OMBRE E DETTAGLI, PIÙ FLUIDO' : '✨ GRAFICA PIENA', 'green'); });   // v149 · anche dal menu, non solo dalla pausa
  $('bugmenu')?.addEventListener('click', () => { A.sfx.click(); showProblem(); });   // v149
  $('cloudmenu')?.addEventListener('click', () => { A.sfx.click(); showCloudInfo(); });   // v149
  $('rulesmenu')?.addEventListener('click', () => { A.sfx.click(); openHub('regole'); });
  $('champchip').onclick = () => { A.sfx.click(); renderChamp(); };   // v130
  $('starchip').onclick = () => { A.sfx.click(); renderStars(); };
  $('schoolmenu').onclick = () => { A.sfx.click(); mode = 22; renderReady(); start(); };   // v140
  $('sukachip')?.addEventListener('click', sukaGo);
  $('schoolchip')?.addEventListener('click', () => { A.unlock(); A.sfx.click(); mode = 22; renderReady(); start(); });
  if (!$('sukachip') && !sukaInfo()) C.loadGroup?.('edt').then(() => { if (state === 'ready' && !$('sukachip') && sukaInfo() && document.querySelector('.homeduo')) { document.querySelector('.homeduo').insertAdjacentHTML('beforebegin', sukaChipHTML()); iconizeEl($('sukachip')); $('sukachip').addEventListener('click', sukaGo); } }).catch(() => {});
  $('radiochip').onclick = () => { A.sfx.click(); renderRadio(); };
  $('xmaschip')?.addEventListener('click', () => { A.sfx.click(); mode = 17; profile.mode = mode; P.save(); renderReady(); });   // v127
  $('openshop').onclick = () => renderShop(renderReady);
  $('opengarage').onclick = () => { A.sfx.click(); openHub('garage'); };
  $('alltracks').onclick = () => { A.sfx.click(); renderTracks(renderReady); };
  if ($('vidmenu')) $('vidmenu').onclick = () => { A.sfx.click(); const on = !vidOn(); try { localStorage.setItem('edt-vid', on ? '1' : '0'); } catch {} $('vidmenu').innerHTML = iconize('🎬 VIDEO DEI MOMENTI: ' + (on ? 'SÌ' : 'NO')); $('vidmenu').classList.toggle('on', on); toast(on ? '🎬 A FINE GARA ANCHE IL VIDEO DEL SALTO E DELLA CADUTA (SUI TELEFONI LENTI PUÒ SCATTARE UN PO\')' : '🎬 SOLO LE FOTO DEI MOMENTI', 'green'); };   // v214
  if ($('vibramenu')) $('vibramenu').onclick = () => { hapticOn = !hapticOn; try { localStorage.setItem('edt-vibra', hapticOn ? '1' : '0'); } catch {} $('vibramenu').innerHTML = iconize('📳 VIBRAZIONE: ' + (hapticOn ? 'SÌ' : 'NO')); $('vibramenu').classList.toggle('on', hapticOn); if (hapticOn) buzz([40, 50, 40]); };
  if ($('tiltmenu')) $('tiltmenu').onclick = async () => { const on = await setTilt(!tiltOn); $('tiltmenu').innerHTML = iconize('📱 STERZO INCLINANDO: ' + (on ? 'SÌ' : 'NO')); $('tiltmenu').classList.toggle('on', on); if (on) toast('📱 INCLINA IL TELEFONO A DESTRA E SINISTRA PER STERZARE', 'green'); };
  radioDraw();
  $('radiobar').onclick = () => { A.unlock(); quietMenu = false; radioTap(); A.menuMusic(); renderReady(); };
  $('radiomenu').onclick = () => { A.unlock(); quietMenu = false; radioSet(!A.isRadioOn()); radioDraw(); A.menuMusic(); $('radiomenu').innerHTML = iconize(radioLabel()); $('radiomenu').classList.toggle('on', A.isRadioOn()); $('musicmenu').innerHTML = iconize(A.isMusicOn() ? '🎵 MUSICA: SÌ' : '🔇 MUSICA: NO'); };   // v240
  $('musicmenu').onclick = () => {
    A.unlock(); A.setMusic(!A.isMusicOn()); $('musicmenu').innerHTML = iconize(A.isMusicOn() ? '🎵 MUSICA: SÌ' : '🔇 MUSICA: NO');
    if (A.isMusicOn()) { quietMenu = false; A.menuMusic(); } else A.musicStop();   // v109 · nel menu la canzone resta in sottofondo
  };
  if ($('opengroup')) {
    $('opengroup').onclick = () => { showHub('classifica'); renderGroup(renderReady, mode); };
    C.load().then(d => { const top = d.boards?.[mode]?.[0]; if ($('thlead')) $('thlead').innerHTML = heroLead(d); if ($('grouplead')) $('grouplead').textContent = top ? `1° ${top.n} · ${top.s.toLocaleString('it-IT')}` : 'nessuno ancora: vai!'; if ($('playercount')) $('playercount').innerHTML = playerCountHTML(d); cupBar(d); rivalBar(d); setTimeout(() => checkOvertakes(d), 400); }).catch(() => {});
    rivalBar(C.cached());
    if ($('cupbar')) { cupBar(C.cached()); $('cupbar').onclick = () => { A.sfx.click(); showHub('classifica'); renderGroup(renderReady, 'cup'); }; }
  }
  $('testvoci').onclick = () => {
    const names = { vai: 'Vai Ciccio!', success: 'Così si fa!', gas: 'Dai gas!', yeehaw: 'Yee-haw!', campa: 'Campa giù!', fine: 'Fatto' };
    $('testvoci').disabled = true;
    A.unlock();
    A.testVoices((k, ok, st) => {
      $('testvoci').innerHTML = iconize(k === 'fine' ? '🔊 PROVA VOCI' : `🔊 ${names[k]}${ok ? '' : ' (manca)'}${st !== 'running' ? ' · audio ' + st : ''}`);
      if (k === 'fine') $('testvoci').disabled = false;
    });
  };
  // v43 · a schermo intero il pannello piloti/garage/classifica non si vede: si esce e si va lì.
  const toPage = sel => { const go = () => document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); if (inFull()) { exitFull(); setTimeout(go, 350); } else go(); };
  $('pilotchip').onclick = () => { openHub('pilota', true); };
  if ($('homebtn')) $('homebtn').onclick = () => { if (inFull()) exitFull(); setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 350); };
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    const m = P.MODES[Number(b.dataset.mode)];
    if (!P.isUnlocked(m)) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); toast(m.event === 'xmas' ? '🎄 CHRISTMAS MADNESS: SI APRE IL 1° DICEMBRE!' : '🔒 PERCORSO BLOCCATO: ARRIVA AL LIVELLO ' + m.unlock, 'red'); return; }
    mode = m.id; profile.mode = mode; P.save(); A.sfx.click();
    renderReady(); renderSide();
  });
  // v103 · scheda percorso scorrevole: frecce o swipe per cambiare percorso
  const heroGo = dir => {
    const i = heroList.findIndex(m => m.id === mode), n = heroList[(i + dir + heroList.length) % heroList.length];
    if (!n || n.id === mode) return;
    mode = n.id; profile.mode = mode; P.save(); A.sfx.click(); heroDir = dir > 0 ? 'r' : 'l';
    renderReady(); renderSide(); heroDir = '';
  };
  if ($('thprev')) { $('thprev').onclick = () => heroGo(-1); $('thnext').onclick = () => heroGo(1); }
  document.querySelectorAll('.dcard[data-go]').forEach(b => b.onclick = () => heroGo(Number(b.dataset.go)));
  const th = $('trackhero');
  if (th && heroList.length > 1) {
    let sx = 0, sy = 0, on = false;
    th.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; on = true; }, { passive: true });
    th.addEventListener('touchend', e => { if (!on) return; on = false; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) heroGo(dx < 0 ? 1 : -1); }, { passive: true });
  }
  setDisabled(false);
  hud();
  markWait();   // v151 · se si sta aspettando il 3D, il tasto resta «CARICO LA PISTA…»
}

// Classifica derapate di Ice Scrofy (tu + i tre compagni).
function iceTable(win) {
  const rows = [{ n: profile.rider, d: Math.round(driftScore), me: true }, ...rivals.map(r => ({ n: r.name, d: Math.round(r.drift) }))].sort((a, b) => b.d - a.d);
  return `<br>❄ <b>${run.position}° su ${rows.length}</b> nella gara di derapate${run.position === 1 && win ? ' · re del ghiaccio +500' : ''}<span class="icetable">${rows.map((r, i) => `<span class="${r.me ? 'me' : ''}"><i>${i + 1}°</i>${r.n}<b>${r.d.toLocaleString('it-IT')}</b></span>`).join('')}</span>`;
}
// v107.6 · risultati: MENU e UN ALTRO GIRO sempre in alto (su tablet i bottoni in fondo restavano fuori schermo)
// v109.3 · OBIETTIVO DI OGGI: un tocco e sei sul percorso giusto
document.addEventListener('click', e => {
  const g = e.target.closest?.('#goalchip'); if (!g || state !== 'ready') return;
  const m = +g.dataset.goal; A.sfx.click();
  if (m !== mode && P.MODES[m]) { mode = m; profile.mode = mode; P.save(); renderReady(); }
  setTimeout(() => $('start')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
});
document.addEventListener('click', e => {
  if (state !== 'ended') return;
  if (e.target.closest('#sfidaamico') || e.target.closest('#shareScore') || e.target.closest('#sharestory')) starterTick('share');   // v129
  if (e.target.closest('#sfidaamico')) {   // v108.8 · il gioco gira da solo: ogni giro diventa una sfida da mandare
    A.sfx.click();
    const nick = C.getNick() || profile.rider, md = P.MODES[mode], pts = Math.floor(score).toLocaleString('it-IT');
    const what = ice ? Math.round(driftM) + ' m di traverso' : leap ? C.fmtJump(leapBest || 0) + ' di salto' : pts + ' punti';
    const url = challengeURL();
    shareText(`Ho fatto ${what} a «Tranquilli, è un Giro Easy!» (${md.id === 3 ? 'Sfida del giorno' : md.name}). Riesci a battermi? Gioca gratis dal telefono:`, url);
    return;
  }
  if (e.target.closest('#resnext, #nexttrack')) { nextTrackGo(); return; }   // v220 · tasto PROSSIMO in alto
  if (e.target.closest('#resmenu')) { A.sfx.click(); renderReady(); }
  else if (e.target.closest('#resagain')) { retryGift = !!e.target.closest('#resagain').dataset.gift; $('again')?.click(); }   // v164
});
// v109.4 · chi arriva da fuori, nei primi giri: niente battute EDT che non può capire
const freshPlayer = () => !C.isEdt() && (P.profile.totals?.runs || 0) <= 3;
function perfRunHTML() {   // v109.6 · numeri della fluidità del giro appena fatto (solo col contatore acceso)
  const R = perfRun; perfRun = null; if (!perfOn || !R || R.n < 30) return '';
  const fps = Math.round(R.n * 1000 / R.ms), q = world?.perfInfo ? world.perfInfo() : {};
  return `<div class="perfrun"><b>FLUIDITÀ DEL GIRO</b> ${fps} FPS medi · minimo ${R.minFps === 999 ? fps : Math.round(R.minFps)} · scatti ${R.hitch} su ${R.n} fotogrammi · picco ${Math.round(R.worst)} ms<br>JS ${(R.js / R.n).toFixed(1)} ms · 3D ${(R.gl / R.n).toFixed(1)} ms · resto ${Math.max(0, R.ms / R.n - R.js / R.n - R.gl / R.n).toFixed(1)} ms · Q${q.q ?? '?'}${q.lite ? ' leggera' : ''} · ×${q.pr ?? '?'} · ${q.calls ?? '?'} oggetti · ${innerWidth}×${innerHeight}@${devicePixelRatio} · audio ${A.audioState?.()} · inclina ${tiltOn ? 'sì' : 'no'} · v${GAME_VERSION}</div>`;
}
function renderResult(win, res, reason = '', timeBonus = 0) {
  const fresh = freshPlayer(), perfBox = perfRunHTML();
  const rank = win ? (score >= 30000 ? 'LEGGENDA EDT' : score >= 15000 ? 'MANICO DEL GIORNO' : 'MISSIONE COMPIUTA') : 'GIRO DIVERSAMENTE EASY';
  const md = P.MODES[mode];
  const xpTotal = res.scoreXp + res.missionsXp;
  $('overlay').classList.remove('hidden');
  setMenu(true);
  $('card').innerHTML = `
    ${perfBox}<div class="restop"><button class="resmenu" id="resmenu" type="button">⬅ MENU</button><span class="resright">${win && !champRun && !(run.position > 1 && v2Gap) ? '<button class="resagain" id="resagain" type="button">RIFALLO</button>' : ''}${nextTrack() ? `<button class="resnext" id="resnext" type="button" title="Prossimo percorso: ${nextTrack().name}">PROSSIMO ${icon('chevrons')}</button>` : ''}</span></div>${!win && !champRun ? `<button class="primary big retrybig" id="resagain" type="button"${retryOk() ? ' data-gift="1"' : ''}><span>${retryOk() ? 'RIPROVA CON +10 SECONDI' : 'RIPROVA SUBITO'}</span>${icon('chevrons')}</button>` : ''}
    <div class="eyebrow">${rank} · ${md.id === 3 ? 'SFIDA DEL ' + P.todayLabel() : md.name.toUpperCase()}</div>
    <div class="resulthead">${avatarHTML(profile.rider, 'big')}<h1>${leap ? (win ? `${leapBest.toFixed(1).replace('.', ',')} METRI<br><em>IN PIEDI!</em>` : 'SALTO<br><em>NULLO.</em>') : gev && (win || gevPresa) ? (win && gevMulte ? 'ARRIVATO,<br><em>MA CON MULTA.</em>' : win ? 'SEMINATE<br><em>LE GEV!</em>' : reason === 'time' ? 'TI HANNO<br><em>RAGGIUNTO.</em>' : 'MULTA!<br><em>VERBALE EDT.</em>') : ice && win && run.position === 1 ? 'RE DEL<br><em>GHIACCIO!</em>' : win ? 'COSÌ<br><em>SI FA!</em>' : reason === 'time' ? 'FUORI TEMPO<br><em>MASSIMO.</em>' : fresh ? 'PER UN<br><em>PELO!</em>' : 'COLPA<br><em>DI ANGELO.</em>'}</h1></div>
    <div class="scoreticket ${res.isRecord ? 'record' : ''}"><b id="finalscore">0</b><span>PUNTI EDT</span>${res.isRecord ? '<i class="stamp">NUOVO RECORD!</i>' : ''}</div>
    <div class="resultstats">
      <div><b>${run.caps}</b><small>BIRRE</small></div>
      ${ice ? `<div><b>${driftCount}</b><small>DERAPATE</small></div><div><b>${driftBest.toLocaleString('it-IT')}</b><small>LA PIÙ BELLA</small></div><div><b>${Math.round(driftM)} m</b><small>DI TRAVERSO</small></div>` : `<div><b>${run.jumps}</b><small>${NEXT_PISTA[mode] !== undefined ? 'TRONCHI' : 'SALTI'}</small></div>`}
      ${NEXT_PISTA[mode] !== undefined && !run.wheelieMax ? '' : `<div><b>${run.wheelieMax ? run.wheelieMax.toFixed(1).replace('.', ',') + 's' : run.perfect}</b><small>${run.wheelieMax ? 'IMPENNATA' : 'PERFETTI'}</small></div>`}
      ${NEXT_PISTA[mode] !== undefined ? '' : `<div><b>×${run.maxMult}</b><small>COMBO MAX</small></div>`}
      ${leap || ice ? '' : `<div><b>${run.hits}</b><small>CADUTE</small></div>`}
      <div><b>${win ? elapsed.toFixed(1).replace('.', ',') + 's' : Math.floor(course / GAME_LENGTH * 100) + '%'}</b><small>${win ? 'TEMPO' : 'PERCORSO'}</small></div>
    </div>
    ${momentiHTML()}
    ${C.isEdt() || !win || champRun ? '' : '<button class="primary big sfidabtn" id="sfidaamico" type="button"><span>SFIDA UN AMICO</span><small>mandagli il tuo punteggio da battere</small></button>'}   <!-- v214 · sfida e pilota sotto il punteggio -->
    ${!C.isEdt() && !isCustom() ? `<button class="secondary rescustom" id="rescustom" type="button">${icon('helmet')} CREA IL TUO PILOTA <small>casco, nome e numero: in classifica ci vai tu</small></button>` : ''}
    ${gev && (gevPresa || (win && gevMulte)) ? gevVerbale() : ''}<p class="resulttext">${gev && win && !gevMulte ? '<b>Niente verbali, più boccali!</b> ' : ''}${whoRan()} ${gev && gevPresa ? `è stato fermato dalle GEV al ${Math.floor(course / GAME_LENGTH * 100)}% del percorso.` : win ? `è arrivato al rifugio in <b>${elapsed.toFixed(1).replace('.', ',')} s</b>${timeBonus ? ` · bonus tempo +${timeBonus.toLocaleString('it-IT')}` : ''}.` : reason === 'time' ? `si è fermato al ${Math.floor(course / GAME_LENGTH * 100)}% del percorso. Al rifugio hanno già chiuso la cucina.` : fresh ? 'ci ha provato fino all’ultimo: al prossimo giro va meglio, gli ostacoli ormai li conosci.' : 'ci ha creduto fino all’ultimo. “Dopo migliora”, dicevano.'}
      ${ice ? iceTable(win) : ''}${run.position && !ice ? `<br>🏁 <b>${run.position}° su ${rivals.length + 1}</b> nel gruppo${run.position === 1 && win ? ' · primo al rifugio +500' : ''}${run.shortcuts ? ' · ' + run.shortcuts + (fresh ? (run.shortcuts > 1 ? ' scorciatoie' : ' scorciatoia') : (run.shortcuts > 1 ? ' tagli' : ' taglio') + ' di Angelo') : ''}` : ''}      ${res.position ? `<br><b>${res.position}° su questo telefono</b>` : ''}${!leap && !ice ? (run.hits ? `<br>💥 <b>${run.hits} ${run.hits > 1 ? 'cadute' : 'caduta'}</b>${run.fallLine ? ' · «' + run.fallLine + '»' : ''}` : win ? '<br>💥 <b>Zero cadute</b>: giro pulito, roba rara.' : '') : ''}${earsPermanent ? '<br>🐰 Finito con le orecchie da coniglio (più di 3 errori).' : ''}${run.ghostRecord ? '<br>👻 Miglior tempo al rifugio: ' + run.finishTime.toFixed(1).replace('.', ',') + ' s — il tuo fantasma ti aspetta al prossimo giro.' : ''}${!res.isRecord && res.previousBest ? ` · record: ${res.previousBest.toLocaleString('it-IT')}` : ''}</p>
    ${win && !champRun && run.position > 1 && v2Gap ? `<button class="primary big retrybig gapretry" id="resagain" type="button"><span>RIPROVA SUBITO<small>ti mancano ${v2Gap.t.toFixed(1).replace('.', ',')} s per battere ${v2Gap.n.charAt(0) + v2Gap.n.slice(1).toLowerCase()}</small></span>${icon('chevrons')}</button>` : ''}${C.enabled() && score > 0 && !C.getNick() ? '<div class="groupres gtop" id="groupres"></div>' : ''}${ghostChallengeHTML(score, true)}
    ${pushAskHTML(win, score)}
    ${nextTrackHTML(win)}
    ${resNudges([vipResHTML(res), schoolResHTML(win, res), sukaResHTML(win), champResHTML(res.champ), starResHTML(res), edtNudgeHTML(), tomorrowHTML(), installNudgeHTML(win), shopNudgeHTML()])}
    <div class="loot">
      ${run.fitBonus ? `<div class="derbywin fitwin">🎯 <span>MOTO GIUSTA PER QUESTO PERCORSO: ${P.currentBike().name}</span><b>+${run.fitBonus.toLocaleString('it-IT')} punti</b></div>` : ''}
      ${res.seasonGift ? `<div class="derbywin s11win">🎁 <span>REGALO DELLA STAGIONE 11: MAGLIA «STAGIONE 11» (la trovi nel garage)</span><b>+${res.seasonGift.beers} 🍺</b></div>` : ''}
      ${res.derby ? `<div class="derbywin">⚔ <span>DERBY DEL GIORNO VINTO: ${res.derby.text}</span><b>+${res.derby.beers} 🍺</b></div>` : ''}
      <div class="beerline">🍺 <b>+${res.beersEarned}</b> birre portate al rifugio${res.weeklyX2 ? ' <em class="wkx2">🔥 ×2 PERCORSO DELLA SETTIMANA</em>' : ''} <small>in cassa: ${res.wallet} 🍺</small></div>
      ${res.prize ? `<div class="prize"><span class="pi">${res.prize.icon}</span><span><small>PREMIO DEL RIFUGIO</small><b>${res.prize.name}${res.prize.amount ? ' +' + res.prize.amount + ' 🍺' : ''}</b>${res.prize.amount ? '' : '<em>' + res.prize.desc + ' (prossimo giro)</em>'}</span></div>` : `<div class="noprize">Arriva al rifugio per vincere un premio.</div>`}
    </div>
    <details class="resxp"${res.after.level > res.before.level ? ' open' : ''}><summary>${icon('chevrons')} +${xpTotal} XP${res.completed.length + (res.weeklyDone?.length || 0) ? ' · ' + (res.completed.length + (res.weeklyDone?.length || 0)) + ' missioni compiute' : ''}${res.after.level > res.before.level ? ' · LIVELLO ' + res.after.level + '!' : ''}</summary>   <!-- v214 · missioni e XP chiusi: risultati piu' corti -->
    ${res.weeklyDone?.length ? `<div class="donelist weeklydone">${res.weeklyDone.map(c => `<div><span>🗓 MISSIONE DELLA SETTIMANA: ${c.text}</span><b>+${c.beers} 🍺</b></div>`).join('')}</div>` : ''}
    ${res.completed.length ? `<div class="donelist">${res.completed.map(c => `<div><span>✔ ${c.text}</span><b>+${c.xp} XP</b></div>`).join('')}</div>` : ''}
    <div class="xpline">+${xpTotal} XP ${res.after.level > res.before.level ? `· <b class="lvup">LIVELLO ${res.after.level}: ${res.after.grade.toUpperCase()}!</b>` : ''}</div>
    ${levelBar(res.after)}
    </details>
    ${res.after.level > res.before.level ? P.SHOWN().filter(m => m.unlock > res.before.level && m.unlock <= res.after.level).map(m => `<div class="unlock track"><i class="ic-holder">🏁</i><span>NUOVO PERCORSO SBLOCCATO: <b>${m.name}</b></span></div>`).join('') : ''}
    ${(res.trophiesNew || []).map(t => `<div class="unlock trophy"><i class="ic-holder">${t.icon}</i><span>NUOVO TROFEO: <b>${t.name}</b> · ${t.desc}</span></div>`).join('')}
    ${res.unlocked.map(l => `<div class="unlock"><i style="--a:${l.plastic};--b:${l.accent}"></i><span>NUOVA LIVREA SBLOCCATA: <b>${l.name}</b> · sceglila nel garage</span></div>`).join('')}
    ${duel?.racing ? '<div class="duelres" id="duelres"></div>' : ''}
    ${C.enabled() && score > 0 && C.getNick() ? '<div class="groupres" id="groupres"></div>' : ''}${C.enabled() && (!win || run.position > 1) && !P.MODES[mode].school ? excuseBtn('', 'resexcuse') : ''}
    <button class="cardprev" id="cardprev" type="button"><img alt="Cartolina del risultato" src="${cardURL || 'data:,'}"><span><b>📸 LA TUA CARTOLINA</b><small>${C.isEdt() ? 'Toccala e mandala nel gruppo WhatsApp: risultato, posizione e link per giocare.' : 'Toccala e mandala su WhatsApp: risultato e link per sfidarti.'}</small></span></button>
    <div class="sharerow"><button class="secondary" id="shareScore" type="button">📲 CARTOLINA</button><button class="secondary" id="sharestory" type="button">📸 STORIA</button></div>
    <div class="actions">
      <button class="primary big" id="again"><span>${P.MODES[mode].school && win ? 'VIA ALLA CARRIERA: GIRO EASY' : champRun && P.champ() ? 'AVANTI: GARA ' + (P.champ().i + 1) + ' DI 5' : champRun ? 'UN ALTRO GIRO' : 'UN ALTRO GIRO'}</span>${icon('chevrons')}</button>
      ${replayReady() ? '<button class="secondary replaybtn" id="replaybtn" type="button">🎬 RIVEDI GLI ULTIMI 10 s</button><button class="secondary replaybtn hot" id="replayvid" type="button">🎥 CLIP DEL GIRO (VIDEO PER LE STORIE)</button>' : ''}
      <button class="secondary shopsec" id="shopres">🔧 OFFICINA</button>
    </div>`;
  iconizeEl($('card'));
  $('rescustom')?.addEventListener('click', () => { A.sfx.click(); renderCustom(renderReady); });
  $('installnudge')?.addEventListener('click', () => { A.sfx.click(); $('installapp')?.click(); });   // v138
  $('edtnform')?.addEventListener('submit', async e => {   // v139
    e.preventDefault(); const w = $('edtnword').value, twin = edtTwin();
    if (!(await C.checkSecret(w))) { toast('PAROLA SEGRETA SBAGLIATA', 'red'); A.sfx.click(); return; }
    C.setEdt(true); C.rememberSecret(w); if (twin) C.setNick(C.cleanNick(twin)); syncShare(); A.sfx.click();
    toast('🏁 BENVENUTO NELL’EDT: DAL PROSSIMO GIRO SEI NELLA CLASSIFICA DEGLI AMICI', 'green');
    document.querySelector('.edtnudge')?.remove(); renderSide();
  });
  $('again').onclick = againGo;   // v220 · PROSSIMO e la carta del prossimo percorso: click delegato, funzionano anche tornando ai risultati
  $('pushask')?.addEventListener('click', async e => { const b = e.currentTarget; A.sfx.click(); if (await pushToggle(b)) b.remove(); });   // v154
  drawDuelResult();
  if ($('menu')) $('menu').onclick = renderReady;
  $('shopres').onclick = () => renderShop(renderReady);
  $('shopnudge')?.addEventListener('click', () => { A.sfx.click(); renderShop(renderReady, 'upg'); setTimeout(() => { const b = document.querySelector('[data-buy="engine"]'); if (b) { b.closest('.upg')?.classList.add('nudged'); b.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 250); });
  $('shareScore').onclick = $('cardprev').onclick = () => shareScore(win, res);
  if ($('sharestory')) $('sharestory').onclick = () => shareScore(win, res, 'story');
  cardCtx = { win, res }; refreshCardPreview();
  const bindResult = () => { $('cardprev').onclick = () => shareScore(win, res); if ($('sharestory')) $('sharestory').onclick = () => shareScore(win, res, 'story'); refreshCardPreview(); $('again').onclick = againGo; drawDuelResult(); if ($('menu')) $('menu').onclick = renderReady; $('shopres').onclick = () => renderShop(renderReady); $('shareScore').onclick = () => shareScore(win, res); if ($('finalscore')) $('finalscore').textContent = score.toLocaleString('it-IT'); if ($('groupres') && lastGroupRun) groupResult(lastGroupRun); };
  resultSnapshot = { html: $('card').innerHTML, bind: bindResult };
  const gOK = win && !ice && P.MODES[mode].random !== 'run';
  if (P.MODES[mode].school) document.getElementById('groupres')?.remove();
  if ($('groupres')) groupResult({ hits: run.hits || 0, score, mode, rider: riderTag(), time: ice ? Math.round(driftM * 10) / 10 : win ? (leap ? leapBest : elapsed) : 0, win, g: gOK ? C.encodeGhost([...ghostSplits, GAME_LENGTH]) : '' });
  // Conteggio animato del punteggio
  const target = score, t0 = performance.now();
  const tick = now => {
    const k = Math.min(1, (now - t0) / 1100), v = Math.max(0, Math.floor(target * (1 - Math.pow(1 - k, 3))));
    const el = $('finalscore'); if (!el) return;
    el.textContent = v.toLocaleString('it-IT');
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  if ((win || res.isRecord) && !nextRes) confetti();   // v221 · niente coriandoli piatti dopo la festa 3D
}

// ---------- Classifica del gruppo (online) ----------
const MODE_LABEL = m => m === 3 ? 'SFIDA ' + P.todayLabel() : P.MODES[m].short;
// v195 · CIUCCIO: i giri fatti in Easy hanno il ciuccio accanto al nome; «SOLO HARD» mostra solo i giri in Hard EDT
const CIUCCIO = '<span class="ciuccio" title="Fatto in Easy: guida aiutata"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="6.2" r="3.6" fill="none" stroke="#7fd3ff" stroke-width="2.2"/><ellipse cx="12" cy="13.2" rx="8.2" ry="3.6" fill="#ff8fc4"/><circle cx="12" cy="13.2" r="1.8" fill="#fff"/><path d="M9.3 16.4q2.7 5.4 5.4 0" fill="#ffd7ea"/></svg></span>';
const lbHard = () => { try { return localStorage.getItem('edt-lb-hard') === '1'; } catch { return false; } };
const lbFilter = list => (list || []).filter(e => !lbHard() || e.e === 2);
const ciuccio = e => e && e.e === 0 ? CIUCCIO : '';
function groupListHTML(list, me = '', m = -1) {
  list = lbFilter(list).slice(0, 10); if (lbHard() && !list.length) return '<li class="empty">Nessun giro in Hard EDT qui: il primo posto dei duri è libero.</li>';
  if (!list?.length) return '<li class="empty">Ancora nessuno qui: il primo posto è libero.</li>';
  const mine = C.cleanNick(me).toLowerCase();
  const gh = ghostable(m);
  return list.map((e, i) => { const canG = gh && e.g && e.g.length > 8 && !(mine && e.n.toLowerCase() === mine); return `<li class="${i < 3 ? 'top' + (i + 1) : ''} ${mine && e.n.toLowerCase() === mine ? 'me' : ''}${canG ? ' ghostable' : ''}"${canG ? ` data-ghostn="${e.n}" data-ghostm="${m}" title="Corri contro il suo fantasma"` : ''}><span class="pos">${i + 1}</span>${entryAv(e, 'tiny')}<span class="who">${e.n}${ciuccio(e)}${crownOf(e.n)}${canG ? '<em class="gsfida">👻 SFIDA</em>' : ''}${e.r && e.r !== e.n ? `<small>${e.r}</small>` : ''}${e.m && P.BIKES.some(x => x.id === e.m) ? `<img class="bkm" src="img/bike-${e.m}.webp?t=${e.m === 'purcello' ? 2 : 1}" alt="" title="${P.BIKES.find(x => x.id === e.m).name}" loading="lazy">` : ''}${e.b != null ? `<small class="bikelv" title="livello moto${e.b >= 75 ? ' · livelli Leggenda' : ''}">${e.b >= 120 ? '👑' : e.b >= 100 ? '💎' : e.b >= 76 ? '🏅' : '🔧'}${e.b}</small>` : ''}</span><span class="when">${m === C.ICE_MODE && e.t ? '🌀 ' + C.fmtMetres(e.t) : m === C.JUMP_MODE && e.s % 10 === 7 && e.w && e.t ? '📏 ' + C.fmtJump(e.t) : e.bt ? '⏱ ' + C.fmtTime(e.bt) : e.w && e.t ? '⏱ ' + C.fmtTime(e.t) : ''}</span><b>${e.s.toLocaleString('it-IT')}</b></li>`; }).join('');
}
// v122 · classifica delle cadute
// v123 · contatore pubblico in home: telefoni che hanno aperto il gioco (dallo script); se lo script è vecchio, i piloti in classifica
function playerCountHTML(d) {
  if (!d) return '';
  if (d.players >= 20) return `${icon('helmet')} <b>${d.players.toLocaleString('it-IT')}</b> piloti hanno già provato Giro Easy`;
  const names = new Set(); Object.values(d.boards || {}).forEach(l => (l || []).forEach(e => names.add(String(e.n).toLowerCase())));
  return names.size >= 5 ? `${icon('helmet')} <b>${names.size}</b> piloti in classifica: manchi tu?` : '';
}
function fallsListHTML(list, me = '') {
  const wk = P.fallsWeek(); list = (list || []).filter(e => Math.floor(e.s / 1000) === wk).map(e => ({ ...e, s: e.s % 1000 }));   // v123 · solo la settimana in corso
  if (!list?.length) return '<li class="empty">Questa settimana non è ancora caduto nessuno. Per ora.</li>';
  const mine = C.cleanNick(me).toLowerCase();
  return list.map((e, i) => `<li class="${i < 3 ? 'top' + (i + 1) : ''} ${mine && e.n.toLowerCase() === mine ? 'me' : ''}"><span class="pos">${i + 1}</span>${entryAv(e, 'tiny')}<span class="who">${e.n}${e.r && e.r !== e.n ? `<small>${e.r}</small>` : ''}</span><span class="when"></span><b>💥 ${e.s.toLocaleString('it-IT')}</b></li>`).join('');
}
// v48 · classifica dei tempi migliori al rifugio
function timeListHTML(list, me = '', m = -1) {
  list = lbFilter(list);
  const jumpB = m === C.JUMP_MODE, iceB = m === C.ICE_MODE, fmt = jumpB ? C.fmtJump : iceB ? C.fmtMetres : C.fmtTime;
  if (!list?.length) return `<li class="empty">${jumpB ? 'Nessun salto atterrato in piedi qui.' : iceB ? 'Nessuna derapata in classifica qui.' : 'Nessuno è ancora arrivato al rifugio qui.'}</li>`;
  const mine = C.cleanNick(me).toLowerCase();
  return list.slice(0, 10).map((e, i) => `<li class="${i < 3 ? 'top' + (i + 1) : ''} ${mine && e.n.toLowerCase() === mine ? 'me' : ''}"><span class="pos">${i + 1}</span>${entryAv(e, 'tiny')}<span class="who">${e.n}${ciuccio(e)}${e.r && e.r !== e.n ? `<small>${e.r}</small>` : ''}</span><span class="when">${e.s ? e.s.toLocaleString('it-IT') + ' pt' : ''}</span><b>${jumpB ? '📏' : iceB ? '🌀' : '⏱'} ${fmt(e.t)}</b></li>`).join('');
}
let groupKind = 'score';
// v78 · Coppa della settimana: punti 10-8-6-5-4-3-2-1 ai primi 8 di ogni percorso (settimana da lunedì a domenica)
const CUP_PTS = [10, 8, 6, 5, 4, 3, 2, 1];
function cupDaysLeft() { const d = new Date().getDay(); return d === 0 ? 0 : 7 - d; }
function cupMine(w, nick = C.getNick()) { if (!w || !nick) return null; const i = w.list.findIndex(e => e.n.toLowerCase() === nick.toLowerCase()); return i >= 0 ? { pos: i + 1, ...w.list[i] } : null; }
function cupListHTML(list, me = '') {
  if (!list?.length) return '<li class="empty">Questa settimana nessuno ha ancora corso: la coppa è libera.</li>';
  const mine = C.cleanNick(me).toLowerCase();
  return list.slice(0, 15).map((e, i) => `<li class="${i < 3 ? 'top' + (i + 1) : ''} ${mine && e.n.toLowerCase() === mine ? 'me' : ''}"><span class="pos">${i + 1}</span>${entryAv(e, 'tiny')}<span class="who">${e.n}${e.r && e.r !== e.n ? `<small>${e.r}</small>` : ''}</span><span class="when">${e.w ? '🥇×' + e.w + ' · ' : ''}${e.c} ${e.c === 1 ? 'percorso' : 'percorsi'}</span><b>${e.p} pt</b></li>`).join('');
}
function cupBar(d) {
  const bar = $('cupbar'); if (!bar) return;
  const w = d?.week; if (!w || !Array.isArray(w.list)) { bar.hidden = true; potwCard(null); return; }   // v109.4 · risposta incompleta del server: niente errore
  bar.hidden = false;
  const lead = w.list[0], me = cupMine(w), left = cupDaysLeft();
  $('cuplead').textContent = lead ? `1° ${lead.n} · ${lead.p} pt` : 'nessuno ancora: prendila tu!';
  $('cupme').textContent = (me ? `tu ${me.pos}° · ${me.p} pt · ` : '') + (left ? `finisce tra ${left} ${left === 1 ? 'giorno' : 'giorni'}` : 'ultimo giorno!');
  $('cupprev').innerHTML = '';
  potwCard(w);
  showPodium(w);
}
// v229 · MISSIONI in un riquadro sopra il menu: prima la lista si apriva in fondo alla pagina, sotto lo schermo, e il tasto sembrava rotto (segnalato da Moreno)
function showMissions() {
  $('missionpop')?.remove();
  const el = document.createElement('div'); el.className = 'podium'; el.id = 'missionpop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Missioni');
  el.innerHTML = `<div class="podbox statsbox missionpop"><button class="missionx" type="button" id="missionx" aria-label="Chiudi">✕</button><small>IN CORSO ADESSO</small><b class="podtitle">MISSIONI</b>
    <p>Si completano da sole mentre giri. Fatta una, ne arriva un'altra.</p>
    <div class="missions"><ul>${missionsHTML()}</ul>
    <div class="wkhead">🗓 MISSIONI DELLA SETTIMANA · uguali per tutti, cambiano il lunedì</div>
    <ul class="weekly">${P.weeklyMissions().map(m => `<li class="${m.done ? 'done' : ''}"><span class="mtext">${m.done ? '✔ ' : ''}${m.text}</span><span class="mxp">+${m.beers} 🍺</span></li>`).join('')}</ul></div>
    <button class="linkbtn statsbtn" type="button" id="openstats">⏱ STATISTICHE E TROFEI ›</button>
    <button class="primary" type="button" id="missionok"><span>CHIUDI</span></button></div>`;
  topLayer().appendChild(el); iconizeEl(el);
  el.onclick = e => { if (e.target === el) el.remove(); };
  $('missionx').onclick = $('missionok').onclick = () => { A.sfx.click(); el.remove(); };
  $('openstats').onclick = () => { A.sfx.click(); el.remove(); showStats(); };
}
// v96 · statistiche di sempre del pilota
function showStats() {
  const st = P.stats(), f = n => Math.round(n || 0).toLocaleString('it-IT');
  const rows = [['🏁', 'Gare', f(st.runs)], ['🥇', 'Vittorie', f(st.wins)], ['🏆', 'Podi', f(st.podi)], ['🛖', 'Arrivi al rifugio', f(st.finished)],
    ['🛣', 'Chilometri', (st.km || 0).toFixed(1).replace('.', ',') + ' km'], ['🦘', 'Salti', f(st.jumps)], ['🍺', 'Birre raccolte', f(st.caps)], ['⚡', 'Turbo usati', f(st.turbos)],
    ['🚀', 'Partenze a razzo', f(st.holeshots)], ['🍻', 'Soste al bar', f(st.bars)], ['💥', 'Botte prese', f(st.hits)], ['🗓', 'Missioni settimanali', f(st.weekly)],
    ['🌀', 'Metri di derapata (totale)', f(st.driftM) + ' m'], ['❄', 'Derapata più lunga in un giro', f(st.bestDrift) + ' m'], ['📏', 'Salto più lungo', (st.bestLeap || 0).toFixed(1).replace('.', ',') + ' m'], ['🌲', 'Slalom più lungo', '×' + f(st.bestSlalom)]];
  const best = Object.entries(st.best || {}).map(([m, t]) => `<li><span>${P.MODES[m]?.name || m}</span><b>⏱ ${String(t).replace('.', ',')} s</b></li>`).join('');
  const el = document.createElement('div'); el.className = 'podium'; el.id = 'statsbox';
  el.innerHTML = `<div class="podbox statsbox"><small>${profile.rider.toUpperCase()}${C.getNick() ? ' · ' + C.getNick() : ''}</small><b class="podtitle">STATISTICHE</b>
    <ul class="statgrid">${rows.map(r => `<li><i>${r[0]}</i><span>${r[1]}</span><b>${r[2]}</b></li>`).join('')}</ul>
    ${best ? `<div class="wkhead">⏱ TEMPI MIGLIORI AL RIFUGIO</div><ul class="statbest">${best}</ul>` : ''}
    <div class="wkhead">🏅 BACHECA TROFEI · ${P.TROPHIES.filter(t => P.trophies()[t.id]).length}/${P.TROPHIES.length}</div>
    <ul class="trophies">${P.TROPHIES.map(t => { const d = P.trophies()[t.id]; return `<li class="${d ? 'got' : ''}"><i>${t.icon}</i><b>${t.name}</b><small>${t.desc}${t.id === 'vip' ? (d ? ` · codice <b>${vipCode()}</b> · <a href="${waLink(vipMsg())}" target="_blank" rel="noopener">mandalo al Gabbah</a>` : ` · ${P.stats().hits || 0}/${VIP_FALLS}`) : ''}</small></li>`; }).join('')}</ul>
    <div class="wkhead">🏆 BOCCALI D’ORO · questa settimana ${P.goldWeekTotal()} · in tutto ${P.profile.goldTotal || 0}</div>
    ${st.runs ? '' : '<p>Si contano da questa versione in poi: fai un giro!</p>'}
    <button class="primary" type="button" id="statsok"><span>CHIUDI</span></button></div>`;
  topLayer().appendChild(el); $('statsok').onclick = () => el.remove();
}
// v96 · podio del lunedì: alla prima apertura della settimana i primi 3 della coppa appena finita
function showPodium(w) {
  if (!w?.prev3?.length || state !== 'ready' || !$('game').classList.contains('menu') || $('overlay').classList.contains('hidden')) return;   // v148 · mai sopra la gara (prima poteva arrivare durante la presentazione del percorso)
  let seen = ''; try { seen = localStorage.getItem('edt-podio') || ''; } catch {}
  if (seen === w.from) return;
  try { localStorage.setItem('edt-podio', w.from); } catch {}
  const order = [1, 0, 2].filter(i => w.prev3[i]), me = C.getNick().toLowerCase();
  const el = document.createElement('div'); el.className = 'podium'; el.id = 'podium';
  el.innerHTML = `<div class="podbox"><small>COPPA DELLA SETTIMANA SCORSA</small><b class="podtitle">IL PODIO</b>
    <div class="podsteps">${order.map(i => { const e = w.prev3[i]; return `<div class="pstep p${i + 1} ${e.n.toLowerCase() === me ? 'me' : ''}">${entryAv(e)}<b>${e.n}</b><em>${e.p} pt</em><span>${['🥇', '🥈', '🥉'][i]}</span></div>`; }).join('')}</div>
    <p>${w.prev3[0].n} porta la 👑 accanto al nome per tutta la settimana. Nuova coppa: si riparte da zero!</p>
    <a class="wabtn" target="_blank" rel="noopener" href="${waLink('🏆 Coppa della settimana di Giro Easy: ' + w.prev3.map((e, i) => ['🥇', '🥈', '🥉'][i] + ' ' + e.n + ' (' + e.p + ' pt)').join(' · ') + '. Da oggi si riparte da zero, chi la vince questa settimana? 👉 ' + publicGameURL)}">📲 MANDA IL PODIO AL GRUPPO</a>
    <button class="primary" type="button" id="podok"><span>VAI!</span></button></div>`;
  topLayer().appendChild(el);
  A.sfx.perfect?.();
  $('podok').onclick = () => el.remove();
  el.addEventListener('click', e => { if (e.target === el) el.remove(); });   // v148 · si chiude anche toccando fuori
}
// v106.6 · festa al traguardo (stile comprato in officina): coriandoli, pioggia di birre o fuochi d'artificio
function celebrate(kind) {
  if (!kind || kind === 'nessuna') return;
  const g = $('game'), box = document.createElement('div'); box.className = 'festa festa-' + kind;
  const cols = ['#ffc61a', '#111', '#e93825', '#fff'];
  for (let i = 0; i < (kind === 'fuochi' ? 12 : 42); i++) {
    const e = document.createElement('i');
    if (kind === 'fuochi') { e.style.left = (10 + Math.random() * 80) + '%'; e.style.top = (8 + Math.random() * 40) + '%'; e.style.setProperty('--c', ['#ffc61a', '#ff5a3a', '#5fd4ff', '#b45cff', '#46ff5a'][i % 5]); e.style.animationDelay = (i * .3) + 's'; }
    else { e.style.left = Math.random() * 100 + '%'; e.style.animationDelay = (Math.random() * 1.6) + 's'; e.style.animationDuration = (2 + Math.random() * 1.6) + 's'; if (kind === 'birre') e.innerHTML = icon('beer'); else e.style.background = cols[i % 4]; }
    box.appendChild(e);
  }
  g.appendChild(box); setTimeout(() => box.remove(), 5200);
}
// v154 · notifiche: dopo un bel giro proponiamo "avvisami se qualcuno mi supera" (mai il popup del browser senza un tocco)
function pushAskHTML(win, sc) {
  if (sc <= 0 || !C.enabled() || !C.getNick() || N.state() !== 'off' || duel?.racing) return '';   // v191 · anche quando non arrivi primo
  return `<button class="secondary pushask" id="pushask" type="button">🔔 AVVISAMI · +50 🍺<small>sfida della sera alle 21, forziere che scade e quando ti rubano il posto in classifica</small></button>`;
}
// v162 · i messaggi delle notifiche si vedono SEMPRE: prima finivano nella striscia della gara, che a fine giro e nel menu sta sotto il riquadro
function notice(t, kind = '') {
  document.querySelector('.ovnote')?.remove();
  const el = document.createElement('div'); el.className = 'ovnote ' + kind; el.innerHTML = iconize(t);
  (document.fullscreenElement || document.body).appendChild(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 6000);
}
async function pushToggle(btn) {
  if (N.state() === 'on') { await N.disable(C.pushOff); notice('🔕 NOTIFICHE SPENTE', 'gold'); return false; }
  if (N.state() === 'denied') { notice(N.inApp() ? '📲 NELL’APP LE NOTIFICHE ARRIVANO COL PROSSIMO AGGIORNAMENTO: PER ORA APRI IL GIOCO DA CHROME E ATTIVALE LÌ' : '🔕 LE NOTIFICHE SONO BLOCCATE PER QUESTO SITO: TOCCA L’ICONA ACCANTO ALL’INDIRIZZO → AUTORIZZAZIONI → NOTIFICHE → CONSENTI', 'red'); return false; }
  if (N.state() === 'no') { notice(/iPhone|iPad/.test(navigator.userAgent) ? '📱 SU IPHONE: CONDIVIDI → AGGIUNGI ALLA HOME, POI APRI IL GIOCO DA LÌ' : '📵 QUESTO BROWSER NON SUPPORTA LE NOTIFICHE', 'red'); return false; }
  // v161 · il tasto risponde subito e ogni esito ha il suo messaggio (prima, senza risposta al permesso, non succedeva niente)
  const html = btn?.innerHTML; if (btn) { btn.disabled = true; btn.innerHTML = '🔔 ATTIVO LE NOTIFICHE…<small>se il telefono te lo chiede, tocca CONSENTI</small>'; }
  try {
    const r = await N.enable(C.pushReg);
    if (r.ok) { let bonus = false; if (!profile.pushBonus) { profile.pushBonus = 1; profile.beers = (profile.beers || 0) + 50; P.save(); bonus = true; } notice(bonus ? '🔔 FATTO! +50 BIRRE · TI AVVISO PER LA SFIDA DELLE 21 E QUANDO TI SUPERANO' : '🔔 FATTO! TI AVVISO QUANDO QUALCUNO TI SUPERA', 'green'); return true; }   // v198 · 50 birre una volta sola a chi attiva gli avvisi
    if (r.why === 'denied') notice(N.inApp() ? '📲 NELL’APP LE NOTIFICHE ARRIVANO COL PROSSIMO AGGIORNAMENTO: PER ORA APRI IL GIOCO DA CHROME E ATTIVALE LÌ' : '🔕 LE NOTIFICHE SONO BLOCCATE: ATTIVALE DALLE IMPOSTAZIONI DEL BROWSER PER QUESTO SITO', 'red');
    else if (r.why === 'default') notice(N.inApp() ? '📲 NELL’APP LE NOTIFICHE ARRIVANO COL PROSSIMO AGGIORNAMENTO: PER ORA APRI IL GIOCO DA CHROME E ATTIVALE LÌ' : '🔔 PERMESSO NON DATO: RITOCCA IL TASTO E SCEGLI «CONSENTI». SE NON COMPARE NIENTE, TOCCA L’ICONA ACCANTO ALL’INDIRIZZO DEL SITO', 'gold');
    else notice('⚠ NOTIFICHE NON DISPONIBILI ORA, RIPROVA PIÙ TARDI', 'red');
  }
  catch (e) { console.warn('notifiche', e); notice('⚠ NOTIFICHE NON DISPONIBILI ORA, RIPROVA PIÙ TARDI', 'red'); }
  if (btn) { btn.disabled = false; btn.innerHTML = html; } return false;
}
// v106.5 · "batti il mio fantasma": link per WhatsApp; chi lo apre corre contro il tuo fantasma su quel percorso
function ghostChallengeHTML(sc, top) {   // v153 · subito sotto il punteggio: i link degli amici sono quelli che portano più giocatori
  const md = P.MODES[mode], nick = C.getNick();
  if (!C.enabled() || !nick || sc <= 0 || duel?.racing || md.ice || md.leap || md.random) return '';
  const url = publicGameURL + '?fantasma=' + encodeURIComponent(nick) + '&p=' + mode + '&da=amici';
  const text = `👻 ${nick} ti sfida su ${trackName(mode)} a Giro Easy: il suo record è in classifica. Batti il suo fantasma 👉 ${url}`;
  return `<a class="secondary wabtn ghostbtn${top ? ' ghosttop' : ''}" target="_blank" rel="noopener" href="${waLink(text)}">👻 SFIDA UN AMICO A BATTERE IL TUO FANTASMA<small>gli mandi il link su WhatsApp: corre contro di te</small></a>`;
}
// v107.3 · Forziere del giorno: al primo giro di ogni giorno birre gratis, di più se torni tutti i giorni di fila
const dotsHTML = (n, now = 0) => `<span class="chdots">${P.CHEST.map((b, i) => `<i class="${i < n ? 'on' : ''} ${i === now - 1 ? 'now' : ''}" title="giorno ${i + 1}: +${b}"><u>${i + 1}</u></i>`).join('')}</span>`;
// v109.3 · OBIETTIVO DI OGGI: un percorso e un tempo da battere, uguali per tutti nello stesso giorno (+30 birre)
function dailyGoal() {
  const lvl = P.levelInfo().level, list = P.SHOWN().filter(m => P.isUnlocked(m, lvl) && !m.leap && !m.ice && !m.random && !m.desert && !m.ranch && !m.gev && !m.slalom && m.id !== 3);
  if (!list.length) return null;
  // v112 · percorso a rotazione giorno per giorno (prima, con 7 percorsi, usciva sempre lo stesso) e tempo alla portata del livello
  const k = P.todayKey(), h = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5), md = list[h % list.length];   // un percorso diverso ogni giorno, a rotazione
  const t = Math.round(lvl <= 3 ? md.limit - 1 : md.limit * (lvl <= 6 ? .95 : .9) - (h % 3));
  return { m: md.id, t, name: md.name, done: P.profile.goalDay === k, beers: 30 };
}
function goalChipHTML() {
  const g = dailyGoal(); if (!g) return '';
  return `<button class="goalchip ${g.done ? 'done' : ''}" id="goalchip" type="button" data-goal="${g.m}"><span class="chi">🎯</span><span class="cht"><small>OBIETTIVO DI OGGI</small><b>${g.done ? 'Fatto! Domani ce n’è un altro' : `Arriva al rifugio sul percorso «${g.name.replace(/[!.]+$/, '')}» in meno di ${g.t} s`}</b><em>${g.done ? `+${g.beers} 🍺 presi` : `+${g.beers} 🍺 · tocca per andarci`}</em></span></button>`;
}
function checkDailyGoal(win) {
  const g = dailyGoal(); if (!g || g.done || !win || tutRunNow || mode !== g.m || leap || elapsed > g.t) return;
  P.profile.goalDay = P.todayKey(); P.profile.beers += g.beers; P.save();
  setTimeout(() => toast(`🎯 OBIETTIVO DI OGGI FATTO: +${g.beers} 🍺`, 'gold'), 1800);
}
function dailyChipHTML() {
  const d = P.dailyInfo(), shirt = P.LIVERIES.find(l => l.streak), needShirt = shirt && !P.liveryOpen(shirt);
  const sub = d.done ? `Preso! Torna domani: <b>+${P.CHEST[Math.min(d.next + 1, P.CHEST.length) - 1]} 🍺</b>` : `Fai un giro oggi e prendi <b>+${d.beers} 🍺</b>`;
  const note = d.lost ? `Ieri non sei passato: serie azzerata (eri a ${d.lost})` : needShirt ? `${shirt.streak} giorni di fila = la maglia “Sono un endurista semplice”` : d.done ? `${d.streak} ${d.streak === 1 ? 'giorno' : 'giorni'} di fila` : d.streak ? `${d.streak} ${d.streak === 1 ? 'giorno' : 'giorni'} di fila: non spezzare la serie` : '7 giorni di fila = +120 🍺 al giorno';
  // v107.4 · promemoria: se hai una serie aperta e oggi non hai ancora corso, il riquadro lo dice chiaro; da 3 giorni ti puoi vantare nel gruppo
  const risk = !d.done && d.streak >= 2, brag = d.done && d.streak >= 3;
  const note2 = risk ? `Oggi o perdi la serie di ${d.streak} giorni!` : note;
  const wa = brag ? `<a class="chwa" target="_blank" rel="noopener" href="${waLink(`🎁 Sono a ${d.streak} giorni di fila sul Giro Easy dell'EDT. Voi a quanti siete? 👉 ${publicGameURL}`)}">VANTATI</a>` : '';
  return `<div class="dailychip ${d.done ? 'done' : 'ready'} ${risk ? 'risk' : ''}" id="dailychip"><span class="chi">🎁</span><span class="cht"><small>${risk ? 'SERIE IN PERICOLO' : 'FORZIERE DEL GIORNO'}</small><b>${sub}</b><em>${note2}</em></span>${wa}${dotsHTML(d.done ? d.streak : d.streak, d.done ? 0 : d.next)}</div>`;
}
let pendingChest = null;
function showChest(c) {
  if (!c) return;
  const el = document.createElement('div'); el.className = 'podium chestpop'; el.id = 'chestpop';
  el.innerHTML = `<div class="podbox chestbox"><small>${c.n === 1 ? 'PRIMO GIRO DI OGGI' : c.n + ' GIORNI DI FILA'}</small><b class="podtitle">FORZIERE DEL GIORNO</b>
    <div class="chest"><i class="lid"></i><i class="box"></i><span class="chbeer">+${c.beers} 🍺</span></div>
    ${dotsHTML(c.n, c.n)}
    ${c.lost ? `<p class="chlost">Ieri hai saltato: la serie da ${c.lost} giorni è ripartita da 1.</p>` : ''}
    ${c.fresh.length ? `<div class="chshirt"><img src="img/maglia-${c.fresh[0].shirt || 'semplice'}.webp" alt=""><span>MAGLIA SBLOCCATA: <b>${c.fresh[0].name.toUpperCase()}</b><small>la trovi nel garage, tra le livree</small></span></div>` : ''}
    <p>Torna domani: <b>+${c.tomorrow} 🍺</b>. Se salti un giorno si riparte da capo. <small>In cassa: ${c.wallet} 🍺</small></p>
    <button class="primary" type="button" id="chestok"><span>${c.fresh.length ? 'LA METTO SUBITO' : 'ALLA SALUTE'}</span></button></div>`;
  topLayer().appendChild(el); iconizeEl(el);
  A.sfx.perfect?.(); buzz([40, 60, 40, 60, 120]);
  requestAnimationFrame(() => el.classList.add('open'));
  $('chestok').onclick = () => { if (c.fresh.length) { profile.livery = c.fresh[0].id; P.save(); } el.remove(); A.sfx.click(); renderSide(); };
}
// v107.4 · DERBY DEL GIORNO: due piloti EDT a sorte (uguali per tutti), sempre in gara; batterli dà birre una volta al giorno
function derbyPair(day = P.todayKey()) {
  const n = RIDERS.length; let h = day % 2147483647; const nx = () => (h = (h * 48271) % 2147483647) / 2147483647;
  nx(); nx(); const a = Math.floor(nx() * n); let b = Math.floor(nx() * (n - 1)); if (b >= a) b++;
  return [RIDERS[a], RIDERS[b]];
}
const DERBY_JAB = ['{w} offre il giro di birre a {l}', '{l} dice che la moto tirava a destra', '{l} stasera paga pegno', '{w} comanda, {l} spinge', '{l} chiede la rivincita al bar'];
function derbyCheck(win) {
  if (!win || P.profile.derbyDay === P.todayKey()) return null;
  const pair = derbyPair(), me = pair.includes(profile.rider), opp = rivals.filter(r => r.derby);
  if (!opp.length) return null;
  const beat = r => ice ? r.drift < driftScore : r.gap < 0;
  if (!opp.every(beat)) return null;
  const nm = n => n.replace(/^Il /, '');
  return me ? { beers: 30, text: (nm(profile.rider) + ' BATTE ' + nm(opp[0].name)).toUpperCase(), jab: dayPick(DERBY_JAB).replace('{w}', nm(profile.rider)).replace('{l}', nm(opp[0].name)) }
    : { beers: 20, text: 'DAVANTI A ' + opp.map(r => nm(r.name).toUpperCase()).join(' E '), jab: '' };
}
function derbyChipHTML() {
  const [a, b] = derbyPair(), me = profile.rider === a ? b : profile.rider === b ? a : null, done = P.profile.derbyDay === P.todayKey();
  const nm = n => n.replace(/^Il /, '');
  const sub = done ? 'Vinto oggi: torna domani per il prossimo derby' : me ? `Sei nel derby: arriva davanti a ${nm(me)} e prendi <b>+30 🍺</b>` : `Arriva al rifugio davanti a tutti e due: <b>+20 🍺</b>`;
  return `<div class="derbychip ${done ? 'done' : ''}" id="derbychip">${avatarHTML(a)}<span class="dzvs">VS</span>${avatarHTML(b)}<span class="dzt"><small>DERBY DEL GIORNO</small><b>${nm(a)} contro ${nm(b)}</b><em>${sub}</em></span></div>`;
}
// v107.4 · rivale personale: il compagno che ti sta subito davanti nella classifica del gruppo, col suo fantasma da battere
function rivalBar(d) {
  const el = $('rivalbar'); if (!el) return;
  const md = P.MODES[mode], bl = d?.boards?.[mode] || [], nick = C.cleanNick(C.getNick() || '').toLowerCase();
  if (!bl.length || md.leap) { el.hidden = true; return; }
  const i = nick ? bl.findIndex(e => e.n.toLowerCase() === nick) : -1, mine = i >= 0 ? bl[i] : null;
  let r, txt;
  const pts = n => Math.round(n).toLocaleString('it-IT'), what = md.ice ? 'punti derapata' : 'punti';
  if (i === 0) { r = bl[1]; if (!r) { el.hidden = true; return; } txt = `<small>SEI 1° SU ${md.short}</small><b>${r.n} ti insegue</b><em>è a ${pts(mine.s - r.s)} ${what} da te: difendi il trono</em>`; }
  else if (i > 0) { r = bl[i - 1]; txt = `<small>IL TUO RIVALE SU ${md.short} · SEI ${i + 1}°</small><b>${r.n} ${i}°</b><em>ti mancano ${pts(r.s - mine.s + 1)} ${what} per passarlo</em>`; }
  else { r = bl[Math.min(bl.length, 10) - 1]; txt = `<small>NON SEI ANCORA IN CLASSIFICA SU ${md.short}</small><b>Batti ${r.n}</b><em>ultimo dei primi ${Math.min(bl.length, 10)} con ${pts(r.s)} ${what}</em>`; }
  const ghost = !!(r.g && r.g.length > 8 && !md.ice && md.random !== 'run');
  el.hidden = false;
  el.innerHTML = `${entryAv(r)}<span class="rvt">${txt}</span><span class="rvgo">${ghost && i !== 0 ? '👻 SFIDA IL SUO FANTASMA' : 'VAI'}</span>`;
  iconizeEl(el);
  el.onclick = () => { if (state !== 'ready' && state !== 'ended') return; A.sfx.click(); if (ghost && i !== 0) ghostWant = { n: r.n, m: mode }; if (duel) duel.racing = false; start(); };
}
// v107.3 · Pilota della settimana con sfottò: scheda nel menu, casco d'oro anche al suo pilota quando è tra i compagni
const rpick = a => a[Math.floor(Math.random() * a.length)];
// v162 · sfottò e scuse: nati nel gruppo («hai le patch per avere tutti gli aiuti», «tutto chiaro e trasparente», la coppa piagnina)
const PATCH_LINES = ['{n}: SEEE SEEE, HAI LE PATCH!', '{n}: TU HAI GLI AIUTI, SI VEDE!', '{n}: LA MIA MOTO TIRAVA A DESTRA!', '{n}: AVEVO IL SOLE NEGLI OCCHI!', '{n}: TUTTO CHIARO E TRASPARENTE, EH?', '{n}: QUESTA LA SEGNALO AL GABBAH!', '{n}: ERA SOLO IL GIRO DI RISCALDAMENTO!'];
const WA_JAB = [
  '{n}, goditi il casco d’oro finché dura: questa settimana la coppa di Giro Easy te la porto via io.',
  '{n}, dicono che hai le patch per avere tutti gli aiuti: io ti batto lo stesso.',
  '{n}, il casco d’oro ti sta largo: questa settimana te lo sfilo in salita.',
  '{n}, lucida bene la coppa di Giro Easy: da lunedì sta a casa mia.',
  '{n}, hai vinto perché noi eravamo al bar. Adesso siamo tornati.',
  '{n}, tutto chiaro e trasparente? Allora fatti vedere in classifica questa settimana.',
  '{n}, campione della settimana scorsa. Appunto: scorsa.',
  '{n}, tieni pronto il fazzoletto: quando ti supero la Coppa Piagnina è tua.',
  '{n}, il casco d’oro pesa tre etti in più: ci vediamo sul salitone.',
  '{n}, questa settimana a Giro Easy il giro di birre lo paghi tu.',
];
const WA_ME = [
  'Questa settimana il pilota della settimana di Giro Easy sono io ({p} punti coppa). Casco d’oro in testa: chi mi batte?',
  'Casco d’oro di Giro Easy in testa ({p} punti coppa). Vi aspetto al rifugio, con calma.',
  '{p} punti coppa e casco d’oro a Giro Easy. Qualcuno ha intenzione di fare qualcosa?',
  'Pilota della settimana a Giro Easy: io. Le lamentele si accettano solo dal rifugio.',
];
const WA_REPLY = [
  'Tutto chiaro e trasparente: nessuna patch, solo manico. Per la Coppa Piagnina invece vedo già dei favoriti 🤧',
  'Dite che ho gli aiuti? L’unico aiuto è la birra. Classifica alla mano, parlate dopo.',
  'Piagnoni del gruppo: meno messaggi, più gas. Il casco d’oro è ancora qui.',
  'Casco d’oro in testa e orecchie tappate: le scuse le ascolto solo da chi mi sta davanti. Cioè nessuno.',
  'Le patch non esistono. Esiste il gas. Provate ad aprirlo.',
];
const WA_PASSED = [
  '{w} mi ha superato su {t} a Giro Easy… goditela finché dura, me lo riprendo!',
  '{w} mi ha superato su {t} a Giro Easy. Tutto regolare, eh? Controllo le patch e torno.',
  '{w}, bel giro su {t}. Peccato che duri poco: sto accendendo la moto.',
  '{w} davanti a me su {t} a Giro Easy: dev’essere un errore della classifica. Lo sistemo io.',
  '{w} mi ha superato su {t} a Giro Easy. Mi hai svegliato: adesso sono affari tuoi.',
];
const EXCUSES = ['la moto tirava a destra', 'avevo il sole negli occhi', 'il Gabbah ha le patch per avere tutti gli aiuti', 'mi è entrata una mosca nel casco', 'avevo su le gomme da asfalto', 'il telefono andava a scatti, lo giuro', 'stavo rispondendo nel gruppo', 'c’era un sasso che prima non c’era', 'avevo ancora il cavalletto giù', 'era solo il giro di riscaldamento', 'la birra era calda e mi ha distratto', 'il cinghiale ce l’aveva con me', 'mi hanno chiuso la traiettoria apposta', 'ho il pollice infortunato', 'la classifica è sbagliata, si vede'];
// v162 · tasto «TROVA UNA SCUSA»: manda la scusa su WhatsApp e vale un punto nella Coppa Piagnina della settimana
const excuseText = who => { const n = C.getNick() || 'un pilota EDT', e = rpick(EXCUSES); return who ? `🤧 ${who} mi ha superato a Giro Easy, ma solo perché ${e}. (Scusa ufficiale di ${n}, vale per la Coppa Piagnina) 👉 ${publicGameURL}` : `🤧 Scusa ufficiale di ${n} a Giro Easy: «${e}». Vale per la Coppa Piagnina 👉 ${publicGameURL}`; };
const excuseBtn = (who = '', cls = '') => `<a class="wabtn excusebtn ${cls}" data-excuse="${String(who).replace(/[&<>"]/g, '')}" target="_blank" rel="noopener" href="${waLink(excuseText(String(who).replace(/[&<>"]/g, '')))}">🤧 TROVA UNA SCUSA<small>la mandi nel gruppo: vale per la Coppa Piagnina</small></a>`;
let whineAt = 0;
document.addEventListener('click', e => {
  const a = e.target.closest?.('[data-excuse]'); if (!a) return;
  setTimeout(() => { a.href = waLink(excuseText(a.dataset.excuse)); }, 400);   // la prossima volta una scusa diversa
  const now = Date.now(); if (now - whineAt < 20000) return; whineAt = now;   // un punto ogni 20 secondi al massimo
  const n = P.addWhine(), wk = P.fallsWeek(), nick = C.getNick();
  toast(`🤧 SCUSA N° ${n} DELLA SETTIMANA · COPPA PIAGNINA`, 'gold');
  if (nick && wk > 0 && C.enabled()) C.submit({ name: nick, score: wk * 1000 + n, mode: C.WHINE_MODE, rider: riderTag(), time: 0, win: 0, v: String(GAME_VERSION), b: '' }).catch(() => {});
});
// chi è in testa alla Coppa Piagnina della settimana ha il fazzoletto accanto al nome
const whineRows = list => { const wk = P.fallsWeek(); return (list || []).filter(e => Math.floor(e.s / 1000) === wk).map(e => ({ ...e, s: e.s % 1000 })).filter(e => e.s > 0); };
const whineKing = () => { try { const e = whineRows(C.cached()?.boards?.[C.WHINE_MODE])[0]; return e ? String(e.n).toLowerCase() : ''; } catch { return ''; } };
function whineListHTML(list, me = '') {
  list = whineRows(list);
  if (!list.length) return '<li class="empty">Questa settimana non si è ancora lamentato nessuno. Strano.</li>';
  const mine = C.cleanNick(me).toLowerCase();
  return list.map((e, i) => `<li class="${i < 3 ? 'top' + (i + 1) : ''} ${mine && e.n.toLowerCase() === mine ? 'me' : ''}"><span class="pos">${i + 1}</span>${entryAv(e, 'tiny')}<span class="who">${e.n}${e.r && e.r !== e.n ? `<small>${e.r}</small>` : ''}</span><span class="when"></span><b>🤧 ${e.s.toLocaleString('it-IT')}</b></li>`).join('');
}
const whineSummary = list => '🤧 Coppa Piagnina di Giro Easy, classifica delle scuse della settimana: ' + whineRows(list).slice(0, 5).map((e, i) => `${i + 1}° ${e.n} (${e.s})`).join(' · ') + `. Chi si lamenta di più? 👉 ${publicGameURL}`;
const dayPick = a => a[P.todayKey() % a.length];
const champRival = () => { const p = C.cached()?.week?.prev; return p && !isChamp() && p.r !== profile.rider ? p.r : ''; };
const CHAMP_PASS_ME = ['{n} COL CASCO D’ORO TI SALUTA DA DAVANTI', '{n}: “IL CASCO D’ORO NON SI PRESTA”', 'TI HA PASSATO IL CAMPIONE: ORA SAI PERCHÉ HA VINTO', '{n} TI HA LASCIATO IL FANGO DEL CAMPIONE'];
const CHAMP_PASSED = ['HAI PASSATO IL CASCO D’ORO! {n} STASERA OFFRE LUI', 'SORPASSO SUL CAMPIONE: {n} DICE CHE AVEVA IL SOLE NEGLI OCCHI', '{n} DIETRO DI TE: IL CASCO D’ORO PESA, EH?', 'IL CAMPIONE DELLA SETTIMANA TI VEDE LA TARGA'];
const POTW_JAB = [
  '{n} ha vinto la coppa. Dice che è talento, il gruppo dice culo.',
  '{n} gira col casco d’oro: si vede da lontano, così sai chi superare.',
  'Una settimana da re per {n}. Poi torna a spingere in salita come tutti.',
  '{n} ha vinto perché voi eravate al bar. Rimediate.',
  'Il casco d’oro di {n} pesa tre etti in più: approfittatene in salita.',
  '{n} è il pilota della settimana. Ha già chiesto lo sconto al bar.',
  'Battere {n} questa settimana non dà punti in più, ma lo sfottò vale doppio.',
];
const POTW_ME = [
  'Sei tu. Goditela: questa settimana tutti corrono per batterti.',
  'Casco d’oro in testa fino a domenica. Vedi di non cadere davanti a tutti.',
  'Re del gruppo per sette giorni. Al bar offri tu, è la regola.',
  'Sei il pilota della settimana: ogni sorpasso che prendi lo sanno tutti.',
];
function potwCard(w) {
  const el = $('potw'); if (!el) return;
  const c = w?.prev; if (!c) { el.hidden = true; return; }
  const me = isChamp(), line = (me ? dayPick(POTW_ME) : dayPick(POTW_JAB)).replace(/\{n\}/g, c.n);
  const wa = '👑 ' + (me ? rpick(WA_ME).replace('{p}', c.p) : rpick(WA_JAB).replace('{n}', c.n)) + ` 👉 ${publicGameURL}`;   // v162 · ogni volta una frase diversa
  el.hidden = false; el.classList.toggle('mine', me);
  el.innerHTML = `<span class="potwav">${entryAv(c)}<i class="potwcrown">👑</i></span>
    <span class="potwt"><small>PILOTA DELLA SETTIMANA${me ? ' · SEI TU' : ''}</small><b>${c.n}</b><em>${c.p} pt coppa${c.w ? ' · ' + c.w + ' ' + (c.w === 1 ? 'percorso vinto' : 'percorsi vinti') : ''} · casco d’oro fino a domenica</em><q>${line}</q></span>
    <span class="potwbtns"><a class="potwwa" target="_blank" rel="noopener" href="${waLink(wa)}">${me ? 'VANTATI NEL GRUPPO' : 'SFOTTILO NEL GRUPPO'}</a>${me ? `<a class="potwwa potwreply" target="_blank" rel="noopener" href="${waLink('👑 ' + rpick(WA_REPLY) + ` 👉 ${publicGameURL}`)}">RISPONDI AI PIAGNONI</a>` : ''}</span>`;
  iconizeEl(el);
}
// v106.5 · chi ha vinto la coppa della settimana scorsa corre col casco d'oro per tutta la settimana
const isChamp = () => { try { return !!crownBase(C.getNick()); } catch { return false; } };   // v162 · il fazzoletto della Coppa Piagnina non conta come corona
function raceLivery() { const l = P.currentLivery(), c = P.currentParts().casco; return isChamp() ? { ...l, id: l.id + '-oro', helmet: '#e3b021' } : c?.color ? { ...l, id: l.id + '-' + c.id, helmet: c.color } : l; }
const crownBase = n => { const p = C.cached()?.week?.prev; return (p && n && p.n.toLowerCase() === String(n).toLowerCase() ? ' 👑' : '') + (xmasKing() && n && xmasKing() === String(n).toLowerCase() ? ' <span class="xking" title="Re del Natale: primo alla Christmas Madness">🎅</span>' : ''); };
const crownOf = n => crownBase(n) + (n && whineKing() === String(n).toLowerCase() ? ' <span class="xking" title="In testa alla Coppa Piagnina della settimana">🤧</span>' : '');
// v127 · Re del Natale: finito l'evento (dopo l'Epifania) il primo della Christmas Madness ha il Babbo Natale accanto al nome fino al Natale dopo
function xmasKing() { const d = new Date(); if (P.xmasOn() || P.xmasTeaser()) return ''; const e = C.cached()?.boards?.[17]?.[0]; return e ? String(e.n).toLowerCase() : ''; }
// v97 · WhatsApp: messaggio pronto quando superi qualcuno, e avviso nel menu quando qualcuno supera te
// v162 · api.whatsapp.com al posto di wa.me: il rimando di wa.me su alcuni telefoni rompe le emoji (arrivavano come «�»)
const waLink = text => 'https://api.whatsapp.com/send?text=' + encodeURIComponent(text);
const trackName = m => m === 3 ? 'la Sfida del giorno' : P.MODES[m].name;
function waBrag(d, runInfo, nick, beforeList) {
  const list = (d.boards?.[runInfo.mode] || []).map(e => e.n), me = nick.toLowerCase();
  const pos = list.findIndex(n => n.toLowerCase() === me) + 1, oldPos = beforeList.findIndex(n => n.toLowerCase() === me) + 1;
  if (!pos || (oldPos && pos >= oldPos)) return;
  // chi era davanti a me prima e ora è dietro
  const passed = list.slice(pos).filter(n => { const i = beforeList.findIndex(b => b.toLowerCase() === n.toLowerCase()); return i >= 0 && (!oldPos || i < oldPos - 1); });
  if (!passed.length || !$('groupres')) return;
  const v = passed[0], pts = runInfo.score.toLocaleString('it-IT');
  const text = pos === 1 ? `👑 ${nick} ha appena preso il 1° posto su ${trackName(runInfo.mode)} a Giro Easy con ${pts} punti! ${v}, sei dietro: vieni a riprendertelo 👉 ${publicGameURL}`
    : `🏁 ${nick} ha superato ${passed.join(', ')} su ${trackName(runInfo.mode)} a Giro Easy: ora è ${pos}° con ${pts} punti. Chi lo ferma? 👉 ${publicGameURL}`;
  const a = document.createElement('a'); a.className = 'wabtn'; a.href = waLink(text); a.target = '_blank'; a.rel = 'noopener';
  a.innerHTML = iconize(`📲 DILLO AL GRUPPO: HAI SUPERATO ${String(v).toUpperCase().replace(/[&<>"]/g, "")}${passed.length > 1 ? ' E ALTRI ' + (passed.length - 1) : ''}`);
  $('groupres').appendChild(a);
  myPositions(d, true);
}
// posizioni salvate sul telefono, per accorgersi al prossimo avvio se qualcuno ti è passato davanti
const MYPOS_KEY = 'edt-mypos';
function myPositions(d, save) {
  const nick = C.getNick().toLowerCase(); if (!nick || !d?.boards) return null;
  let old = {}; try { old = JSON.parse(localStorage.getItem(MYPOS_KEY) || '{}') || {}; } catch {}
  const now = {};
  for (const m of C.ACTIVE.split(',').map(Number)) { const list = (d.boards[m] || []).map(e => e.n); const i = list.findIndex(n => n.toLowerCase() === nick); if (i >= 0) now[m] = list.slice(0, i); }
  if (save) try { localStorage.setItem(MYPOS_KEY, JSON.stringify(now)); } catch {}
  return { old, now };
}
function checkOvertakes(d) {
  if (state !== 'ready' || $('podium') || $('overtake')) return;
  const r = myPositions(d, false); if (!r) return;
  let hit = null;
  for (const m in r.old) {
    const before = r.old[m].map(n => n.toLowerCase()), above = r.now[m];
    const newcomers = above ? above.filter(n => !before.includes(n.toLowerCase())) : [];
    if (newcomers.length) { hit = { m: +m, who: newcomers[0], pos: above.length + 1 }; break; }
    if (!above && r.old[m]) { hit = { m: +m, who: null, pos: 0 }; break; }
  }
  myPositions(d, true);
  if (!hit || !P.MODES[hit.m]) return;
  const nick = C.getNick();
  const text = hit.who ? '😤 ' + rpick(WA_PASSED).replace('{w}', hit.who).replace('{t}', trackName(hit.m)) + ` 👉 ${publicGameURL}` : `😤 Mi hanno buttato fuori dai primi 10 su ${trackName(hit.m)} a Giro Easy. Non finisce qui! 👉 ${publicGameURL}`;   // v162 · frasi a rotazione
  const el = document.createElement('div'); el.className = 'overtake'; el.id = 'overtake';
  const edt = C.isEdt();   // v109.3 · per chi gioca nella classifica di tutti: niente "gruppo"
  el.innerHTML = iconize(`<button class="ox" type="button" id="otx" aria-label="Chiudi">✕</button>
    <p>😱 ${hit.who ? `<b>${String(hit.who).replace(/[&<>"]/g, '')}</b> ti ha superato` : 'Sei uscito dai primi 10'} su <b>${trackName(hit.m)}</b></p>
    <small>${hit.pos ? `Ora sei ${hit.pos}° nella ${edt ? 'classifica del gruppo' : 'classifica di tutti'}.` : 'Torna in classifica!'}</small>
    <div class="orow"><a class="wabtn" href="${waLink(text)}" target="_blank" rel="noopener">📲 ${edt ? 'RISPONDI NEL GRUPPO' : 'DILLO AGLI AMICI'}</a><button class="primary" type="button" id="otgo"><span>▶ RIPRENDITELO</span></button></div>${excuseBtn(hit.who || '')}`);
  topLayer().appendChild(el);
  $('otx').onclick = () => el.remove();
  $('otgo').onclick = () => { el.remove(); if (P.isUnlocked(P.MODES[hit.m])) { mode = hit.m; profile.mode = mode; P.save(); renderReady(); } };
}
// Riquadro nel risultato: invia il punteggio col nome salvato, oppure chiede il nome la prima volta.
let lastGroupRun = null;
// v229 · quanto manca al decimo posto
function tenthGap(list, mine) { const t = list?.length >= 10 ? list[9].s : 0; return t > mine ? ` Il 10° ha ${t.toLocaleString('it-IT')} punti: te ne mancano ${(t - mine).toLocaleString('it-IT')}.` : ''; }
// v229 · riga «tu» sotto la classifica quando non sei tra i primi 10: prima chi non c'era non sapeva se il giro era arrivato
function meLineHTML(d, m) {
  if (!d || typeof m !== 'number' || lbHard()) return '';
  const nick = C.getNick(), best = P.bestFor(m), list = d.boards?.[m] || [];
  if (nick && C.positionOf(d, m, nick)) return '';
  const txt = !best ? `${nick ? `<b>${nick}</b>, qui` : 'Qui'} non hai ancora fatto un giro.`
    : !nick ? `Il tuo record qui è <b>${best.toLocaleString('it-IT')}</b>, ma per entrare in classifica devi scegliere un nome.`
    : list.length >= 10 && best <= list[9].s ? `<b>${nick}</b>: il tuo record qui è <b>${best.toLocaleString('it-IT')}</b>, fuori dai primi 10.${tenthGap(list, best)}`
    : `<b>${nick}</b>: il tuo record su questo telefono è <b>${best.toLocaleString('it-IT')}</b>, ma non risulta in classifica. Rifai un giro qui: parte da solo col tuo nome.`;
  return `<p class="meline">${txt}</p>`;
}
// v229 · i giri fatti prima di avere un nome partono appena il nome c'è
async function sendNoName() {
  if (!C.getNick() || !C.noNameCount()) return null;
  const r = await C.flushNoName(), n = C.getNick().toUpperCase();
  if (r.sent) { toast(`🏆 ${r.sent === 1 ? 'IL GIRO FATTO PRIMA È' : r.sent + ' GIRI FATTI PRIMA SONO'} IN CLASSIFICA COME ${n}`, 'green'); renderSide(); }
  return r;
}
function groupResult(runInfo) {
  lastGroupRun = runInfo;
  const box = $('groupres'); if (!box) return;
  const nick = C.getNick(), { sent, sentAs, fallsSent, ...payload } = runInfo;
  const full = { ...payload, df: duel ? 1 : diffLevel(), v: String(GAME_VERSION), b: P.UPGRADES.reduce((a, u) => a + P.upgradeLevel(u.id), 0), bk: P.currentBike().id, pn: trackName(payload.mode ?? mode) };
  if (!nick) {
    if (!sentAs) C.keepNoName(full);   // v229 · il giro aspetta il nome, non si perde
    box.innerHTML = `<div class="ghead">🏆 ${grpLabel()}</div>
      <p><b>Metti il tuo nome</b> e il giro entra nella ${C.isEdt() ? 'classifica dell’EDT' : 'classifica di tutti'}: vedi chi ti batte e sfidi gli amici.</p>
      <form class="nickrow" id="nickform"><input id="nickin" maxlength="16" autocomplete="nickname" placeholder="Il tuo nome" value="${C.isEdt() || isCustom() ? C.cleanNick(profile.rider) : ''}"><button class="primary" type="submit"><span>INVIA</span></button></form><p class="nickerr" id="nickerr" hidden></p>`;
    // v109.4 · chi non è EDT non può firmarsi col nome di un pilota EDT (la casella parte vuota se corre con un pilota EDT)
    $('nickform').onsubmit = e => { e.preventDefault(); const n = C.cleanNick($('nickin').value); if (!n) return;
      takeNick(n); groupResult(runInfo); };
    return;
  }
  const show = d => {
    if (!$('groupres')) return;
    const pos = C.positionOf(d, runInfo.mode, nick), list = d.boards?.[runInfo.mode] || [];
    const best = list.find(e => e.n.toLowerCase() === nick.toLowerCase());
    $('groupres').innerHTML = `<div class="ghead">🏆 ${grpLabel()} · ${MODE_LABEL(runInfo.mode)}</div>
      <p class="gpos">${pos ? `<b>${nick}</b> è <b class="big">${pos}°</b>${best && best.s > runInfo.score ? ` (record ${best.s.toLocaleString('it-IT')})` : ''}` : `Giro di <b>${nick}</b> registrato, ma sei fuori dai primi 10.${tenthGap(list, runInfo.score)} Dopo migliora!`}</p>${(() => { const tl = C.timesFor(d, runInfo.mode), ti = tl.findIndex(e => e.n.toLowerCase() === nick.toLowerCase()); const jb = runInfo.mode === C.JUMP_MODE, ib = runInfo.mode === C.ICE_MODE, fm = jb ? C.fmtJump : ib ? C.fmtMetres : C.fmtTime; return ti >= 0 ? `<p class="gpos">${jb ? '📏 Salto più lungo' : ib ? '🌀 Metri di derapata' : '⏱ Tempi migliori'}: <b>${ti + 1}°</b> con ${fm(tl[ti].t)}${tl[0] && ti > 0 ? ` (1° ${tl[0].n}: ${fm(tl[0].t)})` : ''}</p>` : ''; })()}
${(() => { const me = cupMine(d.week, nick); return me ? `<p class="gpos">🏆 Coppa della settimana: <b>${me.pos}°</b> con ${me.p} pt${d.week.list[0] && me.pos > 1 ? ` (1° ${d.week.list[0].n}: ${d.week.list[0].p} pt)` : ''}</p>` : ''; })()}
      <ol class="board gboard">${groupListHTML(list.slice(0, 5), nick, runInfo.mode)}</ol>
      <div class="grow"><button class="secondary" type="button" id="gall">TUTTA LA CLASSIFICA</button><button class="linkbtn" type="button" id="gnick">non sei ${nick}?</button></div>
      <p class="gcode">🔒 Il tuo codice pilota: <b>${C.getCode()}</b> · qui è già attivo, non devi scriverlo: serve solo per usare il nome <b>${nick}</b> su un altro telefono.</p>`;
    $('gall').onclick = () => renderGroup(() => renderResultAgain(), runInfo.mode);
    $('gnick').onclick = () => { C.setNick(''); groupResult({ ...runInfo, sent: null }); };
  };
  if (runInfo.sent && runInfo.sentAs === nick) { show(runInfo.sent); return; }
  box.innerHTML = `<div class="ghead">🏆 ${grpLabel()} · ${MODE_LABEL(runInfo.mode)}</div><p class="gwait">Invio il punteggio di <b>${nick}</b>…</p>`;
  const beforeList = (C.cached()?.boards?.[runInfo.mode] || []).map(e => e.n);
  try { syncMyPhoto(); } catch {}   // v126 · foto profilo non ancora sul server (es. nome cambiato)
  C.submit({ ...full, name: nick }).then(d => {
    if (d.taken) {   // v89 · nome già prenotato da un altro telefono
      if (!$('groupres')) return;
      $('groupres').innerHTML = `<div class="ghead">🔒 NOME GIÀ USATO</div><p><b>${nick}</b> è già il nome di un altro giocatore. Se sei tu, scrivi il tuo <b>codice pilota</b> (lo trovi in classifica sul telefono dove giochi di solito); altrimenti cambia nome.</p><p class="note">Il giro non è perso: resta da parte${C.heldCount() > 1 ? ' insieme ad altri ' + (C.heldCount() - 1) : ''} e parte da solo appena metti il codice giusto (o un nome tuo).</p>
        <form class="nickrow" id="codeform"><input id="codein" maxlength="12" autocomplete="off" placeholder="codice pilota"><button class="primary" type="submit"><span>ENTRA</span></button></form>
        <div class="grow"><button class="linkbtn" type="button" id="gnick2">cambia nome</button></div>`;
      $('codeform').onsubmit = async e => {   // v108 · col codice partono anche i giri messi da parte
        e.preventDefault(); if (C.setCode($('codein').value).length < 4) return;
        $('groupres').innerHTML = `<div class="ghead">🔒 CONTROLLO IL CODICE…</div>`;
        const r = await C.flushHeld();
        if (!r.sent) { toast('🔒 CODICE NON GIUSTO PER ' + nick.toUpperCase(), 'red'); groupResult({ ...runInfo, sent: null }); return; }
        toast('🔒 CODICE OK: ' + (r.sent === 1 ? 'GIRO INVIATO' : r.sent + ' GIRI INVIATI'), 'green');
        const d = C.cached();   // la risposta dell'invio porta già la classifica aggiornata
        groupResult(d ? { ...runInfo, sent: d, sentAs: nick } : { ...runInfo, sent: null });
      };
      $('gnick2').onclick = () => { C.setNick(''); groupResult({ ...runInfo, sent: null }); };
      return;
    }
    runInfo.sent = d; runInfo.sentAs = nick; lastGroupRun = runInfo; C.dropNoName(payload.mode, payload.score); sendNoName();
    if (payload.hits > 0 && !runInfo.fallsSent) { runInfo.fallsSent = 1; const n = Math.min(999, P.weekFalls()), wk = P.fallsWeek(); if (n > 0 && wk > 0) C.submit({ name: nick, score: wk * 1000 + n, mode: C.FALLS_MODE, rider: riderTag(), time: 0, win: 0, v: String(GAME_VERSION), b: '' }).catch(() => {}); }   // v123 · classifica delle cadute della settimana: nel punteggio settimana×1000 + cadute (il foglio tiene il massimo, che è sempre la settimana più recente)
    if (d.joinedEdt) syncShare(), toast('🏁 SEI UN PILOTA EDT: SEI NELLA CLASSIFICA DEGLI AMICI', 'green');   // v108.5
    show(d); renderSide(); refreshCardPreview(); waBrag(d, runInfo, nick, beforeList);
  }).catch(() => {
    if (!$('groupres')) return;
    $('groupres').innerHTML = `<div class="ghead">🏆 ${grpLabel()}</div><p>La classifica non risponde (rete lenta o assente). <b>Punteggio messo da parte</b>: parte da solo appena c'è rete.</p><button class="secondary" type="button" id="gretry">RIPROVA ADESSO</button>`;
    $('gretry').onclick = () => groupResult(runInfo);
  });
}
let resultSnapshot = null;
function renderResultAgain() { if (resultSnapshot) { state = 'ended'; setMenu(true); $('overlay').classList.remove('hidden'); $('card').innerHTML = resultSnapshot.html; resultSnapshot.bind(); } else renderReady(); }
// Schermata con tutte le classifiche del gruppo, un percorso per scheda.
// ---------- v61 · Sezione Tracciati: tutti i percorsi con le loro caratteristiche ----------
function renderTracks(back) {
  if (state !== 'ended') state = 'ready';
  setMenu(true); $('overlay').classList.remove('hidden');
  const info = P.levelInfo(), stars = d => '★'.repeat(d + 1) + '<i class="stoff">' + '★'.repeat(2 - d) + '</i>';
  $('card').innerHTML = `<div class="eyebrow">ENDURO DRINKING TEAM · ${P.SHOWN().length} PROVE SPECIALI</div>
    <h1 class="shoptitle">TUTTI I<br><em>TRACCIATI.</em></h1>
    <div class="tracklist">${P.SHOWN().map(m => { const ti = TRACK_INFO[m.id] || {}, open = P.isUnlocked(m, info.level), best = P.bestFor(m.id);
      return `<button type="button" class="trackcard ${m.id === mode ? 'active' : ''} ${open ? '' : 'locked'}" data-track="${m.id}">
        <span class="tcart"><img src="${trackArtOf(m)}" alt="" loading="lazy">${open ? '' : `<i class="tclock">🔒 ${P.lockText(m)}</i>`}</span>
        <span class="tcbody"><span class="ps">PS${psOf(m)} · ${ti.tipo || ''}</span><b>${m.id === 3 ? 'Sfida del giorno' : m.name}</b><small>${m.desc}</small>
        <span class="tcfacts"><span>⏱ <b>${m.limit} s</b></span><span>🔥 <b>${stars(m.difficulty || 0)}</b></span><span>🔓 <b>LIV ${m.unlock || 1}</b></span><span>🏆 <b>${best ? best.toLocaleString('it-IT') : '—'}</b></span></span>
        <span class="tcrow"><em>Ostacoli</em>${ti.ostacoli || ''}</span>
        <span class="tcrow"><em>Speciale</em>${ti.speciale || ''}</span>
        <span class="tcrow"><em>Consiglio</em>${ti.consiglio || ''}</span>
        <span class="tcrow"><em>Musica</em>🎵 ${A.STYLES[songOf(m.id)]?.name || ''}</span></span></button>`; }).join('')}</div>
    <div class="actions"><button class="primary" id="tback"><span>⬅ MENU PRINCIPALE</span></button></div>`;
  document.querySelectorAll('[data-track]').forEach(b => b.onclick = () => {
    const m = P.MODES[Number(b.dataset.track)];
    if (!P.isUnlocked(m, info.level)) { toast(m.event === 'xmas' ? '🎄 CHRISTMAS MADNESS: SI APRE IL 1° DICEMBRE!' : `🔒 SI SBLOCCA AL LIVELLO ${m.unlock}`, 'red'); return; }
    mode = m.id; profile.mode = mode; P.save(); A.sfx.click(); applyLayout(); renderSide(); back();
  });
  $('tback').onclick = back;
  $('card').scrollTop = 0;
}
let groupArch = false;   // v79 · archivio delle stagioni passate
// v108 · riassunto della settimana pronto per WhatsApp: coppa, podio della settimana scorsa e i re dei record
function weekSummaryText(d) {
  const w = d.week || {}, dd = s => s ? s.slice(8) + '/' + s.slice(5, 7) : '', med = ['🥇', '🥈', '🥉'];
  const L = [`🏆 GIRO EASY · COPPA EDT dal ${dd(w.from)} al ${dd(w.to)}`];
  if (w.list?.length) { L.push('', 'Questa settimana (per ora):'); w.list.slice(0, 5).forEach((e, i) => L.push(`${med[i] || (i + 1) + '.'} ${e.n} · ${e.p} pt${e.w ? ` (${e.w} ${e.w === 1 ? 'vittoria' : 'vittorie'})` : ''}`)); }
  else L.push('', 'Questa settimana nessuno ha ancora fatto punti coppa: il primo posto è libero!');
  const p3 = w.prev3?.length ? w.prev3 : w.prev ? [w.prev] : [];
  if (p3.length) { L.push('', 'Podio della settimana scorsa:'); p3.forEach((e, i) => L.push(`${med[i]} ${e.n} · ${e.p} pt`)); }
  const rec = [];
  const ice = C.metresFor(d)?.[0]; if (ice) rec.push(`🌀 Re della derapata: ${ice.n} · ${C.fmtMetres(ice.t)}`);
  const jmp = C.jumpsFor(d)?.[0]; if (jmp) rec.push(`📏 Salto più lungo: ${jmp.n} · ${C.fmtJump(jmp.t)}`);
  const fast = C.timesFor(d, 0)?.[0]; if (fast) rec.push(`⏱ Giro easy più veloce: ${fast.n} · ${C.fmtTime(fast.t)}`);
  if (rec.length) L.push('', 'Record della stagione:', ...rec);
  L.push('', '🎮 Prova a batterli: ' + publicGameURL);
  return L.join('\n');
}
// v108 · codice pilota sempre a portata: si vede, si copia, e si può usare quello dell'altro telefono
function pilotBoxHTML(nick) {
  const held = C.heldCount();
  return `<div class="pilotbox">${nick ? `<p>✔ In classifica sei <b>${nick}</b>: ogni giro parte da solo.</p>` : `<p><b>Scegli il tuo nome</b> per entrare in classifica${C.noNameCount() ? `: ${C.noNameCount() === 1 ? 'il giro che hai già fatto parte' : 'i giri che hai già fatto partono'} subito` : ''}.</p>
    <form class="nickrow pform one" id="nameform"><input id="namein" maxlength="16" autocomplete="nickname" placeholder="Il tuo nome"><button class="primary" type="submit"><span>SALVA</span></button></form>`}
    <p class="pcoderow">🔒 Codice pilota: <b class="pcode">${C.getCode()}</b><button type="button" class="linkbtn" id="pcopy">COPIA</button></p>
    <p class="note">Il codice qui è già attivo, <b>non devi scriverlo da nessuna parte</b>. Tienilo da parte: serve solo se cambi telefono.</p>
    ${held ? `<p class="pheld">${held === 1 ? 'Un giro aspetta' : held + ' giri aspettano'} il codice giusto per entrare in classifica.</p>` : ''}
    <details class="pother"${held ? ' open' : ''}><summary>Giochi già con questo nome su un altro telefono o tablet?</summary>
      <form class="nickrow pform" id="pform"><input id="pnick" maxlength="16" autocomplete="nickname" placeholder="nome in classifica" value="${nick || ''}"><input id="pcodein" maxlength="12" autocomplete="off" placeholder="codice pilota"><button class="primary" type="submit"><span>ENTRA</span></button></form>
      <p class="note">Il codice lo trovi in questa stessa pagina sull'altro telefono.</p></details>
    ${C.isEdt() ? `<p class="pedt">${icon('crown')} Sei nella <b>classifica EDT</b>.${C.myInvite() ? ` <a class="linkbtn" id="edtinv" target="_blank" rel="noopener" href="${waLink('🏁 Entra nella classifica EDT di Giro Easy: ' + publicGameURL + '?edt=' + C.myInvite())}">INVITA UN AMICO EDT</a>` : ''}</p>`
      : `<details class="pother"><summary>Sei dell'Enduro Drinking Team?</summary>
      <form class="nickrow pform" id="edtform"><input id="edtword" maxlength="40" autocomplete="off" placeholder="parola segreta"><button class="primary" type="submit"><span>ENTRA</span></button></form>
      <p class="note">Con la parola segreta (o il link d'invito del gruppo WhatsApp) entri nella classifica degli amici.</p></details>`}</div>`;
}
function wirePilotBox(redraw) {
  $('nameform')?.addEventListener('submit', async e => {   // v229 · il nome si sceglie anche da qui, senza codice
    e.preventDefault(); const w = C.cleanNick($('namein').value); if (!w) return;
    A.sfx.click(); const btn = e.target.querySelector('button'); btn.disabled = true;
    const n = takeNick(w), had = C.noNameCount();
    let chk = null; try { chk = await C.cloudLoad(n); } catch {}
    if (chk?.wrong) { C.setNick(''); toast('🔒 ' + n.toUpperCase() + ' È GIÀ DI UN ALTRO GIOCATORE: SCEGLI UN ALTRO NOME. SE SEI TU, METTI QUI SOTTO IL CODICE DELL’ALTRO TELEFONO', 'red'); btn.disabled = false; return; }
    renderSide(); cloudCheck(n);
    if (C.heldCount()) await C.flushHeld();
    const r = await sendNoName();
    if (!r?.sent) toast(had ? '🏆 NOME SALVATO: I GIRI PARTONO APPENA C’È RETE' : '🏆 FATTO: IL PROSSIMO GIRO VA IN CLASSIFICA COME ' + n.toUpperCase(), 'green');
    if (document.querySelector('.pilotbox')) { redraw(); setTimeout(() => document.querySelector('.pilotbox')?.scrollIntoView({ block: 'center' }), 80); }
  });
  $('pcopy')?.addEventListener('click', () => { const c = C.getCode(); (navigator.clipboard?.writeText(c) || Promise.reject()).then(() => toast('🔒 CODICE COPIATO', 'green')).catch(() => toast('🔒 IL TUO CODICE: ' + c.toUpperCase(), 'gold')); });
  $('edtform')?.addEventListener('submit', async e => {
    e.preventDefault(); const w = $('edtword').value;
    if (!(await C.checkSecret(w))) { toast('PAROLA SEGRETA SBAGLIATA', 'red'); A.sfx.click(); return; }
    C.setEdt(true); C.rememberSecret(w); syncShare(); A.sfx.click(); toast('🏁 BENVENUTO NELL’EDT: DA ORA SEI NELLA CLASSIFICA DEGLI AMICI', 'green');
    groupView = 'edt'; redraw(); C.load(true).then(() => { redraw(); renderSide(); }).catch(() => {});
  });
  $('pform')?.addEventListener('submit', async e => {
    e.preventDefault();
    const n = C.cleanNick($('pnick').value), c = $('pcodein').value;
    if (!n) return;
    const same = c.trim().toLowerCase() === C.getCode();   // v229 · ha riscritto il codice di questo telefono (è successo a Moreno): il nome va bene, il codice non serviva
    if (!same && C.setCode(c).length < 4) { toast('🔒 SCRIVI IL CODICE DELL’ALTRO TELEFONO', 'red'); return; }
    C.setNick(n); A.sfx.click();
    if (C.heldCount()) { const r = await C.flushHeld(); toast(r.sent ? '🔒 CODICE OK: ' + r.sent + (r.sent === 1 ? ' GIRO INVIATO' : ' GIRI INVIATI') : '🔒 CODICE NON GIUSTO PER ' + n.toUpperCase(), r.sent ? 'green' : 'red'); }
    else if (same) toast('✔ SEI ' + n.toUpperCase() + '. IL CODICE ERA GIÀ ATTIVO: ORA BASTA FARE UN GIRO', 'green');
    else toast('🔒 FATTO: ORA SEI ' + n.toUpperCase() + ' ANCHE QUI', 'green');
    sendNoName();
    renderSide(); redraw(); cloudCheck(n, true);   // v149 · progressi salvati e classifica EDT
  });
}
// v108 · tocchi un amico in classifica e corri contro il suo fantasma su quel percorso
function ghostable(m) { const md = P.MODES[m]; return !!md && !md.ice && md.random !== 'run' && !md.leap && !md.hidden; }
document.addEventListener('click', e => { const li = e.target.closest?.('[data-ghostn]'); if (li && (state === 'ready' || state === 'ended')) ghostChallenge(li.dataset.ghostn, Number(li.dataset.ghostm)); });
function ghostChallenge(n, m) {
  const md = P.MODES[m]; if (!md) return;
  if (!P.isUnlocked(md, P.levelInfo().level)) { toast(md.event === 'xmas' ? '🎄 CHRISTMAS MADNESS: SI APRE IL 1° DICEMBRE!' : `🔒 SI SBLOCCA AL LIVELLO ${md.unlock}`, 'red'); return; }
  A.sfx.click(); ghostWant = { n, m }; mode = m; profile.mode = m; P.save(); applyLayout(); renderSide();
  toast('👻 SFIDA AL FANTASMA DI ' + n.toUpperCase(), 'gold'); start();
}
let groupView = null;   // v108.3 · 'edt' o 'pub': quale classifica stai guardando
function renderGroup(back, m = mode) {
  if (state !== 'ended') state = 'ready';
  setMenu(true); $('overlay').classList.remove('hidden');
  groupView = C.myGrp();
  const draw = (d0, err) => {
    const nick = C.getNick();   // v229 · riletto a ogni disegno: prima, messo il nome, la pagina restava uguale e sembrava non fosse successo niente
    const mine = groupView === C.myGrp(); if (!mine) groupArch = false;
    const d = groupArch ? C.cachedArchive() : mine ? d0 : C.cachedGroup(groupView);
    if (groupArch && (m === 'cup' || m === 'falls' || m === 'whine')) m = mode;
    $('card').innerHTML = `<div class="eyebrow">${groupView === 'edt' ? 'ENDURO DRINKING TEAM · SOLO GLI AMICI' : 'CHIUNQUE GIOCHI A GIRO EASY'}</div>
      <h1 class="shoptitle">CLASSIFICA<br><em>${groupView === 'edt' ? 'EDT.' : 'DI TUTTI.'}</em></h1>
      <div class="grptabs"><button type="button" class="${groupView === 'edt' ? 'active' : ''}" data-grp="edt">${icon('crown')} EDT</button><button type="button" class="${groupView === 'pub' ? 'active' : ''}" data-grp="pub">TUTTI</button></div>
      ${mine ? '' : `<p class="note">${groupView === 'edt' ? 'Questa è la classifica degli amici dell’EDT: la guardi, ma i tuoi giri vanno nella classifica di tutti.' : 'Questa è la classifica di tutti i giocatori, EDT compresi: i tuoi giri sono anche qui.'}</p>`}
      <div class="seasontabs" ${mine ? '' : 'hidden'}><button type="button" class="${groupArch ? '' : 'active'}" data-season="now">CLASSIFICA ATTUALE</button><button type="button" class="${groupArch ? 'active' : ''}" data-season="arch">📜 ARCHIVIO</button></div>
      <p class="note seasonnote">${groupArch ? 'Archivio: giri di tutte le versioni, anche con regole diverse (velocità, punti e tempi massimi cambiati). Solo per ricordo: <b>non si confrontano</b>.' : 'Contano solo i giri fatti con le regole di adesso, così tempi e punti si confrontano con lo stesso metro.'}</p>
      <div class="boardtabs gtabs">${groupArch ? '' : `<button type="button" class="cuptab ${m === 'cup' ? 'active' : ''}" data-gmode="cup">🏆 COPPA</button>`}${groupArch ? '' : `<button type="button" class="cuptab ${m === 'falls' ? 'active' : ''}" data-gmode="falls">💥 CADUTE</button><button type="button" class="cuptab ${m === 'whine' ? 'active' : ''}" data-gmode="whine">🤧 PIAGNINA</button>`}${P.SHOWN().map(x => `<button type="button" class="${x.id === m ? 'active' : ''}" data-gmode="${x.id}">${x.id === 3 ? 'OGGI' : x.short}</button>`).join('')}</div>
      ${m === 'whine' ? `<p class="gsub">COPPA PIAGNINA · chi trova più scuse nella settimana · si azzera ogni lunedì</p>
      <p class="note cupnote">Ogni volta che tocchi <b>TROVA UNA SCUSA</b> (quando non arrivi al rifugio o qualcuno ti supera) la scusa va nel gruppo e qui sale il tuo totale. Chi è in testa gira col fazzoletto 🤧 accanto al nome fino a domenica.</p>
      ${err ? '<p class="gwait">Classifica non raggiungibile: controlla la rete.</p>' : !d ? '<p class="gwait">Carico la classifica…</p>' : !d.boards?.[C.WHINE_MODE] ? '<p class="gwait">La Coppa Piagnina si accende appena è aggiornato lo script della classifica.</p>' : `<ol class="board gboard">${whineListHTML(d.boards[C.WHINE_MODE], nick)}</ol>${whineRows(d.boards[C.WHINE_MODE]).length ? `<a class="secondary wasum" href="${waLink(whineSummary(d.boards[C.WHINE_MODE]))}" target="_blank" rel="noopener">🤧 MANDA I PIAGNONI NEL GRUPPO</a>` : ''}`}` : m === 'falls' ? `<p class="gsub">RE DELLE CADUTE DELLA SETTIMANA · si azzera ogni lunedì</p>
      <p class="note cupnote">Ogni volta che cadi e mandi un giro in classifica, qui sale il tuo totale di cadute della settimana. Non c'è premio: c'è solo la gloria (e lo sfottò).</p>
      ${err ? '<p class="gwait">Classifica non raggiungibile: controlla la rete.</p>' : d ? `<ol class="board gboard">${fallsListHTML(d.boards?.[C.FALLS_MODE], nick)}</ol>` : '<p class="gwait">Carico la classifica…</p>'}` : m === 'cup' ? (() => { const w = d?.week, me = cupMine(w, nick); return `<p class="gsub">COPPA DELLA SETTIMANA${w ? ` · dal ${w.from.slice(8)}/${w.from.slice(5, 7)} al ${w.to.slice(8)}/${w.to.slice(5, 7)}` : ''} · si azzera ogni lunedì</p>
      <p class="note cupnote">In ogni percorso i primi 8 della settimana prendono <b>10-8-6-5-4-3-2-1</b> punti coppa: vince chi ne somma di più. Più percorsi fai, più punti puoi prendere.${w?.prev ? `<br>👑 Vincitore della settimana scorsa: <b>${w.prev.n}</b> (${w.prev.p} pt)` : ''}${me ? `<br>Tu sei <b>${me.pos}°</b> con <b>${me.p} pt</b>.` : ''}</p>
      ${err ? '<p class="gwait">Classifica non raggiungibile: controlla la rete.</p>' : !d ? '<p class="gwait">Carico la coppa…</p>' : w ? `<ol class="board gboard">${cupListHTML(w.list, nick)}</ol>` : '<p class="gwait">La coppa si accende appena è aggiornato lo script della classifica.</p>'}${d && w ? `<a class="secondary wasum" id="wasum" href="${waLink(weekSummaryText(d))}" target="_blank" rel="noopener">🏁 MANDA IL RIASSUNTO NEL GRUPPO</a>` : ''}`; })() : `<div class="kindtabs"><button type="button" class="${groupKind === 'score' ? 'active' : ''}" data-gkind="score">🏆 PUNTI</button><button type="button" class="${groupKind === 'time' ? 'active' : ''}" data-gkind="time">${m === C.JUMP_MODE ? '📏 SALTO PIÙ LUNGO' : m === C.ICE_MODE ? '🌀 METRI DI DERAPATA' : '⏱ TEMPI MIGLIORI'}</button></div>
      <p class="gsub">PS${psOf(P.MODES[m])} · ${m === 3 ? 'Sfida del ' + P.todayLabel() + ' (si azzera ogni giorno)' : P.MODES[m].name} · migliori 10, un record a testa</p>
      <p class="lbopts"><button type="button" class="lbhard${lbHard() ? ' on' : ''}" id="lbhard">🔥 SOLO HARD EDT</button><small>${CIUCCIO} = fatto in Easy</small></p>
      ${err ? '<p class="gwait">Classifica non raggiungibile: controlla la rete.</p>' : d ? `<ol class="board gboard ${groupKind === 'time' ? 'timeboard' : ''}">${groupKind === 'time' ? timeListHTML(C.timesFor(d, m), nick, m) : groupListHTML(d.boards?.[m], nick, m)}</ol>${mine && !groupArch && groupKind === 'score' ? meLineHTML(d, m) : ''}` : '<p class="gwait">Carico la classifica…</p>'}`}
      ${pilotBoxHTML(nick)}
      <div class="actions"><button class="secondary" id="gback"><span>INDIETRO</span></button><button class="secondary" id="greload">AGGIORNA</button></div>`;
    iconizeEl($('card'));
    if ($('lbhard')) $('lbhard').onclick = () => { try { localStorage.setItem('edt-lb-hard', lbHard() ? '0' : '1'); } catch {} A.sfx.click(); renderGroup(back, m); };   // v195
    document.querySelectorAll('[data-gmode]').forEach(b => b.onclick = () => { const g = b.dataset.gmode; m = g === 'cup' || g === 'falls' || g === 'whine' ? g : Number(g); draw(C.cached()); });
    document.querySelectorAll('[data-gkind]').forEach(b => b.onclick = () => { groupKind = b.dataset.gkind; draw(C.cached()); });
    document.querySelectorAll('[data-season]').forEach(b => b.onclick = () => {
      groupArch = b.dataset.season === 'arch'; A.sfx.click();
      if (groupArch && !C.cachedArchive()) { draw(null); C.loadArchive().then(() => draw(C.cached())).catch(() => draw(null, true)); } else draw(C.cached());
    });
    wirePilotBox(() => draw(C.cached()));
    document.querySelectorAll('[data-grp]').forEach(b => b.onclick = () => {
      groupView = b.dataset.grp; A.sfx.click();
      if (groupView === C.myGrp()) draw(C.cached());
      else { draw(null); C.loadGroup(groupView).then(() => draw(C.cached())).catch(() => draw(null, true)); }
    });
    $('gback').onclick = back;
    $('greload').onclick = () => { draw(null); (groupView === C.myGrp() ? C.load(true) : C.loadGroup(groupView)).then(() => draw(C.cached())).catch(() => draw(null, true)); };
  };
  draw(C.cached());
  C.load().then(d => draw(d)).catch(() => { if (!C.cached()) draw(null, true); });
}

function confetti() {
  const layer = $('confetti');
  layer.innerHTML = '';
  const colors = ['#ffcf16', '#e3301c', '#ffffff', '#3ee28f', '#ff8b4f'];
  for (let i = 0; i < 46; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + '%';
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = (Math.random() * .6) + 's';
    c.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
    c.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
    c.style.setProperty('--x', (Math.random() * 120 - 60) + 'px');
    layer.appendChild(c);
  }
  setTimeout(() => layer.innerHTML = '', 3800);
}

// ---------- Pannello laterale: pilota, garage, classifica ----------
const GAME_VERSION = 260;   // v260 · cadute: volto, scritta e voce sono sempre della stessa persona
// prima:   // v259 · nello stretto la moto si tiene, cadute vere a tempo fermo, in Facile gli avversari recuperano, «Tranquillo, dopo migliora!»
// prima:   // v258 · niente piu' tronchi in curva o subito prima, in nessun percorso
// prima:   // v257 · Anti-GEV: le birre sequestrate con la multa calano davvero
// prima:   // v256 · pista 3D: i rami bassi partono da un tronco vero e i fusti non hanno piu' le spine
// prima:   // v255 · link allo Shop EDT nelle impostazioni e in «Chi è l'Enduro Drinking Team?»
// prima:   // v254 · iPhone: molta meno memoria all'apertura e in gara
// prima:   // v252 · nell'app installata non compare più l'avviso di Chrome sullo schermo intero
// prima:   // v251 · voci: nessuna caduta in silenzio, frasi intere, Sergione solo con le sue; tronchi col limite scritto; niente menu vuoto mentre carica la pista
// prima:   // v250 · Anti-GEV: multa dal 4° fermo, verbale solo se la prendi; la gara riparte da sola se la grafica si ferma
// prima:   // v249 · passo regolare sugli schermi da 120 e 144 Hz: niente piu' scatti ogni tanto
// prima:   // v247 · GARAGE, moto 3D e REGOLE si aprono anche dallo schermo intero
// prima:   // v246 · Salita Infame: niente tronchi in curva, camera che non si incolla al pilota
// prima:   // v245 · niente piu' piccoli scatti: la grafica si regola sulla media, e alla scheda video va solo quello che serve
// prima:   // v242 · tasti in gara a rilievo, pilota piu' chiaro, tracce, risaie, falo' e cespugli
// prima:   // v240 · Radio EDT in diretta come opzione
// prima:   // v236 · niente piu' scatti a inizio gara: la pista si prepara tutta prima del 3-2-1
// prima:   // v235 · Celibato: la bandiera SPOSO si vede e si legge durante la guida
// prima:   // v233 · dopo la pausa il menu non resta piu' sopra la gara, e RIPRENDI rimette lo schermo intero
//   // v198 · la gara si prepara mentre sei nel menu (partenza quasi immediata), re della settimana premiato, 50 birre a chi attiva gli avvisi, missioni della guida 3D
// prima:   // v197 · sterzo inclinando meno nervoso e piu' aiuto in Easy (pista 3D v188)
// prima:   // v196 · tolto il rallentatore in gara (pista 3D v187)
// prima:   // v195 · livello degli avversari (easy / normale / hard EDT), si cade meno e si riparte prima; pista nuova: vibrazione, fango, solchi, acquazzone, rallentatore
// prima:   // v194 · LASCIA UN COMMENTO dei tester si scrive direttamente nel gioco (prima apriva la pagina del Play Store)
// prima:   // v193 · nell'app del Play Store: riquadro per i tester (giro di oggi, giorni di fila, tasto LASCIA UN COMMENTO)
// prima:   // v192 · sfida della sera: da soli dopo 45 s si corre contro i piloti EDT; classifica settimanale «re della sera»; l'app installata non resta piu' ferma sul cinghiale se la rete e' lenta
// prima:   // v191 · sfida della sera (21:00-21:29: tasto acceso, si entra subito nella ricerca, si aspetta 45 s per trovarsi in piu'); «AVVISAMI» anche senza arrivare primi
// prima:   // v190 · avvio piu' veloce: 3D del menu solo se serve, file della pista scaricati prima, cache furba; striscia «apri nel browser» dentro WhatsApp/Instagram
// prima:   // v189 · tasto SFIDA DAL VIVO in evidenza sotto ACCENDI LA MOTO
// prima:   // v188 · sfida dal vivo rifatta come in EDT Kingdom: database Firebase (va in 4G/5G), cerca avversario, fino a 4 piloti, tacche del segnale
// prima:   // v187 · Aprilia RX 50 di Maggie (in regalo, Maggie corre con lei) · v186 · icona nuova (cinghiale EDT sulla Fake Domi, GIRO EASY!)
// prima:   // v184 · tolto il blocco dello schermo al via: si può girare il telefono come si vuole
// prima:   // v183 · nuovo percorso: Addio al celibato di Sergione (con la Dani Fest all'arrivo e la voce di Sergione)
// prima:   // v182 · sul GAS dito in su = impennata senza mollare il gas; tolto il tasto IMPENNA; scuola aggiornata (testi e voce)
// prima:   // v181 · tasto IMPENNA e avviso dei tronchi sulla pista nuova; schermo bloccato in gara
// prima:   // v180 · casco: il pilota creato corre col casco scelto anche sulla pista nuova; 10 colori di casco gratis nello Stile
// prima:   // v179 · Suzuki V-Stronz di Alex, in regalo per tutti
// prima:   // v178 · Desertone sabbia x4, stelle e luna in Notturna, spruzzi di acqua e fango, Fest coi supereroi col mantello
// prima:   // v177 · Harley di John con Zena la bassotta; sfida 1 contro 1 dal vivo sulla pista nuova
// prima:   // v176 · nuove moto in regalo: Domi di Angelo col bauletto, KTM 990 di Miti, XR 600R, Suzuki DR 350; musica della gara ferma fuori dall'app
// prima:   // v175 · grafica: tasti di guida velati, cielo del Desertone, gocce, luna in Notturna, classifica a striscia
// prima:   // v174 · scheda della Domi di Purcello dal modello 3D (niente erba nella ruota)
// prima:   // v173 · Purcello scritto giusto nella scheda della sua moto
// prima:   // v172 · Domi di Purcello in regalo, sabbia vera e visuale dinamica nella guida nuova
// prima:   // v171 · avversari che aspettano chi inizia, RIPROVA col distacco, nome in alto nei risultati, si conta di nuovo 'gioca'
// prima:   // v170 · riquadro MOTO SBLOCCATA · v169 · Anal K di Gusta, moto bonus con la medaglia al Gusta Ranch · v168 · Angelo Potter piu ricco, Erika e Giacu, derapate contate · v166 · SWITCH: la gara si corre con la guida nuova in 3D · v167: Ice Scrofy piu' lento e senza turbo, i suoi record ripartono da zero
// v57 · invia i punteggi rimasti in sospeso (all'avvio, quando torna la rete e ogni 2 minuti)
{ const inv = new URLSearchParams(location.search).get('edt');   // link d'invito dell'EDT
  if (inv) C.joinFromInvite(inv).then(ok => { if (!ok) return; try { C.rememberSecret(atob(inv)); } catch {} syncShare(); setTimeout(() => toast('🏁 BENVENUTO NELL’EDT: SEI NELLA CLASSIFICA DEGLI AMICI', 'green'), 1500); C.load(true).then(() => renderSide()).catch(() => {}); }); }
setTimeout(() => C.flushPending().then(n => { if (n) { toast(`🏆 INVIATI ${n} PUNTEGGI RIMASTI IN SOSPESO`, 'green'); renderSide(); } }).catch(() => {}), 4000);
window.addEventListener('online', () => C.flushPending().catch(() => {}));
setInterval(() => { if (state !== 'playing' && C.pendingCount()) C.flushPending().catch(() => {}); }, 120000);
$('edition').textContent = 'GIRO EASY';   // v112 · niente numeri di versione in testata · v229 · la versione si legge in fondo al menu e alle regole
$('edition').title = 'Versione ' + GAME_VERSION;
{ const vf = document.querySelector('[data-hub="regole"]'); if (vf) { const v = document.createElement('p'); v.className = 'vernote'; v.textContent = 'versione ' + GAME_VERSION; vf.appendChild(v); } }
let boardMode = null, boardSrc = 'group', sideLoadedAt = 0;
function customCardHTML() {
  const c = profile.custom;
  if (!c) return `<button type="button" class="rideroption customnew" id="mycustom" aria-label="Crea il tuo pilota"><span class="rc-photo rc-initials">+</span><span class="rc-bar"><b class="rc-name">CREA IL TUO</b><span class="rc-skill"><span>casco, nome e numero</span></span></span></button>`;
  return `<button type="button" class="rideroption custom" id="mycustom" aria-pressed="${isCustom()}" aria-label="Il tuo pilota ${c.name}">${riderCardHTML(c.name, c.num - 1)}<i class="rc-edit" title="Modifica">${icon('wrench')}</i></button>`;
}
// v108.9 · video "come si gioca" (voce del Gabbah): a schermo sopra il gioco, si chiude toccando fuori o a fine video
function showHowVideo() {
  const m = document.createElement('div'); m.className = 'howmodal';
  m.innerHTML = '<div class="howbox"><video src="img/come-si-gioca.mp4" poster="img/come-si-gioca.jpg" playsinline controls autoplay></video><button type="button" class="primary" id="howclose"><span>HO CAPITO, SI PARTE!</span></button></div>';
  document.body.appendChild(m); A.menuMusic(false);
  const close = () => { try { m.querySelector('video').pause(); } catch {} m.remove(); if (state === 'ready' || state === 'ended') A.menuMusic(); };
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('#howclose')) close(); });
  m.querySelector('video').addEventListener('ended', () => setTimeout(close, 600));
}
// v108.6 · benvenuto per chi apre il gioco la prima volta senza conoscere l'EDT
function renderWelcome() {
  try { localStorage.setItem('edt-welcome', '1'); } catch {}
  state = 'ready'; setMenu(true); $('overlay').classList.remove('hidden');
  $('card').innerHTML = `<div class="welcome">
    <img class="menushield" src="img/edt-shield.webp" alt="" width="453" height="520">
    <div class="eyebrow">IL GIOCO DI ENDURO DELL'EDT</div>
    <h1 class="title"><span class="t1">TRANQUILLI,</span><span class="t2">È UN GIRO <em>EASY!</em></span></h1>
    <p class="wlead">Tronchi, pietraie, fango e salitoni: <b>arriva al rifugio prima del tempo</b>, prendi le birre al volo e scala la classifica.</p>

    <button class="primary big wgo" id="wplay" type="button"><span class="st"><span>TOCCA E PARTI</span><small>un giro da 1 minuto, gratis</small></span>${icon('chevrons')}</button>
    <button class="linkbtn wskip" id="wskip" type="button">${icon('book')} Prima la scuola di enduro col Gabbah (3 minuti) ›</button>
    <button class="linkbtn wcustom2" id="wcustom" type="button">${icon('helmet')} Oppure crea prima il tuo pilota ›</button>
    <ul class="wfacts"><li>${icon('pad')} Gratis, dal telefono o dal computer: niente da installare</li><li>${icon('helmet')} Corri coi piloti veri dell'Enduro Drinking Team… o crea il tuo</li><li>${icon('trophy')} Classifica online con chiunque giochi</li></ul>
    <button class="linkbtn wvideo" id="wvideo" type="button">▶ GUARDA COME SI GIOCA · 30 s</button>
    ${C.enabled() ? `<details class="wback"><summary>🔒 Giocavi già su un altro telefono o tablet? <b>Riprendi il tuo nome</b></summary>
      <form class="nickrow pform" id="wbackform"><input id="wbnick" maxlength="16" autocomplete="nickname" placeholder="il tuo nome in classifica"><input id="wbcode" maxlength="12" autocomplete="off" placeholder="codice pilota"><button class="primary" type="submit"><span>ENTRA</span></button></form>
      <p class="note">Il <b>codice pilota</b> lo trovi sull'altro telefono: Classifica → in fondo, 6 lettere gialle. Così i tuoi giri vanno in classifica col tuo nome.</p></details>` : ''}
  </div>`;
  iconizeEl($('card'));
  $('wcustom').onclick = () => { A.unlock(); A.sfx.click(); renderCustom(renderReady); };
  $('wvideo').onclick = () => { A.sfx.click(); showHowVideo(); };
  $('wbackform')?.addEventListener('submit', e => {   // v148 · telefono nuovo (o app appena installata): riprendi nome e codice subito, prima di giocare
    e.preventDefault(); const n = C.cleanNick($('wbnick').value), c = $('wbcode').value;
    if (!n) { toast('SCRIVI IL TUO NOME IN CLASSIFICA', 'red'); return; }
    if (C.setCode(c).length < 4) { toast('🔒 SCRIVI IL CODICE DELL’ALTRO TELEFONO', 'red'); return; }
    A.unlock(); A.sfx.click(); C.setNick(n); P.profile.schoolDone = 1; P.profile.tutorialDone = true; P.save();
    toast('🔒 FATTO: SEI ' + n.toUpperCase() + ' ANCHE QUI', 'green'); C.load(true).catch(() => {}); renderSide(); renderReady(); cloudCheck(n, true);   // v149
  });
  $('wskip').onclick = () => { A.unlock(); A.sfx.click(); mode = 22; renderReady(); start(); };   // v164 · la scuola è una scelta, non più il primo passo obbligato
  $('wplay').onclick = () => { A.unlock(); A.sfx.click(); if (P.MODES[mode]?.school) mode = 0;   // v164 · TOCCA E PARTI = subito un Giro easy vero da un minuto (la scuola da 18 tappe faceva scappare metà dei nuovi)
    if (profile.rider === RIDERS[0] && !(profile.xp > 0)) { profile.rider = RIDERS[1 + Math.floor(Math.random() * (RIDERS.length - 1))]; P.save(); renderSide(); } renderReady(); start(); };   // v125.3 · non tutti col Gabbah   // parte subito: il primo giro è quello guidato
}
function renderCustom(back) {
  if (state !== 'ended') state = 'ready';
  setMenu(true); $('overlay').classList.remove('hidden');
  const c = profile.custom || { name: '', num: 1 + Math.floor(Math.random() * 98) };
  let av = c.av || 1 + Math.floor(Math.random() * AV.length), photo = c.photo || '';   // v126 · photo = foto profilo (JPEG 96×96)
  $('card').innerHTML = `<div class="eyebrow">NON SEI DELL'EDT? NESSUN PROBLEMA</div>
    <h1 class="shoptitle">IL TUO<br><em>PILOTA.</em></h1>
    <p>Scegli il casco, il nome che vedi in gara e in classifica e il numero sulla tabella. Puoi sempre correre anche coi piloti dell'EDT.</p>
    <form class="customform" id="customform">
      <div class="phpick"><button type="button" role="radio" class="avopt phopt" id="phopt" aria-checked="${!!photo}" aria-label="La tua foto">${photo ? `<img src="${photo}" alt="">` : icon('face')}</button><span><b>LA TUA FOTO</b><small>${photo ? 'tocca per cambiarla · la vedono tutti in classifica' : 'tocca per caricarla · oppure scegli un casco'}</small></span><input type="file" id="phfile" accept="image/*" hidden></div>
      <div class="avpick" role="radiogroup" aria-label="Il tuo casco">${AV.map((_, i) => `<button type="button" role="radio" class="avopt" data-av="${i + 1}" aria-checked="${!photo && i + 1 === av}" aria-label="Casco ${i + 1}">${avSVG(i)}</button>`).join('')}</div>
      <label>NOME<input id="cname" maxlength="16" autocomplete="nickname" placeholder="Es. Il Fulmine" value="${c.name}"></label>
      <label>NUMERO<input id="cnum" type="number" inputmode="numeric" min="1" max="99" value="${c.num}"></label>
      <p class="cerr" id="cerr"></p>
      <div class="actions"><button class="primary" type="submit"><span>IN SELLA!</span></button><button class="secondary" type="button" id="cback">INDIETRO</button></div>
    </form>`;
  iconizeEl($('card'));
  $('cback').onclick = back;
  document.querySelectorAll('.avopt:not(.phopt)').forEach(b => b.onclick = () => { av = +b.dataset.av; photo = ''; document.querySelectorAll('.avopt').forEach(x => x.setAttribute('aria-checked', x === b)); A.sfx.click(); });
  // v126 · foto profilo: ritaglio quadrato al centro, 96×96, JPEG leggero (circa 4 KB)
  $('phopt').onclick = () => { A.sfx.click(); if (photo && $('phopt').getAttribute('aria-checked') !== 'true') { document.querySelectorAll('.avopt').forEach(x => x.setAttribute('aria-checked', x.id === 'phopt')); return; } $('phfile').click(); };
  $('phfile').onchange = () => {
    const f = $('phfile').files?.[0]; if (!f) return;
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement('canvas'); cv.width = cv.height = 96;
      cv.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2.6, s, s, 0, 0, 96, 96);
      URL.revokeObjectURL(url);
      photo = cv.toDataURL('image/jpeg', .74);
      $('phopt').innerHTML = `<img src="${photo}" alt="">`; document.querySelectorAll('.avopt').forEach(x => x.setAttribute('aria-checked', x.id === 'phopt'));
      document.querySelector('.phpick small').textContent = 'fatto! tocca IN SELLA per tenerla';
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('QUESTA FOTO NON SI APRE: PROVANE UN’ALTRA', 'red'); };
    img.src = url;
  };
  $('customform').onsubmit = e => {
    e.preventDefault();
    const name = C.cleanNick($('cname').value), num = Math.round(+$('cnum').value);
    const err = t => { $('cerr').textContent = t; A.sfx.click(); };
    if (name.length < 2) return err('Scrivi un nome di almeno 2 lettere.');
    if (!(num >= 1 && num <= 99)) return err('Il numero va da 1 a 99.');
    // v112 · nomi comuni (Andrea, Max, Luigi…) già usati dai piloti EDT: niente blocco, si aggiunge il numero di gara
    if (isEdtName(name)) { const nn = C.cleanNick(name + ' ' + num); toast(`${name.toUpperCase()} È GIÀ UN PILOTA EDT: SARAI «${nn.toUpperCase()}»`, 'gold'); return finishCustom(nn, num); }
    return finishCustom(name, num);
  };
  function finishCustom(name, num) {
    const old = profile.custom?.name;
    const oldPhoto = profile.custom?.photo || '';
    profile.custom = { name, num, av, photo, photoFor: photo === oldPhoto && name === old ? profile.custom?.photoFor : '' }; profile.rider = name; P.save();
    if (!C.getNick() || C.getNick() === old) C.setNick(name);   // il nome in classifica segue il pilota (se non ne hai già scelto un altro)
    syncMyPhoto(oldPhoto && !photo);
    A.unlock(); A.sfx.click(); toast('🏁 ' + name.toUpperCase() + ' #' + num + ' È IN SELLA', 'green');
    renderSide(); renderReady();
  };
  $('cname').focus?.();
}
// v126 · la foto va sul server col nome in classifica, solo se è quello del pilota creato (non si cambia la foto a un pilota EDT)
function syncMyPhoto(removed = false) {
  const c = profile.custom, nick = C.getNick(); if (!c || !nick || nick.toLowerCase() !== c.name.toLowerCase()) return;
  if (removed) { C.uploadPhoto(nick, ''); c.photoFor = ''; P.save(); return; }
  if (c.photo && c.photoFor !== nick) C.uploadPhoto(nick, c.photo).then(ok => { if (ok) { c.photoFor = nick; P.save(); } });
}
function renderSide() {
  $('ridergrid').innerHTML = customCardHTML() + RIDERS.map((name, i) => `<button type="button" class="rideroption" data-rider="${name}" aria-pressed="${name === profile.rider}" aria-label="Scegli ${name}">
    ${riderCardHTML(name, i)}${RIDER_VOICE[name] ? '<i class="voiced" title="Parla con la sua voce">' + icon('speaker') + '</i>' : ''}</button>`).join('');
  $('mycustom')?.addEventListener('click', e => {
    if (state === 'playing' || state === 'paused' || state === 'countdown') return;
    if (!profile.custom || e.target.closest('.rc-edit') || isCustom()) {   // v125.1 · dal pannello a schermo intero: chiudi il pannello e apri la scheda del pilota sopra il gioco
      const was = !!maxPanel; if (was) closePanel(false);
      renderCustom(() => { renderSide(); renderReady(); });
      setTimeout(() => $('game').scrollIntoView({ behavior: 'auto', block: 'start' }), was ? 300 : 0);
      return;
    }
    profile.rider = profile.custom.name; P.save(); A.unlock(); A.sfx.click(); renderSide(); if (state === 'ready') renderReady();
  });
  document.querySelectorAll('[data-rider]').forEach(b => b.onclick = () => {
    if (state === 'playing' || state === 'paused' || state === 'countdown') return;
    profile.rider = b.dataset.rider; P.save(); A.unlock(); if (riderVoice()) { A.preloadRider(riderVoice()); riderLine('start'); } else A.sfx.click();
    renderSide(); if (state === 'ready') renderReady();
    if (window.matchMedia('(max-width: 900px)').matches) $('game').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const info = P.levelInfo(), current = P.currentLivery();
  $('garagelevel').innerHTML = levelBar(info) + `<button class="shopside" id="shopside" type="button">🔧 Officina · ${P.profile.beers} 🍺 in cassa</button><button class="shopside bikeside" id="bikeside" type="button">${P.currentBike().icon} In sella: <b>${P.currentBike().name}</b> · cambia moto e accessori</button>`;
  iconizeEl($('ridergrid')); iconizeEl($('garagelevel'));
  const fromPanel = fn => { const was = !!maxPanel; if (was) closePanel(false); fn(); setTimeout(() => { $('game').scrollIntoView({ behavior: 'auto', block: 'start' }); if (was && touchDevice) goFull(); }, was ? 300 : 0); };
  $('shopside').onclick = () => { if (state === 'ready' || state === 'ended') fromPanel(() => renderShop(renderReady)); };
  $('bikeside').onclick = () => { if (state === 'ready' || state === 'ended') fromPanel(() => renderShop(renderReady, 'bikes')); };
  $('liveries').innerHTML = P.LIVERIES.filter(l => (!l.xmas || P.liveryOpen(l) || P.xmasOn()) && (!l.starter || P.liveryOpen(l) || P.profile.starter)).map(l => {
    const locked = !P.liveryOpen(l, info.level), why = l.starter ? 'Si vince finendo le missioni del pilota nuovo' : l.s11 ? (P.seasonGiftOpen() ? 'Regalo della stagione 11: arriva al rifugio entro il ' + giftDay() : 'Era il regalo della prima settimana della stagione 11') : l.xmas ? 'Si vince finendo la Christmas Madness' : l.re ? 'Si vince diventando re della sera: primo nella classifica settimanale della sfida delle 21' : l.lev ? 'Si vince arrivando primo al Leventino' : l.fest ? 'Si vince arrivando primo alla Mirco e Gabbah Fest' : l.stars ? `Si sblocca con ${l.stars} stelle` : l.streak ? `Si sblocca tornando ${l.streak} giorni di fila (forziere del giorno)` : 'Si sblocca al livello ' + l.level;
    return `<button type="button" class="livery ${l.id === current.id ? 'active' : ''} ${l.shirt ? 'shirt' : ''}" data-livery="${l.id}" ${locked ? 'aria-disabled="true"' : ''} title="${locked ? why : l.name}">
      <i style="--a:${l.plastic};--b:${l.accent};--c:${l.jersey}">${l.shirt ? `<img class="lvshirt" src="img/maglia-${l.shirt}.webp" alt="" loading="lazy">` : `<b class="lvicon">${l.icon || ''}</b>`}</i><span>${locked ? (l.starter ? '🔒 MISSIONI' : l.s11 ? '🔒 STAGIONE 11' : l.xmas ? '🔒 CHRISTMAS MADNESS' : l.re ? '🔒 RE DELLA SERA' : l.lev ? '🔒 LEVENTINO' : l.fest ? '🔒 FEST' : l.stars ? '🔒 ' + l.stars + ' STELLE' : l.streak ? '🔒 ' + l.streak + ' GIORNI DI FILA' : '🔒 LIV ' + l.level) : l.name}</span></button>`;
  }).join('');
  document.querySelectorAll('[data-livery]').forEach(b => b.onclick = () => {
    if (state === 'playing' || state === 'paused' || state === 'countdown') return;
    const l = P.LIVERIES.find(x => x.id === b.dataset.livery);
    if (!P.liveryOpen(l)) { if (l.starter) toast('FINISCI LE MISSIONI DEL PILOTA NUOVO E LA MAGLIA È TUA'); else if (l.xmas) toast('FINISCI LA CHRISTMAS MADNESS E LA MAGLIA DI BABBO NATALE È TUA'); else if (l.streak) toast('TORNA ' + l.streak + ' GIORNI DI FILA E LA MAGLIA È TUA (OGGI: ' + P.dailyInfo().streak + ')'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); return; }
    profile.livery = l.id; P.save(); A.sfx.click(); renderSide();
  });

  const bm = boardMode ?? mode;
  $('boardtabs').innerHTML = P.SHOWN().map(m => `<button type="button" class="${m.id === bm ? 'active' : ''}" data-board="${m.id}"><img src="${trackArtOf(m)}" alt="" loading="lazy"><span>${m.id === 3 ? 'OGGI' : m.short}</span></button>`).join(''); { const ab = $('boardtabs').querySelector('.active'); if (ab) requestAnimationFrame(() => { const bx = $('boardtabs'); bx.scrollLeft = Math.max(0, ab.offsetLeft - (bx.clientWidth - ab.offsetWidth) / 2); }); }   /* v175 · le piste della classifica in una striscia da scorrere, con la foto */
  document.querySelectorAll('[data-board]').forEach(b => b.onclick = () => { boardMode = Number(b.dataset.board); renderSide(); });
  const group = boardSrc === 'group' && C.enabled();
  document.querySelectorAll('[data-src]').forEach(b => { b.classList.toggle('active', b.dataset.src === (group ? 'group' : 'local')); b.onclick = () => { boardSrc = b.dataset.src; renderSide(); }; });
  $('boardsrc').hidden = !C.enabled();
  $('boardtitle').textContent = group ? (C.isEdt() ? 'Chi comanda nel gruppo' : 'Chi comanda tra tutti') : 'Chi comanda su questo telefono';   // v109.4 · niente "gruppo" per chi non è EDT
  $('boardnote').textContent = group ? `${C.isEdt() ? 'Classifica di tutto l’EDT' : 'Classifica di tutti i giocatori'}: un record a testa, migliori 10 per percorso.` : 'Classifica salvata solo su questo dispositivo: passate il telefono al prossimo.';
  if (group) {
    const d = C.cached();
    $('board').innerHTML = d ? groupListHTML(d.boards?.[bm], C.getNick(), bm) : '<li class="empty">Carico la classifica…</li>';
    if (!d || sideLoadedAt < Date.now() - 60000) { sideLoadedAt = Date.now(); C.load().then(() => renderSide()).catch(() => { if (!C.cached()) $('board').innerHTML = '<li class="empty">Classifica del gruppo non raggiungibile.</li>'; }); }
  } else {
    const list = P.boardFor(bm);
    $('board').innerHTML = list.length
      ? list.map((e, i) => `<li class="${i < 3 ? 'top' + (i + 1) : ''}"><span class="pos">${i + 1}</span>${avatarHTML(e.name, 'tiny')}<span class="who">${e.name}</span><span class="when">${e.date}</span><b>${e.score.toLocaleString('it-IT')}</b></li>`).join('')
      : `<li class="empty">Ancora nessun giro qui. Passa il telefono e iniziate la sfida.</li>`;
  }
  iconizeEl($('liveries'));
  if ($('previewname')) $('previewname').textContent = current.name + ' · ' + P.currentBike().name;
  if ($('bikestrip')) {   // v62 · tutte le moto del garage, quella in sella evidenziata
    const cur = P.currentBike().id, lv = P.levelInfo().level;
    $('bikestrip').innerHTML = P.BIKES.map(b => { const own = P.ownsBike(b.id), on = b.id === cur;
      const tag = on ? 'IN SELLA' : own ? 'TOCCA PER USARE' : b.shadow ? '🔒 MEDAGLIA SU ICE' : b.analk ? '🔒 MEDAGLIA AL RANCH' : lv < b.level ? '🔒 LIV ' + b.level : b.price + ' 🍺';
      const fit = P.bikeFits(b.id, mode);   // v150 · 🎯 la moto giusta per il percorso scelto
      return `<button type="button" class="bk ${on ? 'on' : ''} ${own ? 'own' : 'lock'}" data-bike="${b.id}" aria-pressed="${on}">${fit ? '<em class="bkfit">🎯 +10%</em>' : ''}<img src="img/bike-${b.id}.webp?t=${b.id === 'purcello' ? 2 : 1}" alt="" loading="lazy"><b>${b.name}</b><small>${tag}</small></button>`; }).join('');
    $('bikestrip').querySelectorAll('.bk').forEach(el => el.onclick = () => {
      const id = el.dataset.bike;
      if (state === 'playing' || state === 'paused' || state === 'countdown') return;
      if (P.ownsBike(id)) { P.buyBike(id); A.sfx.click(); renderSide(); }
      else if (state === 'ready' || state === 'ended') fromPanel(() => renderShop(renderReady, 'bikes'));
    });
  }
  if ($('bikephoto')) { const bid = P.currentBike().id; if ($('bikephoto').dataset.bike !== bid) { $('bikephoto').dataset.bike = bid; $('bikephoto').innerHTML = `<img src="img/bike-${bid}.webp?t=${bid === 'purcello' ? 2 : 1}" alt="${P.currentBike().name}"><span>${P.currentBike().icon} ${P.currentBike().name}</span>`; } }
}

// ---------- v184 · Sfida dal vivo fino a 4 piloti, come in EDT Kingdom (database Firebase, va anche in 4G/5G) ----------
let duel = null;
// v191 · sfida della sera: ogni giorno dalle 21:00 alle 21:29 (ora italiana) chi cerca avversario si trova con gli altri
function seraNow() { try { const h = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', hour12: false }).format(new Date()); return +h === 21 && new Date().getMinutes() < 30; } catch { return false; } }
// v192 · re della sera: vittorie della settimana (sfide dal vivo vinte e giri contro i piloti EDT finiti), in giro/sfide/sera<aa><ss>
function seraWeek() { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(x => [x.type, x.value])); const d = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)), wd = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - wd); const y = d.getUTCFullYear(), w = Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7); return 'sera' + String(y).slice(2) + String(w).padStart(2, '0'); } catch { return ''; } }
const SERA_DB = 'https://edt-kingdom-default-rtdb.europe-west1.firebasedatabase.app/giro/sfide/';
const seraKey = () => { try { let k = localStorage.getItem('edt-sera-id'); if (!k) { k = Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.random() * 31 | 0]).join(''); localStorage.setItem('edt-sera-id', k); } return k; } catch { return ''; } };
let seraBoardCache = null;
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function seraWin(how) {
  const wk = seraWeek(), k = seraKey(); if (!wk || !k) return;
  let c = 0; try { c = (+localStorage.getItem('edt-sera-' + wk) || 0) + 1; localStorage.setItem('edt-sera-' + wk, String(c)); } catch { return; }
  const n = C.cleanNick(C.getNick() || profile.rider) || 'PILOTA';
  fetch(SERA_DB + wk + '.json', { method: 'PATCH', body: JSON.stringify({ t: Date.now(), ['w/' + k]: { n: String(n).slice(0, 16), c, t: Date.now() } }), keepalive: true }).catch(() => {});
  seraBoardCache = null;
  setTimeout(() => toast('👑 +1 VITTORIA DELLA SERA (' + c + ' QUESTA SETTIMANA)' + (how ? ' · ' + how : ''), 'gold'), 1800);
}
async function seraBoard() {
  if (seraBoardCache && Date.now() - seraBoardCache.at < 60000) return seraBoardCache.list;
  const wk = seraWeek(); if (!wk) return [];
  try { const d = await fetch(SERA_DB + wk + '/w.json').then(r => r.json()) || {}; const list = Object.entries(d).filter(([, v]) => v && v.c > 0).map(([k, v]) => ({ k, n: String(v.n || 'PILOTA').slice(0, 16), c: +v.c || 0, t: +v.t || 0 })).sort((a, b) => b.c - a.c || a.t - b.t).slice(0, 5); seraBoardCache = { at: Date.now(), list }; return list; } catch { return []; }
}
function drawSeraBoard() {
  const box = $('serabox'); if (!box) return;
  seraBoard().then(list => {
    if (!$('serabox')) return; const me = seraKey();
    box.innerHTML = `<div class="serahead">👑 RE DELLA SERA · questa settimana</div>${seraPrevKing ? `<p class="tip">Re della settimana scorsa: <b>${seraPrevKing.k === seraKey() ? 'TU' : esc(seraPrevKing.n.toUpperCase())}</b> (${seraPrevKing.c} vittorie)</p>` : ''}` + (list.length ? `<ol class="duellist">${list.map((x, i) => `<li class="${x.k === me ? 'me' : ''}"><span class="pos">${i === 0 ? '👑' : i + 1}</span><b>${x.k === me ? 'TU' : esc(x.n.toUpperCase())}</b><i>${x.c} ${x.c === 1 ? 'vittoria' : 'vittorie'}</i></li>`).join('')}</ol>` : '<p class="tip">Ancora nessuno: alle 21 vinci una sfida e sei il primo re.</p>') + '<p class="tip">Conta le sfide della sera vinte dal vivo e i giri finiti contro i piloti EDT quando non c’è nessuno. Si riparte da zero ogni lunedì.</p>';
  });
}
let seraBot = false;
/* v198 · PREMIO DEL RE DELLA SETTIMANA: il lunedi' chi e' arrivato primo nella classifica della sera della settimana prima riceve 500 birre e la livrea «Re della Sera» (viola e oro) */
function seraWeekPrev() { const now = new Date(); return seraWeekAt(new Date(now.getTime() - 7 * 864e5)); }
function seraWeekAt(dt) { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(dt).map(x => [x.type, x.value])); const d = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)), wd = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - wd); const y = d.getUTCFullYear(), w = Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7); return 'sera' + String(y).slice(2) + String(w).padStart(2, '0'); } catch { return ''; } }
let seraPrevKing = null;
async function seraKingCheck() {
  const wk = seraWeekPrev(); if (!wk) return; let king = null;
  try { const d = await fetch(SERA_DB + wk + '/w.json').then(r => r.json()) || {}; king = Object.entries(d).filter(([, v]) => v && v.c > 0).map(([k, v]) => ({ k, n: String(v.n || 'PILOTA').slice(0, 16), c: +v.c || 0, t: +v.t || 0 })).sort((a, b) => b.c - a.c || a.t - b.t)[0] || null; } catch { return; }
  seraPrevKing = king; if (!king || king.k !== seraKey()) return;
  if (profile.reClaim === wk) return; profile.reClaim = wk; profile.reWin = true; profile.beers = (profile.beers || 0) + 500; P.save();
  setTimeout(() => notice('👑 SEI IL RE DELLA SERA DELLA SETTIMANA! +500 BIRRE E LIVREA «RE DELLA SERA»', 'gold'), 2500);
}
// v195 · LIVELLO DI DIFFICOLTA': cambia solo quanto vanno forte gli avversari (il tuo tempo vale uguale in classifica). Si parte da «easy»
const diffLevel = () => { try { const v = localStorage.getItem('edt-diff'); return v === null ? 0 : Math.max(0, Math.min(2, Number(v) || 0)); } catch { return 0; } };
const DIFF_NAMES = ['😎 EASY', 'NORMALE', '🔥 HARD EDT'];
function diffHTML() { const d = diffLevel(); return `<div class="diffrow" role="radiogroup" aria-label="Difficoltà"><span>AVVERSARI</span>${DIFF_NAMES.map((n, i) => `<button type="button" class="diffb${i === d ? ' on' : ''}" data-diff="${i}" role="radio" aria-checked="${i === d}">${n}</button>`).join('')}</div>`; }
// v193 · tester del Play Store: il gioco si accorge di essere aperto dall'app (TWA) e conta i giorni di fila in cui la apri, con un tasto per il commento
const STORE_APP = 'https://play.google.com/store/apps/details?id=it.endurodrinkingteam.giroeasy';
const twaApp = (() => { try { if (document.referrer.startsWith('android-app://it.endurodrinkingteam.giroeasy')) localStorage.setItem('edt-twa', '1'); return localStorage.getItem('edt-twa') === '1' && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches; } catch { return false; } })();
function twaDays() {   // giorni di fila in cui l'app del Play Store è stata aperta (oggi compreso)
  try { const k = +P.todayKey() || 0, d = JSON.parse(localStorage.getItem('edt-twa-days') || '[]').filter(x => x > k - 40); if (twaApp && !d.includes(k)) { d.push(k); localStorage.setItem('edt-twa-days', JSON.stringify(d)); } let n = 0; while (d.includes(k - n)) n++; return n; } catch { return 0; }
}
function twaCardHTML() {
  if (!twaApp) return '';
  const n = twaDays(), giro = (() => { try { return localStorage.getItem('edt-twa-giro') === String(P.todayKey()); } catch { return false; } })();
  return `<div class="twacard"><div class="twat"><b>🐗 AIUTACI A USCIRE SUL PLAY STORE</b><small>${giro ? '✅ Giro di oggi fatto' : '🏁 Fai almeno un giro oggi'} · 🔥 ${n} ${n === 1 ? 'giorno' : 'giorni di fila'}</small><small>Google ci fa uscire se voi tester aprite l'app tutti i giorni.</small></div><button class="twafb" id="twafb" type="button">⭐ LASCIA UN COMMENTO</button></div>`;
}   // v192 · giro della sera contro i piloti EDT (nessuno online)
const duelInfo = () => { const l = P.currentLivery(); return { m: NEXT_BIKE[P.currentBike().id] || 'enduro', v: RIDER_VOICE[profile.rider] || '', n: C.cleanNick(C.getNick() || profile.rider), r: profile.rider, num: riderNum(), liv: { plastic: l.plastic, accent: l.accent, jersey: l.jersey, pants: l.pants, helmet: l.helmet } }; };
function duelNew() {
  duel = { racing: false, seed: 0, n: 0, status: '', err: '', order: [], me: null, started: 0, rdyMe: 0, rdyAt: 0, ended: {}, lastK: {}, goneSent: {}, autoT: 0, sig: '', raceAt: 0,
    opp: { n: 'AVVERSARIO', r: '', c: 0, x: 1, l: 0, end: null }, ahead: false,
    entry: { name: 'AVVERSARIO', duel: true, gap: 0, lane: 1, lx: 1, lean: 0, lift: 0, number: 2, livery: { plastic: '#1e7fd8', accent: '#ffffff', jersey: '#1e7fd8', pants: '#202020', helmet: '#ffffff' } } };
}
const dPost = o => nextFrame?.contentWindow?.postMessage(o, location.origin);
const dName = (pid, m = SF.state()) => String(m.p?.[pid]?.n || 'PILOTA').slice(0, 16);
function updateDuel() {}   // la vecchia sfida sulla pista 2D non c'e' piu': si corre sempre sulla pista nuova
SF.on(m => {
  if (!duel) duelNew();
  const ps = SF.players(m), g = m.go;
  if (g && g.n > duel.n && (!duel.racing || duel.me) && state !== 'next' && state !== 'playing' && state !== 'countdown' && m.e?.[SF.me]?.n !== g.n) { duelGo(g.mode, g.seed, g.n, ps.filter(p => p !== SF.me)); return; }
  if (duel.racing && m.st === duel.n && !duel.started) duelStartFrame();
  if (duel.racing && !duel.started && duel.rdyMe && SF.isHost()) { const rdy = m.rdy || {}; if (ps.every(p => rdy[p] === duel.n)) SF.startRace(duel.n); }
  if (duel.racing && state === 'next') duel.order.forEach((pid, i) => {
    const x = m.x?.[pid]; if (x && x.n === duel.n && x.k !== duel.lastK[pid]) { duel.lastK[pid] = x.k; dPost({ t: 'edt-duel-opp', i, s: x.s, d: x.d, v: x.v, l: x.l }); }
    const e = m.e?.[pid]; if (e && e.n === duel.n && !duel.ended[pid]) { duel.ended[pid] = 1; dPost({ t: 'edt-duel-end', i, w: e.w ? 1 : 0, tm: +e.tm || 0 }); }
  });
  if ($('duelres')) drawDuelResult();
  if ($('duelcard')) { const sig = JSON.stringify([ps.map(p => [p, dName(p, m), m.p[p]?.r]), g?.n, SF.host(m), Object.keys(m.e || {}).length, duel.status]); if (sig !== duel.sig) renderDuel(); }
});
setInterval(() => {   // ogni secondo: segnale, chi e' sparito, via di sicurezza, partenza automatica di chi cerca
  if (!duel || !SF.inRoom()) return;
  const m = SF.state(), now = performance.now(), ps = SF.players(m);
  if (duel.racing && state === 'next') {
    const q = duel.order.map(pid => { const seen = SF.seenAt(pid) || duel.raceAt, gone = !m.e?.[pid] && duel.started && now - seen > 25000; if (gone && !duel.goneSent[pid]) { duel.goneSent[pid] = 1; dPost({ t: 'edt-duel-end', i: duel.order.indexOf(pid), lost: 1 }); } return { ms: Math.round(Math.max(SF.rtt(), now - seen)), g: gone || duel.ended[pid] ? (gone ? 1 : 0) : 0 }; });
    dPost({ t: 'edt-duel-net', q });
    if (!duel.started && duel.rdyMe && now - duel.rdyAt > 15000) { if (SF.isHost()) SF.startRace(duel.n); duelStartFrame(); }
  }
  if (m.cerca && SF.isHost() && !duel.racing && (state === 'ready' || state === 'ended') && SF.allEnded(m)) {
    if (ps.length >= 2) { duel.autoT ||= now; if (ps.length >= SF.MAX || now - duel.autoT > (seraNow() ? 45000 : 20000)) { duel.autoT = 0; duelPress(); } }
    else if (seraNow() && ps.length === 1 && !duel.n) { duel.soloT ||= now; if (now - duel.soloT > 45000) { duel.soloT = 0; seraSolo(); return; } }   // v192 · da solo alla sfida della sera: dopo 45 s si corre contro i piloti EDT
    if (ps.length >= 2) duel.soloT = 0; else if (!seraNow()) duel.autoT = 0;
    if (ps.length < 2) duel.autoT = 0;
    const el = $('duelauto'); if (el) el.textContent = ps.length >= 2 ? 'Si parte da soli tra ' + Math.max(0, Math.ceil((seraNow() ? 45 : 20) - (now - duel.autoT) / 1000)) + ' s (o appena siete in 4).' : seraNow() && !duel.n ? 'Cerco altri piloti… se tra ' + Math.max(0, Math.ceil(45 - (now - (duel.soloT || now)) / 1000)) + ' s non arriva nessuno corri contro i piloti EDT.' : 'Cerco altri piloti…';
  }
}, 1000);
function duelGo(m, seed, n, others) {
  if (!duel) duelNew();
  if (!P.MODES[m] || NEXT_PISTA[m] === undefined) { toast('⚔️ QUEL PERCORSO NON SI PUÒ FARE QUI', 'red'); return; }
  mode = m; profile.mode = m; P.save();
  Object.assign(duel, { racing: true, seed: seed >>> 0, n, order: others.slice(0, SF.MAX - 1), started: 0, rdyMe: 0, rdyAt: 0, ended: {}, lastK: {}, goneSent: {}, me: null, raceAt: performance.now() });
  duel.opp.n = duel.order.map(p => dName(p)).join(', ') || 'AVVERSARIO';
  duel.sera = seraNow() ? n : 0; seraBot = false;   // v192
  start();
}
function seraSolo() {
  SF.leave(); duelNew(); seraBot = true;
  if (NEXT_PISTA[mode] === undefined || P.MODES[mode]?.school || ['f', 'p', 's'].includes(NEXT_PISTA[mode])) { mode = 1; profile.mode = 1; P.save(); }
  toast('⚔️ NESSUNO ONLINE: CORRI CONTRO I PILOTI EDT', 'gold'); start();
}
function duelPress() { const sel = $('duelmode'), m = sel ? +sel.value : (NEXT_PISTA[mode] !== undefined ? mode : 1), seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0; const ps = SF.players(); if (ps.length < 2) return; const n = SF.go(m, seed); duelGo(m, seed, n, ps.filter(p => p !== SF.me)); }
function duelStartFrame() { if (!duel || duel.started) return; duel.started = 1; duel.raceAt = performance.now(); dPost({ t: 'edt-duel-start' }); }
addEventListener('message', e => {
  if (e.origin !== location.origin || !duel?.racing || state !== 'next') return; const d = e.data || {};
  if (d.t === 'edt-duel-me') SF.pos({ s: d.s, d: d.d, v: d.v, l: d.l }, duel.n);
  else if (d.t === 'edt-next-ready') { duel.rdyMe = 1; duel.rdyAt = performance.now(); SF.ready(duel.n); }
});
function duelWinner(a, b) {   // +1 vince a, -1 vince b
  const md = P.MODES[mode];
  if (md.leap) return a.j === b.j ? 0 : a.j > b.j ? 1 : -1;
  if (md.ice) return a.s === b.s ? 0 : a.s > b.s ? 1 : -1;
  if (a.w && b.w) return a.tm === b.tm ? 0 : a.tm < b.tm ? 1 : -1;
  if (a.w !== b.w) return a.w ? 1 : -1;
  if (Math.abs(a.c - b.c) > .05) return a.c > b.c ? 1 : -1;
  return a.s === b.s ? 0 : a.s > b.s ? 1 : -1;
}
function duelBoard() {   // classifica dell'ultima gara: chi e' arrivato, in ordine, e chi e' ancora in pista
  const m = SF.state(), n = duel?.n || 0, e = m.e || {}, md = P.MODES[mode];
  const who = [...new Set([SF.me, ...(duel?.order || [])])];
  const done = who.filter(p => e[p]?.n === n).map(p => ({ p, r: e[p] })), wait = who.filter(p => e[p]?.n !== n);
  done.sort((a, b) => -duelWinner(a.r, b.r));
  const val = x => md.leap ? (x.j ? C.fmtJump(x.j) : 'salto nullo') : md.ice ? (x.s | 0).toLocaleString('it-IT') + ' pt' : x.w ? (+x.tm).toFixed(1).replace('.', ',') + ' s' : 'fuori gara (' + Math.round((+x.c || 0) / GAME_LENGTH * 100) + '%)';
  return { done, wait, val, all: !wait.length };
}
function drawDuelResult() {
  const box = $('duelres'); if (!box || !duel || !duel.n) return;
  const { done, wait, val, all } = duelBoard(), now = performance.now();
  if (!done.some(d => d.p === SF.me)) { box.innerHTML = ''; return; }
  const my = done.findIndex(d => d.p === SF.me) + 1, gone = p => duel.goneSent[p];
  const head = !all ? '⚔️ SFIDA IN CORSO…' : my === 1 ? '⚔️ HAI VINTO LA SFIDA!' : '⚔️ SEI ARRIVATO ' + my + '°';
  const canAgain = SF.isHost() && (all || now - duel.raceAt > 90000);
  box.innerHTML = `<div class="dhead ${all ? (my === 1 ? 'win' : 'lose') : ''}">${head}</div>
    <ol class="duellist">${done.map((d, i) => `<li class="${d.p === SF.me ? 'me' : ''}"><span class="pos">${i + 1}</span><b>${d.p === SF.me ? 'TU' : dName(d.p).toUpperCase()}</b><i>${val(d.r)}</i></li>`).join('')}${wait.map(p => `<li class="wait"><span class="pos">…</span><b>${dName(p).toUpperCase()}</b><i>${gone(p) ? 'scollegato' : 'in pista'}</i></li>`).join('')}</ol>
    <button class="primary" type="button" id="duelagain">${canAgain ? '⚔️ RIVINCITA' : '⚔️ TORNA ALLA SFIDA'}</button>`;
  if (all && my === 1 && !duel.fanf) { duel.fanf = duel.n; A.sfx.fanfare?.(); if (duel.sera === duel.n && done.length >= 2) seraWin(); }
  $('duelagain').onclick = () => { if (canAgain) { duelPress(); } else renderDuel(); };
}
function renderDuel() {
  if (state === 'playing' || state === 'countdown' || state === 'next') return;
  if (state !== 'ended') state = 'ready';
  setMenu(true); $('overlay').classList.remove('hidden');
  if (!duel) duelNew();
  const m = SF.state(), on = SF.inRoom(), ps = SF.players(m), hostId = SF.host(m), amHost = on && hostId === SF.me;
  duel.sig = JSON.stringify([ps.map(p => [p, dName(p, m), m.p?.[p]?.r]), m.go?.n, hostId, Object.keys(m.e || {}).length, duel.status]);
  const shareURL = publicGameURL + '?sfida=' + SF.id();
  const modes = P.SHOWN().filter(md => P.isUnlocked(md) && NEXT_PISTA[md.id] !== undefined && !['f', 'p', 's'].includes(NEXT_PISTA[md.id]) && !P.MODES[md.id]?.school);
  const slot = pid => { const p = m.p?.[pid] || {}; return `<span class="dslot">${pid === SF.me ? avatarHTML(profile.rider) : entryAv({ r: p.r || '' })}<b>${pid === SF.me ? 'TU' : dName(pid, m).toUpperCase()}</b>${pid === hostId ? '<em>👑</em>' : ''}</span>`; };
  const slots = ps.map(slot).join('') + Array.from({ length: Math.max(0, SF.MAX - ps.length) }, () => '<span class="dslot free"><i>＋</i><b>POSTO LIBERO</b></span>').join('');
  const msg = '⚔️ Ti sfido a Giro Easy dal vivo! Apri il link e si parte (fino a 4 piloti): ' + shareURL;
  $('card').innerHTML = `<div id="duelcard" class="duelcard"><div class="eyebrow">ENDURO DRINKING TEAM · DAL VIVO</div>
    <h1>SFIDA<br><em>DAL VIVO.</em></h1>
    ${on ? `<div class="duelslots">${slots}</div>
      ${duel.n ? '<div class="duelres" id="duelres"></div>' : ''}
      ${amHost ? `<label class="duelpick">PERCORSO <select id="duelmode">${modes.map(md => `<option value="${md.id}" ${md.id === mode ? 'selected' : ''}>PS${psOf(md)} · ${md.name}</option>`).join('')}</select></label>
        <button class="primary big" id="duelgo" type="button" ${ps.length < 2 ? 'disabled' : ''}><span>${ps.length < 2 ? 'ASPETTO GLI ALTRI…' : 'PARTIAMO!'}</span>${icon('chevrons')}</button>`
      : `<p class="duelwait">Aspetta che <b>${dName(hostId, m).toUpperCase()}</b> faccia partire la gara: il percorso lo sceglie lui.</p>`}
      ${m.cerca ? '<p class="duelwait" id="duelauto">Cerco altri piloti…</p>' : ''}
      ${ps.length < SF.MAX ? `<div class="grow"><a class="secondary" id="duelwa" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WHATSAPP</a><button class="secondary" id="duelshare" type="button">📤 ${navigator.share ? 'CONDIVIDI' : 'COPIA'} IL LINK</button></div>` : ''}
      <p class="tip">Partite insieme dopo il 3-2-1. Vince chi arriva prima al rifugio (al ghiaccio chi fa più punti derapata). In gara le tacche in alto dicono com'è il collegamento con ognuno.</p>`
    : `<button class="primary big" id="duelfind" type="button"><span>🔎 CERCA AVVERSARIO</span>${icon('chevrons')}</button>
      <button class="secondary big" id="duelhost" type="button">🥊 SFIDA GLI AMICI</button>
      <p class="duelstat" id="duelstat">${duel.status === 'err' ? duel.err : duel.status === 'busy' ? 'Un attimo…' : ''}</p>
      <p class="tip">Fino a 4 piloti nella stessa gara. Basta internet, va anche in 4G/5G.</p>`}
    <div class="serabox" id="serabox"></div>
    <div class="actions"><button class="secondary" id="duelback" type="button">⬅ MENU</button>${on ? '<button class="linkbtn" id="duelquit" type="button">esci dalla sfida</button>' : ''}</div></div>`;
  iconizeEl($('card'));
  if ($('duelres')) drawDuelResult();
  drawSeraBoard();
  $('duelback').onclick = renderReady;
  if ($('duelquit')) $('duelquit').onclick = () => { SF.leave(); duelNew(); renderDuel(); };
  const busy = async fn => { duel.status = 'busy'; renderDuel(); try { await fn(); duel.status = ''; } catch (e) { duel.status = 'err'; duel.err = String(e?.message) === 'piena' ? 'Questa sfida è piena (massimo 4 piloti).' : String(e?.message) === 'sparita' || String(e?.message) === 'scaduta' ? 'Questa sfida non c’è più: chiedi all’amico di mandarne un’altra.' : 'Niente rete: per la sfida dal vivo serve internet. Riprova.'; } renderDuel(); };
  if ($('duelfind')) $('duelfind').onclick = () => { A.sfx.click(); busy(() => SF.search(duelInfo())); };
  if ($('duelhost')) $('duelhost').onclick = () => { A.sfx.click(); busy(() => SF.create(duelInfo(), false)); };
  if ($('duelshare')) $('duelshare').onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'Sfida Giro Easy', text: msg }); else { await navigator.clipboard.writeText(msg); toast('LINK COPIATO', 'green'); } } catch {} };
  if ($('duelgo')) $('duelgo').onclick = () => { A.sfx.click(); duelPress(); };
}
// link d'invito: ?sfida=<id> apre la sfida e ci entra da solo
{ const q = new URLSearchParams(location.search).get('sfida'); if (q && /^[a-z0-9]{6,12}$/.test(q)) { setTimeout(() => { duelNew(); duel.status = 'busy'; renderDuel(); SF.join(q, duelInfo()).then(() => { duel.status = ''; renderDuel(); }).catch(e => { duel.status = 'err'; duel.err = String(e?.message) === 'piena' ? 'Questa sfida è piena (massimo 4 piloti).' : 'Questa sfida non c’è più o non c’è rete: chiedi all’amico di mandarne un’altra.'; renderDuel(); }); try { history.replaceState(null, '', location.pathname); } catch {} }, 1200); } }

// ---------- Condivisione ----------
// Su un hosting proprio è l'indirizzo della pagina; nella versione link Claude lo imposta index.html.
const publicGameURL = window.EDT_PUBLIC_URL || new URL('./', window.location.href).href;
function status(t) { $('sharestatus').textContent = t; }
async function shareText(text, url = publicGameURL) {
  $('sharefallback').hidden = true;
  if (navigator.share && !window.EDT_TEXT_SHARE) {
    try { await navigator.share({ title: 'Tranquilli, è un Giro Easy!', text, url }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text + ' ' + url); status(C.isEdt() ? 'Link e messaggio copiati: incollali nel gruppo.' : 'Link e messaggio copiati: incollali su WhatsApp o dove vuoi.'); return; }
  } catch {}
  const out = $('sharefallback'); out.hidden = false; out.value = text + ' ' + url; out.focus(); out.select();
  status(C.isEdt() ? 'Copia questo messaggio e incollalo nel gruppo.' : 'Copia questo messaggio e mandalo a chi vuoi.');
}
$('sharelink').onclick = $('sharelink2').onclick = () => shareText(C.isEdt() ? 'Tranquilli, è un giro easy! Scegli il tuo pilota EDT e prova ad arrivare al rifugio. Vai Ciccio!' : 'Tranquilli, è un Giro Easy! Il gioco di enduro gratis dal telefono: crea il tuo pilota, salta i tronchi e arriva al rifugio prima del tempo. Vediamo se mi batti!');
// v108.6 · per chi non è dell'EDT il tasto dice solo CONDIVIDI (non c'è un "gruppo")
function syncShare() {
  const edt = C.isEdt();
  $('sharelink').innerHTML = icon('share') + `<span>${edt ? 'CONDIVIDI NEL GRUPPO' : 'CONDIVIDI'}</span>`;
  const r = document.querySelector('.recruit'); if (r) { r.querySelector('b').textContent = edt ? 'Porta dentro il gruppo' : 'Sfida i tuoi amici'; r.querySelector('span').textContent = edt ? 'Più siete, più la classifica brucia.' : 'Mandagli il gioco e vediamo chi arriva prima al rifugio.'; $('sharelink2').textContent = edt ? 'CONDIVIDI NEL GRUPPO' : 'CONDIVIDI IL GIOCO'; }
}

function loadImage(src) {
  return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
// Crea l'immagine del punteggio da mandare nel gruppo.
// v78 · cartolina del risultato: locandina del percorso, foto del pilota, risultato grande, posizioni (gara, gruppo, coppa) e link
function cardFacts(win, res) {
  const md = P.MODES[mode], f = [];
  if (run.position && !leap) f.push([`${run.position}°`, ice ? `SU ${rivals.length + 1} NELLE DERAPATE` : `SU ${rivals.length + 1} IN GARA`]);
  const d = lastGroupRun?.sent, nick = C.getNick();
  if (d && nick) {
    const gp = C.positionOf(d, md.id, nick); if (gp) f.push([`${gp}°`, C.isEdt() ? 'NEL GRUPPO' : 'IN CLASSIFICA']);
    const me = cupMine(d.week, nick); if (me) f.push([`${me.pos}°`, 'COPPA SETTIMANA']);
  }
  if (res.isRecord) f.push(['★', 'NUOVO RECORD']);
  if (f.length < 3) f.push([String(run.caps), 'BIRRE']);
  if (f.length < 3) f.push([String(run.jumps), 'SALTI']);
  return f.slice(0, 3);
}
async function scoreCanvas(win, res) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), md = P.MODES[mode];
  try { await document.fonts?.load('80px Anton'); } catch {}
  const F = n => n + 'px Anton, Impact, sans-serif', B = n => `800 ${n}px "Barlow Condensed", Arial Narrow, Arial, sans-serif`;
  x.fillStyle = '#12110f'; x.fillRect(0, 0, W, H);
  // locandina del percorso in alto, sfumata nel fondo
  const art = await loadImage(trackArtOf(md));
  if (art) { const ah = 820, sc = Math.max(W / art.width, ah / art.height), w = art.width * sc, h = art.height * sc; x.drawImage(art, (W - w) / 2, (ah - h) * .35, w, h); }
  let g = x.createLinearGradient(0, 380, 0, 860); g.addColorStop(0, '#12110f00'); g.addColorStop(1, '#12110f'); x.fillStyle = g; x.fillRect(0, 380, W, 480);
  g = x.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, '#000a'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, W, 200);
  // logo e prova speciale
  const logo = await loadImage('edt-logo.png');
  if (logo) { const w = 250, h = w * logo.height / logo.width; x.fillStyle = '#fff'; roundRect(x, 36, 36, w + 24, h + 24, 18); x.fill(); x.drawImage(logo, 48, 48, w, h); }
  x.textAlign = 'right'; x.fillStyle = '#ffcf16'; x.font = B(38); x.fillText(`PS${psOf(md)} · ${md.limit} s`, W - 44, 80);
  x.fillStyle = '#fff'; x.font = F(56); x.fillText((md.id === 3 ? 'SFIDA DEL ' + P.todayLabel() : md.name).toUpperCase(), W - 44, 146);
  // pilota
  const cy = 760, cx = 190, R = 118;
  const photo = photoURL(profile.rider) ? await loadImage(photoURL(profile.rider)) : null;
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.closePath(); x.fillStyle = '#3a312a'; x.fill(); x.clip();
  if (photo) x.drawImage(photo, cx - R, cy - R, R * 2, R * 2);
  else { x.fillStyle = '#ffcf16'; x.font = F(100); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(profile.rider.replace('Il ', '').slice(0, 2).toUpperCase(), cx, cy + 6); x.textBaseline = 'alphabetic'; }
  x.restore(); x.lineWidth = 10; x.strokeStyle = '#ffcf16'; x.beginPath(); x.arc(cx, cy, R + 4, 0, Math.PI * 2); x.stroke();
  x.textAlign = 'left'; x.fillStyle = '#fff3de'; x.font = F(70); x.fillText(profile.rider.toUpperCase(), cx + R + 36, cy - 6);
  const nick = C.getNick(); x.fillStyle = '#b9ad98'; x.font = B(34); x.fillText((nick && nick.toLowerCase() !== profile.rider.toLowerCase() ? nick + ' · ' : '') + (SKILLS[profile.rider]?.name || 'Enduro Drinking Team'), cx + R + 38, cy + 44);
  if (!leap && !ice) {   // v122 · cadute sulla cartolina: lo sfottò fa condividere
    const ft = run.hits ? run.hits + (run.hits > 1 ? ' CADUTE' : ' CADUTA') : 'ZERO CADUTE'; x.font = F(44); const tw = x.measureText(ft).width + 56;
    x.save(); x.translate(W - 44 - tw / 2, 590); x.rotate(.06); x.fillStyle = run.hits ? '#e3301c' : '#2f9e44'; roundRect(x, -tw / 2, -40, tw, 80, 14); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(ft, 0, 17); x.restore(); x.textAlign = 'left';
  }
  // risultato grande sulla fascia gialla
  const head = leap ? (win ? leapBest.toFixed(1).replace('.', ',') + ' M' : 'SALTO NULLO') : ice ? Math.round(driftScore).toLocaleString('it-IT') : win ? elapsed.toFixed(1).replace('.', ',') + ' s' : Math.floor(course / GAME_LENGTH * 100) + '%';
  const sub = leap ? (win ? 'SALTO ATTERRATO IN PIEDI' : 'DI MUSO O SUI PIETRONI') : ice ? 'PUNTI DERAPATA' : win ? 'ARRIVATO AL RIFUGIO' : gev && gevPresa ? 'FERMATO DALLE GEV' : 'DEL PERCORSO, POI È FINITA';
  const by = 1000;
  x.save(); x.translate(W / 2, by); x.rotate(-.045); x.fillStyle = '#ffcf16'; x.fillRect(-W, -112, W * 2, 224); x.fillStyle = '#e3301c'; x.fillRect(-W, 112, W * 2, 18);
  x.textAlign = 'center'; x.fillStyle = '#1b1712'; x.font = F(head.length > 8 ? 130 : 168); x.fillText(head, 0, 50);
  x.font = B(34); x.fillText(sub + ' · ' + score.toLocaleString('it-IT') + ' PUNTI EDT', 0, 96);
  x.restore();
  // tre caselle: posizione in gara, nel gruppo, coppa (o birre e salti)
  const facts = cardFacts(win, res), bw = 300, gap = 30, x0 = (W - (bw * 3 + gap * 2)) / 2;
  facts.forEach(([v, l], i) => { const bx = x0 + i * (bw + gap); x.fillStyle = '#ffffff14'; roundRect(x, bx, 1160, bw, 96, 14); x.fill(); x.textAlign = 'center'; x.fillStyle = '#ffcf16'; x.font = F(50); x.fillText(v, bx + bw / 2, 1214); x.fillStyle = '#d9cdb8'; x.font = B(24); x.fillText(l, bx + bw / 2, 1244); });
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = F(46); x.fillText(win ? 'CHI MI BATTE?' : 'DOPO MIGLIORA…', W / 2, 1306);
  x.fillStyle = '#9f9686'; x.font = B(26); x.fillText(publicGameURL.replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, 1338);
  return c;
}
// v109.2 · cartolina in due formati: quadrata-alta per WhatsApp/post (1080×1350) e verticale per le storie (1080×1920)
async function scoreCard(win, res, fmt = 'post') {
  const card = await scoreCanvas(win, res);
  if (fmt !== 'story') return new Promise(r => card.toBlob(r, 'image/png'));
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), md = P.MODES[mode];
  const F = n => n + 'px Anton, Impact, sans-serif', B = n => `800 ${n}px "Barlow Condensed", Arial Narrow, Arial, sans-serif`;
  x.fillStyle = '#12110f'; x.fillRect(0, 0, W, H);
  const art = await loadImage(trackArtOf(md));   // sfondo: la locandina del percorso, scura e sfocata
  if (art) { x.save(); x.filter = 'blur(18px) brightness(.45)'; const sc = Math.max(W / art.width, H / art.height) * 1.1, w = art.width * sc, h = art.height * sc; x.drawImage(art, (W - w) / 2, (H - h) / 2, w, h); x.restore(); }
  x.textAlign = 'center';
  x.save(); x.translate(W / 2, 175); x.rotate(-.035); x.fillStyle = '#ffcf16'; x.fillRect(-W, -86, W * 2, 172);
  x.fillStyle = '#1b1712'; x.font = F(92); x.fillText('TRANQUILLI,', 0, -6); x.font = F(62); x.fillText('È UN GIRO EASY!', 0, 62); x.restore();
  const cw = 900, ch = cw * 1350 / 1080, cx = (W - cw) / 2, cy = 330;
  x.save(); x.shadowColor = '#000c'; x.shadowBlur = 40; x.shadowOffsetY = 16; roundRect(x, cx, cy, cw, ch, 26); x.fillStyle = '#12110f'; x.fill(); x.restore();
  x.save(); roundRect(x, cx, cy, cw, ch, 26); x.clip(); x.drawImage(card, cx, cy, cw, ch); x.restore();
  x.fillStyle = '#fff'; x.font = F(76); x.fillText('BATTIMI, SE CI RIESCI', W / 2, 1585);
  x.fillStyle = '#ffcf16'; x.font = B(44); x.fillText('GIOCA GRATIS DAL TELEFONO', W / 2, 1650);
  x.fillStyle = '#fff3de'; x.font = B(40); x.fillText(publicGameURL.replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, 1712);
  x.fillStyle = '#b9ad98'; x.font = B(30); x.fillText('il gioco di enduro dell’Enduro Drinking Team', W / 2, 1790);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
// anteprima della cartolina nella schermata del risultato
let cardCtx = null, cardURL = '';
async function refreshCardPreview() {
  if (!cardCtx || !$('cardprev')) return;
  try {
    const blob = await scoreCard(cardCtx.win, cardCtx.res); if (!blob || !$('cardprev')) return;
    const old = cardURL; cardURL = URL.createObjectURL(blob);
    const img = $('cardprev').querySelector('img'); if (img) img.src = cardURL;
    if (old) setTimeout(() => URL.revokeObjectURL(old), 3000);
  } catch {}
}
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

// v109.2 · il link condiviso col risultato è sempre la sfida al tuo fantasma, quando il percorso lo permette
function challengeURL() { const nick = C.getNick() || profile.rider; return publicGameURL + (ghostable(mode) ? '?fantasma=' + encodeURIComponent(nick) + '&p=' + mode + '&da=amici' : '?da=amici'); }
async function shareScore(win, res, fmt = 'post') {
  const md = P.MODES[mode];
  const what = leap && win ? `ha saltato ${leapBest.toFixed(1).replace('.', ',')} metri` : win && !ice ? `è arrivato al rifugio in ${elapsed.toFixed(1).replace('.', ',')} s (${score.toLocaleString('it-IT')} punti)` : `ha fatto ${score.toLocaleString('it-IT')} punti`;
  const text = `${profile.rider} ${what} a Giro Easy EDT (${md.id === 3 ? 'Sfida del ' + P.todayLabel() : md.name})${res.isRecord ? ' — NUOVO RECORD' : ''}. Chi mi batte?`;
  if (window.EDT_TEXT_SHARE) { await shareText(text, challengeURL()); return; }
  try {
    const blob = await scoreCard(win, res, fmt);
    const file = blob && new File([blob], fmt === 'story' ? 'giro-easy-storia.png' : 'giro-easy-edt.png', { type: 'image/png' });
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Tranquilli, è un Giro Easy!', text: text + ' ' + challengeURL() });
      return;
    }
    if (blob) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'giro-easy-edt.png';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  } catch (e) { if (e.name === 'AbortError') return; }
  await shareText(text, challengeURL());
  status(fmt === 'story' ? 'Storia salvata: pubblicala su Instagram, TikTok o nello stato di WhatsApp.' : (C.isEdt() ? 'Immagine del punteggio salvata: allegala nel gruppo insieme al messaggio.' : 'Immagine del punteggio salvata: mandala su WhatsApp insieme al messaggio.'));
}

// ---------- Avvio ----------
P.ensureMissions();
iconizeEl(document.querySelector('.howpanel'));
// ---------- App installabile (Android, PC, iPhone) e funzionamento offline ----------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !window.EDT_PUBLIC_URL) {
  const hadSW = !!navigator.serviceWorker.controller;
  // v107.2 · alla prima visita il gioco offline si prepara dopo, così non ruba rete al caricamento della prima partita
  const reg = () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  if (hadSW) reg(); else setTimeout(reg, 90000);   // v116 · prima visita: il gioco offline si prepara dopo il primo giro, non durante
  // v39 · quando arriva una versione nuova del gioco, la pagina si ricarica da sola (solo se non stai correndo).
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadSW || reloaded) return;
    const go = () => { if (reloaded) return; if (state === 'ready' || state === 'ended') { reloaded = true; location.reload(); } else setTimeout(go, 2000); };
    go();
  });
}
// v116 · aggiornamenti sicuri: se il gioco resta aperto (scheda in sottofondo, app sulla home) controlla da solo se c'è una
// versione nuova quando torni al gioco e ogni 10 minuti nel menu; se c'è e non stai correndo, si ricarica da solo.
if (location.protocol === 'https:' && !window.EDT_PUBLIC_URL) {
  const mine = (import.meta.url.match(/[?&]v=([0-9a-z]+)/) || [])[1] || '';
  let lastCheck = 0, updating = false;   // v146 · controlla subito all'apertura (prima solo dopo un minuto)
  const checkUpdate = () => {
    if (!mine || updating || Date.now() - lastCheck < 20000) return; lastCheck = Date.now();
    fetch('./index.html?u=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(html => {
      const live = (html.match(/game\.js\?v=([0-9a-z]+)/) || [])[1];
      if (!live || live === mine) return;
      const go = () => { if (state === 'ready') {
        // v146 · niente giri a vuoto: al massimo 2 ricariche ogni 10 minuti; l'indirizzo cambia così nessuna cache ridà la versione vecchia
        let n = []; try { n = JSON.parse(sessionStorage.getItem('edt-upd') || '[]').filter(t => Date.now() - t < 600000); } catch {}
        if (n.length >= 2) return; n.push(Date.now()); try { sessionStorage.setItem('edt-upd', JSON.stringify(n)); } catch {}
        updating = true; toast('NUOVA VERSIONE DEL GIOCO: AGGIORNO…', 'gold');
        const u = new URL(location.href); u.searchParams.set('u', live); setTimeout(() => location.replace(u.toString()), 900); } else setTimeout(go, 3000); };   // v125.3 · si aggiorna nel menu, non sulla scheda del risultato
      go();
    }).catch(() => {});
  };
  window.__edtCheckUpdate = checkUpdate;
  setTimeout(checkUpdate, 2500);   // v146 · appena aperto: se il telefono ha tenuto una versione vecchia, si aggiorna subito nel menu
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  setInterval(() => { if (!document.hidden && (state === 'ready' || state === 'ended')) checkUpdate(); }, 120000);   // v125.3 · ogni 2 minuti (prima 10)
}
// v190 · aperto dentro WhatsApp / Instagram / Facebook (browser interno): niente schermo intero, niente aggiornamenti offline, a volte niente suono.
// Una striscia in alto invita ad aprirlo in Chrome (su Android con un tocco) o in Safari; si chiude con la X e non torna per 3 giorni.
{ const ua = navigator.userAgent || '', inApp = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|TikTok|musical_ly/i.test(ua) && !/EDTGiroEasyApp/.test(ua);
  let hid = 0; try { hid = +localStorage.getItem('edt-inapp-x') || 0; } catch {}
  if (inApp && Date.now() - hid > 3 * 864e5 && !window.matchMedia('(display-mode: standalone)').matches) setTimeout(() => {
    const andr = /Android/i.test(ua), u = location.href.replace(/^https?:\/\//, ''), b = document.createElement('div'); b.className = 'inappbar';
    b.innerHTML = `<span>📲 Si gioca meglio nel browser: schermo intero, suono e aggiornamenti.</span>${andr ? `<a href="intent://${u}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(location.href)};end">APRI IN CHROME</a>` : '<b>Tocca ··· e scegli «Apri in Safari»</b>'}<button type="button" aria-label="Chiudi">✕</button>`;
    b.querySelector('button').onclick = () => { b.remove(); try { localStorage.setItem('edt-inapp-x', String(Date.now())); } catch {} };
    document.body.appendChild(b); }, 1500); }
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
window.addEventListener('appinstalled', () => { installEvt = null; $('installapp').hidden = true; closeInstallHelp(); });
const standalone = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
const isIOS = IOS;
const isAndroid = /Android/i.test(navigator.userAgent);
// Il pulsante c'è sempre sul sito (non nella versione link Claude, dove installare non è possibile).
$('installapp').hidden = standalone || !!window.EDT_PUBLIC_URL;
$('installapp').innerHTML = icon('download') + '<span>INSTALLA</span>';   // v112 · icona "scarica" (la puntina sembrava una posizione)
function closeInstallHelp() { $('installhelp')?.remove(); }
function installHelp() {
  closeInstallHelp();
  const steps = isIOS
    ? ['Apri questa pagina con <b>Safari</b>.', 'Tocca il pulsante <b>Condividi</b> (il quadrato con la freccia in su).', 'Scorri e scegli <b>Aggiungi alla schermata Home</b>, poi <b>Aggiungi</b>.']
    : isAndroid
      ? ['Apri questa pagina con <b>Chrome</b>.', 'Tocca il menu <b>⋮</b> in alto a destra.', 'Scegli <b>Aggiungi a schermata Home</b> → <b>Installa</b> (o <b>Crea scorciatoia</b>) e conferma.', 'Se la notifica resta ferma su <b>«Installazione in corso…»</b>, chiudila e scegli <b>Crea scorciatoia</b>: funziona uguale.']
      : ['Usa <b>Chrome</b> o <b>Edge</b>.', 'Clicca l\'icona <b>Installa</b> a destra nella barra degli indirizzi (un monitor con la freccia), oppure menu <b>⋮</b> → <b>Trasmetti, salva e condividi</b> → <b>Installa pagina come app</b>.', 'Conferma con <b>Installa</b>.'];
  const el = document.createElement('div');
  el.id = 'installhelp'; el.className = 'installhelp';
  el.innerHTML = `<div class="ihcard"><div class="eyebrow"><span class="ebar"></span>GIRO EASY COME UN'APP</div><h3>Installa il gioco</h3><ol>${steps.map(x => '<li>' + x + '</li>').join('')}</ol><p>Dopo lo trovi tra le app e si apre a schermo intero. Non serve installare per giocare: premi <b>ACCENDI LA MOTO</b> e il gioco va da solo a tutto schermo.</p><button class="primary" type="button" id="ihclose"><span>HO CAPITO</span></button></div>`;
  topLayer().appendChild(el);
  el.onclick = e => { if (e.target === el) closeInstallHelp(); };
  $('ihclose').onclick = closeInstallHelp;
}
// v161 · quando l'app sarà pubblica sul Play Store basta scrivere qui il suo indirizzo: su Android INSTALLA porta lì
const PLAY_URL = '';   // es. 'https://play.google.com/store/apps/details?id=it.endurodrinkingteam.giroeasy'
const playStore = () => !!PLAY_URL && /Android/i.test(navigator.userAgent) && !standalone && !N.inApp();
$('installapp').onclick = async () => {
  if (playStore()) { location.href = PLAY_URL + '&referrer=utm_source%3Dgioco'; return; }
  if (installEvt) {
    try { installEvt.prompt(); const r = await installEvt.userChoice; installEvt = null; if (r?.outcome === 'accepted') { $('installapp').hidden = true; return; } }
    catch { installEvt = null; }
  }
  installHelp();
};
syncSound(); $('fullscreen').innerHTML = icon('expand'); $('ovfull').innerHTML = icon('expand'); $('pause').innerHTML = icon('pause');
syncShare();
renderSide();
try { if (!localStorage.getItem('edt-dev')) C.hit('new', String(GAME_VERSION)); } catch {}
C.hit('open', String(GAME_VERSION));   // v108.6 · contatore giocatori
let firstVisit = false; try { firstVisit = !C.isEdt() && !localStorage.getItem('edt-welcome') && !(P.profile.totals?.runs > 0); } catch {}
if (firstVisit) renderWelcome(); else renderReady();
// v151 · prima la home a schermo (e la misura di quanto ci ha messo), poi il 3D
requestAnimationFrame(() => setTimeout(() => {
  C.hit('home', String(GAME_VERSION), Math.round(performance.now()));
  // v157 · protezione avvio: se l'avvio precedente di questa versione non è arrivato in fondo (telefono bloccato sulla grafica),
  // questa volta si parte senza gli effetti grafici nuovi
  window.__edtVer = GAME_VERSION;
  try { if (localStorage.getItem('edt-boot') === 'pending:' + GAME_VERSION) localStorage.setItem('edt-safefx', String(GAME_VERSION)); } catch {}
  // v158 · un ricaricamento voluto (aggiornamento automatico, ripristino grafica) non è un avvio bloccato: niente modalità sicura per sbaglio
  addEventListener('beforeunload', () => { try { if ((localStorage.getItem('edt-boot') || '').startsWith('pending')) localStorage.setItem('edt-boot', 'ok'); } catch {} });
  setTimeout(() => N.refresh(C.pushReg), 8000);   // v154 · il token delle notifiche può cambiare: lo rinnoviamo una volta al giorno
  setTimeout(warmRace, 1200);
  setTimeout(seraKingCheck, 5000);   // v198   // v190 · scarico in sottofondo i file della pista, cosi' ACCENDI LA MOTO parte subito
  { const pv = $('bikepreview'); if (pv && 'IntersectionObserver' in window) new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) worldGo(); }).observe(pv); }   // garage aperto: la moto 3D serve subito
}, 0));
let warmed = false, warmAC = null;
async function warmRace() {   // v190 · i file della guida nuova (three, gioco, moto, pilota) finiscono nella memoria del telefono mentre guardi il menu
  if (warmed) return; warmed = true; { const c = navigator.connection; if (c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ''))) return; }   // v200 · con «risparmio dati» o rete lenta non si scaricano 6 MB in anticipo: si scarica al via
  warmAC = new AbortController();
  const get = u => warmAC.signal.aborted ? Promise.resolve('') : fetch(u, { priority: 'low', signal: warmAC.signal }).then(r => r.ok ? r.text() : '').catch(() => '');
  try {
    const html = await get('next/index.html'), gv = (html.match(/gioco\.js\?v=\d+/) || [])[0]; if (!gv) return;
    const g = await get('next/' + gv), deps = [...new Set([...g.matchAll(/from\s*['"](\.{1,2}\/[^'"]+)['"]/g)].map(m => new URL(m[1], location.href.replace(/[^/]*$/, '') + 'next/').href))];
    for (const u of deps) { const t = await get(u); for (const m of t.matchAll(/from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) await get(new URL(m[1], u).href); }
    for (const u of ['draco/draco_wasm_wrapper.js', 'draco/draco_decoder.wasm', `img/models/bike_${NEXT_BIKE[P.currentBike().id] || 'enduro'}.glb?t=1`, 'img/models/rider_poses.glb?t=1']) await get(u);
  } catch {}
}
let worldGoP = null;
function worldGo() {   // v190 · avvio del 3D del menu e del garage (prima partiva sempre all'apertura)
  if (worldGoP) return worldGoP;
  try { localStorage.setItem('edt-boot', 'pending:' + GAME_VERSION); } catch {}
  return worldGoP = bootWorld().then(() => {
    if (worldError) $('card').innerHTML = '<div class="eyebrow">GRAFICA 3D NON DISPONIBILE</div><h1>APRI NEL<br><em>BROWSER.</em></h1><p>Apri il gioco in Chrome o Safari con la grafica WebGL attiva, poi ricarica la pagina.</p>';
    else { world.resize?.(); requestAnimationFrame(frame); setTimeout(() => { try { localStorage.setItem('edt-boot', 'ok'); } catch {} }, 4000); }
  });
}
window.addEventListener('resize', () => world?.resize());
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (state === 'playing') pause(); toast('Grafica interrotta: ricarica la pagina.'); });
canvas.addEventListener('webglcontextrestored', () => { toast('GRAFICA RIPRISTINATA: RICARICO IL GIOCO…', 'gold'); setTimeout(() => location.reload(), 900); });   // v118 · dopo che Safari ha buttato la grafica le texture tornerebbero nere: si ricarica pulito

// Pannello di diagnosi: apri il link con #debug alla fine.
if (/debug/.test(location.hash)) {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:99;max-width:96vw;background:#000d;color:#7f7;font:11px/1.3 monospace;padding:8px;border:1px solid #7f7;border-radius:6px;pointer-events:none;white-space:pre-wrap';
  document.body.appendChild(box);
  setInterval(() => {
    const d = A.debugInfo(), r = routeAt(course, roadTime * 19.5);
    box.textContent = `AUDIO ${d.state} · suono ${d.enabled ? 'ON' : 'OFF'}\nvoci: ${d.voci}\nextra: ${d.extra}\nstato ${state} · percorso ${course.toFixed(1)} · discesa ${r.down.toFixed(2)} · annunciata ${downAnnounced} · impennata ${wheelie}\n` + d.log.join('\n');
  }, 250);
}

// Aggancio per i test automatici (non usato dal gioco).
window.__edt = { get state() { return state; }, snap() { return drawState(); }, get perfRun() { return perfRun; }, puncture() { puncture(); hud(); }, card(fmt) { return scoreCard(true, { isRecord: true }, fmt); }, get cornerLine() { return cornerLine; }, get rb() { return curBend(); }, get px() { return px; }, get duel() { return duel; }, get ice() { return ice; }, get drift() { return drift; }, get driftScore() { return driftScore; }, get driftPend() { return driftPend; }, get driftChain() { return driftChain; }, get bend() { return bendNow; }, get snowT() { return snowT; }, get throttleSlip() { return throttleSlip; }, setAim(v) { aimPx = v; }, get gasLock() { return gasLock; }, setMode(v) { mode = v; }, audio: A, get rivals() { return rivals; }, get weather() { return weather; }, spawnShortcut, takeShortcut, setWeather(k, v) { weatherPlan = [{ kind: k, from: 0, to: 999 }]; weather[k] = v; }, angelo, get elapsed() { return elapsed; }, get course() { return course; }, get vx() { return vx; }, setCourse(v) { roadTime = v / GAME_LENGTH * courseLength(P.MODES[mode].difficulty); course = v; }, get score() { return score; }, get lives() { return lives; },
  get objects() { return objects; }, get barT() { return barT; }, showPodium, showStats, get leapState() { return leapState; }, get leapBest() { return leapBest; }, get leapDist() { return leapDist; }, get leapPitch() { return leapPitch; }, get canyonLen() { return canyonLen; }, get turbo() { return turbo; }, get dailyRule() { return dailyRule(); }, spawnBar, get grip() { return grip; }, get stalled() { return stalled; }, get flat() { return flat; }, get sandStuck() { return sandStuck; }, get tractOn() { return tractOn; }, get jump() { return jump; }, get px() { return px; }, get run() { return run; }, get lane() { return lane; },
  get wave() { return wave; }, get combo() { return combo; }, get charge() { return charge; }, setElapsed(v) { elapsed = v; }, hop, move, start, pause, finish, boost, update, go, setGas(v) { gas = v; }, startWheelie, stopWheelieInput, get wheelieOn() { return wheelie; }, get ears() { return earsOn(); }, get errors() { return errors; }, setGrappa(v) { grappa = v; }, forceTurbo() { charge = 100; boost(); }, mud, mudClear() { mudFx.clear(); }, erika, get replayN() { return replayBuf.length; }, get runPlan() { return runPlan; }, get forkPath() { return forkPath; }, replay: startReplay, recFake() { pushSnap(drawState(), 1 / 30); }, get highlights() { return highlights.map(h => ({ label: h.label, w: Math.round(h.w), n: h.frames.length })); }, startClip, frames(n, fn, every = 1) { for (let i = 0; i < n; i++) { fn?.(i); update(1 / 60); mudFx.update(1 / 60); if (i % every === every - 1) world.render({ ...drawState(), dt: every / 60 }); } } };

// v96 · i comandi di prova (__edt) esistono solo in locale o con ?dev=1: dal sito pubblico non si possono usare per truccare i giri
{ const DEV = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);   // v112 · niente più ?dev=1 dal sito pubblico
  if (!DEV) { try { delete window.__edt; delete window.__world; } catch {} } }
// v149 · all'apertura: se questo nome non è ancora stato controllato online, si guarda se ci sono progressi migliori (e se è un pilota EDT)
setTimeout(() => { const n = C.getNick(); if (n && cloudOkFor() !== n.toLowerCase()) cloudCheck(n); sendNoName(); }, 7000);


// ================= v2 · INCASTRO DELLA GUIDA NUOVA =================
// Il gioco resta questo. Per i percorsi rifatti la gara si corre nella pista 3D (cartella next/, aperta a tutto schermo con ?embed=1):
// le passiamo pilota, moto, accessori e potenziamenti; a fine gara lei ci rimanda tempo, birre, cadute e posizione e si torna ai risultati veri.
const NEXT_PISTA = { 0: 'g', 1: 'i', 2: 'p', 3: V2_DAILY.p, 15: 'n', 9: 'x', 13: 'a', 14: 'r', 16: 'd', 17: 'c', 18: 'l', 20: 'f', 21: 'v', 22: 's', 4: 'e' , 8: 'o' }, NEXT_LIMIT = { 0: 150, 1: 158, 2: 135, 9: 150, 13: 185, 14: 140, 16: 155, 17: 138, 18: 165, 15: 136, 20: 124, 21: 198, 22: 900, 4: 200 , 8: 205 }; NEXT_LIMIT[3] = P.MODES.find(x => x.id === 3).limit;
function v2Photo(u) { const c = $('canvas'), g = $('game'); if (!c || !g) return; if (u) { c.style.visibility = 'hidden'; g.style.backgroundImage = 'url(' + u + ')'; g.style.backgroundSize = 'cover'; g.style.backgroundPosition = 'center'; } else { c.style.visibility = ''; g.style.backgroundImage = ''; } }
function v2Order(c0, ord) { const free = c0.rivals.slice(), mp = {}; for (const n of ord) if (n !== '__me') { const k = free.findIndex(x => x.toUpperCase() === n); if (k >= 0) mp[n] = free.splice(k, 1)[0]; } for (const n of ord) if (n !== '__me' && !mp[n] && free.length) mp[n] = free.shift(); const out = ord.map(n => n === '__me' ? n : mp[n]).filter(Boolean); for (const n of free) out.push(n); if (!out.includes('__me')) out.push('__me'); return out; }   // v2 · campionato: l'ordine d'arrivo vero della pista 3D
const NEXT_BIKE = { edt250: 'enduro', gp125: 'hard300', trial: 'trial', ts300: 'hard300', mulo450: 'enduro', vintage: 'vintage', boanal: 'adventure', electric: 'electric', dakar: 'dakar', factory: 'dakar', pitbike: 'pitbike', bestia: 'bestia', fakedomi: 'fakedomi', hard300: 'hard300', shadow: 'shadow', analk: 'analk', purcello: 'purcello', domiangelo: 'domiangelo', ktmmiti: 'ktmmiti', xr600: 'xr600', dr350: 'dr350', harleyjohn: 'harleyjohn', vstronz: 'vstronz', rx50: 'rx50' };
let nextRes = null; var nextFrame = null, nextCfg = '';   // var: renderReady le usa prima che questa riga venga eseguita

// v214 · I MOMENTI DEL GIRO: le foto del salto piu' lungo e della caduta piu' veloce scattate nella pista 3D, nei risultati con il tasto per mandarle nel gruppo

function momentiHTML() { if (!v2Momenti.length) return ''; return `<div class="momenti"><div class="momhead">📸 I MOMENTI DEL GIRO</div><div class="momgrid">${v2Momenti.map((m, i) => `<figure>${m.url ? `<video src="${m.url}" poster="${m.img}" autoplay loop muted playsinline></video>` : `<img src="${m.img}" alt="${m.t}">`}<button class="primary momshare" type="button" data-mom="${i}"><span>📲 ${m.url ? 'MANDA IL VIDEO' : 'MANDALA'} NEL GRUPPO</span></button></figure>`).join('')}</div></div>`; }
document.addEventListener('click', async e => { const b = e.target.closest?.('.momshare'); if (!b) return; const m = v2Momenti[+b.dataset.mom]; if (!m) return; A.sfx?.click?.();
  const text = (m.k === 'caduta' ? '💥 ' + m.t + ' su Giro Easy… tranquilli, è un giro easy! ' : '🚀 ' + m.t + ' su Giro Easy! Fai di meglio: ') + publicGameURL;
  let file = null; try { if (m.vid) { const ext = /mp4/.test(m.vid.type) ? 'mp4' : 'webm'; file = new File([m.vid], 'giro-easy-' + m.k + '.' + ext, { type: m.vid.type }); } else { const bl = await (await fetch(m.img)).blob(); file = new File([bl], 'giro-easy-' + m.k + '.jpg', { type: 'image/jpeg' }); } } catch {}
  for (const data of file ? [{ files: [file], text }, { files: [file] }] : []) { if (!navigator.share || !navigator.canShare?.(data)) continue; try { await navigator.share(data); return; } catch (er) { if (er?.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = m.url || m.img; a.download = file ? file.name : 'giro-easy-' + m.k + '.jpg'; document.body.appendChild(a); a.click(); a.remove();
  toast(m.url ? '💾 VIDEO SALVATO: SCEGLI IL GRUPPO E ALLEGALO DALLA GALLERIA' : '💾 FOTO SALVATA: SCEGLI IL GRUPPO E ALLEGALA DALLA GALLERIA', 'green');
  setTimeout(() => { const w = document.createElement('a'); w.href = waLink(text); w.target = '_blank'; w.rel = 'noopener'; document.body.appendChild(w); w.click(); w.remove(); }, 1200); });
let v2Gap = null;   // v171 · quanto manca per battere chi ti e' arrivato davanti
// v181 · SCHERMO BLOCCATO IN GARA: si guida inclinando il telefono, e con la rotazione automatica lo schermo girava da verticale a orizzontale.
// Al via si blocca nella posizione in cui tieni il telefono e si sblocca all'arrivo. Funziona su Android (app e browser a schermo intero);
// dove non si può (iPhone, browser normale) la prima volta un avviso spiega come bloccarla dal telefono
function lockScreen() { return;   // v184 · tolto su richiesta del Gabbah: lo schermo resta libero di girare (verticale/orizzontale)
  const o = screen.orientation, touch = matchMedia('(pointer: coarse)').matches; if (!touch) return;
  const hint = () => { try { if (localStorage.getItem('edt-rot-hint')) return; localStorage.setItem('edt-rot-hint', '1'); } catch { return; } rotHint = /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'SCHERMO CHE GIRA? Blocca la rotazione dal Centro di Controllo (il lucchetto)' : 'SCHERMO CHE GIRA? Gioca a schermo intero (⛶) o blocca la rotazione del telefono'; };   // l'avviso esce a fine gara: durante la gara la pista copre tutto
  try { if (o?.lock) o.lock(o.type).catch(hint); else hint(); } catch { hint(); }
}
let rotHint = '';
function unlockScreen() { if (rotHint) { const m = rotHint; rotHint = ''; setTimeout(() => toast(m, 'gold'), 1800); } try { screen.orientation?.unlock?.(); } catch {} }
function nextQuery() {   // v198 · i parametri della gara nuova (servono anche per prepararla in anticipo)
  const st = P.currentStats(), parts = P.currentParts(), upg = {}; for (const u of P.UPGRADES) upg[u.id] = Math.min(5, P.upgradeLevel(u.id));
  const v2Primi = (() => { try { return Number(localStorage.getItem('edt-v2-primi')) || 0; } catch { return 0; } })(); return new URLSearchParams({ df: String(diffLevel()), rk: v2Primi < 3 && (P.profile.totals?.wins || 0) < 15 ? String(v2Primi + 1) : '0',   /* v171 · chi inizia: finche' non arriva primo 3 volte gli avversari lo aspettano */ embed: '1', sm: { j: 'j', p: 'p' }[steerPref()] || (tiltOn ? 't' : 'k'), sens: tiltSens,   /* v200 · prima la gara nuova ignorava 'sterzo inclinando: NO' e la sensibilita' scelta nel menu */ ...(MEM ? { mem: String(MEM) } : {}), camp: champRun ? '1' : '0', riv: champRun && P.champ() ? P.champ().rivals.join('|') : '', ...(mode === 3 ? { meteo: V2_DAILY.r === 'rain' ? 'p' : V2_DAILY.r === 'fog' ? 'n' : 's', ora: V2_DAILY.r === 'night' ? 'n' : 'g' } : {}), pista: NEXT_PISTA[mode], moto: NEXT_BIKE[P.currentBike().id] || 'enduro', rider: profile.rider, num: String(profile.custom?.num || ''), mus: '0', shadow: '1', analk: '1', st: JSON.stringify(st), prof: JSON.stringify({ v2: 1, up: upg }), casco: parts.casco?.color || (isChamp() ? '#e3b021' : isCustom() ? (myAv() > 0 && !profile.custom?.photo ? AV[(myAv() - 1) % AV.length][0] : P.currentLivery().helmet) || '' : ''),   /* v180 · il pilota creato corre col casco che ha scelto (prima prendeva un colore a caso dal numero) */ fiamma: parts.fiamma?.color || '', festa: mode === 17 || mode === 20 ? 'fuochi' : parts.festa?.id || 'nessuna',   /* v221 · la festa all'arrivo si fa in 3D dentro la pista */ v: 'v2-66', ...(duel?.racing ? { duel: '1', seed: String(duel.seed), dn: duel.order.map(p => dName(p)).join('|'), dm: duel.order.map(p => SF.state().p?.[p]?.m || 'enduro').join('|'), dv: duel.order.map(p => SF.state().p?.[p]?.v || '').join('|'), rk: '0', camp: '0', riv: '' } : {}) }).toString();
}
/* v198 · GARA PRONTA IN ANTICIPO: mentre guardi il menu (fermo da qualche secondo) la pista nuova si carica di nascosto con la moto e il percorso scelti.
   Quando tocchi ACCENDI LA MOTO, se non hai cambiato niente, si parte subito. Non sui telefoni con poca memoria e mai nella sfida dal vivo */
var prepT = 0;   // var: renderReady la usa prima che questa riga venga eseguita
addEventListener('message', e => { if (e.origin !== location.origin || e.data?.t !== 'edt-next-prepped' || !nextFrame || e.source !== nextFrame.contentWindow) return; nextFrame.dataset.ok = '1'; if (nextFrame.dataset.go === '1') { delete nextFrame.dataset.go; delete nextFrame.dataset.prep; nextFrame.contentWindow.postMessage({ t: 'edt-next-restart' }, location.origin); } });
/* v254 · la pista si toglie davvero: su iPhone il riquadro tolto tiene la memoria grafica finche' non passa la pulizia, quindi la si restituisce prima */
function viaPista() { if (!nextFrame) return; if (IOS) try { nextFrame.contentWindow.postMessage({ t: 'edt-next-sleep' }, location.origin); nextFrame.contentWindow.__libera?.(); } catch {} nextFrame.remove(); nextFrame = null; nextCfg = ''; }
/* v254 · su iPhone, mentre corri, le figure e le forme del 3D del menu escono dalla scheda grafica: three.js le rimanda da solo quando il menu si ridisegna */
function menuVuoto() { if (!IOS || !world?.scene) return; const F = new Set(); world.scene.traverse(o => { if (o.geometry) F.add(o.geometry); for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isRenderTargetTexture) F.add(t); } }); for (const x of F) x.dispose(); }
function schedulePrep() { clearTimeout(prepT); if (IOS) return; prepT = setTimeout(prepNext, 3500); }
function prepNext() {
  try { if (state !== 'ready' || duel || NEXT_PISTA[mode] === undefined || P.MODES[mode]?.school || document.hidden) return; if ((navigator.deviceMemory || 4) < 3 || navigator.connection?.saveData) return;
    const q = nextQuery(); if (nextFrame && nextCfg === q && nextFrame.isConnected) return;
    viaPista(); nextCfg = q;
    nextFrame = document.createElement('iframe'); nextFrame.id = 'nextrun'; nextFrame.allow = 'autoplay; fullscreen; accelerometer; gyroscope'; nextFrame.setAttribute('allowfullscreen', ''); nextFrame.dataset.prep = '1';
    nextFrame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:-1;visibility:hidden;pointer-events:none;background:#0b0c0b';
    nextFrame.src = 'next/index.html?' + q + '&prep=1'; (fsTarget || document.body).appendChild(nextFrame);   // nello stesso posto dove corre: spostare un iframe lo ricarica
  } catch {} }
/* v222 · COME VUOI GUIDARE? Il Gabbah (21/12): «mettiamo un'opzione per scegliere come giocare». Sul telefono, la prima volta che si parte, tre carte:
   JOYPAD (levetta a sinistra, GAS e FRENO a destra), INCLINANDO il telefono, POLLICE SUL GAS. Si cambia poi da ⚙ (🕹 COMANDI) */
function steerAsk(then) {
  try { if (localStorage.getItem('edt-steer')) return false; } catch { return false; }
  if ($('steerask')) return true;
  const opts = [['j', '🕹', 'JOYPAD', 'Levetta sotto il pollice sinistro, GAS e FRENO a destra'], ['t', '📱', 'INCLINANDO', 'Giri il telefono come un manubrio'], ['p', '👍', 'POLLICE SUL GAS', 'Tieni il GAS e scorri il pollice a destra e sinistra']];
  const d = document.createElement('div'); d.id = 'steerask'; d.className = 'steerask';
  d.innerHTML = `<div class="sa-box"><small>PRIMA DI PARTIRE</small><h2>COME VUOI GUIDARE?</h2><div class="sa-row">${opts.map(([k, i, t, x]) => `<button type="button" data-k="${k}"><span class="sa-i">${i}</span><b>${t}</b><em>${x}</em></button>`).join('')}</div><p>Puoi cambiarlo quando vuoi da ⚙ · 🕹 COMANDI</p></div>`;
  d.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; const k = b.dataset.k; A.sfx.click(); try { localStorage.setItem('edt-steer', k); } catch {} if (k === 't' && !tiltOn) setTilt(true); const tb = $('thumbmenu'); if (tb) tb.innerHTML = steerLabel(); d.remove(); then(); });
  document.body.appendChild(d); return true;
}
function startNext() {
  if (touchDevice && !duel?.racing && steerAsk(startNext)) return;
  quietMenu = false; A.unlock(); A.stopVoice();
  for (const im of document.querySelectorAll('img')) if (!im.complete) im.removeAttribute('src');
  warmAC?.abort(); warmed = true;   // il riscaldamento si ferma: da qui scarica la pista vera, senza doppioni   // v190 · le figure del menu ancora a meta' si fermano: la rete serve alla pista
  if (touchDevice) goFull();
  setTimeout(lockScreen, 500);   // v181 · dopo lo schermo intero, che su Android serve per bloccare la rotazione
  resetRun(); perfRun = null; nextRes = null;
  timeLimit = NEXT_LIMIT[mode]; rookieT = 0;
  C.hit('play', String(GAME_VERSION)); if (P.MODES[mode].school) C.hit('sch', String(GAME_VERSION));   // v171 · con la guida nuova il 'gioca' non veniva piu' contato
  state = 'next'; document.body.classList.add('ingara'); v2Photo(null);   // v233 · in gara il menu a lato sparisce: uscendo dall'app Android toglie lo schermo intero e il menu tornava sopra la pista, coprendo il GAS
  $('overlay').classList.add('hidden'); setMenu(false); $('pops').innerHTML = ''; setDisabled(true);
  startMusic();
  const q = nextQuery();
  const host = fsTarget || document.fullscreenElement || document.webkitFullscreenElement || document.body;   // dentro l'elemento che va a schermo intero, altrimenti resterebbe sotto
  if (nextFrame && nextCfg === q && nextFrame.isConnected && nextFrame.dataset.prep === '1' && !nextFrame.dataset.ok) { nextFrame.dataset.go = '1'; if (nextFrame.parentNode !== host) host.appendChild(nextFrame); nextFrame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#0b0c0b'; nextFrame.focus(); return; }   // v198 · preparata ma non ancora pronta: parte appena ha finito di caricare
  if (nextFrame && nextCfg === q && nextFrame.isConnected) { if (nextFrame.parentNode !== host) host.appendChild(nextFrame); nextFrame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#0b0c0b'; nextFrame.style.display = 'block'; delete nextFrame.dataset.prep; nextFrame.contentWindow.postMessage({ t: 'edt-next-restart' }, location.origin); nextFrame.focus(); return; }
  viaPista(); menuVuoto(); nextCfg = q;
  nextFrame = document.createElement('iframe'); nextFrame.id = 'nextrun'; nextFrame.allow = 'autoplay; fullscreen; accelerometer; gyroscope'; nextFrame.setAttribute('allowfullscreen', '');
  nextFrame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#0b0c0b';
  nextFrame.src = 'next/index.html?' + q; host.appendChild(nextFrame); nextFrame.focus();
}
function endNext(d) { document.body.classList.remove('ingara'); unlockScreen(); v2Momenti.forEach(m => m.url && URL.revokeObjectURL(m.url)); v2Momenti = Array.isArray(d.momenti) ? d.momenti.filter(m => m && typeof m.img === 'string' && m.img.startsWith('data:image/jpeg')).slice(0, 3) : []; v2Momenti.forEach(m => { if (!(m.vid instanceof Blob)) delete m.vid; else m.url = URL.createObjectURL(m.vid); });
  gevPresa = gev && !!d.fermato; gevMulte = gev && d.t === 'edt-next-run' ? d.multe | 0 : 0; gevFine = gevMulte ? d.seq | 0 : 0;   // v248 · se esci tu dalla gara niente verbale e niente birre sequestrate
  const win = d.t === 'edt-next-run' && !d.fermato;   // Anti-GEV: fermato dalle guardie = giro perso, con verbale e multa
  nextRes = { pos: win ? d.pos | 0 : 0, ord: Array.isArray(d.ord) && d.ord.length > 1 ? d.ord : null };
  v2Gap = win && d.gapN && +d.gapT > 0 ? { n: String(d.gapN), t: +d.gapT } : null; if (win && (d.pos | 0) === 1) { try { localStorage.setItem('edt-v2-primi', String((Number(localStorage.getItem('edt-v2-primi')) || 0) + 1)); } catch {} }   // v171
  elapsed = +d.time || 0; roadTime = elapsed;
  run.caps += d.beers | 0; run.hits = d.falls | 0;
  lives = Math.max(0, maxLives - (d.falls | 0));
  run.wheelieMax = +d.impennata || 0; run.splashes = d.pozze | 0; run.cleanSectors = d.settori | 0;   // per le missioni: impennata piu' lunga, pozzanghere prese, tratti senza cadute
  run.df = duel ? 1 : diffLevel();   // v198 · per la missione «vinci in Hard»
  run.jumps = d.tronchi | 0;   // i tronchi passati in impennata prendono il posto dei salti (300 punti l'uno)
  score = (d.beers | 0) * 100 + (d.tronchi | 0) * 300 + (ice ? d.drift | 0 : 0); driftScore = d.drift | 0; if (ice) { driftCount = d.driftN | 0; driftBest = d.driftBest | 0; driftM = d.driftM | 0; rivals.forEach(r => { r.drift = Math.round((r.dTarget || 12000) * (.3 + Math.random() * .08)); }); }   /* v162 · i compagni della gara di derapate fanno i loro punti anche con la guida nuova */
  course = win ? GAME_LENGTH : GAME_LENGTH * (d.prog != null ? Math.max(0, Math.min(.99, +d.prog)) : .5);   // v172 · in sfida conta fin dove sei arrivato
  if (nextFrame) { nextFrame.style.display = 'none'; nextFrame.contentWindow?.postMessage({ t: 'edt-next-sleep' }, location.origin); }
  v2Photo(typeof d.foto === 'string' && d.foto.startsWith('data:image/') ? d.foto : null);   // dietro i risultati resta la foto dell'arrivo sulla pista nuova, non la scena del gioco vecchio
  if (win && mode === 14 && elapsed <= NEXT_LIMIT[14] && !P.ownsBike('analk')) { P.profile.owned['bike:analk'] = true; P.save(); setTimeout(maybeUnlock, 2600); }   // medaglia al Gusta Ranch = Anal K di Gusta
  if (win && mode === 9 && elapsed <= NEXT_LIMIT[9] && !P.ownsBike('shadow')) { P.profile.owned['bike:shadow'] = true; P.save(); setTimeout(maybeUnlock, 2600); }   // medaglia su Ice Scrofy = Shadow chiodata
  state = 'playing'; window.__v2Dopo = true;
  try { finish(win, win ? '' : d.motivo ? d.motivo : d.fermato ? 'FERMATO DALLE GEV' : 'RITIRATO'); } finally { nextRes = null; }
}
addEventListener('message', e => { if (e.origin !== location.origin || state !== 'next') return; const d = e.data || {}; if (d.t === 'edt-next-full') { if (touchDevice) goFull(); return; } if (d.t === 'edt-next-run' || d.t === 'edt-next-quit') endNext(d); });
