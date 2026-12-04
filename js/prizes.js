// Deutscher Buchpreis: Longlist, Shortlist und Preis (Quelle: Börsenverein / deutscher-buchpreis.de).
// ISBN = gedruckte Erstausgabe laut Deutscher Nationalbibliothek. Jährlich ergänzen (Longlist Aug., Shortlist Sep., Preis Okt.).
// [Jahr, Stufe, Autor:in, Titel, Verlag, Erscheinungsmonat, ISBN, Seiten]
const RAW = [
  [2026, 'preis', "Shida Bazyar", "Die Lücken", "Kiepenheuer & Witsch", '2026-09', '9783462005011', 502],
  [2026, 'long', "Helene Bukowski", "Wer möchte nicht im Leben bleiben", "claassen", '2026-02', '9783546101585', 379],
  [2026, 'long', "Miriam Carbe", "Unerwünschte Töchter", "Carl Hanser", '2026-05', '9783446287426', 573],
  [2026, 'long', "Muri Darida", "King Cobra", "dtv", '2026-03', '9783423285186', 286],
  [2026, 'long', "Alisha Gamisch", "Parasiti", "Voland & Quist", '2026-03', '9783863914660', 237],
  [2026, 'short', "Franziska Gänsler", "Orca", "Kein & Aber", '2026-08', '9783036950990', 368],
  [2026, 'long', "Tomer Gardi", "Liefern", "Tropen", '2026-02', '9783608502633', 314],
  [2026, 'short', "Valeria Gordeev", "Die Zikade entschlüpft ihrer goldglänzenden Hülle", "S. Fischer", '2026-08', '9783103976342', 634],
  [2026, 'short', "Elias Hirschl", "Schleifen", "Paul Zsolnay", '2026-01', '9783552075887', 416],
  [2026, 'long', "Svenja Leiber", "Nelka", "Suhrkamp", '2026-02', '9783518432761', 204],
  [2026, 'long', "Leh-Wei Liao", "Glaszeit", "Luchterhand", '2026-08', '9783630878393', 288],
  [2026, 'short', "Peggy Mädler", "Selbstregulierung des Herzens", "Galiani Berlin", '2026-02', '9783869713359', 295],
  [2026, 'long', "Giuliano Musio", "Aus anderem Holz", "Luftschacht", '2026-09', '9783903422797', 277],
  [2026, 'long', "Yade Yasemin Önder", "Anti Müller", "park x ullstein", '2026-02', '9783988160652', 239],
  [2026, 'long', "Lukas Rietzschel", "Sanditz", "dtv", '2026-03', '9783423285162', 475],
  [2026, 'long', "Ingo Schulze", "Das Wasser im August", "S. Fischer", '2026-08', '9783103971668', 312],
  [2026, 'long', "Heinz Strunk", "Memories of Heidelberg", "Rowohlt", '2026-07', '9783498009748', 171],
  [2026, 'long', "Karosh Taha", "Gulistan", "DuMont", '2026-08', '9783755800729', 154],
  [2026, 'long', "Lilli Tollkien", "Mit beiden Händen den Himmel stützen", "Aufbau", '2026-03', '9783351042844', 255],
  [2026, 'short', "Dana Vowinckel", "Anton und Alma", "Suhrkamp", '2026-09', '9783518432976', 534],
  [2025, 'long', "Kathrin Bach", "Lebensversicherung", "Voland & Quist", '2025-02', '9783942375726', 237],
  [2025, 'long', "Marko Dinić", "Buch der Gesichter", "Paul Zsolnay", '2025-08', '9783552075771', 464],
  [2025, 'long', "Nava Ebrahimi", "Und Federn überall", "Luchterhand", '2025-09', '9783630877457', 350],
  [2025, 'preis', "Dorothee Elmiger", "Die Holländerinnen", "Carl Hanser", '2025-08', '9783446282988', 156],
  [2025, 'short', "Kaleb Erdmann", "Die Ausweichschule", "park x ullstein", '2025-07', '9783988160225', 298],
  [2025, 'long', "Annett Gröschner", "Schwebende Lasten", "C.H.Beck", '2025-04', '9783406829734', 279],
  [2025, 'long', "Dmitrij Kapitelman", "Russische Spezialitäten", "Hanser Berlin", '2025-02', '9783446282476', 182],
  [2025, 'long', "Jina Khayyer", "Im Herzen der Katze", "Suhrkamp", '2025-07', '9783518432488', 253],
  [2025, 'short', "Jehona Kicaj", "ë", "Wallstein", '2025-07', '9783835359499', 169],
  [2025, 'long', "Michael Köhlmeier", "Die Verdorbenen", "Carl Hanser", '2025-01', '9783446282506', 157],
  [2025, 'long', "Jonas Lüscher", "Verzauberte Vorbestimmung", "Carl Hanser", '2025-01', '9783446283046', 347],
  [2025, 'short', "Thomas Melle", "Haus zur Sonne", "Kiepenheuer & Witsch", '2025-08', '9783462004656', 315],
  [2025, 'long', "Jacinta Nandi", "Single Mom Supper Club", "Rowohlt Hundert Augen", '2025-06', '9783498007195', 315],
  [2025, 'long', "Gesa Olkusz", "Die Sprache meines Bruders", "Residenz", '2025-03', '9783701718016', 172],
  [2025, 'long', "Lena Schätte", "Das Schwarz an den Händen meines Vaters", "S. Fischer", '2025-03', '9783103976571', 187],
  [2025, 'long', "Lina Schwenk", "Blinde Geister", "C.H.Beck", '2025-08', '9783406837043', 190],
  [2025, 'short', "Fiona Sironic", "Am Samstag gehen die Mädchen in den Wald und jagen Sachen in die Luft", "Ecco", '2025-03', '9783753001067', 205],
  [2025, 'long', "Peter Wawerzinek", "Rom sehen und nicht sterben", "Penguin", '2025-09', '9783328604051', 223],
  [2025, 'short', "Christine Wunnicke", "Wachs", "Berenberg", '2025-03', '9783911327039', 176],
  [2025, 'long', "Feridun Zaimoglu", "Sohn ohne Vater", "Kiepenheuer & Witsch", '2025-02', '9783462005882', 279]
];
export const PRIZE_NAME = 'Deutscher Buchpreis';
export const PRIZE_SHORT = 'DBP';
export const STAGE = { preis: 'Preis', short: 'Shortlist', long: 'Longlist' };
const RANK = { preis: 3, short: 2, long: 1 };
export const PRIZES = RAW.map(([year, stage, author, title, publisher, month, isbn, pages]) => ({ year, stage, author, title, publisher, month, isbn, pages }));
export const PRIZE_YEARS = [...new Set(PRIZES.map((p) => p.year))].sort((a, b) => b - a);

const key = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
const surname = (a) => key(String(a || '').split(',')[0].trim().split(/\s+/).pop());
// Passt ein Buch der Bibliothek zu einem nominierten Titel? Über ISBN oder Titel + Nachname (andere Ausgaben)
export function prizeOf(book) {
  if (!book) return null;
  const t = key(book.title), sn = surname(book.authors);
  let best = null;
  for (const p of PRIZES) {
    const hit = p.isbn === book.isbn13 || (t && t === key(p.title) && (!sn || sn === surname(p.author)));
    if (hit && (!best || RANK[p.stage] > RANK[best.stage])) best = p;
  }
  return best;
}
export const prizeLabel = (p) => (p ? (p.stage === 'preis' ? 'Preis' : STAGE[p.stage]) + ' ' + p.year : '');
