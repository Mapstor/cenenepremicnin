// One sale with everything we hold about it. Built on first visit and cached until the next deploy.
// Not indexed: 600.000 near-identical pages would read as thin to Google; the place pages carry the search.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import s from '@/app/home.module.css';
import { years } from '@/lib/area';
import { Sale, area, dateLong, describe, eur, eurM2, loadMeta, shareLabel, typeLabel } from '@/lib/etn';
import { obcinaSlug, regionSlug } from '@/lib/fmt';
import { LAND_KIND, MARKET_STATUS, SALE_KIND, findSale, noM2Reason } from '@/lib/sale';
import SaleMap from '@/components/sale/SaleMap';

export const dynamicParams = true;
export const dynamic = 'force-static';
export function generateStaticParams() {
  return [];
}

type P = { params: Promise<{ leto: string; id: string }> };

async function load(params: P['params']): Promise<Sale | null> {
  const { leto, id } = await params;
  const y = Number(leto), n = Number(id);
  if (!years().includes(y) || !Number.isInteger(n)) return null;
  return findSale(y, n);
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const place = (x: Sale) => x.addr || (x.ko ? `k. o. ${x.ko}` : x.ob);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const x = await load(params);
  if (!x) return { robots: { index: false } };
  const title = `${cap(describe(x))}, ${place(x)}: ${x.p ? eur(x.p) : 'prodaja'} (${dateLong(x.d)})`;
  return {
    title: { absolute: `${title} | Cene Nepremičnin` },
    description: `Prodaja iz Evidence trga nepremičnin GURS: ${describe(x)}, ${place(x)}, ${x.ob}. Cena, datum, deli stavbe in zemljišča.`,
    robots: { index: false, follow: true },
  };
}

function Fact(props: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className={s.fact}>
      <span>{props.label}</span>
      <b>{props.value}</b>
      {props.note ? <small>{props.note}</small> : null}
    </div>
  );
}

export default async function SalePage({ params }: P) {
  const x = await load(params);
  if (!x) notFound();
  const meta = loadMeta();
  const y = x.d.slice(0, 4);
  const allParts = x.parts.length + x.land.length;
  return (
    <div className={s.page}>
      <nav className={`${s.wrap} ${s.crumbs}`} aria-label="Drobtine">
        <span><a href="/">Cene nepremičnin</a></span>
        <span><a href={`/regije/${regionSlug(x.reg)}`}>{x.reg}</a></span>
        <span><a href={`/statistika/${obcinaSlug(x.ob)}`}>{x.ob}</a></span>
        <span aria-current="page">Prodaja {x.id}</span>
      </nav>

      <section className={`${s.wrap} ${s.sec}`} style={{ paddingTop: 16 }}>
        <h1 className={s.h1big}>{cap(describe(x))}, {place(x)}</h1>
        <p className={s.lead}>
          {x.ob}, regija {x.reg}. Pogodba z dne {dateLong(x.d)}, vpisana v Evidenco trga nepremičnin Geodetske uprave RS.
        </p>
        <div className={s.facts}>
          <Fact label="Cena" value={x.p ? eur(x.p) : 'ni podatka'} note={allParts > 1 ? 'cena cele pogodbe' : undefined} />
          <Fact label="Datum pogodbe" value={dateLong(x.d)} />
          <Fact label="Cena na m²" value={x.eurm2 ? eurM2(x.eurm2) : '–'} note={x.eurm2 ? 'stanovanje, cela pogodba' : noM2Reason(x)} />
          <Fact label="Vrsta posla" value={x.m ? 'tržna prodaja' : 'netržna prodaja'} note={SALE_KIND[x.k] ?? undefined} />
        </div>
      </section>

      {x.ll ? (
        <section className={`${s.wrap} ${s.sec}`}>
          <h2 className={s.h2}>Lokacija</h2>
          <SaleMap lat={x.ll[0]} lon={x.ll[1]} />
          <p className={s.lead} style={{ marginTop: 10 }}>
            <a href={`/?leto=${y}#zemljevid`}>Vse prodaje leta {y} na zemljevidu</a> ·{' '}
            <a href={`/statistika/${obcinaSlug(x.ob)}`}>Cene in prodaje v občini {x.ob}</a>
          </p>
        </section>
      ) : null}

      {x.parts.length ? (
        <section className={`${s.wrap} ${s.sec}`}>
          <h2 className={s.h2}>Deli stavbe v pogodbi</h2>
          <table className={s.tbl}>
            <thead>
              <tr><th>Vrsta</th><th>Naslov</th><th className={s.num}>Površina</th><th className={s.num}>Zgrajeno</th><th>Delež</th><th className={s.num}>Cena dela</th></tr>
            </thead>
            <tbody>
              {x.parts.map((p, i) => (
                <tr key={i}>
                  <td className={s.place}>
                    {cap(typeLabel(p.t))}{p.new ? ', novogradnja' : ''}
                    {p.rooms || p.fl ? <small>{[p.rooms ? `sob: ${p.rooms}` : '', p.fl ? `nadstropje: ${p.fl}` : ''].filter(Boolean).join(', ')}</small> : null}
                  </td>
                  <td>{p.addr || '–'}<small className={s.sub}>k. o. {p.ko} ({p.kos})</small></td>
                  <td className={s.num}>{p.a ? area(p.a) : '–'}</td>
                  <td className={s.num}>{p.y ?? '–'}</td>
                  <td>{!p.sh || p.sh === '1' || p.sh === '1/1' ? 'cel del' : `${p.sh} ${shareLabel(p.sh) ? `(${shareLabel(p.sh)})` : ''}`}</td>
                  <td className={s.num}>{p.pr ? eur(p.pr) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {x.land.length ? (
        <section className={`${s.wrap} ${s.sec}`}>
          <h2 className={s.h2}>Zemljišča v pogodbi</h2>
          <table className={s.tbl}>
            <thead>
              <tr><th>Vrsta zemljišča</th><th>Katastrska občina</th><th className={s.num}>Površina parcele</th><th>Prodani delež</th></tr>
            </thead>
            <tbody>
              {x.land.map((l, i) => (
                <tr key={i}>
                  <td className={s.place}>{cap(LAND_KIND[l.v] ?? 'zemljišče')}</td>
                  <td>{l.ko}</td>
                  <td className={s.num}>{l.a ? area(l.a) : '–'}</td>
                  <td>{!l.sh || l.sh === '1' || l.sh === '1/1' ? 'cela parcela' : l.sh}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>Podatki o poslu</h2>
        <ul className={s.dl}>
          <li><span>Tržnost po GURS</span><b>{MARKET_STATUS[x.st] ?? x.st}</b></li>
          <li><span>Vrsta kupoprodajnega posla</span><b>{SALE_KIND[x.k] ?? x.k}</b></li>
          <li><span>Število delov v pogodbi</span><b>{x.parts.length} {x.parts.length === 1 ? 'del stavbe' : 'delov stavb'}, {x.land.length} {x.land.length === 1 ? 'zemljišče' : 'zemljišč'}</b></li>
          <li><span>ID posla v Evidenci trga nepremičnin</span><b>{x.id}</b></li>
          <li><span>Vir</span><b>GURS, izvoz z dne {dateLong(meta.export_date)}</b></li>
        </ul>
        <p className={s.upd}>
          Podatke vpisuje in popravlja Geodetska uprava RS. Če je pri prodaji kaj narobe, nam pišite na{' '}
          <a href="mailto:info@cenenepremicnin.com">info@cenenepremicnin.com</a> z ID posla. <a href="/o-podatkih">Kako beremo podatke</a>.
        </p>
      </section>
    </div>
  );
}
