// Reine Hilfsfunktionen (ohne Netzwerk), damit sie sich testen lassen.

export function isbn13Valid(s) {
  if (!/^97[89]\d{10}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(s[i]) * (i % 2 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(s[12]);
}

export function normalizeIsbn(raw) {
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
export function decodeXml(t) {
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
export function parseMarc(xml) {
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
export function mergeInfos(list) {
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
export function htmlToText(html) {
  let t = String(html || '');
  const body = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(t); if (body) t = body[1];
  t = t.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ');
  t = decodeXml(t).replace(/&nbsp;/g, ' ').replace(/&#?\w+;/g, ' ');
  return t.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ===== Katalog: Werke einer Person, Neuerscheinungen eines Verlags (DNB, MARC21-xml) =====
export function splitRecords(xml) {
  return String(xml || '').split(/<record\s+xmlns="http:\/\/www\.loc\.gov\/MARC21\/slim"[^>]*>/).slice(1);
}
export function numberOfRecords(xml) {
  const m = /<numberOfRecords>(\d+)<\/numberOfRecords>/.exec(String(xml || ''));
  return m ? Number(m[1]) : 0;
}
const control = (rec, tag) => { const m = new RegExp('<(?:\\w+:)?controlfield[^>]*tag="' + tag + '"[^>]*>([^<]*)<').exec(rec); return m ? m[1] : ''; };
export const titleKey = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');

// Kurzfassung eines Datensatzes
export function briefRecord(rec) {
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
export function authorWorks(xmls, name, nowYm) {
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
export function publisherNews(xmls, nowYm, months = 24) {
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
export function publisherQueryName(p) {
  return String(p || '').replace(/\b(e-?book|taschenbuch|verlag(?:sgruppe)?|gmbh|& co\.? kg|kg|ag|literaturverlag|buchverlag)\b/gi, ' ')
    .replace(/\s*[,;].*$/, '').replace(/\s+/g, ' ').trim();
}
// „Heinz Strunk“ -> „Strunk, Heinz“
export function dnbName(n) {
  n = String(n || '').split(/[,;]| und /)[0].trim();
  const p = n.split(/\s+/); if (p.length < 2) return n;
  return p[p.length - 1] + ', ' + p.slice(0, -1).join(' ');
}
