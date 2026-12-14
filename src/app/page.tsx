import type { Metadata } from 'next';
import s from './home.module.css';
import { dateShort } from '@/lib/etn';
import { getHomeData } from '@/lib/home';
import { MapHero, SalesMapProvider, YearBars } from '@/components/home/SalesMap';
import SaleTable from '@/components/sale/SaleTable';
import { grp, regionSlug } from '@/lib/fmt';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: { absolute: 'Cene nepremičnin: zadnje prodaje stanovanj in hiš v Sloveniji na zemljevidu' },
  description:
    'Zadnje prodaje stanovanj, hiš, zemljišč in poslovnih prostorov v Sloveniji na interaktivnem zemljevidu, po podatkih Geodetske uprave RS. Cene, prodaje po regijah in občinah ter vse prodaje od leta 2007.',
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
          title="Zadnje prodaje nepremičnin v Sloveniji"
          meta={
            <>
              Vse prodaje, ki jih vpiše Geodetska uprava RS, na zemljevidu. Zadnji izvoz GURS: <b>{exportDate}</b>, zadnja
              pogodba v njem <b>{dateShort(d.newestContract)}</b>. Leta {newestYear}: <b>{grp(d.initial.n)}</b> prodaj stanovanj in
              hiš. Starejša leta, vse do 2007 (<b>{grp(d.totalSales)}</b> prodaj), izberete spodaj.
            </>
          }
        />

        <section className={`${s.wrap} ${s.sec}`}>
          <h2 className={s.h2}>Zadnje vpisane prodaje</h2>
          <p className={s.lead}>
            Najnovejše tržne prodaje stanovanj in hiš v izvozu GURS z dne {exportDate}. Kliknite prodajo za vse podatke. Nove
            prodaje dodamo, ko GURS objavi nov izvoz.
          </p>
          <SaleTable sales={d.recent} />
        </section>

        <section id="regije" className={`${s.wrap} ${s.sec}`}>
          <h2 className={s.h2}>Zadnje prodaje po regijah</h2>
          <p className={s.lead}>Pet najnovejših tržnih prodaj stanovanj in hiš v vsaki od 12 statističnih regij.</p>
          <div className={s.regs2}>
            {d.byRegion.map((r) => (
              <div key={r.name}>
                <div className={s.rhead}>
                  <h3><a href={`/regije/${regionSlug(r.name)}`}>{r.name}</a></h3>
                  <span>{newestYear}: <b>{grp(r.n)}</b> prodaj stanovanj in hiš</span>
                </div>
                <SaleTable sales={r.sales} compact />
              </div>
            ))}
          </div>
        </section>

        <section className={`${s.wrap} ${s.sec} ${s.two}`}>
          <YearBars />
          <div>
            <h2 className={s.h2}>Kdaj pridejo nove prodaje</h2>
            <p className={s.upd}>
              Prodajalci morajo prodajo sporočiti GURS do 15. v naslednjem mesecu, GURS pa podatke objavlja v izvozih. Ko izide
              nov izvoz, posodobimo zemljevid in sezname. Zadnji izvoz je z dne {exportDate}; zadnji tedni pred njim so zato
              še nepopolni. <a href="/o-podatkih">Kako štejemo prodaje</a>.
            </p>
          </div>
        </section>
      </SalesMapProvider>
    </div>
  );
}
