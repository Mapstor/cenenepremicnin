import type { Metadata } from 'next';
import s from './home.module.css';
import {
  dateLong, dateShort, describe, eur, eurM2, extras, geo, placeName, slugify, typeLabel, area,
} from '@/lib/etn';
import { getHomeData } from '@/lib/home';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Cene nepremičnin: vse prodaje v Sloveniji od leta 2007',
  description:
    'Vsaka prodaja stanovanja, hiše in zemljišča v Sloveniji od leta 2007, po podatkih Geodetske uprave RS. Zadnje prodaje, prodaje po regijah in občinah.',
  alternates: { canonical: '/' },
};

const NB = ' ';

export default function HomePage() {
  const d = getHomeData();
  const hero = d.hero;
  const heroVerb = hero.t === 'hisa' ? 'prodana hiša' : 'prodano stanovanje';
  const regionMax = Object.fromEntries(d.regions.map((r) => [r.name, r.sales[0]]));

  return (
    <div style={{ background: '#fbfbfa', color: '#1a2230' }}>
      {/* Hero: the newest sale, and the last 40 sales dropping onto the map in date order */}
      <section className={`${s.wrap} ${s.hero}`}>
        <div>
          <h1 className={s.h1}>
            {dateLong(hero.d)} je bilo {heroVerb} za <span className={s.red}>{eur(hero.p ?? 0)}</span>.
          </h1>
          <p className={s.heroText}>
            {placeName(hero)}. To je zadnja prodaja stanovanja ali hiše v Evidenci trga nepremičnin. Na zemljevidu je
            zadnjih {d.pins.length} prodaj, od {dateShort(d.pinsFrom)} do {dateShort(d.pinsTo)}, v vrstnem redu, kot so
            bile sklenjene.
          </p>
          <form className={s.search} action="/iskanje" method="get" role="search">
            <label htmlFor="q">Prodaje na naslovu ali v kraju</label>
            <div className={s.searchRow}>
              <input id="q" name="q" type="search" placeholder="npr. Dunajska cesta, Ljubljana" />
              <button type="submit">Išči</button>
            </div>
          </form>
        </div>
        <figure style={{ margin: 0 }}>
          <svg
            className={s.map}
            viewBox={`0 0 ${geo.width} ${geo.height}`}
            role="img"
            aria-label={`Občine Slovenije in lokacije zadnjih ${d.pins.length} prodaj stanovanj in hiš`}
          >
            <path d={geo.obcine} fill="#fff" stroke="#c5ccd6" strokeWidth={1} />
            <path d={geo.outline} fill="none" stroke="#1a2230" strokeWidth={2.5} />
            {d.pins.filter((p) => !p.newest).map((p) => (
              <rect key={p.id} className={s.drop} style={{ animationDelay: `${p.delay}s` }}
                x={p.x - 6} y={p.y - 6} width={12} height={12} fill="#1a2230" />
            ))}
            {d.heroXY && (
              <>
                <circle className={s.ring} cx={d.heroXY[0]} cy={d.heroXY[1]} r={9} fill="none" stroke="#c8102e" strokeWidth={3} />
                <rect className={s.drop} style={{ animationDelay: '2.8s' }}
                  x={d.heroXY[0] - 9} y={d.heroXY[1] - 9} width={18} height={18} fill="#c8102e" />
              </>
            )}
          </svg>
          <figcaption className={s.legend}>
            <span><span className={s.sq} style={{ background: '#1a2230' }} />prodaja stanovanja ali hiše</span>
            <span><span className={s.sq} style={{ background: '#c8102e' }} />zadnja prodaja</span>
            <span>Meje občin: GURS</span>
          </figcaption>
        </figure>
      </section>

      {/* Sales by statistical region */}
      <section id="regije" className={`${s.wrap} ${s.section}`}>
        <h2 className={s.h2}>Prodaje po regijah</h2>
        <p className={s.lead}>
          Zadnja prodaja stanovanja ali hiše v vsaki od 12 statističnih regij. Spodaj so po tri zadnje.
        </p>
        <figure className={s.regMap}>
          <svg className={s.map} viewBox={`0 0 ${geo.width} ${geo.height}`} role="img"
            aria-label="Zemljevid 12 statističnih regij Slovenije z zadnjo ceno prodaje v vsaki regiji">
            {Object.entries(geo.regions).map(([name, path]) => (
              <path key={name} d={path} fill="#fff" stroke="#1a2230" strokeWidth={2.5} />
            ))}
            {Object.entries(geo.labels).map(([name, [x, y]]) => {
              const lines = name.includes(' ') || name.length > 13 ? splitName(name) : [name];
              const top = y - lines.length * 13;
              const sale = regionMax[name];
              return (
                <text key={name} className={s.regLab} textAnchor="middle">
                  {lines.map((l, i) => <tspan key={l} x={x} y={top + i * 26 + 8}>{l}</tspan>)}
                  {sale?.p ? (
                    <tspan x={x} y={top + lines.length * 26 + 10} fill="#c8102e" fontWeight={800}>{eur(sale.p)}</tspan>
                  ) : null}
                </text>
              );
            })}
          </svg>
          <figcaption className={s.legend}>
            <span className={s.wide}>Rdeča številka: cena zadnje prodaje v regiji.</span>
            <span>Statistične regije: SURS. Meje: GURS.</span>
          </figcaption>
        </figure>
        <nav className={s.chips} aria-label="Regije">
          {d.regions.map((r) => <a key={r.name} href={`#r-${slugify(r.name)}`}>{r.name}</a>)}
        </nav>
        <div className={s.cards}>
          {d.regions.map((r) => (
            <div key={r.name} id={`r-${slugify(r.name)}`} className={s.card}>
              <h3><a href={`/regije/${slugify(r.name)}`}>{r.name}</a></h3>
              <ol className={s.cardList}>
                {r.sales.map((sale, i) => (
                  <li key={sale.id} className={s.cardItem}>
                    <span className={s.sq} style={{ background: i === 0 ? '#c8102e' : '#1a2230', width: 9, height: 9 }} />
                    <span>
                      <a href={`/prodaja/${sale.id}`} style={{ fontWeight: 600 }}>{placeName(sale)}</a>
                      <small>{dateShort(sale.d)}, {describe(sale)}</small>
                    </span>
                    <span className={s.price}>{eur(sale.p ?? 0)}</span>
                  </li>
                ))}
              </ol>
              <p style={{ margin: '6px 0 8px', fontSize: 15 }}>
                <a href={`/regije/${slugify(r.name)}`} style={{ fontWeight: 600 }}>Vse prodaje: {r.name}</a>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Latest sales */}
      <section id="prodaje" className={`${s.wrap} ${s.section}`}>
        <h2 className={s.h2}>Zadnje prodaje stanovanj in hiš</h2>
        <p className={s.lead}>
          Prodaje na prostem trgu in na dražbah, najnovejše na vrhu. Cena na m² je navedena samo za stanovanja, ki so
          bila prodana v celoti in brez drugih delov za isto ceno.
        </p>
        <div className={s.tableBox}>
          <table className={s.table}>
            <thead>
              <tr>
                <th scope="col" style={{ width: '12%' }}>Datum</th>
                <th scope="col" style={{ width: '11%' }}>Vrsta</th>
                <th scope="col" style={{ width: '35%' }}>Naslov</th>
                <th scope="col" className={s.num} style={{ width: '10%' }}>Površina</th>
                <th scope="col" className={s.num} style={{ width: '13%' }}>Cena</th>
                <th scope="col" className={s.num} style={{ width: '10%' }}>€/m²</th>
                <th scope="col" className={s.num} style={{ width: '9%' }}>Zgrajeno</th>
              </tr>
            </thead>
            <tbody>
              {d.latest.map((sale, i) => {
                const lead = sale.parts[0];
                const extra = extras(sale);
                return (
                  <tr key={sale.id}>
                    <td>{dateShort(sale.d)}</td>
                    <td>{cap(typeLabel(sale.t))}</td>
                    <th scope="row" style={{ fontWeight: 600 }}>
                      <a href={`/prodaja/${sale.id}`}>{placeName(sale)}</a>
                      <span className={s.phoneMeta}>{dateShort(sale.d)}, {describe(sale)}</span>
                      {extra ? <small className={s.wide}>{extra}</small> : null}
                    </th>
                    <td className={s.num}>{lead?.a ? area(lead.a) : '–'}</td>
                    <td className={s.num} style={{ fontWeight: 800, color: i === 0 ? '#c8102e' : undefined }}>{eur(sale.p ?? 0)}</td>
                    <td className={s.num}>{/* only where build_etn.py allows it, see CLAUDE.md */}{sale.eurm2 ? eurM2(sale.eurm2).replace(`${NB}€/m²`, '') : '–'}</td>
                    <td className={s.num}>{lead?.y ?? '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p style={{ margin: '14px 0 0', fontSize: 16 }}><a href="/prodaje" style={{ fontWeight: 600 }}>Vse prodaje</a></p>
      </section>

      {/* New builds */}
      <section id="novogradnje" className={`${s.wrap} ${s.section}`}>
        <h2 className={s.h2}>Novogradnje</h2>
        <p className={s.lead}>Zadnje prodaje stanovanj in hiš, zgrajenih v letu pred prodajo ali pozneje.</p>
        <div className={s.nb}>
          {d.newBuilds.map((sale, i) => (
            <a key={sale.id} href={`/prodaja/${sale.id}`}>
              <div className={s.nbPrice} style={{ color: i === 0 ? '#c8102e' : undefined }}>{eur(sale.p ?? 0)}</div>
              <div className={s.nbAddr}>{placeName(sale)}</div>
              <div className={s.muted} style={{ marginTop: 4, fontSize: 14 }}>{dateShort(sale.d)}, {describe(sale)}</div>
            </a>
          ))}
        </div>
      </section>

      {/* Years */}
      <section id="leta" className={`${s.wrap} ${s.section}`} style={{ paddingBottom: 48 }}>
        <h2 className={s.h2} style={{ marginBottom: 16 }}>Prodaje po letih, 2007–{d.years[d.years.length - 1]}</h2>
        <nav className={s.rulerBox} aria-label="Leta">
          <div className={s.ruler}>
            {d.years.map((y, i) => (
              <a key={y} href={`/prodaje/${y}`}
                className={i === d.years.length - 1 ? s.current : y % 5 === 2 ? s.major : undefined}>{y}</a>
            ))}
          </div>
        </nav>
        <p className={s.muted} style={{ margin: '18px 0 0', fontSize: 15, lineHeight: 1.6 }}>
          Vir: Geodetska uprava Republike Slovenije, Evidenca trga nepremičnin. Podatki z dne {dateShort(d.exportDate)};
          zadnja vpisana pogodba je z dne {dateShort(d.newestContract)}. Prodajalci prodajo sporočijo do 15. v naslednjem
          mesecu, zato so zadnji tedni še nepopolni.
        </p>
      </section>
    </div>
  );
}

function splitName(name: string): string[] {
  if (name.includes(' ')) return name.split(' ');
  if (name.includes('-')) {
    const [a, b] = name.split('-');
    return [`${a}-`, b];
  }
  const cut = name.indexOf('slovenska');
  return cut > 0 ? [`${name.slice(0, cut)}-`, name.slice(cut)] : [name];
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
