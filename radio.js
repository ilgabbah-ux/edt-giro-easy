// Radio EDT in diretta dentro il gioco: stesso palinsesto e stesso momento del sito ilgabbah-ux.github.io/radio-edt
// (pal/<giorno>.json agganciato all'orologio, un pezzo alla volta da lib/*.m4a). Solo ascolto: non scrive niente sul server della radio.
const BASE = 'https://ilgabbah-ux.github.io/radio-edt/';
const ONDA = 'https://radio-edt-moderazione.radio-edt.workers.dev/onda?d=';   // canzoni richieste dagli ascoltatori
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
const romeDate = (ms) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date(ms));
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const getJSON = (u, ms) => {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  return fetch(u, { cache: 'no-cache', signal: ac.signal }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).finally(() => clearTimeout(t));
};

// onLive: la radio suona davvero (spegnere le musiche del gioco) · onDown: manca la rete (rimetterle) · onTitle: è cambiato il pezzo
export function createRadio({ onLive = () => {}, onDown = () => {}, onTitle = () => {} } = {}) {
  const days = new Map(), onda = {};
  let el = null, linked = false, want = false, live = false, cur = null, turn = 0, retry = 0, lastPos = -1, lastMove = 0, watch = 0, bad = 0, blocked = false, fallen = false;

  // elenco piatto dei pezzi di un giorno, con inizio e fine sull'orologio
  function pieces(d) {
    const day = days.get(d); if (!day) return [];
    const out = [];
    for (const H of day.hours) {
      const items = H.items.slice();
      Object.values(onda[d] || {}).filter((o) => o && o.t === H.t && Array.isArray(o.items)).sort((x, y) => y.i - x.i)
        .forEach((o) => { if (o.i >= 0 && o.i + o.n < items.length) items.splice(o.i, o.n, ...o.items); });
      let t = H.t;
      items.forEach((it, i) => {
        const cut = it.length > 4 ? it[4] : null, en = i === items.length - 1 ? H.t + H.len * 1000 : t + (cut ?? it[1]) * 1000;
        out.push({ id: it[0], title: it[2], cut, st: t, en }); t = en;
      });
    }
    return out;
  }
  async function loadDay(d) {
    const old = days.get(d);
    if (old && Date.now() - old.at < 600000) return;   // riletto ogni 10 minuti: TG e dediche arrivano all'ultimo
    const req = getJSON(ONDA + d, 4000).then((j) => { onda[d] = j || {}; }).catch(() => {});
    for (let k = 0; k <= 28; k += 7) {   // giorno non ancora pubblicato: come il sito, si riusa quello della settimana prima
      const f = addDays(d, -k);
      try {
        const j = await getJSON(BASE + 'pal/' + f + '.json', 8000);
        const sh = Date.parse(d + 'T12:00:00Z') - Date.parse(f + 'T12:00:00Z');
        if (k) j.hours.forEach((h) => { h.t += sh; });
        days.set(d, { hours: j.hours, at: Date.now() });
        await Promise.race([req, new Promise((r) => setTimeout(r, 1200))]);
        return;
      } catch (e) { if (old) return; if (!/^\d+$/.test(e.message)) throw e; }
    }
    throw new Error('niente palinsesto');
  }
  async function find(now) {
    const d = romeDate(now);
    for (const k of days.keys()) if (k < d) days.delete(k);
    await loadDay(d);
    let list = pieces(d), i = list.findIndex((p) => now >= p.st && now < p.en);
    // il pezzo appena finito può chiudersi qualche istante prima dell'orologio: si passa al prossimo
    if (i >= 0 && cur && list[i].st === cur.st && list[i].id === cur.id && list[i].en - now < 3000) {
      if (i + 1 < list.length) return list[i + 1];
      const d2 = romeDate(list[i].en + 1000); await loadDay(d2); return pieces(d2)[0];
    }
    return list[i];
  }
  async function tune() {
    const my = ++turn; clearTimeout(retry); lastMove = Date.now(); lastPos = -1;
    let p; try { p = await find(Date.now()); } catch { p = null; }
    if (my !== turn || !want) return;
    if (!p) return down();
    cur = p;
    el.src = BASE + (p.id.includes('/') ? p.id : 'lib/' + p.id + '.m4a');
    el.onloadedmetadata = () => {
      if (my !== turn || !want) return;
      const off = (Date.now() - p.st) / 1000;
      if (off > 3) try { el.currentTime = off; } catch { /* parte dall'inizio */ }
      play(my);
    };
    el.load();
  }
  function play(my) {
    Promise.resolve(el.play()).then(() => {
      if (my !== turn || !want) return;
      bad = 0; fallen = false; onTitle(cur.title);
      if (!live) { live = true; onLive(); }
    }).catch((e) => {
      if (my !== turn || !want) return;
      if (e && e.name === 'AbortError') return;
      blocked = !!e && e.name === 'NotAllowedError';   // serve un tocco: riparte al prossimo (vedi make)
      down();
    });
  }
  function down() {
    turn++; try { el.pause(); } catch { /* */ }
    live = false; cur = null; fallen = true; onDown();
    clearTimeout(retry); if (want) retry = setTimeout(() => want && tune(), 30000);
  }
  function make() {
    if (el) return;
    el = new Audio(); el.crossOrigin = 'anonymous'; el.preload = 'auto';
    el.addEventListener('ended', () => { if (want && cur) tune(); });
    el.addEventListener('error', () => { if (!want || !cur) return; if (++bad > 2) { bad = 0; down(); } else setTimeout(() => want && tune(), 1500); });
    el.addEventListener('timeupdate', () => { if (want && cur && cur.cut != null && el.currentTime >= cur.cut - 0.05) tune(); });
    // senza rete la musica si pianta senza dare errore: dopo 12 s fermi tornano le musiche del gioco
    const back = () => { if (want && !live && !document.hidden) tune(); };
    window.addEventListener('online', back);
    for (const ev of ['touchend', 'click']) document.addEventListener(ev, () => { if (want && blocked) { blocked = false; bless(); tune(); } }, { capture: true, passive: true });
  }
  // iPhone: l'elemento audio va fatto partire una volta dentro un tocco, poi si può cambiare pezzo da soli
  function bless() { if (el.src && el.src.startsWith(BASE)) { el.play().catch(() => {}); return; } el.src = SILENT; el.play().catch(() => {}); }

  return {
    // esce nel canale musica del gioco: così valgono volume, abbassamento sotto le voci e silenzioso
    link(ctx, node) { make(); if (linked) return; linked = true; ctx.createMediaElementSource(el).connect(node); },
    start() {
      if (want) return; make(); want = true; bad = 0; fallen = false; bless(); tune();
      clearInterval(watch); watch = setInterval(() => {
        if (!want || !turn) return;
        if (el.currentTime !== lastPos) { lastPos = el.currentTime; lastMove = Date.now(); return; }
        if (cur && Date.now() - lastMove > 12000) down();
      }, 2000);
    },
    stop() { if (!want) return; want = false; live = false; cur = null; turn++; clearTimeout(retry); clearInterval(watch); el.pause(); el.removeAttribute('src'); el.load(); },
    get live() { return live; },
    get wanted() { return want; },
    get down() { return want && fallen; },   // niente rete: riprova da sola ogni 30 s
    get title() { return live && cur ? cur.title : ''; },
  };
}
