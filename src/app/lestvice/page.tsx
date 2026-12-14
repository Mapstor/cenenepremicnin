// Rankings hub: the most expensive sales, new construction, and municipalities by typical
// apartment price (own median, last 12 months, at least MIN_RANK_N comparable sales).
import type { Metadata } from 'next';
import s from '@/app/home.module.css';
import { dateShort, eur, eurM2, loadMeta } from '@/lib/etn';
import { grp, regionSlug } from '@/lib/fmt';
import { saleUrl } from '@/lib/sale';
import { MIN_RANK_N, stats } from '@/lib/rankings';
import { Crumbs } from '@/components/stats/parts';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: { absolute: 'Lestvice nepremičnin: najdražje prodaje, najdražje in najcenejše občine, novogradnje' },
  description:
    'Najdražje prodane nepremičnine v Sloveniji, občine z najvišjo in najnižjo ceno stanovanj na m² in prodaje novogradenj. Lestvice iz podatkov Geodetske uprave RS.',
  alternates: { canonical: '/lestvice' },
};

export default function LestvicePage() {
  const meta = loadMeta();
  const st = stats();
  const yTo = Number(meta.newest_contract.slice(0, 4));
  const last = st.years.find((r) => r.y === yTo - 1)!;
  const ranked = st.places.filter((p) => p.n >= MIN_RANK_N);
  const last12 = `${dateShort(st.window.from)} – ${dateShort(st.window.to)}`;

  const placeTable = (list: typeof ranked) => (
    <div className={s.tblwrap}>
      <table className={s.tblnum}>
        <thead><tr><th>#</th><th className={s.l}>Občina</th><th className={`${s.l} ${s.hs}`}>Regija</th><th>Mediana €/m²</th><th>Prodaje</th></tr></thead>
        <tbody>
          {list.map((p, i) => (
            <tr key={p.name}>
              <td><b>{i + 1}</b></td>
              <td className={s.l}><a href={`/statistika/${p.slug}`}>{p.name}</a></td>
              <td className={`${s.l} ${s.hs}`}>{p.region}</td>
              <td><b>{eurM2(p.med)}</b></td>
              <td>{grp(p.n)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className={s.page}>
      <Crumbs items={[{ name: 'Cene nepremičnin', url: '/' }, { name: 'Lestvice', url: '/lestvice' }]} />
      <section className={`${s.wrap} ${s.top}`}>
        <h1 className={s.h1big}>Lestvice nepremičnin v Sloveniji</h1>
        <p className={s.lead}>
          Najdražje prodaje, občine po ceni stanovanj in novogradnje, iz vseh prodaj, ki jih je vpisala Geodetska uprava RS.
          Podatki GURS z dne <b>{dateShort(meta.export_date)}</b>.
        </p>
        <div className={s.cards}>
          <div className={s.card}>
            <h2>Najdražje prodane nepremičnine</h2>
            <p>100 najdražjih prodaj stanovanj in hiš od leta 2015 in najdražja prodaja vsako leto.</p>
            <ol>
              {st.top.slice(0, 5).map((x) => (
                <li key={x.id}><a href={saleUrl(x)}>{x.addr || x.ko}</a>, {x.d.slice(0, 4)}: <b>{eur(x.p ?? 0)}</b></li>
              ))}
            </ol>
            <a className={s.go} href="/lestvice/najdrazje-nepremicnine">Vseh 100 najdražjih</a>
          </div>
          <div className={s.card}>
            <h2>Novogradnje</h2>
            <p>
              Leta {yTo - 1} je bilo prodanih <b>{grp(last.newApartments)}</b> novih stanovanj in <b>{grp(last.newHouses)}</b> novih
              hiš. Prodaje po letih, cena novih in rabljenih stanovanj in občine, kjer se proda največ novih stanovanj.
            </p>
            <ol>
              {st.newPlaces.slice(0, 5).map((p) => (
                <li key={p.name}><a href={`/statistika/${p.slug}`}>{p.name}</a>: <b>{grp(p.n)}</b> novih stanovanj leta {yTo - 1}</li>
              ))}
            </ol>
            <a className={s.go} href="/lestvice/novogradnje">Novogradnje po letih</a>
          </div>
        </div>
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="obcine">
        <h2 className={s.h2}>Občine po ceni stanovanja</h2>
        <p className={s.lead}>
          Tipična cena stanovanja na m² v zadnjih 12 mesecih ({last12}), od najdražje do najcenejše občine. Najdražja je{' '}
          <b>{ranked[0].name}</b> ({eurM2(ranked[0].med)}), najcenejša <b>{ranked[ranked.length - 1].name}</b> ({eurM2(ranked[ranked.length - 1].med)}).
        </p>
        {placeTable(ranked)}
      </section>
      <section className={`${s.wrap}`}>
        <p className={s.note}>
          Uvrščene so občine z vsaj {MIN_RANK_N} tržnimi prodajami celih stanovanj s svojo ceno v zadnjih 12 mesecih (
          {grp(ranked.length)} od 212 občin). Mediana je naš izračun iz podatkov GURS; vključuje novogradnje in rabljena
          stanovanja. Cene po regijah in vseh občinah so na strani <a href="/statistika">Statistika</a>; regije:{' '}
          {st.regions.map((r, i) => (
            <span key={r.name}>{i ? ', ' : ''}<a href={`/regije/${regionSlug(r.name)}`}>{r.name}</a></span>
          ))}.
        </p>
      </section>
    </div>
  );
}
