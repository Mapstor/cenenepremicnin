import ConsentLink from './ConsentLink';
import { dateShort, loadMeta } from '@/lib/etn';

// Site footer, look G. Names the source and the real operator (trust frame, Raptive standard).
export default function SiteFooter() {
  const year = new Date().getFullYear();
  const exportDate = dateShort(loadMeta().export_date);
  return (
    <footer style={{ borderTop: '1px solid #dfe3e9', background: '#fff', color: '#3a4453' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 24px 36px', fontSize: 14, lineHeight: 1.6 }}>
        <p style={{ margin: 0 }}>
          Vir podatkov: Geodetska uprava Republike Slovenije,{' '}
          <a href="https://www.gov.si/teme/trg-nepremicnin/" rel="noopener">Evidenca trga nepremičnin</a>, stanje {exportDate};
          meje občin: Geodetska uprava Republike Slovenije, Register prostorskih enot, 2026; statistične regije: Statistični urad
          Republike Slovenije. Podatki so objavljeni pod licenco{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/deed.sl" rel="license noopener">CC BY 4.0</a>. Podatke smo
          izbrali, povezali in preračunali (cene na m², mediane, pretekle prodaje); izračuni so naši, ne GURS. Stran ni
          povezana z Geodetsko upravo RS. Kadar ena pogodba zajema več delov, je navedena cena cele pogodbe.
        </p>
        <p style={{ margin: '8px 0 0' }}>
          © {year} Cene Nepremičnin, Marko Visic, Moving Data Systems d.o.o., Smolnik 62, 2342 Ruše
        </p>
        <p className="cn-foot-links" style={{ margin: '8px 0 0', display: 'flex', flexWrap: 'wrap', gap: '0 18px' }}>
          <a href="/statistika">Statistika</a>
          <a href="/lestvice">Lestvice</a>
          <a href="/o-podatkih">O podatkih</a>
          <a href="/o-nas">O nas</a>
          <a href="/kontakt">Kontakt</a>
          <a href="/zasebnost">Zasebnost</a>
          <a href="/pogoji-uporabe">Pogoji uporabe</a>
          <ConsentLink />
        </p>
      </div>
    </footer>
  );
}
