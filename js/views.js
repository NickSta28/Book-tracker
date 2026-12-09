// Darstellung: baut HTML aus dem Zustand. Alle Texte werden maskiert.
import { esc, hashStr, textOn, luminance, MONTHS, MONTHS_SHORT, deDate, deShort, num, isoWeek, parseDate, addDays, diffDays, today } from './util.js';
import { coverUrl } from './api.js';
import { analyze } from './reco.js';
import { APP_VERSION, APP_DATE } from './version.js';
import { PRIZES, PRIZE_META, PRIZE_KINDS, STAGE, prizeOf, prizesOf, prizeLabel, prizeYears, stampHtml } from './prizes.js';
import { DECOR, layoutShelf, decorSrc, decorH, decorInfo, onBook } from './decor.js';
import { dailyMap, bookPace, periodRange, summarize, categoryColors, catOf, FORMAT_COLORS, FORMAT_LABELS, OTHER_COLOR, lastPage } from './stats.js';

// Feste Kategorien (je Buch genau eine); eigene, ältere Werte bleiben auswählbar
export const CATEGORY_GROUPS = {
  Literatur: ['Gegenwartsliteratur', 'Klassiker und Moderne', 'Lyrik', 'Essay', 'Erzählungen', 'Literatur in Übersetzung'],
  Genre: ['Krimi und Thriller', 'Historischer Roman', 'SciFi, Dystopie und Fantasy', 'Humor und Satire'],
  Sachbuch: ['Geschichte', 'Biografie und Memoir', 'Politik und Gesellschaft', 'Philosophie', 'Wirtschaft und Finanzen', 'Naturwissenschaft', 'Reise und Natur', 'Sport', 'Kunst und Kultur'],
  Sonstiges: ['Kinderbuch', 'Ratgeber', 'Kochen und Wein', 'Comic und Graphic Novel']
};
function catOptions(cur) {
  const all = Object.values(CATEGORY_GROUPS).flat();
  const own = cur && !all.includes(cur) ? `<optgroup label="Bisher"><option value="${esc(cur)}" selected>${esc(cur)}</option></optgroup>` : '';
  return own + Object.entries(CATEGORY_GROUPS).map(([g, l]) => `<optgroup label="${g}">${l.map((c) => `<option value="${esc(c)}" ${c === cur ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup>`).join('');
}
export const STATUS = { wishlist: 'Wunschliste', shelf: 'Regal', reading: 'Lese ich', finished: 'Gelesen', abandoned: 'Abgebrochen' };
const FALLBACK = ['#2F5D4E', '#8A3B33', '#3F5B7A', '#5A3A55', '#4B5D3A', '#6B4A2E', '#2B2B2B', '#8C6213'];
export const colorOf = (b) => b.cover_color || FALLBACK[hashStr(b.title || '') % FALLBACK.length];

const ICON = {
  books: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4v16M10 4v16M15.5 5.5l3.5 14"/></svg>',
  chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V11M12 20V5M19 20v-6"/></svg>',
  pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  ebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M11 17.5h2"/></svg>',
  audio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/></svg>',
  medal: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  scan: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9v6M11.5 9v6M15 9v6"/></svg>'
};

export function coverHtml(b, small, stamp) {
  const bg = colorOf(b), fg = textOn(bg);
  const img = b.cover_path ? `<img src="${esc(coverUrl(b.cover_path))}" alt="" loading="lazy" onerror="this.remove()">` : '';
  const p = stamp ? prizeOf(b) : null;
  const st = stampHtml(p);
  return `<div class="cover-wrap"><div class="cover" style="background:${bg};color:${fg}">${img}<span class="ct">${esc(b.title)}</span>${small ? '' : `<span class="ca">${esc(b.authors || '')}</span>`}</div>${st}</div>`;
}
// Katalogtitel (nicht in der Bibliothek): Cover direkt von der Nationalbibliothek, darunter Farbfläche mit Titel
const dnbCover = (isbn) => 'https://portal.dnb.de/opac/mvb/cover?isbn=' + encodeURIComponent(isbn);
export function catCover(it) {
  const bg = FALLBACK[hashStr(it.title || '') % FALLBACK.length];
  // Erst Nationalbibliothek (deutsche Ausgaben), dann Open Library (v. a. englische Ausgaben), sonst Farbfläche
  const ol = 'https://covers.openlibrary.org/b/isbn/' + encodeURIComponent(it.isbn) + '-M.jpg?default=false';
  return `<div class="cover" style="background:${bg};color:${textOn(bg)}">${it.isbn ? `<img src="${dnbCover(it.isbn)}" alt="" loading="lazy" onerror="if(this.dataset.f)this.remove();else{this.dataset.f=1;this.src='${ol}'}">` : ''}<span class="ct">${esc(it.title)}</span></div>`;
}
export const tkey = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
const surname = (a) => tkey(String(a || '').split(',')[0].trim().split(/\s+/).pop());
// Ist ein Katalogtitel schon in der (angezeigten) Bibliothek? Über ISBN oder Titel + Nachname
export function ownedEntry(S, it) {
  const t = tkey(it.title), o = tkey(it.orig), sn = surname(it.authors || it.author || '');
  for (const u of S.ub) {
    const b = S.books.get(u.book_id); if (!b) continue;
    const bt = tkey(b.title);
    if (b.isbn13 === it.isbn || (bt && (bt === t || bt === o) && (!sn || !b.authors || surname(b.authors) === sn))) return u;
  }
  return null;
}
function ownChip(S, it, src, k, i) {
  const u = ownedEntry(S, it), ro = S.viewUser !== S.me.id;
  if (u) return `<button class="own" data-act="open" data-id="${u.id}">${u.status === 'finished' ? '✓ ' : ''}${STATUS[u.status]}</button>`;
  if (ro) return '';
  return `<button class="merk" data-act="catadd" data-src="${src}" data-k="${esc(k)}" data-i="${i}">+ Merken</button>`;
}

export function loginView(error, busy, email) {
  return `<form class="login" data-form="login" autocomplete="on">
    <h1>Bücher</h1>
    <p class="sub">Bitte anmelden.</p>
    <div class="form">
      <label>E-Mail<input name="email" type="email" autocomplete="username" required inputmode="email" value="${esc(email || '')}"></label>
      <label>Passwort<input name="password" type="password" autocomplete="current-password" required></label>
    </div>
    <p class="msg bad" role="alert">${esc(error || '')}</p>
    <div class="btns"><button class="btn grow" type="submit" ${busy ? 'disabled' : ''}>${busy ? 'Anmelden …' : 'Anmelden'}</button></div>
  </form>`;
}

export function header(S, title, subtitle) {
  const initial = esc((S.me && S.me.name ? S.me.name : '?').trim().charAt(0).toUpperCase() || '?');
  return `<div class="top"><div><h1>${esc(title)}</h1><p class="sub">${esc(subtitle || '')}</p></div>
    <button class="icon-btn" data-act="settings" aria-label="Einstellungen und Konto"><span class="sans" style="font-weight:700">${initial}</span></button></div>
    ${S.viewUser !== S.me.id ? `<p class="sub" style="color:var(--red)">Du siehst die Bibliothek von ${esc(S.viewName)} (nur Ansicht).</p>` : ''}`;
}

export function navView(tab) {
  const item = (id, label, icon) => `<button data-act="tab" data-tab="${id}" ${tab === id ? 'aria-current="page"' : ''}>${ICON[icon]}${label}</button>`;
  return `<nav class="nav"><div class="nav-in">${item('shelf', 'Bibliothek', 'books')}${item('stats', 'Statistik', 'chart')}${item('reading', 'Lesen', 'pen')}${item('reco', 'Tipps', 'star')}</div></nav>`;
}
export const fabView = () => `<button class="fab" data-act="add" aria-label="Buch hinzufügen">${ICON.plus}</button>`;

/* ---------- Bibliothek ---------- */
export function shelfShell(S, counts) {
  const chip = (id, l) => `<button class="chip" data-act="status" data-v="${id}" aria-pressed="${S.filter.status === id}">${l}${counts[id] != null ? ' · ' + counts[id] : ''}</button>`;
  const tg = (k, l) => `<button class="tg" data-act="fmt" data-v="${k}" aria-pressed="${!!S.filter.formats[k]}"><i>${ICON.check}</i>${l}</button>`;
  return `${header(S, 'Bibliothek', counts.all + ' Bücher')}
  <div class="row shelfbar">
    <div class="seg" role="group" aria-label="Ansicht"><button data-act="layout" data-v="shelf" aria-pressed="${S.layout === 'shelf'}">Regal</button><button data-act="layout" data-v="grid" aria-pressed="${S.layout === 'grid'}">Raster</button></div>
    <div class="toggles">${tg('paper', 'Papier')}${tg('ebook', 'E-Book')}${tg('audio', 'Hörbuch')}</div>
  </div>
  ${S.layout === 'grid' ? `<div class="gridopts" role="group" aria-label="Raster-Optionen"><button class="opt" data-act="gridopt" data-v="compact" aria-pressed="${!!S.compact}">${ICON.check}Kompakt</button><button class="opt" data-act="gridopt" data-v="byYear" aria-pressed="${!!S.byYear}">${ICON.check}Nach Jahr</button></div>` : ''}
  <label class="search">${ICON.search}<span class="sr">Suche</span><input id="q" type="search" placeholder="Titel, Autor:in, ISBN" value="${esc(S.filter.q)}" autocomplete="off"></label>
  <div class="chips" role="group" aria-label="Status">${chip('all', 'Alle')}${counts.prize ? `<button class="chip prize" data-act="status" data-v="prize" aria-pressed="${S.filter.status === 'prize'}">${ICON.medal}Preise · ${counts.prize}</button>` : ''}${chip('reading', 'Lese ich')}${chip('finished', 'Gelesen')}${chip('shelf', 'Regal')}${chip('wishlist', 'Wunschliste')}${chip('abandoned', 'Abgebrochen')}</div>
  <div id="list"></div>`;
}

export function shelfList(S, entries, width) {
  if (!entries.length) {
    return `<div class="empty"><b>Noch nichts hier</b>${S.ub.length ? 'Kein Buch passt zu den Filtern.' : 'Tippe auf +, um das erste Buch zu erfassen oder deine Bookology-CSV zu importieren.'}</div>`;
  }
  if (S.layout === 'grid') return gridList(S, entries);
  const own = S.viewUser === S.me.id, edit = own && S.deco.edit;
  const items = entries.map((e) => {
    const pages = Math.max(60, Math.min(900, e.book.pages || 250));
    const w = Math.round(20 + pages / 528 * 22);
    const h = Math.round(150 + Math.min(pages, 600) / 600 * 50 + (hashStr(e.book.title) % 16));
    return { e, w, h };
  });
  const { rows, pos } = layoutShelf(items, S.deco.rows, width);
  if (edit) rows.push({ cells: [], books: 0, ids: [], decor: null }); // freies Fach unten, um Deko auch dort abzustellen
  S.deco.pos = pos; S.deco.layout = rows; S.deco.width = width;
  const sel = edit ? S.deco.rows.find((d) => d.id === S.deco.sel) : null;
  const cell = (c) => {
    if (c.kind === 'decor') {
      const info = decorInfo(c.d.item), on = sel && sel.id === c.d.id;
      const attrs = edit ? `data-act="decosel" data-id="${c.d.id}" aria-pressed="${!!on}" aria-label="${esc(info.name)} verschieben oder entfernen"` : 'aria-hidden="true"';
      const tag = edit ? 'button' : 'span';
      return `<${tag} class="deco${on ? ' sel' : ''}" ${attrs} style="width:${c.w}px;height:${decorH()}px"><img src="${decorSrc(c.d.item)}" alt="" draggable="false"></${tag}>`;
    }
    const { e, w, h } = c, bg = colorOf(e.book), fg = textOn(bg), light = luminance(bg) > 0.7, pz = prizeOf(e.book);
    return `<button class="spine${light ? ' light' : ''}" data-act="open" data-id="${e.id}" aria-label="${esc(e.book.title)}, ${esc(e.book.authors || '')}" style="width:${w}px;height:${h}px;background:${bg};color:${fg}">${e.status === 'reading' ? '<span class="mark"></span>' : ''}<span class="t" style="max-height:${h - (pz ? 78 : 44)}px;font-family:${hashStr(e.book.title) % 2 ? 'var(--serif)' : 'var(--sans)'}">${esc(e.book.title)}</span>${fmtMark(e.format)}${pz ? `<span class="band${pz.stage === 'preis' ? '' : ' alt'}" title="${esc(prizeLabel(pz))}">${ICON.medal}</span>` : ''}</button>`;
  };
  const ctl = (r) => {
    if (!edit) return '';
    if (sel && pos[sel.id] && pos[sel.id].shelf === r) {
      const mv = (v, l, t) => `<button class="mv" data-act="decomove" data-v="${v}" aria-label="${t}">${l}</button>`, bk = onBook(sel);
      return `<div class="deco-ctl on"><div class="mvs">${mv('left', '←', 'Nach links')}${mv('right', '→', 'Nach rechts')}${mv('up', '↑', 'In das nächste freie Fach darüber')}${mv('down', '↓', 'In das nächste freie Fach darunter')}<button class="mv del" data-act="decodel" aria-label="Entfernen">✕</button></div>
        <div class="seg sm" role="group" aria-label="Verankerung"><button data-act="decoanchor" data-v="place" aria-pressed="${!bk}">Fester Platz</button><button data-act="decoanchor" data-v="book" aria-pressed="${bk}">Wandert mit Buch</button></div></div>`;
    }
    return rows[r].decor ? `<div class="deco-ctl"><span>Fach ${r + 1}</span></div>` : `<div class="deco-ctl"><span>Fach ${r + 1}</span><button class="lnk" data-act="decoadd" data-v="${r}">+ Deko</button></div>`;
  };
  const bar = own ? `<div class="deco-bar">${edit ? '<span>Je Fach ein Objekt. „+ Deko“ stellt eins hinein; Objekt antippen zum Verschieben, Entfernen oder Verankern.</span>' : '<span></span>'}<button class="lnk" data-act="decoedit">${edit ? 'Fertig' : 'Regal dekorieren'}</button></div>` : '';
  return bar + rows.map((r, i) => `<div class="shelf-row"><div class="books">${r.cells.map(cell).join('')}</div><div class="board"></div>${ctl(i)}</div>`).join('') +
    `<p class="note">Rückenfarbe aus dem Cover, Dicke nach Seitenzahl, rotes Lesezeichen = lese ich gerade. Unten am Rücken: ○ Papier, Tablet = E-Book, Kopfhörer = Hörbuch, Gold = Literaturpreis.</p>`;
}
export function decoSheet(S, shelf) {
  const m = S.deco.addMode;
  return `<div class="scrim" data-act="closeSheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Deko hinzufügen" data-stop>
    <div class="sheet-head"><span style="width:44px"></span><span class="grab"></span><button class="icon-btn" style="border:0" data-act="closeSheet" aria-label="Schließen">${ICON.close}</button></div>
    <h2>Deko hinzufügen</h2><p class="sub">Fach ${shelf + 1}</p>
    <div class="seg" role="group" aria-label="Verankerung" style="margin-top:12px"><button data-act="decomode" data-v="place" data-shelf="${shelf}" aria-pressed="${m === 'place'}">Fester Platz</button><button data-act="decomode" data-v="book" data-shelf="${shelf}" aria-pressed="${m === 'book'}">Wandert mit Buch</button></div>
    <p class="note">${m === 'place' ? 'Bleibt an dieser Stelle im Fach stehen, neue Bücher rücken drumherum.' : 'Steht neben einem Buch und wandert mit, wenn neue Bücher dazukommen.'}</p>
    ${[...new Set(DECOR.map((d) => d.group))].map((g) => `<h3 class="sec">${esc(g)}</h3><div class="deco-grid">${DECOR.filter((d) => d.group === g).map((d) => `<button class="deco-pick" data-act="decopick" data-v="${d.id}" data-shelf="${shelf}"><span class="pv"><img src="${decorSrc(d.id)}" alt="" loading="lazy"></span><span class="nm">${esc(d.name)}</span></button>`).join('')}</div>`).join('')}
  </div></div>`;
}
const fmtMark = (f) => (f === 'ebook' ? `<span class="fm" title="E-Book">${ICON.ebook}</span>` : f === 'audio' ? `<span class="fm" title="Hörbuch">${ICON.audio}</span>` : '<span class="dot"></span>');
// Raster: normal oder kompakt (nur Cover), optional nach Lesejahr gruppiert (Jahr des Lesedatums „Beendet“)
const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
function gridList(S, entries) {
  const compact = !!S.compact;
  const card = (e) => compact
    ? `<button class="card" data-act="open" data-id="${e.id}" aria-label="${esc(e.book.title)}">${coverHtml(e.book, true, true)}</button>`
    : `<button class="card" data-act="open" data-id="${e.id}" aria-label="${esc(e.book.title)}">${coverHtml(e.book, false, true)}<div class="nm">${esc(e.book.title)}</div><div class="mt">${esc(metaLine(e))}</div></button>`;
  const cls = 'grid' + (compact ? ' compact' : '');
  if (!S.byYear) return `<div class="${cls}">${entries.map(card).join('')}</div>`;
  const groups = new Map();
  for (const e of entries) {
    const y = e.finished_at ? e.finished_at.slice(0, 4) : '';
    if (!groups.has(y)) groups.set(y, []);
    groups.get(y).push(e);
  }
  const years = [...groups.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : b.localeCompare(a)));
  return years.map((y) => {
    const list = groups.get(y).sort((a, b) => String(b.finished_at || '').localeCompare(String(a.finished_at || '')));
    const pages = list.reduce((n, e) => n + (e.status === 'finished' ? e.book.pages || 0 : 0), 0);
    const head = `<div class="yhead"><h2>${y || 'Ohne Lesedatum'}</h2><span>${list.length} ${list.length === 1 ? 'Buch' : 'Bücher'}${pages ? ' · ' + pages.toLocaleString('de-DE') + ' Seiten' : ''}</span></div>`;
    if (!compact || !y) return head + `<div class="${cls}">${list.map(card).join('')}</div>`;
    // kompakt: Monatsgruppen mit kleiner Marke
    const months = [];
    for (const e of list) {
      const m = Number(e.finished_at.slice(5, 7)) - 1;
      if (!months.length || months[months.length - 1].m !== m) months.push({ m, items: [] });
      months[months.length - 1].items.push(e);
    }
    return head + `<div class="mgroups">${months.map((g) => `<div class="mgroup"><div class="mlabel">${MON[g.m] || ''}</div><div class="mcovers">${g.items.map(card).join('')}</div></div>`).join('')}</div>`;
  }).join('');
}

function metaLine(e) {
  if (e.status === 'finished') return (e.rating ? '★'.repeat(e.rating) + ' · ' : '') + (e.book.pages || '?') + ' S.';
  if (e.status === 'reading') { return STATUS.reading + (e.book.pages ? ' · ' + e.progress + ' %' : ''); }
  return STATUS[e.status] + (e.book.pages ? ' · ' + e.book.pages + ' S.' : '');
}

/* ---------- Statistik ---------- */
export function statsView(S, entries) {
  const st = S.stats, range = periodRange(st.period, st.anchor);
  const daily = dailyMap(entries, S.logs);
  const sum = summarize(entries, daily, range, S.logs);
  const ccolors = categoryColors(entries);
  const label = st.period === 'week' ? `KW ${isoWeek(range.from)} · ${deShort(range.from)} – ${deDate(range.to)}`
    : st.period === 'year' ? String(parseDate(st.anchor).getFullYear())
    : MONTHS[parseDate(st.anchor).getMonth()] + ' ' + parseDate(st.anchor).getFullYear();
  const seg = (v, l) => `<button data-act="period" data-v="${v}" aria-pressed="${st.period === v}">${l}</button>`;
  const colorBy = st.color;
  const keyColor = (d) => {
    const src = colorBy === 'format' ? d.fmts : d.cats;
    let best = null, bv = -1;
    for (const k in src) if (src[k] > bv) { bv = src[k]; best = k; }
    return colorBy === 'format' ? (FORMAT_COLORS[best] || OTHER_COLOR) : (ccolors[best] || OTHER_COLOR);
  };
  const share = colorBy === 'format' ? sum.fmts : sum.cats;
  const total = Object.values(share).reduce((a, b) => a + b, 0);
  const names = Object.keys(share).sort((a, b) => share[b] - share[a]);
  const colOf = (k) => (colorBy === 'format' ? FORMAT_COLORS[k] : ccolors[k]) || OTHER_COLOR;
  const nameOf = (k) => (colorBy === 'format' ? FORMAT_LABELS[k] || k : k);

  let chart = '';
  if (st.period === 'month') {
    const first = parseDate(range.from), n = parseDate(range.to).getDate(), off = (first.getDay() + 6) % 7;
    let cells = '';
    for (let i = 0; i < off; i++) cells += '<div class="d off"></div>';
    for (let d = 1; d <= n; d++) {
      const date = addDays(range.from, d - 1), dd = daily.get(date);
      if (!dd) { cells += `<div class="d">${d}</div>`; continue; }
      const a = dd.pages < 20 ? 0.45 : dd.pages < 45 ? 0.72 : 1;
      const bg = keyColor(dd);
      cells += `<button class="d on" data-act="day" data-date="${date}" aria-label="${d}. – ${Math.round(dd.pages)} Seiten" style="background:${bg};color:${textOn(bg)};--a:${a}">${d}</button>`;
    }
    chart = `<h3 class="sec">Lesekalender</h3><div class="cal">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => `<div class="wd">${w}</div>`).join('')}${cells}</div>`;
  } else {
    const bars = [];
    if (st.period === 'week') {
      for (let i = 0; i < 7; i++) { const date = addDays(range.from, i), dd = daily.get(date); bars.push({ l: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][i], v: dd ? dd.pages : 0, date }); }
    } else {
      const y = parseDate(st.anchor).getFullYear();
      for (let m = 0; m < 12; m++) {
        let v = 0; const pre = y + '-' + String(m + 1).padStart(2, '0');
        for (const [date, d] of daily) if (date.startsWith(pre)) v += d.pages;
        bars.push({ l: MONTHS_SHORT[m], v });
      }
    }
    const mx = Math.max(1, ...bars.map((b) => b.v));
    chart = `<h3 class="sec">${st.period === 'week' ? 'Seiten pro Tag' : 'Seiten pro Monat'}</h3><div class="bars">${bars.map((b) => `<${b.date && b.v ? 'button data-act="day" data-date="' + b.date + '"' : 'div'} class="c"><span>${b.v ? num(b.v) : ''}</span><i style="height:${Math.round(b.v / mx * 90)}px"></i><em>${b.l}</em></${b.date && b.v ? 'button' : 'div'}>`).join('')}</div>`;
  }

  const fastest = sum.fastest, slowest = sum.slowest;
  const pace = (p) => p ? `<b>${esc(p.u.book.title)}</b><span>${num(p.perDay)} Seiten pro Tag · ${p.days} ${p.est ? (p.days === 1 ? 'Tag' : 'Tage') : (p.days === 1 ? 'Lesetag' : 'Lesetage')}</span>` : '<b>–</b><span>noch keine Daten</span>';
  const est = [...daily.entries()].filter(([d]) => d >= range.from && d <= range.to).reduce((s, [, d]) => s + d.est, 0);
  return `${header(S, 'Statistik', S.ub.length + ' Einträge')}
  <div class="row" style="justify-content:space-between;align-items:center;margin-top:12px">
    <div class="seg" role="group" aria-label="Zeitraum">${seg('week', 'Woche')}${seg('month', 'Monat')}${seg('year', 'Jahr')}</div>
    <div class="seg" role="group" aria-label="Farbe nach"><button data-act="colorby" data-v="category" aria-pressed="${colorBy === 'category'}">Kategorie</button><button data-act="colorby" data-v="format" aria-pressed="${colorBy === 'format'}">Format</button></div>
  </div>
  <div class="pernav"><button class="icon-btn" data-act="prev" aria-label="Zurück">‹</button><span>${esc(label)}</span><button class="icon-btn" data-act="next" aria-label="Weiter">›</button></div>
  <div class="stbody"><div class="sttop"><div class="kpis">
    <div class="kpi"><b>${sum.finished.length}</b><span>Bücher beendet</span></div>
    <div class="kpi"><b>${num(sum.pages)}</b><span>Seiten gelesen</span></div>
    <div class="kpi"><b>${num(sum.perReadDay)}</b><span>Seiten pro Lesetag (${sum.readDays} Tage)</span></div>
  </div>
  ${sum.spend || sum.avgRating ? `<div class="kpis"><div class="kpi"><b>${sum.spend ? num(sum.spend, 2) + ' €' : '–'}</b><span>Ausgaben für Bücher</span></div><div class="kpi"><b>${sum.avgRating ? num(sum.avgRating, 1) : '–'}</b><span>Ø Bewertung</span></div><div class="kpi"><b>${S.ub.filter((u) => u.status === 'shelf').length}</b><span>ungelesen im Regal</span></div></div>` : ''}
  </div><div class="stmain">
  ${chart}
  ${total ? `<div class="legend">${names.map((k) => `<span><i style="background:${colOf(k)}"></i>${esc(nameOf(k))} ${Math.round(share[k] / total * 100)} %</span>`).join('')}</div><div class="stack">${names.map((k) => `<div style="width:${share[k] / total * 100}%;background:${colOf(k)}"></div>`).join('')}</div>` : '<p class="note">In diesem Zeitraum wurden keine Seiten erfasst.</p>'}
  ${st.period === 'month' || st.period === 'week' ? '<p class="note">Tipp: Tage antippen, um die gelesenen Bücher zu sehen.</p>' : ''}
  ${Math.round(est) > 0 ? `<p class="note">Enthält geschätzte Seiten (${num(est)}) aus Büchern ohne Tages-Log, gleichmäßig über Start- bis Enddatum verteilt.</p>` : ''}
  </div><div class="stbot"><h3 class="sec">Tempo</h3>
  <div class="two-cards"><div class="tcard"><small>Am schnellsten</small>${pace(fastest)}</div><div class="tcard"><small>Am langsamsten</small>${pace(slowest)}</div></div></div></div>`;
}

/* ---------- Lesen ---------- */
export function readingView(S, entries) {
  const list = entries.filter((e) => e.status === 'reading');
  const ro = S.viewUser !== S.me.id;
  const body = list.length ? list.map((e) => {
    const lp = lastPage(S.logs, e.id), pages = e.book.pages || 0;
    const pct = pages ? Math.min(100, Math.round(lp / pages * 100)) : 0;
    return `<div class="rd">${coverHtml(e.book, true)}<div class="body"><h3>${esc(e.book.title)}</h3><p class="sub">${esc(e.book.authors || '')}</p>
      <div class="bar" style="margin-top:8px"><div style="width:${pct}%"></div></div>
      <p class="sub">Seite ${lp}${pages ? ' von ' + pages + ' · ' + pct + ' %' : ''}</p>
      ${ro ? '' : `<div class="inline"><input type="number" inputmode="numeric" min="0" ${pages ? `max="${pages}"` : ''} value="${lp || ''}" placeholder="Seite" aria-label="Aktuelle Seite" data-pg="${e.id}"><button class="btn" data-act="logpage" data-id="${e.id}">Eintragen</button><button class="btn ghost" data-act="open" data-id="${e.id}">Details</button><button class="btn ghost" data-act="abandonopen" data-id="${e.id}">Abbrechen</button></div>`}
    </div></div>`;
  }).join('') : `<div class="empty"><b>Gerade liest du nichts</b>Öffne ein Buch im Regal und setze den Status auf „Lese ich“.</div>`;
  return `${header(S, 'Lesen', list.length + ' ' + (list.length === 1 ? 'Buch' : 'Bücher') + ' in Arbeit')}<div class="rdlist">${body}</div>`;
}

/* ---------- Buch-Detail ---------- */
export function bookSheet(S, e) {
  const b = e.book, ro = S.viewUser !== S.me.id;
  const logs = S.logs.filter((l) => l.user_book_id === e.id).sort((a, c) => (a.log_date < c.log_date ? 1 : -1));
  const lp = logs.length ? logs[0].page_to : 0, pages = b.pages || 0;
  const bp = bookPace(e, S.logs);
  const days = bp.days || null, pace = bp.days ? Math.round(bp.perDay) : null;
  const stBg = { finished: 'var(--green)', reading: 'var(--red)', shelf: 'var(--muted)', wishlist: 'var(--ochre)', abandoned: 'var(--muted)' }[e.status];
  const opt = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const cats = [...new Set(S.ub.map((u) => u.category).filter(Boolean))];
  const dis = ro ? 'disabled' : '';
  return `<div class="scrim" data-act="closeSheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Buchdetails" data-stop data-dock>
    <div class="sheet-head"><span style="width:44px"></span><span class="grab"></span><button class="icon-btn" style="border:0" data-act="closeSheet" aria-label="Schließen">${ICON.close}</button></div>
    <div class="row hero">${coverHtml(b, false, true)}<div style="min-width:0;display:flex;flex-direction:column;justify-content:center;gap:6px">
      <span class="pill" style="align-self:flex-start;background:${stBg}">${STATUS[e.status]}</span>
      <h2>${esc(b.title)}</h2>${b.subtitle ? `<p class="sub clamp2" style="margin:0">${esc(b.subtitle)}</p>` : ''}
      ${b.authors ? `<button class="jump" data-act="jump" data-to="catAuthor">${esc(b.authors)} ›</button>` : ''}${b.publisher ? `<button class="jump pub" data-act="jump" data-to="catPub">${esc(b.publisher)}${b.pub_year ? ' · ' + b.pub_year : ''} ›</button>` : ''}${e.status === 'abandoned' && e.abandon_reason ? `<p class="sub" style="margin:0;color:var(--red)">Abgebrochen: ${esc(e.abandon_reason)}${lp ? ' · bei Seite ' + lp : ''}</p>` : ''}</div></div>
    ${prizeBox(b)}
    <div class="facts"><div class="fact"><b>${pages || '–'}</b><span>Seiten</span></div><div class="fact"><b>${pace || '–'}</b><span>Seiten pro ${bp.est ? 'Tag' : 'Lesetag'}</span></div><div class="fact"><b>${days || '–'}</b><span>${bp.est ? 'Tage (geschätzt)' : 'Lesetage'}</span></div></div>
    ${ro ? '' : `<label class="btn ghost covbtn">${b.cover_path ? 'Cover ersetzen' : 'Cover fotografieren oder wählen'}<input type="file" accept="image/*" data-cover="${b.id}" hidden></label>`}
    ${b.description ? `<h3 class="sec">Klappentext</h3><div class="blurb" id="blurb">${esc(b.description).replace(/\n+/g, '<br><br>')}</div>${b.description.length > 320 ? '<button class="linkbtn" data-act="blurb">Mehr anzeigen</button>' : ''}` : ''}
    <div id="catAuthor">${authorSection(S, e)}</div>
    <div id="catPub">${publisherSection(S, e)}</div>

    ${!ro && (e.status === 'reading' || e.status === 'shelf') ? `<h3 class="sec">Lesen loggen</h3>
      ${pages ? `<div class="bar"><div style="width:${Math.min(100, Math.round(lp / pages * 100))}%"></div></div>` : ''}
      <p class="sub">Aktuell auf Seite ${lp}${pages ? ' von ' + pages : ''}</p>
      <div class="inline"><input id="logpg" type="number" inputmode="numeric" min="0" ${pages ? `max="${pages}"` : ''} value="${lp || ''}" aria-label="Aktuelle Seite" placeholder="Seite"><button class="btn" data-act="sheetlog" data-id="${e.id}">Eintragen</button></div>
      <div class="quick">${[10, 25, 50].map((n) => `<button data-act="quicklog" data-n="${n}">+${n}</button>`).join('')}<button data-act="quicklog" data-n="done">Fertig</button>${e.status === 'reading' ? `<button data-act="abandonopen" data-id="${e.id}">Abbrechen</button>` : ''}</div>` : ''}
    ${logs.length ? `<h3 class="sec">Verlauf</h3>${logs.slice(0, S.allLogs === e.id ? logs.length : 6).map((l) => `<div class="logrow"><span>${deDate(l.log_date)}</span><span>+${l.pages_read} S.</span><span>bis Seite ${l.page_to}</span>${ro ? '' : `<button class="logdel" data-act="dellog" data-id="${l.id}" aria-label="Eintrag vom ${deDate(l.log_date)} löschen">${ICON.trash}</button>`}</div>`).join('')}${logs.length > 6 && S.allLogs !== e.id ? `<button class="linkbtn" data-act="alllogs" data-id="${e.id}">Alle ${logs.length} Einträge anzeigen</button>` : ''}` : ''}
    ${!ro && e.status === 'finished' ? `<button class="linkbtn undo" data-act="unfinish" data-id="${e.id}">Doch nicht fertig? „Gelesen“ zurücknehmen</button>` : ''}

    <h3 class="sec">Mein Eintrag</h3>
    <form class="form" data-form="entry" data-id="${e.id}">
      <div class="two"><label>Status<select name="status" ${dis}>${opt(STATUS, e.status)}</select></label>
      <label>Format<select name="format" ${dis}>${opt(FORMAT_LABELS, e.format)}</select></label></div>
      <div><span class="sans" style="font:600 12px var(--sans);color:var(--muted)">Bewertung</span>
        <div class="stars" role="group" aria-label="Bewertung">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="${e.rating >= n ? 'on' : ''}" data-act="rate" data-n="${n}" aria-label="${n} Sterne" ${dis}>★</button>`).join('')}</div>
        <input type="hidden" name="rating" value="${e.rating || ''}"></div>
      <div class="two"><label>Begonnen<input type="date" name="started_at" value="${e.started_at || ''}" ${dis}></label><label>Beendet<input type="date" name="finished_at" value="${e.finished_at || ''}" ${dis}></label></div>
      <div class="two"><label>Kaufpreis (€)<input type="number" step="0.01" min="0" name="purchase_price" value="${e.purchase_price ?? ''}" ${dis}></label><label>Gekauft am<input type="date" name="purchase_date" value="${e.purchase_date || ''}" ${dis}></label></div>
      <div class="two"><label>Kategorie<select name="category" ${dis}><option value="">– keine –</option>${catOptions(e.category)}</select></label><label>Lesereihe / Thema<input name="reading_series" list="serlist" value="${esc(e.reading_series || '')}" placeholder="z. B. Dystopie" ${dis}></label></div>
      <datalist id="serlist">${[...new Set(S.ub.flatMap((u) => String(u.reading_series || '').split(',')).map((x) => x.trim()).filter(Boolean))].map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      <label>Notizen<textarea name="notes" ${dis}>${esc(e.notes || '')}</textarea></label>
      <details><summary class="sans" style="font:600 13px var(--sans);min-height:44px;display:flex;align-items:center">Buchdaten bearbeiten</summary>
        <div class="form" style="margin-top:0">
          <label>Titel<input name="b_title" value="${esc(b.title)}" ${dis}></label>
          <label>Untertitel<input name="b_subtitle" value="${esc(b.subtitle || '')}" ${dis}></label>
          <label>Autor:in<input name="b_authors" value="${esc(b.authors || '')}" ${dis}></label>
          <div class="two"><label>Seiten<input type="number" min="1" name="b_pages" value="${b.pages || ''}" ${dis}></label><label>Jahr<input type="number" name="b_year" value="${b.pub_year || ''}" ${dis}></label></div>
          <label>Verlag<input name="b_publisher" value="${esc(b.publisher || '')}" ${dis}></label>
          <label>Klappentext<textarea name="b_description" rows="5" ${dis}>${esc(b.description || '')}</textarea></label>
        </div></details>
      ${ro ? '' : `<div class="btns"><button class="btn grow" type="submit">Speichern</button><button class="btn danger" type="button" data-act="delentry" data-id="${e.id}">Entfernen</button></div>`}
    </form>
    <dl class="meta"><dt>ISBN</dt><dd>${esc(b.isbn13)}</dd><dt>Verlag</dt><dd>${esc(b.publisher || '–')}${b.pub_year ? ' · ' + b.pub_year : ''}</dd>
      ${e.started_at ? `<dt>Begonnen</dt><dd>${deDate(e.started_at)}</dd>` : ''}${e.finished_at ? `<dt>Beendet</dt><dd>${deDate(e.finished_at)}</dd>` : ''}</dl>
  </div></div>`;
}

function prizeBox(b) {
  const ps = prizesOf(b); if (!ps.length) return '';
  const t = tkey(b.title);
  return ps.map((p) => {
    const st = p.stage === 'preis' ? 'Preisträger:in' : STAGE[p.stage];
    const as = p.orig && !t.startsWith(tkey(p.orig)) ? ` · nominiert als „${esc(p.orig)}“` : '';
    return `<div class="prizebox">${ICON.medal}<div><b>${esc(PRIZE_META[p.prize].name)} ${p.year}</b><span>${st}${p.stage !== 'long' ? ' · zuvor Longlist' : ''}${as}</span></div></div>`;
  }).join('');
}

/* ---------- Mehr von … / Neu bei … ---------- */
export const authorOf = (b) => String((b && b.authors) || '').split(/,|;| und /)[0].trim();
export const pubOf = (b) => String((b && b.publisher) || '').replace(/\b(e-?book|taschenbuch|verlag(?:sgruppe)?|gmbh|& co\.? kg|kg|ag|literaturverlag|buchverlag)\b/gi, ' ').replace(/\s*[,;].*$/, '').replace(/\s+/g, ' ').trim();
const loadingNote = (t) => `<p class="note catload">${t}</p>`;
export function authorSection(S, e) {
  const name = authorOf(e.book); if (!name) return '';
  const k = tkey(name), c = S.cat.author[k];
  const head = `<h3 class="sec">Mehr von ${esc(name)}</h3>`;
  if (!c) return '';
  if (c.loading) return head + loadingNote('Weitere Titel werden geladen …');
  if (c.error) return head + `<p class="note">Konnte gerade nicht geladen werden. <button class="linkbtn inl" data-act="catretry" data-src="author">Erneut versuchen</button></p>`;
  const me = tkey(e.book.title);
  const list = (c.works || []).map((w, i) => ({ w, i })).filter(({ w }) => tkey(w.title) !== me);
  if (!list.length) return head + '<p class="note">Keine weiteren Titel im Katalog gefunden.</p>';
  return head + `<div class="rail">${list.map(({ w, i }) => `<div class="ccard"><button class="cview" data-act="catview" data-src="author" data-k="${esc(k)}" data-i="${i}" aria-label="Vorschau: ${esc(w.title)}">${catCover(w)}<b>${esc(w.title)}</b><span>${w.year || ''}${w.lang === 'eng' ? ' · englisch' : ''}</span></button>${ownChip(S, { ...w, authors: name }, 'author', k, i)}</div>`).join('')}</div>`;
}
export function publisherSection(S, e) {
  const name = pubOf(e.book); if (!name) return '';
  const k = tkey(name), c = S.cat.pub[k], ro = S.viewUser !== S.me.id;
  const fav = S.favPubs.includes(name);
  const star = ro ? '' : `<button class="favbtn" data-act="favpub" data-name="${esc(name)}" aria-pressed="${fav}">${ICON.star}${fav ? 'Lieblingsverlag' : 'Als Favorit'}</button>`;
  const head = (subt) => `<div class="sechead"><div><h3 class="sec">Neu bei ${esc(name)}</h3>${subt ? `<p class="sub">${subt}</p>` : ''}</div>${star}</div>`;
  if (!c) return '';
  if (c.loading) return head('') + loadingNote('Neuerscheinungen werden geladen …');
  if (c.error) return head('') + `<p class="note">Konnte gerade nicht geladen werden. <button class="linkbtn inl" data-act="catretry" data-src="pub">Erneut versuchen</button></p>`;
  if (!c.literary) return fav ? head('') + '<p class="note">Kein Verlag mit Schwerpunkt Belletristik, daher keine Neuerscheinungen.</p>' : '';
  const items = (c.items || []).map((it, i) => ({ it, i }));
  if (!items.length) return head('Belletristik · letzte 24 Monate') + '<p class="note">Keine Neuerscheinungen gefunden.</p>';
  const shown = S.pubMore ? items : items.slice(0, 4);
  return head('Belletristik · letzte 24 Monate · Top 10') + shown.map(({ it, i }) => catRow(S, it, 'pub', k, i)).join('') +
    (items.length > 4 ? `<button class="linkbtn" data-act="pubmore">${S.pubMore ? 'Weniger anzeigen' : 'Alle ' + items.length + ' anzeigen'}</button>` : '');
}
function catRow(S, it, src, k, i, badge) {
  return `<div class="crow"><button class="cview" data-act="catview" data-src="${src}" data-k="${esc(k)}" data-i="${i}" aria-label="Vorschau: ${esc(it.title)}">${catCover(it)}<span class="body">${badge || ''}<b>${esc(it.title)}</b><span>${esc([it.authors || it.author, it.publisher, it.year].filter(Boolean).join(' · '))}</span></span></button>${ownChip(S, it, src, k, i)}</div>`;
}

/* ---------- Vorschau eines Katalogtitels (noch nicht in der Bibliothek) ---------- */
export function previewSheet(S, pv) {
  const it = pv.item, info = pv.info || {}, ro = S.viewUser !== S.me.id;
  const title = info.title || it.title, authors = info.authors || it.authors || '';
  const pz = prizeOf({ title, authors, isbn13: it.isbn });
  const desc = info.description;
  const meta = [info.publisher || it.publisher, info.year || it.year].filter(Boolean).join(' · ');
  const back = pv.back ? `<button class="backbtn" data-act="catback">‹ Zurück</button>` : '<span style="width:44px"></span>';
  return `<div class="scrim" data-act="closeSheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Vorschau" data-stop data-dock>
    <div class="sheet-head">${back}<span class="grab"></span><button class="icon-btn" style="border:0" data-act="closeSheet" aria-label="Schließen">${ICON.close}</button></div>
    <div class="row hero"><div class="cover-wrap">${catCover({ ...it, title })}${stampHtml(pz)}</div><div style="min-width:0;display:flex;flex-direction:column;justify-content:center;gap:6px">
      <span class="pill" style="align-self:flex-start;background:var(--muted)">Vorschau</span>
      <h2>${esc(title)}</h2>${info.subtitle && info.subtitle.length < 80 ? `<p class="sub clamp2" style="margin:0">${esc(info.subtitle)}</p>` : ''}
      <p class="sub" style="margin:0;font-weight:600;color:var(--ink)">${esc(authors)}</p>${meta ? `<p class="sub" style="margin:0">${esc(meta)}</p>` : ''}</div></div>
    ${prizeBox({ title, authors, isbn13: it.isbn })}
    <div class="facts"><div class="fact"><b>${info.pages || it.pages || '–'}</b><span>Seiten</span></div><div class="fact"><b>${esc(String(info.year || it.year || '–'))}</b><span>Erschienen</span></div><div class="fact"><b>${it.lang === 'eng' || it.en ? 'EN' : 'DE'}</b><span>Sprache</span></div></div>
    ${ro ? '' : `<div class="btns"><button class="btn grow" data-act="pvadd">${ICON.star} Auf die Wunschliste</button></div>`}
    <h3 class="sec">Klappentext</h3>
    ${pv.loading ? '<p class="note catload">Klappentext wird geladen …</p>' : desc ? `<div class="blurb" id="blurb">${esc(desc).replace(/\n+/g, '<br><br>')}</div>${desc.length > 320 ? '<button class="linkbtn" data-act="blurb">Mehr anzeigen</button>' : ''}` : '<p class="note">Kein Klappentext gefunden.</p>'}
    <dl class="meta"><dt>ISBN</dt><dd>${esc(it.isbn)}</dd></dl>
  </div></div>`;
}

/* ---------- Tipps: Buchpreis und Lieblingsverlage ---------- */
function prizeSection(S) {
  const kind = PRIZE_KINDS.includes(S.prizeKind) ? S.prizeKind : 'dbp', meta = PRIZE_META[kind];
  const years = prizeYears(kind), y = years.includes(S.prizeYear) ? S.prizeYear : years[0];
  const list = PRIZES.map((p, i) => ({ p, i })).filter(({ p }) => p.prize === kind && p.year === y);
  const order = { preis: 0, short: 1, long: 2 };
  list.sort((a, b) => order[a.p.stage] - order[b.p.stage] || a.p.author.localeCompare(b.p.author, 'de'));
  const mine = list.filter(({ p }) => ownedEntry(S, { ...p, authors: p.author })).length;
  const shown = S.prizeAll ? list : list.filter(({ p }) => p.stage !== 'long');
  const badge = (p) => `<span class="stage ${p.stage}">${p.stage === 'preis' ? 'Preis' : STAGE[p.stage]}</span>`;
  const sub = (p) => p.prize === 'dbp' ? p.publisher : [p.publisher, p.en ? 'nur englisch' : (tkey(p.orig) !== tkey(p.title) ? '„' + p.orig + '“' : '')].filter(Boolean).join(' · ');
  return `<div class="sechead"><div class="row" style="gap:10px;align-items:center"><span class="medal">${ICON.medal}</span><h3 class="sec" style="margin:0">Literaturpreise</h3></div></div>
    <div class="seg kinds" role="group" aria-label="Preis">${PRIZE_KINDS.map((k) => `<button data-act="prizekind" data-v="${k}" aria-pressed="${k === kind}">${PRIZE_META[k].tab}</button>`).join('')}</div>
    <div class="row" style="justify-content:space-between;align-items:center;gap:10px;margin-top:10px">
      <div class="seg" role="group" aria-label="Jahr">${years.map((yy) => `<button data-act="prizeyear" data-v="${yy}" aria-pressed="${yy === y}">${yy}</button>`).join('')}</div>
      <span class="sub" style="margin:0">${mine} von ${list.length} bei dir</span></div>
    <div class="pbar"><div style="width:${Math.round(mine / list.length * 100)}%"></div></div>
    ${shown.map(({ p, i }) => catRow(S, { ...p, authors: p.author, publisher: sub(p), year: null }, 'prize', String(y), i, badge(p))).join('')}
    <button class="linkbtn" data-act="prizeall">${S.prizeAll ? 'Nur Preis und Shortlist' : 'Ganze Longlist (' + list.length + ') anzeigen'}</button>
    ${kind === 'dbp' ? '' : `<p class="note">Titel in Deutsch, wenn eine Übersetzung erschienen ist; „Merken“ nimmt dann die deutsche Ausgabe.</p>`}`;
}
function favSection(S) {
  if (!S.favPubs.length) return `<h3 class="sec">Neu bei deinen Lieblingsverlagen</h3><p class="note">Markiere Verlage im Buchdetail mit dem Stern, dann erscheinen hier ihre Neuerscheinungen.</p>`;
  const f = S.favFilter && S.favPubs.includes(S.favFilter) ? S.favFilter : '';
  const all = [];
  let loading = false;
  for (const n of S.favPubs) {
    const c = S.cat.pub[tkey(n)];
    if (!c || c.loading) { loading = true; continue; }
    if (f && n !== f) continue;
    (c.items || []).forEach((it, i) => all.push({ it, i, k: tkey(n) }));
  }
  all.sort((a, b) => (a.it.ym < b.it.ym ? 1 : -1));
  const chip = (n, l) => `<button class="chip sm" data-act="favfilter" data-v="${esc(n)}" aria-pressed="${f === n}">${esc(l)}</button>`;
  return `<div class="row" style="gap:10px;align-items:center;margin-top:28px"><span class="medal">${ICON.star}</span><h3 class="sec" style="margin:0">Neu bei deinen Lieblingsverlagen</h3></div>
    <div class="chips">${chip('', 'Alle')}${S.favPubs.map((n) => chip(n, n)).join('')}</div>
    ${all.slice(0, 10).map(({ it, i, k }) => catRow(S, it, 'pub', k, i)).join('') || (loading ? '' : '<p class="note">Keine Neuerscheinungen gefunden.</p>')}
    ${loading ? loadingNote('Neuerscheinungen werden geladen …') : ''}`;
}

/* ---------- Hinzufügen ---------- */
export function addSheet(S) {
  const a = S.add, tab = a.tab;
  const t = (id, l) => `<button data-act="addtab" data-v="${id}" aria-pressed="${tab === id}">${l}</button>`;
  const defaults = `<div class="two" style="margin-top:12px"><label class="sans" style="display:grid;gap:4px;font:600 12px var(--sans);color:var(--muted)">Status<select id="defStatus" class="sans" style="min-height:44px;border:1px solid var(--line2);border-radius:8px;background:transparent;padding:0 10px;font:500 15px var(--sans)">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === a.defStatus ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="sans" style="display:grid;gap:4px;font:600 12px var(--sans);color:var(--muted)">Format<select id="defFormat" class="sans" style="min-height:44px;border:1px solid var(--line2);border-radius:8px;background:transparent;padding:0 10px;font:500 15px var(--sans)">${Object.entries(FORMAT_LABELS).map(([k, v]) => `<option value="${k}" ${k === a.defFormat ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>`;
  let body = '';
  if (tab === 'scan') {
    body = `${defaults}<div class="vid"><video id="vid" playsinline muted autoplay></video><div class="fr"></div></div>
      <div class="btns"><button class="btn" data-act="camstart">Kamera starten</button><label class="btn ghost" for="photoIn">Foto aufnehmen</label><input id="photoIn" type="file" accept="image/*" capture="environment" class="hidden"></div>
      <p class="msg" id="scanMsg" role="status">Tippe auf „Kamera starten“.</p>
      <div id="scanResult"></div>
      <form class="form" data-form="manual-isbn" style="margin-top:8px"><div class="two" style="grid-template-columns:1fr auto"><label>ISBN von Hand<input name="isbn" inputmode="numeric" placeholder="978…" autocomplete="off"></label><button class="btn ghost" style="align-self:end" type="submit">Suchen</button></div></form>`;
  } else if (tab === 'list') {
    body = `${defaults}<form class="form" data-form="bulk"><label>ISBNs einfügen (eine pro Zeile oder mit Komma getrennt)<textarea name="isbns" rows="8" placeholder="978-3-596-90701-4&#10;9783641341060"></textarea></label>
      <div class="btns" style="margin-top:0"><button class="btn grow" type="submit">Hinzufügen</button></div></form><div id="bulkOut" class="prog" role="status"></div>`;
  } else {
    body = `<p class="sub">Bookology-Export (CSV) wählen. Titel, Autor:innen, Seiten, Daten und Bewertungen werden übernommen. Cover und fehlende Angaben lade ich danach nach.</p>
      <div class="btns"><label class="btn grow" for="csvIn">CSV-Datei wählen</label><input id="csvIn" type="file" accept=".csv,text/csv,text/plain" class="hidden"></div><div id="csvOut" class="prog" role="status"></div>`;
  }
  return `<div class="scrim" data-act="closeSheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Buch hinzufügen" data-stop>
    <div class="sheet-head"><span style="width:44px"></span><span class="grab"></span><button class="icon-btn" style="border:0" data-act="closeSheet" aria-label="Schließen">${ICON.close}</button></div>
    <h2>Buch hinzufügen</h2>
    <div class="seg" style="margin-top:12px;width:max-content" role="group" aria-label="Weg">${t('scan', 'Scannen')}${t('list', 'ISBN-Liste')}${t('csv', 'CSV-Import')}</div>
    ${body}</div></div>`;
}

export function foundCard(info, isbn, existing) {
  const b = { title: info.title || '', authors: info.authors || '', cover_path: info.coverPath || '', cover_color: null };
  const sources = info.diag ? Object.entries(info.diag).map(([k, v]) => `${k}: ${v}`).join(' · ') : '';
  return `<form class="found" data-form="found" data-isbn="${esc(isbn)}">
    <div class="row">${coverHtml({ ...b, title: b.title || 'ISBN ' + isbn }, true)}<div style="min-width:0;flex:1">
      ${existing ? `<p class="msg ok" style="margin:0 0 6px">Schon im Bestand – wird nur deiner Bibliothek hinzugefügt.</p>` : (info.found ? '' : `<p class="msg bad" style="margin:0 0 6px">Keine Daten gefunden. Bitte ergänzen.</p>`)}
      <div class="form" style="margin-top:0">
        <label>Titel<input name="title" value="${esc(info.title || '')}" required></label>
        <label>Autor:in<input name="authors" value="${esc(info.authors || '')}"></label>
        <div class="two"><label>Seiten<input type="number" min="1" name="pages" value="${info.pages || ''}" inputmode="numeric"></label><label>Jahr<input type="number" name="year" value="${info.year || ''}"></label></div>
      </div></div></div>
    <p class="note">ISBN ${esc(isbn)}${info.publisher ? ' · ' + esc(info.publisher) : ''}${sources ? '<br>Quellen: ' + esc(sources) : ''}</p>
    <div class="btns"><button class="btn grow" type="submit">Hinzufügen</button><button class="btn ghost" type="button" data-act="discard">Verwerfen</button></div>
  </form>`;
}

/* ---------- Einstellungen ---------- */
export function settingsSheet(S) {
  const others = S.profiles.filter((p) => p.id !== S.me.id);
  return `<div class="scrim" data-act="closeSheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Konto" data-stop>
    <div class="sheet-head"><span style="width:44px"></span><span class="grab"></span><button class="icon-btn" style="border:0" data-act="closeSheet" aria-label="Schließen">${ICON.close}</button></div>
    <h2>Konto</h2><p class="sub">${esc(S.me.email)}</p>
    <form class="form" data-form="profile"><label>Anzeigename<input name="name" value="${esc(S.me.name)}" required></label><div class="btns" style="margin-top:0"><button class="btn" type="submit">Speichern</button></div></form>
    <h3 class="sec">Bibliothek ansehen</h3>
    <div class="btns" style="margin-top:6px"><button class="btn ${S.viewUser === S.me.id ? '' : 'ghost'}" data-act="viewuser" data-id="${S.me.id}">Meine</button>
      ${others.map((p) => `<button class="btn ${S.viewUser === p.id ? '' : 'ghost'}" data-act="viewuser" data-id="${p.id}">${esc(p.display_name || 'Unbenannt')}</button>`).join('')}</div>
    <h3 class="sec">Daten</h3>
    <div class="btns" style="margin-top:6px"><button class="btn ghost" data-act="enrich">Fehlende Cover und Daten nachladen</button><button class="btn ghost" data-act="export">Als CSV exportieren</button></div>
    <div id="setOut" class="prog" role="status"></div>
    <div class="btns"><button class="btn danger grow" data-act="logout">Abmelden</button></div>
    <p class="ver">Version ${APP_VERSION} · Stand ${APP_DATE}</p>
  </div></div>`;
}

/* ---------- Tagesansicht (Statistik) ---------- */
export function daySheet(S, date, dd, byId) {
  const rows = Object.entries(dd ? dd.books : {}).sort((a, b) => b[1].pages - a[1].pages).map(([id, v]) => {
    const e = byId.get(id); if (!e) return '';
    const p = Math.round(v.pages);
    return `<button class="dayrow" data-act="open" data-id="${id}">${coverHtml(e.book, true)}<span class="body"><b>${esc(e.book.title)}</b><span>${esc(e.book.authors || '')}</span><span>${p} ${p === 1 ? 'Seite' : 'Seiten'}${v.est ? ' (geschätzt)' : ''}${e.category ? ' · ' + esc(e.category) : ''}</span></span></button>`;
  }).join('');
  const total = dd ? Math.round(dd.pages) : 0;
  return `<div class="scrim" data-act="closeSheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Gelesen am ${deDate(date)}" data-stop>
    <div class="sheet-head"><span style="width:44px"></span><span class="grab"></span><button class="icon-btn" style="border:0" data-act="closeSheet" aria-label="Schließen">${ICON.close}</button></div>
    <h2>${parseDate(date).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2>
    <p class="sub">${total} Seiten gelesen</p>
    ${rows || '<p class="note">An diesem Tag wurde nichts erfasst.</p>'}
  </div></div>`;
}

/* ---------- Buch abbrechen ---------- */
export const ABANDON_REASONS = {
  'Sprache & Stil': ['Sprache/Stil spricht mich nicht an', 'Übersetzung wirkt schwach'],
  Inhalt: ['Zu langatmig, zieht sich', 'Handlung/Thema trägt nicht', 'Figuren bleiben mir fremd', 'Zu vorhersehbar, zu viele Klischees', 'Inhaltlich zu belastend'],
  Erwartung: ['Hält nicht, was Klappentext/Rezensionen versprechen', 'Zu oberflächlich, zu wenig Anspruch'],
  Zeitpunkt: ['Gerade nicht der richtige Moment (später erneut)', 'Zu anspruchsvoll für die aktuelle Phase', 'Anderes Buch hat Vorrang'],
  Sonstiges: ['Sonstiges']
};
export function abandonSheet(S, e, lp, tracked) {
  const pages = e.book.pages || 0;
  const reasons = Object.entries(ABANDON_REASONS).map(([g, l]) => `<optgroup label="${esc(g)}">${l.map((r) => `<option ${r === e.abandon_reason ? 'selected' : ''}>${esc(r)}</option>`).join('')}</optgroup>`).join('');
  return `<div class="scrim" data-act="closeSheet"><div class="sheet" role="dialog" aria-modal="true" aria-label="Buch abbrechen" data-stop>
    <div class="sheet-head"><span style="width:44px"></span><span class="grab"></span><button class="icon-btn" style="border:0" data-act="closeSheet" aria-label="Schließen">${ICON.close}</button></div>
    <h2>Abbrechen: ${esc(e.book.title)}</h2>
    <form class="form" data-form="abandon" data-id="${e.id}" data-tracked="${tracked ? 1 : 0}">
      ${tracked
        ? `<p class="note box">Gelesen bis Seite <b>${lp}</b>${pages ? ' von ' + pages : ''} (aus deinem Lese-Log). Diese Seiten zählen in der Statistik weiter mit.</p>`
        : `<label>Bis zu welcher Seite hast du gelesen?<input name="page" type="number" inputmode="numeric" min="1" ${pages ? `max="${pages}"` : ''} value="${lp || ''}" placeholder="Seite" required></label>
           <p class="note" style="margin-top:-6px">Für dieses Buch ist kein Lesefortschritt erfasst. Die Seiten werden gleichmäßig vom Beginn bis zum Abbruch auf die Statistik verteilt.</p>
           <label>Begonnen am<input name="started" type="date" value="${e.started_at || ''}" ${e.started_at ? '' : 'required'}></label>`}
      <label>Grund<select name="reason" required><option value="">– bitte wählen –</option>${reasons}</select></label>
      <label>Anmerkung (optional)<textarea name="note" rows="2" placeholder="z. B. nach 80 Seiten keine Bindung zu den Figuren">${esc(e.notes || '')}</textarea></label>
      <div class="two"><label>Abgebrochen am<input name="date" type="date" value="${today()}"></label>
      <label>Bewertung (optional)<select name="rating"><option value="">keine</option>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${e.rating === n ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select></label></div>
      <button class="btn" type="submit">Als abgebrochen speichern</button>
    </form></div></div>`;
}

/* ---------- Lesetipps (Prototyp) ---------- */
export function recoView(S, entries) {
  const r = analyze(entries), i = r.info;
  const ro = S.viewUser !== S.me.id;
  const fmtDay = (d) => deDate(d);
  const phases = r.phases.slice(0, 5).map((p) => `<div class="phase${p.active ? ' act' : ''}">
      <div class="ph-h"><b>${esc(p.label)}</b><span class="pill" style="background:${p.active ? 'var(--green)' : 'var(--muted)'}">${p.active ? 'aktuell' : 'früher'}</span></div>
      <p class="sub">${p.books.length} Bücher · ${fmtDay(p.from)} – ${fmtDay(p.to)}${p.avg ? ' · Ø ' + num(p.avg, 1) + ' ★' : ''}</p>
      <div class="mini">${p.books.map((x) => `<button data-act="open" data-id="${x.id}" aria-label="${esc(x.book.title)}">${coverHtml(x.book, true)}</button>`).join('')}</div>
    </div>`).join('');
  const picks = r.picks.filter((p) => p.score > 0).slice(0, 8).map((p) => `<button class="pick" data-act="open" data-id="${p.e.id}">${coverHtml(p.e.book, true)}
      <span class="body"><b>${esc(p.e.book.title)}</b><span>${esc(p.e.book.authors || '')}${p.e.book.pages ? ' · ' + p.e.book.pages + ' S.' : ''}</span>
      ${p.reasons.slice(0, 2).map((x) => `<span class="why">${esc(x.text)}</span>`).join('')}</span></button>`).join('');
  const thin = i.rated < 10 || i.themed < 10;
  const nAct = r.phases.filter((p) => p.active).length;
  return `${header(S, 'Lesetipps', 'Lesephasen, Literaturpreise, Lieblingsverlage')}
  <details class="fold" ${S.phasesOpen ? 'open' : ''}><summary data-act="phasesfold">Deine Lesephasen<span>${nAct ? nAct + ' aktuell' : r.phases.length + ' erkannt'} ›</span></summary>
  ${thin ? `<div class="note box"><b>Datenlage noch dünn.</b> ${i.rated} von ${i.done} gelesenen Büchern haben Sterne, ${i.themed} von ${i.total} Büchern ein Thema (Kategorie, Lesereihe). Je mehr davon gepflegt ist, desto treffender werden die Tipps.</div>` : ''}
  ${phases || '<p class="note">Noch keine Phase erkennbar. Eine Phase entsteht, wenn du mindestens zwei Bücher zum selben Thema (Kategorie oder Lesereihe) innerhalb von vier Monaten liest.</p>'}
  <h3 class="sec">Als Nächstes aus deinem Regal</h3>
  ${picks || '<p class="note">Noch keine passenden Bücher im Regal gefunden.</p>'}
  ${ro ? '' : '<p class="note">Die Reihenfolge beruht auf deinen Themen, Autor:innen und Sternen.</p>'}</details>
  <section class="tipsec">${prizeSection(S)}</section>
  <section class="tipsec">${favSection(S)}</section>`;
}
