// Build-time data for region pages (/regije/[slug]) and municipality pages (/statistika/[slug]).
// Counts come from the dot-map files (every recorded sale); sale lists come from the ETN sales
// files (market sales only, per the ETN rules in CLAUDE.md).
import fs from 'fs';
import path from 'path';
import { Sale, loadMeta, loadYear } from '@/lib/etn';
import type { Layer, LayerSummary } from '@/lib/home';
import { LAYERS } from '@/lib/home';
import { obcinaSlug, regionSlug } from '@/lib/fmt';

/**
 * Own median €/m² for apartments, last 12 months, at least 10 sales. Switched on by Marko on
 * 14 Dec 2026 (the top results for "cene nepremičnin <kraj>" all answer with €/m²). Labelled as our
 * calculation; ours run 3–8% below GURS's published used-apartment medians.
 */
export const SHOW_OWN_MEDIANS = true;

type Box = [number, number, number, number];
type BBox = [number, number, number, number]; // lon/lat: west, south, east, north
export type AreaKind = 'reg' | 'ob';
export interface Area {
  kind: AreaKind;
  name: string;
  slug: string;
  region: string;
  box: Box;
  bb: BBox;
}

const MAP_DIR = path.join(process.cwd(), 'public/data/map');
const index: { years: number[]; obcine: { n: string; r: string; b: Box; bb: BBox }[]; regions: Record<string, Box>; regionsBB: Record<string, BBox> } =
  JSON.parse(fs.readFileSync(path.join(MAP_DIR, 'index.json'), 'utf8'));

export const REGIONS = ['Osrednjeslovenska', 'Podravska', 'Savinjska', 'Gorenjska', 'Obalno-kraška',
  'Jugovzhodna Slovenija', 'Pomurska', 'Goriška', 'Koroška', 'Zasavska', 'Posavska', 'Primorsko-notranjska'];

export function municipalities(): Area[] {
  return index.obcine.map((o) => ({
    kind: 'ob', name: o.n, slug: obcinaSlug(o.n), region: o.r, box: o.b, bb: o.bb,
  }));
}

export function regions(): Area[] {
  return REGIONS.map((r) => ({
    kind: 'reg', name: r, slug: regionSlug(r), region: r, box: index.regions[r], bb: index.regionsBB[r],
  }));
}

/** Old URLs that now point elsewhere (renamed municipalities). */
export const OLD_OB_SLUGS: Record<string, string> = {
  'sv.-trojica-v-slov.-goricah': 'Sveta Trojica v Slovenskih goricah',
  'sveti-jurij-v-slov.-goricah': 'Sveti Jurij v Slovenskih goricah',
};

const summaries = new Map<string, LayerSummary>();
function summary(y: number, layer: Layer): LayerSummary {
  const key = `${y}-${layer}`;
  let s = summaries.get(key);
  if (!s) {
    const raw = JSON.parse(fs.readFileSync(path.join(MAP_DIR, `${key}.json`), 'utf8'));
    delete raw.pts;
    s = raw as LayerSummary;
    summaries.set(key, s);
  }
  return s;
}

export function years(): number[] {
  return index.years;
}

/** Sales per year and layer inside the area (every recorded sale). */
export function areaYearTotals(a: Area): Record<Layer, Record<number, number>> {
  const out = {} as Record<Layer, Record<number, number>>;
  for (const layer of LAYERS) {
    out[layer] = {};
    for (const y of index.years) {
      const s = summary(y, layer);
      out[layer][y] = (a.kind === 'ob' ? s.ob[a.name] : s.reg[a.name]) ?? 0;
    }
  }
  return out;
}

/** National summary for one year and layer: the map files hold the whole country. */
export function nationalSummary(y: number, layer: Layer): LayerSummary {
  return summary(y, layer);
}

/** Homes sold per municipality in one year, for municipality lists. */
export function municipalityCounts(y: number, layer: Layer = 'homes'): Record<string, number> {
  return summary(y, layer).ob;
}

// Sales files, newest year first, loaded once per build worker.
const loaded = new Map<number, Sale[]>();
export function salesOf(y: number): Sale[] {
  let s = loaded.get(y);
  if (!s) {
    s = loadYear(y).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.id - a.id));
    loaded.set(y, s);
  }
  return s;
}

export interface AreaSales {
  apartments: Sale[]; // market apartment sales with a valid €/m², newest first
  houses: Sale[]; // market house sales with a price, newest first
  median: { value: number; n: number; from: string; to: string; prev: number | null } | null;
}

/** Newest market sales in the area; goes back year by year until the lists are full. */
export function areaSales(a: Area, nApt = 15, nHouse = 8): AreaSales {
  const inArea = (s: Sale) => (a.kind === 'ob' ? s.ob === a.name : s.reg === a.name);
  const apartments: Sale[] = [];
  const houses: Sale[] = [];
  for (const y of [...index.years].reverse()) {
    for (const s of salesOf(y)) {
      if (!s.m || !inArea(s)) continue;
      if (s.t === 'stanovanje' && s.eurm2 && apartments.length < nApt) apartments.push(s);
      else if (s.t === 'hisa' && s.p && s.p > 0 && houses.length < nHouse) houses.push(s);
    }
    if (apartments.length >= nApt && houses.length >= nHouse) break;
  }

  let median: AreaSales['median'] = null;
  if (SHOW_OWN_MEDIANS) {
    const to = loadMeta().newest_contract;
    const back = (iso: string) => `${Number(iso.slice(0, 4)) - 1}${iso.slice(4)}`;
    const from = back(to);
    const prevFrom = back(from);
    const cur: number[] = [];
    const prev: number[] = [];
    const y0 = Number(to.slice(0, 4));
    for (const y of [y0, y0 - 1, y0 - 2]) {
      if (!index.years.includes(y)) continue;
      for (const s of salesOf(y)) {
        if (!(s.m && s.t === 'stanovanje' && s.eurm2 && inArea(s))) continue;
        if (s.d > from && s.d <= to) cur.push(s.eurm2);
        else if (s.d > prevFrom && s.d <= from) prev.push(s.eurm2);
      }
    }
    // The 12 months before: shown as "prej" only when they also have at least 10 sales.
    if (cur.length >= 10) median = { value: med(cur), n: cur.length, from, to, prev: prev.length >= 10 ? med(prev) : null };
  }
  return { apartments, houses, median };
}

function med(vals: number[]): number {
  const v = [...vals].sort((x, y) => x - y);
  const mid = v.length >> 1;
  return Math.round(v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2);
}

/** A sale worth listing as "latest": market apartment or house sale with a price. */
export const listable = (s: Sale) => s.m && (s.t === 'stanovanje' || s.t === 'hisa') && !!s.p && s.p > 0;

/** Newest `n` sales matching `pred`, by contract date, going back year by year. */
export function latestSales(pred: (s: Sale) => boolean, n: number): Sale[] {
  const out: Sale[] = [];
  for (const y of [...index.years].reverse()) {
    for (const s of salesOf(y)) {
      if (pred(s)) { out.push(s); if (out.length >= n) return out; }
    }
  }
  return out;
}
