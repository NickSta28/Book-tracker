// Automatisch erzeugt aus parse.js + handler.ts (siehe build.sh). Nicht von Hand ändern.
// Reine Hilfsfunktionen (ohne Netzwerk), damit sie sich testen lassen.

function isbn13Valid(s) {
  if (!/^97[89]\d{10}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(s[i]) * (i % 2 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(s[12]);
}

function normalizeIsbn(raw) {
  const s = String(raw || '').replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{9}[\dX]$/.test(s)) {
    const core = '978' + s.slice(0, 9);
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(core[i]) * (i % 2 ? 3 : 1);
    return core + ((10 - (sum % 10)) % 10);
  }
  return s;
}

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
function decodeXml(t) {
  return String(t || '')
    .replace(/&(amp|lt|gt|quot|apos);/g, (m) => ENT[m])
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function fields(xml, tag) {
  const out = [];
  const re = new RegExp('<(?:\\w+:)?datafield[^>]*tag="' + tag + '"[^>]*>([\\s\\S]*?)</(?:\\w+:)?datafield>', 'g');
  let m;
  while ((m = re.exec(xml))) out.push(m[1]);
  return out;
}
function sub(block, code) {
  const re = new RegExp('<(?:\\w+:)?subfield[^>]*code="' + code + '"[^>]*>([\\s\\S]*?)</(?:\\w+:)?subfield>', 'g');
  const out = [];
  let m;
  while ((m = re.exec(block))) out.push(decodeXml(m[1]).trim());
  return out;
}
const clean = (s) => String(s || '').replace(/[¬\u0098\u009C]/g, '').replace(/\s+[/:;,]\s*$/, '').replace(/\s+/g, ' ').trim();
const flipName = (n) => {
  n = clean(n);
  const i = n.indexOf(',');
  return i > 0 ? (n.slice(i + 1).trim() + ' ' + n.slice(0, i).trim()).trim() : n;
};

// DNB liefert MARC21-XML. Wir lesen Titel (245), Autor (100/700), Verlag/Jahr (264/260),
// Umfang (300) und Sprache (041).
function parseMarc(xml) {
  if (!xml || !/datafield/.test(xml)) return null;
  const f245 = fields(xml, '245')[0];
  if (!f245) return null;
  const title = clean((sub(f245, 'a')[0] || ''));
  if (!title) return null;
  const subtitle = clean(sub(f245, 'b')[0] || '');
  const authors = [];
  const f100 = fields(xml, '100')[0];
  if (f100 && sub(f100, 'a')[0]) authors.push(flipName(sub(f100, 'a')[0]));
  fields(xml, '700').forEach((b) => {
    const role = sub(b, '4')[0] || '';
    if ((role === 'aut' || role === '') && sub(b, 'a')[0]) {
      const n = flipName(sub(b, 'a')[0]);
      if (!authors.includes(n) && role === 'aut') authors.push(n);
    }
  });
  const pub = fields(xml, '264')[0] || fields(xml, '260')[0] || '';
  const publisher = clean(sub(pub, 'b')[0] || '');
  const yr = (sub(pub, 'c')[0] || '').match(/\d{4}/);
  const ext = fields(xml, '300')[0] || '';
  const pg = (sub(ext, 'a')[0] || '').match(/(\d{1,5})\s*(?:Seiten|S\.|Pages|p\b)/i);
  const lang = (fields(xml, '041')[0] && sub(fields(xml, '041')[0], 'a')[0]) || '';
  // Inhaltstext: direkt (520) oder als Link vom Verlag/VLB (856 mit $3 „Inhaltstext“)
  const abstract = fields(xml, '520').map((b) => sub(b, 'a').join(' ')).join(' ').trim();
  let descUrl;
  for (const b of fields(xml, '856')) {
    const label = sub(b, '3').join(' ');
    const u = sub(b, 'u')[0];
    if (u && /inhaltstext|klappentext|beschreibung/i.test(label)) { descUrl = u; break; }
  }
  return {
    title,
    subtitle: subtitle || undefined,
    authors: authors.join(', ') || undefined,
    publisher: publisher || undefined,
    year: yr ? Number(yr[0]) : undefined,
    pages: pg ? Number(pg[1]) : undefined,
    language: lang || undefined,
    description: abstract ? clean(abstract) : undefined,
    descUrl,
    source: 'dnb'
  };
}

// Mehrere Quellen zusammenführen: erste Quelle mit Wert gewinnt je Feld.
function mergeInfos(list) {
  const keys = ['title', 'subtitle', 'authors', 'publisher', 'year', 'pages', 'language', 'categories', 'description', 'coverUrl'];
  const out = {};
  const used = [];
  for (const info of list.filter(Boolean)) {
    used.push(info.source);
    for (const k of keys) if (out[k] == null && info[k] != null && info[k] !== '') out[k] = info[k];
  }
  out.sources = used;
  return out;
}

// HTML (z. B. Inhaltstext-Seite der DNB oder Google-Beschreibung) in lesbaren Text umwandeln
function htmlToText(html) {
  let t = String(html || '');
  const body = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(t); if (body) t = body[1];
  t = t.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ');
  t = decodeXml(t).replace(/&nbsp;/g, ' ').replace(/&#?\w+;/g, ' ');
  return t.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ===== Katalog: Werke einer Person, Neuerscheinungen eines Verlags (DNB, MARC21-xml) =====
function splitRecords(xml) {
  return String(xml || '').split(/<record\s+xmlns="http:\/\/www\.loc\.gov\/MARC21\/slim"[^>]*>/).slice(1);
}
function numberOfRecords(xml) {
  const m = /<numberOfRecords>(\d+)<\/numberOfRecords>/.exec(String(xml || ''));
  return m ? Number(m[1]) : 0;
}
const control = (rec, tag) => { const m = new RegExp('<(?:\\w+:)?controlfield[^>]*tag="' + tag + '"[^>]*>([^<]*)<').exec(rec); return m ? m[1] : ''; };
const titleKey = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');

// Kurzfassung eines Datensatzes
function briefRecord(rec) {
  const f245 = fields(rec, '245')[0] || '';
  const title = clean((sub(f245, 'a')[0] || '').replace(/\s*\[[^\]]*\]/g, ''));
  if (!title) return null;
  let isbn = '';
  for (const b of fields(rec, '020')) {
    for (const a of sub(b, 'a')) { const n = normalizeIsbn(a); if (isbn13Valid(n)) { isbn = n; break; } }
    if (isbn) break;
  }
  const people = [];
  const f100 = fields(rec, '100')[0];
  if (f100 && sub(f100, 'a')[0]) people.push({ name: flipName(sub(f100, 'a')[0]), role: sub(f100, '4')[0] || 'aut' });
  fields(rec, '700').forEach((b) => { if (sub(b, 'a')[0]) people.push({ name: flipName(sub(b, 'a')[0]), role: sub(b, '4')[0] || '' }); });
  const pub = fields(rec, '264')[0] || fields(rec, '260')[0] || '';
  const yr = (sub(pub, 'c')[0] || '').match(/\d{4}/);
  const pg = (sub(fields(rec, '300')[0] || '', 'a')[0] || '').match(/(\d{1,5})\s*(?:Seiten|S\.)/i);
  const f008 = control(rec, '008');
  const lang = (fields(rec, '041')[0] && sub(fields(rec, '041')[0], 'a')[0]) || f008.slice(35, 38) || '';
  let wn = '';
  for (const b of fields(rec, '653')) { const m = /\(VLB-WN\)(\d{4})/.exec(sub(b, 'a').join(' ')); if (m) { wn = m[1]; break; } }
  const planned = ((fields(rec, '263')[0] && sub(fields(rec, '263')[0], 'a')[0]) || '').replace(/\D/g, '');
  const created = /^\d{6}/.test(f008) ? '20' + f008.slice(0, 4) : '';
  const ym = planned.length >= 6 ? planned.slice(0, 6) : created;
  const f240 = fields(rec, '240')[0];
  const origLang = (fields(rec, '041')[0] && sub(fields(rec, '041')[0], 'h')[0]) || '';
  return {
    isbn, title, subtitle: clean(sub(f245, 'b')[0] || '') || undefined,
    authors: people.filter((p) => p.role === 'aut').map((p) => p.name),
    people, publisher: clean(sub(pub, 'b')[0] || '') || undefined,
    year: yr ? Number(yr[0]) : undefined, pages: pg ? Number(pg[1]) : undefined,
    lang, origLang, wn, ym: ym ? ym.slice(0, 4) + '-' + ym.slice(4, 6) : '', original: f240 ? clean(sub(f240, 'a')[0] || '') : ''
  };
}

const sameName = (a, b) => titleKey(a) === titleKey(b);
// Werke einer Person: nur deutsche Buchausgaben, je Titel einmal (älteste Ausgabe = Erscheinungsjahr)
function authorWorks(xmls, name, nowYm) {
  const groups = new Map(), originals = new Set(), origLangs = new Set();
  for (const xml of xmls) for (const rec of splitRecords(xml)) {
    const r = briefRecord(rec); if (!r || !r.isbn) continue;
    if (!r.authors.some((a) => sameName(a, name))) continue;
    if (r.lang && r.lang !== 'ger') continue;
    if (r.wn && !/^[12]/.test(r.wn)) continue; // Kalender, Hörbücher, Non-Books raus
    if (nowYm && r.ym && r.ym > nowYm && !r.year) continue;
    if (r.original) originals.add(titleKey(r.original));
    if (r.origLang) origLangs.add(r.origLang);
    const k = titleKey(r.title);
    const g = groups.get(k);
    if (!g) { groups.set(k, { ...r, firstYear: r.year }); continue; }
    if (r.year && (!g.firstYear || r.year < g.firstYear)) g.firstYear = r.year;
    // bevorzugt gebundene Ausgabe (WN 1…), sonst die neueste
    const better = (r.wn.startsWith('1') && !g.wn.startsWith('1')) || (r.wn[0] === g.wn[0] && (r.year || 0) > (g.year || 0));
    if (better) groups.set(k, { ...r, firstYear: g.firstYear });
  }
  const nowY = nowYm ? Number(nowYm.slice(0, 4)) : 9999;
  const works = [...groups.values()].filter((g) => !(g.firstYear > nowY)).map((g) => ({
    isbn: g.isbn, title: g.title, subtitle: g.subtitle, year: g.firstYear || g.year, publisher: g.publisher, pages: g.pages, lang: 'ger'
  })).sort((a, b) => (b.year || 0) - (a.year || 0));
  return { works, originals: [...originals], origLangs: [...origLangs] };
}

// Neuerscheinungen eines Verlags: Erzählende Literatur (WN 111x, gebunden/broschiert), erschienen in den letzten 24 Monaten
function publisherNews(xmls, nowYm, months = 24) {
  const [y, m] = nowYm.split('-').map(Number);
  const from = new Date(y, m - 1 - months, 1), fromYm = from.getFullYear() + '-' + String(from.getMonth() + 1).padStart(2, '0');
  const seen = new Set(), out = [];
  for (const xml of xmls) for (const rec of splitRecords(xml)) {
    const r = briefRecord(rec); if (!r || !r.isbn) continue;
    if (!/^1(11)\d$/.test(r.wn)) continue;
    if (r.lang && r.lang !== 'ger') continue;
    if (!r.ym || r.ym > nowYm || r.ym < fromYm) continue;
    const k = titleKey(r.title); if (seen.has(k)) continue; seen.add(k);
    out.push({ isbn: r.isbn, title: r.title, subtitle: r.subtitle, authors: r.authors.join(', '), publisher: r.publisher, year: r.year, pages: r.pages, ym: r.ym });
  }
  return out.sort((a, b) => (a.ym < b.ym ? 1 : a.ym > b.ym ? -1 : 0));
}

// Verlagsname für die Suche: Zusätze wie „E-Book“, „Verlag“, „GmbH“ entfernen
function publisherQueryName(p) {
  return String(p || '').replace(/\b(e-?book|taschenbuch|verlag(?:sgruppe)?|gmbh|& co\.? kg|kg|ag|literaturverlag|buchverlag)\b/gi, ' ')
    .replace(/\s*[,;].*$/, '').replace(/\s+/g, ' ').trim();
}
// „Heinz Strunk“ -> „Strunk, Heinz“
function dnbName(n) {
  n = String(n || '').split(/[,;]| und /)[0].trim();
  const p = n.split(/\s+/); if (p.length < 2) return n;
  return p[p.length - 1] + ', ' + p.slice(0, -1).join(' ');
}

// ===== Handler (Deno / Supabase Edge Function) =====
// deno-lint-ignore-file no-explicit-any

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function getText(url: string, ms = 6000, retries = 1): Promise<{ ok: boolean; status: number; text: string }> {
  const r = await getOnce(url, ms);
  if (!r.ok && (r.status === 429 || r.status >= 500) && retries > 0) {
    await new Promise((res) => setTimeout(res, 1200));
    return getText(url, ms, retries - 1);
  }
  return r;
}

async function getOnce(url: string, ms: number): Promise<{ ok: boolean; status: number; text: string }> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; buecher-tracker/1.0)', Accept: '*/*' } });
    return { ok: r.ok, status: r.status, text: r.ok ? await r.text() : '' };
  } catch (e) {
    return { ok: false, status: 0, text: '' };
  } finally {
    clearTimeout(t);
  }
}

async function viaDnb(isbn: string) {
  const url = 'https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&query=' +
    encodeURIComponent('num=' + isbn) + '&recordSchema=MARC21-xml&maximumRecords=1';
  const r = await getText(url);
  if (!r.ok) return { info: null, diag: r.status ? 'HTTP ' + r.status : 'nicht erreichbar' };
  const info = parseMarc(r.text);
  return { info, diag: info ? 'Treffer' : '0 Treffer' };
}

async function viaGoogle(isbn: string) {
  const key = Deno.env.get('GOOGLE_BOOKS_KEY');
  const url = 'https://www.googleapis.com/books/v1/volumes?q=isbn:' + isbn + '&maxResults=1' + (key ? '&key=' + key : '');
  const r = await getText(url);
  if (!r.ok) return { info: null, diag: r.status ? 'HTTP ' + r.status : 'nicht erreichbar' };
  let j: any = {};
  try { j = JSON.parse(r.text); } catch { /* leer */ }
  const g = j.items && j.items[0] && j.items[0].volumeInfo;
  if (!g) return { info: null, diag: '0 Treffer' };
  let th = g.imageLinks && (g.imageLinks.thumbnail || g.imageLinks.smallThumbnail);
  if (th) th = th.replace('http://', 'https://').replace('&edge=curl', '');
  return {
    info: {
      title: g.title, subtitle: g.subtitle, authors: (g.authors || []).join(', '), publisher: g.publisher,
      year: g.publishedDate ? Number(String(g.publishedDate).slice(0, 4)) || undefined : undefined,
      pages: g.pageCount || undefined, language: g.language, categories: (g.categories || []).join(', '),
      description: g.description ? htmlToText(g.description) : undefined,
      coverUrl: th, source: 'google'
    },
    diag: 'Treffer'
  };
}

async function viaOpenLibrary(isbn: string) {
  const r = await getText('https://openlibrary.org/api/books?bibkeys=ISBN:' + isbn + '&format=json&jscmd=data');
  if (!r.ok) return { info: null, diag: r.status ? 'HTTP ' + r.status : 'nicht erreichbar' };
  let j: any = {};
  try { j = JSON.parse(r.text); } catch { /* leer */ }
  const o = j['ISBN:' + isbn];
  if (!o) return { info: null, diag: '0 Treffer' };
  return {
    info: {
      title: o.title, subtitle: o.subtitle, authors: (o.authors || []).map((a: any) => a.name).join(', '),
      publisher: o.publishers && o.publishers[0] && o.publishers[0].name,
      year: o.publish_date ? Number(String(o.publish_date).slice(-4)) || undefined : undefined,
      pages: o.number_of_pages || undefined, coverUrl: 'https://covers.openlibrary.org/b/isbn/' + isbn + '-L.jpg?default=false',
      source: 'openlibrary'
    },
    diag: 'Treffer'
  };
}

// lobid.org (hbz-Verbundkatalog, deutschsprachige Bücher, JSON)
async function viaLobid(isbn: string) {
  const r = await getText('https://lobid.org/resources/search?q=isbn:' + isbn + '&format=json&size=1');
  if (!r.ok) return { info: null, diag: r.status ? 'HTTP ' + r.status : 'nicht erreichbar' };
  let j: any = {};
  try { j = JSON.parse(r.text); } catch { /* leer */ }
  const m = j.member && j.member[0];
  if (!m || !m.title) return { info: null, diag: '0 Treffer' };
  const authors = (m.contribution || []).filter((c: any) => (c.role && c.role.id || '').includes('aut')).map((c: any) => c.agent && c.agent.label).filter(Boolean);
  const yr = Number(String(m.publication && m.publication[0] && m.publication[0].startDate || '').slice(0, 4)) || undefined;
  const ext = String(m.extent || '');
  const pg = /(\d{2,4})\s*(S\.|Seiten)/.exec(ext);
  return {
    info: {
      title: m.title, subtitle: m.otherTitleInformation && m.otherTitleInformation[0],
      authors: authors.join(', ') || undefined,
      publisher: m.publication && m.publication[0] && m.publication[0].publishedBy && m.publication[0].publishedBy[0],
      year: yr, pages: pg ? Number(pg[1]) : undefined, source: 'lobid'
    },
    diag: 'Treffer'
  };
}

// Open Library Suche (zweiter Weg neben der Books-API)
async function viaOpenLibrarySearch(isbn: string) {
  const r = await getText('https://openlibrary.org/search.json?q=isbn:' + isbn + '&fields=key,title,subtitle,author_name,publisher,first_publish_year,number_of_pages_median,cover_i&limit=1');
  if (!r.ok) return { info: null, diag: r.status ? 'HTTP ' + r.status : 'nicht erreichbar' };
  let j: any = {};
  try { j = JSON.parse(r.text); } catch { /* leer */ }
  const d = j.docs && j.docs[0];
  if (!d || !d.title) return { info: null, diag: '0 Treffer' };
  return {
    info: {
      title: d.title, subtitle: d.subtitle, authors: (d.author_name || []).join(', ') || undefined,
      publisher: d.publisher && d.publisher[0], year: d.first_publish_year,
      pages: d.number_of_pages_median, coverUrl: d.cover_i ? 'https://covers.openlibrary.org/b/id/' + d.cover_i + '-L.jpg' : undefined,
      workKey: d.key, source: 'openlibrary-search'
    },
    diag: 'Treffer'
  };
}

// Klappentext aus Open Library (Werkbeschreibung), v. a. für englische Ausgaben ohne DNB-Datensatz
async function olDescription(isbn: string, workKey?: string): Promise<string | null> {
  let key = workKey;
  if (!key) {
    const e = await getText('https://openlibrary.org/isbn/' + isbn + '.json', 5000, 0);
    try { key = e.ok ? JSON.parse(e.text).works?.[0]?.key : undefined; } catch { /* leer */ }
  }
  if (!key || !/^\/works\/OL\d+W$/.test(key)) return null;
  const w = await getText('https://openlibrary.org' + key + '.json', 5000, 0);
  if (!w.ok) return null;
  let d: any;
  try { d = JSON.parse(w.text).description; } catch { return null; }
  let t = String((d && d.value) || d || '');
  t = t.split(/\r?\n-{3,}/)[0]                       // Quellen-/Link-Anhänge abschneiden
    .replace(/\[([^\]]+)\]\[\d+\]/g, '$1').replace(/\(\[source\]\[\d+\]\)/gi, '')
    .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, '$1').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  return t.length > 60 ? t : null;
}

// Cover einmal laden und im eigenen Speicher ablegen (schont die Quellen, funktioniert dauerhaft).
function toIsbn10(isbn: string): string | null {
  if (!isbn.startsWith('978')) return null;
  const core = isbn.slice(3, 12);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(core[i]) * (10 - i);
  const c = (11 - (sum % 11)) % 11;
  return core + (c === 10 ? 'X' : String(c));
}

// fetch mit hartem Zeitlimit (nichts darf den Dienst blockieren)
async function fetchT(url: string, ms: number, init: RequestInit = {}): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctl.signal }); } finally { clearTimeout(t); }
}

// Cover einmal laden und im eigenen Speicher ablegen. Höchstens ~18 s insgesamt, je Quelle 5 s.
async function cacheCover(isbn: string, candidates: string[], tried: string[]): Promise<string | null> {
  const base = Deno.env.get('SUPABASE_URL');
  const srv = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!base || !srv) { tried.push('kein Service-Key'); return null; }
  const t0 = Date.now();
  for (const u of candidates) {
    if (Date.now() - t0 > 18000) { tried.push('Zeitbudget erschöpft'); break; }
    const host = new URL(u).hostname.replace(/^(www|covers|images-na\.ssl-images-amazon)\./, '');
    try {
      const r = await fetchT(u, 5000, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; buecher-tracker/1.0)' } });
      if (!r.ok) { tried.push(host + ' ' + r.status); continue; }
      const type = r.headers.get('content-type') || '';
      if (!type.startsWith('image/')) { tried.push(host + ' kein Bild'); continue; }
      const buf = new Uint8Array(await r.arrayBuffer());
      if (buf.length < 2500) { tried.push(host + ' Platzhalter'); continue; }
      const path = isbn + '.jpg';
      const up = await fetchT(base + '/storage/v1/object/covers/' + path, 8000, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + srv, apikey: srv, 'Content-Type': type, 'x-upsert': 'true' },
        body: buf
      });
      if (up.ok) { tried.push(host + ' ok'); return path; }
      tried.push('Speichern ' + up.status);
    } catch { tried.push(host + ' Zeitüberschreitung'); }
  }
  return null;
}

// ===== Katalog: weitere Titel, Verlags-Neuerscheinungen =====
const SB_URL = () => Deno.env.get('SUPABASE_URL') || '';
const SB_KEY = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function cacheGet(key: string, maxAgeH: number): Promise<any> {
  try {
    const r = await fetchT(SB_URL() + '/rest/v1/catalog_cache?select=data,fetched_at&key=eq.' + encodeURIComponent(key), 4000, { headers: { apikey: SB_KEY(), Authorization: 'Bearer ' + SB_KEY() } });
    if (!r.ok) return null;
    const [row] = await r.json();
    if (!row || Date.now() - new Date(row.fetched_at).getTime() > maxAgeH * 3600e3) return null;
    return row.data;
  } catch { return null; }
}
async function cachePut(key: string, data: unknown) {
  try {
    await fetchT(SB_URL() + '/rest/v1/catalog_cache?on_conflict=key', 4000, {
      method: 'POST',
      headers: { apikey: SB_KEY(), Authorization: 'Bearer ' + SB_KEY(), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ key, data, fetched_at: new Date().toISOString() }])
    });
  } catch { /* egal */ }
}

// DNB drosselt parallele Abfragen: immer nacheinander, mit kurzer Pause und Wiederholung bei 429
async function dnbSearch(cql: string, start = 1, max = 100): Promise<{ ok: boolean; status: number; text: string }> {
  const url = 'https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&recordSchema=MARC21-xml&maximumRecords=' + max + '&startRecord=' + start + '&query=' + encodeURIComponent(cql);
  for (let i = 0; i < 3; i++) {
    const r = await getOnce(url, 15000);
    if (r.ok || (r.status !== 429 && r.status < 500 && r.status !== 0)) return r;
    await pause(1500 * (i + 1));
  }
  return { ok: false, status: 429, text: '' };
}
async function dnbAll(cql: string, maxPages: number): Promise<{ xmls: string[]; total: number; diag: string }> {
  const xmls: string[] = [];
  let total = 0, diag = 'ok';
  for (let p = 0; p < maxPages; p++) {
    if (p) await pause(400);
    const r = await dnbSearch(cql, p * 100 + 1, 100);
    if (!r.ok) { diag = 'DNB HTTP ' + r.status; break; }
    xmls.push(r.text);
    total = numberOfRecords(r.text);
    if ((p + 1) * 100 >= total) break;
  }
  return { xmls, total, diag };
}
const nowYm = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };

async function authorCatalog(name: string) {
  const { xmls, diag } = await dnbAll('per="' + dnbName(name) + '" and mat=books', 3);
  const { works, originals, origLangs } = authorWorks(xmls, name, nowYm());
  let english: any[] = [];
  // Englische Originale nur, wenn die Person aus dem Englischen übersetzt wird (oder gar keine deutschen Ausgaben hat)
  if (origLangs.includes('eng') || !works.length) {
    const r = await getText('https://openlibrary.org/search.json?author=' + encodeURIComponent(name) + '&fields=title,first_publish_year,language,isbn,author_name&limit=60', 8000);
    if (r.ok) {
      let j: any = {};
      try { j = JSON.parse(r.text); } catch { /* leer */ }
      const known = new Set([...works.map((w: any) => titleKey(w.title)), ...originals]);
      const seen = new Set<string>();
      for (const d of j.docs || []) {
        const langs: string[] = d.language || [];
        if (!langs.includes('eng') || langs.includes('ger')) continue;
        if (!(d.author_name || []).some((a: string) => titleKey(a) === titleKey(name))) continue;
        const k = titleKey(d.title); if (!k || known.has(k) || seen.has(k)) continue;
        const isbn = (d.isbn || []).map((x: string) => normalizeIsbn(x)).find((x: string) => isbn13Valid(x));
        if (!isbn) continue;
        seen.add(k);
        english.push({ isbn, title: d.title, year: d.first_publish_year, lang: 'eng' });
      }
      english = english.sort((a, b) => (b.year || 0) - (a.year || 0)).slice(0, 15);
    }
  }
  return { name, works: [...works, ...english].sort((a: any, b: any) => (b.year || 0) - (a.year || 0)).slice(0, 40), diag };
}

async function publisherCatalog(raw: string) {
  const q = publisherQueryName(raw);
  if (!q) return { name: raw, literary: false, items: [], diag: 'kein Name' };
  const y = new Date().getFullYear();
  const base = 'vlg="' + q + '" and mat=books and jhr>=' + (y - 1);
  const all = await dnbSearch(base, 1, 1); await pause(400);
  const lit = await dnbSearch(base + ' and sgt=B', 1, 1);
  if (!all.ok || !lit.ok) return { name: q, literary: false, items: [], diag: 'DNB HTTP ' + (all.ok ? lit.status : all.status), retry: true };
  const total = numberOfRecords(all.text), nLit = numberOfRecords(lit.text), ratio = total ? nLit / total : 0;
  const literary = nLit >= 3 && ratio >= 0.5;
  if (!literary) return { name: q, literary, ratio, total, items: [], diag: 'ok' };
  const xmls: string[] = [];
  let diag = 'ok';
  for (const yr of [y, y - 1]) {
    await pause(400);
    const r = await dnbAll('vlg="' + q + '" and sgt=B and mat=books and jhr=' + yr, 4);
    xmls.push(...r.xmls); if (r.diag !== 'ok') diag = r.diag;
    if (publisherNews(xmls, nowYm()).length >= 10) break;
  }
  return { name: q, literary, ratio, total, items: publisherNews(xmls, nowYm()).slice(0, 10), diag };
}

async function catalog(body: any) {
  const action = body.action, name = String(body.name || '').trim().slice(0, 120);
  if (!name) return json({ error: 'Name fehlt' }, 400);
  const key = action + ':' + titleKey(name);
  if (!body.fresh) { const c = await cacheGet(key, action === 'author' ? 24 * 14 : 24 * 3); if (c) return json({ ...c, cached: true }); }
  const data: any = action === 'author' ? await authorCatalog(name) : await publisherCatalog(name);
  if (data.diag === 'ok') await cachePut(key, data);
  console.log(JSON.stringify({ action, name, n: (data.works || data.items || []).length, diag: data.diag }));
  return json(data);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  let body: any = {};
  try { body = await req.json(); } catch { /* leer */ }
  if (body.action === 'author' || body.action === 'publisher') return catalog(body);
  const isbn = normalizeIsbn(body.isbn);
  if (!isbn13Valid(isbn)) return json({ error: 'Ungültige ISBN' }, 400);
  // Vorschau (ohne Cover-Speicherung): Ergebnis 30 Tage zwischenspeichern, schont DNB/Google
  if (body.cover === false && !body.fresh) { const c = await cacheGet('isbn:' + isbn, 24 * 30); if (c) return json({ ...c, cached: true }); }

  const [dnb, google, ol, ols] = await Promise.all([
    viaDnb(isbn), viaGoogle(isbn), viaOpenLibrary(isbn), viaOpenLibrarySearch(isbn)
  ]);
  const merged: any = mergeInfos([dnb.info, google.info, ol.info, ols.info]);
  // Klappentext: DNB-Inhaltstext (Verlagstext) bevorzugt, sonst Google
  let descDiag = merged.description ? 'ok' : 'keiner';
  const descUrl = dnb.info && (dnb.info as any).descUrl;
  if (descUrl && !(dnb.info as any).description) {
    try {
      const r = await fetchT(descUrl.replace(/^http:/, 'https:'), 5000, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; buecher-tracker/1.0)' } });
      let txt = '';
      if (r.ok) {
        const buf = new Uint8Array(await r.arrayBuffer());
        let raw: string;
        try { raw = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { raw = new TextDecoder('windows-1252').decode(buf); }
        txt = htmlToText(raw);
      }
      if (txt.length > 60) { merged.description = txt; descDiag = 'dnb'; }
      else descDiag = (merged.description ? 'google, ' : '') + 'dnb ' + r.status;
    } catch { descDiag = (merged.description ? 'google, ' : '') + 'dnb Zeitüberschreitung'; }
  } else if (merged.description) descDiag = (google.info && (google.info as any).description === merged.description) ? 'google' : 'dnb';
  if (!merged.description && !dnb.info) {
    const od = await olDescription(isbn, ols.info && (ols.info as any).workKey).catch(() => null);
    if (od) { merged.description = od; descDiag = (descDiag === 'keiner' ? '' : descDiag + ', ') + 'openlibrary'; }
  }
  delete merged.workKey;
  if (merged.description && merged.description.length > 4000) merged.description = merged.description.slice(0, 4000).replace(/\s+\S*$/, '') + ' …';
  delete merged.descUrl;
  const covers: string[] = ['https://portal.dnb.de/opac/mvb/cover?isbn=' + isbn];
  [google.info, ol.info, ols.info].forEach((i: any) => { if (i && i.coverUrl) covers.push(i.coverUrl); });
  covers.push('https://covers.openlibrary.org/b/isbn/' + isbn + '-L.jpg?default=false');
  covers.push('https://books.google.com/books/content?vid=ISBN' + isbn + '&printsec=frontcover&img=1&zoom=1');
  const i10 = toIsbn10(isbn);
  if (i10) covers.push('https://images-na.ssl-images-amazon.com/images/P/' + i10 + '.01.LZZZZZZZ.jpg');
  const coverTried: string[] = [];
  const coverPath = body.cover === false ? null : await cacheCover(isbn, [...new Set(covers)].slice(0, 6), coverTried);
  if (body.cover === false) coverTried.push('übersprungen');
  delete merged.coverUrl;

  const diag = { cover: coverPath ? 'ok' : coverTried.join(', ') || 'keine Quelle', text: descDiag, dnb: dnb.diag, google: google.diag, openlibrary: ol.diag, 'openlibrary-suche': ols.diag };
  console.log(JSON.stringify({ isbn, found: !!merged.title, diag }));
  const out = { isbn, found: !!merged.title, ...merged, coverPath, diag };
  if (body.cover === false && out.found && merged.description) await cachePut('isbn:' + isbn, out);
  return json(out);
});
