// One neighbourhood (cadastral community) inside a municipality: typical apartment price, prices by year,
// latest sales and how it compares with the other neighbourhoods. Server component; data: src/lib/places.ts.
import s from '@/app/home.module.css';
import SaleTable from '@/components/sale/SaleTable';
import { Bars, Crumbs } from '@/components/stats/parts';
import { Area, areaSales } from '@/lib/area';
import { dateShort, eur, eurM2, loadMeta } from '@/lib/etn';
import { NB, grp, plural, regionSlug } from '@/lib/fmt';
import { KoPage as Page, PlaceMedian, koStats, streetPages } from '@/lib/places';

const sales = (n: number) => `${grp(n)} ${plural(n, ['prodaja', 'prodaji', 'prodaje', 'prodaj'])}`;
const period = (m: PlaceMedian) => (m.months === 12 ? 'zadnjih 12 mesecev' : 'zadnja 3 leta');

export function koMeta(p: Page, area: Area): { title: string; description: string } {
  const st = koStats(p, area);
  const src = `Vir: GURS, ${dateShort(loadMeta().export_date)}.`;
  const obMed = areaSales(area, 0, 0).median;
  if (st.median) {
    return {
      title: `Cene nepremičnin ${p.ko} (${p.ob}): stanovanja ${eurM2(st.median.value)}`,
      description:
        `${p.ko}, občina ${p.ob}: stanovanja ${eurM2(st.median.value)} (mediana ${sales(st.median.n)}, ${period(st.median)})` +
        `${obMed ? `, cela občina ${eurM2(obMed.value)}` : ''}. ${sales(p.n)} stanovanj in hiš od 2007, cene po letih in zadnje prodaje. ${src}`,
    };
  }
  return {
    title: `Cene nepremičnin ${p.ko} (${p.ob}): ${sales(p.n)} od 2007`,
    description: `${p.ko}, občina ${p.ob}: ${sales(p.n)} stanovanj in hiš od 2007, cene po letih in zadnje prodaje. ${src}`,
  };
}

export default function KoPage({ page, area }: { page: Page; area: Area }) {
  const st = koStats(page, area);
  const meta = loadMeta();
  const newest = Number(meta.newest_contract.slice(0, 4));
  const obMed = areaSales(area, 0, 0).median;
  const vs = st.median && obMed && st.median.months === 12 ? (st.median.value / obMed.value - 1) * 100 : null;
  const rank = st.median ? [...st.others, { page, median: st.median }].filter((k) => k.median).sort((a, b) => b.median!.value - a.median!.value) : [];
  const place = rank.findIndex((k) => k.page.key === page.key) + 1;
  const streets = streetPages().filter((p) => p.ob === page.ob).slice(0, 30);

  return (
    <div className={s.page}>
      <Crumbs
        items={[
          { name: 'Cene nepremičnin', url: '/' },
          { name: area.region, url: `/regije/${regionSlug(area.region)}` },
          { name: area.name, url: `/statistika/${area.slug}` },
          { name: page.ko, url: page.url },
        ]}
      />
      <section className={`${s.wrap} ${s.top}`}>
        <h1 className={s.h1big}>Cene nepremičnin: {page.ko}</h1>
        <p className={s.lead}>
          Katastrska občina {page.ko} v občini {page.ob}. Od leta 2007 je GURS tu vpisal <b>{sales(page.n)}</b> stanovanj in hiš
          na prostem trgu. Podatki GURS z dne {dateShort(meta.export_date)}.
        </p>
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="cena-m2">
        <h2 className={s.h2}>Koliko stane stanovanje v predelu {page.ko}</h2>
        {st.median ? (
          <>
            <p className={s.big}>{eurM2(st.median.value)}</p>
            <p className={s.lead}>
              Tipično stanovanje je imelo <b>{grp(Math.round(st.median.area))}{NB}m²</b> in se je prodalo za{' '}
              <b>{eur(st.median.price)}</b>: mediana {sales(st.median.n)} celih stanovanj s svojo ceno med{' '}
              {dateShort(st.median.from)} in {dateShort(st.median.to)}.
              {obMed ? <> Cela občina {page.ob}: {eurM2(obMed.value)} v zadnjih 12 mesecih{vs !== null ? (Math.abs(vs) < 1 ? <>, ta predel je <b>približno enako drag</b></> : <>, ta predel je <b>{vs >= 0 ? 'dražji' : 'cenejši'} za {Math.abs(vs).toLocaleString('sl-SI', { maximumFractionDigits: 0 })}{NB}%</b></>) : null}.</> : null}
              {place && rank.length > 1 ? <> Med {rank.length} predeli občine je {place}. najdražji.</> : null} To je naš izračun iz
              podatkov GURS. <a href="/o-podatkih">Kako računamo</a>.
            </p>
          </>
        ) : (
          <p className={s.lead}>V zadnjih treh letih je bilo tu manj kot 10 tržnih prodaj celih stanovanj s svojo ceno, zato tipične cene ne računamo.</p>
        )}
      </section>

      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>Prodaje in cene po letih</h2>
        <p className={s.lead}>Tržne prodaje stanovanj in hiš. Leto {newest} še ni končano.</p>
        <Bars rows={st.years.map((y) => ({ label: String(y.y), value: y.n, part: y.y === newest }))} fmt={grp} />
        <table className={s.tbl}>
          <thead><tr><th>Leto</th><th className={s.num}>Prodaje</th><th className={s.num}>Tipična cena stanovanja</th></tr></thead>
          <tbody>
            {[...st.years].reverse().map((y) => (
              <tr key={y.y}><td>{y.y}</td><td className={s.num}>{grp(y.n)}</td><td className={s.num}>{y.med ? eurM2(y.med) : '–'}</td></tr>
            ))}
          </tbody>
        </table>
        <p className={s.upd}>Tipično ceno za leto kažemo, ko je bilo tisto leto vsaj 10 primerljivih prodaj stanovanj. Za leta 2020–2022 je ne kažemo: GURS je takrat večino prodaj označil kot neustrezne za analizo, zato ostanek ni primerljiv.</p>
      </section>

      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>Zadnje prodaje stanovanj v predelu {page.ko}</h2>
        {st.apartments.length ? <SaleTable sales={st.apartments} place="none" /> : <p className={s.lead}>Ni tržnih prodaj celih stanovanj s svojo ceno.</p>}
      </section>

      {st.houseSales.length ? (
        <section className={`${s.wrap} ${s.sec}`}>
          <h2 className={s.h2}>Zadnje prodaje hiš v predelu {page.ko}</h2>
          <p className={s.lead}>Pri hišah cene na m² ne računamo, ker cena vključuje tudi zemljišče.</p>
          <SaleTable sales={st.houseSales} place="none" />
        </section>
      ) : null}

      <section className={`${s.wrap} ${s.sec} ${s.two}`}>
        <div>
          <h2 className={s.h2}>Drugi predeli občine {page.ob}</h2>
          <ul className={s.oblist}>
            {st.others.map((k) => (
              <li key={k.page.key}>
                <a href={k.page.url}>{k.page.ko}</a>
                <span>{k.median ? eurM2(k.median.value) : `${grp(k.page.n)} prodaj`}</span>
              </li>
            ))}
          </ul>
          <p className={s.up}><a href={`/statistika/${area.slug}`}>Cene nepremičnin v občini {page.ob}</a></p>
        </div>
        {streets.length ? (
          <div>
            <h2 className={s.h2}>Ulice z največ prodajami</h2>
            <ul className={s.oblist}>
              {streets.map((p) => (
                <li key={p.key}><a href={p.url}>{p.name}</a><span>{grp(p.n)}</span></li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>O podatkih</h2>
        <p className={s.upd}>
          Prodaje so iz Evidence trga nepremičnin Geodetske uprave RS (izvoz z dne {dateShort(meta.export_date)}). Predel je
          katastrska občina, v kateri leži prodani del stavbe. Štejemo tržne prodaje stanovanj in hiš; ceno na m² računamo le
          za cela stanovanja s svojo ceno. <a href="/o-podatkih">Kako štejemo in kaj izpustimo</a>.
        </p>
      </section>
    </div>
  );
}
