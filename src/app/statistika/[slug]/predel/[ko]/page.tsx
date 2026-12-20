// Neighbourhood pages (/statistika/<občina>/predel/<katastrska občina>), see src/lib/places.ts.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import KoPage, { koMeta } from '@/components/area/KoPage';
import { municipalities } from '@/lib/area';
import { koPages } from '@/lib/places';

export const dynamicParams = false;

export function generateStaticParams() {
  return koPages().map((p) => ({ slug: p.obSlug, ko: p.slug }));
}

type P = { params: Promise<{ slug: string; ko: string }> };

async function find(params: P['params']) {
  const { slug, ko } = await params;
  const page = koPages().find((p) => p.obSlug === decodeURIComponent(slug) && p.slug === decodeURIComponent(ko));
  const area = page ? municipalities().find((m) => m.name === page.ob) : undefined;
  return page && area ? { page, area } : null;
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const f = await find(params);
  if (!f) return {};
  const m = koMeta(f.page, f.area);
  return {
    title: { absolute: m.title },
    description: m.description,
    alternates: { canonical: f.page.url },
    openGraph: { title: m.title, description: m.description, url: f.page.url, siteName: 'Cene Nepremičnin', locale: 'sl_SI', type: 'website' },
  };
}

export default async function Page({ params }: P) {
  const f = await find(params);
  if (!f) notFound();
  return <KoPage page={f.page} area={f.area} />;
}
