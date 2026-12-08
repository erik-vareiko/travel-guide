// Merges research/places-*.json into src/thailand/data/places.json and copies the practical info
// and the night-life guide. Checks every place: fields, city bounds, opening-hours syntax.
// Usage: npm run data
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath decodes %20: the project path may contain spaces.
const root = fileURLToPath(new URL('../..', import.meta.url));
const R = join(root, 'research');
const D = join(root, 'src', 'thailand', 'data');

// south, west, north, east: generous city areas incl. islands and day trips nearby
const BOUNDS = {
  bkk: [13.3, 98.9, 14.6, 101.0], // Ayutthaya, Kanchanaburi and the floating markets count as Bangkok trips
  pty: [12.6, 100.7, 13.1, 101.1],
  hhq: [12.2, 99.4, 12.95, 100.1], // incl. Cha-am, Pranburi, Sam Roi Yot
  hkt: [7.5, 97.5, 8.8, 98.9], // Similan and Phang Nga Bay included
  phi: [7.6, 98.65, 7.95, 98.85],
  cnx: [18.4, 98.4, 19.4, 99.3], // Elephant Nature Park is ~60 km north
  kbv: [7.6, 98.6, 8.3, 99.4], // Emerald Pool is inland to the east
  usm: [9.3, 99.6, 9.9, 100.2],
};
const CATS = new Set(['food', 'sights', 'beach', 'market', 'massage', 'bars', 'adult', 'event', 'trip']);
const OH = /^(([A-Z][a-z](-[A-Z][a-z])?)(,[A-Z][a-z](-[A-Z][a-z])?)*\s+(off|\d\d:\d\d-\d\d:\d\d(,\d\d:\d\d-\d\d:\d\d)*)(;\s*)?)+$|^24\/7$/;
const CAT_ORDER = [...CATS];
const CITY_ORDER = Object.keys(BOUNDS);

/** Research writes types in English; the app shows them in Russian. */
const TYPES_RU = JSON.parse(readFileSync(join(R, 'types-ru.json'), 'utf8'));
const files = readdirSync(R).filter((f) => /^places-.*\.json$/.test(f)).sort();
const all = [];
const problems = [];
for (const f of files) {
  for (const p of JSON.parse(readFileSync(join(R, f), 'utf8'))) {
    const where = `${f}: ${p.name}`;
    if (!BOUNDS[p.city]) { problems.push(`${where}: unknown city ${p.city}`); continue; }
    if (!CATS.has(p.cat)) { problems.push(`${where}: unknown cat ${p.cat}`); continue; }
    if (typeof p.lat !== 'number' || typeof p.lng !== 'number') { problems.push(`${where}: no coordinates, skipped`); continue; }
    const [s, w, n, e] = BOUNDS[p.city];
    if (p.lat < s || p.lat > n || p.lng < w || p.lng > e) { problems.push(`${where}: ${p.lat},${p.lng} outside ${p.city}, skipped`); continue; }
    if (p.oh === '' || p.oh === null) delete p.oh;
    if (p.oh && !OH.test(p.oh.trim())) { problems.push(`${where}: bad oh "${p.oh}", dropped`); delete p.oh; }
    if (p.pl !== undefined && ![1, 2, 3, 4].includes(p.pl)) delete p.pl;
    if (p.pay !== undefined && !['cash', 'qr', 'card'].includes(p.pay)) delete p.pay;
    if (all.some((q) => q.name === p.name && q.city === p.city)) { problems.push(`${where}: duplicate, skipped`); continue; }
    if (p.type && !TYPES_RU[p.type]) problems.push(`${where}: no Russian for type "${p.type}"`);
    p.type = TYPES_RU[p.type] ?? p.type;
    const { src: _src, ...rest } = p;
    all.push({ th: '', type: '', area: '', addr: '', price: '', hours: '', dates: '', url: '', desc: '', tip: '', ...rest, lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5) });
  }
}
all.sort((a, b) => CITY_ORDER.indexOf(a.city) - CITY_ORDER.indexOf(b.city) || CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || a.name.localeCompare(b.name));
all.forEach((p, i) => { p.id = i; });
// Venues placed at their complex's point would hide each other: fan repeats out ~15 m around it.
const seenAt = new Map();
for (const p of all) {
  const k = `${p.lat},${p.lng}`;
  const n = seenAt.get(k) ?? 0;
  seenAt.set(k, n + 1);
  if (n) {
    const a = n * 2.4;
    p.lat = +(p.lat + 0.00014 * Math.cos(a) * Math.sqrt(n)).toFixed(5);
    p.lng = +(p.lng + 0.00014 * Math.sin(a) * Math.sqrt(n)).toFixed(5);
  }
}
writeFileSync(join(D, 'places.json'), JSON.stringify(all, null, 0) + '\n');
// Practical info, plus season notes for cities added later (research/season-<city>.txt).
const practical = JSON.parse(readFileSync(join(R, 'practical.json'), 'utf8'));
for (const city of CITY_ORDER) {
  const f = join(R, `season-${city}.txt`);
  if (existsSync(f) && !practical.season.some(([c]) => c === city)) practical.season.push([city, readFileSync(f, 'utf8').trim()]);
}
writeFileSync(join(D, 'practical.json'), JSON.stringify(practical, null, 1) + '\n');
// The night guide is the main briefing plus optional extra sections (dating apps).
const extra = ['dating.md'].filter((f) => existsSync(join(R, f))).map((f) => readFileSync(join(R, f), 'utf8'));
writeFileSync(join(D, 'night.md'), [readFileSync(join(R, 'adult-guide.md'), 'utf8'), ...extra].join('\n\n'));

const count = {};
for (const p of all) count[p.city] = (count[p.city] ?? 0) + 1;
console.log(`${all.length} places`, count);
if (problems.length) console.log('Problems:\n  ' + problems.join('\n  '));
