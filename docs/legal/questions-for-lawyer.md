# Pitanja za pravnika

> **2026-12-07.** Pitanja na koja treba odgovoriti pre pravih klijenata, uz nacrte u ovom folderu. Činjenice su u [pregledu obrade](data-inventory.md). Pitanja su poređana po važnosti.

**Kontekst:**
- aisistent je AI asistent za firme u Srbiji. Odgovara klijentima firme u chatu na sajtu firme, a kasnije i telefonom.
- Firma (privredno društvo) još nije osnovana.
- Tržište je za sada samo Srbija (odluka od 2026-11-30). Kasnije možda Balkan i EU, ali to sada nije predmet.
- Baza je u Frankfurtu. AI model (Anthropic) radi u SAD.

## Prenos podataka u SAD (rizici R23, R25)

1. **Osnov za prenos u SAD.** Koji osnov iz ZZPL važi za slanje razgovora Anthropic-u (SAD), a za glas i LiveKit-u i Soniox-u ili Deepgram-u? Opcije su:
   - lista država sa primerenim nivoom zaštite: Vladina odluka iz 2019 („Sl. glasnik RS“ 55/2019) navodila je SAD samo u okviru Privacy Shield-a, koji je Sud EU poništio, i nismo našli da je Poverenik zauzeo stav o EU–US Data Privacy Framework-u;
   - standardne ugovorne klauzule Poverenika;
   - EU standardne ugovorne klauzule iz ugovora tih servisa;
   - nešto drugo.

   Da li je potrebna i procena rizika prenosa?
2. **Američke kompanije sa podacima u EU.** Da li se smatra prenosom u SAD to što su Vercel, Supabase, Auth0 i Sentry američke kompanije, iako su naši podaci kod njih u EU?
3. **Ugovori servisa.** Da li su ugovori o obradi koje ti servisi nude (DPA) dovoljni, ili uz njih treba potpisati i klauzule Poverenika?

## Uloge i ugovor sa firmama (rizik R26)

4. **Podela uloga.** Da li je ispravno da je aisistent obrađivač za podatke klijenata firme, a rukovalac za korisnike naloga i posetioce svog sajta? Da li izdvajanje zahteva (ime, telefon, termin) iz razgovora menja tu ulogu?
5. **Prihvatanje ugovora.** Da li je prihvatanje uslova i ugovora o obradi klikom, pri otvaranju firme, punovažno za ugovor iz čl. 45 ZZPL? Ili treba koristiti standardne ugovorne klauzule Poverenika?
6. **Obaveštenje firme klijentima.** Da li je predlog obaveštenja koje firma daje svojim klijentima (Prilog 4 ugovora o obradi) dovoljan po čl. 23 ZZPL? Šta asistent mora da kaže na početku chata i poziva?

## Glas i posebne vrste podataka

7. **Prepis poziva.** Zvuk ne snimamo, ali čuvamo tekstualni prepis poziva. Da li se prepis tretira kao snimanje razgovora? Da li je potreban pristanak pozivaoca ili je dovoljno obaveštenje na početku poziva?
8. **Podaci o zdravlju.** Među delatnostima su klinike i stomatolozi, a klijent može sam pomenuti zdravstveni problem, što je posebna vrsta podataka (čl. 17 ZZPL). Da li je potrebna zabrana, upozorenje, poseban pristanak ili druge mere? Da li za takve firme treba drugačiji ugovor?
9. **Procena uticaja.** Da li je potrebna procena uticaja na zaštitu podataka (čl. 54 ZZPL) za AI asistenta, posebno za glas i za klinike? Da li je potrebno lice za zaštitu podataka (čl. 56)?

## Rokovi i prava

10. **Rokovi čuvanja.** Da li su u redu sledeći rokovi:
    - razgovori od 7 do 730 dana, podrazumevano 90, po izboru firme;
    - sesije najduže 3 dana;
    - pozivnice 7 dana?

    Koji rok predlažete za dnevnik aktivnosti (sada traje dok firma postoji) i za korisnički nalog kada osoba više nije ni u jednoj firmi?
11. **Brisanje naloga.** Ne postoji funkcija za brisanje korisničkog naloga, pa se on do tada briše ručno na zahtev. Da li je to prihvatljivo za početak?
12. **Rok za odgovor.** Koji je rok za odgovor na zahtev lica (čl. 21 ZZPL), i kako postupati sa zahtevom klijenta firme koji stigne nama?

## Kolačići i sajt

13. **Kolačići bez banera.** Da li su naši kolačići (prijava, poslednja firma) neophodni po čl. 160 Zakona o elektronskim komunikacijama („Sl. glasnik RS“ 35/2023), tako da baner za pristanak nije potreban dok nema analitike?
14. **Obavezni podaci na sajtu.** Koje podatke o pružaocu usluge sajt mora da prikaže po Zakonu o elektronskoj trgovini, kada firma bude osnovana?

## Uslovi korišćenja

15. **Odgovornost za AI odgovore.** Kako ograničiti odgovornost za netačne AI odgovore, i do kog iznosa? Da li je odredba o nameri i krajnjoj nepažnji ispravno navedena (čl. 265 Zakona o obligacionim odnosima)?
16. **Primena na preduzetnike.** Da li se Zakon o zaštiti potrošača primenjuje kada je korisnik preduzetnik?
17. **Izmene uslova.** Da li izmene uslova mogu da važe uz obaveštenje 15 dana unapred i nastavak korišćenja?
18. **Propisi o veštačkoj inteligenciji.** Da li postoje obaveze iz propisa o veštačkoj inteligenciji u Srbiji, na primer da se kaže da odgovara AI? Asistent to već uvek kaže.

## Šta nam treba od vas

- Pregledani i ispravljeni tekstovi:
  - [politika privatnosti](privacy-policy.md);
  - [uslovi korišćenja](terms-of-use.md);
  - [ugovor o obradi](data-processing-agreement.md), sa predlogom obaveštenja za klijente firme.
- Odgovori na pitanja iznad, posebno 1, 4, 7 i 8, jer od njih zavisi da li AI i glas smeju da rade sa pravim klijentima.
- Spisak dokumenata koje firma mora da ima interno:
  - evidencija radnji obrade (čl. 47);
  - akt o bezbednosti;
  - postupak za povredu podataka;
  - drugo.
