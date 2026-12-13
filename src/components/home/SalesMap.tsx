'use client';
// Homepage map, look G "Vse pike": every recorded sale of a year as one dot.
// Shared state (year, layer, zoom target) lives in SalesMapProvider so the map, the region list
// and the year bars stay in step. Dots are fetched per year and layer from /data/map/.
import {
  ReactNode, createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState,
} from 'react';
import type { Layer, LayerSummary } from '@/lib/home';
import s from '@/app/home.module.css';
import { NB, grp, regionSlug, shortDate } from '@/lib/fmt';

interface LayerFile extends LayerSummary {
  dots: Record<string, string[]>;
}
export type Box = [number, number, number, number];
export interface Focus {
  kind: 'reg' | 'ob';
  name: string;
  region?: string;
  box: Box;
}
interface MapIndex {
  obcine: { n: string; r: string; b: Box }[];
  regions: Record<string, Box>;
}

export const REGION_ORDER = ['Osrednjeslovenska', 'Podravska', 'Savinjska', 'Gorenjska', 'Obalno-kraška',
  'Jugovzhodna Slovenija', 'Pomurska', 'Goriška', 'Koroška', 'Zasavska', 'Posavska', 'Primorsko-notranjska'];

const LAYER_INFO: Record<Layer, { button: string; noun: string; kinds: [string, string, string][] }> = {
  homes: { button: 'Stanovanja in hiše', noun: 'stanovanja in hiše', kinds: [['stanovanje', '#203a8f', 'stanovanje'], ['hisa', '#e0502a', 'hiša']] },
  land: { button: 'Zemljišča', noun: 'zemljišča', kinds: [['zemljisce', '#2c7a4b', 'zemljišče']] },
  business: { button: 'Poslovni prostori', noun: 'poslovni prostori', kinds: [['poslovni', '#7b3fa6', 'poslovni prostor']] },
};
const VB0: Box = [-330, -10, 1350, 690]; // server render, before the fit below
const SLO: Box = [-6, 0, 1006, 663]; // whole country in map units

const fold = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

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

  // Until the file for the new choice arrives, counts come from the summary we already have.
  const data: LayerSummary = file && file.y === year && file.layer === layer ? file : props.initial.y === year && props.initial.layer === layer ? props.initial : file ?? props.initial;
  const value: Ctx = {
    year, layer, data, file: file && file.y === year && file.layer === layer ? file : null, loading, focus, index,
    years: props.years, yearTotals: props.yearTotals, newestContract: props.newestContract,
    setYear, setLayer, setFocus, showOnMap,
  };
  return <MapCtx.Provider value={value}>{props.children}</MapCtx.Provider>;
}


/** viewBox that fits a box into the map area between `left` and `right` (pixels of the svg). */
function fitBox(box: Box, w: number, h: number, left: number, right: number, fill: number): Box {
  const free = right - left;
  const [x0, y0, x1, y1] = box;
  const u = Math.max((x1 - x0) / (free * fill), (y1 - y0) / (h * fill));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return [cx - (left + free / 2) * u, cy - (h / 2) * u, w * u, h * u];
}
// Server render assumes the desktop layout (1280 wide, side column 24 + 340 + 12 px).
const serverView = (f: Focus | null): Box => (f ? fitBox(f.box, 1280, 654, 376, 1280, 0.8) : VB0);

function yearLabel(y: number, newest: string) {
  return y === Number(newest.slice(0, 4)) ? `${y} (do ${shortDate(newest).replace(`${NB}${y}`, '')})` : String(y);
}

/** The map with its panel (heading, search, layer and year controls) and legend. */
export function MapHero(props: { title: string; meta: ReactNode; highlight?: string }) {
  const m = useMap();
  const info = LAYER_INFO[m.layer];
  const svgRef = useRef<SVGSVGElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [vb, setVb] = useState<Box>(() => serverView(m.focus));
  const [narrow, setNarrow] = useState(false);
  const [query, setQuery] = useState('');
  const [miss, setMiss] = useState('');
  const listId = useId();

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 860px)');
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // Fit the focus box (or the whole country) into the part of the map that the side column does
  // not cover; glide there when the focus changes, jump there on first paint and on resize.
  const [size, setSize] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    let timer = 0;
    const on = () => { window.clearTimeout(timer); timer = window.setTimeout(() => setSize((n) => n + 1), 150); };
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('resize', on); window.clearTimeout(timer); };
  }, []);
  const lastFocus = useRef<Focus | null>(null);
  const countryW = useRef(VB0[2]); // viewBox width of the whole-country view, for dot sizing
  useEffect(() => {
    const svg = svgRef.current, hero = heroRef.current, panel = panelRef.current;
    if (!svg || !hero || !panel) return;
    const r = svg.getBoundingClientRect(), h = hero.getBoundingClientRect(), p = panel.getBoundingClientRect();
    const overlaps = p.bottom > r.top + 4 && p.top < r.bottom - 4;
    const left = Math.max(h.left - r.left, overlaps ? p.right + 12 - r.left : 0);
    const right = Math.min(h.right, r.right) - r.left;
    const target = fitBox(m.focus ? m.focus.box : SLO, r.width, r.height, left, right, m.focus ? 0.8 : 0.97);
    countryW.current = fitBox(SLO, r.width, r.height, left, right, 0.97)[2];
    const glide = !first.current && lastFocus.current !== m.focus
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    first.current = false;
    lastFocus.current = m.focus;
    if (!glide) { setVb(target); return; }
    const from = vb;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 550), e = 1 - Math.pow(1 - k, 3);
      setVb(from.map((v, i) => v + (target[i] - v) * e) as Box);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.focus, size, narrow]);

  const zoom = Math.max(1, countryW.current / vb[2]);
  const dot = (narrow ? 2 : 3) * Math.min(2.2, Math.pow(zoom, 0.35));

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = fold(query);
    if (!q || !m.index) return;
    const regions = Object.keys(m.index.regions);
    const ob = m.index.obcine;
    const hitOb = ob.find((o) => fold(o.n) === q) ?? ob.find((o) => fold(o.n).startsWith(q)) ?? ob.find((o) => fold(o.n).includes(q));
    const hitReg = regions.find((r) => fold(r) === q) ?? regions.find((r) => fold(r).startsWith(q));
    if (hitReg && (!hitOb || fold(hitReg) === q)) {
      setMiss(''); m.setFocus({ kind: 'reg', name: hitReg, box: m.index.regions[hitReg] });
    } else if (hitOb) {
      setMiss(''); m.setFocus({ kind: 'ob', name: hitOb.n, region: hitOb.r, box: hitOb.b });
    } else {
      setMiss(`Ne najdem občine »${query.trim()}«. Poskusite z imenom občine, npr. Maribor ali Kranj.`);
    }
  };

  const focusCount = m.focus ? (m.focus.kind === 'ob' ? m.data.ob[m.focus.name] : m.data.reg[m.focus.name]) ?? 0 : null;
  const missing = m.data.n - m.data.drawn;
  const current = m.data.y === Number(m.newestContract.slice(0, 4));
  const shownInfo = LAYER_INFO[m.data.layer];

  return (
    <section id="zemljevid" className={s.hero} ref={heroRef} aria-label="Zemljevid prodaj">
      <svg
        ref={svgRef}
        className={s.map}
        viewBox={vb.map((v) => v.toFixed(2)).join(' ')}
        role="img"
        aria-label={`Zemljevid: vse vpisane prodaje (${info.noun}) v letu ${m.year}, vsaka prodaja je ena pika`}
      >
        <use href="/data/map/base.svg#base" />
        {m.file
          ? info.kinds.map(([kind, color]) =>
              (m.file?.dots[kind] ?? []).map((d, i) => (
                <path
                  key={`${m.year}-${m.layer}-${kind}-${i}`}
                  className={s.month}
                  style={{ animationDelay: `${0.1 + i * 0.16}s` }}
                  d={d}
                  stroke={color}
                  strokeWidth={dot}
                  strokeLinecap="round"
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                />
              )),
            )
          : null}
        {props.highlight ? (
          <path d={props.highlight} fill="none" stroke="#1b2130" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        ) : null}
      </svg>

      <div className={s.side} ref={panelRef}>
      <div className={s.panel}>
        <h1 className={s.h1}>{props.title}</h1>
        <p className={s.meta}>
          {props.meta}
        </p>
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
              {m.focus.region ? ` (${m.focus.region})` : ''}, leto {m.data.y}, {shownInfo.noun},{' '}
              vpisane prodaje: <b>{focusCount === null ? '' : grp(focusCount)}</b>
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
          Leto {m.data.y}, {shownInfo.noun}, vse vpisane prodaje v Sloveniji: <b>{grp(m.data.n)}</b>. Vsaka pika je ena prodaja; prodaje v isti stavbi ležijo ena na drugi.
          {missing > 0 ? ` Brez lokacije v podatkih GURS in zato ni na zemljevidu: ${grp(missing)}.` : ''}
          {current ? ` Leto še ni končano; zadnja pogodba v podatkih je z dne ${shortDate(m.newestContract)}.` : ''}
        </p>
        {m.loading ? <p className={s.loading} role="status">Nalagam pike …</p> : null}
      </div>
      </div>
    </section>
  );
}

/** 12 statistical regions with the selected year's counts; a click zooms the map there. */
export function RegionList() {
  const m = useMap();
  const info = LAYER_INFO[m.data.layer];
  const max = Math.max(1, ...REGION_ORDER.map((r) => m.data.reg[r] ?? 0));
  return (
    <section id="regije" className={`${s.wrap} ${s.sec}`}>
      <h2 className={s.h2}>Prodaje po regijah v letu {m.data.y}</h2>
      <p className={s.lead}>Vse vpisane prodaje ({info.noun}) v 12 statističnih regijah. Vsaka regija ima svojo stran z zemljevidom in prodajami po občinah.</p>
      <div className={s.regs}>
        {REGION_ORDER.map((r) => {
          const n = m.data.reg[r] ?? 0;
          return (
            <a key={r} href={`/regije/${regionSlug(r)}`} className={s.reg}>
              <span className={s.rname}>{r}</span>
              <span className={s.rbar}><i style={{ width: `${(n / max) * 100}%` }} /></span>
              <span className={s.rnum}>{grp(n)}</span>
            </a>
          );
        })}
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
