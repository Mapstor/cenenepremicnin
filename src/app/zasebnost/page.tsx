import type { Metadata } from 'next';
import TextPage from '@/components/site/TextPage';
import ConsentLink from '@/components/site/ConsentLink';

export const metadata: Metadata = {
  title: { absolute: 'Politika zasebnosti | Cene Nepremičnin' },
  description: 'Katere podatke o obiskovalcih obdeluje stran Cene Nepremičnin (Google Analytics, Microsoft Clarity), zakaj in kako lahko prekličete privolitev za piškotke.',
  alternates: { canonical: '/zasebnost' },
};

export default function Page() {
  return (
    <TextPage title="Politika zasebnosti" updated="14. 12. 2026">
      <p>
        Upravljavec strani cenenepremicnin.com je Moving Data Systems d.o.o., Smolnik 62, 2342 Ruše, Slovenija. Za vprašanja o
        zasebnosti pišite na <a href="mailto:info@cenenepremicnin.com">info@cenenepremicnin.com</a>.
      </p>

      <h2>Na kratko</h2>
      <ul>
        <li>Za uporabo strani se ni treba prijaviti in ne zbiramo imen ali e-naslovov obiskovalcev.</li>
        <li>
          Google Analytics in Microsoft Clarity se naložita šele, ko v pasici izberete »Sprejmi«. Če izberete »Zavrni«, analitika
          ne teče.
        </li>
        <li>Na strani trenutno ni oglasov.</li>
      </ul>

      <h2>Gostovanje</h2>
      <p>
        Stran gostuje pri podjetju Vercel Inc. Ob vsakem obisku strežnik prejme tehnične podatke, ki jih pošlje vsak brskalnik
        (IP-naslov, vrsta brskalnika, zahtevana stran, čas). Vercel jih uporablja za delovanje in zaščito strani.
      </p>

      <h2>Analitika in piškotki</h2>
      <p>
        Za štetje obiskov uporabljamo Google Analytics 4 (Google Ireland Limited). Naloži se samo, če v pasici privolite. Takrat
        Google v vašem brskalniku nastavi piškotke <code>_ga</code> in <code>_ga_…</code> ter zbira podatke o obisku, kot so
        ogledane strani, vrsta naprave in približna lokacija. Google lahko podatke obdeluje tudi v ZDA. Podatkov ne uporabljamo
        za oglaševanje.
      </p>
      <p>
        Če privolite, uporabljamo tudi Microsoft Clarity (Microsoft Corporation), da vidimo, kako se strani uporabljajo: kam
        uporabniki kliknejo, kako daleč se pomaknejo in kje se zatikajo. Clarity pri tem posname potek obiska (premike, klike in
        pomike po strani), vnose v polja pa skrije. Nastavi piškotka <code>_clck</code> in <code>_clsk</code>. Podatke uporabljamo
        samo za izboljšave strani. Več v{' '}
        <a href="https://privacy.microsoft.com/sl-si/privacystatement" rel="noopener">Microsoftovi izjavi o zasebnosti</a>.
      </p>
      <p>
        Vašo izbiro (sprejmi ali zavrni) shranimo v vašem brskalniku, ne na našem strežniku. Privolitev lahko kadar koli
        prekličete: <ConsentLink />.
      </p>

      <h2>E-pošta</h2>
      <p>
        Če nam pišete, vaše sporočilo in e-naslov uporabimo samo za odgovor. Pošta za naslov info@cenenepremicnin.com gre prek
        storitve za posredovanje pošte pri ponudniku domene.
      </p>

      <h2>Podatki o prodajah na strani</h2>
      <p>
        Prodaje, ki jih kažemo, so javni podatki Evidence trga nepremičnin Geodetske uprave RS. Vsebujejo naslove in lastnosti
        prodanih nepremičnin ter cene, ne pa imen kupcev ali prodajalcev.
      </p>

      <h2>Vaše pravice</h2>
      <p>
        Imate pravico do dostopa do svojih podatkov, popravka, izbrisa, omejitve obdelave, ugovora in prenosljivosti. Pišite na
        info@cenenepremicnin.com. Pritožbo lahko vložite pri Informacijskem pooblaščencu RS (
        <a href="https://www.ip-rs.si/" rel="noopener">www.ip-rs.si</a>).
      </p>
      <p>Če bomo kdaj dodali oglase ali drugo analitiko, bomo to stran posodobili, preden začnejo delovati.</p>
    </TextPage>
  );
}
