// Address search for the map: ?q=<text> lists matching streets; ?k=<street key> returns the street
// with all its recorded sales of buildings (scripts/etn/build_addr.py).
import { NextResponse } from 'next/server';
import { searchStreets, streetSales } from '@/lib/address';

const CACHE = { 'Cache-Control': 'public, max-age=3600, s-maxage=604800' };

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get('q') ?? '').slice(0, 80);
  const k = (url.searchParams.get('k') ?? '').slice(0, 160);
  try {
    if (k) {
      const st = streetSales(k);
      if (!st) return NextResponse.json(null, { status: 404 });
      return NextResponse.json({ ...st, sales: st.sales.slice(0, 600) }, { headers: CACHE });
    }
    return NextResponse.json(searchStreets(q), { headers: CACHE });
  } catch {
    return NextResponse.json(null, { status: 500 });
  }
}
