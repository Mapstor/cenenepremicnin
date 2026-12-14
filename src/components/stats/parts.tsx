// Shared pieces of the statistics and ranking pages: breadcrumbs, a bar chart per year, a ranked
// sales table. Server components, no JavaScript in the browser.
import s from '@/app/home.module.css';
import { Sale, dateShort, describe, eur, eurM2 } from '@/lib/etn';
import { earlierLabel, saleUrl } from '@/lib/sale';

const SITE = 'https://www.cenenepremicnin.com';

export function Crumbs({ items }: { items: { name: string; url: string }[] }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: `${SITE}${c.url}` })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className={`${s.wrap} ${s.crumbs}`} aria-label="Drobtine">
        {items.map((c, i) => (
          <span key={c.url}>{i < items.length - 1 ? <a href={c.url}>{c.name}</a> : <span aria-current="page">{c.name}</span>}</span>
        ))}
      </nav>
    </>
  );
}

/** Vertical bars, one per year. The numbers are also in the table under it, so the chart is hidden from screen readers. */
export function Bars(props: { rows: { label: string; value: number | null; part?: boolean }[]; fmt: (v: number) => string; color?: string; empty?: string }) {
  const max = Math.max(...props.rows.map((r) => r.value ?? 0));
  return (
    <div className={s.bars} aria-hidden="true">
      {props.rows.map((r) => (
        <div key={r.label} className={`${s.bar}${r.part ? ` ${s.part}` : ''}`}>
          {r.value === null ? (
            <em title={props.empty}>–</em>
          ) : (
            <>
              <b>{props.fmt(r.value)}</b>
              <span style={{ ['--f' as string]: Math.max(0.03, r.value / max), background: props.color ?? '#203a8f' }} />
            </>
          )}
          <i>{/^\d{4}$/.test(r.label) ? <><span className={s.cent}>{r.label.slice(0, 2)}</span>{r.label.slice(2)}</> : r.label}</i>
        </div>
      ))}
    </div>
  );
}

/** Sales with their rank: #, place, what, date, price. Every row opens the sale. */
export function RankTable({ sales, byYear = false }: { sales: Sale[]; byYear?: boolean }) {
  return (
    <table className={`${s.tbl} ${s.rank}`}>
      <thead>
        <tr><th>{byYear ? 'Leto' : '#'}</th><th>Kje</th><th>Kaj</th><th>Datum</th><th className={s.num}>Cena</th></tr>
      </thead>
      <tbody>
        {sales.map((x, i) => (
          <tr key={x.id} className={s.row}>
            <td className={s.rk}>{byYear ? x.d.slice(0, 4) : i + 1}</td>
            <td className={s.place}>
              <a href={saleUrl(x)} className={s.rowlink}>{x.addr || x.ko}</a>
              {x.addr && x.addr.includes(x.ob) ? null : <small>občina {x.ob}</small>}
            </td>
            <td>{describe(x)}{earlierLabel(x) ? <small className={s.prev}>{earlierLabel(x)}</small> : null}</td>
            <td>{dateShort(x.d)}</td>
            <td className={`${s.num} ${s.strong}`}>
              {eur(x.p ?? 0)}
              {x.eurm2 ? <small className={s.sub}>{eurM2(x.eurm2)}</small> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
