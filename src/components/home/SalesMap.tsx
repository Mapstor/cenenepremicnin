'use client';
// Interactive sales map (look G "Vse pike"): a street map you can drag and zoom like Google Maps,
// with every recorded sale of the chosen year as one dot. A click on a dot opens the sale; a click
// elsewhere names the municipality. MapLibre GL is loaded only in the browser.
// Shared state (year, layer, focus) lives in SalesMapProvider so the map, the panel and the year
// bars stay in step. Points come from /data/map/<year>-<layer>.json (scripts/etn/build_dots.py).
import {
  Fragment, ReactNode, createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState,
} from 'react';
import type { Map as MlMap, GeoJSONSource, MapMouseEvent, Popup as MlPopup } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Layer, LayerSummary } from '@/lib/home';
import s from '@/app/home.module.css';
import { NB, grp, obcinaSlug, plural, shortDate } from '@/lib/fmt';

type Pt = [number, number, number, number, number, number, number, number, number?]; // lon, lat, id, kind, MMDD, price, market, earlier sales of the property, year (10-year view)
/** The year select's value for "the last 10 years", every dot coloured by its year. */
export const MULTI = 0;
const MULTI_YEARS = 10;
/** Oldest to newest: older years fade to pale blue, the last three stand out. */
const YEAR_COLORS = ['#c9d2e3', '#b2bfd9', '#9aabcd', '#8297c2', '#6a83b7', '#5370ab', '#3c5c9f', '#203a8f', '#b0478a', '#e0502a'];
interface LayerFile extends LayerSummary {
  kinds: string[];
  pts: Pt[];
}
export type BBox = [number, number, number, number]; // west, south, east, north
export interface Focus {
  kind: 'reg' | 'ob';
  name: string;
  region?: string;
  bb: BBox;
}
interface MapIndex {
  obcine: { n: string; r: string; bb: BBox }[];
  regionsBB: Record<string, BBox>;
}
interface SaleSummary { id: number; addr: string; desc: string; prev: [string, number | null, number, boolean][] }
/** year, id, date, price, market, type, area, house no., €/m², new, package, lat, lon, earlier sales, settlement */
type AddrSale = [number, number, string, number | null, 0 | 1, number, number | null, string, number | null, 0 | 1, 0 | 1, number, number, number, string];
interface StreetHit { k: string; name: string; town: string; ob: string; n: number; bb: BBox }
export interface Street extends StreetHit { sales: AddrSale[]; hn: string }
type Suggestion = { kind: 'ob' | 'reg'; name: string; sub: string } | { kind: 'st'; hit: StreetHit };
/** One row in a map info box. */
interface PopItem { y: number; id: number; price: number | null; label: string; date: string; h: number; m: boolean }
type Geo = { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] };
type AreaFeature = { properties: { kind: string; n: string }; geometry: Geo };

const LAYER_INFO: Record<Layer, { button: string; noun: string; kinds: [string, string, string][] }> = {
  homes: { button: 'Stanovanja in hiše', noun: 'stanovanja in hiše', kinds: [['stanovanje', '#203a8f', 'stanovanje'], ['hisa', '#e0502a', 'hiša']] },
  land: { button: 'Zemljišča', noun: 'zemljišča', kinds: [['zemljisce', '#2c7a4b', 'zemljišče']] },
  business: { button: 'Poslovni prostori', noun: 'poslovni prostori', kinds: [['poslovni', '#7b3fa6', 'poslovni prostor']] },
};
const SLO_BB: BBox = [13.37, 45.42, 16.61, 46.88];
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
// If the street map cannot load, the sales still show on a plain background.
const FALLBACK_STYLE = {
  version: 8 as const,
  sources: {},
  layers: [{ id: 'bg', type: 'background' as const, paint: { 'background-color': '#eef0f3' } }],
};
const LOCALE = {
  'NavigationControl.ZoomIn': 'Povečaj',
  'NavigationControl.ZoomOut': 'Pomanjšaj',
  'NavigationControl.ResetBearing': 'Poravnaj sever',
  'FullscreenControl.Enter': 'Celozaslonski način',
  'FullscreenControl.Exit': 'Izhod iz celozaslonskega načina',
  'Popup.Close': 'Zapri',
  'AttributionControl.ToggleAttribution': 'Viri zemljevida',
  'CooperativeGesturesHandler.WindowsHelpText': 'Za povečavo zemljevida držite Ctrl in vrtite kolešček',
  'CooperativeGesturesHandler.MacHelpText': 'Za povečavo zemljevida držite ⌘ in vrtite kolešček',
  'CooperativeGesturesHandler.MobileHelpText': 'Zemljevid premikate z dvema prstoma',
};

const PART_LABEL = ['stanovanje', 'hiša', 'poslovni prostor', 'kmetijski objekt', 'garaža', 'parkirno mesto', 'pomožni prostor', 'drug del stavbe'];
const PART_NEW = ['novo stanovanje', 'nova hiša'];
const isoShort = (iso: string) => { const [y, mo, d] = iso.split('-').map(Number); return `${d}.${NB}${mo}.${NB}${y}`; };
/** "novo stanovanje 42 m²" for one row of the address data. */
export function addrDesc(r: AddrSale): string {
  const t = r[9] && r[5] < 2 ? PART_NEW[r[5]] : PART_LABEL[r[5]] ?? 'del stavbe';
  return r[6] ? `${t} ${String(Math.round(r[6] * 10) / 10).replace('.', ',')}${NB}m²` : t;
}
const fold = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const eurFmt = (v: number) => `${grp(v)}${NB}€`;
const mmdd = (v: number, y: number) => `${v % 100}.${NB}${Math.floor(v / 100)}.${NB}${y}`;

interface Ctx {
  year: number;
  layer: Layer;
  data: LayerSummary;
  file: LayerFile | null;
  loading: boolean;
  focus: Focus | null;
  index: MapIndex | null;
  street: Street | null;
  years: number[];
  yearTotals: Record<Layer, Record<number, number>>;
  newestContract: string;
  setYear: (y: number) => void;
  setLayer: (l: Layer) => void;
  setFocus: (f: Focus | null) => void;
  setStreet: (st: Street | null) => void;
  showOnMap: () => void;
}
const MapCtx = createContext<Ctx | null>(null);
function useMap(): Ctx {
  const c = useContext(MapCtx);
  if (!c) throw new Error('SalesMap parts must sit inside SalesMapProvider');
  return c;
}

export function SalesMapProvider(props: {
  initial: LayerSummary;
  years: number[];
  yearTotals: Record<Layer, Record<number, number>>;
  newestContract: string;
  initialFocus?: Focus | null;
  /** Street pages open the map on their street. */
  initialStreet?: Street | null;
  children: ReactNode;
}) {
  const [year, setYear] = useState(props.initial.y);
  const [layer, setLayer] = useState<Layer>(props.initial.layer);
  const [file, setFile] = useState<LayerFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [focus, setFocus] = useState<Focus | null>(props.initialFocus ?? null);
  const [index, setIndex] = useState<MapIndex | null>(null);
  const [street, setStreet] = useState<Street | null>(props.initialStreet ?? null);
  const cache = useRef(new Map<string, LayerFile>());

  useEffect(() => {
    fetch('/data/map/index.json').then((r) => r.json()).then(setIndex).catch(() => undefined);
    // Links such as /?leto=2019 open the map on that year.
    const y = Number(new URLSearchParams(window.location.search).get('leto'));
    if (props.years.includes(y)) setYear(y);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (year === MULTI) {
      // The last 10 years at once: one file per year, merged, each dot tagged with its year.
      const ys = props.years.slice(-MULTI_YEARS);
      let live = true;
      setLoading(true);
      Promise.all(ys.map((y) => {
        const k = `${y}-${layer}`;
        const c = cache.current.get(k);
        return c ? Promise.resolve(c) : fetch(`/data/map/${k}.json`).then((r) => r.json()).then((f: LayerFile) => (cache.current.set(k, f), f));
      }))
        .then((files) => {
          const sum = (pick: (f: LayerFile) => Record<string, number>) => {
            const o: Record<string, number> = {};
            files.forEach((f) => Object.entries(pick(f)).forEach(([k, v]) => { o[k] = (o[k] ?? 0) + v; }));
            return o;
          };
          const merged: LayerFile = {
            y: MULTI, layer, n: files.reduce((a, f) => a + f.n, 0), drawn: files.reduce((a, f) => a + f.drawn, 0),
            types: sum((f) => f.types), reg: sum((f) => f.reg), ob: sum((f) => f.ob), kinds: files[0].kinds,
            pts: files.flatMap((f) => f.pts.map((p): Pt => [p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], f.y])),
          };
          if (live) { setFile(merged); setLoading(false); }
        })
        .catch(() => { if (live) setLoading(false); });
      return () => { live = false; };
    }
    const key = `${year}-${layer}`;
    const hit = cache.current.get(key);
    if (hit) { setFile(hit); setLoading(false); return; }
    let live = true;
    setLoading(true);
    fetch(`/data/map/${key}.json`)
      .then((r) => r.json())
      .then((f: LayerFile) => { cache.current.set(key, f); if (live) { setFile(f); setLoading(false); } })
      .catch(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [year, layer]);

  const showOnMap = useCallback(() => {
    document.getElementById('zemljevid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const matches = file && file.y === year && file.layer === layer;
  const data: LayerSummary = matches ? file : props.initial.y === year && props.initial.layer === layer ? props.initial : file ?? props.initial;
  const value: Ctx = {
    year, layer, data, file: matches ? file : null, loading, focus, index, street,
    years: props.years, yearTotals: props.yearTotals, newestContract: props.newestContract,
    setYear, setLayer, setFocus, setStreet, showOnMap,
  };
  return <MapCtx.Provider value={value}>{props.children}</MapCtx.Provider>;
}

const TYPE_COLOR = ['match', ['get', 'k'], 1, '#e0502a', ['match', ['get', 'L'], 'land', '#2c7a4b', 'business', '#7b3fa6', '#203a8f']] as never;

/** Colour by sale year for the 10-year view: the newest year is the last colour. */
function yearColor(years: number[]) {
  const ys = years.slice(-MULTI_YEARS);
  const cols = YEAR_COLORS.slice(YEAR_COLORS.length - ys.length);
  return ['match', ['get', 'yr'], ...ys.flatMap((y, i) => [y, cols[i]]), '#203a8f'] as never;
}

function periodLabel(y: number, years: number[]) {
  if (y !== MULTI) return `Leto ${y}`;
  const ys = years.slice(-MULTI_YEARS);
  return `Zadnjih ${ys.length} let (${ys[0]}–${ys[ys.length - 1]})`;
}

function yearLabel(y: number, newest: string) {
  return y === Number(newest.slice(0, 4)) ? `${y} (do ${shortDate(newest).replace(`${NB}${y}`, '')})` : String(y);
}

/** House number in a typed address, same rule as parseQuery in src/lib/address.ts: the last
 *  number token, when there is a word besides it ("Prušnikova 52 Maribor", "Cesta 1. maja 5"). */
function houseNo(q: string): string {
  const tokens = fold(q).replace(/[,/]/g, ' ').replace(/(\d)\s+([a-z])\b/g, '$1$2').split(' ').filter(Boolean);
  let at = -1;
  tokens.forEach((t, i) => { if (/^\d+[a-z]?$/.test(t)) at = i; });
  return at >= 0 && tokens.some((t, i) => i !== at && /[a-z]{2}/.test(t)) ? tokens[at] : '';
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  kids.forEach((k) => e.append(k));
  return e;
}

/** The map with its panel (heading, search, layer and year controls) and legend. */
/** A sale shown as a small card on the map at the national view, to invite a first click. */
export interface Callout { lon: number; lat: number; price: string; what: string; place: string; date: string; url: string; anchor: 'left' | 'right' }

export function MapHero(props: { title: string; meta: ReactNode; lead?: ReactNode; callouts?: Callout[]; chips?: string[] }) {
  const m = useMap();
  const info = LAYER_INFO[m.layer];
  const boxRef = useRef<HTMLDivElement>(null);
  const sideRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const libRef = useRef<typeof import('maplibre-gl') | null>(null);
  const popupRef = useRef<MlPopup | null>(null);
  const live = useRef(m); // latest state for map event handlers
  live.current = m;
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState(() => (m.street ? `${m.street.name}, ${m.street.town}` : ''));
  const [miss, setMiss] = useState('');
  const [sugs, setSugs] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [searching, setSearching] = useState(false);
  const sheetBody = useRef<HTMLDivElement>(null);
  const qSeq = useRef(0);
  const listId = useId();

  const padding = useCallback(() => {
    const box = boxRef.current?.getBoundingClientRect();
    const side = sideRef.current?.getBoundingClientRect();
    const overlaps = !!box && !!side && side.top < box.bottom - 20 && side.bottom > box.top + 20 && side.right < box.left + box.width / 2;
    return { top: 24, bottom: 24, right: 56, left: overlaps && box && side ? side.right - box.left + 24 : 24 };
  }, []);

  // Create the map once.
  useEffect(() => {
    let map: MlMap | null = null;
    let cancelled = false;
    const onFs = () => {
      // In full screen the map owns the wheel and one-finger drags, as on Google Maps.
      if (!map) return;
      if (document.fullscreenElement) map.cooperativeGestures.disable();
      else if (window.matchMedia('(pointer: coarse)').matches) map.cooperativeGestures.enable();
    };
    (async () => {
      const lib = await import('maplibre-gl');
      if (cancelled || !boxRef.current) return;
      libRef.current = lib;
      const start = live.current.focus?.bb ?? SLO_BB;
      map = new lib.Map({
        container: boxRef.current,
        style: STYLE_URL,
        bounds: start,
        fitBoundsOptions: { padding: padding() },
        maxBounds: [[8.5, 43.2], [20.5, 48.8]], // loose: the map must be able to sit right of the panel on wide screens
        minZoom: 6.3,
        maxZoom: 18,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        // Mouse and trackpad zoom directly, as on Google Maps; on phones two fingers move the map so
        // one finger still scrolls the page.
        cooperativeGestures: window.matchMedia('(pointer: coarse)').matches,
        renderWorldCopies: false,
        attributionControl: { compact: true, customAttribution: 'Prodaje: Geodetska uprava RS' },
        locale: LOCALE,
      });
      map.touchZoomRotate.disableRotation();
      map.scrollZoom.setWheelZoomRate(1 / 300);
      map.scrollZoom.setZoomRate(1 / 80);
      map.keyboard.disableRotation();
      map.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right');
      map.addControl(new lib.FullscreenControl({ container: boxRef.current.parentElement ?? undefined }), 'top-right');
      map.addControl(new lib.ScaleControl({ unit: 'metric' }), 'bottom-right');
      document.addEventListener('fullscreenchange', onFs);
      mapRef.current = map;
      // Test hook: /?cn-debug exposes the map to browser tests.
      if (window.location.search.includes('cn-debug')) (window as unknown as { __cnMap: MlMap }).__cnMap = map;

      let styled = false;
      const fallback = window.setTimeout(() => { if (!styled && map) map.setStyle(FALLBACK_STYLE); }, 7000);
      map.on('error', (e) => {
        const msg = String((e as { error?: Error }).error?.message ?? '');
        if (!styled && map && /style|openfreemap|Failed to fetch|NetworkError/i.test(msg)) {
          window.clearTimeout(fallback);
          map.setStyle(FALLBACK_STYLE);
        }
      });
      map.on('style.load', () => {
        styled = true;
        window.clearTimeout(fallback);
        addLayers(map!);
      });
      map.on('click', onClick);
      map.on('mousemove', (e) => {
        if (!map?.getLayer('sales')) return;
        const f = map.queryRenderedFeatures(e.point, { layers: ['sales'] });
        map.getCanvas().style.cursor = f.length ? 'pointer' : '';
      });
    })();
    return () => { cancelled = true; document.removeEventListener('fullscreenchange', onFs); map?.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const areasRef = useRef<AreaFeature[] | null>(null);
  const baseFilter = useRef<unknown>(null);

  function addLayers(map: MlMap) {
    const go = (feats: AreaFeature[]) => {
      areasRef.current = feats;
      if (!map.getSource('areas')) map.addSource('areas', { type: 'geojson', data: { type: 'FeatureCollection', features: feats } as never });
      if (!map.getSource('sales')) map.addSource('sales', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      // Everything outside Slovenia is blanked out, labels of other countries included.
      const slo = feats.find((f) => f.properties.kind === 'slo');
      map.addSource('mask-out', { type: 'geojson', data: maskOf(slo ? [slo.geometry] : []) as never });
      map.addLayer({ id: 'mask-out', type: 'fill', source: 'mask-out', paint: { 'fill-color': '#eef0f3', 'fill-opacity': 1 } });
      // On a place page (or after a search) the rest of Slovenia is dimmed.
      map.addSource('mask-area', { type: 'geojson', data: maskOf(focusGeos(live.current.focus)) as never });
      map.addLayer({ id: 'mask-area', type: 'fill', source: 'mask-area', paint: { 'fill-color': '#eef0f3', 'fill-opacity': 0.78 } });
      map.addLayer({ id: 'ob-fill', type: 'fill', source: 'areas', filter: ['==', ['get', 'kind'], 'ob'], paint: { 'fill-color': '#000', 'fill-opacity': 0 } });
      map.addLayer({
        id: 'ob-line', type: 'line', source: 'areas', filter: ['==', ['get', 'kind'], 'ob'],
        paint: { 'line-color': '#7d8799', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.4, 12, 1.2], 'line-opacity': 0.6 },
      });
      map.addLayer({
        id: 'reg-line', type: 'line', source: 'areas', filter: ['in', ['get', 'kind'], ['literal', ['reg', 'slo']]],
        paint: { 'line-color': '#203a8f', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 1, 12, 2.4], 'line-opacity': 0.7 },
      });
      map.addLayer({
        id: 'focus-line', type: 'line', source: 'areas', filter: focusFilter(live.current.focus),
        paint: { 'line-color': '#e0502a', 'line-width': 3.5 },
      });
      map.addLayer({
        id: 'sales', type: 'circle', source: 'sales',
        layout: { 'circle-sort-key': ['get', 'yr'] }, // newer sales on top
        paint: {
          'circle-color': TYPE_COLOR,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 1.8, 10, 3, 13, 4.8, 16, 7.5],
          'circle-stroke-color': '#fff',
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 9, 0, 12, 1],
          'circle-opacity': 0.9,
        },
      });
      // Sales on a searched street, all years: rings over the year's dots.
      map.addSource('addr', { type: 'geojson', data: streetGeo(live.current.street) as never });
      map.addLayer({
        id: 'addr-pts', type: 'circle', source: 'addr',
        layout: { 'circle-sort-key': ['case', ['get', 'hit'], 1, 0] }, // the searched house on top
        paint: {
          'circle-color': ['case', ['get', 'hit'], '#e0502a', '#ffffff'],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, ['case', ['get', 'hit'], 6, 4], 14, ['case', ['get', 'hit'], 10, 7], 17, ['case', ['get', 'hit'], 14, 10]],
          'circle-stroke-color': ['case', ['get', 'hit'], '#ffffff', '#e0502a'],
          'circle-stroke-width': 2.5,
        },
      });
      baseFilter.current = withinFilter(live.current.focus);
      map.setFilter('sales', baseFilter.current as never);
      const f = live.current.file;
      if (f) setSales(map, f, false);
      setReady(true);
    };
    if (areasRef.current) go(areasRef.current);
    else fetch('/data/map/areas.geojson').then((r) => r.json()).then((g) => go(g.features)).catch(() => go([]));
  }

  /** Outer ring of every polygon in the geometries. */
  function outerRings(geos: Geo[]): number[][][] {
    const rings: number[][][] = [];
    for (const g of geos) {
      if (g.type === 'Polygon') rings.push((g.coordinates as number[][][])[0]);
      else for (const poly of g.coordinates as number[][][][]) rings.push(poly[0]);
    }
    return rings;
  }
  const signedArea = (r: number[][]) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + (q[0] - p[0]) * (q[1] + p[1]); }, 0);
  /** A world-size polygon with the given places cut out. */
  function maskOf(geos: Geo[]) {
    if (!geos.length) return { type: 'FeatureCollection', features: [] };
    const world = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
    const holes = outerRings(geos).map((r) => (Math.sign(signedArea(r)) === Math.sign(signedArea(world)) ? [...r].reverse() : r));
    return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [world, ...holes] } };
  }
  function focusGeos(f: Focus | null): Geo[] {
    if (!f || !areasRef.current) return [];
    return areasRef.current.filter((a) => a.properties.kind === f.kind && a.properties.n === f.name).map((a) => a.geometry);
  }
  function withinFilter(f: Focus | null) {
    const g = focusGeos(f);
    if (!g.length) return null;
    const polys: number[][][][] = [];
    for (const x of g) {
      if (x.type === 'Polygon') polys.push(x.coordinates as number[][][]);
      else polys.push(...(x.coordinates as number[][][][]));
    }
    const multi = { type: 'MultiPolygon', coordinates: polys };
    return ['within', multi];
  }

  function streetGeo(st: Street | null) {
    if (!st) return { type: 'FeatureCollection', features: [] };
    return {
      type: 'FeatureCollection',
      features: st.sales.map((r) => ({
        type: 'Feature', geometry: { type: 'Point', coordinates: [r[12], r[11]] },
        properties: { y: r[0], id: r[1], d: r[2], p: r[3], m: r[4], t: r[5], h: r[13], hit: !!st.hn && r[7] === st.hn, desc: addrDesc(r) },
      })),
    };
  }

  function focusFilter(f: Focus | null) {
    return (f ? ['all', ['==', ['get', 'kind'], f.kind], ['==', ['get', 'n'], f.name]] : ['==', ['get', 'kind'], '-']) as never;
  }

  function setSales(map: MlMap, f: LayerFile, animate: boolean) {
    const src = map.getSource('sales') as GeoJSONSource | undefined;
    if (!src) return;
    src.setData({
      type: 'FeatureCollection',
      features: f.pts.map((p) => ({
        type: 'Feature' as const, id: p[2], geometry: { type: 'Point' as const, coordinates: [p[0], p[1]] },
        properties: { id: p[2], k: p[3], md: p[4], mo: Math.floor(p[4] / 100), p: p[5], m: p[6], h: p[7], L: f.layer, yr: p[8] ?? f.y },
      })),
    });
    map.setPaintProperty('sales', 'circle-color', f.y === MULTI ? yearColor(live.current.years) : TYPE_COLOR);
    // Bring the year in month by month (in the 10-year view, all at once).
    const base = baseFilter.current;
    if (f.y === MULTI) { map.setFilter('sales', (base ?? null) as never); return; }
    const withBase = (x: unknown) => (base ? ['all', base, x] : x) as never;
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { map.setFilter('sales', (base ?? null) as never); return; }
    let mo = 0;
    const step = () => {
      mo += 1;
      if (!map.getLayer('sales')) return;
      map.setFilter('sales', withBase(['<=', ['get', 'mo'], mo]));
      if (mo < 12) window.setTimeout(step, 110); else map.setFilter('sales', (base ?? null) as never);
    };
    step();
  }

  /** Info box for a click: a popup on desktop, a sheet under the map's controls on phones. */
  function show(body: HTMLElement, at: MapMouseEvent['lngLat'], point: { x: number; y: number }) {
    const map = mapRef.current, lib = libRef.current;
    if (!map || !lib) return;
    popupRef.current?.remove();
    if (window.matchMedia('(max-width: 700px), (pointer: coarse)').matches) {
      sheetBody.current?.replaceChildren(body);
      setSheet(true);
      // Keep the tapped place visible above the sheet.
      const h = map.getContainer().clientHeight;
      if (point.y > h * 0.4) map.panBy([0, point.y - h * 0.28], { duration: 300 });
      return;
    }
    popupRef.current = new lib.Popup({ maxWidth: '340px', closeButton: true }).setLngLat(at).setDOMContent(body).addTo(map);
    // Pan so the whole popup is inside the map.
    const pop = popupRef.current.getElement().getBoundingClientRect();
    const box = map.getContainer().getBoundingClientRect();
    const side = sideRef.current?.getBoundingClientRect();
    const left = side && side.right < box.left + box.width / 2 && side.bottom > pop.top ? side.right + 8 : box.left + 8;
    let dx = 0, dy = 0;
    if (pop.left < left) dx = pop.left - left;
    else if (pop.right > box.right - 8) dx = pop.right - box.right + 8;
    if (pop.top < box.top + 8) dy = pop.top - box.top - 8;
    else if (pop.bottom > box.bottom - 8) dy = pop.bottom - box.bottom + 8;
    if (dx || dy) map.panBy([dx, dy], { duration: 300 });
  }

  function saleRows(items: PopItem[], header: string, onStreet = false) {
    const body = el('div', { className: 'cn-pop' });
    const shown = items.slice(0, 8);
    if (header) body.append(el('p', { className: 'cn-pop-h', textContent: header }));
    const rows = new Map<string, { extra: HTMLElement; prev: HTMLElement }>();
    for (const p of shown) {
      const a = el('a', { href: `/prodaja/${p.y}/${p.id}` });
      a.append(el('b', { textContent: p.price ? eurFmt(p.price) : 'brez cene' }), ` · ${p.label} · ${p.date}`);
      const extra = el('span', { className: 'cn-pop-x', textContent: 'Nalagam naslov …' });
      const prev = el('span', { className: 'cn-pop-h2', textContent: p.h ? `Prej prodano že ${p.h}× od leta 2007` : 'Prva prodaja te nepremičnine od leta 2007' });
      const row = el('div', { className: 'cn-pop-row' }, a, extra, prev);
      // The whole row opens the sale, not only the price link (Clarity: dead clicks on the row text).
      row.addEventListener('click', (ev) => { if (!(ev.target as Element).closest('a') && !window.getSelection()?.toString()) window.location.href = a.href; });
      if (!p.m) row.append(el('span', { className: 'cn-pop-x', textContent: 'netržna prodaja' }));
      rows.set(`${p.y}-${p.id}`, { extra, prev });
      body.append(row);
    }
    if (items.length > shown.length) {
      if (onStreet) {
        const more = el('p', { className: 'cn-pop-x' }, `in še ${items.length - shown.length}; vse so v `);
        more.append(el('a', { href: '#naslov', textContent: 'seznamu pod zemljevidom' }));
        body.append(more);
      } else body.append(el('p', { className: 'cn-pop-x', textContent: `in še ${items.length - shown.length}; povečajte zemljevid` }));
    }
    // Addresses and earlier sales, one request per contract year.
    const byYear = new Map<number, number[]>();
    shown.forEach((p) => byYear.set(p.y, [...(byYear.get(p.y) ?? []), p.id]));
    byYear.forEach((ids, y) => {
      fetch(`/api/prodaje?leto=${y}&ids=${ids.join(',')}`)
        .then((r) => r.json())
        .then((arr: SaleSummary[]) => arr.forEach((x) => {
          const t = rows.get(`${y}-${x.id}`);
          if (!t) return;
          t.extra.textContent = [x.addr, x.desc].filter(Boolean).join(' · ');
          // A price for a contract with many parts is not this property's price, so it is not shown.
          if (x.prev.length) t.prev.textContent = `Prej prodano: ${x.prev.map(([d, pr, n, odd]) => `${d.slice(0, 4)}${n > 1 ? ' (v pogodbi z več deli)' : pr ? ` za ${eurFmt(Math.round(pr))}${odd ? ' (nenavadna cena)' : ''}` : ''}`).join(', ')}`;
        }))
        .catch(() => rows.forEach((t) => { t.extra.textContent = ''; }));
    });
    return body;
  }

  function onClick(e: MapMouseEvent) {
    const map = mapRef.current;
    if (!map || !map.getLayer('sales')) return;
    const st = live.current;
    const pad = 8;
    const area: [[number, number], [number, number]] = [[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]];
    const onStreet = map.queryRenderedFeatures(area, { layers: ['addr-pts'] });
    if (onStreet.length) {
      const seen = new Set<number>();
      const items = onStreet.map((h) => h.properties as { y: number; id: number; d: string; p: number | null; m: number; h: number; desc: string })
        .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
        .sort((a, b) => (a.d < b.d ? 1 : -1))
        .map((p) => ({ y: p.y, id: p.id, price: p.p, label: p.desc, date: isoShort(p.d), h: p.h, m: !!p.m }));
      show(saleRows(items, items.length > 1 ? `Prodaje na tem mestu od leta 2007: ${items.length}` : '', true), e.lngLat, e.point);
      return;
    }
    const hits = map.queryRenderedFeatures(area, { layers: ['sales'] });
    if (hits.length) {
      const seen = new Set<number>();
      const y = st.data.y;
      const kinds = LAYER_INFO[st.data.layer].kinds;
      const items = hits.map((h) => h.properties as { id: number; k: number; md: number; p: number; m: number; h: number; yr: number })
        .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
        .sort((a, b) => b.yr * 10000 + b.md - (a.yr * 10000 + a.md))
        .map((p) => ({ y: p.yr, id: p.id, price: p.p, label: kinds[p.k]?.[2] ?? '', date: mmdd(p.md, p.yr), h: p.h, m: !!p.m }));
      const head = y === MULTI ? `Prodaje na tem mestu v zadnjih ${MULTI_YEARS} letih: ${items.length}` : `Prodaje na tem mestu v letu ${y}: ${items.length}`;
      show(saleRows(items, items.length > 1 ? head : ''), e.lngLat, e.point);
      return;
    }
    const ob = map.queryRenderedFeatures(e.point, { layers: ['ob-fill'] })[0];
    if (!ob) { popupRef.current?.remove(); setSheet(false); return; }
    const name = String(ob.properties?.n ?? '');
    const n = st.data.ob[name] ?? 0;
    const body = el('div', { className: 'cn-pop' });
    body.append(
      el('p', { className: 'cn-pop-h', textContent: `Občina ${name}` }),
      el('p', { textContent: `${LAYER_INFO[st.data.layer].noun}, leto ${st.data.y}, vpisane prodaje: ${grp(n)}` }),
      el('a', { href: `/statistika/${obcinaSlug(name)}`, textContent: 'Cene in prodaje v občini' }),
    );
    show(body, e.lngLat, e.point);
  }

  // New year or layer: swap the dots.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !m.file) return;
    popupRef.current?.remove();
    setSheet(false);
    setSales(map, m.file, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.file, ready]);

  // New focus: outline it and fly there.
  // Back from a sale page: browsers usually keep the page as it was (bfcache). When they don't,
  // put the map back where the visitor left it: year, layer, place, street and camera.
  const restoring = useRef<{ c: [number, number]; z: number; k?: string } | null>(null);
  useEffect(() => {
    const save = () => {
      const map = mapRef.current;
      if (!map) return;
      const c = map.getCenter();
      try {
        sessionStorage.setItem('cn-map-view', JSON.stringify({
          t: Date.now(), path: location.pathname, c: [c.lng, c.lat], z: map.getZoom(), y: live.current.year, l: live.current.layer,
          f: live.current.focus, k: live.current.street?.k, hn: live.current.street?.hn, q: query,
        }));
      } catch { /* storage off */ }
    };
    window.addEventListener('pagehide', save);
    return () => window.removeEventListener('pagehide', save);
  }, [query]);
  useEffect(() => {
    if (!ready) return;
    let v: { t: number; path: string; c: [number, number]; z: number; y: number; l: Layer; f: Focus | null; k?: string; hn?: string; q?: string } | null = null;
    try { v = JSON.parse(sessionStorage.getItem('cn-map-view') ?? 'null'); } catch { v = null; }
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (!v || nav?.type !== 'back_forward' || v.path !== location.pathname || Date.now() - v.t > 30 * 60 * 1000) return;
    restoring.current = { c: v.c, z: v.z, k: v.k };
    callsGone.current = true;
    if (v.y === MULTI || m.years.includes(v.y)) m.setYear(v.y);
    m.setLayer(v.l);
    m.setFocus(v.f ?? null);
    if (v.q) setQuery(v.q);
    const cam = () => { mapRef.current?.jumpTo({ center: v!.c, zoom: v!.z }); restoring.current = null; };
    if (v.k) {
      fetch(`/api/naslov?k=${encodeURIComponent(v.k)}`).then((r) => r.json()).then((st: Street) => {
        m.setStreet({ ...st, hn: v!.hn ?? '' });
        window.setTimeout(cam, 250);
      }).catch(cam);
    } else window.setTimeout(cam, 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const firstFocus = useRef(true);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setFilter('focus-line', focusFilter(m.focus));
    (map.getSource('mask-area') as GeoJSONSource | undefined)?.setData(maskOf(focusGeos(m.focus)) as never);
    baseFilter.current = withinFilter(m.focus);
    map.setFilter('sales', (baseFilter.current ?? null) as never);
    popupRef.current?.remove();
    if (firstFocus.current) { firstFocus.current = false; return; }
    if (restoring.current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.fitBounds(m.focus?.bb ?? SLO_BB, { padding: padding(), duration: reduce ? 0 : 900 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.focus, ready]);

  // Sale cards on the national view of the newest year; hidden once the user zooms in or picks a place.
  const callRefs = useRef<{ remove: () => void }[]>([]);
  const callsGone = useRef(false);
  useEffect(() => {
    const map = mapRef.current, lib = libRef.current;
    if (!map || !lib || !ready || !props.callouts?.length) return;
    callRefs.current.forEach((c) => c.remove());
    callRefs.current = [];
    const show = !m.focus && !m.street && m.data.y === Number(m.newestContract.slice(0, 4)) && m.data.layer === 'homes';
    if (!show) return;
    props.callouts.forEach((c, i) => {
      const a = el('a', { href: c.url, className: `cn-call cn-call-${c.anchor} cn-call-${i}` });
      a.append(el('b', { textContent: c.price }), el('span', { textContent: c.what }), el('small', { textContent: `${c.place} · ${c.date}` }));
      const mk = new lib.Marker({ element: a, anchor: c.anchor === 'left' ? 'bottom-left' : 'bottom-right', offset: [c.anchor === 'left' ? -6 : 6, -6] })
        .setLngLat([c.lon, c.lat]).addTo(map);
      callRefs.current.push(mk);
    });
    // The cards go away for good at the first touch of the map: click, tap, drag or zoom.
    const collapse = () => {
      callRefs.current.forEach((mk) => mk.remove());
      callRefs.current = [];
      callsGone.current = true;
    };
    if (callsGone.current) { collapse(); return; }
    const canvas = map.getCanvasContainer();
    const onUser = (e: { originalEvent?: unknown }) => { if (e.originalEvent) collapse(); };
    // A tap on a card itself opens that sale, so it does not count.
    const onDown = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.('.cn-call')) collapse(); };
    canvas.addEventListener('pointerdown', onDown);
    map.on('movestart', onUser);
    return () => { canvas.removeEventListener('pointerdown', onDown); map.off('movestart', onUser); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, m.focus, m.street, m.data.y, m.data.layer, props.callouts]);

  // New street: draw its sales and fly there (to the house when a number was given).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource('addr') as GeoJSONSource | undefined)?.setData(streetGeo(m.street) as never);
    popupRef.current?.remove();
    setSheet(false);
    if (!m.street || restoring.current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const house = m.street.hn ? m.street.sales.find((r) => r[7] === m.street!.hn) : undefined;
    if (house) map.flyTo({ center: [house[12], house[11]], zoom: 17, duration: reduce ? 0 : 1200, padding: padding() });
    else {
      const [w, so, ea, n] = m.street.bb;
      const d = 0.0015;
      map.fitBounds([w - d, so - d, ea + d, n + d], { padding: padding(), maxZoom: 16.5, duration: reduce ? 0 : 1200 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.street, ready]);

  // Suggestions while typing: municipalities and regions from the map index, streets from the server.
  useEffect(() => {
    const q = fold(query);
    if (q.length < 2 || !m.index) { setSugs([]); return; }
    const seq = ++qSeq.current;
    const local: Suggestion[] = [];
    for (const r of Object.keys(m.index.regionsBB)) if (fold(r).startsWith(q)) local.push({ kind: 'reg', name: r, sub: 'regija' });
    for (const o of m.index.obcine) if (fold(o.n).startsWith(q)) local.push({ kind: 'ob', name: o.n, sub: `občina, ${o.r}` });
    setSugs(local.slice(0, 4));
    const t = window.setTimeout(() => {
      fetch(`/api/naslov?q=${encodeURIComponent(query.trim())}`)
        .then((r) => r.json())
        .then((res: { hits: StreetHit[] }) => {
          if (seq !== qSeq.current) return;
          setSugs([...local.slice(0, res.hits.length ? 3 : 4), ...res.hits.slice(0, 7).map((hit) => ({ kind: 'st' as const, hit }))]);
        })
        .catch(() => undefined);
    }, 160);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, m.index]);

  // On phones the map sits below the search: bring it into view once a place or street is chosen.
  function mapToView() {
    if (!window.matchMedia('(max-width: 700px)').matches) return;
    (document.activeElement as HTMLElement | null)?.blur();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => boxRef.current?.parentElement?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 60);
  }

  function pick(sg: Suggestion) {
    setOpen(false);
    setActive(-1);
    setMiss('');
    if (sg.kind === 'st') {
      const hn = houseNo(query);
      setQuery(`${sg.hit.name}${hn ? ` ${hn}` : ''}, ${sg.hit.town}`);
      fetch(`/api/naslov?k=${encodeURIComponent(sg.hit.k)}`)
        .then((r) => r.json())
        .then((st: Street) => {
          // Stay inside the municipality or region page when the street is in it.
          const f = live.current.focus;
          const obRegion = live.current.index?.obcine.find((o) => o.n === st.ob)?.r;
          if (f && !(f.kind === 'ob' ? f.name === st.ob : f.name === obRegion)) m.setFocus(null);
          m.setStreet({ ...st, hn: st.sales.some((r) => r[7] === hn) ? hn : '' });
          mapToView();
          if (hn && !st.sales.some((r) => r[7] === hn)) setMiss(`Na številki ${hn} ni vpisanih prodaj od leta 2007. Spodaj so vse prodaje na ulici.`);
        })
        .catch(() => setMiss('Iskanje trenutno ne deluje. Poskusite znova.'));
      return;
    }
    setQuery(sg.name);
    m.setStreet(null);
    if (!m.index) return;
    if (sg.kind === 'reg') m.setFocus({ kind: 'reg', name: sg.name, bb: m.index.regionsBB[sg.name] });
    else {
      const o = m.index.obcine.find((x) => x.n === sg.name);
      if (o) m.setFocus({ kind: 'ob', name: o.n, region: o.r, bb: o.bb });
    }
    mapToView();
  }

  const onSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = fold(query);
    if (!q || !m.index) return;
    if (active >= 0 && sugs[active]) { pick(sugs[active]); return; }
    const regions = Object.keys(m.index.regionsBB);
    const ob = m.index.obcine;
    // A plain place name ("Kranj", "Podravska") goes to that municipality or region.
    const exactOb = ob.find((o) => fold(o.n) === q);
    const exactReg = regions.find((r) => fold(r) === q);
    if (exactReg) { pick({ kind: 'reg', name: exactReg, sub: 'regija' }); return; }
    if (exactOb) { pick({ kind: 'ob', name: exactOb.n, sub: '' }); return; }
    // Otherwise ask for streets now, so a fast typist who presses Pokaži before the suggestions
    // arrive still gets the street (Clarity, 18 Dec 2026: repeated Pokaži presses).
    setOpen(false);
    setSearching(true);
    setMiss('');
    let hits: StreetHit[] = [];
    try {
      hits = ((await (await fetch(`/api/naslov?q=${encodeURIComponent(query.trim())}`)).json()) as { hits: StreetHit[] }).hits;
    } catch {
      setSearching(false);
      setMiss('Iskanje trenutno ne deluje. Poskusite znova.');
      return;
    }
    setSearching(false);
    const looksLikeAddress = /\d/.test(q) || /(ulica|cesta|pot|trg|ul\.)/.test(q);
    const placeOb = ob.find((o) => fold(o.n).startsWith(q));
    const placeReg = regions.find((r) => fold(r).startsWith(q));
    if (hits[0] && (looksLikeAddress || (!placeOb && !placeReg))) { pick({ kind: 'st', hit: hits[0] }); return; }
    if (placeReg && !placeOb) { pick({ kind: 'reg', name: placeReg, sub: 'regija' }); return; }
    if (placeOb) { pick({ kind: 'ob', name: placeOb.n, sub: '' }); return; }
    if (hits[0]) { pick({ kind: 'st', hit: hits[0] }); return; }
    setMiss(`Ne najdem »${query.trim()}«. Vpišite ulico in kraj, npr. Prušnikova ulica 3, Maribor, ali ime občine.`);
  };

  const focusCount = m.focus ? (m.focus.kind === 'ob' ? m.data.ob[m.focus.name] : m.data.reg[m.focus.name]) ?? 0 : null;
  const missing = m.data.n - m.data.drawn;
  const current = m.data.y === Number(m.newestContract.slice(0, 4));
  const shownInfo = LAYER_INFO[m.data.layer];

  return (
    <section id="zemljevid" className={s.hero} aria-label="Zemljevid prodaj">
      <div className={s.mapBox}>
        <div ref={boxRef} className={s.map} role="region" aria-label={`Zemljevid prodaj (${info.noun}), ${periodLabel(m.year, m.years).toLowerCase()}; vsaka pika je ena prodaja`} />
        {!ready ? <p className={s.mapWait}>Nalagam zemljevid …</p> : null}
        {m.data.y === MULTI ? (
          <div className={s.yearKey} aria-hidden="true">
            {m.years.slice(-MULTI_YEARS).map((y, i, ys) => (
              <span key={y}><i style={{ background: YEAR_COLORS[YEAR_COLORS.length - ys.length + i] }} />{i === 0 || i === ys.length - 1 || ys.length - i <= 3 ? y : String(y).slice(2)}</span>
            ))}
          </div>
        ) : null}
        <div className={s.sheet} hidden={!sheet} role="dialog" aria-label="Podrobnosti prodaje">
          <button type="button" className={s.sheetX} aria-label="Zapri" onClick={() => setSheet(false)}>×</button>
          <div ref={sheetBody} />
        </div>
      </div>

      <div className={s.side} ref={sideRef}>
        <div className={`${s.panel} ${s.panelTop}`}>
          <h1 className={s.h1}>{props.title}</h1>
          {props.lead ? <div className={s.meta}>{props.lead}</div> : <div className={s.meta}>{props.meta}</div>}
          <form className={s.search} role="search" onSubmit={onSearch} autoComplete="off">
            <label htmlFor={`${listId}-q`} className={s.sr}>Vpišite naslov, ulico ali občino</label>
            <div className={s.combo}>
              <input
                id={`${listId}-q`}
                type="search"
                role="combobox"
                aria-expanded={open && sugs.length > 0}
                aria-controls={`${listId}-l`}
                aria-autocomplete="list"
                aria-activedescendant={active >= 0 ? `${listId}-o${active}` : undefined}
                placeholder="Naslov ali občina"
                aria-describedby={`${listId}-h`}
                value={query}
                enterKeyHint="search"
                onChange={(e) => { setQuery(e.target.value); setMiss(''); setOpen(true); setActive(-1); }}
                onFocus={() => setOpen(true)}
                onBlur={() => window.setTimeout(() => setOpen(false), 150)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, sugs.length - 1)); }
                  else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
                  else if (e.key === 'Escape') { setOpen(false); setActive(-1); }
                }}
              />
              {open && sugs.length ? (
                <ul id={`${listId}-l`} role="listbox" className={s.sugs} aria-label="Predlogi">
                  {sugs.map((sg, i) => (
                    <li
                      key={sg.kind === 'st' ? sg.hit.k : `${sg.kind}-${sg.name}`}
                      id={`${listId}-o${i}`}
                      role="option"
                      aria-selected={i === active}
                      onMouseDown={(e) => { e.preventDefault(); pick(sg); }}
                    >
                      {sg.kind === 'st' ? (
                        <><b>{sg.hit.name}</b><span>{sg.hit.town !== sg.hit.name ? `${sg.hit.town}, ` : ''}{sg.hit.town !== sg.hit.ob ? `občina ${sg.hit.ob}, ` : ''}{grp(sg.hit.n)} {plural(sg.hit.n, ['prodaja', 'prodaji', 'prodaje', 'prodaj'])}</span></>
                      ) : (
                        <><b>{sg.name}</b><span>{sg.sub}</span></>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <button type="submit" aria-busy={searching}>{searching ? 'Iščem …' : 'Pokaži'}</button>
          </form>
          <p className={s.hint} id={`${listId}-h`}>Npr. Prušnikova 52, Maribor ali Kranj</p>
          {miss ? <p className={s.miss} role="status">{miss}</p> : null}
          {m.street ? (
            <div className={s.focus} role="status">
              <p>
                <b>{m.street.name}{m.street.town !== m.street.name ? `, ${m.street.town}` : ''}</b>: od leta 2007{' '}
                <b>{grp(m.street.n)}</b> {plural(m.street.n, ['vpisana prodaja', 'vpisani prodaji', 'vpisane prodaje', 'vpisanih prodaj'])} stavb
                {m.street.hn ? <>, na številki {m.street.hn}: <b>{m.street.sales.filter((r) => r[7] === m.street!.hn).length}</b></> : null}.
                {' '}Obkrožene pike na zemljevidu; <a href="#naslov">seznam prodaj</a>.
              </p>
              <button type="button" onClick={() => { m.setStreet(null); setQuery(''); }}>Počisti naslov</button>
            </div>
          ) : null}
          {m.focus ? (
            <div className={s.focus} role="status">
              <p>
                <b>{m.focus.kind === 'ob' ? `Občina ${m.focus.name}` : `Regija ${m.focus.name}`}</b>
                {m.focus.region ? ` (${m.focus.region})` : ''}, {periodLabel(m.data.y, m.years).toLowerCase()}, {shownInfo.noun}, vpisane prodaje:{' '}
                <b>{focusCount === null ? '' : grp(focusCount)}</b>
              </p>
              <button type="button" onClick={() => m.setFocus(null)}>Celotna Slovenija</button>
            </div>
          ) : null}
          {props.chips?.length ? (
            <p className={s.chips} aria-label="Hitro na občino">
              {props.chips.map((c) => (
                <button key={c} type="button" onClick={() => { const o = m.index?.obcine.find((x) => x.n === c); if (o) { setQuery(c); m.setStreet(null); m.setFocus({ kind: 'ob', name: o.n, region: o.r, bb: o.bb }); mapToView(); } }}>{c}</button>
              ))}
            </p>
          ) : null}
          {props.lead ? <div className={s.meta}>{props.meta}</div> : null}
        </div>
        <div className={`${s.panel} ${s.panelCtl}`}>
          <div className={s.tools} role="group" aria-label="Vrsta nepremičnin">
            {(Object.keys(LAYER_INFO) as Layer[]).map((l) => (
              <button key={l} type="button" aria-pressed={m.layer === l} onClick={() => m.setLayer(l)}>
                {LAYER_INFO[l].button}
              </button>
            ))}
            <label className={s.year}>
              <span className={s.sr}>Leto</span>
              <select value={m.year} onChange={(e) => m.setYear(Number(e.target.value))}>
                {[...m.years].reverse().map((y, i) => (
                  <Fragment key={y}>
                    <option value={y}>Leto {yearLabel(y, m.newestContract)}</option>
                    {i === 0 ? <option value={MULTI}>Zadnjih {MULTI_YEARS} let ({m.years.slice(-MULTI_YEARS)[0]}–{y}), barve po letih</option> : null}
                  </Fragment>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className={s.legend}>
          {m.data.y === MULTI ? (
            <p className={s.keys} aria-label="Barve let">
              {m.years.slice(-MULTI_YEARS).map((y, i) => (
                <span key={y}><i style={{ background: YEAR_COLORS[YEAR_COLORS.length - Math.min(MULTI_YEARS, m.years.length) + i] }} />{y}</span>
              ))}
            </p>
          ) : (
            <p className={s.keys}>
              {shownInfo.kinds.map(([kind, color, label]) => (
                <span key={kind}><i style={{ background: color }} />{label}{shownInfo.kinds.length > 1 && !m.focus ? `: ${grp(m.data.types[kind] ?? 0)}` : ''}</span>
              ))}
            </p>
          )}
          <p>
            {periodLabel(m.data.y, m.years)}, {shownInfo.noun}, vse vpisane prodaje v Sloveniji: <b>{grp(m.data.n)}</b>. Vsaka pika je ena
            prodaja{m.data.y === MULTI ? ', barva pove leto, novejše so zgoraj' : ''}; kliknite nanjo za podrobnosti.
            {missing > 0 ? ` Brez lokacije v podatkih GURS in zato ni na zemljevidu: ${grp(missing)}.` : ''}
            {current ? ` Leto še ni končano; zadnja pogodba v podatkih je z dne ${shortDate(m.newestContract)}.` : ''}
          </p>
          {m.loading ? <p className={s.loading} role="status">Nalagam prodaje …</p> : null}
        </div>
      </div>
      {m.street ? <StreetSales street={m.street} /> : null}
    </section>
  );
}

const KIND_FILTERS: [string, string, (r: AddrSale) => boolean][] = [
  ['vse', 'Vse', () => true],
  ['st', 'Stanovanja', (r) => r[5] === 0],
  ['hi', 'Hiše', (r) => r[5] === 1],
  ['dr', 'Drugo', (r) => r[5] > 1],
];

/** Every recorded sale of a building on the searched street, newest first. */
function StreetSales({ street }: { street: Street }) {
  const [kind, setKind] = useState('vse');
  const [limit, setLimit] = useState(25);
  useEffect(() => { setKind('vse'); setLimit(25); }, [street]);
  const test = KIND_FILTERS.find((k) => k[0] === kind)![2];
  const house = street.hn ? street.sales.filter((r) => r[7] === street.hn) : [];
  const rows = street.sales.filter(test);
  const place = street.town !== street.name ? `, ${street.town}` : '';
  const table = (list: AddrSale[]) => (
    <table className={`${s.tbl} ${s.tblc}`}>
      <thead><tr><th>Datum</th><th>Naslov</th><th>Nepremičnina</th><th className={s.num}>Cena</th><th className={s.num}>€/m²</th></tr></thead>
      <tbody>
        {list.map((r) => (
          <tr key={`${r[0]}-${r[1]}`} className={s.row}>
            <td>{isoShort(r[2])}</td>
            <td className={s.place}>
              <a className={s.rowlink} href={`/prodaja/${r[0]}/${r[1]}`}>{street.name}{r[7] ? ` ${r[7]}` : ''}</a>
              {r[14] ? <small>{r[14]}</small> : null}
            </td>
            <td>
              {addrDesc(r)}
              {r[13] ? <span className={s.prev}>prej prodano {r[13]}×</span> : null}
              {!r[4] ? <span className={s.muted}>netržna prodaja</span> : r[10] ? <span className={s.muted}>v pogodbi z več deli</span> : null}
            </td>
            <td className={`${s.num} ${s.strong}`}>{r[3] ? eurFmt(r[3]) : '–'}</td>
            <td className={s.num}>{r[8] ? `${grp(Math.round(r[8]))}${NB}€` : '–'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <div className={`${s.wrap} ${s.addr}`} id="naslov">
      {house.length ? (
        <>
          <h2 className={s.h2}>{street.name} {street.hn}{place}</h2>
          <p className={s.lead}>
            Na tem naslovu je od leta 2007 vpisanih <b>{house.length}</b> {plural(house.length, ['prodaja', 'prodaji', 'prodaje', 'prodaj'])} stanovanj, hiš ali drugih delov stavb.
            Klik na vrstico odpre vse podatke o prodaji.
          </p>
          {table(house)}
        </>
      ) : null}
      <h2 className={s.h2} style={house.length ? { marginTop: 36 } : undefined}>Prodaje na ulici {street.name}{place}</h2>
      <p className={s.lead}>
        Od leta 2007 je GURS na tej ulici vpisal <b>{grp(street.n)}</b> {plural(street.n, ['prodajo', 'prodaji', 'prodaje', 'prodaj'])} stavb ali njihovih delov
        (stanovanja, hiše, poslovni prostori, garaže), občina {street.ob}. Prodaje zemljišč GURS ne vodi po naslovu, zato jih tu ni.
      </p>
      <div className={s.tools} role="group" aria-label="Vrsta">
        {KIND_FILTERS.map(([k, label, f]) => {
          const n = street.sales.filter(f).length;
          return n || k === 'vse' ? (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setLimit(25); }}>{label} ({grp(n)})</button>
          ) : null;
        })}
      </div>
      <div style={{ marginTop: 12 }}>{table(rows.slice(0, limit))}</div>
      {rows.length > limit ? (
        <button type="button" className={s.more} onClick={() => setLimit((l) => l + 50)}>
          Pokaži še {grp(Math.min(50, rows.length - limit))} (skupaj {grp(rows.length)})
        </button>
      ) : null}
      {street.sales.length < street.n ? <p className={s.lead}>Prikazanih je zadnjih {grp(street.sales.length)} prodaj.</p> : null}
    </div>
  );
}

/** Sales per contract year for the selected layer; a click shows that year on the map. */
export function YearBars(props: { title?: string }) {
  const m = useMap();
  const info = LAYER_INFO[m.layer];
  const totals = m.yearTotals[m.layer];
  const max = Math.max(...m.years.map((y) => totals[y]));
  const newest = Number(m.newestContract.slice(0, 4));
  const bars = useMemo(() => m.years.map((y) => ({ y, n: totals[y] })), [m.years, totals]);
  return (
    <div id="leta">
      <h2 className={s.h2}>{props.title ?? 'Prodaje po letih'}</h2>
      <p className={s.lead}>Vse vpisane prodaje ({info.noun}) po letu pogodbe. Leto {newest} še ni končano. Klik na leto ga pokaže na zemljevidu.</p>
      <div className={s.years} role="group" aria-label="Leta">
        {bars.map(({ y, n }) => (
          <button
            key={y}
            type="button"
            className={`${s.yb}${y === newest ? ` ${s.part}` : ''}`}
            aria-pressed={m.year === y}
            aria-label={`${y}, vpisane prodaje: ${grp(n)}`}
            onClick={() => { m.setYear(y); m.showOnMap(); }}
          >
            <span style={{ height: `${Math.max(6, (n / max) * 110)}px` }} />
            <b>{grp(n)}</b>
            <i>{y}</i>
          </button>
        ))}
      </div>
    </div>
  );
}
