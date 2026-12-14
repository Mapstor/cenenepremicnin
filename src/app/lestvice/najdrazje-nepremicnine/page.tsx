// Ranking: the most expensive market sales of apartments and houses (from 2015, when GURS began
// judging market status). Rules in rankable() (src/lib/rankings.ts).
import type { Metadata } from 'next';
import s from '@/app/home.module.css';
import { dateShort, loadMeta } from '@/lib/etn';
import { grp } from '@/lib/fmt';
import { stats, topPerYear } from '@/lib/rankings';
import { Crumbs, RankTable } from '@/components/stats/parts';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: { absolute: 'Najdražje nepremičnine v Sloveniji: 100 najdražjih prodanih stanovanj in hiš' },
  description:
    'Lestvica 100 najdražjih prodaj stanovanj in hiš v Sloveniji od leta 2015 ter najdražja prodaja vsako leto, po podatkih Geodetske uprave RS. Vsaka prodaja s podrobnostmi.',
  alternates: { canonical: '/lestvice/najdrazje-nepremicnine' },
};

export default function NajdrazjePage() {
  const meta = loadMeta();
  const top = stats().top;
  const apartments = top.filter((x) => x.t === 'stanovanje').slice(0, 25);
  const houses = top.filter((x) => x.t === 'hisa').slice(0, 25);
  const yearApt = topPerYear('stanovanje');
  const yearHouse = topPerYear('hisa');
  const first = top[0];

  return (
    <div className={s.page}>
      <Crumbs items={[{ name: 'Cene nepremičnin', url: '/' }, { name: 'Lestvice', url: '/lestvice' }, { name: 'Najdražje nepremičnine', url: '/lestvice/najdrazje-nepremicnine' }]} />
      <section className={`${s.wrap} ${s.top}`}>
        <h1 className={s.h1big}>Najdražje prodane nepremičnine v Sloveniji</h1>
        <p className={s.lead}>
          100 najdražjih tržnih prodaj stanovanj in hiš, ki jih je Geodetska uprava RS vpisala od leta 2015. Na vrhu je{' '}
          <b>{first.addr || first.ko}</b> ({dateShort(first.d)}) za <b>{grp(first.p ?? 0)}&nbsp;€</b>. Podatki GURS z dne{' '}
          {dateShort(meta.export_date)}; klik na vrstico odpre vse podatke o prodaji.
        </p>
        <p className={s.note}>
          Na lestvici so tržne prodaje celih stanovanj in hiš s svojo ceno. Niso uvrščene: pogodbe, kjer ena cena velja za več
          stanovanj ali stavb, prodaje deležev, cene, ki ne ustrezajo površini (pod 150 ali nad 20.000 €/m²), in »hiše« nad
          1.500 m², ki so v resnici poslovni kompleksi. Prodaje pred letom 2015 niso uvrščene, ker GURS takrat tržnosti poslov še
          ni presojal in je med njimi veliko napačno vpisanih cen. Cena hiše vključuje zemljišče.
        </p>
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="top-100">
        <h2 className={s.h2}>100 najdražjih prodaj</h2>
        <p className={s.lead}>Stanovanja in hiše skupaj, od leta 2015.</p>
        <RankTable sales={top.slice(0, 100)} />
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="stanovanja">
        <h2 className={s.h2}>Najdražja stanovanja</h2>
        <p className={s.lead}>25 najdražjih prodanih stanovanj od leta 2015.</p>
        <RankTable sales={apartments} />
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="hise">
        <h2 className={s.h2}>Najdražje hiše</h2>
        <p className={s.lead}>25 najdražjih prodanih hiš od leta 2015, z zemljiščem, ki je bilo prodano skupaj s hišo.</p>
        <RankTable sales={houses} />
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="po-letih">
        <h2 className={s.h2}>Najdražje stanovanje vsako leto</h2>
        <p className={s.lead}>Leto {Number(meta.newest_contract.slice(0, 4))} še ni končano.</p>
        <RankTable sales={yearApt} byYear />
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="hise-po-letih">
        <h2 className={s.h2}>Najdražja hiša vsako leto</h2>
        <p className={s.lead}>Po istih pravilih kot zgornja lestvica.</p>
        <RankTable sales={yearHouse} byYear />
      </section>
    </div>
  );
}
