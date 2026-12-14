// Build-time access to the ETN sales data in src/data/etn (see scripts/etn/README.md).
// Server-only: reads gzipped JSON from disk while pages are generated.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import proj4 from 'proj4';
import geo from '@/data/geo/slovenia.json';

export type PartType =
  | 'stanovanje' | 'hisa' | 'poslovni' | 'kmetijski' | 'garaza' | 'parkirno' | 'pomozni' | 'drugo';

export interface SalePart {
  t: PartType;
  a: number | null; // floor area m²
  y: number | null; // year built
  new: boolean;
  sh: string | null; // share sold, e.g. "1" or "1/2"
  pr: number | null; // part price, when given separately
  rooms: number | null;
  fl: string | null;
  addr: string;
  ob: string;
  ko: string;
  kos: string;
  ll: [number, number] | null;
  pid: string | null; // GURS cadastral community / building / part number
  vat: number | null; // VAT rate %, when given
  note: string | null; // GURS remark on the property
}

export interface SaleLand {
  v: string;
  a: number | null;
  sh: string;
  ob: string;
  ko: string;
  ll: [number, number] | null;
  pid: string | null; // cadastral community / plot number
  pr: number | null; // plot price, when given separately
  note: string | null;
}

export interface Sale {
  id: number;
  d: string; // contract date YYYY-MM-DD
  p: number | null;
  t: PartType | 'zemljisce';
  m: boolean; // market sale
  st: string;
  k: string;
  ob: string;
  reg: string;
  ko: string;
  addr: string;
  ll: [number, number] | null;
  eurm2: number | null;
  pkg: boolean;
  parts: SalePart[];
  land: SaleLand[];
  /** Other sales of the same property since 2007: [date, id, price, market, parts in that contract], oldest first. */
  h: [string, number, number | null, boolean, number][];
}

export interface EtnMeta {
  source: string;
  export_date: string;
  sales: number;
  market_sales: number;
  newest_contract: string;
  by_year: Record<string, { all: number; market: number }>;
  gurs_check?: Record<string, { apartments: number; gurs_apartments: number; houses: number; gurs_houses: number }>;
}

const DIR = path.join(process.cwd(), 'src', 'data', 'etn');
const cache = new Map<string, Sale[]>();

export function loadYear(year: number | string): Sale[] {
  const key = String(year);
  const hit = cache.get(key);
  if (hit) return hit;
  const file = path.join(DIR, `sales-${key}.json.gz`);
  if (!fs.existsSync(file)) return [];
  const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')) as Sale[];
  cache.set(key, rows);
  return rows;
}

export function loadMeta(): EtnMeta {
  return JSON.parse(fs.readFileSync(path.join(DIR, 'meta.json'), 'utf8')) as EtnMeta;
}

/** Newest first, across the given contract years. */
export function loadRecent(years: number[]): Sale[] {
  return years.flatMap((y) => loadYear(y)).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.id - a.id));
}

export const isResidential = (s: Sale) => s.t === 'stanovanje' || s.t === 'hisa';

/** "New" = the main part was finished no more than a year before the sale. */
export function isNewBuild(s: Sale): boolean {
  const lead = s.parts[0];
  return Boolean(lead?.y && lead.y >= Number(s.d.slice(0, 4)) - 1);
}

// ---------- formatting (Slovenian) ----------

const NB = ' ';
// useGrouping 'always': GURS writes 3.200, while the sl-SI default leaves 4-digit numbers ungrouped.
const nf0 = new Intl.NumberFormat('sl-SI', { maximumFractionDigits: 0, useGrouping: 'always' } as Intl.NumberFormatOptions);
const nf1 = new Intl.NumberFormat('sl-SI', { maximumFractionDigits: 1, useGrouping: 'always' } as Intl.NumberFormatOptions);
const MONTHS_GEN = ['januarja', 'februarja', 'marca', 'aprila', 'maja', 'junija', 'julija', 'avgusta',
  'septembra', 'oktobra', 'novembra', 'decembra'];

export const eur = (v: number) => `${nf0.format(v)}${NB}€`;
export const area = (v: number) => `${nf1.format(v)}${NB}m²`;
export const eurM2 = (v: number) => `${nf0.format(v)}${NB}€/m²`;
export function dateShort(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d}.${NB}${m}.${NB}${y}`;
}
export function dateLong(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d}.${NB}${MONTHS_GEN[m - 1]} ${y}`;
}

const TYPE_LABEL: Record<Sale['t'], string> = {
  stanovanje: 'stanovanje', hisa: 'hiša', poslovni: 'poslovni prostor', kmetijski: 'kmetijski objekt',
  garaza: 'garaža', parkirno: 'parkirno mesto', pomozni: 'pomožni prostor', drugo: 'drug del stavbe',
  zemljisce: 'zemljišče',
};
export const typeLabel = (t: Sale['t']) => TYPE_LABEL[t];

/** Short description, e.g. "novo stanovanje 67,6 m² + garaža, ena pogodba". */
export function describe(s: Sale): string {
  const lead = s.parts[0];
  let t = typeLabel(s.t);
  if (lead && isNewBuild(s)) t = s.t === 'hisa' ? 'nova hiša' : s.t === 'stanovanje' ? 'novo stanovanje' : t;
  const out = lead?.a ? `${t} ${area(lead.a)}` : t;
  const more = extras(s);
  return more ? `${out}${more.startsWith('+') ? ' ' : ', '}${more}` : out;
}

/** How the main part was sold when not whole: "delež 1/2", or a co-ownership share of the building
 * (how new apartments are often sold before units are registered), e.g. 241/10000. */
export function shareLabel(sh: string | null): string {
  if (!sh || sh === '1') return '';
  const [num, den] = sh.split('/').map(Number);
  if (den >= 100 || (den && num / den < 0.05)) return 'kot solastniški delež stavbe';
  return `delež ${sh}`;
}

/** What else the contract holds beyond the main part, e.g. "+ garaža, ena pogodba". Empty if nothing. */
export function extras(s: Sale): string {
  const lead = s.parts[0];
  const bits: string[] = [];
  const share = shareLabel(lead?.sh ?? null);
  if (share) bits.push(share);
  const counts = new Map<string, number>();
  for (const o of s.parts.slice(1)) counts.set(typeLabel(o.t), (counts.get(typeLabel(o.t)) ?? 0) + 1);
  const others = [...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name));
  if (others.length) {
    const priced = !s.pkg && s.parts.slice(1).every((o) => o.pr);
    bits.push(`+ ${others.join(' + ')}${s.pkg ? ', ena pogodba' : priced ? ' (cene posebej)' : ''}`);
  }
  return bits.join(', ').replace(', +', ' +');
}

export const placeName = (s: Sale) => s.addr || s.ko || s.ob;

// ---------- map projection ----------

proj4.defs('EPSG:3794',
  '+proj=tmerc +lat_0=0 +lon_0=15 +k=0.9999 +x_0=500000 +y_0=-5000000 +ellps=GRS80 +units=m +no_defs');

/** WGS84 [lat, lon] -> homepage SVG coordinates (viewBox 0 0 geo.width geo.height). */
export function toSvg(ll: [number, number]): [number, number] {
  const [e, n] = proj4('EPSG:4326', 'EPSG:3794', [ll[1], ll[0]]);
  return [
    Math.round((e - geo.proj.e0) * geo.proj.k * 10) / 10,
    Math.round((geo.proj.n1 - n) * geo.proj.k * 10) / 10,
  ];
}

export const REGION_ORDER = ['Osrednjeslovenska', 'Podravska', 'Savinjska', 'Gorenjska', 'Goriška',
  'Obalno-kraška', 'Pomurska', 'Jugovzhodna Slovenija', 'Koroška', 'Posavska', 'Zasavska',
  'Primorsko-notranjska'] as const;

export function slugify(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export { geo };
