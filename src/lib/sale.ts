// One sale: lookup by contract year and GURS ID, plus the labels from GURS's code lists
// (ETN šifranti: 88 Tržnost posla, 24 Vrsta kupoprodajnega posla, 3 Vrsta zemljišča).
import type { Sale } from '@/lib/etn';
import { salesOf } from '@/lib/area';

export const MARKET_STATUS: Record<string, string> = {
  '1': 'tržen posel',
  '2': 'tržen posel z neustreznimi podatki',
  '3': 'drug (netržen) posel',
  '4': 'neopredeljen posel',
  '5': 'posel v preverjanju pri GURS',
};
export const SALE_KIND: Record<string, string> = {
  '1': 'prodaja na prostem trgu',
  '2': 'prostovoljna javna dražba ali javna prodaja',
  '3': 'javna dražba v izvršilnem ali stečajnem postopku',
  '4': 'prodaja družinskim članom ali med povezanimi osebami',
  '5': 'finančni najem (lizing)',
  '6': 'ustanovitev ali prenos stavbne pravice',
  '7': 'prodaja namesto razlastitve',
  '8': 'razlastitev',
};
export const LAND_KIND: Record<string, string> = {
  '1': 'stavbno zemljišče z gradbenim dovoljenjem',
  '2': 'komunalno opremljeno stavbno zemljišče',
  '3': 'zemljišče za gradnjo, delno ali neopremljeno',
  '4': 'zemljišče za prometno ali energetsko infrastrukturo',
  '5': 'zemljišče pod stavbo ali stavbi pripadajoče (dvorišče, vrt)',
  '6': 'cesta ali parkirišče',
  '7': 'kmetijsko zemljišče (njiva, travnik, pašnik)',
  '8': 'kmetijsko zemljišče s trajnim nasadom',
  '9': 'gozd',
  '10': 'neplodno ali vodno zemljišče',
};

const byId = new Map<number, Map<number, Sale>>();
export function findSale(year: number, id: number): Sale | null {
  let m = byId.get(year);
  if (!m) {
    m = new Map(salesOf(year).map((s) => [s.id, s]));
    byId.set(year, m);
  }
  return m.get(id) ?? null;
}

export const saleUrl = (s: Sale) => `/prodaja/${s.d.slice(0, 4)}/${s.id}`;

/** Why a sale has no €/m², in words. */
export function noM2Reason(s: Sale): string {
  if (s.t === 'hisa') return 'Pri hišah cene na m² ne računamo, ker cena vključuje tudi zemljišče.';
  if (s.t !== 'stanovanje') return 'Ceno na m² računamo samo za stanovanja.';
  if (!s.m) return 'Posel ni tržen, zato cena ni primerljiva.';
  if (s.st === '2') return 'GURS je posel označil kot tržen z neustreznimi podatki.';
  if (s.pkg) return 'Cena velja za več delov skupaj (na primer stanovanje z garažo).';
  const apt = s.parts.find((p) => p.t === 'stanovanje');
  if (apt && apt.sh && apt.sh !== '1' && apt.sh !== '1/1') return 'Prodan je bil le delež stanovanja.';
  return 'Ta prodaja ne izpolnjuje pogojev za primerljivo ceno na m².';
}

/** Earlier sales of the same property (before this one), oldest first. */
export const earlier = (s: Sale) => (s.h ?? []).filter(([d, id]) => d < s.d || (d === s.d && id < s.id));

/** "Prej prodano 2× (2011, 2017)" or null. */
export function earlierLabel(s: Sale): string | null {
  const e = earlier(s);
  if (!e.length) return null;
  return `prej prodano ${e.length}× (${e.map(([d]) => d.slice(0, 4)).join(', ')})`;
}

/**
 * A price that cannot be this property's own (below 150 or above 20.000 €/m² of its floor area):
 * labelled, never removed (ETN rules). Only for contracts with this one property.
 */
export function oddPrice(price: number | null, area: number | null | undefined, parts: number): boolean {
  if (!price || !area || parts !== 1) return false;
  const v = price / area;
  return v < 150 || v > 20000;
}
export const mainArea = (s: Sale) => s.parts[0]?.a ?? null;
