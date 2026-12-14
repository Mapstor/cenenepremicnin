// Table of sales; every row opens the sale's own page.
import s from '@/app/home.module.css';
import { Sale, dateShort, describe, eur, eurM2 } from '@/lib/etn';
import { earlierLabel, saleUrl } from '@/lib/sale';

export default function SaleTable(props: { sales: Sale[]; place?: 'ob' | 'reg' | 'none'; compact?: boolean }) {
  const place = props.place ?? 'ob';
  return (
    <table className={`${s.tbl} ${props.compact ? s.tblc : ''}`}>
      <thead>
        <tr><th>Datum</th><th>Kje</th>{props.compact ? null : <th>Kaj</th>}<th className={s.num}>Cena</th></tr>
      </thead>
      <tbody>
        {props.sales.map((x) => {
          const where = x.addr || x.ko || x.ob;
          const extra = place === 'ob' ? (x.addr && !x.addr.includes(x.ob) ? x.ob : '') : place === 'reg' ? '' : '';
          return (
            <tr key={x.id} className={s.row}>
              <td>{dateShort(x.d)}</td>
              <td className={s.place}>
                <a href={saleUrl(x)} className={s.rowlink}>{where}</a>
                {extra ? <small>{extra}</small> : null}
                {props.compact ? <small>{describe(x)}</small> : null}
                {props.compact && earlierLabel(x) ? <small className={s.prev}>{earlierLabel(x)}</small> : null}
              </td>
              {props.compact ? null : <td>{describe(x)}{earlierLabel(x) ? <small className={s.prev}>{earlierLabel(x)}</small> : null}</td>}
              <td className={`${s.num} ${s.strong}`}>
                {eur(x.p ?? 0)}
                {x.eurm2 ? <small className={s.sub}>{eurM2(x.eurm2)}</small> : null}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
