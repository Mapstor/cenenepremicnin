import type { Metadata } from 'next';
import TextPage from '@/components/site/TextPage';

export const metadata: Metadata = {
  title: { absolute: 'Kontakt | Cene Nepremičnin' },
  description: 'Pišite nam na info@cenenepremicnin.com: vprašanja o podatkih, napake na strani in predlogi.',
  alternates: { canonical: '/kontakt' },
};

export default function Page() {
  return (
    <TextPage title="Kontakt">
      <p>
        Pišite na <a href="mailto:info@cenenepremicnin.com">info@cenenepremicnin.com</a>. Odgovarja Marko Visic.
      </p>

      <h2>Napaka pri prodaji</h2>
      <p>
        Če je prodaja na strani napačna (cena, površina ali naslov), pošljite naslov in datum prodaje. Podatke vpisuje in
        popravlja Geodetska uprava RS; ko GURS popravi vpis, ga prevzamemo ob naslednjem izvozu. Kjer je napaka pri nas, jo
        popravimo takoj.
      </p>

      <h2>Izdajatelj</h2>
      <p>
        Moving Data Systems d.o.o.
        <br />
        Smolnik 62
        <br />
        2342 Ruše, Slovenija
      </p>
    </TextPage>
  );
}
