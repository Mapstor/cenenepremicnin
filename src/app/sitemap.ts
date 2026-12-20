import type { MetadataRoute } from 'next';
import { municipalities, regions } from '@/lib/area';
import { loadMeta } from '@/lib/etn';
import { koPages, streetPages } from '@/lib/places';

const BASE = 'https://www.cenenepremicnin.com';

// Data pages change when GURS publishes a new export, so that date is their last change.
export default function sitemap(): MetadataRoute.Sitemap {
  const data = new Date(loadMeta().export_date);
  const info = new Date('2026-12-13');
  return [
    { url: `${BASE}/`, lastModified: data },
    ...['statistika', 'lestvice', 'lestvice/najdrazje-nepremicnine', 'lestvice/novogradnje'].map((p) => ({ url: `${BASE}/${p}`, lastModified: data })),
    ...regions().map((r) => ({ url: `${BASE}/regije/${r.slug}`, lastModified: data })),
    ...municipalities().map((m) => ({ url: `${BASE}/statistika/${encodeURI(m.slug)}`, lastModified: data })),
    ...koPages().map((p) => ({ url: `${BASE}${encodeURI(p.url)}`, lastModified: data })),
    ...streetPages().map((p) => ({ url: `${BASE}${encodeURI(p.url)}`, lastModified: data })),
    ...['o-podatkih', 'o-nas', 'kontakt', 'zasebnost', 'pogoji-uporabe'].map((p) => ({ url: `${BASE}/${p}`, lastModified: info })),
  ];
}
