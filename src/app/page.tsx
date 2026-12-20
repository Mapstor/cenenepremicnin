import type { Metadata } from 'next';
import s from './home.module.css';
import { dateShort } from '@/lib/etn';
import { getHomeData } from '@/lib/home';
import { MapHero, SalesMapProvider, YearBars } from '@/components/home/SalesMap';
import SaleTable from '@/components/sale/SaleTable';
import { grp, regionSlug } from '@/lib/fmt';

export const dynamic = 'force-static';

export function generateMetadata(): Metadata {
  const d = getHomeData();
  const y = d.newestContract.slice(0, 4);
  return {
    title: { absolute: `Cene nepremičnin ${y}: prodaje stanovanj in hiš na zemljevidu` },
    description:
      `Vpišite naslov in poglejte, za koliko so se prodala stanovanja in hiše v vaši ulici. ${grp(d.initial.n)} prodaj v letu ${y}, ` +
      `${grp(d.totalSales)} od 2007, vsaka z ceno in datumom. Vir: GURS, ${dateShort(d.exportDate)}.`,
    alternates: { canonical: '/' },
  };
}

const MONTHS = ['januarja', 'februarja', 'marca', 'aprila', 'maja', 'junija', 'julija', 'avgusta', 'septembra', 'oktobra', 'novembra', 'decembra'];
const monthName = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];

export default function HomePage() {
  const d = getHomeData();
  const exportDate = dateShort(d.exportDate);
  const newestYear = Number(d.newestContract.slice(0, 4));

  return (
    <div className={s.page}>
      <SalesMapProvider initial={d.initial} years={d.years} yearTotals={d.yearTotals} newestContract={d.newestContract}>
        <MapHero
          title="Zadnje prodaje nepremičnin v Sloveniji"
          callouts={d.callouts}
          chips={['Ljubljana', 'Maribor', 'Celje', 'Kranj', 'Koper', 'Novo mesto']}
          lead={<p className={s.ask}>Vpišite svoj naslov in poglejte, za koliko so se prodala stanovanja in hiše v vaši ulici.</p>}
          meta={
            <>
              <p>
                Leta {newestYear}: <b>{grp(d.initial.n)}</b> prodaj stanovanj in hiš, vsaka pika na zemljevidu je ena. Vse od
                leta 2007: <b>{grp(d.totalSales)}</b> prodaj.
              </p>
              <details className={s.why}>
                <summary>Zakaj so zadnje prodaje iz {monthName(d.newestListed)}?</summary>
                <p>
                  Podatki so iz izvoza Geodetske uprave RS z dne <b>{exportDate}</b>. Prodajalci morajo prodajo sporočiti do 15. v
                  naslednjem mesecu, GURS pa jo nato vpiše, zato so zadnji tedni pred izvozom še prazni: zadnja pogodba v izvozu je
                  z dne {dateShort(d.newestContract)}, zadnja tržna prodaja stanovanja ali hiše s ceno z dne{' '}
                  {dateShort(d.newestListed)}. Ko GURS objavi nov izvoz, dodamo nove prodaje.
                </p>
              </details>
            </>
          }
        />

        {d.highlights.length ? (
          <section className={`${s.wrap} ${s.sec}`} aria-labelledby="mesec">
            <h2 className={s.h2} id="mesec">Zadnji mesec v podatkih</h2>
            <p className={s.lead}>
              Prodaje med {dateShort(new Date(Date.parse(d.newestContract) - 30 * 86400000).toISOString().slice(0, 10))} in{' '}
              {dateShort(d.newestContract)}; tipična cena je mediana zadnjih 12 mesecev.
            </p>
            <div className={s.hl}>
              {d.highlights.map((h) => (
                <a key={h.kicker} className={s.hlCard} href={h.href}>
                  <span className={s.hlK}>{h.kicker}</span>
                  <b className={s.hlV}>{h.value}</b>
                  <span className={s.hlT}>{h.text}</span>
                  <small>{h.sub}</small>
                </a>
              ))}
            </div>
          </section>
        ) : null}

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
