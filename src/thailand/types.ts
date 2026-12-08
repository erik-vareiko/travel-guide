export type { LatLng, PoiRow } from '../shared/types';

export type Cat = 'food' | 'sights' | 'beach' | 'market' | 'massage' | 'bars' | 'adult' | 'event' | 'trip';
export type City = 'bkk' | 'pty' | 'hhq' | 'hkt' | 'phi' | 'kbv' | 'usm' | 'cnx';

export interface Place {
  id: number;
  city: City;
  cat: Cat;
  name: string;
  /** Thai name, shown big to a driver or passer-by. */
  th: string;
  type: string;
  area: string;
  addr: string;
  lat: number;
  lng: number;
  price: string;
  hours: string;
  dates: string;
  url: string;
  desc: string;
  tip: string;
  /** Simplified OSM opening_hours: "Mo-Fr 11:00-15:00,17:00-21:00; Sa 12:00-26:00" (hours past 24 run into the next day). */
  oh?: string;
  /** Only open between these dates (YYYY-MM-DD), for events. */
  d0?: string;
  d1?: string;
  /** Typical spend per person: 1 ≤ ฿200, 2 ≤ ฿500, 3 ≤ ฿1,500, 4 ≤ ฿4,000. */
  pl?: 1 | 2 | 3 | 4;
  /** cash = cash only, qr = Thai QR / PromptPay but no cards, card = cards ok. */
  pay?: 'cash' | 'qr' | 'card';
}

export type PoiKind = 'konbini' | 'exchange' | 'pharmacy' | 'hospital';
