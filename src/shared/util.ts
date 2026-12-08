import type { LatLng } from './types';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const money = (sym: string) => (n: number): string => sym + Math.round(n).toLocaleString('en-US');
export const yen = money('¥');
export const thb = money('฿');

export function km(a: LatLng, b: LatLng): number {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

export function dist(k: number): string {
  if (k < 1) return `${Math.max(10, Math.round(k * 100) * 10)} м`;
  return `${k < 20 ? k.toFixed(1).replace('.', ',') : Math.round(k)} км`;
}

/** Walking time at ~4.5 km/h with a 1.25 detour factor for city streets. */
export const walkMin = (k: number): number => Math.max(1, Math.round((k * 1.25 * 60) / 4.5));

export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(key);
      return v ? (JSON.parse(v) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage may be unavailable (private mode) */
    }
  },
  del(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

export const gmapsSearch = (name: string, addr: string): string =>
  'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${name}, ${addr}`);

/** Directions from the phone's current location (Google Maps fills the origin itself). */
export const gmapsDir = (dest: string, mode: 'transit' | 'walking' = 'transit'): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=${mode}`;

let toastTimer = 0;
export function toast(text: string): void {
  const t = $('toast');
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('on'), 2600);
}

export async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast('Скопировано');
  } catch {
    toast('Не получилось скопировать');
  }
}
