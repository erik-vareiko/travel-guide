import { store } from './util';

/** The trips in this app; each lives in its own page at <base>/<id>/. */
export type TripId = 'tokyo' | 'thailand';
export const TRIPS: { id: TripId; label: string; dates: string }[] = [
  { id: 'tokyo', label: 'Токио', dates: '4–11 дек' },
  { id: 'thailand', label: 'Таиланд', dates: '11 дек – 22 янв' },
];

/** Remember the open trip (the start page reopens it) and draw the trip switcher in «Ещё». */
export function initSwitcher(cur: TripId): void {
  store.set('trip', cur);
  const el = document.getElementById('trips');
  if (!el) return;
  el.innerHTML = TRIPS.map((t) => `<a href="${import.meta.env.BASE_URL}${t.id}/"${t.id === cur ? ' aria-current="page"' : ''}><b>${t.label}</b><small>${t.dates}</small></a>`).join('');
}
