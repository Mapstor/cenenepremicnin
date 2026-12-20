// One street: every sale of a building GURS recorded there since 2007, the typical apartment price,
// prices by year and the street on the map. Data: src/lib/places.ts.
import s from '@/app/home.module.css';
import { MapHero, SalesMapProvider } from '@/components/home/SalesMap';
import { Bars, Crumbs } from '@/components/stats/parts';
import { areaSales, areaYearTotals, municipalities, nationalSummary, years } from '@/lib/area';
import { dateShort, eur, eurM2, loadMeta } from '@/lib/etn';
import { NB, grp, plural, regionSlug } from '@/lib/fmt';
import { PlaceMedian, StreetPage as Page, StreetStats, streetStats } from '@/lib/places';

const sales = (n: number) => `${grp(n)} ${plural(n, ['prodaja', 'prodaji', 'prodaje', 'prodaj'])}`;
const pct = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toLocaleString('sl-SI', { maximumFractionDigits: 0 })}${NB}%`;
const where = (p: Page) => (p.town && p.town !== p.ob && p.town !== p.name ? `${p.town}, občina ${p.ob}` : p.ob);
const label = (p: Page) => (p.town && p.town !== p.name ? `${p.name}, ${p.town}` : p.name);
const period = (m: PlaceMedian) => (m.months === 12 ? 'zadnjih 12 mesecev' : 'zadnja 3 leta');

export function streetMeta(p: Page): { title: string; description: string } | null {
  const st = streetStats(p);
  if (!st) return null;
  const ob = municipalities().find((m) => m.name === p.ob);
  const obMed = ob ? areaSales(ob, 0, 0).median : null;
  const head = label(p);
  const src = `Vir: GURS, ${dateShort(loadMeta().export_date)}.`;
  if (st.median) {
    return {
      title: `${head}: stanovanja ${eurM2(st.median.value)}, ${sales(p.n)} od 2007`,
      description:
        `${head}: stanovanja ${eurM2(st.median.value)} (mediana ${sales(st.median.n)}, ${period(st.median)})` +
        `${obMed ? `, občina ${p.ob} ${eurM2(obMed.value)}` : ''}. Vseh ${sales(p.n)} od 2007 z datumom, velikostjo in ceno. ${src}`,
    };
  }
  return {
    title: `${head}: ${sales(p.n)} stanovanj in hiš od 2007`,
    description: `${head} (${where(p)}): ${sales(p.n)} stavb in njihovih delov od 2007, zadnja ${dateShort(st.last)}. Datum, velikost in cena vsake prodaje. ${src}`,
  };
}

export default function StreetPage({ page }: { page: Page }) {
  const st = streetStats(page) as StreetStats;
  const meta = loadMeta();
  const ob = municipalities().find((m) => m.name === page.ob)!;
  const obMed = areaSales(ob, 0, 0).median;
  const allYears = years();
  const newest = Number(meta.newest_contract.slice(0, 4));
  const exportDate = dateShort(meta.export_date);
  const head = label(page);
  const vs = st.median && obMed && st.median.months === 12 ? (st.median.value / obMed.value - 1) * 100 : null;
  const yrs = st.years.filter((y) => y.n > 0 || y.y >= st.years.find((x) => x.n > 0)!.y);

  return (
    <div className={s.page}>
      <Crumbs
        items={[
          { name: 'Cene nepremičnin', url: '/' },
          { name: ob.region, url: `/regije/${regionSlug(ob.region)}` },
          { name: ob.name, url: `/statistika/${ob.slug}` },
          { name: page.name, url: page.url },
        ]}
      />
      <SalesMapProvider
        initial={nationalSummary(newest, 'homes')}
        years={allYears}
        yearTotals={areaYearTotals(ob)}
        newestContract={meta.newest_contract}
        initialFocus={{ kind: 'ob', name: ob.name, region: ob.region, bb: ob.bb }}
        initialStreet={{ k: page.key, name: page.name, town: page.town, ob: page.ob, n: page.n, bb: st.bb, sales: st.sales.slice(0, 300), hn: '' }}
      >
        <MapHero
          title={`${head}: cene stanovanj in hiš`}
          meta={
            <>
              <p>
                GURS je na tej ulici od {dateShort(st.first)} do {dateShort(st.last)} vpisal <b>{sales(page.n)}</b> stavb in
                njihovih delov: {grp(st.apartments)} {plural(st.apartments, ['stanovanje', 'stanovanji', 'stanovanja', 'stanovanj'])},{' '}
                {grp(st.houses)} {plural(st.houses, ['hišo', 'hiši', 'hiše', 'hiš'])} in drugo. Občina {page.ob}.
              </p>
              {st.median ? (
                <span className={s.med}>
                  Tipična cena stanovanja: <b>{eurM2(st.median.value)}</b>{' '}
                  <small>mediana {sales(st.median.n)}, {period(st.median)} · <a href="#cena-m2">kako</a></small>
                </span>
              ) : null}
            </>
          }
        />
      </SalesMapProvider>

      <section className={`${s.wrap} ${s.sec}`} id="cena-m2">
        <h2 className={s.h2}>Koliko stane stanovanje na ulici {page.name}</h2>
        {st.median ? (
          <>
            <p className={s.big}>{eurM2(st.median.value)}</p>
            <p className={s.lead}>
              Tipično stanovanje tu je imelo <b>{grp(Math.round(st.median.area))}{NB}m²</b> in se je prodalo za{' '}
              <b>{eur(st.median.price)}</b>. Mediana {sales(st.median.n)} celih stanovanj s svojo ceno med{' '}
              {dateShort(st.median.from)} in {dateShort(st.median.to)}: polovica je bila dražja, polovica cenejša.
              {obMed ? (
                <>
                  {' '}V občini {page.ob} je tipična cena v zadnjih 12 mesecih {eurM2(obMed.value)}
                  {vs !== null ? (Math.abs(vs) < 1 ? <>, ta ulica je <b>približno enako draga</b></> : <>, ta ulica je <b>{vs >= 0 ? 'dražja' : 'cenejša'} za {pct(vs).replace(/^[+−]/, '')}</b></>) : null}.
                </>
              ) : null}{' '}
              To je naš izračun iz podatkov GURS. <a href="/o-podatkih">Kako računamo</a>.
            </p>
          </>
        ) : (
          <p className={s.lead}>
            V zadnjih treh letih je bilo tu manj kot 10 tržnih prodaj celih stanovanj s svojo ceno, zato tipične cene ne
            računamo. Posamezne prodaje so v seznamu spodaj.
          </p>
        )}
      </section>

      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>Prodaje po letih</h2>
        <p className={s.lead}>Vse vpisane prodaje stavb in njihovih delov na ulici. Leto {newest} še ni končano.</p>
        <Bars rows={yrs.map((y) => ({ label: String(y.y), value: y.n, part: y.y === newest }))} fmt={grp} />
        <table className={s.tbl}>
          <thead>
            <tr><th>Leto</th><th className={s.num}>Prodaje</th><th className={s.num}>Tipična cena stanovanja</th></tr>
          </thead>
          <tbody>
            {[...yrs].reverse().map((y) => (
              <tr key={y.y}>
                <td>{y.y}</td>
                <td className={s.num}>{grp(y.n)}</td>
                <td className={s.num}>{y.med ? eurM2(y.med) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={s.upd}>Tipično ceno za leto kažemo, ko je bilo tisto leto vsaj 10 primerljivih prodaj stanovanj. Za leta 2020–2022 je ne kažemo: GURS je takrat večino prodaj označil kot neustrezne za analizo, zato ostanek ni primerljiv.</p>
      </section>

      {st.others.length ? (
        <section className={`${s.wrap} ${s.sec}`}>
          <h2 className={s.h2}>Druge ulice v občini {page.ob}</h2>
          <ul className={s.oblist}>
            {st.others.slice(0, 40).map((o) => (
              <li key={o.key}>
                <a href={o.url}>{o.town && o.town !== o.name && o.town !== page.town ? `${o.name}, ${o.town}` : o.name}</a>
                <span>{grp(o.n)}</span>
              </li>
            ))}
          </ul>
          <p className={s.up}><a href={`/statistika/${ob.slug}`}>Cene nepremičnin v občini {page.ob}</a></p>
        </section>
      ) : null}

      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>O podatkih</h2>
        <p className={s.upd}>
          Vse prodaje so iz Evidence trga nepremičnin Geodetske uprave RS (izvoz z dne {exportDate}). Ulico in hišno
          številko vzamemo iz naslova dela stavbe v pogodbi. Prodaje zemljišč nimajo naslova, zato jih tu ni. Podatki o
          kupcih in prodajalcih niso javni. <a href="/o-podatkih">Kako štejemo in kaj izpustimo</a>.
        </p>
      </section>
    </div>
  );
}
