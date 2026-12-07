# Pregled obrade podataka o ličnosti (aisistent)

> **NACRT 1, 2026-12-07.** Ovo je činjenični pregled za pravnika, sastavljen iz koda i dokumentacije projekta. Nije pravni savet i nije objavljen. Sve što je označeno **[proveriti]** nije potvrđeno, a **[pravnik]** traži odluku pravnika. Kada se obrada promeni, ovaj pregled se ažurira u istoj izmeni koda.

Pregled služi kao osnova za evidenciju radnji obrade (čl. 47 Zakona o zaštiti podataka o ličnosti, „Sl. glasnik RS“ 87/2018, dalje: ZZPL), politiku privatnosti, uslove korišćenja i ugovor o obradi.

## 1. Stanje usluge na dan pregleda

- **Prototip.** Sajt je sakriven od pretraživača (`noindex`), a firma (privredno društvo) još nije osnovana.
- **Bez pravih klijenata.** Rade samo probne firme sa izmišljenim podacima.
- **AI asistent je uključen samo za probu.** Koristi se lični nalog osnivača kod Anthropica, a pre pravih podataka prelazi na nalog firme.
- **Chat na sajtu firme** je podrazumevano isključen i, dok se ne reši prenos podataka u SAD (rizik R23), uključuje se samo na probnim sajtovima.
- **Glasovni probni poziv** je napravljen, ali isključen: nalozi kod glasovnih servisa još ne postoje.
- **Telefonski broj (+381)** još ne postoji, a za njega je potrebna firma.
- **E-pošta za pozivnice** je isključena na živom sajtu dok se ne kupi domen.

## 2. Uloge

| Čiji podaci | Uloga aisistent-a | Napomena |
| --- | --- | --- |
| Korisnici naloga: vlasnici, administratori i članovi tima firmi koje koriste uslugu | Rukovalac | Za prijavu, rad u aplikaciji i bezbednost |
| Pozvani u tim (pre prihvatanja pozivnice) | Rukovalac | E-adresa koju je upisao član firme |
| Posetioci sajta aisistent-a | Rukovalac | Javne stranice, demo i chat „Pomoć“ |
| Klijenti firme: posetioci chata na sajtu firme, pozivaoci (kada telefon bude uključen) i osobe čije podatke firma upiše u bazu znanja | Obrađivač, po nalogu firme | Firma je rukovalac i odlučuje zašto i koliko dugo |

**[pravnik]** Treba potvrditi ovu podelu uloga, posebno za izdvajanje zahteva iz razgovora (ime, telefon, šta klijent želi). To radi poseban AI poziv, samo za firmu čiji je razgovor, i nikad za potrebe aisistent-a.

## 3. aisistent kao rukovalac

### 3.1 Korisnici naloga

| Podatak | Gde se čuva | Svrha | Rok čuvanja |
| --- | --- | --- | --- |
| E-adresa i ime za prikaz (iz Auth0 prijave) | Baza (`app.users`), Supabase, Frankfurt | Prijava, prikaz u timu, pozivnice | Dok nalog postoji. **Nema funkcije za brisanje naloga** (vidi odeljak 7) |
| Identifikator naloga kod Auth0 (`auth_subject`) | Baza | Povezivanje prijave sa nalogom | Dok nalog postoji |
| Vreme otvaranja naloga i poslednje aktivnosti | Baza | Bezbednost, prikaz sesija | Dok nalog postoji |
| Članstva u firmama i uloge (vlasnik, administrator, član) | Baza (`app.memberships`) | Ovlašćenja | Dok je osoba član firme ili dok firma postoji |
| Sesija prijave: šifrovan sadržaj, Auth0 identifikator sesije, vreme isteka | Baza (`app.auth_sessions`). U kolačiću je samo šifrovani identifikator | Održavanje prijave, odjava sa svih uređaja | Ističe posle 12 sati neaktivnosti, a najkasnije 3 dana posle prijave. Dnevno čišćenje briše istekle sesije |
| Dnevnik aktivnosti u firmi: ko je, kada i koju radnju uradio, nad kojim internim identifikatorom, sa ishodom. Bez sadržaja poruka | Baza (`app.audit_events`) | Bezbednost i odgovornost u timu | Dok firma postoji. Briše se sa firmom. **Nema zasebnog roka** [pravnik] |
| Brojači ograničenja zahteva: HMAC-SHA256 heš operacije i identiteta (adrese ili korisnika), bez same adrese | Baza (`app.rate_limit_buckets`) | Sprečavanje zloupotrebe i preopterećenja | Do isteka vremenskog prozora (od jednog minuta do jednog dana), a briše ih dnevno čišćenje |
| Lozinka (samo heš), faktor dvostepene prijave, evidencija prijava sa IP adresom i pregledačem | Auth0 (EU tenant), aplikacija ih ne vidi | Prijava, zaštita od pogađanja lozinke | Prema planu i podešavanjima Auth0 [proveriti rok za evidenciju prijava] |

### 3.2 Pozvani u tim

| Podatak | Gde | Svrha | Rok |
| --- | --- | --- | --- |
| E-adresa pozvanog, uloga, ko je pozvao, heš tokena iz linka | Baza (`app.invitations`) | Pristup firmi samo za tu e-adresu | Pozivnica ističe za 7 dana, a čišćenje je briše posle isteka. Opoziva se i ranije |
| E-pošta sa linkom (kada bude uključena) | Lettermint (Holandija, EU) | Slanje pozivnice | Prema uslovima Lettermint-a [proveriti]. Praćenje otvaranja i klikova je isključeno |

### 3.3 Posetioci sajta aisistent-a

| Podatak | Gde | Svrha | Rok |
| --- | --- | --- | --- |
| Tehnički zahtevi (IP adresa, adresa stranice, pregledač) u logovima platforme | Vercel | Rad i bezbednost hostinga | Prema planu Vercel-a [proveriti, rizik R8]. Aplikacioni logovi ne sadrže IP adrese ni sadržaj |
| Izveštaj o grešci: vrsta greške, ruta, tehnički trag. Bez IP adrese (`infer_ip: never`), imena, e-adresa i parametara iz adrese | Sentry, EU region (Nemačka) | Otkrivanje grešaka | Prema planu Sentry-ja [proveriti] |
| Demo podešavanja (izmišljena firma) | Samo u pregledaču (`sessionStorage`, ova kartica) | Isprobavanje demoa | Do zatvaranja kartice. Ne šalje se na server |
| Chat „Pomoć“ | Samo u pregledaču | Pripremljeni odgovori, bez AI | Ništa se ne šalje i ne čuva. Nestaje kad se stranica zatvori |

Analitika ne postoji: nema PostHog-a, Google Analytics-a, reklama ni kolačića trećih strana.

### 3.4 Kolačići i skladište u pregledaču

| Naziv | Vrsta | Sadržaj | Trajanje | Svrha |
| --- | --- | --- | --- | --- |
| `__session` | Kolačić, `HttpOnly`, `Secure`, `SameSite=Lax` | Šifrovani identifikator sesije | Najviše 3 dana | Prijava (neophodan) |
| `__txn_*` | Kolačić, `HttpOnly`, `Secure` | Podaci toka prijave kod Auth0 | Nekoliko minuta, samo dok traje prijava | Prijava (neophodan) |
| `aisistent_last_org` | Kolačić, `Secure`, `SameSite=Lax` | Samo identifikator firme | 90 dana | Otvara poslednju korišćenu firmu (funkcionalan) |
| Demo nacrt | `sessionStorage` | Izmišljena podešavanja demoa | Do zatvaranja kartice | Demo |
| Token chata na sajtu firme | `sessionStorage` u okviru chata | Nasumičan token razgovora (na serveru samo heš) | Do zatvaranja kartice | Nastavak istog razgovora |

**[pravnik]** Da li se ovi kolačići smatraju neophodnim po čl. 160 Zakona o elektronskim komunikacijama („Sl. glasnik RS“ 35/2023) [proveriti član], tako da je dovoljno obaveštenje u politici privatnosti, bez banera za pristanak? Baner postaje potreban čim se doda analitika.

## 4. aisistent kao obrađivač, za firmu

| Podatak | Ko unosi | Gde | Rok čuvanja |
| --- | --- | --- | --- |
| Podaci o firmi: naziv, delatnost, radno vreme, usluge, ton asistenta, pravila za nepoznata pitanja i zakazivanje | Vlasnik i administrator | Baza (`app.assistant_configs`) | Dok firma postoji |
| Baza znanja (pitanja i odgovori, uvoz iz datoteke ili sa javne stranice). Može sadržati imena zaposlenih | Vlasnik i administrator | Baza (`app.knowledge_entries`) | Dok firma postoji ili dok se unos ne obriše |
| Razgovori: kanal, poruke, vreme, ishod, sažetak, ime i kontakt klijenta ako ih je napisao | Klijent firme, AI asistent | Baza (`app.conversations`, `app.conversation_messages`) | Rok firme: 30, 90 (podrazumevano), 180 ili 365 dana, a dozvoljeno je od 7 do 730. Dnevno čišćenje briše starije |
| Zahtev za tim: ime, telefon, šta klijent želi, željeno vreme, status, ko je zahtev rešio | Izdvaja AI iz razgovora | Baza (`app.customer_requests`) | Briše se zajedno sa razgovorom |
| Chat na sajtu firme: heš tokena razgovora, brojač poruka van teme | Sistem | Baza (`app.site_chat_threads`) | Briše se zajedno sa razgovorom |
| Glasovni probni poziv: ko ga je pokrenuo, vreme, veza sa razgovorom. **Zvuk se ne snima**, čuva se samo tekstualni prepis kao razgovor | Vlasnik ili administrator, AI | Baza (`app.voice_sessions`) i razgovor | Prepis po roku firme. Zapis o sesiji ostaje bez veze sa razgovorom [rok odrediti] |
| Zbirni dnevni troškovi AI (broj zahteva, tokeni, iznos), bez ličnih podataka | Sistem | Baza (`app.assistant_daily_spend`) | Bez roka (nema ličnih podataka) |

**Šta se šalje van baze tokom razgovora:**
- **Anthropic (SAD):** podešavanja firme, baza znanja i tekst razgovora. To važi za odgovor i, posebnim pozivom, za izdvajanje zahteva.
- **Glasovni poziv, kada bude uključen:**
  - zvuk ide kroz LiveKit Cloud i Soniox ili Deepgram, u realnom vremenu;
  - tekst ide Anthropic-u;
  - rečenice asistenta idu Azure-u (EU region) radi pretvaranja u govor.

**Šta firma može sama, u aplikaciji:**
- da izveze sve podatke firme, uključujući razgovore i zahteve (JSON);
- da obriše pojedinačni razgovor (vlasnik ili administrator);
- da promeni rok čuvanja razgovora;
- da obriše celu firmu, sa svim podacima i dnevnikom aktivnosti;
- da isključi chat na sajtu ili AI za svoju firmu.

Podaci firme se ne koriste za treniranje modela ni za bilo koju svrhu aisistent-a osim pružanja usluge toj firmi. Anthropic API po komercijalnim uslovima ne koristi podatke za treniranje modela [proveriti aktuelne uslove i rok čuvanja kod Anthropic-a].

**Posebne vrste podataka (čl. 17 ZZPL).** Među ponuđenim delatnostima je i klinika. Klijent može sam napisati ili izgovoriti podatak o zdravlju, na primer „boli me zub“. Aplikacija takve podatke ne traži, ali ih i ne sprečava. **[pravnik]**: da li je potrebna zabrana, upozorenje u chatu i pozdravu, ili posebne mere?

## 5. Servisi koji obrađuju podatke (podobrađivači)

| Servis (sedište) | Šta radi | Koji podaci | Gde se obrađuju | Status |
| --- | --- | --- | --- | --- |
| Vercel (SAD) | Hosting aplikacije | Sav saobraćaj aplikacije, logovi platforme | Funkcije u Frankfurtu (`fra1`); mreža za isporuku sadržaja globalno; logovi i podaci naloga [proveriti] | Uključen (Hobby plan, pre komercijalne upotrebe plaćeni plan) |
| Supabase (SAD) | Baza podataka (samo PostgreSQL, bez Supabase Auth i Data API) | Svi sačuvani podaci iz odeljaka 3 i 4 | Frankfurt (EU) | Uključen (Free plan, bez sigurnosnih kopija, rizik R7) |
| Auth0 / Okta (SAD) | Prijava i dvostepena prijava | E-adresa, ime, heš lozinke, faktor, evidencija prijava | EU tenant [proveriti tačan region] | Uključen |
| Anthropic (SAD) | AI model (Claude) | Podešavanja, baza znanja, razgovori | SAD | Uključen samo za probu, lični nalog osnivača; pre pravih podataka prelazi na nalog firme |
| Sentry (SAD) | Izveštaji o greškama | Tehnički podaci o grešci, bez ličnih podataka (lista dozvoljenih polja) | EU (Nemačka) | Uključen |
| Lettermint (Holandija) | E-pošta za pozivnice | E-adresa i link | EU | Isključen na živom sajtu do domena |
| LiveKit (SAD) | Prenos zvuka poziva | Glas pozivaoca u realnom vremenu | [proveriti region] | Isključen, nalog ne postoji |
| Soniox ili Deepgram (SAD) | Pretvaranje govora u tekst | Glas pozivaoca | [proveriti region i rok čuvanja] | Isključen, nalog ne postoji |
| Microsoft Azure Speech | Pretvaranje teksta u govor | Rečenice asistenta (mogu sadržati ime ili termin) | EU region (West Europe ili Germany West Central) | Isključen, nalog ne postoji |
| Cloudflare (SAD) | DNS, kada se kupi domen | Bez podataka korisnika (samo DNS) | — | Još nije uključen |

**Dodatno:**
- Tačan naziv pravnog lica i ugovor o obradi (DPA) svakog servisa preuzimaju se pri otvaranju naloga na firmu.
- Nalozi se otvaraju na firmu, sa dvostepenom prijavom.
- Postojeći lični nalozi (Anthropic, Vercel, Supabase, Auth0, Sentry) prelaze na firmu pre pravih podataka.

## 6. Tehničke i organizacione mere (stanje u kodu)

- **Šifrovana veza.** HTTPS sa `Strict-Transport-Security`, a baza traži TLS sa proverom sertifikata.
- **Odvojeni podaci firmi.** Pravila na nivou redova u bazi (row-level security) razdvajaju firme, a svaka radnja na serveru proverava članstvo i ulogu. Automatski testovi proveravaju da član druge firme ili uklonjeni član ne može da pročita ni da promeni podatke firme.
- **Dvostepena prijava** za izmene, kada je uključena (`AUTH_REQUIRE_MFA`).
- **Lozinke** nikad ne prolaze kroz aplikaciju, jer se upisuju na Auth0 stranici.
- **Sesije** su šifrovane na serveru i imaju ograničeno trajanje. Postoji odjava sa svih uređaja.
- **Ograničenja broja zahteva** po adresi, korisniku, firmi i razgovoru. Postoji dnevni budžet za AI i prekidač koji odmah gasi AI (`ASSISTANT_ENABLED`) i glas (`VOICE_ENABLED`).
- **Dnevnici aplikacije** beleže samo dozvoljena tehnička polja, bez sadržaja poruka, imena, e-adresa, IP adresa i identifikatora. Izveštaji o greškama prolaze istu listu dozvoljenih polja.
- **Zvuk poziva se ne snima** (`record: false`, bez LiveKit Egress-a).
- **Brisanje i izvoz.** Razgovori se automatski brišu po roku firme, a postoje izvoz i brisanje firme.
- **Uvoz sa javne stranice** proverava adrese da server ne bi pristupio internim mrežama.
- **Sigurnosne kopije** ne postoje (Supabase Free plan, rizik R7). Šifrovano pravljenje kopija je napisano, ali nije uključeno. Pre pravih podataka treba odrediti gde se kopije čuvaju i koliko dugo.
- **Pristup produkcionim podacima** ima samo osnivač, preko naloga kod servisa sa dvostepenom prijavom [potvrditi i zapisati kada firma bude imala zaposlene].

## 7. Šta tehnički nedostaje pre pravih klijenata

1. **Brisanje korisničkog naloga.** Osoba može da napusti firmu, a vlasnik može da obriše firmu, ali red u `app.users` (e-adresa, ime) i Auth0 nalog ostaju. Treba napraviti brisanje naloga ili ga do tada raditi ručno na zahtev.
2. **Rok za dnevnik aktivnosti.** Sada traje dok firma postoji, a treba ga odrediti [pravnik].
3. **Prihvatanje uslova i ugovora o obradi** pri otvaranju firme: potvrda, zapisana verzija i vreme. Ne postoji.
4. **Stranice „Privatnost“ i „Uslovi korišćenja“**, linkovi u podnožju, u chatu na sajtu firme i u prijavi.
5. **Polje za politiku privatnosti firme** u podešavanjima chata, da bi chat na sajtu firme mogao da pokaže link ka obaveštenju firme.
6. **Kontakt za zahteve u vezi sa podacima** (e-adresa na domenu firme). Čeka domen.
7. **Rokovi kod servisa** (Vercel logovi, Auth0 evidencija prijava, Sentry, Anthropic): proveriti i upisati.
8. **Sigurnosne kopije** (R7): kada se uvedu, rok čuvanja i postupak kojim se brisanja ponovo primenjuju posle vraćanja kopije.
9. **Nalozi kod servisa na firmu**, sa prihvaćenim ugovorima o obradi.
