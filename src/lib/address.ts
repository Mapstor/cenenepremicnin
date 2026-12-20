// Address search: streets and settlements with recorded sales of buildings, from
// src/data/addr (scripts/etn/build_addr.py). Server-only.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const DIR = path.join(process.cwd(), 'src', 'data', 'addr');
const SHARDS = 32;

type BBox = [number, number, number, number];
export type IndexRow = [string, string, string, string, number, BBox]; // key, street, town, municipality, sales, bbox
/** year, id, date, price, market, type, area, house no., €/m², new, package, lat, lon, earlier sales, settlement */
export type AddrSale = [number, number, string, number | null, 0 | 1, number, number | null, string, number | null, 0 | 1, 0 | 1, number, number, number, string];

export interface StreetHit { k: string; name: string; town: string; ob: string; n: number; bb: BBox }

const fold = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

let index: IndexRow[] | null = null;
let folded: string[] = [];
function loadIndex() {
  if (!index) {
    index = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, 'index.json.gz'))).toString('utf8')) as IndexRow[];
    folded = index.map((r) => `${fold(r[1])} ${fold(r[2])} ${fold(r[3])}`);
  }
  return index;
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(s: string): number {
  let c = 0xffffffff;
  for (const b of Buffer.from(s, 'utf8')) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const shards = new Map<number, Record<string, AddrSale[]>>();
function loadShard(i: number) {
  let s = shards.get(i);
  if (!s) {
    s = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, `s${String(i).padStart(2, '0')}.json.gz`))).toString('utf8')) as Record<string, AddrSale[]>;
    shards.set(i, s);
  }
  return s;
}

/** Splits "Prušnikova ulica 3, Maribor" into street words, house number and place words. */
export function parseQuery(q: string): { words: string[]; hn: string } {
  const tokens = fold(q).replace(/[,/]/g, ' ').replace(/(\d)\s+([a-z])\b/g, '$1$2').split(' ').filter(Boolean);
  // The last number is the house number; a number before it belongs to the street ("Cesta 1. maja 5").
  let at = -1;
  tokens.forEach((t, i) => { if (/^\d+[a-z]?$/.test(t)) at = i; });
  const hn = at >= 0 && tokens.some((t, i) => i !== at && /[a-z]{2}/.test(t)) ? tokens[at] : '';
  const words = tokens.filter((t, i) => !(hn && i === at)).map((t) => t.replace(/\.$/, '')).filter(Boolean);
  return { words, hn };
}

/** Best streets for the query: every word must start a word of "street town municipality". */
export function searchStreets(q: string, limit = 8): { hits: StreetHit[]; hn: string } {
  const rows = loadIndex();
  const { words, hn } = parseQuery(q);
  if (!words.length || words.join('').length < 2) return { hits: [], hn };
  const scored: [number, number][] = [];
  for (let i = 0; i < rows.length; i++) {
    const text = folded[i];
    const tokens = text.split(' ');
    let ok = true;
    let score = 0;
    for (const w of words) {
      const at = tokens.findIndex((t) => t.startsWith(w));
      if (at < 0) {
        if (w.length >= 4 && text.includes(w)) { score += 1; continue; }
        ok = false; break;
      }
      score += at === 0 ? 6 : 3;
    }
    if (!ok) continue;
    if (fold(rows[i][1]) === words.join(' ')) score += 10;
    scored.push([i, score + Math.log10(rows[i][4] + 1)]);
  }
  scored.sort((a, b) => b[1] - a[1]);
  return {
    hn,
    hits: scored.slice(0, limit).map(([i]) => {
      const r = rows[i];
      return { k: r[0], name: r[1], town: r[2], ob: r[3], n: r[4], bb: r[5] };
    }),
  };
}

/** Every street and settlement with recorded sales: [key, street, town, municipality, sales, bbox], biggest first. */
export function streetIndex(): IndexRow[] {
  return loadIndex();
}

/** One street with all its recorded sales of buildings, newest first. */
export function streetSales(key: string): (StreetHit & { sales: AddrSale[] }) | null {
  const r = loadIndex().find((x) => x[0] === key);
  if (!r) return null;
  const sales = loadShard(crc32(key) % SHARDS)[key] ?? [];
  return { k: r[0], name: r[1], town: r[2], ob: r[3], n: r[4], bb: r[5], sales };
}
