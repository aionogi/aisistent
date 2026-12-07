# Politika privatnosti

> **NACRT 1, 2026-12-07, za pregled pravnika. Nije objavljeno i nije pravni savet.** Uglaste zagrade [NAZIV] su podaci koji još ne postoje. **[pravnik]** traži odluku pravnika, a **[proveriti]** činjenicu koju treba potvrditi. Činjenice su iz [pregleda obrade](data-inventory.md).

Važi od: [DATUM]  
Verzija: [1.0]

## 1. Ko smo

Rukovalac podacima je [NAZIV PRIVREDNOG DRUŠTVA], [ADRESA], matični broj [MB], PIB [PIB] (dalje: „aisistent“, „mi“).

Za sva pitanja o vašim podacima pišite na [privatnost@DOMEN].

[pravnik: da li je potrebno lice za zaštitu podataka o ličnosti (čl. 56 ZZPL) i, ako jeste, njegov kontakt]

## 2. Na koga se ova politika odnosi

Ova politika objašnjava kako obrađujemo podatke:
- **posetilaca** sajta [DOMEN];
- **korisnika naloga**: vlasnika, administratora i članova tima firmi koje koriste aisistent;
- **osoba koje su pozvane** u tim neke firme.

**Ako ste razgovarali sa AI asistentom neke firme**, preko chata na njenom sajtu ili telefonom, rukovalac vašim podacima je ta firma. Mi te podatke obrađujemo samo po njenom nalogu i za nju. Više o tome piše u odeljku 9.

## 3. Koje podatke obrađujemo i zašto

| Podaci | Svrha | Pravni osnov [pravnik] | Koliko dugo |
| --- | --- | --- | --- |
| E-adresa, ime, identifikator naloga kod servisa za prijavu, vreme otvaranja naloga i poslednje aktivnosti | Otvaranje i vođenje naloga, prijava, prikaz u timu | Izvršenje ugovora (čl. 12 st. 1 tač. 2 ZZPL) | Dok nalog postoji |
| Članstva u firmama i uloge | Ovlašćenja u aplikaciji | Izvršenje ugovora | Dok ste član firme |
| Sesija prijave (šifrovana) | Da ostanete prijavljeni, odjava sa svih uređaja | Izvršenje ugovora; legitimni interes za bezbednost (tač. 6) | Najduže 3 dana, odnosno 12 sati neaktivnosti |
| Dnevnik aktivnosti u firmi (ko je, kada i šta uradio, bez sadržaja poruka) | Bezbednost i odgovornost u timu firme | Legitimni interes | [pravnik: rok; sada dok firma postoji] |
| E-adresa pozvane osobe i uloga | Pozivanje u tim | Legitimni interes firme koja poziva; izvršenje ugovora | Do 7 dana, odnosno do isteka pozivnice |
| Heš (nečitljiv otisak) vaše IP adrese ili naloga za brojanje zahteva | Zaštita od zloupotrebe i preopterećenja | Legitimni interes | Od jednog minuta do jednog dana |
| Tehnički podaci o grešci (bez IP adrese, imena i e-adrese) | Otkrivanje i ispravljanje grešaka | Legitimni interes | [proveriti rok u Sentry-ju] |
| Tehnički zapisi hostinga (IP adresa, stranica, pregledač) | Rad i bezbednost sajta | Legitimni interes | [proveriti rok kod Vercel-a] |

Lozinku nikad ne vidimo. Upisujete je na stranici servisa za prijavu (Auth0), koji čuva samo njen nečitljiv otisak.

Ne prodajemo podatke i ne koristimo ih za reklame. Ne koristimo ih ni za treniranje AI modela.

## 4. Kolačići i podaci u pregledaču

Koristimo samo kolačiće bez kojih prijava i rad u aplikaciji ne funkcionišu, i jedan koji pamti vašu poslednju firmu. Analitiku, reklamne kolačiće i kolačiće drugih firmi ne koristimo.

| Naziv | Čemu služi | Trajanje |
| --- | --- | --- |
| `__session` | Prijava. Sadrži samo šifrovani identifikator sesije | Najduže 3 dana |
| `__txn_*` | Prijava, dok traje korak prijave | Nekoliko minuta |
| `aisistent_last_org` | Otvara firmu u kojoj ste poslednji put radili. Sadrži samo identifikator firme | 90 dana |

Demo na početnoj stranici i chat „Pomoć“ rade samo u vašem pregledaču: ništa se ne šalje na naš server i sve nestaje kada zatvorite karticu.

[pravnik: da li je ovo obaveštenje dovoljno po čl. 160 Zakona o elektronskim komunikacijama, bez banera za pristanak, dok nema analitike]

## 5. Kome dajemo podatke

Podatke obrađuju servisi koje koristimo za rad aplikacije, po našem nalogu i na osnovu ugovora o obradi:

| Servis | Za šta | Gde |
| --- | --- | --- |
| Supabase | Baza podataka | Frankfurt, Nemačka (EU) |
| Vercel | Hosting aplikacije | Frankfurt, Nemačka (EU); mreža za isporuku sadržaja globalno [proveriti] |
| Auth0 (Okta) | Prijava i dvostepena prijava | EU [proveriti region] |
| Sentry | Izveštaji o greškama | Nemačka (EU) |
| Lettermint | Slanje pozivnica e-poštom | EU |
| Anthropic | AI model koji odgovara u chatu i razgovoru | SAD |
| LiveKit, Soniox ili Deepgram, Microsoft Azure | Glasovni razgovor (kada bude uključen) | SAD; Azure u EU [proveriti regione] |

Podatke možemo dati i državnim organima, kada nas na to obavezuje zakon.

## 6. Prenos podataka van Srbije

Baza podataka je u EU (Frankfurt). Zemlje EU su na listi država sa primerenim nivoom zaštite [proveriti važeću listu].

Neki servisi su američke kompanije. Anthropic, koji pokreće AI asistenta, obrađuje podatke u SAD.

[pravnik: osnov za prenos u SAD po čl. 64–65 ZZPL (standardne ugovorne klauzule Poverenika, ugovori servisa ili drugi osnov) i tekst ovog odeljka]

## 7. Koliko dugo čuvamo podatke

Rokovi su navedeni u tabeli u odeljku 3. Kada rok istekne, podatke briše automatsko dnevno čišćenje.

Kada vlasnik obriše firmu, brišu se svi njeni podaci, razgovori i dnevnik aktivnosti.

[Kada se uvedu sigurnosne kopije: kopije se čuvaju [X] dana, a brisanja se ponovo primenjuju posle svakog vraćanja kopije.]

## 8. Kako štitimo podatke

Primenjujemo sledeće mere:
- šifrovanu vezu (HTTPS);
- odvojene podatke svake firme na nivou baze;
- proveru ovlašćenja na serveru za svaku radnju;
- dvostepenu prijavu za izmene;
- ograničeno trajanje sesija;
- ograničenja broja zahteva;
- dnevnike bez sadržaja poruka i bez ličnih podataka.

Zvuk razgovora ne snimamo.

## 9. Ako ste klijent firme koja koristi aisistent

Kada pišete AI asistentu na sajtu neke firme ili joj (kada to bude dostupno) zovete telefon, ta firma je rukovalac vašim podacima. Mi za nju obrađujemo:
- poruke i prepis razgovora;
- ime i kontakt, ako ih navedete;
- zahtev koji firmi prosleđujemo.

Ove podatke vidi tim te firme, a čuvaju se onoliko koliko je firma odredila (od 7 do 730 dana, podrazumevano 90). Poruke obrađuje AI servis Anthropic u SAD. Zvuk poziva se ne snima, čuva se samo tekst.

Za ostvarivanje prava se obratite firmi. Ako se obratite nama, prosledićemo zahtev firmi.

## 10. Vaša prava

U skladu sa ZZPL imate pravo:
- da tražite pristup svojim podacima i kopiju;
- da tražite ispravku netačnih podataka;
- da tražite brisanje;
- da tražite ograničenje obrade;
- na prenosivost podataka;
- na prigovor na obradu zasnovanu na legitimnom interesu;
- da povučete pristanak, ako je obrada zasnovana na pristanku.

Zahtev pošaljite na [privatnost@DOMEN]. Odgovorićemo u roku od 30 dana [pravnik: rok iz čl. 21 ZZPL].

Imate pravo i na pritužbu Povereniku za informacije od javnog značaja i zaštitu podataka o ličnosti, Bulevar kralja Aleksandra 15, 11000 Beograd, [www.poverenik.rs](https://www.poverenik.rs) [proveriti adresu].

## 11. Automatizovano odlučivanje

AI asistent odgovara na pitanja klijenata firme na osnovu podataka koje je firma unela. Ne donosi odluke koje imaju pravno dejstvo na vas, niti vas profiliše.

## 12. Maloletna lica

Usluga je namenjena firmama. Nalog ne mogu otvoriti lica mlađa od [18] godina [pravnik].

## 13. Izmene politike

O važnim izmenama obavestićemo korisnike naloga e-poštom ili u aplikaciji, najmanje [15] dana pre nego što počnu da važe. Na vrhu ove stranice stoji datum važenja.
