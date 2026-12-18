// View model for the homepage (look G "Vse pike", picked 12 Dec 2026). Computed at build time.
// The dots themselves are not in the page: the map loads public/data/map/<year>-<layer>.json
// (built by scripts/etn/build_dots.py) in the browser.
import fs from 'fs';
import path from 'path';
import { Sale, area, dateShort, describe, eur, eurM2, loadMeta, typeLabel } from '@/lib/etn';
import { REGIONS, latestSales, listable, salesOf } from '@/lib/area';
import { earlier, findSale, saleUrl } from '@/lib/sale';
import { rankable, stats } from '@/lib/rankings';
import type { Callout } from '@/components/home/SalesMap';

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
  newestListed: string; // date of the newest market sale of an apartment or house with a price
  callouts: Callout[];
  highlights: Highlight[];
}

/** One card in "Zadnji mesec v podatkih": a number, what it is, where it links. */
export interface Highlight { kicker: string; value: string; text: string; sub: string; href: string }

/** Days between two ISO dates. */
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;

function buildCallouts(): Callout[] {
  // Newest sales in three places far apart, so the cards do not cover each other: Maribor (east),
  // Ljubljana (centre), the coast (south-west). The coast card opens to the right, the others to the left.
  const picks: [string[], 'left' | 'right'][] = [[['Maribor'], 'right'], [['Ljubljana'], 'right'], [['Koper', 'Izola', 'Piran', 'Ankaran'], 'left']];
  const out: Callout[] = [];
  for (const [obs, anchor] of picks) {
    const s = latestSales((x) => listable(x) && obs.includes(x.ob) && !!x.ll && !x.pkg, 1)[0];
    if (!s || !s.ll) continue;
    out.push({ lat: s.ll[0], lon: s.ll[1], price: eur(s.p ?? 0), what: `${typeLabel(s.t).toLowerCase()}${s.parts[0]?.a ? ` ${area(s.parts[0].a)}` : ''}`, place: s.ob, date: dateShort(s.d), url: saleUrl(s), anchor });
  }
  return out;
}

function buildHighlights(newest: string): Highlight[] {
  const y = Number(newest.slice(0, 4));
  const from = new Date(Date.parse(newest) - 30 * 86400000).toISOString().slice(0, 10);
  const recent = [...salesOf(y), ...(newest.slice(5, 7) === '01' ? salesOf(y - 1) : [])].filter((s) => s.d > from && s.d <= newest);
  const out: Highlight[] = [];

  const top = recent.filter(rankable).sort((a, b) => (b.p ?? 0) - (a.p ?? 0))[0];
  if (top) out.push({ kicker: 'Najdražja prodaja meseca', value: eur(top.p ?? 0), text: `${describe(top)}, ${top.addr || top.ko}`, sub: dateShort(top.d), href: saleUrl(top) });

  // Biggest rise on a resale, against the previous sale of the same property only, and only when
  // both sales were whole properties with their own price (a 2014 half share against a 2026 whole
  // flat gave +486 %). Two years apart at least; above +300 % it is treated as a data error.
  // Looked for in the last three months: one month rarely has a clean resale.
  const from3 = new Date(Date.parse(newest) - 91 * 86400000).toISOString().slice(0, 10);
  const recent3 = [...salesOf(y), ...(Number(newest.slice(5, 7)) <= 3 ? salesOf(y - 1) : [])].filter((s) => s.d > from3 && s.d <= newest);
  const whole = (x: Sale) => rankable(x) && x.parts.length === 1;
  let best: { s: Sale; pct: number; year: string } | null = null;
  for (const s of recent3) {
    if (!whole(s)) continue;
    const prevRef = earlier(s).at(-1);
    if (!prevRef || days(prevRef[0], s.d) < 730) continue;
    const prev = findSale(Number(prevRef[0].slice(0, 4)), prevRef[1]);
    if (!prev || !whole(prev) || !prev.p) continue;
    const pct = (s.p! - prev.p) / prev.p;
    if (pct > 0 && pct <= 3 && (!best || pct > best.pct)) best = { s, pct, year: prev.d.slice(0, 4) };
  }
  if (best) out.push({
    kicker: 'Največja podražitev ob ponovni prodaji (3 meseci)',
    value: `+${Math.round(best.pct * 100)}\u00a0%`,
    text: `${describe(best.s)}, ${best.s.addr || best.s.ko}: prodano za ${eur(best.s.p ?? 0)}`,
    sub: `${dateShort(best.s.d)}, prejšnja prodaja leta ${best.year}`,
    href: saleUrl(best.s),
  });

  const st = stats();
  const nat = st.national;
  if (nat.med) {
    const ch = nat.prevMed ? Math.round(((nat.med - nat.prevMed) / nat.prevMed) * 1000) / 10 : null;
    out.push({
      kicker: 'Tipična cena stanovanja',
      value: eurM2(nat.med),
      text: ch === null ? 'mediana zadnjih 12 mesecev v Sloveniji' : `${ch > 0 ? '+' : ''}${String(ch).replace('.', ',')}\u00a0% v enem letu`,
      sub: 'Slovenija, zadnjih 12 mesecev',
      href: '/statistika',
    });
  }
  const topOb = st.places.filter((p) => p.n >= 30)[0];
  if (topOb) out.push({ kicker: 'Najdražja občina', value: topOb.name, text: `tipično ${eurM2(topOb.med)} za stanovanje`, sub: 'zadnjih 12 mesecev, vse občine na lestvici', href: '/lestvice#obcine' });
  return out;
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
    newestListed: recent[0]?.d ?? meta.newest_contract,
    callouts: buildCallouts(),
    highlights: buildHighlights(meta.newest_contract),
  };
}
