/** [lng, lat, label, ...extra] as written by scripts/<trip>/fetch_poi.py */
export type PoiRow = [number, number, string, ...string[]];

export interface LatLng {
  lat: number;
  lng: number;
}

/** What the shared map and opening-hours code need from a trip's place. */
export interface BasePlace extends LatLng {
  id: number;
  name: string;
  /** Simplified OSM opening_hours: "Mo-Fr 11:00-15:00,17:00-21:00; Sa 12:00-26:00" (hours past 24 run into the next day). */
  oh?: string;
  /** Only open between these dates (YYYY-MM-DD), for events. */
  d0?: string;
  d1?: string;
}

/** A map group: one colour per theme and a glyph, so colour is never the only cue. */
export interface GroupStyle {
  light: string;
  dark: string;
  glyph: string;
}

/** Glyph for a utility icon on a 24-unit grid; text glyphs are drawn as text. */
export interface PoiGlyph {
  text?: string;
  path?: string;
}
