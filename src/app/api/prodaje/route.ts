// Short descriptions of up to 12 sales of one contract year, for the map popups.
import { NextResponse } from 'next/server';
import { describe } from '@/lib/etn';
import { findSale, mainArea, oddPrice } from '@/lib/sale';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const year = Number(url.searchParams.get('leto'));
  const ids = (url.searchParams.get('ids') ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 12);
  if (!(year >= 2007 && year <= 2100) || !ids.length) return NextResponse.json([], { status: 400 });
  let out: { id: number; addr: string; desc: string; prev: [string, number | null, number, boolean][] }[] = [];
  try {
    out = ids.map((id) => findSale(year, id)).filter((x) => x !== null)
      .map((x) => ({
        id: x.id, addr: x.addr || x.ko || x.ob, desc: describe(x),
        prev: (x.h ?? []).filter(([d, id]) => d < x.d || (d === x.d && id < x.id)).map(([d, , p, , n]) => [d, p, n, oddPrice(p, mainArea(x), n)] as [string, number | null, number, boolean]),
      }));
  } catch {
    return NextResponse.json([], { status: 404 });
  }
  return NextResponse.json(out, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=604800' } });
}
