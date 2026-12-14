import type { Metadata } from 'next';
import TextPage from '@/components/site/TextPage';

export const metadata: Metadata = {
  title: { absolute: 'O nas | Cene Nepremičnin' },
  description: 'Kdo pripravlja Cene Nepremičnin: Marko Visic in Moving Data Systems d.o.o. iz Ruš. Zakaj stran obstaja in od kod so podatki.',
  alternates: { canonical: '/o-nas' },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Moving Data Systems d.o.o.',
  url: 'https://www.cenenepremicnin.com',
  email: 'info@cenenepremicnin.com',
  address: { '@type': 'PostalAddress', streetAddress: 'Smolnik 62', postalCode: '2342', addressLocality: 'Ruše', addressCountry: 'SI' },
  founder: { '@type': 'Person', name: 'Marko Visic', sameAs: ['https://www.linkedin.com/in/marko-visic/'] },
};

export default function Page() {
  return (
    <TextPage title="O nas">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p>
        Cene Nepremičnin pokaže vsako prodajo nepremičnine, ki jo je Geodetska uprava RS vpisala v Evidenco trga nepremičnin od
        leta 2007: na zemljevidu, po letih, regijah in občinah. Podatki so javni, a v surovi obliki težko berljivi. Tukaj so
        zbrani tako, da jih lahko vsak pregleda brez tabel in izvozov.
      </p>

      <h2>Kdo stoji za stranjo</h2>
      <p>
        Stran pripravlja <a href="https://www.linkedin.com/in/marko-visic/" rel="noopener">Marko Visic</a> (mag. farm., univ. dipl.
        fiz., Univerza v Ljubljani) iz Maribora. Z javnimi podatki in zemljevidi se ukvarja v podjetju Moving Data Systems d.o.o.,
        Smolnik 62, 2342 Ruše, ki je izdajatelj strani.
      </p>

      <h2>Neodvisnost</h2>
      <p>
        Stran ni povezana z nobeno nepremičninsko agencijo, investitorjem ali banko in ne prodaja nepremičnin. Ne ocenjujemo
        vrednosti posameznih nepremičnin in ne dajemo nasvetov o nakupu.
      </p>

      <h2>Kako delamo</h2>
      <p>
        Vse številke izračunamo iz izvozov GURS in jih preverimo z letnimi poročili GURS. Kaj štejemo, kaj izpustimo in zakaj,
        je opisano na strani <a href="/o-podatkih">O podatkih</a>. Če opazite napako, nam pišite na{' '}
        <a href="mailto:info@cenenepremicnin.com">info@cenenepremicnin.com</a>.
      </p>
    </TextPage>
  );
}
