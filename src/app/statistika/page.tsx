// National overview: typical apartment price per year, sales per year, regions and all 212
// municipalities. Our own medians (CLAUDE.md: own medians, labelled as our calculation).
import type { Metadata } from 'next';
import s from '@/app/home.module.css';
import { dateShort, eurM2, loadMeta } from '@/lib/etn';
import { grp, regionSlug } from '@/lib/fmt';
import { municipalities } from '@/lib/area';
import { MIN_RANK_N, MIN_YEAR_N, stats } from '@/lib/rankings';
import { Bars, Crumbs } from '@/components/stats/parts';

export const dynamic = 'force-static';

export function generateMetadata(): Metadata {
  const nat = stats().national;
  const y = loadMeta().newest_contract.slice(0, 4);
  const chg = nat.prevMed ? (nat.med / nat.prevMed - 1) * 100 : null;
  const c = chg === null ? '' : ` (${chg >= 0 ? '+' : '−'}${Math.abs(chg).toLocaleString('sl-SI', { maximumFractionDigits: 1 })}\u00a0%)`;
  return {
    title: { absolute: `Cene stanovanj v Sloveniji ${y}: ${eurM2(nat.med)}${c}` },
    description:
      `Tipična cena stanovanja v Sloveniji je ${eurM2(nat.med)}${nat.prevMed ? `, leto prej ${eurM2(nat.prevMed)}` : ''} (mediana ${grp(nat.n)} tržnih prodaj v zadnjih 12 mesecih). ` +
      'Cene po letih od 2007, po regijah in vseh 212 občinah. Izračun iz podatkov GURS.',
    alternates: { canonical: '/statistika' },
  };
}

export default function StatistikaPage() {
  const meta = loadMeta();
  const st = stats();
  const nat = st.national;
  const yTo = Number(meta.newest_contract.slice(0, 4));
  const full = st.years.find((r) => r.y === yTo - 1)!;
  const cur = st.years.find((r) => r.y === yTo)!;
  const change = nat.prevMed ? Math.round(((nat.med - nat.prevMed) / nat.prevMed) * 1000) / 10 : null;
  const byName = new Map(st.places.map((p) => [p.name, p]));
  const ranked = st.places.filter((p) => p.n >= MIN_RANK_N);
  const all = municipalities().sort((a, b) => a.name.localeCompare(b.name, 'sl'));
  const exportDate = dateShort(meta.export_date);
  const last12 = `${dateShort(nat.from)} – ${dateShort(nat.to)}`;

  return (
    <div className={s.page}>
      <Crumbs items={[{ name: 'Cene nepremičnin', url: '/' }, { name: 'Statistika', url: '/statistika' }]} />
      <section className={`${s.wrap} ${s.top}`}>
        <h1 className={s.h1big}>Statistika trga nepremičnin v Sloveniji</h1>
        <p className={s.lead}>
          Cene stanovanj in število prodaj po letih, regijah in občinah, iz vseh prodaj, ki jih je Geodetska uprava RS vpisala od
          leta 2007. Zadnji izvoz GURS: <b>{exportDate}</b>, zadnja pogodba v njem <b>{dateShort(meta.newest_contract)}</b>.
        </p>
        <div className={s.facts}>
          <div className={s.fact}>
            <span>Tipična cena stanovanja</span>
            <b>{eurM2(nat.med)}</b>
            <small>mediana {grp(nat.n)} tržnih prodaj, {last12}</small>
          </div>
          <div className={s.fact}>
            <span>Sprememba v 12 mesecih</span>
            <b>{change === null ? '–' : `${change > 0 ? '+' : ''}${String(change).replace('.', ',')} %`}</b>
            <small>{nat.prevMed ? `prejšnjih 12 mesecev: ${eurM2(nat.prevMed)}` : 'premalo podatkov za primerjavo'}</small>
          </div>
          <div className={s.fact}>
            <span>Prodana stanovanja {yTo - 1}</span>
            <b>{grp(full.apartments)}</b>
            <small>tržne prodaje; hiš: {grp(full.houses)}</small>
          </div>
          <div className={s.fact}>
            <span>Leto {yTo} do {dateShort(meta.newest_contract)}</span>
            <b>{grp(cur.apartments + cur.houses)}</b>
            <small>tržnih prodaj stanovanj in hiš; leto še ni končano</small>
          </div>
        </div>
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="po-letih">
        <h2 className={s.h2}>Cena stanovanj po letih</h2>
        <p className={s.lead}>
          Mediana cene na m² tržnih prodaj celih stanovanj s svojo ceno, po letu pogodbe. Leta, v katerih je GURS večino prodaj
          označil kot tržne z neustreznimi podatki (2020–2022), imajo premalo primerljivih cen; zanje mediane ne kažemo.
        </p>
        <Bars
          rows={st.years.map((r) => ({ label: String(r.y), value: r.medAll, part: r.y === yTo }))}
          fmt={(v) => grp(v)}
          empty="premalo podatkov"
        />
        <div className={s.tblwrap}>
          <table className={s.tblnum}>
            <thead>
              <tr><th>Leto</th><th>Prodana stanovanja</th><th className={s.hs}>Prodane hiše</th><th>Mediana €/m²</th><th className={s.hs}>Iz prodaj</th></tr>
            </thead>
            <tbody>
              {[...st.years].reverse().map((r) => (
                <tr key={r.y}>
                  <td><b>{r.y}</b>{r.y === yTo ? '*' : ''}</td>
                  <td>{grp(r.apartments)}</td>
                  <td className={s.hs}>{grp(r.houses)}</td>
                  <td>{r.medAll ? <b>{eurM2(r.medAll)}</b> : <span className={s.na}>premalo podatkov</span>}</td>
                  <td className={s.hs}>{grp(r.nAll)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={s.note}>
          * Leto {yTo} do {dateShort(meta.newest_contract)}. Mediano pokažemo, ko je v letu vsaj {grp(MIN_YEAR_N)} primerljivih prodaj. Vključene so novogradnje in rabljena
          stanovanja. GURS v svojih poročilih objavlja mediane samo za rabljena stanovanja; te so običajno za 3–8 % višje od
          naših. Štete so tržne prodaje (prodaja na prostem trgu ali javna dražba), ne glede na to, ali ima prodaja ceno.
        </p>
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="regije">
        <h2 className={s.h2}>Cene stanovanj po regijah</h2>
        <p className={s.lead}>Zadnjih 12 mesecev ({last12}), tržne prodaje stanovanj.</p>
        <div className={s.tblwrap}>
          <table className={s.tblnum}>
            <thead><tr><th>Regija</th><th>Mediana €/m²</th><th>Primerljive prodaje</th><th className={s.hs}>Prodana stanovanja</th></tr></thead>
            <tbody>
              {st.regions.map((r) => (
                <tr key={r.name}>
                  <td className={s.l}><a href={`/regije/${regionSlug(r.name)}`}>{r.name}</a></td>
                  <td><b>{eurM2(r.med)}</b></td>
                  <td>{grp(r.n)}</td>
                  <td className={s.hs}>{grp(r.sales)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${s.wrap} ${s.sec} ${s.two}`}>
        <div>
          <h2 className={s.h2}>Najdražje občine</h2>
          <p className={s.lead}>Mediana €/m² stanovanj, zadnjih 12 mesecev, občine z vsaj {MIN_RANK_N} primerljivimi prodajami.</p>
          <ol className={s.ranklist}>
            {ranked.slice(0, 10).map((p) => (
              <li key={p.name}><a href={`/statistika/${p.slug}`}>{p.name}</a><span>{eurM2(p.med)}</span></li>
            ))}
          </ol>
        </div>
        <div>
          <h2 className={s.h2}>Najcenejše občine</h2>
          <p className={s.lead}>Enako merilo, od najnižje mediane navzgor.</p>
          <ol className={s.ranklist}>
            {[...ranked].reverse().slice(0, 10).map((p) => (
              <li key={p.name}><a href={`/statistika/${p.slug}`}>{p.name}</a><span>{eurM2(p.med)}</span></li>
            ))}
          </ol>
          <p className={s.up}><a href="/lestvice">Vse lestvice</a></p>
        </div>
      </section>

      <section className={`${s.wrap} ${s.sec}`} id="obcine">
        <h2 className={s.h2}>Vse občine</h2>
        <p className={s.lead}>
          Tipična cena stanovanja v zadnjih 12 mesecih, kjer je bilo vsaj 10 primerljivih prodaj. Klik na občino odpre njen
          zemljevid prodaj, zadnje prodaje in cene.
        </p>
        <ul className={s.cols3}>
          {all.map((m) => {
            const p = byName.get(m.name);
            return (
              <li key={m.slug}>
                <a href={`/statistika/${m.slug}`}>{m.name}</a>
                {p ? <span>{eurM2(p.med)}</span> : <span className={s.na}>–</span>}
              </li>
            );
          })}
        </ul>
      </section>

      <section className={`${s.wrap} ${s.sec}`}>
        <h2 className={s.h2}>Kako računamo</h2>
        <p className={s.upd}>
          Vse številke so iz Evidence trga nepremičnin Geodetske uprave RS (izvoz z dne {exportDate}). Ceno na m² računamo samo
          za tržne prodaje celih stanovanj, ki imajo svojo ceno (ne skupaj z garažo ali drugimi deli) in jih GURS ni označil kot
          prodaje z neustreznimi podatki. Mediana je srednja vrednost: polovica prodaj je bila dražja, polovica cenejša.{' '}
          <a href="/o-podatkih">Več o podatkih</a>.
        </p>
      </section>
    </div>
  );
}
