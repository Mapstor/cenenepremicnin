// Share image, look G. Numbers come from the current GURS export.
import fs from 'fs';
import path from 'path';
import { ImageResponse } from 'next/og';
import meta from '@/data/etn/meta.json';

export const alt = 'Cene Nepremičnin: zemljevid vseh prodaj nepremičnin v Sloveniji od leta 2007';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const grp = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const date = (iso: string) => iso.split('-').reverse().map((x) => String(Number(x))).join('.\u00a0');

// A fixed scatter of dots, apartments blue and houses orange.
const DOTS = Array.from({ length: 140 }, (_, i) => {
  const a = (i * 137.508 * Math.PI) / 180, r = 14 * Math.sqrt(i);
  return { x: 900 + r * Math.cos(a) * 1.6, y: 315 + r * Math.sin(a), c: i % 3 ? '#203a8f' : '#e0502a' };
});

const FONT_DIR = path.join(process.cwd(), 'node_modules/@fontsource/schibsted-grotesk/files');
const font = (sub: string, w: 400 | 800) => ({
  name: sub === 'latin' ? 'SG' : 'SGX', weight: w, style: 'normal' as const,
  data: fs.readFileSync(path.join(FONT_DIR, `schibsted-grotesk-${sub}-${w}-normal.woff`)),
});

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#eef0f3', position: 'relative', fontFamily: 'SG, SGX' }}>
        {DOTS.map((d, i) => (
          <div key={i} style={{ position: 'absolute', left: d.x, top: d.y, width: 9, height: 9, borderRadius: 9, background: d.c }} />
        ))}
        <div style={{ display: 'flex', flexDirection: 'column', margin: 56, padding: '44px 48px', width: 620, background: '#fff', border: '2px solid #d3d8e0' }}>
          <div style={{ fontSize: 30, fontWeight: 800, color: '#1b2130' }}>Cene Nepremičnin</div>
          <div style={{ fontSize: 58, fontWeight: 800, lineHeight: 1.05, color: '#1b2130', marginTop: 24 }}>
            Vse prodaje nepremičnin v Sloveniji od leta 2007
          </div>
          <div style={{ fontSize: 28, color: '#4a5263', marginTop: 28 }}>
            {`${grp(meta.sales)} prodaj · podatki GURS z dne ${date(meta.export_date)}`}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [font('latin', 400), font('latin-ext', 400), font('latin', 800), font('latin-ext', 800)] },
  );
}
