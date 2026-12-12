// View model for the homepage (look B, picked 11 Dec 2026). Computed at build time.
import {
  REGION_ORDER, Sale, isNewBuild, isResidential, loadMeta, loadRecent, toSvg,
} from '@/lib/etn';

export interface Pin { id: number; x: number; y: number; newest: boolean; delay: number }

export interface HomeData {
  hero: Sale;
  heroXY: [number, number] | null;
  pins: Pin[];
  pinsFrom: string;
  pinsTo: string;
  regions: { name: string; sales: Sale[] }[];
  latest: Sale[];
  newBuilds: Sale[];
  years: number[];
  exportDate: string;
  newestContract: string;
  totalSales: number;
}

const PIN_COUNT = 40;

export function getHomeData(): HomeData {
  const meta = loadMeta();
  const newestYear = Number(meta.newest_contract.slice(0, 4));
  const recent = loadRecent([newestYear, newestYear - 1]);
  // Default list: market sales of apartments and houses with a price.
  const homes = recent.filter((s) => s.m && isResidential(s) && s.p && s.p > 0);

  const hero = homes[0];
  const located = homes.filter((s) => s.ll).slice(0, PIN_COUNT);
  const ordered = [...located].reverse(); // oldest first, so the newest lands last
  const step = 2.4 / Math.max(1, ordered.length - 1);
  const pins: Pin[] = ordered.map((s, i) => {
    const [x, y] = toSvg(s.ll as [number, number]);
    return { id: s.id, x, y, newest: s.id === located[0]?.id, delay: Math.round((0.3 + i * step) * 100) / 100 };
  });

  const regions = REGION_ORDER.map((name) => ({
    name,
    sales: homes.filter((s) => s.reg === name).slice(0, 3),
  }));

  return {
    hero,
    heroXY: located[0]?.ll ? toSvg(located[0].ll) : null,
    pins,
    pinsFrom: located[located.length - 1]?.d ?? hero.d,
    pinsTo: located[0]?.d ?? hero.d,
    regions,
    latest: homes.slice(0, 12),
    newBuilds: homes.filter(isNewBuild).slice(0, 5),
    years: Array.from({ length: newestYear - 2006 }, (_, i) => 2007 + i),
    exportDate: meta.export_date,
    newestContract: meta.newest_contract,
    totalSales: meta.sales,
  };
}
