import type { Metadata } from 'next';
import TextPage from '@/components/site/TextPage';

export const metadata: Metadata = {
  title: { absolute: 'Pogoji uporabe | Cene Nepremičnin' },
  description: 'Pogoji uporabe strani Cene Nepremičnin: podatki so informativni, viri in navajanje.',
  alternates: { canonical: '/pogoji-uporabe' },
};

export default function Page() {
  return (
    <TextPage title="Pogoji uporabe" updated="13. 12. 2026">
      <p>
        Stran cenenepremicnin.com izdaja Moving Data Systems d.o.o., Smolnik 62, 2342 Ruše. Z uporabo strani sprejemate te
        pogoje.
      </p>

      <h2>Podatki so informativni</h2>
      <p>
        Prodaje in številke na strani so povzete iz Evidence trga nepremičnin Geodetske uprave RS. Niso cenitev, pravni ali
        finančni nasvet. Vpisi GURS so lahko nepopolni ali napačni in zadnji tedni pred izvozom še niso v celoti vpisani. Za
        odločitve o nakupu ali prodaji se posvetujte s strokovnjakom.
      </p>
      <p>Za škodo, ki bi nastala zaradi uporabe podatkov s strani, ne odgovarjamo.</p>

      <h2>Viri</h2>
      <p>
        Podatki o prodajah in mejah občin: Geodetska uprava Republike Slovenije. Statistične regije: Statistični urad Republike
        Slovenije. Za podatke veljajo pogoji teh ustanov.
      </p>

      <h2>Navajanje in uporaba</h2>
      <p>
        Grafike in številke s strani lahko delite z navedbo vira »cenenepremicnin.com, podatki GURS« in povezavo na stran.
        Samodejno pobiranje strani v velikem obsegu ni dovoljeno brez dogovora; surove podatke je bolje vzeti neposredno pri
        GURS.
      </p>

      <h2>Spremembe</h2>
      <p>Pogoje lahko spremenimo; datum zadnje spremembe je na vrhu strani.</p>
    </TextPage>
  );
}
