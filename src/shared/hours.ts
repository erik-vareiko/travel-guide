import type { BasePlace } from './types';

/** Minutes from the start of a weekday; an end past 1440 runs into the next day. */
type Span = [number, number];
/** Index 0 = Sunday, like Date#getDay. */
type Week = Span[][];

const DAY = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const DAY_RU = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MONTH_RU = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const cache = new Map<string, Week | null>();

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

function days(spec: string): number[] {
  const out = new Set<number>();
  for (const part of spec.split(',')) {
    const [a, b] = part.split('-').map((d) => DAY.indexOf(d));
    if (a < 0) continue;
    if (b === undefined || b < 0) { out.add(a); continue; }
    for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
  }
  return [...out];
}

/** Parses the simplified opening_hours used in places.json; later rules override earlier ones for their days. */
export function parse(oh: string): Week | null {
  if (cache.has(oh)) return cache.get(oh)!;
  let week: Week | null = Array.from({ length: 7 }, () => []);
  if (oh.trim() === '24/7') week = week.map(() => [[0, 1440]]);
  else {
    for (const rule of oh.split(';').map((r) => r.trim()).filter(Boolean)) {
      const m = rule.match(/^([A-Za-z,-]+)\s+(.+)$/);
      if (!m) { week = null; break; }
      const spans: Span[] = m[2] === 'off' ? [] : m[2].split(',').map((r) => {
        const [a, b] = r.split('-');
        return [toMin(a), toMin(b)];
      });
      for (const d of days(m[1])) week[d] = spans;
    }
  }
  cache.set(oh, week);
  return week;
}

export interface Now { day: number; min: number; date: string }

/** "Now" at the destination (IANA zone such as Asia/Tokyo), whatever the phone's time zone is. */
export function nowIn(timeZone: string, at = new Date()): Now {
  const f = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit' });
  const parts = Object.fromEntries(f.formatToParts(at).map((p) => [p.type, p.value]));
  return { day: DAY.indexOf(parts.weekday.slice(0, 2)), min: (+parts.hour % 24) * 60 + +parts.minute, date: `${parts.year}-${parts.month}-${parts.day}` };
}

const hhmm = (m: number) => {
  const t = ((m % 1440) + 1440) % 1440;
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export interface Status {
  open: boolean;
  /** closes within the hour */
  soon: boolean;
  text: string;
}

export function status(p: BasePlace, now: Now): Status | null {
  if (!p.oh) return null;
  if (p.d0 && now.date < p.d0) return { open: false, soon: false, text: `Начнётся ${+p.d0.slice(8)} ${MONTH_RU[+p.d0.slice(5, 7) - 1]}` };
  if (p.d1 && now.date > p.d1) return { open: false, soon: false, text: 'Уже закончилось' };
  const week = parse(p.oh);
  if (!week) return null;
  if (p.oh.trim() === '24/7') return { open: true, soon: false, text: 'Открыто круглосуточно' };
  const prev = (now.day + 6) % 7;
  // Today's spans, plus yesterday's that run past midnight (shifted to today's clock).
  const spans: Span[] = [...week[now.day], ...week[prev].filter(([, e]) => e > 1440).map(([s, e]): Span => [s - 1440, e - 1440])];
  const cur = spans.find(([s, e]) => now.min >= s && now.min < e);
  if (cur) {
    const left = cur[1] - now.min;
    return { open: true, soon: left <= 60, text: left <= 60 ? `Закроется через ${left} мин` : `Открыто до ${hhmm(cur[1])}` };
  }
  for (let i = 0; i < 7; i++) {
    const d = (now.day + i) % 7;
    const next = week[d].map(([s]) => s).filter((s) => i > 0 || s > now.min).sort((a, b) => a - b)[0];
    if (next !== undefined) {
      const when = i === 0 ? '' : i === 1 ? 'завтра ' : `${DAY_RU[d]} `;
      return { open: false, soon: false, text: `Закрыто · откроется ${when}в ${hhmm(next)}` };
    }
  }
  return { open: false, soon: false, text: 'Закрыто' };
}
