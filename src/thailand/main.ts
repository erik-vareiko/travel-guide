import '../shared/style.css';
import placesJson from './data/places.json';
import nightMd from './data/night.md?raw';
import { CATS, CITIES, CITY_ORDER, GROUP_ORDER, GROUPS, P, PAY_LABEL, POI, POI_ORDER, PRICE_CHIPS, PRICE_LABEL, POI_DRAW, POI_GLYPH, POI_MINZOOM, RATE, RATE_RUB, SPLIT, TRIP_DAYS, TRIP_START, type Group } from './content';
import { GUIDE } from './plan';
import { nowIn, status } from '../shared/hours';
import { PHRASES, type Phrase } from './phrases';
import { analyticsAvailable, debounced, initAnalytics, isOptedOut, setOptOut, setProps, track, whenReady } from '../shared/analytics';
import { TripMap, type Theme } from '../shared/map';
import { initSwitcher } from '../shared/trips';
import { mdSections } from '../shared/md';
import type { City, Place, PoiKind, PoiRow } from './types';
import { $, copy, dist, esc, gmapsDir, gmapsSearch, km, plural, store, thb, toast, walkMin } from '../shared/util';

const places = placesJson as Place[];
const byName = new Map(places.map((p) => [p.name, p]));
const guideIds = Object.fromEntries(CITY_ORDER.map((c) => [c, GUIDE[c].picks.map((n) => byName.get(n)).filter((p): p is Place => !!p).map((p) => p.id)])) as Record<City, number[]>;
const groupOf = (p: Place): Group => CATS[p.cat].g;

const favs = new Set<number>(store.get<number[]>('th-fav', []));
const F = { city: store.get<City | null>('th-city', 'bkk'), groups: new Set<Group>(), q: '', fav: false, open: false, price: 0, noCash: false };
let sel: number | null = null;
let route: City | null = null;

// ---------- icons ----------
const svg = (d: string, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${extra}><path d="${d}"/></svg>`;
const I = {
  x: svg('M6 6l12 12M18 6 6 18'),
  route: svg('m4 11 16-7-7 16-2-7z'),
  save: svg('M6 4h12v16l-6-4-6 4z'),
  bulb: svg('M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z'),
  warn: svg('M12 4 2.5 20h19zM12 10v4M12 17v.5'),
  chev: svg('m9 5 7 7-7 7'),
  down: svg('m6 9 6 6 6-6'),
  pin: svg('M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'),
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  ext: svg('M14 4h6v6M20 4l-9 9M18 14v6H4V6h6'),
};
const glyph = (g: Group) => svg(GROUPS[g].glyph);
const thumb = (p: Place) => `<span class="thumb" style="--c:var(--g-${groupOf(p)})">${glyph(groupOf(p))}</span>`;
const poiIcon = (k: PoiKind) => {
  const g = POI_GLYPH[k];
  return `<span class="qi" aria-hidden="true">${g.text ?? svg(g.path!)}</span>`;
};
const cityLabel = (c: City | null) => (c ? CITIES[c].label : 'Весь Таиланд');

// ---------- trip day ----------
const today = new Date();
today.setHours(0, 0, 0, 0);
const dayIdx = Math.round((today.getTime() - TRIP_START.getTime()) / 864e5);
const inTrip = dayIdx >= 0 && dayIdx < TRIP_DAYS;
const daysLeft = () => Math.min(TRIP_DAYS, Math.max(1, TRIP_DAYS - Math.max(0, dayIdx)));

// ---------- theme ----------
type ThemePref = 'system' | 'light' | 'dark';
let themePref = store.get<ThemePref>('tg-theme', 'system');
const darkMq = matchMedia('(prefers-color-scheme: dark)');
const effTheme = (): Theme => (themePref === 'dark' || (themePref === 'system' && darkMq.matches) ? 'dark' : 'light');
function applyTheme(): void {
  const t = effTheme();
  document.documentElement.dataset.theme = t;
  const bg = t === 'dark' ? '#0F0F11' : '#FAF8F4';
  document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach((m) => { m.content = bg; });
  document.querySelectorAll<HTMLElement>('#theme [data-theme]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === themePref)));
  tm.setTheme(t); // only called once tm exists
  setProps({ theme: t });
}
darkMq.addEventListener('change', () => { if (themePref === 'system') applyTheme(); });
$('theme').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-theme]');
  if (!b) return;
  themePref = b.dataset.theme as ThemePref;
  store.set('tg-theme', themePref);
  track('theme', { pref: themePref });
  applyTheme();
});

// ---------- map ----------
let locating = false;
const sheet = $('sheet');
const sheetBody = $('sheet-body');
const sheetPx = () => (sheet.classList.contains('on') && innerWidth < 900 ? sheet.offsetHeight : 0);
const COUNTRY = { c: [12.6, 100.6] as [number, number], z: 5.2 };

const tm = new TripMap<Place, PoiKind>($('map'), places, effTheme(), {
  start: F.city ? CITIES[F.city] : COUNTRY,
  groups: GROUPS,
  groupOf,
  poi: { dir: 'thailand', kinds: POI_DRAW, minzoom: POI_MINZOOM, glyph: POI_GLYPH },
}, {
  place: (id) => openPlace(id, false, 'map'),
  poi: (kind, row) => openPoi(kind, row, false, 'map'),
  empty: () => closeSheet(),
  located: (pos, denied) => {
    $('f-me').classList.remove('wait');
    $('f-me').classList.toggle('on', !!pos);
    if (!pos && denied) toast('Геопозиция выключена. Карта работает и без неё; включить можно в настройках браузера.');
    if (locating) { track('locate', { ok: !!pos, denied: !!denied }); locating = false; }
    if (pos) renderList();
  },
});
applyTheme();

// ---------- views ----------
type View = 'map' | 'places' | 'plan' | 'phrases' | 'more' | 'budget' | 'night';
function go(v: View): void {
  document.querySelectorAll<HTMLElement>('.view').forEach((s) => s.classList.toggle('on', s.id === `v-${v}`));
  const tab = v === 'budget' || v === 'night' ? 'more' : v;
  document.querySelectorAll<HTMLElement>('.tabs [data-v]').forEach((b) => {
    if (b.dataset.v === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (v === 'map') requestAnimationFrame(() => tm.map.resize());
  if (v === 'places') renderList();
  if (v === 'more') renderBudgetCard();
  $(`v-${v}`).scrollTop = 0;
}
document.querySelector('.tabs')!.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
  if (b) { go(b.dataset.v as View); track('view', { v: b.dataset.v }); }
});
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-go]');
  if (b) go(b.dataset.go as View);
});

// ---------- filters ----------
let now = nowIn('Asia/Bangkok');
const haystack = (p: Place) => `${p.name} ${p.th} ${p.area} ${p.desc} ${p.type} ${CATS[p.cat].label} ${GROUPS[groupOf(p)].label} ${CITIES[p.city].label}`.toLowerCase();
/** 18+ places stay off the map and the list until their chip is on or they are searched for by name. */
const adultOk = (p: Place) => p.cat !== 'adult' || F.groups.has('adult') || !!F.q;
const match = (p: Place) =>
  (!F.city || p.city === F.city) &&
  adultOk(p) &&
  (!F.groups.size || F.groups.has(groupOf(p))) &&
  (!F.price || (!!p.pl && p.pl <= F.price)) &&
  (!F.noCash || (!!p.pay && p.pay !== 'cash')) &&
  (!F.open || status(p, now)?.open === true) &&
  (!F.fav || favs.has(p.id)) &&
  (!F.q || F.q.split(/\s+/).every((w) => haystack(p).includes(w)));
const filtered = () => places.filter(match);

type ChipFn = (attr: string, on: boolean, label: string) => string;
const chip: ChipFn = (attr, on, label) => `<button class="chip" ${attr} aria-pressed="${on}">${esc(label)}</button>`;
const groupChips = () => GROUP_ORDER
  .map((g) => `<button class="chip" data-group="${g}" aria-pressed="${F.groups.has(g)}" style="--c:var(--g-${g})"><i></i>${esc(GROUPS[g].label)}</button>`)
  .join('');
const cityChips = () => chip('data-city=""', !F.city, 'Все') + CITY_ORDER.map((c) => chip(`data-city="${c}"`, F.city === c, CITIES[c].label)).join('');
const priceChips = () => PRICE_CHIPS.map(([v, l]) => chip(`data-price="${v}"`, F.price === v, l)).join('');
const foodOn = () => F.groups.has('food');
function syncFilters(): void {
  const fav = chip('data-fav', F.fav, `Мои${favs.size ? ' · ' + favs.size : ''}`);
  const open = chip('data-open', F.open, 'Открыто сейчас');
  $('lcity').innerHTML = cityChips();
  $('lchips').innerHTML = open + fav + '<span class="sep"></span>' + groupChips();
  $('lsub').hidden = !foodOn();
  if (foodOn()) $('lsub').innerHTML = priceChips() + chip('data-nocash', F.noCash, 'Можно без наличных');
  const n = F.groups.size + +F.fav + +F.open + +!!F.price + +F.noCash;
  $('fcount').hidden = !n;
  $('fcount').textContent = String(n);
  $('f-filter').classList.toggle('on', n > 0);
  $('f-filter').setAttribute('aria-label', n ? `Фильтры, выбрано ${n}` : 'Фильтры');
  // The map always shows every city; only the list is limited to the chosen one.
  const all = places.filter((p) => match({ ...p, city: F.city ?? p.city }));
  tm.setVisible(all.map((p) => p.id));
  renderQuick();
  renderList();
  if (filtersOpen) renderFilterSheet();
}
// Map filters live in a bottom sheet: chips wrap instead of scrolling sideways over the map.
let filtersOpen = false;
function renderFilterSheet(): void {
  const keep = sheet.scrollTop;
  const count = filtered().length;
  sheetBody.innerHTML = `<div class="fsheet">
    <div class="sk"><span>Фильтры · ${esc(cityLabel(F.city))} · ${count} ${plural(count, 'место', 'места', 'мест')}</span><button class="x" aria-label="Закрыть">${I.x}</button></div>
    <h4>Показать</h4><div class="chips">${chip('data-open', F.open, 'Открыто сейчас')}${chip('data-fav', F.fav, `Мои${favs.size ? ' · ' + favs.size : ''}`)}</div>
    <h4>Что ищем</h4><div class="chips">${groupChips()}</div>
    ${foodOn() ? `<h4>Цена на человека и оплата</h4><div class="chips">${priceChips()}${chip('data-nocash', F.noCash, 'Можно без наличных')}</div>`
    : '<p class="muted">Выберите «Еда», чтобы появились фильтры по цене и оплате. Места 18+ видны, только когда выбран их фильтр.</p>'}
    <div class="foot"><button class="btn" data-freset>Сбросить</button><button class="btn ink" data-fdone>Показать ${count}</button></div></div>`;
  sheet.scrollTop = keep;
}
function openFilters(): void {
  openSheet('', true);
  filtersOpen = true;
  renderFilterSheet();
}
$('f-filter').addEventListener('click', () => { openFilters(); track('filter_open'); });
function onChip(e: Event): void {
  const b = (e.target as HTMLElement).closest<HTMLElement>('.chip');
  if (!b) return;
  const d = b.dataset;
  if (d.group) {
    const g = d.group as Group;
    if (F.groups.has(g)) F.groups.delete(g); else F.groups.add(g);
  } else if ('city' in d) { setCity((d.city || null) as City | null, false); return; }
  else if ('fav' in d) F.fav = !F.fav;
  else if ('open' in d) F.open = !F.open;
  else if (d.price) F.price = F.price === +d.price ? 0 : +d.price;
  else if ('nocash' in d) F.noCash = !F.noCash;
  else return;
  if (!foodOn()) { F.price = 0; F.noCash = false; }
  track('filter_change', { group: d.group, on: b.getAttribute('aria-pressed') !== 'true' });
  syncFilters();
}
$('lcity').addEventListener('click', onChip);
$('lchips').addEventListener('click', onChip);
$('lsub').addEventListener('click', onChip);
function resetFilters(): void {
  F.groups.clear(); F.fav = false; F.open = false; F.price = 0; F.noCash = false;
  F.q = '';
  $<HTMLInputElement>('q').value = $<HTMLInputElement>('mq').value = '';
  syncFilters();
}

// ---------- city ----------
function setCity(c: City | null, fly: boolean): void {
  F.city = c;
  store.set('th-city', c);
  track('city', { city: c });
  if (fly) { const v = c ? CITIES[c] : COUNTRY; tm.view(v.c, v.z); }
  syncFilters();
}
function openCities(): void {
  const n = (c: City) => places.filter((p) => p.city === c && p.cat !== 'adult').length;
  openSheet(`<div class="sk"><span>Город</span><button class="x" aria-label="Закрыть">${I.x}</button></div>
    <div class="nlist">${CITY_ORDER.map((c) => `<button data-pickcity="${c}" aria-pressed="${F.city === c}"><span>${esc(CITIES[c].label)}<small>${n(c)} мест</small></span><em>${F.city === c ? 'сейчас' : ''}</em></button>`).join('')}
    <button data-pickcity=""><span>Весь Таиланд<small>Все города на одной карте</small></span><em>${F.city ? '' : 'сейчас'}</em></button></div>`);
}

// ---------- search (map and list share one query) ----------
const trackSearch = debounced((where: string) => { if (F.q) track('search', { q: F.q, results: filtered().length, where }); }, 1200);
function onSearch(e: Event): void {
  const inp = e.target as HTMLInputElement;
  F.q = inp.value.trim().toLowerCase();
  const other = $<HTMLInputElement>(inp.id === 'q' ? 'mq' : 'q');
  other.value = inp.value;
  syncFilters();
  trackSearch(inp.id === 'q' ? 'list' : 'map');
}
$('q').addEventListener('input', onSearch);
$('mq').addEventListener('input', onSearch);
$('mq').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  (e.target as HTMLInputElement).blur();
  // The map search looks across all cities.
  const r = places.filter((p) => match({ ...p, city: F.city ?? p.city }));
  if (r.length === 1) openPlace(r[0].id, true, 'search');
  else if (r.length && r.length < places.length) tm.fitTo(r);
  else if (!r.length) toast('Ничего не нашлось — попробуйте слово короче');
});

// ---------- quick row: city + layers ----------
function renderQuick(): void {
  $('quick').innerHTML = `<button class="qchip city" data-cities>${I.pin}${esc(cityLabel(F.city))}${I.down}</button>`
    + POI_ORDER.map((k) => `<button class="qchip" data-q="${k}" aria-pressed="${tm.isPoiOn(k)}">${poiIcon(k)}${esc(POI[k].label)}</button>`).join('');
}
$('quick').addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-cities]')) { openCities(); return; }
  const b = t.closest<HTMLElement>('[data-q]');
  if (!b) return;
  const k = b.dataset.q as PoiKind;
  const on = !tm.isPoiOn(k);
  track('layer_toggle', { kind: k, on });
  b.setAttribute('aria-pressed', String(on));
  tm.togglePoi(k, on).catch(() => {
    toast('Слой не загрузился. Проверьте сеть и попробуйте ещё раз.');
    void tm.togglePoi(k, false).then(renderQuick);
  });
  // Icons appear from street level: zoom there so the tap has a visible result.
  const minZ = POI_MINZOOM[k];
  if (on && tm.map.getZoom() < minZ + 0.5) tm.flyTo(tm.origin().pos, 0, minZ + 1.5);
});

// ---------- sheet ----------
let sheetReturn: HTMLElement | null = null;
function openSheet(html: string, full = false): void {
  filtersOpen = false;
  if (!sheet.classList.contains('on')) sheetReturn = document.activeElement as HTMLElement | null;
  sheetBody.innerHTML = html;
  sheet.classList.toggle('full', full);
  sheet.scrollTop = 0;
  sheet.classList.add('on');
}
function closeSheet(): void {
  const wasOpen = sheet.classList.contains('on');
  filtersOpen = false;
  sheet.classList.remove('on', 'full');
  if (sel !== null) {
    sel = null;
    tm.select(null, false);
  }
  tm.clearPoiSel();
  if (wasOpen && sheet.contains(document.activeElement)) sheetReturn?.focus();
}
sheet.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('.x')) closeSheet();
  else if (t.closest('[data-more]')) { sheet.classList.add('full'); if (sel !== null) track('place_more', pinfo(sel)); }
});
sheet.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
$('grab').addEventListener('click', () => sheet.classList.toggle('full'));
let touchY: number | null = null;
sheet.addEventListener('touchstart', (e) => { touchY = sheet.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
sheet.addEventListener('touchend', (e) => {
  if (touchY === null) return;
  const dy = e.changedTouches[0].clientY - touchY;
  touchY = null;
  if (dy < -40) sheet.classList.add('full');
  else if (dy > 60) {
    if (sheet.classList.contains('full')) sheet.classList.remove('full');
    else closeSheet();
  }
}, { passive: true });

// ---------- open status ----------
function stClass(p: Place): string {
  const st = status(p, now);
  if (!st) return '';
  return st.open ? (st.soon ? 'soon' : 'open') : st.text.startsWith('Закрыто') || st.text.startsWith('Уже') ? 'closed' : '';
}
function stHTML(p: Place): string {
  const st = status(p, now);
  return st ? `<span class="st ${stClass(p)}">${esc(st.text)}</span>` : '';
}
const stBadge = (p: Place) => {
  const st = status(p, now);
  return st ? `<span class="badge ${stClass(p)}">${esc(st.text)}</span>` : '';
};
const tagsHTML = (p: Place) => (p.pl ? `<div class="tags"><span>${PRICE_LABEL[p.pl]}</span></div>` : '');
// Re-evaluate "open now" every minute.
setInterval(() => {
  now = nowIn('Asia/Bangkok');
  if (F.open) syncFilters();
  else if ($('v-places').classList.contains('on')) renderList();
}, 60_000);

// ---------- place sheet ----------
const favBtn = (id: number) => `<button class="ibtn" data-favid="${id}" aria-pressed="${favs.has(id)}" aria-label="Сохранить в мои места">${I.save}</button>`;
const routeLink = (p: Place, cls: string, label = 'Маршрут') => `<a class="btn ${cls}" data-act="route" data-pid="${p.id}" href="${gmapsDir(`${p.name}, ${p.addr}`)}" target="_blank" rel="noopener">${I.route}${label}</a>`;

const pinfo = (id: number) => ({ id, name: places[id].name, cat: places[id].cat, city: places[id].city });
function openPlace(id: number, fly: boolean, from: string): void {
  sel = id;
  track('place_open', { ...pinfo(id), from });
  const p = places[id];
  const g = groupOf(p);
  const k = tm.me ? km(tm.me, p) : null;
  const distBadge = k !== null ? `<span class="badge">${k < 3 ? `~${walkMin(k)} мин пешком` : `${dist(k)} от вас`}</span>` : '';
  openSheet(`
    <div class="sk"><span class="k" style="--kc:var(--g-${g})"><span class="dot" style="--c:var(--g-${g})"></span>${esc(CATS[p.cat].label)} · ${esc(p.type)} · ${esc(p.area)}</span><button class="x" aria-label="Закрыть">${I.x}</button></div>
    <h3>${esc(p.name)}</h3>${p.th ? `<div class="jp" lang="th">${esc(p.th)}</div>` : ''}
    <div class="badges">${stBadge(p)}${p.price ? `<span class="badge">${esc(p.price)}</span>` : ''}${p.pay ? `<span class="badge">${PAY_LABEL[p.pay]}</span>` : ''}${distBadge}</div>
    <div class="acts">${routeLink(p, 'primary grow')}<button class="btn" data-showth="${id}"><span lang="th" aria-hidden="true" style="font-weight:700">ก</span>Показать</button>${favBtn(id)}</div>
    <p class="desc clamp">${esc(p.desc)}</p>
    <button class="mbtn" data-more>Подробнее</button>
    <div class="more">${p.tip ? `<div class="tip">${I.bulb}<p><b>Совет.</b> ${esc(p.tip)}</p></div>` : ''}
      ${tagsHTML(p)}
      <dl class="facts">${p.hours ? `<dt>Часы</dt><dd>${esc(p.hours)}</dd>` : ''}${p.dates ? `<dt>Даты</dt><dd>${esc(p.dates)}</dd>` : ''}</dl>
      <div class="addr"><span>${esc(p.addr)}</span><button class="btn sm" data-copy="${esc(p.addr)}" data-act="copy" data-pid="${id}">${I.copy}Копировать</button></div>
      <div class="links"><a class="btn sm" data-act="gmaps" data-pid="${id}" href="${gmapsSearch(p.name, p.addr)}" target="_blank" rel="noopener">Google Maps</a>${p.url ? `<a class="btn sm" data-act="site" data-pid="${id}" href="${esc(p.url)}" target="_blank" rel="noopener">Сайт ${I.ext}</a>` : ''}</div></div>`);
  tm.select(id, fly, sheetPx());
}

function poiTitle(kind: PoiKind, row: PoiRow): string {
  return row[2] || POI[kind].one;
}
function poiFacts(kind: PoiKind, row: PoiRow): string {
  const f: string[] = [];
  if ((kind === 'exchange' || kind === 'pharmacy') && row[3]) f.push(`часы: ${row[3]}`);
  if (kind === 'hospital') {
    if (row[3] === 'yes') f.push('есть приёмный покой');
    if (row[4]) f.push(`тел. ${row[4]}`);
  }
  return f.join(' · ');
}
function openPoi(kind: PoiKind, row: PoiRow, fly: boolean, from: string): void {
  track('poi_open', { kind, from });
  sel = null;
  tm.select(null, false);
  const p = { lng: row[0], lat: row[1] };
  const k = tm.me ? km(tm.me, p) : null;
  const facts = poiFacts(kind, row);
  const tel = kind === 'hospital' && row[4] ? `<a class="btn" href="tel:${esc(row[4].split(/[;,]/)[0].replace(/[^\d+]/g, ''))}">Позвонить</a>` : '';
  openSheet(`
    <div class="sk"><span class="k">${esc(POI[kind].one)}</span><button class="x" aria-label="Закрыть">${I.x}</button></div>
    <h3>${esc(poiTitle(kind, row))}</h3>
    <div class="badges">${k !== null ? `<span class="badge">${k < 3 ? `~${walkMin(k)} мин пешком` : `${dist(k)} от вас`}</span>` : ''}</div>
    ${facts ? `<p class="desc">${esc(facts)}</p>` : ''}
    <p class="muted" style="margin-bottom:14px">${esc(POI[kind].note)}</p>
    <div class="acts"><a class="btn primary grow" data-act="poi_route" data-kind="${kind}" href="${gmapsDir(`${p.lat},${p.lng}`, k !== null && k < 2 ? 'walking' : 'transit')}" target="_blank" rel="noopener">${I.route}Маршрут</a>${tel}</div>`);
  if (fly) void tm.focusPoi(kind, row, sheetPx());
}

// ---------- nearby now ----------
async function openNearby(): Promise<void> {
  const o = tm.origin();
  track('nearby_open', { gps: o.gps });
  const openNear = places
    .filter((p) => p.cat !== 'adult' && status(p, now)?.open && km(o.pos, p) < 6)
    .sort((a, b) => km(o.pos, a) - km(o.pos, b))
    .slice(0, 8);
  const cards = openNear.map((p) => {
    const k = km(o.pos, p);
    return `<button class="ncard" data-np="${p.id}">${thumb(p)}<span class="tx"><b>${esc(p.name)}</b><small>${stHTML(p)}</small><small class="num">${esc(p.type)} · ${o.gps ? `${walkMin(k)} мин` : dist(k)}</small></span></button>`;
  }).join('');
  openSheet(`<div class="sk"><span>${o.gps ? 'Рядом с вами' : 'Рядом с центром карты'}</span><button class="x" aria-label="Закрыть">${I.x}</button></div>
    <h3>Открыто рядом${openNear.length ? ` <span style="font-weight:500;color:var(--ink2)">· ${openNear.length}</span>` : ''}</h3>
    ${cards ? `<div class="ncards">${cards}</div>` : '<p class="muted">Поблизости сейчас ничего не открыто. Сдвиньте карту или откройте «Места».</p>'}
    ${o.gps ? '' : '<p class="muted">Включите геопозицию (кнопка-стрелка справа), чтобы считать от вас.</p>'}
    <h4>Полезное</h4>
    <div class="near-grid">${POI_ORDER.map((k) => `<button data-near="${k}">${poiIcon(k)}<span><b>${POI[k].one}</b><span id="nd-${k}">ищу…</span></span></button>`).join('')}</div>`);
  for (const k of POI_ORDER) {
    try {
      const [n] = await tm.nearest(k, o.pos, 1);
      const el = document.getElementById(`nd-${k}`);
      if (el) el.textContent = n && n.d < 30 ? `${dist(n.d)} · ~${walkMin(n.d)} мин` : 'нет рядом';
    } catch {
      const el = document.getElementById(`nd-${k}`);
      if (el) el.textContent = 'не загрузилось';
    }
  }
}
async function openNearList(kind: PoiKind): Promise<void> {
  const o = tm.origin();
  track('nearby_kind', { kind, gps: o.gps });
  let list: { row: PoiRow; d: number }[];
  try {
    list = await tm.nearest(kind, o.pos, 6);
    await tm.togglePoi(kind, true);
  } catch {
    toast('Не получилось загрузить точки. Проверьте сеть.');
    return;
  }
  renderQuick();
  openSheet(`<div class="sk"><span>${POI[kind].label}: ближайшие ${o.gps ? 'к вам' : 'к центру карты'}</span><button class="x" aria-label="Закрыть">${I.x}</button></div>
    <div class="nlist">${list.map((n, i) => `<button data-nk="${kind}" data-ni="${i}"><span>${esc(poiTitle(kind, n.row))}<small>${esc(poiFacts(kind, n.row) || POI[kind].one)}</small></span><em>${dist(n.d)}${n.d < 3 ? ` · ${walkMin(n.d)} мин` : ''}</em></button>`).join('')}</div>
    <p class="muted">${esc(POI[kind].note)}</p>`);
  nearCache = list.map((n) => n.row);
}
let nearCache: PoiRow[] = [];
sheetBody.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('.fsheet')) {
    if (t.closest('[data-fdone]')) {
      track('filter_apply', { count: filtered().length });
      closeSheet();
      const r = filtered();
      if (r.length && r.length < places.length) tm.fitTo(r);
    } else if (t.closest('[data-freset]')) {
      track('filter_reset');
      resetFilters();
    } else onChip(e);
    return;
  }
  const pc = t.closest<HTMLElement>('[data-pickcity]');
  if (pc) { closeSheet(); setCity((pc.dataset.pickcity || null) as City | null, true); return; }
  const np = t.closest<HTMLElement>('[data-np]');
  if (np) { openPlace(+np.dataset.np!, true, 'nearby'); return; }
  const n = t.closest<HTMLElement>('[data-near]');
  if (n) { void openNearList(n.dataset.near as PoiKind); return; }
  const ni = t.closest<HTMLElement>('[data-ni]');
  if (ni) { const kind = ni.dataset.nk as PoiKind; openPoi(kind, nearCache[+ni.dataset.ni!], true, 'nearby'); return; }
  const sj = t.closest<HTMLElement>('[data-showth]');
  if (sj) showPlaceTh(+sj.dataset.showth!);
});
$('f-near').addEventListener('click', () => void openNearby());

// ---------- me ----------
$('f-me').addEventListener('click', () => {
  if (!tm.me) $('f-me').classList.add('wait');
  locating = true;
  tm.locate();
});

// ---------- shared clicks: favourite, copy ----------
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const f = t.closest<HTMLElement>('[data-favid]');
  if (f) {
    const id = +f.dataset.favid!;
    if (favs.has(id)) favs.delete(id); else favs.add(id);
    track('place_fav', { ...pinfo(id), on: favs.has(id) });
    store.set('th-fav', [...favs]);
    document.querySelectorAll<HTMLElement>(`[data-favid="${id}"]`).forEach((b) => b.setAttribute('aria-pressed', String(favs.has(id))));
    toast(favs.has(id) ? 'Сохранено в «Мои»' : 'Убрано из «Мои»');
    syncFilters();
    return;
  }
  const a = t.closest<HTMLElement>('[data-act]');
  if (a) track('place_action', { action: a.dataset.act, ...(a.dataset.pid ? pinfo(+a.dataset.pid) : { kind: a.dataset.kind }) });
  const c = t.closest<HTMLElement>('[data-copy]');
  if (c) void copy(c.dataset.copy!);
});

// ---------- places list ----------
const open = new Set<number>();
function showOnMap(id: number, from: string): void {
  if (route !== null) endRoute();
  go('map');
  requestAnimationFrame(() => openPlace(id, true, from));
}
function rowHTML(p: Place): string {
  const x = open.has(p.id);
  return `<article class="pc"><button class="pc-main" data-x="${p.id}" aria-expanded="${x}">${thumb(p)}<span class="pc-t">${esc(p.name)}</span><span class="pc-k">${tm.me ? dist(km(tm.me, p)) : F.city ? '' : esc(CITIES[p.city].label)}</span>${p.oh ? `<span class="pc-s">${stHTML(p)}</span>` : ''}<span class="pc-d">${esc(p.type)} · ${esc(p.area)}${p.price ? ' · ' + esc(p.price) : ''}</span></button>
    <div class="pc-more"${x ? '' : ' hidden'}>${tagsHTML(p)}<p class="desc">${esc(p.desc)}</p><dl class="facts" style="margin-top:0">${p.hours ? `<dt>Часы</dt><dd>${esc(p.hours)}</dd>` : ''}${p.dates ? `<dt>Даты</dt><dd>${esc(p.dates)}</dd>` : ''}${p.pay ? `<dt>Оплата</dt><dd>${PAY_LABEL[p.pay]}</dd>` : ''}</dl>${p.tip ? `<div class="tip">${I.bulb}<p><b>Совет.</b> ${esc(p.tip)}</p></div>` : ''}
    <div class="acts"><button class="btn sm ink" data-show="${p.id}">На карте</button>${routeLink(p, 'sm')}${favBtn(p.id)}</div></div></article>`;
}
let sortTouched = false;
function renderSortOptions(): void {
  const s = $<HTMLSelectElement>('sort');
  const cur = sortTouched ? s.value : '';
  const opts: [string, string][] = [];
  if (tm.me) opts.push(['me', 'Ближе ко мне']);
  opts.push(['cat', 'По типу'], ['name', 'По названию']);
  s.innerHTML = opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  s.value = opts.some(([v]) => v === cur) ? cur : opts[0][0];
}
function emptyHTML(): string {
  const [title, text] = F.fav && !favs.size
    ? ['Пока ничего не сохранено', 'Нажмите на закладку у места — оно соберётся здесь.']
    : F.q ? [`Ничего не нашлось по «${F.q}»`, F.city ? 'Попробуйте слово короче или выберите «Все» города.' : 'Попробуйте слово короче или другое написание.']
      : F.open ? ['Сейчас ничего не открыто', 'Снимите «Открыто сейчас» или часть фильтров.'] : ['Ничего не нашлось', 'Снимите часть фильтров или выберите другой город.'];
  return `<div class="empty"><span class="ic">${I.search}</span><b>${esc(title)}</b><span>${esc(text)}</span><button class="btn sm" data-clear>Сбросить фильтры</button></div>`;
}
function renderList(): void {
  renderSortOptions();
  const r = filtered();
  $('count').textContent = `${r.length} ${plural(r.length, 'место', 'места', 'мест')}`;
  const mode = $<HTMLSelectElement>('sort').value;
  if (mode === 'me' && tm.me) { const me = tm.me; r.sort((a, b) => km(me, a) - km(me, b)); }
  else if (mode === 'cat') r.sort((a, b) => GROUP_ORDER.indexOf(groupOf(a)) - GROUP_ORDER.indexOf(groupOf(b)) || a.name.localeCompare(b.name));
  else r.sort((a, b) => a.name.localeCompare(b.name));
  $('list').innerHTML = r.length ? r.map(rowHTML).join('') : emptyHTML();
}
$('sort').addEventListener('change', () => { sortTouched = true; renderList(); track('sort', { mode: $<HTMLSelectElement>('sort').value }); });
$('list').addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const x = t.closest<HTMLElement>('[data-x]');
  if (x) {
    const id = +x.dataset.x!;
    if (open.has(id)) open.delete(id); else { open.add(id); track('place_open', { ...pinfo(id), from: 'list' }); }
    x.setAttribute('aria-expanded', String(open.has(id)));
    (x.nextElementSibling as HTMLElement).hidden = !open.has(id);
    return;
  }
  const s = t.closest<HTMLElement>('[data-show]');
  if (s) showOnMap(+s.dataset.show!, 'list');
  if (t.closest('[data-clear]')) { track('filter_reset', { where: 'empty' }); resetFilters(); }
});

// ---------- cities guide ----------
const season = Object.fromEntries(P.season) as Partial<Record<City, string>>;
let curCity: City = F.city ?? 'bkk';
function renderPlan(): void {
  $('days').innerHTML = CITY_ORDER.map((c) => chip(`data-d="${c}"`, c === curCity, CITIES[c].label)).join('');
  const g = GUIDE[curCity];
  const ids = guideIds[curCity];
  $('day').innerHTML = `<p class="kicker">${esc(CITIES[curCity].label)} · ${places.filter((p) => p.city === curCity && p.cat !== 'adult').length} мест в гиде</p>
    <h2 style="margin-top:0;font-size:24px">${esc(g.title)}</h2><p class="desc">${esc(g.text)}</p>
    ${season[curCity] ? `<div class="tip">${svg('M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z')}<p><b>Погода в поездку.</b> ${esc(season[curCity])}</p></div>` : ''}
    <div class="warn">${I.warn}<span>${esc(g.warn)}</span></div>
    <button class="btn ink wide" data-route="${curCity}">${I.route}Лучшее на карте · ${ids.length}</button>
    <ol class="stops">${ids.map((id, i) => { const p = places[id]; return `<li><span class="n" style="--c:var(--g-${groupOf(p)})">${i + 1}</span><button class="t" data-show="${id}">${esc(p.name)}<small>${esc(p.type)} · ${esc(p.area)}${p.hours ? ' · ' + esc(p.hours) : ''}</small></button><a class="btn sm" data-act="route" data-pid="${id}" href="${gmapsDir(`${p.name}, ${p.addr}`)}" target="_blank" rel="noopener" aria-label="Маршрут: ${esc(p.name)}">Путь</a></li>`; }).join('')}</ol>`;
}
$('days').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-d]');
  if (!b) return;
  curCity = b.dataset.d as City;
  track('guide_city', { city: curCity });
  renderPlan();
  $('v-plan').scrollTop = 0;
});
$('day').addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const s = t.closest<HTMLElement>('[data-show]');
  if (s) { showOnMap(+s.dataset.show!, 'guide'); return; }
  const r = t.closest<HTMLElement>('[data-route]');
  if (r) startRoute(r.dataset.route as City);
});
function startRoute(c: City): void {
  track('route_start', { city: c });
  route = c;
  closeSheet();
  go('map');
  const rb = $('routebar');
  rb.innerHTML = `<div><b>${esc(CITIES[c].label)} · лучшее</b><span>Нажмите на номер — откроется карточка</span></div><button class="btn sm" id="rb-x">Все места</button>`;
  rb.hidden = false;
  $('msearch').hidden = true;
  $('quick').hidden = true;
  $('rb-x').addEventListener('click', endRoute);
  requestAnimationFrame(() => tm.showRoute(guideIds[c]));
}
function endRoute(): void {
  if (route !== null) track('route_end', { city: route });
  route = null;
  $('routebar').hidden = true;
  $('msearch').hidden = false;
  $('quick').hidden = false;
  tm.showRoute(null);
  closeSheet();
}

// ---------- budget ----------
interface Expense { a: number; n: string; c: string; t: number }
let exp = store.get<Expense[]>('th-exp', []);
let total = store.get<number>('th-total', 2500);
let bcat = SPLIT[0][0];
$<HTMLInputElement>('btotal').value = String(total);
function renderSplit(): void {
  const budget = total * RATE;
  const max = Math.max(...SPLIT.map((s) => s[2]));
  $('bsplit-h').textContent = `Как разложить €${total.toLocaleString('ru-RU')} на ${TRIP_DAYS} ${plural(TRIP_DAYS, 'день', 'дня', 'дней')}`;
  $('bbars').innerHTML = SPLIT.map(([l, c, v]) => `<div class="brow" style="--c:var(--g-${CATS[c].g})"><span>${esc(l)}</span><div class="t"><i style="width:${(v / max) * 100}%"></i></div><b>${thb(budget * v)}</b></div>`).join('');
}
$('bquick').innerHTML = [100, 300, 500, 1000].map((v) => `<button type="button" class="chip" data-add="${v}">+${thb(v)}</button>`).join('');
function renderCats(): void {
  $('bcats').innerHTML = SPLIT.map(([l, c]) => `<button type="button" class="chip" data-bc="${esc(l)}" aria-pressed="${l === bcat}" style="--c:var(--g-${CATS[c].g})"><i></i>${esc(l)}</button>`).join('');
}
const money = () => {
  const budget = total * RATE;
  const spent = exp.reduce((s, e) => s + e.a, 0);
  return { budget, spent, left: budget - spent, pct: Math.min(100, (spent / budget) * 100) };
};
function renderBudgetCard(): void {
  const { budget, spent, left, pct } = money();
  $('bsum').innerHTML = `<div class="top"><span>Бюджет поездки</span><span>${inTrip ? `день ${dayIdx + 1} из ${TRIP_DAYS}` : `${TRIP_DAYS} дн.`}</span></div>
    <div class="big">${thb(left)} <span>осталось · €${Math.round(left / RATE)}</span></div>
    <div class="sub">Потрачено ${thb(spent)} из ${thb(budget)} · ${thb(Math.max(0, left) / daysLeft())} в день</div>
    <div class="meter" aria-hidden="true"><i style="width:${pct}%"></i></div>`;
}
function renderBudget(): void {
  const { spent, left, pct } = money();
  $('bfig').innerHTML = `<div><b>${thb(left)}</b>осталось · €${Math.round(left / RATE)}</div><div><b>${thb(Math.max(0, left) / daysLeft())}</b>в день · ${daysLeft()} дн.</div><div><b>${thb(spent)}</b>потрачено</div>`;
  $('bmeter').style.width = `${pct}%`;
  $('bmeter-wrap').setAttribute('aria-valuenow', String(Math.round(pct)));
  $('blist').innerHTML = exp.map((e, i) => `<li><span>${esc(e.n || e.c)}<small>${esc(new Date(e.t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }))} · ${esc(e.c)}</small></span><b>${thb(e.a)}</b><button type="button" data-del="${i}" aria-label="Удалить трату ${thb(e.a)}">${I.x}</button></li>`).reverse().join('');
  renderBudgetCard();
  renderSplit();
}
$('bsum').addEventListener('click', () => { track('budget_open'); go('budget'); });
$('bquick').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-add]');
  if (!b) return;
  const i = $<HTMLInputElement>('bamt');
  i.value = String((+i.value || 0) + +b.dataset.add!);
});
$('bcats').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-bc]');
  if (b) { bcat = b.dataset.bc!; renderCats(); }
});
$('bform').addEventListener('submit', (e) => {
  e.preventDefault();
  const amt = $<HTMLInputElement>('bamt');
  const a = +amt.value;
  if (!(a > 0)) { amt.focus(); return; }
  exp.push({ a, n: $<HTMLInputElement>('bnote').value.trim(), c: bcat, t: Date.now() });
  track('budget_add', { cat: bcat, n: exp.length });
  store.set('th-exp', exp);
  amt.value = '';
  $<HTMLInputElement>('bnote').value = '';
  amt.blur();
  renderBudget();
  toast(`Добавлено: ${thb(a)}`);
});
$('blist').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-del]');
  if (!b) return;
  exp.splice(+b.dataset.del!, 1);
  store.set('th-exp', exp);
  renderBudget();
});
$('btotal').addEventListener('change', () => {
  const v = +$<HTMLInputElement>('btotal').value;
  if (v > 0) { total = v; store.set('th-total', v); renderBudget(); }
});
let armed = false;
$('bclear').addEventListener('click', (e) => {
  const b = e.currentTarget as HTMLElement;
  if (!armed) {
    armed = true;
    b.textContent = 'Точно?';
    setTimeout(() => { armed = false; b.textContent = 'Очистить траты'; }, 3000);
    return;
  }
  exp = [];
  store.set('th-exp', exp);
  armed = false;
  b.textContent = 'Очистить траты';
  renderBudget();
});

// ---------- converter: baht, euro, rouble ----------
const cb = $<HTMLInputElement>('cb');
const ce = $<HTMLInputElement>('ce');
const cr = $<HTMLInputElement>('cr');
const round = (v: number, d: number) => String(Math.round(v * 10 ** d) / 10 ** d);
function convert(from: 'b' | 'e' | 'r'): void {
  const src = { b: cb, e: ce, r: cr }[from];
  if (src.value === '') { cb.value = ce.value = cr.value = ''; return; }
  const baht = from === 'b' ? +cb.value : from === 'e' ? +ce.value * RATE : +cr.value * RATE_RUB;
  if (from !== 'b') cb.value = round(baht, 0);
  if (from !== 'e') ce.value = round(baht / RATE, 2);
  if (from !== 'r') cr.value = round(baht / RATE_RUB, 0);
}
cb.addEventListener('input', () => convert('b'));
ce.addEventListener('input', () => convert('e'));
cr.addEventListener('input', () => convert('r'));
convert('b');
$('rate-note').textContent = `Курс на ${new Date(P.rate.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}: €1 = ฿${RATE}, ₽1 = ฿${RATE_RUB}. В обменнике будет чуть хуже.`;

// ---------- full-screen cards: phrases, place name, hotel ----------
let showReturn: HTMLElement | null = null;
function showBig(o: { title: string; body: string; foot?: string; priv?: boolean }): void {
  const s = $('show');
  if (s.hidden) showReturn = document.activeElement as HTMLElement | null;
  s.classList.toggle('ph-no-capture', !!o.priv);
  $('show-title').textContent = o.title;
  $('show-body').innerHTML = o.body;
  $('show-foot').innerHTML = o.foot ?? '';
  s.hidden = false;
  $('show-close').focus();
}
function closeBig(): void {
  $('show').hidden = true;
  $('show-body').innerHTML = $('show-foot').innerHTML = '';
  showReturn?.focus();
}
$('show-close').addEventListener('click', closeBig);
$('show').addEventListener('keydown', (e) => { if (e.key === 'Escape') closeBig(); });

function showPlaceTh(id: number): void {
  const p = places[id];
  track('place_show', pinfo(id));
  showBig({
    title: 'Покажите водителю или прохожему',
    body: `<p class="lead" lang="th">ช่วยพาไปที่นี่หน่อยครับ</p><div class="ja" lang="th">${esc(p.th || p.name)}</div><p class="roma">${esc(p.name)}</p><p class="ru">Пожалуйста, отвезите меня сюда · ${esc(p.addr)}</p>`,
  });
}

interface Hotel { name: string; addr: string }
let hotel = store.get<Hotel | null>('th-hotel', null);
function renderHotel(): void {
  $('hotel-sub').textContent = hotel ? hotel.name || hotel.addr : 'Впишите адрес — покажете таксисту';
}
function showHotel(): void {
  const h = hotel ?? { name: '', addr: '' };
  track('hotel_open', { has: !!hotel });
  showBig({
    title: hotel ? 'Покажите водителю' : 'Мой отель',
    priv: true,
    body: hotel ? `<p class="lead" lang="th">ช่วยไปส่งที่โรงแรมนี้หน่อยครับ</p>
      <div class="taxi-box"><div class="ja" lang="th">${esc(h.addr)}</div>${h.name ? `<p class="st2">${esc(h.name)}</p>` : ''}</div>
      <p class="en">Пожалуйста, отвезите меня в этот отель.</p>`
      : `<p class="ru" style="text-align:left">Скопируйте из брони название и адрес отеля — лучше тайский вариант из Google Maps или письма отеля. Хранится только на этом телефоне.</p>
      <form id="hotel-form" class="block"><input class="inp" id="h-name" placeholder="Название отеля" value="${esc(h.name)}" autocomplete="off"><textarea class="inp" id="h-addr" rows="4" placeholder="Адрес, лучше по-тайски" required>${esc(h.addr)}</textarea><button class="btn primary wide" type="submit">Сохранить</button></form>`,
    foot: hotel ? `<p class="lock">${I.lock}Хранится только на этом телефоне</p>
      <div class="acts"><button class="btn" id="hotel-edit">Изменить</button><a class="btn primary grow" href="${gmapsDir(`${h.name} ${h.addr}`)}" target="_blank" rel="noopener">${I.route}Маршрут</a></div>` : '',
  });
}
$('hotel-open').addEventListener('click', showHotel);
$('show').addEventListener('submit', (e) => {
  if ((e.target as HTMLElement).id !== 'hotel-form') return;
  e.preventDefault();
  const name = $<HTMLInputElement>('h-name').value.trim();
  const addr = $<HTMLTextAreaElement>('h-addr').value.trim();
  hotel = addr ? { name, addr } : null;
  store.set('th-hotel', hotel);
  renderHotel();
  showHotel();
});

// ---------- phrases ----------
const flat: Phrase[] = PHRASES.flatMap(([, list]) => list);
$('phrases').innerHTML = PHRASES.map(([title, list]) => `<h2>${esc(title)}</h2><ul class="ph">${list.map((ph) => {
  const i = flat.indexOf(ph);
  return `<li><button data-ph="${i}"><span><b>${esc(ph.ru)}</b><span>${esc(ph.ro)}</span></span>${I.chev}</button></li>`;
}).join('')}</ul>`).join('');
function showPhrase(i: number): void {
  const ph = flat[i];
  track('phrase_show', { i, ru: ph.ru });
  const next = (i + 1) % flat.length;
  showBig({
    title: 'Покажите собеседнику',
    body: `<div class="ja" lang="th">${esc(ph.th)}</div><p class="roma">${esc(ph.ro)}</p><p class="ru">${esc(ph.ru)}</p>`,
    foot: `<button class="btn wide" data-phn="${next}">Следующая фраза ${I.chev}</button>`,
  });
}
$('phrases').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ph]');
  if (b) showPhrase(+b.dataset.ph!);
});
$('show').addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const n = t.closest<HTMLElement>('[data-phn]');
  if (n) showPhrase(+n.dataset.phn!);
  if (t.closest('#hotel-edit')) { const h = hotel; hotel = null; showHotel(); hotel = h; }
});

// ---------- more: events, holidays, practical info, night guide ----------
const events = places.filter((p) => p.cat === 'event').sort((a, b) => (a.d0 ?? '').localeCompare(b.d0 ?? ''));
$('events').innerHTML = events.map((p) => `<li><b>${esc(p.name)}</b><span class="m">${esc(p.dates)} · ${esc(CITIES[p.city].label)}${p.hours ? ' · ' + esc(p.hours) : ''}</span><div class="desc" style="margin:4px 0 0;font-size:15px">${esc(p.desc)}</div><div class="acts"><button class="btn sm ink" data-show="${p.id}">На карте</button></div></li>`).join('');
$('events').addEventListener('click', (e) => {
  const s = (e.target as HTMLElement).closest<HTMLElement>('[data-show]');
  if (s) showOnMap(+s.dataset.show!, 'events');
});
const fmtDate = (d: string) => new Date(d).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
$('closed').innerHTML = P.closed.map(([d, t]) => `<li><b>${esc(/^\d{4}-\d\d-\d\d$/.test(d) ? fmtDate(d) : d)}</b><span class="m">${esc(t)}</span></li>`).join('');
const INFO: [string, [string, string][]][] = [
  ['Въезд и виза', P.entry], ['Деньги', P.money], ['Транспорт', P.transport], ['Связь и приложения', P.connect],
  ['Этикет', P.etiquette], ['Безопасность и мошенники', P.safety],
];
$('info').innerHTML = INFO.map(([t, rows]) => `<details class="acc"><summary>${esc(t)}</summary><ul>${rows.map(([h, x]) => `<li><b>${esc(h)}.</b> ${esc(x)}</li>`).join('')}</ul></details>`).join('');
$('night').innerHTML = mdSections(nightMd).map(([t, html], i) => `<details class="acc md"${i === 0 ? ' open' : ''}><summary>${esc(t)}</summary><div>${html}</div></details>`).join('');
$('night-places').addEventListener('click', () => {
  F.groups.clear(); F.groups.add('adult');
  syncFilters();
  go('places');
});

// ---------- first-run hint ----------
function showHint(): void {
  go('map');
  const target = $('quick');
  const r = target.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'coach';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'coach-t');
  el.innerHTML = `<div class="hole" style="left:${r.left + 8}px;top:${r.top - 4}px;width:${Math.min(r.width, innerWidth) - 16}px;height:${r.height - 2}px"></div>
    <div class="tipbox" style="top:${r.bottom + 12}px"><h2 id="coach-t">Город и полезные слои</h2><p>Первая кнопка переключает город. Дальше — 7-Eleven, обменники, аптеки и больницы на карте. Еда, пляжи, бары и 18+ — в фильтрах у поиска.</p>
    <div class="acts"><button class="btn ink" data-ok>Понятно</button></div></div>`;
  document.body.append(el);
  const done = () => { el.remove(); store.set('th-hint', 1); };
  el.querySelector<HTMLElement>('[data-ok]')!.addEventListener('click', () => { track('hint_done'); done(); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(); });
  el.querySelector<HTMLElement>('[data-ok]')!.focus();
  track('hint_show');
}
$('hint-again').addEventListener('click', showHint);

// ---------- offline ----------
let offlineDismissed = false;
function syncOnline(): void {
  $('offline').hidden = navigator.onLine || offlineDismissed;
}
addEventListener('offline', () => { offlineDismissed = false; syncOnline(); track('offline'); });
addEventListener('online', () => { syncOnline(); });
$('offline-x').addEventListener('click', () => { offlineDismissed = true; syncOnline(); });

// ---------- analytics (off unless a key is set in analytics.ts) ----------
const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
initAnalytics('', { trip: 'thailand',  standalone, trip_day: inTrip ? dayIdx + 1 : null, favs: favs.size, w: innerWidth, theme: effTheme() });
function renderStats(): void {
  $('statsbox').innerHTML = `<label class="switch"><span>Анонимная статистика<small>Помогает понять, какие функции полезны.</small></span><input type="checkbox" id="stats-on" ${isOptedOut() ? '' : 'checked'}></label>`;
}
$('statsbox').addEventListener('change', (e) => setOptOut(!(e.target as HTMLInputElement).checked));
whenReady(renderStats);
if (!analyticsAvailable()) $('statsbox').hidden = true;

// ---------- boot ----------
initSwitcher('thailand');
syncFilters();
renderPlan();
renderCats();
renderBudget();
renderHotel();
syncOnline();
if (!store.get('th-hint', 0)) tm.map.once('load', () => setTimeout(() => { if ($('v-map').classList.contains('on') && !document.querySelector('.coach')) showHint(); }, 700));

