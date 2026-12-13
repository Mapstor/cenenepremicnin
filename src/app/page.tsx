import type { Metadata } from 'next';
import s from './home.module.css';
import { dateShort, describe, eur, placeName } from '@/lib/etn';
import { getHomeData } from '@/lib/home';
import { MapHero, RegionList, SalesMapProvider, YearBars } from '@/components/home/SalesMap';
import { grp } from '@/lib/fmt';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Cene nepremičnin: zemljevid vseh prodaj v Sloveniji od leta 2007',
  description:
    'Zemljevid vseh vpisanih prodaj stanovanj, hiš, zemljišč in poslovnih prostorov v Sloveniji od leta 2007, po podatkih Geodetske uprave RS. Po letih, regijah in občinah.',
  alternates: { canonical: '/' },
};

export default function HomePage() {
  const d = getHomeData();
  const exportDate = dateShort(d.exportDate);
  const newestYear = Number(d.newestContract.slice(0, 4));

  return (
    <div className={s.page}>
      <SalesMapProvider initial={d.initial} years={d.years} yearTotals={d.yearTotals} newestContract={d.newestContract}>
        <MapHero
          title="Vse prodaje nepremičnin v Sloveniji od leta 2007"
          meta={<><b>{grp(d.totalSales)}</b> vpisanih prodaj · podatki GURS z dne {exportDate}</>}
        />
        <RegionList />
        <section className={`${s.wrap} ${s.sec} ${s.two}`}>
          <YearBars />
          <div>
            <h2 className={s.h2}>Nazadnje vpisane</h2>
            <p className={s.lead}>
              Zadnje prodaje stanovanj in hiš v izvozu GURS z dne {exportDate}. To niso prodaje v živo: seznam se
              osveži, ko GURS objavi nov izvoz.
            </p>
            <ol className={s.recent}>
              {d.recent.map((sale) => (
                <li key={sale.id}>
                  <span>{dateShort(sale.d)}</span>
                  <span className={s.rplace}>
                    {placeName(sale)}
                    <small>{describe(sale)}</small>
                  </span>
                  <b>{eur(sale.p ?? 0)}</b>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </SalesMapProvider>
      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>Kdaj pridejo nove prodaje</h2>
        <p className={s.upd}>
          Podatke posodobimo, ko Geodetska uprava RS objavi nov izvoz Evidence trga nepremičnin. Zadnji izvoz je z dne{' '}
          {exportDate}; zadnja pogodba v njem je z dne {dateShort(d.newestContract)}. Zadnji tedni so še nepopolni, ker
          prodajalci prodajo sporočijo do 15. v naslednjem mesecu, zato je leto {newestYear} na zemljevidu in v
          številkah še nepopolno.
        </p>
      </section>
    </div>
  );
}
