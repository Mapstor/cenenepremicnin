// The 12 statistical regions.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AreaPage, { areaMeta, areaUrl } from '@/components/area/AreaPage';
import { regions } from '@/lib/area';

export const dynamicParams = false;

export function generateStaticParams() {
  return regions().map((r) => ({ slug: r.slug }));
}

const find = (slug: string) => regions().find((r) => r.slug === slug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = find((await params).slug);
  if (!a) return {};
  const { title, description } = areaMeta(a);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: areaUrl(a) },
    openGraph: { title, description, url: areaUrl(a), siteName: 'Cene Nepremičnin', locale: 'sl_SI', type: 'website' },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const a = find((await params).slug);
  if (!a) notFound();
  return <AreaPage area={a} />;
}
