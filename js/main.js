// Hauptprogramm: Zustand, Daten laden, Aktionen
import * as api from './api.js';
import { $, $$, esc, today, addDays, sleep, debounce, extractIsbns, normalizeIsbn, isbn13Valid, download, rgbToHex, num, deDate } from './util.js';
import { parseCsv, fromBookology, toCsv } from './csv.js';
import { shiftAnchor, lastPage, dailyMap } from './stats.js';
import { startScanner, stopScanner, decodePhoto, beep } from './scan.js';
import * as V from './views.js';
import { PRIZES, prizeOf } from './prizes.js';

const PREFS = 'bt_prefs_v1';
const S = {
  me: null, profiles: [], viewUser: null, viewName: '',
  books: new Map(), ub: [], logs: [], loaded: false,
  tab: 'shelf', layout: 'shelf',
  filter: { status: 'all', formats: { paper: true, ebook: true, audio: false }, q: '' },
  stats: { period: 'month', anchor: today(), color: 'category' },
  add: { tab: 'scan', defStatus: 'shelf', defFormat: 'softcover', busy: false, last: null },
  loginError: '', loginBusy: false, openId: null, enriching: false,
  deco: { rows: [], edit: false, sel: null, pos: {}, layout: [], width: 0, addMode: 'place' },
  cat: { author: {}, pub: {} }, favPubs: [], favFilter: '', pubMore: false, prizeKind: 'dbp', prizeYear: 0, prizeAll: false, phasesOpen: false
};
try { Object.assign(S, JSON.parse(localStorage.getItem(PREFS) || '{}').ui || {}); } catch { /* egal */ }
const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify({ ui: { layout: S.layout, compact: !!S.compact, byYear: !!S.byYear, filter: { ...S.filter, q: '' }, tab: S.tab, stats: { ...S.stats, anchor: today() } } })); } catch { /* egal */ } };

/* ---------- Hilfen ---------- */
let toastTimer;
function toast(msg, bad) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), bad ? 5000 : 2600);
}
const errMsg = (e) => (e && e.message ? e.message : String(e));
async function guard(fn) { try { return await fn(); } catch (e) { console.error(e); toast(errMsg(e), true); return undefined; } }
const ro = () => S.viewUser !== S.me.id;
const fmtGroup = (f) => (f === 'ebook' ? 'ebook' : f === 'audio' ? 'audio' : 'paper');

function entries() {
  return S.ub.map((u) => {
    const book = S.books.get(u.book_id);
    return book ? { ...u, book, progress: book.pages ? Math.min(100, Math.round(lastPage(S.logs, u.id) / book.pages * 100)) : 0 } : null;
  }).filter(Boolean);
}
function visibleEntries() {
  return entries().filter((e) => S.filter.formats[fmtGroup(e.format)]);
}
function filtered() {
  const q = S.filter.q.trim().toLowerCase();
  const key = (e) => (e.status === 'reading' ? '9' : '0') + (e.finished_at || e.started_at || e.created_at || '').slice(0, 10);
  return visibleEntries()
    .filter((e) => S.filter.status === 'all' || (S.filter.status === 'prize' ? !!prizeOf(e.book) : e.status === S.filter.status))
    .filter((e) => !q || [e.book.title, e.book.subtitle, e.book.authors, e.book.isbn13, e.category, e.reading_series].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (key(a) < key(b) ? 1 : -1));
}

/* ---------- Rendern ---------- */
/* ---------- Layout: iPhone (schmal), iPad hoch (mid), iPad quer (wide, Seitenleiste + Detailspalte) ---------- */
let LAY = '';
const layoutFor = (w) => (w >= 1000 ? 'wide' : w >= 700 ? 'mid' : '');
const paneTab = () => LAY === 'wide' && (S.tab === 'shelf' || S.tab === 'reco');
function applyLayout() {
  LAY = layoutFor(window.innerWidth);
  const r = document.documentElement;
  r.classList.toggle('wide', LAY === 'wide'); r.classList.toggle('mid', LAY === 'mid');
}
// Buchdetail/Vorschau im Querformat als feste rechte Spalte statt als Blatt
function syncDock() {
  const layer = $('#layer'), dockable = !!$('#layer .sheet[data-dock]');
  const dock = dockable && paneTab();
  layer.classList.toggle('dock', dock);
  // Detailspalte erst, wenn ein Buch offen ist; vorher nutzt der Inhalt die volle Breite
  const r = document.documentElement, had = r.classList.contains('haspane');
  r.classList.toggle('haspane', dock);
  if (had !== dock && S.tab === 'shelf' && S.layout === 'shelf') renderList();
  if (dock && !had) { layer.classList.add('enter'); setTimeout(() => layer.classList.remove('enter'), 300); }
  document.body.style.overflow = $('#layer .sheet') && !dock ? 'hidden' : '';
  document.querySelectorAll('[data-act=open].sel').forEach((x) => x.classList.remove('sel'));
  if (dock && S.openId) document.querySelectorAll(`[data-act=open][data-id="${S.openId}"]`).forEach((x) => x.classList.add('sel'));
}

function render() {
  applyLayout();
  const app = $('#app');
  if (!api.isLoggedIn()) { app.innerHTML = V.loginView(S.loginError, S.loginBusy, S.loginEmail); return; }
  if (!S.loaded) { app.innerHTML = '<p class="empty">Lädt …</p>'; return; }
  const y = window.scrollY, ents = visibleEntries();
  let html;
  if (S.tab === 'stats') html = V.statsView(S, ents);
  else if (S.tab === 'reading') html = V.readingView(S, ents);
  else if (S.tab === 'reco') { html = V.recoView(S, entries()); loadFavCatalogs(); }
  else {
    const counts = { all: ents.length };
    for (const e of ents) counts[e.status] = (counts[e.status] || 0) + 1;
    ['reading', 'finished', 'shelf', 'wishlist', 'abandoned'].forEach((k) => { counts[k] = counts[k] || 0; });
    counts.prize = ents.filter((e) => prizeOf(e.book)).length;
    if (S.filter.status === 'prize' && !counts.prize) S.filter.status = 'all';
    html = V.shelfShell(S, counts);
  }
  app.innerHTML = html + V.navView(S.tab) + (ro() || LAY ? '' : V.fabView());
  if (S.tab === 'shelf') renderList();
  syncDock();
  window.scrollTo(0, y);
  scheduleColors();
}
function renderList() {
  const box = $('#list'); if (!box) return;
  const width = (box.clientWidth || Math.min($('#app').clientWidth, 560) - 36) - 12;
  box.innerHTML = V.shelfList(S, filtered(), width);
}
let openSheetEl = null;
function openSheet(html) {
  const layer = $('#layer'); layer.innerHTML = html;
  const sheet = $('#layer .sheet'); openSheetEl = null;
  if (sheet) {
    // Kopfleiste (X) fest, nur der Rest scrollt
    const body = document.createElement('div'); body.className = 'sheet-body';
    [...sheet.children].filter((c) => !c.classList.contains('sheet-head')).forEach((c) => body.appendChild(c));
    sheet.appendChild(body); openSheetEl = body;
  }
  syncDock();
}
function closeSheet() { S.preview = null; stopScanner(); $('#layer').innerHTML = ''; openSheetEl = null; S.add.busy = false; S.openId = null; syncDock(); }
function openAbandon(e) {
  const tracked = S.logs.some((l) => l.user_book_id === e.id && l.page_to > 0);
  openSheet(V.abandonSheet(S, e, lastPage(S.logs, e.id), tracked));
}
function openBook(id) {
  const e = entries().find((x) => x.id === id); if (!e) return;
  const top = openSheetEl && S.openId === id ? openSheetEl.scrollTop : 0;
  if (S.openId !== id) S.pubMore = false;
  S.openId = id; openSheet(V.bookSheet(S, e));
  if (openSheetEl) openSheetEl.scrollTop = top;
  loadBookCatalog(e);
}

/* ---------- Katalog: Mehr von … / Neu bei … ---------- */
const CAT_KEY = 'bt_cat_v1', CAT_TTL = 3 * 864e5;
try {
  const c = JSON.parse(localStorage.getItem(CAT_KEY) || '{}');
  for (const kind of ['author', 'pub']) for (const [k, v] of Object.entries(c[kind] || {})) if (Date.now() - v.t < CAT_TTL) S.cat[kind][k] = v.data;
} catch { /* egal */ }
function saveCat() {
  try {
    const out = { author: {}, pub: {} };
    for (const kind of ['author', 'pub']) for (const [k, v] of Object.entries(S.cat[kind])) if (v && !v.loading && !v.error) out[kind][k] = { t: v.t || Date.now(), data: v };
    localStorage.setItem(CAT_KEY, JSON.stringify(out));
  } catch { /* egal */ }
}
let catChain = Promise.resolve();
// Abfragen nacheinander (die Nationalbibliothek drosselt parallele Anfragen)
function fetchCat(kind, name, force) {
  const k = V.tkey(name);
  const have = S.cat[kind][k];
  if (!name || (have && !force && (have.loading || !have.error))) return catChain;
  S.cat[kind][k] = { loading: true };
  catChain = catChain.then(async () => {
    try {
      const r = await api.catalog(kind === 'author' ? 'author' : 'publisher', name);
      S.cat[kind][k] = r && r.diag && r.diag !== 'ok' && !(r.works || r.items || []).length ? { error: r.diag } : { ...r, t: Date.now() };
    } catch (e) { S.cat[kind][k] = { error: errMsg(e) }; }
    saveCat();
    refreshCatalogViews();
  });
  return catChain;
}
function refreshCatalogViews() {
  const e = S.openId && entries().find((x) => x.id === S.openId);
  if (e) {
    const a = $('#catAuthor'), p = $('#catPub');
    if (a) a.innerHTML = V.authorSection(S, e);
    if (p) p.innerHTML = V.publisherSection(S, e);
  }
  if (S.tab === 'reco' && !S.openId) { const y = window.scrollY; $('#app').innerHTML = V.recoView(S, entries()) + V.navView(S.tab) + (ro() ? '' : V.fabView()); window.scrollTo(0, y); }
}
function loadBookCatalog(e) {
  const a = V.authorOf(e.book), p = V.pubOf(e.book);
  if (a && !S.cat.author[V.tkey(a)]) fetchCat('author', a);
  if (p && !S.cat.pub[V.tkey(p)]) fetchCat('pub', p);
  refreshCatalogViews();
}
function loadFavCatalogs() {
  for (const n of S.favPubs) if (!S.cat.pub[V.tkey(n)]) fetchCat('pub', n);
}
// Vorschau: Klappentext & Daten per ISBN nachladen (ohne das Cover zu speichern)
const pvCache = new Map();
function openPreview(it) {
  const back = S.openId || (S.preview && S.preview.back) || null;
  S.preview = { item: it, back, info: pvCache.get(it.isbn), loading: !pvCache.has(it.isbn) };
  S.openId = null;
  openSheet(V.previewSheet(S, S.preview));
  if (!S.preview.loading) return;
  api.lookupIsbn(it.isbn, { cover: false }).then((r) => r, () => ({})).then((r) => {
    if (r && r.found) pvCache.set(it.isbn, r); // Fehlschläge nicht merken, beim nächsten Öffnen neu versuchen
    if (S.preview && S.preview.item.isbn === it.isbn) { S.preview = { ...S.preview, info: r || {}, loading: false }; openSheet(V.previewSheet(S, S.preview)); }
  });
}
function catItem(src, k, i) {
  if (src === 'author') { const c = S.cat.author[k]; const w = c && c.works && c.works[i]; return w ? { ...w, authors: c.name } : null; }
  if (src === 'pub') { const c = S.cat.pub[k]; return c && c.items ? c.items[i] : null; }
  if (src === 'prize') { const p = PRIZES[i]; return p ? { isbn: p.isbn, title: p.title, authors: p.author, publisher: p.publisher, year: p.ed, pages: p.pages, lang: p.en ? 'eng' : 'ger', orig: p.orig } : null; }
  return null;
}
async function addFromCatalog(it) {
  if (!it || !isbn13Valid(it.isbn)) throw new Error('Für diesen Titel fehlt eine gültige ISBN.');
  const r = await addBook({ isbn13: it.isbn, title: it.title, subtitle: null, authors: it.authors || null, publisher: it.publisher || null, pub_year: it.year || null, pages: it.pages || null }, 'wishlist', 'hardcover');
  toast(r.dup ? 'Schon in deiner Bibliothek.' : '„' + it.title + '“ steht auf der Wunschliste.');
}
async function toggleFav(name) {
  if (S.favPubs.includes(name)) {
    await api.remove('favorite_publishers', { user_id: 'eq.' + S.me.id, name: 'eq.' + name });
    S.favPubs = S.favPubs.filter((n) => n !== name);
    toast(name + ' ist kein Lieblingsverlag mehr.');
  } else {
    await api.upsert('favorite_publishers', [{ user_id: S.me.id, name }], 'user_id,name');
    S.favPubs = [...S.favPubs, name].sort((a, b) => a.localeCompare(b, 'de'));
    toast(name + ' ist jetzt Lieblingsverlag.');
  }
}

/* ---------- Daten laden ---------- */
async function loadShared() {
  const [profiles, books] = await Promise.all([api.selectAll('profiles'), api.selectAll('books')]);
  S.profiles = profiles; S.books = new Map(books.map((b) => [b.id, b]));
}
async function loadUser(uid) {
  const [ub, logs, deco, fav] = await Promise.all([
    api.selectAll('user_books', { user_id: 'eq.' + uid }), api.selectAll('reading_logs', { user_id: 'eq.' + uid }),
    api.selectAll('shelf_decor', { user_id: 'eq.' + uid }).catch((e) => { console.warn('Deko nicht geladen', e); return []; }),
    api.selectAll('favorite_publishers', { user_id: 'eq.' + uid }).catch((e) => { console.warn('Favoriten nicht geladen', e); return []; })
  ]);
  S.favPubs = fav.map((f) => f.name).sort((a, b) => a.localeCompare(b, 'de'));
  S.ub = ub; S.logs = logs; S.deco.rows = deco; S.deco.sel = null; S.deco.edit = false;
}
async function boot() {
  if (!api.isLoggedIn()) { render(); return; }
  const s = api.getSession();
  S.me = { id: s.user.id, email: s.user.email, name: s.user.name || '' };
  S.viewUser = S.viewUser && S.viewUser !== S.me.id ? S.viewUser : S.me.id;
  render();
  try {
    await loadShared();
    const mine = S.profiles.find((p) => p.id === S.me.id);
    if (mine) S.me.name = mine.display_name || S.me.email.split('@')[0];
    const vp = S.profiles.find((p) => p.id === S.viewUser); S.viewName = vp ? vp.display_name : '';
    await loadUser(S.viewUser);
    S.loaded = true; render();
    if (!S.ub.length && !ro()) toast('Noch leer. Über + kannst du Bücher scannen oder die CSV importieren.');
  } catch (e) {
    console.error(e);
    if (!api.isLoggedIn()) { S.loginError = 'Bitte neu anmelden.'; render(); return; }
    $('#app').innerHTML = `<p class="empty"><b>Laden fehlgeschlagen</b>${esc(errMsg(e))}<br><br><button class="btn" data-act="reload">Nochmal versuchen</button></p>`;
  }
}

/* ---------- Cover-Farben ---------- */
const colorQueue = new Set(); let colorBusy = false; const colorTried = new Set();
function scheduleColors() {
  for (const e of entries()) if (e.book.cover_path && !e.book.cover_color && !colorTried.has(e.book.id)) colorQueue.add(e.book.id);
  if (!colorBusy && colorQueue.size) runColors();
}
async function runColors() {
  colorBusy = true; let changed = 0;
  while (colorQueue.size) {
    const id = colorQueue.values().next().value; colorQueue.delete(id); colorTried.add(id);
    const b = S.books.get(id); if (!b) continue;
    try {
      const hex = await dominantColor(api.coverUrl(b.cover_path));
      if (hex) { const [row] = await api.patch('books', { id: 'eq.' + id }, { cover_color: hex }); S.books.set(id, row || { ...b, cover_color: hex }); changed++; }
    } catch { /* Cover nicht lesbar: Standardfarbe */ }
    if (changed && changed % 12 === 0 && S.tab === 'shelf') renderList();
  }
  colorBusy = false;
  if (changed && S.tab === 'shelf') renderList();
}
function dominantColor(url) {
  return new Promise((resolve, reject) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 24; c.height = 36;
      const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, 24, 36);
      const d = ctx.getImageData(0, 0, 24, 36).data;
      let r = 0, g = 0, b = 0, w = 0, r2 = 0, g2 = 0, b2 = 0, n2 = 0;
      for (let i = 0; i < d.length; i += 4) {
        const R = d[i], G = d[i + 1], B = d[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B), sat = mx - mn;
        r2 += R; g2 += G; b2 += B; n2++;
        if (mx > 245 && sat < 20) continue; // weißer Rand
        const wt = 1 + sat / 32; r += R * wt; g += G * wt; b += B * wt; w += wt;
      }
      resolve(w > 20 ? rgbToHex(r / w, g / w, b / w) : rgbToHex(r2 / n2, g2 / n2, b2 / n2));
    };
    img.onerror = () => reject(new Error('Bild'));
    img.src = url;
  });
}

/* ---------- Aktionen auf Büchern ---------- */
function setUb(row) {
  const i = S.ub.findIndex((u) => u.id === row.id);
  if (i >= 0) S.ub[i] = row; else S.ub.push(row);
}
async function patchEntry(id, values) {
  const [row] = await api.patch('user_books', { id: 'eq.' + id }, values); setUb(row); return row;
}
// Lese-Eintrag löschen; der folgende Eintrag bekommt seine gelesenen Seiten neu berechnet
async function deleteLog(logId) {
  const l = S.logs.find((x) => x.id === logId); if (!l) return null;
  const e = entries().find((x) => x.id === l.user_book_id); if (!e) return null;
  await api.remove('reading_logs', { id: 'eq.' + logId });
  S.logs = S.logs.filter((x) => x.id !== logId);
  const mine = S.logs.filter((x) => x.user_book_id === e.id).sort((a, b) => (a.log_date < b.log_date ? -1 : 1));
  const next = mine.find((x) => x.log_date > l.log_date);
  if (next) {
    const prev = mine.filter((x) => x.log_date < next.log_date).pop();
    const pr = Math.max(0, next.page_to - (prev ? prev.page_to : 0));
    if (pr !== next.pages_read) { const [row] = await api.patch('reading_logs', { id: 'eq.' + next.id }, { pages_read: pr }); const i = S.logs.findIndex((x) => x.id === next.id); if (i >= 0) S.logs[i] = row; }
  }
  return e;
}
// „Gelesen“ zurücknehmen: wieder „Lese ich“, Enddatum weg
async function unfinish(id) { await patchEntry(id, { status: 'reading', finished_at: null }); }

async function saveLog(id, pageTo, date = today()) {
  const e = entries().find((x) => x.id === id); if (!e) return;
  const pages = e.book.pages || 0;
  pageTo = Math.max(0, Math.round(Number(pageTo) || 0)); if (pages) pageTo = Math.min(pageTo, pages);
  const prev = S.logs.filter((l) => l.user_book_id === id && l.log_date < date).sort((a, b) => (a.log_date < b.log_date ? 1 : -1))[0];
  const pagesRead = Math.max(0, pageTo - (prev ? prev.page_to : 0));
  const [row] = await api.upsert('reading_logs', [{ user_id: S.me.id, user_book_id: id, log_date: date, page_to: pageTo, pages_read: pagesRead }], 'user_book_id,log_date');
  const i = S.logs.findIndex((l) => l.user_book_id === id && l.log_date === date);
  if (i >= 0) S.logs[i] = row; else S.logs.push(row);
  const upd = {};
  if (e.status === 'shelf' || e.status === 'wishlist') upd.status = 'reading';
  if (!e.started_at) upd.started_at = date;
  // Enddatum nur setzen, wenn noch keins da ist (rückwirkend erfasste Bücher behalten ihren Zeitraum)
  if (pages && pageTo >= pages) { upd.status = 'finished'; if (e.status !== 'finished' || !e.finished_at) upd.finished_at = date; }
  if (Object.keys(upd).length) await patchEntry(id, upd);
  toast(pages && pageTo >= pages ? 'Fertig gelesen!' : 'Seite ' + pageTo + ' gespeichert (+' + pagesRead + ')');
}

async function addBook(info, status, format) {
  let book = [...S.books.values()].find((b) => b.isbn13 === info.isbn13);
  if (!book) {
    const [row] = await api.upsert('books', [{
      isbn13: info.isbn13, title: info.title, subtitle: info.subtitle || null, authors: info.authors || null,
      publisher: info.publisher || null, pub_year: info.pub_year || null, pages: info.pages || null,
      language: info.language || null, categories: info.categories || null, cover_path: info.cover_path || null,
      description: info.description || null
    }], 'isbn13');
    book = row; S.books.set(book.id, book);
  }
  const have = S.ub.find((u) => u.book_id === book.id);
  if (have) return { entry: have, dup: true };
  const [ub] = await api.insert('user_books', [{ user_id: S.me.id, book_id: book.id, status, format }]);
  S.ub.push(ub);
  if (needsData(book)) enrichSoon(book);
  return { entry: ub, dup: false };
}

/* ---------- Scannen ---------- */
// Verständliche Hinweise, warum die Kamera nicht startet
function cameraHelp(e) {
  const n = (e && e.name) || '';
  const standalone = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (n === 'NotAllowedError' || n === 'SecurityError') {
    return 'Kamera-Zugriff wurde verweigert. iPhone: Einstellungen → Apps → Safari → Kamera → „Fragen“ oder „Erlauben“. '
      + (standalone ? 'Danach die App ganz schließen und neu öffnen.' : 'Oder in Safari links im Adressfeld auf „aA“ → Website-Einstellungen → Kamera → Erlauben.')
      + ' Prüfe auch Bildschirmzeit → Beschränkungen → Kamera.';
  }
  if (n === 'NoMediaDevices') return 'Dieser Browser bietet keinen Kamera-Zugriff. Bitte die Seite direkt in Safari öffnen (nicht aus WhatsApp/Mail heraus) und dort zum Home-Bildschirm hinzufügen.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'Keine passende Kamera gefunden. Alternativ: „Foto aufnehmen“ daneben nutzen.';
  if (n === 'NotReadableError' || n === 'AbortError') return 'Die Kamera wird gerade von einer anderen App benutzt. Andere Apps schließen und erneut versuchen.';
  if (n === 'LibLoadError') return 'Das Scan-Modul konnte nicht geladen werden (Internet? Inhaltsblocker oder Blockierungsmodus aktiv?). Alternativ: ISBN eintippen.';
  return 'Kamera nicht verfügbar: ' + errMsg(e);
}
const scanMsg = (t, cls) => { const m = $('#scanMsg'); if (m) { m.textContent = t; m.className = 'msg ' + (cls || ''); } };
async function onScanCode(isbn) {
  if (S.add.busy || S.add.tab !== 'scan') return;
  S.add.busy = true; beep();
  scanMsg('ISBN ' + isbn + ' erkannt. Suche Daten …');
  try {
    const known = [...S.books.values()].find((b) => b.isbn13 === isbn);
    if (known && S.ub.some((u) => u.book_id === known.id)) { scanMsg('Schon in deiner Bibliothek: ' + known.title, 'bad'); S.add.busy = false; setTimeout(() => { S.add.busy = false; }, 1500); return; }
    let info;
    if (known) info = { found: true, title: known.title, authors: known.authors, pages: known.pages, year: known.pub_year, publisher: known.publisher, coverPath: known.cover_path };
    else info = await api.lookupIsbn(isbn);
    S.add.last = { isbn, info, known };
    $('#scanResult').innerHTML = V.foundCard(info, isbn, !!known);
    scanMsg(info.found ? 'Gefunden. Bitte prüfen und hinzufügen.' : 'Keine Daten gefunden. Bitte ergänzen.', info.found ? 'ok' : 'bad');
  } catch (e) {
    S.add.busy = false; scanMsg('Abfrage fehlgeschlagen: ' + errMsg(e), 'bad');
  }
}

/* ---------- Anreichern (Cover & fehlende Angaben) ---------- */
// Holt Cover/Daten für ein Buch, mit bis zu 3 Versuchen und wachsender Wartezeit (Quellen drosseln gern).
async function enrichBook(b) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await api.lookupIsbn(b.isbn13, b.cover_path ? { cover: false } : {});
      const upd = {};
      if (r.coverPath && !b.cover_path) upd.cover_path = r.coverPath;
      if (r.pages && !b.pages) upd.pages = r.pages;
      if (r.publisher && !b.publisher) upd.publisher = r.publisher;
      if (r.categories && !b.categories) upd.categories = r.categories;
      if (r.year && !b.pub_year) upd.pub_year = r.year;
      const limited = r.diag && Object.values(r.diag).some((v) => /HTTP 429|HTTP 5|nicht erreichbar|Zeitüberschreitung/.test(String(v)));
      if (b.description == null && (r.description || !limited)) upd.description = r.description || ''; // '' = gesucht, keiner gefunden
      if (Object.keys(upd).length) { const [row] = await api.patch('books', { id: 'eq.' + b.id }, upd); S.books.set(b.id, row); b = row; }
      const real = Object.keys(upd).some((k) => upd[k] !== '');
      if (b.cover_path && b.pages && b.description != null) return { ok: true, changed: real };
      if (!limited) return { ok: false, changed: real }; // wirklich nichts da: kein Wiederholen
    } catch (e) { if (e.status === 401) throw e; }
    await sleep(1500 * (attempt + 1));
  }
  return { ok: false, changed: false };
}
const needsData = (b) => (!b.cover_path || !b.pages || b.description == null) && S.ub.some((u) => u.book_id === b.id);
async function enrich(out, only) {
  if (S.enriching) return; S.enriching = true;
  const say = (t) => { const o = out && out.isConnected ? out : $('#setOut') || $('#csvOut'); if (o) o.textContent = t; };
  try {
    const ids = only ? new Set(only) : null;
    const todo = [...S.books.values()].filter(needsData).filter((b) => !ids || ids.has(b.id));
    let done = 0, changed = 0, still = 0;
    for (const b of todo) {
      say('Lade Cover und Daten: ' + done + ' von ' + todo.length + ' …');
      try {
        const r = await enrichBook(b);
        if (r.changed) { changed++; if (S.loaded && done % 5 === 4) render(); }
        if (!r.ok) still++;
      } catch (e) { if (e.status === 401) break; }
      done++; await sleep(900);
    }
    say('Fertig: ' + changed + ' von ' + todo.length + ' Büchern ergänzt' + (still ? ', ' + still + ' ohne vollständige Daten (keine Quelle kennt sie oder sie drosseln gerade; später erneut versuchen).' : '.'));
    if (S.loaded) render();
  } finally { S.enriching = false; }
}
// Direkt nach dem Erfassen im Hintergrund nachladen
async function enrichSoon(book) {
  if (!book) return;
  while (S.enriching) await sleep(1500);
  await enrich(null, [book.id]);
}

/* ---------- CSV-Import ---------- */
async function importCsv(file, out) {
  const say = (t) => { out.textContent = t; };
  const rows = parseCsv(await file.text()).map(fromBookology);
  const ok = rows.filter((r) => !r.error), bad = rows.filter((r) => r.error);
  if (!ok.length) { say('Keine gültigen Zeilen gefunden. Ist es der Bookology-Export?'); return; }
  say(ok.length + ' Bücher gefunden. Importiere …');
  const books = new Map();
  ok.forEach((r) => books.set(r.book.isbn13, r.book));
  const list = [...books.values()];
  for (let i = 0; i < list.length; i += 100) { await api.upsertIgnore('books', list.slice(i, i + 100), 'isbn13'); say('Bücher: ' + Math.min(i + 100, list.length) + ' / ' + list.length); }
  await loadShared();
  const byIsbn = new Map([...S.books.values()].map((b) => [b.isbn13, b]));
  const entriesRows = ok.map((r) => ({ user_id: S.me.id, book_id: byIsbn.get(r.book.isbn13).id, ...r.entry }));
  for (let i = 0; i < entriesRows.length; i += 100) { await api.upsertIgnore('user_books', entriesRows.slice(i, i + 100), 'user_id,book_id'); say('Einträge: ' + Math.min(i + 100, entriesRows.length) + ' / ' + entriesRows.length); }
  await loadUser(S.me.id); S.viewUser = S.me.id;
  say('Fertig: ' + ok.length + ' Bücher importiert' + (bad.length ? ', ' + bad.length + ' übersprungen (' + bad.map((b) => b.title || b.error).join('; ') + ')' : '') + '. Cover werden jetzt nachgeladen …');
  render();
  await enrich(out);
}

/* ---------- Regal-Deko ---------- */
// Höchstens ein Objekt pro Fach; Ziel-Verankerung aus Fach + Position (Anzahl Bücher links davon)
function anchorAt(d, shelf, slot, mode) {
  const row = S.deco.layout[shelf] || { ids: [] }, ids = row.ids;
  slot = Math.max(0, Math.min(slot, ids.length));
  if (mode === 'book' && ids.length) {
    return slot > 0 ? { anchor: 'after', book_id: ids[slot - 1], shelf, slot } : { anchor: 'before', book_id: ids[0], shelf, slot };
  }
  if (mode === 'book') toast('In diesem Fach steht kein Buch – das Objekt bleibt fest an seinem Platz.');
  return { anchor: 'place', book_id: null, shelf, slot };
}
const rowFree = (shelf, exceptId) => { const r = S.deco.layout[shelf]; return !r || !r.decor || r.decor.id === exceptId; };
async function saveDecor(d, upd) {
  const old = { anchor: d.anchor, book_id: d.book_id, shelf: d.shelf, slot: d.slot };
  Object.assign(d, upd); renderList();
  try { await api.patch('shelf_decor', { id: 'eq.' + d.id }, upd); }
  catch (e) { Object.assign(d, old); renderList(); throw e; }
}
async function addDecor(item, shelf) {
  if (!rowFree(shelf)) { toast('In Fach ' + (shelf + 1) + ' steht schon ein Objekt.', true); return; }
  const slot = (S.deco.layout[shelf] || { books: 0 }).books; // ans Ende des Fachs
  const [row] = await api.insert('shelf_decor', [{ item, ...anchorAt(null, shelf, slot, S.deco.addMode) }]);
  S.deco.rows.push(row); S.deco.sel = row.id;
  closeSheet(); renderList();
}
const curMode = (d) => (d.anchor === 'after' || d.anchor === 'before') && d.book_id ? 'book' : 'place';
async function moveDecor(dir) {
  const d = S.deco.rows.find((x) => x.id === S.deco.sel); if (!d) return;
  const p = S.deco.pos[d.id] || { shelf: d.shelf, slot: d.slot };
  const n = S.deco.layout.length;
  let shelf = p.shelf, slot = p.slot;
  if (dir === 'left') { if (slot === 0) return; slot--; }
  else if (dir === 'right') { if (slot >= (S.deco.layout[shelf]?.books || 0)) return; slot++; }
  else {
    const step = dir === 'up' ? -1 : 1;
    do { shelf += step; } while (shelf >= 0 && shelf < n && !rowFree(shelf, d.id));
    if (shelf < 0 || shelf >= n) { toast('Kein freies Fach ' + (step < 0 ? 'darüber.' : 'darunter.')); return; }
  }
  await saveDecor(d, anchorAt(d, shelf, slot, curMode(d)));
}
async function setAnchor(mode) {
  const d = S.deco.rows.find((x) => x.id === S.deco.sel); if (!d || curMode(d) === mode) return;
  const p = S.deco.pos[d.id] || { shelf: d.shelf, slot: d.slot };
  await saveDecor(d, anchorAt(d, p.shelf, p.slot, mode));
  toast(curMode(d) === 'book' ? 'Wandert jetzt mit dem Buch.' : 'Steht jetzt fest an diesem Platz.');
}
async function delDecor() {
  const id = S.deco.sel; if (!id) return;
  await api.remove('shelf_decor', { id: 'eq.' + id });
  S.deco.rows = S.deco.rows.filter((d) => d.id !== id); S.deco.sel = null; renderList();
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  if (el.classList.contains('scrim') && ev.target.closest('[data-stop]')) return;
  const act = el.dataset.act, v = el.dataset.v, id = el.dataset.id;
  guard(async () => {
    switch (act) {
      case 'tab': if ($('#layer').classList.contains('dock')) closeSheet(); S.tab = el.dataset.tab; savePrefs(); render(); window.scrollTo(0, 0); break;
      case 'status': S.filter.status = v; savePrefs(); render(); break;
      case 'fmt': S.filter.formats[v] = !S.filter.formats[v]; savePrefs(); render(); break;
      case 'layout': S.layout = v; savePrefs(); render(); break;
      case 'gridopt': S[v] = !S[v]; savePrefs(); render(); break;
      case 'period': S.stats.period = v; S.stats.anchor = today(); savePrefs(); render(); break;
      case 'colorby': S.stats.color = v; savePrefs(); render(); break;
      case 'prev': S.stats.anchor = shiftAnchor(S.stats.period, S.stats.anchor, -1); render(); break;
      case 'next': S.stats.anchor = shiftAnchor(S.stats.period, S.stats.anchor, 1); render(); break;
      case 'reload': boot(); break;
      case 'open': openBook(id); break;
      case 'decoedit': S.deco.edit = !S.deco.edit; S.deco.sel = null; renderList(); break;
      case 'decosel': S.deco.sel = S.deco.sel === id ? null : id; renderList(); break;
      case 'decoadd': openSheet(V.decoSheet(S, Number(v))); break;
      case 'decomode': S.deco.addMode = v; openSheet(V.decoSheet(S, Number(el.dataset.shelf))); break;
      case 'decoanchor': await setAnchor(v); break;
      case 'decopick': await addDecor(v, Number(el.dataset.shelf)); break;
      case 'decomove': await moveDecor(v); break;
      case 'decodel': await delDecor(); break;
      case 'closeSheet': closeSheet(); if (S.tab === 'reco') render(); break;
      case 'jump': { const t = $('#' + el.dataset.to); if (t && openSheetEl) openSheetEl.scrollTo({ top: t.offsetTop - 60, behavior: 'smooth' }); break; }
      case 'catadd': {
        if (ro()) break;
        el.disabled = true; el.textContent = '…';
        await addFromCatalog(catItem(el.dataset.src, el.dataset.k, Number(el.dataset.i)));
        if (S.openId) refreshCatalogViews(); else render();
        break;
      }
      case 'catview': {
        const it = catItem(el.dataset.src, el.dataset.k, Number(el.dataset.i)); if (!it) break;
        const own = V.ownedEntry(S, it);
        if (own) { openBook(own.id); break; }
        openPreview(it);
        break;
      }
      case 'catback': { const b = S.preview && S.preview.back; S.preview = null; if (b) openBook(b); else closeSheet(); break; }
      case 'pvadd': {
        const pv = S.preview; if (!pv || ro()) break;
        const info = pv.info || {};
        const it = { ...pv.item, title: info.title || pv.item.title, authors: info.authors || pv.item.authors, publisher: info.publisher || pv.item.publisher, year: info.year || pv.item.year, pages: info.pages || pv.item.pages };
        const r = await addBook({ isbn13: it.isbn, title: it.title, subtitle: info.subtitle || null, authors: it.authors || null, publisher: it.publisher || null, pub_year: it.year || null, pages: it.pages || null, description: info.description || null, language: info.language || null }, 'wishlist', 'hardcover');
        toast(r.dup ? 'Schon in deiner Bibliothek.' : '„' + it.title + '“ steht auf der Wunschliste.');
        S.preview = null; openBook(r.entry.id);
        break;
      }
      case 'catretry': { const e = entries().find((x) => x.id === S.openId); if (e) { if (el.dataset.src === 'author') fetchCat('author', V.authorOf(e.book), true); else fetchCat('pub', V.pubOf(e.book), true); refreshCatalogViews(); } break; }
      case 'favpub': { if (ro()) break; await toggleFav(el.dataset.name); refreshCatalogViews(); break; }
      case 'pubmore': S.pubMore = !S.pubMore; refreshCatalogViews(); break;
      case 'prizeyear': S.prizeYear = Number(v); render(); break;
      case 'prizekind': S.prizeKind = v; S.prizeYear = 0; S.prizeAll = false; render(); break;
      case 'prizeall': S.prizeAll = !S.prizeAll; render(); break;
      case 'favfilter': S.favFilter = v || ''; render(); break;
      case 'phasesfold': S.phasesOpen = !el.parentElement.open; break;
      case 'blurb': { const d = $('#blurb'); const open = d.classList.toggle('open'); el.textContent = open ? 'Weniger anzeigen' : 'Mehr anzeigen'; break; }
      case 'day': {
        const date = el.dataset.date, byId = new Map(entries().map((u) => [u.id, u]));
        openSheet(V.daySheet(S, date, dailyMap(entries(), S.logs).get(date), byId)); break;
      }
      case 'abandonopen': {
        const e = entries().find((x) => x.id === id); if (!e) break;
        openAbandon(e); break;
      }
      case 'settings': openSheet(V.settingsSheet(S)); break;
      case 'add': S.add.tab = 'scan'; S.add.busy = false; openSheet(V.addSheet(S)); break;
      case 'addtab': stopScanner(); S.add.tab = v; S.add.busy = false; openSheet(V.addSheet(S)); break;
      case 'camstart': {
        const video = $('#vid');
        try { await startScanner(video, (isbn) => guard(() => onScanCode(isbn)), (t) => scanMsg(t)); }
        catch (e) { scanMsg(cameraHelp(e), 'bad'); }
        break;
      }
      case 'discard': $('#scanResult').innerHTML = ''; S.add.busy = false; scanMsg('Bereit. Nächstes Buch scannen.'); break;
      case 'rate': {
        const n = Number(el.dataset.n), form = el.closest('form'), inp = form.elements.rating;
        inp.value = Number(inp.value) === n ? '' : n;
        $$('.stars button', form).forEach((b, i) => b.classList.toggle('on', i < Number(inp.value || 0)));
        break;
      }
      case 'logpage': {
        const inp = $(`[data-pg="${id}"]`); await saveLog(id, inp.value); render(); break;
      }
      case 'sheetlog': { await saveLog(id, $('#logpg').value); render(); openBook(id); break; }
      case 'quicklog': {
        const e = entries().find((x) => x.id === S.openId); if (!e) break;
        const cur = lastPage(S.logs, e.id);
        const target = el.dataset.n === 'done' ? (e.book.pages || cur) : cur + Number(el.dataset.n);
        await saveLog(e.id, target); render(); openBook(e.id); break;
      }
      case 'alllogs': S.allLogs = id; openBook(id); break;
      case 'dellog': {
        if (ro()) break;
        const l = S.logs.find((x) => x.id === id); if (!l) break;
        if (!window.confirm(`Lese-Eintrag vom ${deDate(l.log_date)} (bis Seite ${l.page_to}, +${l.pages_read} S.) löschen?`)) break;
        const e = await deleteLog(id); if (!e) break;
        const pages = e.book.pages || 0;
        const stillDone = pages && S.logs.some((x) => x.user_book_id === e.id && x.page_to >= pages);
        if (e.status === 'finished' && pages && !stillDone && window.confirm('Damit ist das Buch nicht mehr zu Ende gelesen. Status wieder auf „Lese ich“ setzen?')) await unfinish(e.id);
        toast('Eintrag gelöscht.'); render(); openBook(e.id); break;
      }
      case 'unfinish': {
        const e = entries().find((x) => x.id === id); if (!e || ro()) break;
        if (!window.confirm('„Gelesen“ zurücknehmen? Das Buch steht dann wieder auf „Lese ich“, das Enddatum wird entfernt.')) break;
        await unfinish(id);
        const last = S.logs.filter((x) => x.user_book_id === id).sort((a, b) => (a.log_date < b.log_date ? 1 : -1))[0];
        if (last && e.book.pages && last.page_to >= e.book.pages && window.confirm(`Auch den letzten Lese-Eintrag vom ${deDate(last.log_date)} (bis Seite ${last.page_to}) löschen?`)) await deleteLog(last.id);
        toast('Wieder auf „Lese ich“.'); render(); openBook(id); break;
      }
      case 'delentry': {
        if (!window.confirm('Dieses Buch aus deiner Bibliothek entfernen? Leselogs dazu werden ebenfalls gelöscht.')) break;
        await api.remove('user_books', { id: 'eq.' + id });
        S.ub = S.ub.filter((u) => u.id !== id); S.logs = S.logs.filter((l) => l.user_book_id !== id);
        closeSheet(); render(); toast('Entfernt.'); break;
      }
      case 'viewuser': {
        S.viewUser = id; const p = S.profiles.find((x) => x.id === id); S.viewName = p ? p.display_name : '';
        closeSheet(); S.loaded = false; render(); await loadUser(id); S.loaded = true; render(); break;
      }
      case 'logout': api.signOut(); closeSheet(); S.loaded = false; S.ub = []; S.logs = []; S.loginError = ''; render(); break;
      case 'export': {
        const cols = ['isbn13', 'title', 'authors', 'publisher', 'pub_year', 'pages', 'status', 'format', 'rating', 'started_at', 'finished_at', 'purchase_price', 'purchase_date', 'category', 'reading_series', 'notes'];
        download('buecher-' + today() + '.csv', toCsv(entries().map((e) => ({ ...e, ...e.book, isbn13: e.book.isbn13 })), cols)); break;
      }
      case 'enrich': await enrich($('#setOut')); break;
    }
  });
});

document.addEventListener('submit', (ev) => {
  const form = ev.target.closest('form[data-form]'); if (!form) return;
  ev.preventDefault();
  const kind = form.dataset.form, fd = new FormData(form);
  guard(async () => {
    if (kind === 'login') {
      S.loginEmail = String(fd.get('email')).trim(); S.loginBusy = true; S.loginError = ''; render();
      try { await api.signIn(String(fd.get('email')).trim(), String(fd.get('password'))); S.loginBusy = false; await boot(); }
      catch (e) { S.loginBusy = false; S.loginError = e.status === 400 ? 'E-Mail oder Passwort stimmt nicht.' : errMsg(e); render(); }
    } else if (kind === 'entry') {
      const id = form.dataset.id, e = entries().find((x) => x.id === id), val = (k) => { const s = String(fd.get(k) ?? '').trim(); return s === '' ? null : s; };
      const upd = {
        status: fd.get('status'), format: fd.get('format'), rating: val('rating') ? Number(val('rating')) : null,
        started_at: val('started_at'), finished_at: val('finished_at'), purchase_price: val('purchase_price') ? Number(val('purchase_price')) : null,
        purchase_date: val('purchase_date'), category: val('category'), reading_series: val('reading_series'), notes: val('notes')
      };
      if (upd.status === 'finished' && !upd.finished_at) upd.finished_at = today();
      if (upd.status === 'reading' || upd.status === 'shelf' || upd.status === 'wishlist') upd.finished_at = null; // kein Enddatum ohne Abschluss
      if ((upd.status === 'reading' || upd.status === 'finished') && !upd.started_at) upd.started_at = upd.finished_at || today();
      await patchEntry(id, upd);
      const bk = { title: val('b_title') || e.book.title, subtitle: val('b_subtitle'), authors: val('b_authors'), pages: val('b_pages') ? Number(val('b_pages')) : null, pub_year: val('b_year') ? Number(val('b_year')) : null, publisher: val('b_publisher'), description: val('b_description') };
      if (['title', 'subtitle', 'authors', 'pages', 'pub_year', 'publisher', 'description'].some((k) => (e.book[k] ?? null) !== bk[k])) { const [row] = await api.patch('books', { id: 'eq.' + e.book.id }, bk); S.books.set(row.id, row); }
      toast('Gespeichert.'); closeSheet(); render();
    } else if (kind === 'abandon') {
      const id = form.dataset.id, e = entries().find((x) => x.id === id); if (!e) return;
      const date = String(fd.get('date') || today());
      const upd = { status: 'abandoned', finished_at: date, abandon_reason: String(fd.get('reason') || '') || null, notes: String(fd.get('note') || '').trim() || null };
      const st = String(fd.get('started') || ''); if (st && st <= date) upd.started_at = st;
      if (!e.started_at && !upd.started_at) upd.started_at = date;
      const rt = String(fd.get('rating') || ''); if (rt) upd.rating = Number(rt);
      if (form.dataset.tracked !== '1') {
        // Ohne Lese-Log: Seiten als einen Log-Eintrag am Abbruchtag erfassen
        const pg = Math.round(Number(fd.get('page')) || 0);
        if (pg > 0) {
          const [row] = await api.upsert('reading_logs', [{ user_id: S.me.id, user_book_id: id, log_date: date, page_to: pg, pages_read: pg }], 'user_book_id,log_date');
          const i = S.logs.findIndex((l) => l.user_book_id === id && l.log_date === date);
          if (i >= 0) S.logs[i] = row; else S.logs.push(row);
        }
      }
      await patchEntry(id, upd);
      closeSheet(); render(); toast('Als abgebrochen gespeichert.');
    } else if (kind === 'manual-isbn') {
      const isbn = normalizeIsbn(fd.get('isbn')); if (!isbn13Valid(isbn)) { scanMsg('Ungültige ISBN.', 'bad'); return; }
      await onScanCode(isbn);
    } else if (kind === 'found') {
      const { isbn, info, known } = S.add.last;
      const book = { isbn13: isbn, title: String(fd.get('title')).trim(), authors: String(fd.get('authors')).trim() || null, pages: Number(fd.get('pages')) || null, pub_year: Number(fd.get('year')) || null,
        subtitle: info.subtitle, publisher: info.publisher, language: info.language, categories: info.categories, description: info.description, cover_path: info.coverPath || (known && known.cover_path) || null };
      const r = await addBook(book, S.add.defStatus, S.add.defFormat);
      $('#scanResult').innerHTML = ''; S.add.busy = false;
      scanMsg(r.dup ? 'Schon in deiner Bibliothek.' : 'Hinzugefügt: ' + book.title + '. Nächstes Buch scannen.', 'ok');
      render();
    } else if (kind === 'bulk') {
      const list = extractIsbns(fd.get('isbns')), out = $('#bulkOut');
      if (!list.length) { out.textContent = 'Keine gültigen ISBNs gefunden.'; return; }
      let added = 0, dup = 0, unknown = [];
      for (let i = 0; i < list.length; i++) {
        out.textContent = 'Verarbeite ' + (i + 1) + ' von ' + list.length + ' …';
        const isbn = list[i], known = [...S.books.values()].find((b) => b.isbn13 === isbn);
        let info = null;
        if (!known) { try { info = await api.lookupIsbn(isbn); } catch { info = null; } await sleep(300); }
        const book = known ? known : { isbn13: isbn, title: info && info.found ? info.title : '[ergänzen] ISBN ' + isbn, subtitle: info && info.subtitle, authors: info && info.authors, publisher: info && info.publisher,
          pub_year: info && info.year, pages: info && info.pages, language: info && info.language, categories: info && info.categories, description: info && info.description, cover_path: info && info.coverPath };
        if (!known && !(info && info.found)) unknown.push(isbn);
        const r = await addBook(known ? { isbn13: isbn } : book, S.add.defStatus, S.add.defFormat);
        if (r.dup) dup++; else added++;
      }
      out.textContent = added + ' hinzugefügt' + (dup ? ', ' + dup + ' schon vorhanden' : '') + (unknown.length ? '. Ohne Daten (bitte ergänzen): ' + unknown.join(', ') : '.');
      render();
    } else if (kind === 'profile') {
      const name = String(fd.get('name')).trim(); await api.patch('profiles', { id: 'eq.' + S.me.id }, { display_name: name });
      S.me.name = name; const p = S.profiles.find((x) => x.id === S.me.id); if (p) p.display_name = name; toast('Name gespeichert.'); render();
    }
  });
});

// Foto verkleinern (längste Seite max. px) und als JPEG liefern
async function shrinkImage(file, max) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Bild nicht lesbar')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
  } finally { URL.revokeObjectURL(url); }
}
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.name === 'status' && t.value === 'abandoned' && t.closest('form[data-form=entry]')) {
    const e = entries().find((x) => x.id === t.closest('form').dataset.id);
    if (e && e.status !== 'abandoned') { openAbandon(e); return; }
  }
  if (t.id === 'defStatus') S.add.defStatus = t.value;
  else if (t.id === 'defFormat') S.add.defFormat = t.value;
  else if (t.id === 'photoIn' && t.files[0]) {
    guard(async () => { scanMsg('Foto wird ausgewertet …'); const isbn = await decodePhoto(t.files[0]); t.value = ''; if (isbn) await onScanCode(isbn); else scanMsg('Im Foto wurde kein Barcode erkannt. Näher ran, scharf stellen.', 'bad'); });
  } else if (t.dataset && t.dataset.cover && t.files[0]) {
    const file = t.files[0], bid = t.dataset.cover;
    guard(async () => {
      toast('Cover wird hochgeladen …');
      const blob = await shrinkImage(file, 700);
      const b = S.books.get(bid); const path = b.isbn13 + '-' + Date.now().toString(36) + '.jpg';
      await api.uploadCover(path, blob);
      const [row] = await api.patch('books', { id: 'eq.' + bid }, { cover_path: path, cover_color: null });
      S.books.set(bid, row); colorTried.delete(bid);
      toast('Cover gespeichert.'); render(); if (S.openId) openBook(S.openId);
    });
  } else if (t.id === 'csvIn' && t.files[0]) {
    guard(async () => { await importCsv(t.files[0], $('#csvOut')); t.value = ''; });
  }
});
document.addEventListener('input', debounce((ev) => {
  if (ev.target.id === 'q') { S.filter.q = ev.target.value; renderList(); }
}, 150));

window.addEventListener('resize', debounce(() => {
  if (!S.loaded) return;
  if (layoutFor(window.innerWidth) !== LAY) render(); // Drehen: Seitenleiste/Spalte neu aufbauen
  else if (S.tab === 'shelf' && S.layout === 'shelf') renderList();
}, 200));

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();
