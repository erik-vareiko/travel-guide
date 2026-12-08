export type { LatLng, PoiRow } from '../shared/types';

export type Cat = 'food' | 'shop' | 'anime' | 'bars' | 'karaoke' | 'act' | 'event' | 'trip';

export interface Place {
  id: number;
  cat: Cat;
  name: string;
  jp: string;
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
  dishes?: Dish[];
  /** Typical spend per person: 1 ≤ ¥1,500, 2 ≤ ¥3,000, 3 ≤ ¥6,000, 4 ≤ ¥10,000. */
  pl?: 1 | 2 | 3 | 4;
  /** cash = cash only, card = cards ok, ic = Suica/PayPay but no cards, nocash = cashless only. */
  pay?: 'cash' | 'card' | 'ic' | 'nocash';
}

export type Dish = 'ramen' | 'tsukemen' | 'soba' | 'sushi' | 'seafood' | 'wagyu' | 'meat' | 'sukiyaki' | 'yakitori' | 'izakaya'
  | 'tonkatsu' | 'tempura' | 'unagi' | 'kaiseki' | 'gyoza' | 'monja' | 'okonomiyaki' | 'chanko' | 'curry' | 'street' | 'sweets' | 'coffee';

/** Private data that only travels inside the invite link fragment, never in the repo. */
export interface Home {
  lat: number;
  lng: number;
  addr: string;
  ja: string;
  station?: { k: string; r: string; line: string; prev: string; next: string };
  routes?: [string, string, string][];
}

export type PoiKind = 'toilets' | 'bins' | 'smoking' | 'konbini' | 'exchange';
