// Municipality pages. URLs kept from the old site (/statistika/<slug>): some of them rank.
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import AreaPage, { areaTitle, areaUrl } from '@/components/area/AreaPage';
import { OLD_OB_SLUGS, municipalities } from '@/lib/area';
import { obcinaSlug } from '@/lib/fmt';

export const dynamicParams = false;

export function generateStaticParams() {
  return [...municipalities().map((m) => ({ slug: m.slug })), ...Object.keys(OLD_OB_SLUGS).map((slug) => ({ slug }))];
}

function find(slug: string) {
  return municipalities().find((m) => m.slug === decodeURIComponent(slug));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = find((await params).slug);
  if (!a) return {};
  const title = `Cene nepremičnin ${a.name}: vse prodaje stanovanj in hiš od 2007`;
  const description = `Cene nepremičnin v občini ${a.name}: tipična cena stanovanja na m² in vse prodaje od leta 2007 po podatkih GURS, zadnje prodaje stanovanj in hiš s cenami, prodaje po letih in zemljevid.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: areaUrl(a) },
    openGraph: { title: areaTitle(a), description, url: areaUrl(a), siteName: 'Cene Nepremičnin', locale: 'sl_SI', type: 'website' },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const slug = decodeURIComponent((await params).slug);
  if (OLD_OB_SLUGS[slug]) permanentRedirect(`/statistika/${obcinaSlug(OLD_OB_SLUGS[slug])}`);
  const a = find(slug);
  if (!a) notFound();
  return <AreaPage area={a} />;
}
