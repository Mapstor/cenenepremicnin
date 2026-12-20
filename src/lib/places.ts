// Street and neighbourhood (cadastral community) pages. All numbers come from the sales GURS recorded
// in the Evidenca trga nepremičnin (src/data/addr and src/data/etn, see scripts/etn/README.md).
// Server-only.
import fs from 'fs';
import path from 'path';
import { AddrSale, streetIndex, streetSales } from '@/lib/address';
import { Sale, loadMeta } from '@/lib/etn';
import { obcinaSlug } from '@/lib/fmt';
import { Area, municipalities, salesOf, years } from '@/lib/area';
import { stats } from '@/lib/rankings';

/** Pilot: the streets with the most recorded building sales get their own page (decided 20 Dec 2026). */
export const STREET_PAGES = 300;
/** A median is shown only from at least this many comparable apartment sales. */
export const MIN_MEDIAN_N = 10;

export const TYPE_NAMES = ['stanovanje', 'hiša', 'poslovni prostor', 'kmetijski objekt', 'garaža', 'parkirno mesto', 'pomožni prostor', 'drug prostor'];

const slugify = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export interface StreetPage { key: string; name: string; town: string; ob: string; obSlug: string; slug: string; n: number; url: string }

let pages: StreetPage[] | null = null;
/** Streets with their own page, biggest first. */
export function streetPages(): StreetPage[] {
  if (pages) return pages;
  const obs = new Set(municipalities().map((m) => m.name));
  const taken = new Set<string>();
  pages = [];
  for (const [key, name, town, ob, n] of streetIndex()) {
    if (pages.length >= STREET_PAGES) break;
    if (!obs.has(ob) || n < MIN_MEDIAN_N) continue;
    const obSlug = obcinaSlug(ob);
    let slug = slugify(name);
    if (!slug || slug === 'predel' || taken.has(`${obSlug}/${slug}`)) slug = `${slug}-${slugify(town)}`;
    if (taken.has(`${obSlug}/${slug}`)) continue;
    taken.add(`${obSlug}/${slug}`);
    pages.push({ key, name, town, ob, obSlug, slug, n, url: `/statistika/${obSlug}/${slug}` });
  }
  return pages;
}

export const streetPageByKey = (key: string) => streetPages().find((p) => p.key === key);

/** Median of a list, rounded to whole euros. */
export function median(vals: number[]): number {
  const v = [...vals].sort((a, b) => a - b);
  const mid = v.length >> 1;
  return Math.round(v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2);
}

/**
 * Years whose apartment prices can be compared at all: the national yearly median exists (at least
 * MIN_YEAR_N comparable sales). In 2020–2022 GURS marked most sales as status 2, so a local median
 * for those years rests on a small, skewed remainder and is not shown.
 */
let good: Set<number> | null = null;
function goodYears(): Set<number> {
  if (!good) good = new Set(stats().years.filter((r) => r.medAll !== null).map((r) => r.y));
  return good;
}
/** A yearly median for a street or neighbourhood: at least 10 comparable sales, in a comparable year. */
export const yearMedian = (y: number, v: number[]) => (goodYears().has(y) && v.length >= MIN_MEDIAN_N ? median(v) : null);

const back = (iso: string, years: number) => `${Number(iso.slice(0, 4)) - years}${iso.slice(4)}`;

export interface PlaceMedian { value: number; n: number; price: number; area: number; from: string; to: string; months: 12 | 36 }

/**
 * Typical apartment price from market sales of whole apartments with their own price (the same rule as
 * on municipality pages): the last 12 months, or the last 3 years when 12 months have too few sales.
 */
export function apartmentMedian(rows: { d: string; eurm2: number; p: number; a: number }[]): PlaceMedian | null {
  const to = loadMeta().newest_contract;
  for (const months of [12, 36] as const) {
    const from = back(to, months / 12);
    const pick = rows.filter((r) => r.d > from && r.d <= to);
    if (pick.length >= MIN_MEDIAN_N) {
      return { value: median(pick.map((r) => r.eurm2)), n: pick.length, price: median(pick.map((r) => r.p)), area: median(pick.map((r) => r.a)), from, to, months };
    }
  }
  return null;
}

export interface StreetStats {
  page: StreetPage;
  bb: [number, number, number, number];
  sales: AddrSale[]; // newest first
  first: string;
  last: string;
  apartments: number;
  houses: number;
  median: PlaceMedian | null;
  years: { y: number; n: number; med: number | null }[];
  others: StreetPage[]; // other streets with a page in the same municipality
}

const aptRow = (r: AddrSale) => (r[4] === 1 && r[5] === 0 && r[8] && r[3] && r[6] ? { d: r[2], eurm2: r[8], p: r[3], a: r[6] } : null);

export function streetStats(page: StreetPage): StreetStats | null {
  const st = streetSales(page.key);
  if (!st || !st.sales.length) return null;
  const sales = st.sales;
  const apt = sales.map(aptRow).filter((x): x is NonNullable<typeof x> => !!x);
  const byYear = new Map<number, { n: number; v: number[] }>();
  for (const r of sales) {
    const y = byYear.get(r[0]) ?? { n: 0, v: [] };
    y.n++;
    const a = aptRow(r);
    if (a) y.v.push(a.eurm2);
    byYear.set(r[0], y);
  }
  const ys = years();
  return {
    page,
    bb: st.bb,
    sales,
    first: sales[sales.length - 1][2],
    last: sales[0][2],
    apartments: sales.filter((r) => r[5] === 0).length,
    houses: sales.filter((r) => r[5] === 1).length,
    median: apartmentMedian(apt),
    years: ys.map((y) => {
      const e = byYear.get(y);
      return { y, n: e?.n ?? 0, med: e ? yearMedian(y, e.v) : null };
    }),
    others: streetPages().filter((p) => p.ob === page.ob && p.key !== page.key),
  };
}

// ---- Neighbourhoods: cadastral communities (katastrske občine) inside a municipality ----

/** A neighbourhood gets a page with at least this many market sales of apartments and houses since 2007. */
export const KO_MIN_SALES = 100;

export interface KoPage { key: string; ko: string; ob: string; obSlug: string; slug: string; url: string; n: number }
export interface KoRow { d: string; eurm2: number | null; p: number | null; a: number | null; t: string; id: number; y: number; sale: Sale }

/** GURS writes some names in title case: "Brinje Ii", "Trnovsko Predmestje" → "Brinje II", "Trnovsko predmestje". */
function koName(n: string): string {
  return n
    .split(' ')
    .map((w, i) => (/^(i{1,3}|iv|vi{0,3})$/i.test(w) && i > 0 ? w.toUpperCase() : i > 0 && /^(Predmestje|Vrata|Vas|Breg|Del|Polje|Gora)$/.test(w) ? w.toLowerCase() : w))
    .join(' ');
}

let koRows: Map<string, KoRow[]> | null = null;
let koNames: Map<string, string> | null = null;
/**
 * Market apartment and house sales per "municipality|cadastral community code", newest first. The code,
 * not the name: GURS writes some names two ways ("Maribor-Grad", "Maribor Grad").
 */
function koData(): Map<string, KoRow[]> {
  if (koRows) return koRows;
  koRows = new Map();
  const names = new Map<string, Map<string, number>>();
  for (const y of years()) {
    for (const s of salesOf(y)) {
      if (!s.m || !s.ko || (s.t !== 'stanovanje' && s.t !== 'hisa')) continue;
      const k = `${s.ob}|${s.parts[0]?.kos || s.ko}`;
      const list = koRows.get(k) ?? [];
      list.push({ d: s.d, eurm2: s.t === 'stanovanje' ? s.eurm2 : null, p: s.p, a: s.parts[0]?.a ?? null, t: s.t, id: s.id, y, sale: s });
      koRows.set(k, list);
      const nm = names.get(k) ?? new Map<string, number>();
      nm.set(s.ko, (nm.get(s.ko) ?? 0) + 1);
      names.set(k, nm);
    }
  }
  koNames = new Map([...names].map(([k, nm]) => [k, koName([...nm].sort((a, b) => b[1] - a[1])[0][0])]));
  for (const list of koRows.values()) list.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.id - a.id));
  return koRows;
}

let koList: KoPage[] | null = null;
/**
 * Neighbourhood pages: from src/data/places/ko.json (scripts/etn/build_places.py), so a sale page can
 * link to its neighbourhood without loading every sale. Municipalities with at least two neighbourhoods
 * of KO_MIN_SALES market sales of apartments and houses since 2007.
 */
export function koPages(): KoPage[] {
  if (koList) return koList;
  const rows = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src/data/places/ko.json'), 'utf8')) as [string, string, string, number][];
  koList = rows.map(([ob, kos, ko, n]) => {
    const obSlug = obcinaSlug(ob);
    return { key: `${ob}|${kos}`, ko, ob, obSlug, slug: slugify(ko), url: `/statistika/${obSlug}/predel/${slugify(ko)}`, n };
  });
  return koList;
}

export function koRowsOf(page: KoPage): KoRow[] {
  return koData().get(page.key) ?? [];
}

export interface KoRank { page: KoPage; median: PlaceMedian | null }
/** Neighbourhoods of a municipality with their typical apartment price, most expensive first. */
export function koRanking(area: Area): KoRank[] {
  return koPages()
    .filter((p) => p.ob === area.name)
    .map((page) => {
      const apt = koRowsOf(page).filter((r) => r.t === 'stanovanje' && r.eurm2 && r.p && r.a).map((r) => ({ d: r.d, eurm2: r.eurm2!, p: r.p!, a: r.a! }));
      return { page, median: apartmentMedian(apt) };
    })
    .sort((a, b) => (b.median?.value ?? 0) - (a.median?.value ?? 0));
}

export interface KoStats {
  page: KoPage;
  median: PlaceMedian | null;
  houses: PlaceMedian | null;
  years: { y: number; n: number; med: number | null }[];
  apartments: Sale[];
  houseSales: Sale[];
  others: KoRank[];
}

/** One neighbourhood: typical prices, prices by year, latest sales, the other neighbourhoods. */
export function koStats(page: KoPage, area: Area): KoStats {
  const rows = koRowsOf(page);
  const apt = rows.filter((r) => r.t === 'stanovanje' && r.eurm2 && r.p && r.a).map((r) => ({ d: r.d, eurm2: r.eurm2!, p: r.p!, a: r.a! }));
  const byYear = new Map<number, { n: number; v: number[] }>();
  for (const r of rows) {
    const e = byYear.get(r.y) ?? { n: 0, v: [] };
    e.n++;
    if (r.t === 'stanovanje' && r.eurm2) e.v.push(r.eurm2);
    byYear.set(r.y, e);
  }
  const first = Math.min(...rows.map((r) => r.y));
  return {
    page,
    median: apartmentMedian(apt),
    houses: null,
    years: years().filter((y) => y >= first).map((y) => {
      const e = byYear.get(y);
      return { y, n: e?.n ?? 0, med: e ? yearMedian(y, e.v) : null };
    }),
    apartments: rows.filter((r) => r.t === 'stanovanje' && r.eurm2 && r.sale.p).slice(0, 15).map((r) => r.sale),
    houseSales: rows.filter((r) => r.t === 'hisa' && r.sale.p && !r.sale.pkg).slice(0, 10).map((r) => r.sale),
    others: koRanking(area).filter((k) => k.page.key !== page.key),
  };
}

// ---- Extra numbers for municipality pages ----

export interface SizeRow { label: string; n: number; eurm2: number; price: number }
export interface AreaExtras {
  m6: { value: number; n: number } | null;
  sizes: SizeRow[];
  near: { area: Area; value: number; km: number }[];
}

const SIZES: [string, number, number][] = [['do 40 m²', 0, 40], ['40–60 m²', 40, 60], ['60–80 m²', 60, 80], ['80–100 m²', 80, 100], ['nad 100 m²', 100, 1e9]];

/** Apartment market sales of the last `months` months in an area (whole, own price, valid €/m²). */
function aptRecent(area: Area, months: number): Sale[] {
  const to = loadMeta().newest_contract;
  const t = new Date(`${to}T00:00:00Z`);
  t.setUTCMonth(t.getUTCMonth() - months);
  const from = t.toISOString().slice(0, 10);
  const y0 = Number(to.slice(0, 4));
  const out: Sale[] = [];
  for (const y of [y0, y0 - 1]) {
    if (!years().includes(y)) continue;
    for (const s of salesOf(y)) {
      if (s.m && s.t === 'stanovanje' && s.eurm2 && s.p && s.d > from && s.d <= to && (area.kind === 'ob' ? s.ob === area.name : s.reg === area.name)) out.push(s);
    }
  }
  return out;
}

const medCache = new Map<string, number | null>();
function median12(area: Area): number | null {
  if (!medCache.has(area.name)) {
    const v = aptRecent(area, 12).map((s) => s.eurm2!);
    medCache.set(area.name, v.length >= MIN_MEDIAN_N ? median(v) : null);
  }
  return medCache.get(area.name)!;
}

export function areaExtras(area: Area): AreaExtras {
  const apt = aptRecent(area, 12);
  const last6 = aptRecent(area, 6);
  const sizes = SIZES.map(([label, lo, hi]) => {
    const g = apt.filter((s) => (s.parts[0]?.a ?? 0) > lo && (s.parts[0]?.a ?? 0) <= hi);
    return { label, n: g.length, eurm2: g.length ? median(g.map((s) => s.eurm2!)) : 0, price: g.length ? median(g.map((s) => s.p!)) : 0 };
  }).filter((r) => r.n >= 5);
  const c = (a: Area) => [(a.bb[0] + a.bb[2]) / 2, (a.bb[1] + a.bb[3]) / 2];
  const [x0, y0] = c(area);
  const km = (a: Area) => { const [x, y] = c(a); return Math.hypot((x - x0) * 77.5, (y - y0) * 111.2); };
  const near = area.kind === 'ob'
    ? municipalities().filter((m) => m.name !== area.name).map((m) => ({ area: m, km: km(m) })).sort((a, b) => a.km - b.km).slice(0, 12)
        .map((x) => ({ ...x, value: median12(x.area) })).filter((x): x is { area: Area; km: number; value: number } => x.value !== null).slice(0, 6)
    : [];
  return { m6: last6.length >= MIN_MEDIAN_N ? { value: median(last6.map((s) => s.eurm2!)), n: last6.length } : null, sizes, near };
}

// ---- Links from a sale page ----

const foldKey = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** The street page and neighbourhood page a sale belongs to, when they exist. */
export function placeLinks(s: Sale): { street: StreetPage | null; ko: KoPage | null } {
  let street: StreetPage | null = null;
  if (s.addr) {
    const line = s.addr.includes(', ') ? s.addr.slice(0, s.addr.lastIndexOf(', ')) : s.addr;
    const name = line.replace(/\s+\d+[a-zA-Z]?$/, '').trim();
    const base = `${foldKey(name)}|${foldKey(s.ob)}`;
    const keys = [base, ...[' ulica', ' cesta', ' pot', ' trg', ' ul.'].map((x) => `${foldKey(name)}${x}|${foldKey(s.ob)}`)];
    street = streetPages().find((p) => keys.includes(p.key)) ?? null;
  }
  const kos = s.parts[0]?.kos;
  const ko = kos ? koPages().find((p) => p.key === `${s.ob}|${kos}`) ?? null : null;
  return { street, ko };
}
