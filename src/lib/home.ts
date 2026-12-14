// View model for the homepage (look G "Vse pike", picked 12 Dec 2026). Computed at build time.
// The dots themselves are not in the page: the map loads public/data/map/<year>-<layer>.json
// (built by scripts/etn/build_dots.py) in the browser.
import fs from 'fs';
import path from 'path';
import { Sale, loadMeta } from '@/lib/etn';
import { REGIONS, latestSales, listable } from '@/lib/area';

export type Layer = 'homes' | 'land' | 'business';
export const LAYERS: Layer[] = ['homes', 'land', 'business'];

/** One year and layer, as in the JSON files, without the dot paths. */
export interface LayerSummary {
  y: number;
  layer: Layer;
  n: number;
  drawn: number;
  types: Record<string, number>;
  reg: Record<string, number>;
  ob: Record<string, number>;
}

export interface HomeData {
  years: number[];
  defaultYear: number;
  yearTotals: Record<Layer, Record<number, number>>;
  initial: LayerSummary;
  recent: Sale[];
  byRegion: { name: string; n: number; sales: Sale[] }[];
  exportDate: string;
  newestContract: string;
  totalSales: number;
}

const MAP_DIR = path.join(process.cwd(), 'public/data/map');

function readLayer(y: number, layer: Layer): LayerSummary {
  const raw = JSON.parse(fs.readFileSync(path.join(MAP_DIR, `${y}-${layer}.json`), 'utf8'));
  const { pts: _pts, kinds: _kinds, last: _last, ...summary } = raw;
  return summary as LayerSummary;
}

export function getHomeData(): HomeData {
  const meta = loadMeta();
  const newestYear = Number(meta.newest_contract.slice(0, 4));
  const years = Array.from({ length: newestYear - 2006 }, (_, i) => 2007 + i);
  // Open on the newest year (still being reported; the page says so).
  const defaultYear = newestYear;

  const yearTotals = Object.fromEntries(
    LAYERS.map((layer) => [layer, Object.fromEntries(years.map((y) => [y, readLayer(y, layer).n]))]),
  ) as Record<Layer, Record<number, number>>;

  const recent = latestSales(listable, 10);
  const byRegion = REGIONS.map((r) => ({ name: r, n: readLayer(defaultYear, 'homes').reg[r] ?? 0, sales: latestSales((s) => s.reg === r && listable(s), 5) }));

  return {
    years,
    defaultYear,
    yearTotals,
    initial: readLayer(defaultYear, 'homes'),
    recent,
    byRegion,
    exportDate: meta.export_date,
    newestContract: meta.newest_contract,
    totalSales: meta.sales,
  };
}
