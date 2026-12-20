// Region and municipality pages in look G: the national dot map zoomed to the area, the area's
// sales per year, its municipalities, and its newest market sales with prices.
import s from '@/app/home.module.css';
import { MapHero, SalesMapProvider, YearBars } from '@/components/home/SalesMap';
import { Area, areaSales, areaYearTotals, latestSales, listable, municipalities, municipalityCounts, nationalSummary, years } from '@/lib/area';
import { Sale, dateShort, eurM2, loadMeta } from '@/lib/etn';
import SaleTable from '@/components/sale/SaleTable';
import { NB, grp, plural, regionSlug } from '@/lib/fmt';

const SITE = 'https://www.cenenepremicnin.com';

export function areaUrl(a: Area) {
  return a.kind === 'reg' ? `/regije/${a.slug}` : `/statistika/${a.slug}`;
}

export function areaTitle(a: Area) {
  return a.kind === 'reg' ? `Cene nepremičnin v regiji ${a.name}` : `Cene nepremičnin v občini ${a.name}`;
}

/** Search-result title and description, built from the page's own numbers (SERP check 20 Dec 2026:
 *  titles with the place, the year and the €/m² win the click; Google rewrote the old generic ones). */
export function areaMeta(a: Area): { title: string; description: string } {
  const meta = loadMeta();
  const y = Number(meta.newest_contract.slice(0, 4));
  const place = a.kind === 'reg' ? `${a.name} regija` : a.name;
  const { median } = areaSales(a, 0, 0);
  const totals = areaYearTotals(a).homes;
  const nYear = totals[y] ?? 0;
  const nAll = Object.values(totals).reduce((x, v) => x + v, 0);
  const sales = (n: number) => `${grp(n)} ${plural(n, ['prodaja', 'prodaji', 'prodaje', 'prodaj'])}`;
  const src = `Vir: GURS, ${dateShort(meta.export_date)}.`;
  if (median) {
    const change = median.prev ? (median.value / median.prev - 1) * 100 : null;
    const chg = change === null ? '' : ` (${change >= 0 ? '+' : '−'}${Math.abs(change).toLocaleString('sl-SI', { maximumFractionDigits: 1 })}${NB}%)`;
    const base = `Cene nepremičnin ${place} ${y}: stanovanja ${eurM2(median.value)}`;
    return {
      title: base.length + chg.length <= 64 ? base + chg : base,
      description:
        `${a.name}: stanovanja ${eurM2(median.value)}${median.prev ? ` (leto prej ${eurM2(median.prev)})` : ''}, ` +
        `mediana ${grp(median.n)} tržnih prodaj v zadnjih 12 mesecih. Od 2007 skupaj ${sales(nAll)}, vse na zemljevidu z naslovi in cenami. ${src}`,
    };
  }
  return {
    title: `Cene nepremičnin ${place} ${y}: ${sales(nYear)} stanovanj in hiš`,
    description: `${a.name}: ${sales(nYear)} stanovanj in hiš v letu ${y}, od 2007 skupaj ${sales(nAll)}. Vsaka z naslovom, ceno in datumom na zemljevidu. ${src}`,
  };
}

export default function AreaPage({ area }: { area: Area }) {
  const meta = loadMeta();
  const allYears = years();
  const newestYear = Number(meta.newest_contract.slice(0, 4));
  const defaultYear = newestYear;
  const totals = areaYearTotals(area);
  const homesTotal = allYears.reduce((n, y) => n + totals.homes[y], 0);
  const homesLast = totals.homes[defaultYear];
  const sales = areaSales(area);
  const inSel = (x: Sale) => (area.kind === 'ob' ? x.ob === area.name : x.reg === area.name);
  const latest = latestSales((x) => inSel(x) && listable(x), 10);
  const counts = municipalityCounts(defaultYear);
  const list = municipalities()
    .filter((m) => m.region === area.region && m.name !== area.name)
    .sort((x, y) => (counts[y.name] ?? 0) - (counts[x.name] ?? 0));
  const exportDate = dateShort(meta.export_date);
  const inArea = area.kind === 'reg' ? `v regiji ${area.name}` : `v občini ${area.name}`;

  const crumbs = [
    { name: 'Cene nepremičnin', url: '/' },
    ...(area.kind === 'ob' ? [{ name: area.region, url: `/regije/${regionSlug(area.region)}` }] : []),
    { name: area.name, url: areaUrl(area) },
  ];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: `${SITE}${c.url}` })),
  };

  return (
    <div className={s.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className={`${s.wrap} ${s.crumbs}`} aria-label="Drobtine">
        {crumbs.map((c, i) => (
          <span key={c.url}>
            {i < crumbs.length - 1 ? <a href={c.url}>{c.name}</a> : <span aria-current="page">{c.name}</span>}
          </span>
        ))}
      </nav>
      <SalesMapProvider
        initial={nationalSummary(defaultYear, 'homes')}
        years={allYears}
        yearTotals={totals}
        newestContract={meta.newest_contract}
        initialFocus={{ kind: area.kind, name: area.name, region: area.kind === 'ob' ? area.region : undefined, bb: area.bb }}
      >
        <MapHero
          title={areaTitle(area)}
          meta={
            <>
              Leta {defaultYear} (do {dateShort(meta.newest_contract)}) je GURS {inArea} vpisal <b>{grp(homesLast)}</b>{' '}
              {plural(homesLast, ['prodajo', 'prodaji', 'prodaje', 'prodaj'])} stanovanj in hiš; od leta 2007 skupaj{' '}
              <b>{grp(homesTotal)}</b> {plural(homesTotal, ['prodajo', 'prodaji', 'prodaje', 'prodaj'])}. Podatki GURS z dne {exportDate}.
              {sales.median ? (
                <span className={s.med}>
                  Tipična cena stanovanja: <b>{eurM2(sales.median.value)}</b>{' '}
                  <small>mediana {grp(sales.median.n)} tržnih prodaj v zadnjih 12 mesecih · <a href="#cena-m2">kako</a></small>
                </span>
              ) : null}
            </>
          }
        />
        <section className={`${s.wrap} ${s.sec}`}>
          <h2 className={s.h2}>Zadnje vpisane prodaje {inArea}</h2>
          <p className={s.lead}>
            Najnovejše tržne prodaje stanovanj in hiš v izvozu GURS z dne {exportDate}. Kliknite prodajo za vse podatke.
          </p>
          {latest.length ? <SaleTable sales={latest} place={area.kind === 'reg' ? 'ob' : 'none'} /> : (
            <p className={s.lead}>GURS od leta 2007 {inArea} ni vpisal tržne prodaje stanovanja ali hiše s ceno.</p>
          )}
        </section>
        <section className={`${s.wrap} ${s.sec} ${s.two}`}>
          <YearBars title={`Prodaje po letih ${inArea}`} />
          <div>
            <h2 className={s.h2}>{area.kind === 'reg' ? 'Občine v regiji' : `Druge občine v regiji ${area.region}`}</h2>
            <p className={s.lead}>Prodaje stanovanj in hiš v letu {defaultYear}, vse vpisane.</p>
            <ul className={s.oblist}>
              {list.map((m) => (
                <li key={m.slug}>
                  <a href={`/statistika/${m.slug}`}>{m.name}</a>
                  <span>{grp(counts[m.name] ?? 0)}</span>
                </li>
              ))}
            </ul>
            {area.kind === 'ob' ? (
              <p className={s.up}>
                <a href={`/regije/${regionSlug(area.region)}`}>Vse prodaje v regiji {area.region}</a>
              </p>
            ) : null}
          </div>
        </section>
      </SalesMapProvider>

      {sales.median ? (
        <section className={`${s.wrap} ${s.sec}`} id="cena-m2">
          <h2 className={s.h2}>Tipična cena stanovanja {inArea}</h2>
          <p className={s.big}>{eurM2(sales.median.value)}</p>
          <p className={s.lead}>
            Polovica od {grp(sales.median.n)} tržnih prodaj celih stanovanj med {dateShort(sales.median.from)} in{' '}
            {dateShort(sales.median.to)} je bila dražja, polovica cenejša. Vključene so novogradnje in rabljena stanovanja. To je
            naš izračun iz podatkov GURS; GURS za večja mesta objavlja svoje mediane samo za rabljena stanovanja, zato se
            številki razlikujeta za nekaj odstotkov. <a href="/o-podatkih">Več o izračunu</a>.
          </p>
        </section>
      ) : null}

      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>Zadnje prodaje stanovanj {inArea}</h2>
        <p className={s.lead}>
          Tržne prodaje celih stanovanj s svojo ceno, zato je cena na m² primerljiva. Iz izvoza GURS z dne {exportDate}: to
          niso prodaje v živo.
        </p>
        {sales.apartments.length ? (
          <SaleTable sales={sales.apartments} place={area.kind === 'reg' ? 'ob' : 'none'} />
        ) : (
          <p className={s.lead}>GURS od leta 2007 {inArea} ni vpisal tržne prodaje celega stanovanja s svojo ceno.</p>
        )}
      </section>

      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>Zadnje prodaje hiš {inArea}</h2>
        <p className={s.lead}>Tržne prodaje. Pri hišah cene na m² ne računamo, ker cena vključuje tudi zemljišče.</p>
        {sales.houses.length ? (
          <SaleTable sales={sales.houses} place={area.kind === 'reg' ? 'ob' : 'none'} />
        ) : (
          <p className={s.lead}>GURS od leta 2007 {inArea} ni vpisal tržne prodaje hiše s ceno.</p>
        )}
      </section>

      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>O podatkih</h2>
        <p className={s.upd}>
          Vse številke so iz Evidence trga nepremičnin Geodetske uprave RS (izvoz z dne {exportDate}). Štejemo vse vpisane
          prodaje; sezname prodaj kažemo le za tržne prodaje. Podatke posodobimo, ko GURS objavi nov izvoz, zato so zadnji
          tedni še nepopolni. <a href="/o-podatkih">Kako štejemo in kaj izpustimo</a>.
        </p>
      </section>
    </div>
  );
}

