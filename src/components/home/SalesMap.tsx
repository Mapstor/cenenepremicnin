'use client';
// Interactive sales map (look G "Vse pike"): a street map you can drag and zoom like Google Maps,
// with every recorded sale of the chosen year as one dot. A click on a dot opens the sale; a click
// elsewhere names the municipality. MapLibre GL is loaded only in the browser.
// Shared state (year, layer, focus) lives in SalesMapProvider so the map, the panel and the year
// bars stay in step. Points come from /data/map/<year>-<layer>.json (scripts/etn/build_dots.py).
import {
  ReactNode, createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState,
} from 'react';
import type { Map as MlMap, GeoJSONSource, MapMouseEvent, Popup as MlPopup } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Layer, LayerSummary } from '@/lib/home';
import s from '@/app/home.module.css';
import { NB, grp, obcinaSlug, shortDate } from '@/lib/fmt';

type Pt = [number, number, number, number, number, number, number, number]; // lon, lat, id, kind, MMDD, price, market, earlier sales of the property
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
  years: number[];
  yearTotals: Record<Layer, Record<number, number>>;
  newestContract: string;
  setYear: (y: number) => void;
  setLayer: (l: Layer) => void;
  setFocus: (f: Focus | null) => void;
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
  children: ReactNode;
}) {
  const [year, setYear] = useState(props.initial.y);
  const [layer, setLayer] = useState<Layer>(props.initial.layer);
  const [file, setFile] = useState<LayerFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [focus, setFocus] = useState<Focus | null>(props.initialFocus ?? null);
  const [index, setIndex] = useState<MapIndex | null>(null);
  const cache = useRef(new Map<string, LayerFile>());

  useEffect(() => {
    fetch('/data/map/index.json').then((r) => r.json()).then(setIndex).catch(() => undefined);
    // Links such as /?leto=2019 open the map on that year.
    const y = Number(new URLSearchParams(window.location.search).get('leto'));
    if (props.years.includes(y)) setYear(y);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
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
    year, layer, data, file: matches ? file : null, loading, focus, index,
    years: props.years, yearTotals: props.yearTotals, newestContract: props.newestContract,
    setYear, setLayer, setFocus, showOnMap,
  };
  return <MapCtx.Provider value={value}>{props.children}</MapCtx.Provider>;
}

function yearLabel(y: number, newest: string) {
  return y === Number(newest.slice(0, 4)) ? `${y} (do ${shortDate(newest).replace(`${NB}${y}`, '')})` : String(y);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  kids.forEach((k) => e.append(k));
  return e;
}

/** The map with its panel (heading, search, layer and year controls) and legend. */
export function MapHero(props: { title: string; meta: ReactNode }) {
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
  const [query, setQuery] = useState('');
  const [miss, setMiss] = useState('');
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
        paint: {
          'circle-color': ['match', ['get', 'k'], 1, '#e0502a', ['match', ['get', 'L'], 'land', '#2c7a4b', 'business', '#7b3fa6', '#203a8f']],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 1.8, 10, 3, 13, 4.8, 16, 7.5],
          'circle-stroke-color': '#fff',
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 9, 0, 12, 1],
          'circle-opacity': 0.9,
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
        properties: { id: p[2], k: p[3], md: p[4], mo: Math.floor(p[4] / 100), p: p[5], m: p[6], h: p[7], L: f.layer },
      })),
    });
    // Bring the year in month by month.
    const base = baseFilter.current;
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

  function onClick(e: MapMouseEvent) {
    const map = mapRef.current, lib = libRef.current;
    if (!map || !lib || !map.getLayer('sales')) return;
    const st = live.current;
    const pad = 6;
    const hits = map.queryRenderedFeatures([[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]], { layers: ['sales'] });
    popupRef.current?.remove();
    const body = el('div', { className: 'cn-pop' });
    if (hits.length) {
      const seen = new Set<number>();
      const list = hits.map((h) => h.properties as { id: number; k: number; md: number; p: number; m: number; h: number; L: Layer })
        .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
        .sort((a, b) => b.md - a.md);
      const y = st.data.y;
      const kinds = LAYER_INFO[st.data.layer].kinds;
      const shown = list.slice(0, 6);
      if (list.length > 1) body.append(el('p', { className: 'cn-pop-h', textContent: `Prodaje na tem mestu v letu ${y}: ${list.length}` }));
      const rows = new Map<number, HTMLElement>();
      const prevEls = new Map<number, HTMLElement>();
      for (const p of shown) {
        const a = el('a', { href: `/prodaja/${y}/${p.id}` });
        a.append(el('b', { textContent: p.p ? eurFmt(p.p) : 'brez cene' }), ` · ${kinds[p.k]?.[2] ?? ''} · ${mmdd(p.md, y)}`);
        const extra = el('span', { className: 'cn-pop-x', textContent: 'Nalagam naslov …' });
        const prev = el('span', { className: 'cn-pop-h2', textContent: p.h ? `Prej prodano že ${p.h}× od leta 2007` : 'Prva prodaja te nepremičnine od leta 2007' });
        const row = el('div', { className: 'cn-pop-row' }, a, extra, prev);
        prevEls.set(p.id, prev);
        if (!p.m) row.append(el('span', { className: 'cn-pop-x', textContent: 'netržna prodaja' }));
        rows.set(p.id, extra);
        body.append(row);
      }
      if (list.length > shown.length) body.append(el('p', { className: 'cn-pop-x', textContent: `in še ${list.length - shown.length}; povečajte zemljevid` }));
      fetch(`/api/prodaje?leto=${y}&ids=${shown.map((p) => p.id).join(',')}`)
        .then((r) => r.json())
        .then((arr: SaleSummary[]) => arr.forEach((x) => {
          const t = rows.get(x.id); if (t) t.textContent = [x.addr, x.desc].filter(Boolean).join(' · ');
          const pv = prevEls.get(x.id);
          // A price for a contract with many parts is not this property's price, so it is not shown.
          if (pv && x.prev.length) pv.textContent = `Prej prodano: ${x.prev.map(([d, pr, n, odd]) => `${d.slice(0, 4)}${n > 1 ? ' (v pogodbi z več deli)' : pr ? ` za ${eurFmt(Math.round(pr))}${odd ? ' (nenavadna cena)' : ''}` : ''}`).join(', ')}`;
        }))
        .catch(() => rows.forEach((t) => { t.textContent = ''; }));
    } else {
      const ob = map.queryRenderedFeatures(e.point, { layers: ['ob-fill'] })[0];
      if (!ob) return;
      const name = String(ob.properties?.n ?? '');
      const n = st.data.ob[name] ?? 0;
      body.append(
        el('p', { className: 'cn-pop-h', textContent: `Občina ${name}` }),
        el('p', { textContent: `${LAYER_INFO[st.data.layer].noun}, leto ${st.data.y}, vpisane prodaje: ${grp(n)}` }),
        el('a', { href: `/statistika/${obcinaSlug(name)}`, textContent: 'Cene in prodaje v občini' }),
      );
    }
    popupRef.current = new lib.Popup({ maxWidth: '320px', closeButton: true }).setLngLat(e.lngLat).setDOMContent(body).addTo(map);
  }

  // New year or layer: swap the dots.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !m.file) return;
    popupRef.current?.remove();
    setSales(map, m.file, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.file, ready]);

  // New focus: outline it and fly there.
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
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.fitBounds(m.focus?.bb ?? SLO_BB, { padding: padding(), duration: reduce ? 0 : 900 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.focus, ready]);

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = fold(query);
    if (!q || !m.index) return;
    const regions = Object.keys(m.index.regionsBB);
    const ob = m.index.obcine;
    const hitOb = ob.find((o) => fold(o.n) === q) ?? ob.find((o) => fold(o.n).startsWith(q)) ?? ob.find((o) => fold(o.n).includes(q));
    const hitReg = regions.find((r) => fold(r) === q) ?? regions.find((r) => fold(r).startsWith(q));
    if (hitReg && (!hitOb || fold(hitReg) === q)) {
      setMiss(''); m.setFocus({ kind: 'reg', name: hitReg, bb: m.index.regionsBB[hitReg] });
    } else if (hitOb) {
      setMiss(''); m.setFocus({ kind: 'ob', name: hitOb.n, region: hitOb.r, bb: hitOb.bb });
    } else {
      setMiss(`Ne najdem občine »${query.trim()}«. Poskusite z imenom občine, npr. Maribor ali Kranj.`);
    }
  };

  const focusCount = m.focus ? (m.focus.kind === 'ob' ? m.data.ob[m.focus.name] : m.data.reg[m.focus.name]) ?? 0 : null;
  const missing = m.data.n - m.data.drawn;
  const current = m.data.y === Number(m.newestContract.slice(0, 4));
  const shownInfo = LAYER_INFO[m.data.layer];

  return (
    <section id="zemljevid" className={s.hero} aria-label="Zemljevid prodaj">
      <div className={s.mapBox}>
        <div ref={boxRef} className={s.map} role="region" aria-label={`Zemljevid prodaj (${info.noun}) v letu ${m.year}; vsaka pika je ena prodaja`} />
        {!ready ? <p className={s.mapWait}>Nalagam zemljevid …</p> : null}
      </div>

      <div className={s.side} ref={sideRef}>
        <div className={s.panel}>
          <h1 className={s.h1}>{props.title}</h1>
          <div className={s.meta}>{props.meta}</div>
          <form className={s.search} role="search" onSubmit={onSearch}>
            <label htmlFor={`${listId}-q`} className={s.sr}>Poišči občino ali regijo</label>
            <input
              id={`${listId}-q`}
              type="search"
              list={`${listId}-l`}
              placeholder="Občina, npr. Maribor"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setMiss(''); }}
              autoComplete="off"
            />
            <datalist id={`${listId}-l`}>
              {m.index?.obcine.map((o) => <option key={o.n} value={o.n} />)}
            </datalist>
            <button type="submit">Pokaži</button>
          </form>
          {miss ? <p className={s.miss} role="status">{miss}</p> : null}
          <div className={s.tools} role="group" aria-label="Vrsta nepremičnin">
            {(Object.keys(LAYER_INFO) as Layer[]).map((l) => (
              <button key={l} type="button" aria-pressed={m.layer === l} onClick={() => m.setLayer(l)}>
                {LAYER_INFO[l].button}
              </button>
            ))}
            <label className={s.year}>
              <span className={s.sr}>Leto</span>
              <select value={m.year} onChange={(e) => m.setYear(Number(e.target.value))}>
                {[...m.years].reverse().map((y) => <option key={y} value={y}>Leto {yearLabel(y, m.newestContract)}</option>)}
              </select>
            </label>
          </div>
          {m.focus ? (
            <div className={s.focus} role="status">
              <p>
                <b>{m.focus.kind === 'ob' ? `Občina ${m.focus.name}` : `Regija ${m.focus.name}`}</b>
                {m.focus.region ? ` (${m.focus.region})` : ''}, leto {m.data.y}, {shownInfo.noun}, vpisane prodaje:{' '}
                <b>{focusCount === null ? '' : grp(focusCount)}</b>
              </p>
              <button type="button" onClick={() => m.setFocus(null)}>Celotna Slovenija</button>
            </div>
          ) : null}
        </div>

        <div className={s.legend}>
          <p className={s.keys}>
            {shownInfo.kinds.map(([kind, color, label]) => (
              <span key={kind}><i style={{ background: color }} />{label}{shownInfo.kinds.length > 1 && !m.focus ? `: ${grp(m.data.types[kind] ?? 0)}` : ''}</span>
            ))}
          </p>
          <p>
            Leto {m.data.y}, {shownInfo.noun}, vse vpisane prodaje v Sloveniji: <b>{grp(m.data.n)}</b>. Vsaka pika je ena
            prodaja; kliknite nanjo za podrobnosti.
            {missing > 0 ? ` Brez lokacije v podatkih GURS in zato ni na zemljevidu: ${grp(missing)}.` : ''}
            {current ? ` Leto še ni končano; zadnja pogodba v podatkih je z dne ${shortDate(m.newestContract)}.` : ''}
          </p>
          {m.loading ? <p className={s.loading} role="status">Nalagam prodaje …</p> : null}
        </div>
      </div>
    </section>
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
