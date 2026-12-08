import type { Cat, City, PoiKind } from './types';
import type { PoiGlyph } from '../shared/types';
import practical from './data/practical.json';

export const P = practical as unknown as {
  rate: { eur_thb: number; rub_thb: number; date: string; src: string };
  entry: [string, string][]; money: [string, string][]; transport: [string, string][];
  connect: [string, string][]; etiquette: [string, string][]; safety: [string, string][];
  season: [City, string][]; closed: [string, string][];
  phrases: [string, { th: string; rom: string; ru: string }[]][];
};
/** Baht per euro and per rouble. */
export const RATE = P.rate.eur_thb;
export const RATE_RUB = P.rate.rub_thb;
export const TRIP_START = new Date(2026, 11, 11);
export const TRIP_END = new Date(2027, 0, 22);
export const TRIP_DAYS = Math.round((TRIP_END.getTime() - TRIP_START.getTime()) / 864e5) + 1;

/** Map groups (design system "Shu & Sumi"): each has a colour per theme and a glyph, so colour is never the only cue. */
export type Group = 'food' | 'drinks' | 'see' | 'beach' | 'shop' | 'spa' | 'trip' | 'adult';
export const GROUPS: Record<Group, { label: string; light: string; dark: string; glyph: string }> = {
  food: { label: 'Еда', light: '#B86A00', dark: '#F2A23A', glyph: 'M4 11h16a8 8 0 0 1-16 0zM9 4v4M12 3v5M15 4v4' },
  see: { label: 'Что посмотреть', light: '#2160A8', dark: '#72A8F2', glyph: 'M12 3v3M9 9l3-3 3 3M7 13l5-4 5 4M5 20V13h14v7M10 20v-4h4v4' },
  beach: { label: 'Пляжи', light: '#0B7A6E', dark: '#4CC7B6', glyph: 'M4 11a8 8 0 0 1 16 0zM12 11v9M7 20h10' },
  shop: { label: 'Рынки и шопинг', light: '#B02E6C', dark: '#F27DB6', glyph: 'M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0' },
  spa: { label: 'Массаж и спа', light: '#4E7A1F', dark: '#9CCB5E', glyph: 'M12 20c-4 0-7-3-7-7 3 0 5 1 7 4 2-3 4-4 7-4 0 4-3 7-7 7zM12 16c-1.6-3-1.6-6.5 0-10 1.6 3.5 1.6 7 0 10' },
  drinks: { label: 'Бары и клубы', light: '#6A4BD6', dark: '#A792FF', glyph: 'M6 4h12l-6 8zM12 12v7M8 20h8' },
  trip: { label: 'Острова и поездки', light: '#5A6372', dark: '#AAB3C0', glyph: 'M3 19 9 9l4 6 3-4 5 8z' },
  adult: { label: 'Ночь 18+', light: '#A3123A', dark: '#FF6F8E', glyph: 'M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z' },
};
export const GROUP_ORDER: Group[] = ['food', 'see', 'beach', 'shop', 'spa', 'drinks', 'trip', 'adult'];

export const CATS: Record<Cat, { label: string; g: Group }> = {
  food: { label: 'Еда', g: 'food' },
  sights: { label: 'Достопримечательности', g: 'see' },
  beach: { label: 'Пляжи', g: 'beach' },
  market: { label: 'Рынки и шопинг', g: 'shop' },
  massage: { label: 'Массаж', g: 'spa' },
  bars: { label: 'Бары', g: 'drinks' },
  adult: { label: '18+', g: 'adult' },
  event: { label: 'События', g: 'see' },
  trip: { label: 'Поездки', g: 'trip' },
};

export const CITIES: Record<City, { label: string; c: [number, number]; z: number }> = {
  bkk: { label: 'Бангкок', c: [13.745, 100.53], z: 11.6 },
  pty: { label: 'Паттайя', c: [12.925, 100.875], z: 12.4 },
  hhq: { label: 'Хуахин', c: [12.56, 99.955], z: 12.2 },
  hkt: { label: 'Пхукет', c: [7.89, 98.33], z: 10.6 },
  phi: { label: 'Пхи-Пхи', c: [7.74, 98.77], z: 13.2 },
  cnx: { label: 'Чиангмай', c: [18.79, 98.985], z: 12.8 },
  kbv: { label: 'Краби', c: [8.04, 98.85], z: 11.2 },
  usm: { label: 'Самуи и Панган', c: [9.62, 100.0], z: 10.2 },
};
export const CITY_ORDER: City[] = ['bkk', 'pty', 'hhq', 'hkt', 'phi', 'kbv', 'usm', 'cnx'];

/** Utility layers are neutral on the map: an icon, not a colour, tells them apart. */
export const POI: Record<PoiKind, { label: string; one: string; note: string }> = {
  konbini: { label: '7-Eleven', one: 'Магазин 24/7', note: '7-Eleven, FamilyMart, Lotus’s go fresh: вода, еда, сим-карты, пополнение, часто банкомат. Туалета обычно нет.' },
  exchange: { label: 'Обмен', one: 'Обменник', note: 'Лучший курс — SuperRich (оранжевый и зелёный) и Vasu; в аэропорту и отелях хуже. Нужен паспорт, купюры по €50–100 без надрывов.' },
  pharmacy: { label: 'Аптеки', one: 'Аптека', note: 'Boots, Watsons, Fascino и местные аптеки: многое без рецепта, фармацевт обычно говорит по-английски.' },
  hospital: { label: 'Больницы', one: 'Больница', note: 'Частные больницы (Bumrungrad, Bangkok Hospital) — английский и быстро, но дорого: нужна страховка. Скорая — 1669.' },
};
/** Order in the layers row and the "nearby" grid. */
export const POI_ORDER: PoiKind[] = ['konbini', 'exchange', 'pharmacy', 'hospital'];

export const PAY_LABEL = { cash: 'Только наличные', qr: 'QR, без карт', card: 'Можно картой' } as const;
export const PRICE_LABEL = { 1: 'до ฿200', 2: '฿200–500', 3: '฿500–1,500', 4: '฿1,500–4,000' } as const;
/** Upper bounds offered as filter chips. */
export const PRICE_CHIPS: [number, string][] = [[1, 'до ฿200'], [2, 'до ฿500'], [3, 'до ฿1,500']];

/** [label, category colour key, share of the budget] */
export const SPLIT: [string, Cat, number][] = [
  ['Еда', 'food', 0.3],
  ['Транспорт и перелёты', 'trip', 0.2],
  ['Экскурсии и острова', 'sights', 0.18],
  ['Массаж и спа', 'massage', 0.1],
  ['Бары и ночь', 'bars', 0.14],
  ['Запас', 'event', 0.08],
];

/** Map icons for the utility layers, in draw order (densest first), and the zoom they appear from:
 *  hospitals matter from far away, shops only up close. */
export const POI_GLYPH: Record<PoiKind, PoiGlyph> = {
  konbini: { text: '24' },
  exchange: { text: '฿' },
  pharmacy: { path: 'M8.5 15.5 15.5 8.5a3.5 3.5 0 0 0-5-5l-7 7a3.5 3.5 0 0 0 5 5zM7 7l5 5' },
  hospital: { path: 'M12 5v14M5 12h14' },
};
export const POI_DRAW: PoiKind[] = ['konbini', 'pharmacy', 'exchange', 'hospital'];
export const POI_MINZOOM: Record<PoiKind, number> = { konbini: 14, pharmacy: 13.5, exchange: 12.5, hospital: 10.5 };
