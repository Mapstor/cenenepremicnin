// New construction: how many new apartments and houses sell each year, their share, their price per
// m² against used apartments, and where most are sold. "New" = GURS's NOVOGRADNJA flag on the part.
import type { Metadata } from 'next';
import s from '@/app/home.module.css';
import { dateShort, eurM2, loadMeta } from '@/lib/etn';
import { grp } from '@/lib/fmt';
import { stats } from '@/lib/rankings';
import { Bars, Crumbs } from '@/components/stats/parts';
import SaleTable from '@/components/sale/SaleTable';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: { absolute: 'Novogradnje v Sloveniji: koliko novih stanovanj se proda in po kakšni ceni' },
  description:
    'Prodaje novih stanovanj in hiš v Sloveniji po letih od 2009, delež novogradenj, cena novih in rabljenih stanovanj na m² in občine, kjer se proda največ novih stanovanj. Podatki GURS.',
  alternates: { canonical: '/lestvice/novogradnje' },
};

const pct = (v: number) => `${new Intl.NumberFormat('sl-SI', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v * 100)}\u00a0%`;

export default function NovogradnjePage() {
  const meta = loadMeta();
  const st = stats();
  const yTo = Number(meta.newest_contract.slice(0, 4));
  const rows = st.years.filter((r) => r.y >= 2009);
  const last = st.years.find((r) => r.y === yTo - 1)!;
  const withBoth = [...rows].reverse().find((r) => r.medNew && r.medUsed && r.y < yTo);

  return (
    <div className={s.page}>
      <Crumbs items={[{ name: 'Cene nepremičnin', url: '/' }, { name: 'Lestvice', url: '/lestvice' }, { name: 'Novogradnje', url: '/lestvice/novogradnje' }]} />
      <section className={`${s.wrap} ${s.top}`}>
        <h1 className={s.h1big}>Novogradnje v Sloveniji: prodaje in cene novih stanovanj</h1>
        <p className={s.lead}>
          Leta {yTo - 1} je bilo prodanih <b>{grp(last.newApartments)}</b> novih stanovanj, to je{' '}
          <b>{pct(last.newApartments / last.apartments)}</b> vseh tržnih prodaj stanovanj, in <b>{grp(last.newHouses)}</b> novih hiš.
          {withBoth ? (
            <> Leta {withBoth.y} je bil kvadratni meter novega stanovanja tipično <b>{eurM2(withBoth.medNew!)}</b>, rabljenega{' '}
              <b>{eurM2(withBoth.medUsed!)}</b>.</>
          ) : null}{' '}
          Podatki GURS z dne {dateShort(meta.export_date)}.
        </p>
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="po-letih">
        <h2 className={s.h2}>Prodana nova stanovanja po letih</h2>
        <p className={s.lead}>Tržne prodaje stanovanj, ki jih GURS označi kot novogradnjo. Leto {yTo} še ni končano.</p>
        <Bars rows={rows.map((r) => ({ label: String(r.y), value: r.newApartments, part: r.y === yTo }))} fmt={(v) => grp(v)} color="#e0502a" />
        <div className={s.tblwrap}>
          <table className={s.tblnum}>
            <thead>
              <tr>
                <th>Leto</th><th>Nova stan.</th><th>Delež</th><th className={s.hs}>Nove hiše</th><th>Novo €/m²</th><th>Rabljeno €/m²</th>
              </tr>
            </thead>
            <tbody>
              {[...rows].reverse().map((r) => (
                <tr key={r.y}>
                  <td><b>{r.y}</b></td>
                  <td><b>{grp(r.newApartments)}</b></td>
                  <td>{r.apartments ? pct(r.newApartments / r.apartments) : '–'}</td>
                  <td className={s.hs}>{grp(r.newHouses)}</td>
                  <td>{r.medNew ? <>{grp(r.medNew)} <span className={`${s.na} ${s.hs}`}>({grp(r.nNew)})</span></> : <span className={s.na}>premalo</span>}</td>
                  <td>{r.medUsed ? grp(r.medUsed) : <span className={s.na}>premalo</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={s.note}>
          Cena na m² je mediana tržnih prodaj celih stanovanj s svojo ceno; v oklepaju je število takih prodaj novih stanovanj.
          Veliko novih stanovanj investitorji prodajo kot solastniški delež stavbe, preden so stanovanja vpisana posamič; te
          prodaje štejemo, ceno na m² pa računamo le iz prodaj celih stanovanj, zato je novih stanovanj s ceno na m² malo.
          Razlike med stolpcema ni mogoče brati kot doplačilo za novo: nova stanovanja se prodajajo predvsem v Ljubljani in na
          Obali, kjer so vsa stanovanja dražja. Mediane novih stanovanj pokažemo pri vsaj 30 prodajah, rabljenih pri vsaj 1.000. V letih 2020–2022 je GURS večino
          prodaj označil kot tržne z neustreznimi podatki, zato teh cen ni. Pred letom 2009 GURS novogradenj skoraj ni označeval.
        </p>
        <p className={s.note}>
          <b>Številke so prenizke.</b> Geodetska uprava v{' '}
          <a href="https://www.e-prostor.gov.si/fileadmin/Podrocja/Trg_vrednosti_nep/Trg_nepremicnin/Porocila_o_trgu_nepremicnin/2025/Letno_porocilo_za_leto_2025.pdf" rel="noopener">
            poročilu o trgu nepremičnin za leto 2025
          </a>{' '}
          piše, da investitorji in prodajalci kljub zakonski obveznosti prodaj novogradenj pogosto ne sporočijo v evidenco, zato
          zanesljivega podatka o številu prodanih novih stanovanj ni. Tabela kaže, kar je v evidenci; dejanskih prodaj je več.
        </p>
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="obcine">
        <h2 className={s.h2}>Kje se proda največ novih stanovanj</h2>
        <p className={s.lead}>Občine z vsaj 10 prodanimi novimi stanovanji v letu {yTo - 1}.</p>
        <div className={s.tblwrap}>
          <table className={s.tblnum}>
            <thead><tr><th>Občina</th><th>Nova stanovanja</th><th>Delež vseh prodanih stanovanj</th></tr></thead>
            <tbody>
              {st.newPlaces.slice(0, 25).map((p) => (
                <tr key={p.name}>
                  <td className={s.l}><a href={`/statistika/${p.slug}`}>{p.name}</a></td>
                  <td><b>{grp(p.n)}</b></td>
                  <td>{pct(p.share)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="zadnje">
        <h2 className={s.h2}>Zadnje prodaje novih stanovanj in hiš</h2>
        <p className={s.lead}>Najnovejše tržne prodaje novogradenj s ceno. Klik na vrstico odpre vse podatke.</p>
        <SaleTable sales={st.topNew} />
      </section>
    </div>
  );
}
