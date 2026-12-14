// Build-time numbers for /statistika and the rankings (/lestvice/...), from the ETN sales files.
// One pass over every sale, cached per build worker. Rules (CLAUDE.md, ETN filtering rules):
// counts = market sales; €/m² = apartments with a comparable price (sale.eurm2 set by build_etn.py).
import { Sale, loadMeta } from '@/lib/etn';
import { REGIONS, latestSales, municipalities, salesOf, years } from '@/lib/area';
import { mainArea, oddPrice } from '@/lib/sale';

/** Below this many comparable sales a year's median is not shown. */
export const MIN_YEAR_N = 1000;
/** A municipality enters the price ranking with at least this many sales in 12 months. */
export const MIN_RANK_N = 30;

export interface YearRow {
  y: number;
  apartments: number; // market apartment sales
  houses: number; // market house sales
  newApartments: number; // GURS marks the apartment as new construction
  newHouses: number;
  medAll: number | null; // median €/m², apartments
  nAll: number;
  medNew: number | null;
  nNew: number;
  medUsed: number | null;
  nUsed: number;
}
export interface PlaceMedian { name: string; region: string; slug: string; med: number; n: number; newApt: number; sales: number }

const median = (v: number[]) => {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
};

/**
 * Rankable price: market sale (GURS has judged market status, from 2015 on), whole apartment or
 * house with its own price, and a price that fits the floor area. GURS first judged market status
 * in 2015; before that many prices are typed in wrong (19 million € for an 85 m² flat), so older
 * sales are not ranked.
 */
export function rankable(s: Sale): boolean {
  if (!s.m || !s.p || s.pkg || s.st === '4') return false;
  if (s.t !== 'stanovanje' && s.t !== 'hisa') return false;
  const lead = s.parts[0];
  if (!lead?.a || (lead.sh && lead.sh !== '1' && lead.sh !== '1/1')) return false;
  if (oddPrice(s.p, mainArea(s), 1)) return false;
  return s.t === 'stanovanje' || lead.a <= 1500; // a "house" of thousands of m² is a commercial complex
}

interface Stats {
  years: YearRow[];
  top: Sale[]; // rankable, most expensive first
  topNew: Sale[]; // newest new-build sales
  places: PlaceMedian[]; // last 12 months, n >= 10
  regions: PlaceMedian[];
  national: { med: number; n: number; from: string; to: string; prevMed: number | null; prevN: number };
  newPlaces: { name: string; slug: string; region: string; n: number; share: number }[]; // last full year
  window: { from: string; to: string };
}

let cached: Stats | null = null;
export function stats(): Stats {
  if (cached) return cached;
  const to = loadMeta().newest_contract;
  const yTo = Number(to.slice(0, 4));
  const from = `${yTo - 1}${to.slice(4)}`;
  const from2 = `${yTo - 2}${to.slice(4)}`;
  const obInfo = new Map(municipalities().map((m) => [m.name, m]));

  const rows: YearRow[] = [];
  const top: Sale[] = [];
  const byOb = new Map<string, { v: number[]; newApt: number; apt: number }>();
  const byReg = new Map<string, { v: number[]; newApt: number; apt: number }>();
  const newByOb = new Map<string, { newApt: number; apt: number }>(); // last full year
  const nat: number[] = [];
  const natPrev: number[] = [];

  for (const y of years()) {
    const all: number[] = [], nw: number[] = [], used: number[] = [];
    const row: YearRow = { y, apartments: 0, houses: 0, newApartments: 0, newHouses: 0, medAll: null, nAll: 0, medNew: null, nNew: 0, medUsed: null, nUsed: 0 };
    for (const s of salesOf(y)) {
      if (!s.m) continue;
      const isNew = Boolean(s.parts[0]?.new);
      if (s.t === 'stanovanje') {
        row.apartments++;
        if (isNew) row.newApartments++;
        if (y === yTo - 1) {
          let e = newByOb.get(s.ob);
          if (!e) { e = { newApt: 0, apt: 0 }; newByOb.set(s.ob, e); }
          e.apt++;
          if (isNew) e.newApt++;
        }
        if (s.eurm2) { all.push(s.eurm2); (isNew ? nw : used).push(s.eurm2); }
        if (s.d > from && s.d <= to) {
          for (const [map, key] of [[byOb, s.ob], [byReg, s.reg]] as const) {
            let e = map.get(key);
            if (!e) { e = { v: [], newApt: 0, apt: 0 }; map.set(key, e); }
            e.apt++;
            if (isNew) e.newApt++;
            if (s.eurm2) e.v.push(s.eurm2);
          }
          if (s.eurm2) nat.push(s.eurm2);
        } else if (s.d > from2 && s.d <= from && s.eurm2) natPrev.push(s.eurm2);
      } else if (s.t === 'hisa') {
        row.houses++;
        if (isNew) row.newHouses++;
      }
      if (rankable(s)) top.push(s);
    }
    row.nAll = all.length; row.nNew = nw.length; row.nUsed = used.length;
    row.medAll = all.length >= MIN_YEAR_N ? median(all) : null;
    row.medNew = nw.length >= 30 ? median(nw) : null;
    row.medUsed = used.length >= MIN_YEAR_N ? median(used) : null;
    rows.push(row);
    top.sort((a, b) => (b.p ?? 0) - (a.p ?? 0));
    top.length = Math.min(top.length, 300);
  }

  const toPlace = (name: string, region: string, slug: string, e: { v: number[]; newApt: number; apt: number }): PlaceMedian =>
    ({ name, region, slug, med: median(e.v) ?? 0, n: e.v.length, newApt: e.newApt, sales: e.apt });
  const places = [...byOb].filter(([, e]) => e.v.length >= 10).map(([name, e]) => {
    const m = obInfo.get(name);
    return toPlace(name, m?.region ?? '', m?.slug ?? '', e);
  }).sort((a, b) => b.med - a.med);
  const regions = REGIONS.filter((r) => byReg.has(r)).map((r) => toPlace(r, r, '', byReg.get(r)!)).sort((a, b) => b.med - a.med);
  const newPlaces = [...newByOb].filter(([, e]) => e.newApt >= 10).map(([name, e]) => {
    const m = obInfo.get(name);
    return { name, slug: m?.slug ?? '', region: m?.region ?? '', n: e.newApt, share: e.newApt / e.apt };
  }).sort((a, b) => b.n - a.n);

  cached = {
    years: rows,
    top,
    topNew: latestSales((x) => x.m && (x.t === 'stanovanje' || x.t === 'hisa') && !!x.p && Boolean(x.parts[0]?.new), 15),
    places,
    regions,
    national: { med: median(nat) ?? 0, n: nat.length, from, to, prevMed: natPrev.length >= MIN_YEAR_N ? median(natPrev) : null, prevN: natPrev.length },
    newPlaces,
    window: { from, to },
  };
  return cached;
}

/** The most expensive rankable sale of each year (from 2015, when GURS began judging market status). */
export function topPerYear(kind: 'stanovanje' | 'hisa'): Sale[] {
  const out: Sale[] = [];
  for (const y of years()) {
    if (y < 2015) continue;
    let best: Sale | null = null;
    for (const s of salesOf(y)) if (s.t === kind && rankable(s) && (!best || (s.p ?? 0) > (best.p ?? 0))) best = s;
    if (best) out.push(best);
  }
  return out.reverse();
}
