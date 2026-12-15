import type { Metadata } from 'next';
import TextPage from '@/components/site/TextPage';
import { dateShort, loadMeta } from '@/lib/etn';
import { grp } from '@/lib/fmt';

export const metadata: Metadata = {
  title: { absolute: 'O podatkih: kako štejemo prodaje nepremičnin | Cene Nepremičnin' },
  description:
    'Od kod so podatki o prodajah nepremičnin (GURS, Evidenca trga nepremičnin), kaj štejemo, kaj je tržna prodaja, kdaj računamo ceno na m² in kako smo številke preverili.',
  alternates: { canonical: '/o-podatkih' },
};

export default function Page() {
  const meta = loadMeta();
  const check = Object.entries(meta.gurs_check ?? {});
  return (
    <TextPage title="O podatkih" updated="13. 12. 2026">
      <p>
        Vse prodaje na strani so iz Evidence trga nepremičnin (ETN), ki jo vodi Geodetska uprava Republike Slovenije (GURS).
        Prodajalci morajo vsako prodajo sporočiti do 15. v naslednjem mesecu. Trenutni podatki so iz izvoza GURS z dne{' '}
        <b>{dateShort(meta.export_date)}</b>; zadnja pogodba v njem je z dne {dateShort(meta.newest_contract)}. Skupaj je to{' '}
        <b>{grp(meta.sales)}</b> prodaj od leta 2007.
      </p>

      <h2>Kdaj pridejo nove prodaje</h2>
      <p>
        GURS izvoz objavlja v nerednih razmikih. Vsak teden samodejno preverimo, ali je na voljo nov izvoz, in takrat posodobimo
        stran. Zato prodaje na strani niso »v živo« in zadnji tedni pred izvozom so vedno še nepopolni.
      </p>

      <h2>Kaj štejemo</h2>
      <ul>
        <li>
          <b>Ena pogodba je ena prodaja.</b> GURS isto pogodbo pogosto vpiše v izvoze več let; vsako pogodbo štejemo enkrat, v
          njeni zadnji različici, in jo uvrstimo v leto sklenitve pogodbe.
        </li>
        <li>Štejemo osnovne kupoprodajne pogodbe, ne pa aneksov.</li>
        <li>
          <b>Števila in vsote zajemajo vse vpisane prodaje</b>, tudi tiste, ki jih GURS ne šteje za tržne (na primer med
          sorodniki).
        </li>
        <li>
          <b>Sezname prodaj s cenami kažemo samo za tržne prodaje</b>: posle, ki jih GURS označi kot tržne (tudi tiste z
          oznako »neustrezni podatki« in še nepreverjene), sklenjene kot prosta prodaja ali javna dražba.
        </li>
        <li>
          Kadar ena pogodba zajema več delov (stanovanje, garažo, parkirni mesti), je navedena cena cele pogodbe in to tudi
          zapišemo.
        </li>
        <li>Prodaj, ki so videti nenavadne, ne brišemo tiho: ostanejo, z oznako, kadar jo potrebujejo.</li>
      </ul>

      <h2>Cena na m²</h2>
      <p>
        Ceno na m² računamo samo za stanovanja, in sicer kadar je bilo prodano celo stanovanje, ima svojo ceno (ni del skupne
        cene z drugimi deli) in GURS posla ni označil, da ima neustrezne podatke. Pri hišah cene na m² ne računamo, ker cena
        vključuje zemljišče; kažemo ceno, površino in zemljišče.
      </p>
      <h2>Tipična cena stanovanja</h2>
      <p>
        Na straneh regij in občin je tipična cena stanovanja mediana cen na m² tržnih prodaj celih stanovanj v zadnjih 12
        mesecih pred zadnjo pogodbo v izvozu: polovica prodaj je bila dražja, polovica cenejša. Vključene so novogradnje in
        rabljena stanovanja. Kjer je bilo v tem času manj kot 10 takih prodaj, mediane ne kažemo.
      </p>
      <p>
        To je naš izračun. GURS v svojih poročilih objavlja mediane za rabljena stanovanja v večjih mestih, ki so bile pri naših
        preverjanjih za 3 do 8 % višje od naših, ker GURS uporablja drugačen izbor poslov. Za uradno številko glejte poročila
        GURS o trgu nepremičnin.
      </p>

      <h2>Lokacija na zemljevidu</h2>
      <p>
        Vsaka pika je ena prodaja na lokaciji, ki jo poda GURS. Pri starejših prodajah, zlasti pred letom 2010, lokacija pogosto
        manjka; take prodaje štejemo, na zemljevidu pa jih ni. Legenda pod zemljevidom pove, koliko jih manjka.
      </p>

      <h2>Preverjanje z GURS</h2>
      <p>Število prodaj stanovanj in hiš smo primerjali z letnimi poročili GURS o slovenskem trgu nepremičnin:</p>
      <table>
        <thead>
          <tr><th>Leto</th><th>Stanovanja (mi)</th><th>Stanovanja (GURS)</th><th>Hiše (mi)</th><th>Hiše (GURS)</th></tr>
        </thead>
        <tbody>
          {check.map(([y, c]) => (
            <tr key={y}>
              <td>{y}</td>
              <td>{grp(c.apartments)}</td>
              <td>{grp(c.gurs_apartments)}</td>
              <td>{grp(c.houses)}</td>
              <td>{grp(c.gurs_houses)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Za leta 2021 do 2024 so razlike pod 2 %. Za leto 2025 je GURS objavil začasne številke; naše so višje (stanovanja za
        3,5 %, hiše za 1,9 %), verjetno zato, ker so bile v novejšem izvozu vpisane še poznejše prodaje.
      </p>

      <h2>Viri in licenca</h2>
      <ul>
        <li>
          Geodetska uprava Republike Slovenije, Evidenca trga nepremičnin, kupoprodajni posli 2007–
          {meta.newest_contract.slice(0, 4)}, stanje {dateShort(meta.export_date)} (
          <a href="https://ipi.eprostor.gov.si/jgp/data" rel="noopener">Javni geodetski podatki</a>)
        </li>
        <li>Geodetska uprava Republike Slovenije, Register prostorskih enot, meje občin, 2026</li>
        <li>Statistični urad Republike Slovenije, statistične regije</li>
        <li>Podlaga zemljevida: OpenFreeMap, © OpenMapTiles, © sodelavci OpenStreetMap</li>
      </ul>
      <p>
        Podatki Geodetske uprave RS so informacije javnega značaja in so na voljo pod licenco{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/deed.sl" rel="license noopener">Creative Commons Priznanje
        avtorstva 4.0 (CC BY 4.0)</a>, ki dovoljuje tudi komercialno uporabo ob navedbi vira. Navedba vira na vsaki strani
        (v nogi) obsega ustanovo, vrsto podatkov in datum stanja zbirke, kot zahtevajo{' '}
        <a href="https://www.e-prostor.gov.si/fileadmin/struktura/EGP/preberi_me.pdf" rel="noopener">splošni pogoji
        uporabe geodetskih podatkov</a>.
      </p>
      <p>
        <b>Podatke smo spremenili.</b> Iz izvoza GURS smo izbrali osnovne pogodbe, združili letne datoteke, pretvorili
        koordinate, povezali prodaje iste nepremičnine in izračunali cene na m² ter mediane po pravilih, opisanih zgoraj. Te
        izračune smo naredili sami; GURS zanje ne odgovarja in strani ne podpira. Podatkov o pogodbenih strankah (kupcih in
        prodajalcih) GURS ne objavlja in jih tudi mi nimamo.
      </p>
      <p>
        GURS podatke daje na voljo takšne, kot so, in ne jamči za njihovo popolnost ali pravilnost. Enako velja za to stran: v
        evidenci so lahko napake, zadnji tedni pred izvozom pa še niso v celoti vpisani, ker zavezanci prodaje sporočajo do 15.
        v naslednjem mesecu.
      </p>
    </TextPage>
  );
}
