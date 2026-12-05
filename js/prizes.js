// Literaturpreise: Deutscher Buchpreis (unten RAW), Booker und International Booker (RAW_INTL). Quelle: Börsenverein / thebookerprizes.com.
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

// Booker Prize (BK) und International Booker Prize (IB): nominierter Titel (englisch) und, falls vorhanden, die deutsche Ausgabe.
// ISBN = deutsche Ausgabe (DNB), sonst die englische Ausgabe. Booker: Longlist Ende Juli, Shortlist Sep., Preis Nov.
// International Booker: Longlist Ende Feb., Shortlist Apr., Preis Mai.
// [Preis, Jahr, Stufe, Autor:in, nominierter Titel, deutscher Titel ('' = keine Übersetzung), Verlag, ISBN, Seiten, Ausgabejahr]
const RAW_INTL = [
  ['booker', 2025, 'long', "Claire Adam", "Love Forms", "Was uns immer bleibt", "Luchterhand", '9783630878621', 316, 2026],
  ['booker', 2025, 'long', "Tash Aw", "The South", "Der Süden", "Luchterhand", '9783630878324', 284, 2026],
  ['booker', 2025, 'long', "Natasha Brown", "Universality", "Von allgemeiner Gültigkeit", "Suhrkamp", '9783518432198', 158, 2025],
  ['booker', 2025, 'long', "Jonathan Buckley", "One Boat", '', "Fitzcarraldo Editions", '9781804271766', 0, 2025],
  ['booker', 2025, 'short', "Susan Choi", "Flashlight", "Leuchtzeichen", "Piper", '9783492075046', 575, 2026],
  ['booker', 2025, 'short', "Kiran Desai", "The Loneliness of Sonia and Sunny", "Die Einsamkeit von Sonia und Sunny", "S. Fischer", '9783100153388', 744, 2026],
  ['booker', 2025, 'short', "Katie Kitamura", "Audition", '', "Fern Press", '9781911717324', 0, 2025],
  ['booker', 2025, 'short', "Ben Markovits", "The Rest of Our Lives", '', "Faber & Faber", '9780571388547', 0, 2025],
  ['booker', 2025, 'short', "Andrew Miller", "The Land in Winter", "Das Land im Winter", "Luchterhand", '9783630878232', 442, 2026],
  ['booker', 2025, 'long', "Maria Reva", "Endling", "Ein Königreich für eine Schnecke", "dtv", '9783423285483', 479, 2026],
  ['booker', 2025, 'preis', "David Szalay", "Flesh", "Was nicht gesagt werden kann", "Claassen", '9783546101509', 380, 2025],
  ['booker', 2025, 'long', "Benjamin Wood", "Seascraper", "Der Krabbenfischer", "DuMont", '9783755800613', 221, 2025],
  ['booker', 2025, 'long', "Ledia Xhoga", "Misinterpretation", '', "Daunt Books", '9781917092180', 0, 2025],
  ['booker', 2026, 'long', "Chloe Aridjis", "The Shadow of the Object", '', "Chatto & Windus", '9781784746384', 0, 2026],
  ['booker', 2026, 'long', "Emma Cline", "Switzy", "In die Schweiz", "Hanser", '9783446288379', 382, 2026],
  ['booker', 2026, 'long', "Makenna Goodman", "Helen of Nowhere", '', "Fitzcarraldo Editions", '9781804272206', 0, 2026],
  ['booker', 2026, 'preis', "M. John Harrison", "The End of Everything", '', "Serpent's Tail", '9781800812949', 0, 2026],
  ['booker', 2026, 'short', "Marlon James", "The Disappearers", '', "Hamish Hamilton", '9780593717202', 0, 2026],
  ['booker', 2026, 'short', "Luke Kennard", "Black Bag", '', "John Murray", '9781638933380', 0, 2026],
  ['booker', 2026, 'long', "Kenan Orhan", "The Renovation", '', "Hamish Hamilton", '9780241745786', 0, 2026],
  ['booker', 2026, 'short', "Rebecca Perry", "May We Feed the King", '', "Granta", '9781803513867', 0, 2026],
  ['booker', 2026, 'long', "Gwendoline Riley", "The Palm House", '', "Picador", '9798896230526', 0, 2026],
  ['booker', 2026, 'short', "Elizabeth Strout", "The Things We Never Say", '', "Viking", '9780241814307', 0, 2026],
  ['booker', 2026, 'short', "Douglas Stuart", "John of John", "John of John", "Hanser Berlin", '9783446285828', 558, 2026],
  ['booker', 2026, 'long', "Djamel White", "All Them Dogs", '', "John Murray", '9781399824477', 0, 2026],
  ['booker', 2026, 'long', "Missouri Williams", "The Vivisectors", '', "4th Estate", '9780374619299', 0, 2026],
  ['ibp', 2025, 'long', "Ibtisam Azem", "The Book of Disappearance", '', "And Other Stories", '9781916751026', 0, 2024],
  ['ibp', 2025, 'short', "Solvej Balle", "On the Calculation of Volume I", "Über die Berechnung des Rauminhalts I", "Matthes & Seitz Berlin", '9783751810401', 0, 2023],
  ['ibp', 2025, 'long', "Gaëlle Bélem", "There's a Monster Behind the Door", '', "Bullaun Press", '9781739842369', 0, 2024],
  ['ibp', 2025, 'long', "Mircea Cărtărescu", "Solenoid", "Solenoid", "Zsolnay", '9783552059481', 903, 2019],
  ['ibp', 2025, 'long', "Dahlia de la Cerda", "Reservoir Bitches", "Reservoir Bitches", "CulturBooks", '9783959882453', 182, 2025],
  ['ibp', 2025, 'short', "Vincent Delecroix", "Small Boat", "Schiffbruch", "Luchterhand", '9783630878638', 153, 2026],
  ['ibp', 2025, 'long', "Saou Ichikawa", "Hunchback", '', "Viking", '9780241700785', 0, 2025],
  ['ibp', 2025, 'short', "Hiromi Kawakami", "Under the Eye of the Big Bird", '', "Granta", '9781803512365', 0, 2024],
  ['ibp', 2025, 'long', "Christian Kracht", "Eurotrash", "Eurotrash", "Kiepenheuer & Witsch", '9783462050837', 209, 2021],
  ['ibp', 2025, 'short', "Vincenzo Latronico", "Perfection", "Die Perfektionen", "Claassen", '9783546100694', 124, 2023],
  ['ibp', 2025, 'preis', "Banu Mushtaq", "Heart Lamp", "Meistens bleibt ja die Frau zu Hause", "Kjona", '9783910372818', 251, 2026],
  ['ibp', 2025, 'long', "Astrid Roemer", "On a Woman's Madness", "Vom Wahnsinn einer Frau", "Residenz", '9783701717828', 317, 2024],
  ['ibp', 2025, 'short', "Anne Serre", "A Leopard-Skin Hat", "Ein Leopardenhut", "Nagel & Kimche", '9783312015030', 156, 2026],
  ['ibp', 2026, 'short', "Shida Bazyar", "The Nights Are Quiet in Tehran", "Nachts ist es leise in Teheran", "Kiepenheuer & Witsch", '9783462048919', 283, 2016],
  ['ibp', 2026, 'long', "Gabriela Cabezón Cámara", "We Are Green and Trembling", '', "Charco Press", '9781787304765', 0, 2025],
  ['ibp', 2026, 'long', "Anjet Daanje", "The Remembered Soldier", "Der erinnerte Soldat", "Friedenauer Presse", '9783751880091', 0, 2024],
  ['ibp', 2026, 'long', "Mathias Énard", "The Deserters", "Tanz des Verrats", "Hanser Berlin", '9783446279568', 252, 2024],
  ['ibp', 2026, 'long', "Ia Genberg", "Small Comfort", '', "HarperVia", '9781035433957', 0, 2025],
  ['ibp', 2026, 'short', "Rene Karabash", "She Who Remains", "Die Bleibende", "Mauke", '9783948259365', 152, 2026],
  ['ibp', 2026, 'short', "Daniel Kehlmann", "The Director", "Lichtspiel", "Rowohlt", '9783498003876', 0, 2023],
  ['ibp', 2026, 'short', "Ana Paula Maia", "On Earth As It Is Beneath", '', "Charco Press", '9781917260107', 0, 2025],
  ['ibp', 2026, 'long', "Matteo Melchiorre", "The Duke", "Der letzte Cimamonte", "Atlantis", '9783715250380', 487, 2024],
  ['ibp', 2026, 'short', "Marie NDiaye", "The Witch", "Die Hexe", "Rotbuch", '9783888971846', 148, 1997],
  ['ibp', 2026, 'long', "Shahrnush Parsipur", "Women Without Men", "Frauen ohne Männer", "Suhrkamp", '9783518224717', 0, 0],
  ['ibp', 2026, 'long', "Olga Ravn", "The Wax Child", "Wachskind", "März", '9783755000563', 188, 2025],
  ['ibp', 2026, 'preis', "Yáng Shuāng-zǐ", "Taiwan Travelogue", '', "Graywolf Press", '9781644453155', 320, 2025],
];

// Preise: Name, Kurzname für Auswahl und Stempel
export const PRIZE_META = {
  dbp: { name: 'Deutscher Buchpreis', tab: 'Dt. Buchpreis', stamp: 'DBP' },
  booker: { name: 'Booker Prize', tab: 'Booker', stamp: 'BOOKER' },
  ibp: { name: 'International Booker Prize', tab: 'International', stamp: 'INT.<br>BOOKER' },
};
export const PRIZE_KINDS = Object.keys(PRIZE_META);
export const STAGE = { preis: 'Preis', short: 'Shortlist', long: 'Longlist' };
const RANK = { preis: 3, short: 2, long: 1 };
export const PRIZES = [
  ...RAW.map(([year, stage, author, title, publisher, month, isbn, pages]) => ({ prize: 'dbp', year, stage, author, title, orig: '', publisher, month, ed: Number(month.slice(0, 4)), isbn, pages, en: false })),
  ...RAW_INTL.map(([prize, year, stage, author, orig, de, publisher, isbn, pages, ed]) => ({ prize, year, stage, author, title: de || orig, orig, publisher, month: '', ed: ed || null, isbn, pages: pages || null, en: !de })),
];
export const prizeYears = (kind) => [...new Set(PRIZES.filter((p) => p.prize === kind).map((p) => p.year))].sort((a, b) => b - a);

const key = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
const surname = (a) => key(String(a || '').split(',')[0].trim().split(/\s+/).pop());
// Alle Nominierungen, zu denen ein Buch passt: über ISBN oder Titel (deutsch oder nominiert) + Nachname. Bestes zuerst.
export function prizesOf(book) {
  if (!book) return [];
  const t = key(book.title), sn = surname(book.authors);
  const hits = PRIZES.filter((p) => (book.isbn13 && p.isbn === book.isbn13) ||
    (t && (t === key(p.title) || t === key(p.orig)) && (!sn || sn === surname(p.author))));
  return hits.sort((a, b) => RANK[b.stage] - RANK[a.stage] || b.year - a.year);
}
export const prizeOf = (book) => prizesOf(book)[0] || null;
export const prizeLabel = (p) => (p ? PRIZE_META[p.prize].name + ' ' + p.year + ' · ' + STAGE[p.stage] : '');
export const stampHtml = (p) => (p ? `<span class="stamp${p.stage === 'preis' ? '' : ' alt'}${p.prize === 'ibp' ? ' l3' : ''}" aria-hidden="true">${PRIZE_META[p.prize].stamp}<br>${p.year}</span>` : '');
