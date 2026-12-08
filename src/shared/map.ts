import * as maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, GeoJSONSource, MapGeoJSONFeature } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { BasePlace, GroupStyle, LatLng, PoiGlyph, PoiRow } from './types';
import { km } from './util';

// Vite pre-bundles MapLibre away from its worker file, so point at the emitted asset explicitly.
maplibregl.setWorkerUrl(workerUrl);

export type Theme = 'light' | 'dark';

/** Basemap colours per theme ("Shu & Sumi"): quiet land, clear water and stations, nothing louder than our pins. */
const PAL = {
  light: {
    url: 'https://tiles.openfreemap.org/styles/positron',
    land: '#EEEBE5', resid: '#ECE8E1', water: '#C9DCE6', park: '#D8E5CF', building: '#E4E0D8', buildingLine: '#D9D4CB',
    path: '#F7F5F1', minor: '#FFFFFF', major: '#FFFFFF', majorCase: '#E3DFD7', motorway: '#FFFFFF', motorwayCase: '#D6D1C8',
    rail: '#B0AAA0', label: '#6E6A63', waterLabel: '#3F6B82', road: '#8C867C', station: '#3F3C37', stationDot: '#5E5A53',
    ink: '#1B1A18', halo: '#FAF8F4', ring: '#FFFFFF', glyph: '#FFFFFF', util: '#4A4844', utilGlyph: '#FFFFFF', acc: '#C8402B',
  },
  dark: {
    url: 'https://tiles.openfreemap.org/styles/dark',
    land: '#17181B', resid: '#18191C', water: '#0F2230', park: '#16231A', building: '#1E1F23', buildingLine: '#26272C',
    path: '#212226', minor: '#26272C', major: '#2A2B30', majorCase: '#2A2B30', motorway: '#3A3B42', motorwayCase: '#3A3B42',
    rail: '#3E3E46', label: '#8C8881', waterLabel: '#6F93A8', road: '#8C8881', station: '#C9C5BE', stationDot: '#A6A29B',
    ink: '#EEEBE6', halo: '#0F0F11', ring: '#0F0F11', glyph: '#111113', util: '#C9C5BE', utilGlyph: '#111113', acc: '#FF7A5C',
  },
} as const;

const FONT = ['Noto Sans Regular'];
const NAME: ExpressionSpecification = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
/** Everything trip-specific the map needs. */
export interface MapConfig<P extends BasePlace, K extends string> {
  start: { c: [number, number]; z: number };
  groups: Record<string, GroupStyle>;
  groupOf(p: P): string;
  /** Utility layers in draw order, densest first; files live in public/poi/<dir>/<kind>.json. */
  poi: { dir: string; kinds: readonly K[]; minzoom: Record<K, number>; glyph: Record<K, PoiGlyph> };
}

export interface MapEvents<K extends string> {
  place(id: number): void;
  poi(kind: K, row: PoiRow): void;
  empty(): void;
  located(pos: LatLng | null, denied: boolean): void;
}

type FC = GeoJSON.FeatureCollection;
const fc = (features: GeoJSON.Feature[] = []): FC => ({ type: 'FeatureCollection', features });
const pt = (lng: number, lat: number, props: Record<string, unknown> = {}): GeoJSON.Feature => ({
  type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: props,
});

export class TripMap<P extends BasePlace = BasePlace, K extends string = string> {
  readonly map: maplibregl.Map;
  me: LatLng | null = null;
  private readonly geo: maplibregl.GeolocateControl;
  private readonly poiRows: Partial<Record<K, PoiRow[]>> = {};
  private readonly poiOn = new Set<K>();
  private homeMarker: maplibregl.Marker | null = null;
  private ready: Promise<void>;
  private styled = false;
  private theme: Theme;
  // State re-applied whenever the basemap (and with it every layer) is swapped for the other theme.
  private routeIds: number[] | null = null;
  private visibleIds: number[] | null = null;
  private selId: number | null = null;
  private poiSel: PoiRow | null = null;

  constructor(el: HTMLElement, private readonly places: P[], theme: Theme, private readonly cfg: MapConfig<P, K>, private readonly ev: MapEvents<K>) {
    const start = cfg.start;
    this.theme = theme;
    this.map = new maplibregl.Map({
      container: el,
      style: PAL[theme].url,
      center: [start.c[1], start.c[0]],
      zoom: start.z,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    });
    this.map.touchZoomRotate.disableRotation();
    this.geo = new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: true,
      showAccuracyCircle: true,
      fitBoundsOptions: { maxZoom: 16 },
    });
    this.map.addControl(this.geo, 'bottom-right');
    this.geo.on('geolocate', (e) => {
      this.me = { lat: e.coords.latitude, lng: e.coords.longitude };
      this.ev.located(this.me, false);
    });
    this.geo.on('error', (e) => this.ev.located(null, (e as { code?: number }).code === 1));
    this.map.on('style.load', () => this.setup());
    this.ready = new Promise((resolve) => this.map.once('load', () => resolve()));

    const m = this.map;
    m.on('click', (e) => this.onClick(e.point));
    m.on('mousemove', (e) => {
      const hit = m.queryRenderedFeatures(e.point, { layers: this.hitLayers() });
      m.getCanvas().style.cursor = hit.length ? 'pointer' : '';
    });
  }

  private hitLayers(): string[] {
    return ['rt-num', 'pl', ...this.cfg.poi.kinds.map((k) => `poi-${k}`)].filter((l) => this.map.getLayer(l));
  }

  /** Swap the basemap for the other theme; our layers are rebuilt on `style.load`. */
  setTheme(theme: Theme): void {
    if (theme === this.theme) return;
    this.theme = theme;
    this.styled = false;
    this.map.setStyle(PAL[theme].url, { diff: false });
  }

  /** Ask for the position (first call) or re-centre on it. */
  locate(): void {
    void this.ready.then(() => this.geo.trigger());
  }

  private setup(): void {
    const P = PAL[this.theme];
    this.restyle();
    this.addIcons();
    const m = this.map;

    m.addSource('places', {
      type: 'geojson',
      data: fc(this.places.filter((p) => p.lat).map((p) => pt(p.lng, p.lat, { id: p.id, g: this.cfg.groupOf(p), name: p.name }))),
    });
    const groupColor = ['match', ['get', 'g'], ...Object.entries(this.cfg.groups).flatMap(([k, v]) => [k, v[this.theme]]), '#888'] as unknown as ExpressionSpecification;
    m.addLayer({ id: 'pl-sel', type: 'circle', source: 'places', filter: ['==', ['get', 'id'], -1],
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 12, 15, 22], 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': P.acc, 'circle-stroke-width': 3 } });
    m.addLayer({ id: 'pl', type: 'symbol', source: 'places',
      layout: {
        'icon-image': ['concat', 'g-', ['get', 'g']],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.42, 13, 0.7, 15, 1],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      } });
    m.addLayer({ id: 'pl-label', type: 'symbol', source: 'places', minzoom: 14.2,
      layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1.3], 'text-optional': true, 'text-max-width': 9 },
      paint: { 'text-color': P.ink, 'text-halo-color': P.halo, 'text-halo-width': 1.6 } });

    m.addSource('route', { type: 'geojson', data: fc() });
    m.addLayer({ id: 'rt-line', type: 'line', source: 'route', filter: ['==', ['geometry-type'], 'LineString'],
      paint: { 'line-color': P.ink, 'line-width': 2, 'line-dasharray': [2, 2], 'line-opacity': 0.6 } });
    m.addLayer({ id: 'rt-num', type: 'circle', source: 'route', filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': 13, 'circle-color': groupColor, 'circle-stroke-color': P.ring, 'circle-stroke-width': 2 } });
    m.addLayer({ id: 'rt-num-t', type: 'symbol', source: 'route', filter: ['==', ['geometry-type'], 'Point'],
      layout: { 'text-field': ['to-string', ['get', 'n']], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true, 'text-ignore-placement': true },
      paint: { 'text-color': P.glyph } });

    m.addSource('poi-sel', { type: 'geojson', data: fc() });
    m.addLayer({ id: 'poi-sel', type: 'circle', source: 'poi-sel',
      paint: { 'circle-radius': 18, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': P.acc, 'circle-stroke-width': 3 } });

    this.styled = true;
    // Re-apply state (first load: all defaults).
    this.applyVisible();
    this.map.setFilter('pl-sel', ['==', ['get', 'id'], this.selId ?? -1]);
    this.applyRoute(false);
    if (this.poiSel) (m.getSource('poi-sel') as GeoJSONSource).setData(fc([pt(this.poiSel[0], this.poiSel[1])]));
    for (const k of this.poiOn) void this.togglePoi(k, true);
  }

  private restyle(): void {
    const m = this.map;
    const P = PAL[this.theme];
    const set = (id: string, prop: string, v: unknown) => { if (m.getLayer(id)) m.setPaintProperty(id, prop as never, v as never); };
    set('background', 'background-color', P.land);
    set('water', 'fill-color', P.water);
    set('waterway', 'line-color', P.water);
    set('landuse_residential', 'fill-color', P.resid);
    set('landuse_park', 'fill-color', P.park);
    set('landcover_wood', 'fill-color', P.park);
    set('park', 'fill-color', P.park);
    set('building', 'fill-color', P.building);
    set('building', 'fill-outline-color', P.buildingLine);
    set('highway_path', 'line-color', P.path);
    set('highway_minor', 'line-color', P.minor);
    set('highway_major_inner', 'line-color', P.major);
    set('highway_major_casing', 'line-color', P.majorCase);
    set('highway_major_subtle', 'line-color', P.majorCase);
    set('highway_motorway_inner', 'line-color', P.motorway);
    set('highway_motorway_casing', 'line-color', P.motorwayCase);
    set('highway_motorway_subtle', 'line-color', P.motorwayCase);
    for (const id of ['railway', 'railway_transit', 'railway_minor', 'railway_service']) set(id, 'line-color', P.rail);
    for (const id of ['railway_dashline', 'railway_transit_dashline', 'railway_minor_dashline', 'railway_service_dashline']) set(id, 'line-color', P.land);
    for (const l of m.getStyle().layers) {
      // Label ids differ between OpenFreeMap styles (place_* vs label_*, highway_name vs highway-name).
      if (l.type === 'symbol' && /^(place_|label_|highway[-_]name|water(way)?_)/.test(l.id)) {
        set(l.id, 'text-color', l.id.startsWith('highway') ? P.road : l.id.startsWith('water') ? P.waterLabel : P.label);
        set(l.id, 'text-halo-color', P.halo);
      }
      if (l.id === 'ne2_shaded') m.setLayoutProperty(l.id, 'visibility', 'none');
    }
    // Train and metro stations are how both Tokyo and Bangkok are navigated: show them clearly.
    const station: maplibregl.FilterSpecification = ['==', ['get', 'class'], 'railway'];
    m.addLayer({ id: 'st-dot', type: 'circle', source: 'openmaptiles', 'source-layer': 'poi', minzoom: 13, filter: station,
      paint: { 'circle-radius': 3.5, 'circle-color': P.stationDot, 'circle-stroke-color': P.halo, 'circle-stroke-width': 1.5 } });
    m.addLayer({ id: 'st-label', type: 'symbol', source: 'openmaptiles', 'source-layer': 'poi', minzoom: 12.5, filter: station,
      layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 12.5, 11, 16, 13], 'text-anchor': 'top', 'text-offset': [0, 0.6], 'text-optional': true },
      paint: { 'text-color': P.station, 'text-halo-color': P.halo, 'text-halo-width': 1.5 } });
  }

  /** Pins and utility icons are drawn once per theme at 2× for sharp edges. */
  private addIcons(): void {
    const P = PAL[this.theme];
    const ratio = 2;
    const canvas = (px: number) => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = px * ratio;
      const c = cv.getContext('2d')!;
      c.scale(ratio, ratio);
      return c;
    };
    const glyph = (c: CanvasRenderingContext2D, d: string, size: number, at: number, width = 2) => {
      c.save();
      c.translate(at - size / 2, at - size / 2);
      c.scale(size / 24, size / 24);
      c.lineWidth = (width * 24) / size;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.stroke(new Path2D(d));
      c.restore();
    };
    // Category pins: 32 px circle, ring in the page colour, white/ink glyph.
    for (const [g, v] of Object.entries(this.cfg.groups)) {
      const s = 34;
      const c = canvas(s);
      c.beginPath();
      c.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2);
      c.fillStyle = P.ring;
      c.fill();
      c.beginPath();
      c.arc(s / 2, s / 2, s / 2 - 3, 0, Math.PI * 2);
      c.fillStyle = v[this.theme];
      c.fill();
      c.strokeStyle = P.glyph;
      glyph(c, v.glyph, 16, s / 2, 2.2);
      this.map.addImage(`g-${g}`, c.getImageData(0, 0, s * ratio, s * ratio), { pixelRatio: ratio });
    }
    // Utility icons: neutral rounded squares, the icon carries the meaning.
    for (const kind of this.cfg.poi.kinds) {
      const s = 26;
      const c = canvas(s);
      c.fillStyle = P.ring;
      c.beginPath();
      c.roundRect(0, 0, s, s, 9);
      c.fill();
      c.fillStyle = P.util;
      c.beginPath();
      c.roundRect(2, 2, s - 4, s - 4, 7);
      c.fill();
      const gl = this.cfg.poi.glyph[kind];
      c.fillStyle = c.strokeStyle = P.utilGlyph;
      if (gl.text) {
        c.font = `700 ${gl.text.length > 1 ? 10 : 13}px Inter, system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(gl.text, s / 2, s / 2 + 0.5);
      } else glyph(c, gl.path!, 15, s / 2, 2.2);
      this.map.addImage(`ic-${kind}`, c.getImageData(0, 0, s * ratio, s * ratio), { pixelRatio: ratio });
    }
  }

  private onClick(p: maplibregl.Point): void {
    const m = this.map;
    const r = 16;
    const box: [maplibregl.PointLike, maplibregl.PointLike] = [[p.x - r, p.y - r], [p.x + r, p.y + r]];
    const hits = m.queryRenderedFeatures(box, { layers: this.hitLayers() });
    if (!hits.length) { this.ev.empty(); return; }
    const d = (f: MapGeoJSONFeature) => {
      const [x, y] = (f.geometry as GeoJSON.Point).coordinates;
      const q = m.project([x, y]);
      return Math.hypot(q.x - p.x, q.y - p.y);
    };
    const places = hits.filter((f) => f.layer.id === 'pl');
    if (!this.routeIds && places.length >= 3 && m.getZoom() < 14) {
      m.easeTo({ center: m.unproject(p), zoom: m.getZoom() + 2 });
      return;
    }
    hits.sort((a, b) => d(a) - d(b));
    const f = hits[0];
    const id = f.layer.id;
    if (id === 'pl' || id === 'rt-num') this.ev.place(f.properties.id as number);
    else {
      const kind = id.slice(4) as K;
      this.ev.poi(kind, JSON.parse(f.properties.row as string) as PoiRow);
    }
  }

  // ---------- places ----------
  setVisible(ids: number[] | null): void {
    this.visibleIds = ids;
    if (this.styled) this.applyVisible();
  }

  private applyVisible(): void {
    const f: maplibregl.FilterSpecification | null = this.visibleIds ? ['in', ['get', 'id'], ['literal', this.visibleIds]] : null;
    this.map.setFilter('pl', f);
    this.map.setFilter('pl-label', f);
  }

  select(id: number | null, fly: boolean, sheetPx = 0): void {
    this.selId = id;
    this.poiSel = null;
    void this.ready.then(() => {
      if (this.styled) {
        this.map.setFilter('pl-sel', ['==', ['get', 'id'], id ?? -1]);
        this.clearPoiSel();
      }
      const p = id === null ? null : this.places[id];
      if (p && fly) this.flyTo(p, sheetPx);
    });
  }

  flyTo(p: LatLng, sheetPx = 0, zoom = 15.5): void {
    this.map.easeTo({ center: [p.lng, p.lat], zoom: Math.max(this.map.getZoom(), zoom), offset: [0, -sheetPx / 2], duration: 700 });
  }

  showRoute(ids: number[] | null, sheetPx = 0): void {
    this.routeIds = ids;
    void this.ready.then(() => { if (this.styled) this.applyRoute(true, sheetPx); });
  }

  private applyRoute(fit: boolean, sheetPx = 0): void {
    const ids = this.routeIds;
    const src = this.map.getSource('route') as GeoJSONSource;
    if (!ids) {
      src.setData(fc());
      this.map.setPaintProperty('pl', 'icon-opacity', 1);
      return;
    }
    const ps = ids.map((i) => this.places[i]);
    src.setData(fc([
      { type: 'Feature', geometry: { type: 'LineString', coordinates: ps.map((p) => [p.lng, p.lat]) }, properties: {} },
      ...ps.map((p, i) => pt(p.lng, p.lat, { id: p.id, g: this.cfg.groupOf(p), n: i + 1 })),
    ]));
    this.map.setPaintProperty('pl', 'icon-opacity', 0.2);
    if (!fit) return;
    const b = new maplibregl.LngLatBounds();
    ps.forEach((p) => b.extend([p.lng, p.lat]));
    this.map.fitBounds(b, { padding: { top: 190, bottom: 110 + sheetPx, left: 50, right: 80 }, maxZoom: 16, duration: 700 });
  }

  /** Frame a set of places, leaving room for the top and bottom controls. */
  fitTo(points: LatLng[]): void {
    if (!points.length) return;
    const b = new maplibregl.LngLatBounds();
    points.forEach((p) => b.extend([p.lng, p.lat]));
    this.map.fitBounds(b, { padding: { top: 150, bottom: 110, left: 40, right: 80 }, maxZoom: 15.5, duration: 700 });
  }

  /** Optional home pin (Tokyo invite link); hidden from session recordings. */
  setHome(home: LatLng | null): void {
    this.homeMarker?.remove();
    this.homeMarker = null;
    if (!home) return;
    const el = document.createElement('div');
    el.className = 'home-pin ph-no-capture';
    el.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 11.5 12 5l8 6.5V20H4z"/></svg>';
    el.title = 'Дом';
    this.homeMarker = new maplibregl.Marker({ element: el }).setLngLat([home.lng, home.lat]).addTo(this.map);
  }

  /** Jump to a city overview. */
  view(c: [number, number], z: number): void {
    this.map.flyTo({ center: [c[1], c[0]], zoom: z, duration: 900, essential: true });
  }

  // ---------- POI layers ----------
  async rows(kind: K): Promise<PoiRow[]> {
    if (!this.poiRows[kind]) {
      const res = await fetch(`${import.meta.env.BASE_URL}poi/${this.cfg.poi.dir}/${kind}.json`);
      if (!res.ok) throw new Error(`poi ${kind}: ${res.status}`);
      this.poiRows[kind] = (await res.json()) as PoiRow[];
    }
    return this.poiRows[kind]!;
  }

  isPoiOn(kind: K): boolean {
    return this.poiOn.has(kind);
  }

  async togglePoi(kind: K, on: boolean): Promise<void> {
    if (on) this.poiOn.add(kind); else this.poiOn.delete(kind);
    await this.ready;
    const m = this.map;
    const id = `poi-${kind}`;
    if (!m.getSource(id)) {
      if (!on) return;
      const rows = await this.rows(kind);
      if (!this.styled || m.getSource(id)) return; // the style was swapped (or the toggle repeated) while loading
      m.addSource(id, { type: 'geojson', data: fc(rows.map((r) => pt(r[0], r[1], { row: JSON.stringify(r) }))) });
      // Smaller kinds above denser ones; all below our places.
      const kinds = this.cfg.poi.kinds;
      const before = kinds.slice(kinds.indexOf(kind) + 1).map((k) => `poi-${k}`).find((l) => m.getLayer(l)) ?? 'pl-sel';
      m.addLayer({ id, type: 'symbol', source: id, minzoom: this.cfg.poi.minzoom[kind],
        layout: { 'icon-image': `ic-${kind}`, 'icon-size': ['interpolate', ['linear'], ['zoom'], 10.5, 0.6, 16, 1], 'icon-allow-overlap': ['step', ['zoom'], false, 15.5, true], 'icon-padding': 1 } }, before);
    }
    m.setLayoutProperty(id, 'visibility', this.poiOn.has(kind) ? 'visible' : 'none');
  }

  async nearest(kind: K, from: LatLng, n = 5): Promise<{ row: PoiRow; d: number }[]> {
    const rows = await this.rows(kind);
    return rows
      .map((row) => ({ row, d: km(from, { lat: row[1], lng: row[0] }) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, n);
  }

  async focusPoi(kind: K, row: PoiRow, sheetPx = 0): Promise<void> {
    await this.togglePoi(kind, true);
    this.poiSel = row;
    this.selId = null;
    (this.map.getSource('poi-sel') as GeoJSONSource).setData(fc([pt(row[0], row[1])]));
    this.map.setFilter('pl-sel', ['==', ['get', 'id'], -1]);
    this.flyTo({ lng: row[0], lat: row[1] }, sheetPx, 16.5);
  }

  clearPoiSel(): void {
    this.poiSel = null;
    (this.map.getSource('poi-sel') as GeoJSONSource | undefined)?.setData(fc());
  }

  /** Where "nearby" is measured from: GPS if known, else the map centre. */
  origin(): { pos: LatLng; gps: boolean } {
    if (this.me) return { pos: this.me, gps: true };
    const c = this.map.getCenter();
    return { pos: { lat: c.lat, lng: c.lng }, gps: false };
  }
}
