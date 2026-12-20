// Street pages (/statistika/<občina>/<ulica>): the streets with the most recorded sales, see src/lib/places.ts.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import StreetPage, { streetMeta } from '@/components/area/StreetPage';
import { streetPages } from '@/lib/places';

export const dynamicParams = false;

export function generateStaticParams() {
  return streetPages().map((p) => ({ slug: p.obSlug, ulica: p.slug }));
}

type P = { params: Promise<{ slug: string; ulica: string }> };

async function find(params: P['params']) {
  const { slug, ulica } = await params;
  return streetPages().find((p) => p.obSlug === decodeURIComponent(slug) && p.slug === decodeURIComponent(ulica));
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const page = await find(params);
  const m = page ? streetMeta(page) : null;
  if (!page || !m) return {};
  return {
    title: { absolute: m.title },
    description: m.description,
    alternates: { canonical: page.url },
    openGraph: { title: m.title, description: m.description, url: page.url, siteName: 'Cene Nepremičnin', locale: 'sl_SI', type: 'website' },
  };
}

export default async function Page({ params }: P) {
  const page = await find(params);
  if (!page) notFound();
  return <StreetPage page={page} />;
}
