"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowRight, Check, Inbox, Menu, PhoneIncoming, Plus, X } from "lucide-react";
import AssistantChannels from "../components/AssistantChannels";
import Brand from "../components/Brand";
import ConversationDemo from "../components/ConversationDemo";
import DashboardPreview from "../components/DashboardPreview";
import SupportChat from "../components/support/SupportChat";

const questions = [
  {
    question: "Šta mogu da isprobam u ovom demou?",
    answer:
      "Možete da izaberete delatnost, pokrenete tekstualnu simulaciju razgovora i istražite primer kontrolne table. U demo radnom prostoru možete korak po korak da podesite asistenta: podatke o poslu, radno vreme, ton razgovora i bazu znanja. Demo ne upućuje stvarne pozive i ne čuva podatke na serveru.",
  },
  {
    question: "Da li je ovo pravi AI razgovor?",
    answer:
      "Ne. Razgovori na ovoj strani su unapred napisani i ne koriste AI. U radnom prostoru firme asistent već odgovara pomoću AI modela, ali je to još u fazi testiranja. Telefonski brojevi i glas dolaze kasnije.",
  },
  {
    question: "Mogu li da zadržim svoj broj telefona?",
    answer:
      "Planirani način rada je preusmeravanje poziva sa postojećeg poslovnog broja. Dostupnost ćemo proveriti sa izabranim telefonskim operaterom pri povezivanju stvarne usluge.",
  },
  {
    question: "Šta ako asistent nema odgovor?",
    answer:
      "Asistent je podešen da ne nagađa. Kada odgovora nema u podacima firme, zabeleži ime i broj klijenta i ostavi zahtev vašem timu. Vi određujete koje informacije koristi i kada razgovor prepušta čoveku.",
  },
];

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <a className="skip-link" href="#main">Pređi na sadržaj</a>
      <header className="site-header">
        <a className="brand-link" href="#" aria-label="aisistent početna" onClick={closeMenu}>
          <Brand />
        </a>
        <nav className={menuOpen ? "desktop-nav nav-open" : "desktop-nav"} id="main-navigation" aria-label="Glavna navigacija">
          <a href="#how-it-works" onClick={closeMenu}>Kako radi</a>
          <a href="#possibilities" onClick={closeMenu}>Mogućnosti</a>
          <a href="#demo" onClick={closeMenu}>Za vaš posao</a>
          <a className="nav-login" href="/app/" onClick={closeMenu}>Prijava</a>
        </nav>
        <div className="header-actions">
          <span className="demo-label">Demo verzija</span>
          <a className="header-login" href="/app/">Prijava</a>
          <a className="button button-blue header-cta" href="#demo">Isprobajte demo <ArrowUpRight /></a>
          <button className="menu-button" type="button" aria-expanded={menuOpen} aria-controls="main-navigation" aria-label={menuOpen ? "Zatvori meni" : "Otvori meni"} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X  aria-hidden="true" /> : <Menu  aria-hidden="true" />}
          </button>
        </div>
      </header>

      <main id="main">
        <section className="hero container" aria-labelledby="hero-heading">
          <div className="hero-copy">
            <h1 id="hero-heading">Vaš novi asistent.<br /><span>Uvek pri telefonu.</span></h1>
            <p>Odgovara klijentima iz podataka o vašem poslu. Kada nešto ne zna, uzme ime i broj i ostavi zahtev vašem timu.</p>
            <div className="hero-actions">
              <a className="button button-blue button-large" href="#demo">Isprobajte demo <ArrowRight size={19} aria-hidden="true" /></a>
              <a className="text-link" href="#how-it-works">Kako radi? <ArrowDown size={16} aria-hidden="true" /></a>
            </div>
            <div className="hero-note"><Check size={15} aria-hidden="true" /> Bez registracije <span /> Interaktivni demo</div>
          </div>

          {/* What the product does in one look: a call, then the request it leaves for the team. */}
          <figure className="hero-product">
            <div className="hero-call">
              <div className="hero-call-head">
                <span className="hero-call-icon"><PhoneIncoming size={18} aria-hidden="true" /></span>
                <div><strong>Dolazni poziv</strong><span>Studio Mila · danas, 10:42</span></div>
                <span className="hero-call-time">1 min 12 s</span>
              </div>
              <ol className="hero-lines">
                <li className="hero-line-assistant"><span>Asistent</span>Dobar dan, Studio Mila. Ja sam AI asistent salona. Kako mogu da pomognem?</li>
                <li className="hero-line-caller"><span>Klijent</span>Imate li slobodan termin za šišanje u sredu?</li>
                <li className="hero-line-assistant"><span>Asistent</span>Slobodno je u 16:30 ili u 18:00. Ostavite mi ime i broj, a iz salona će vam potvrditi termin.</li>
              </ol>
            </div>
            <div className="hero-request">
              <div className="hero-request-head"><Inbox size={17} aria-hidden="true" /><strong>Zahtev za vaš tim</strong><span>Novo</span></div>
              <dl>
                <div><dt>Klijent</dt><dd>Ana · 064 xxx xx67</dd></div>
                <div><dt>Želi</dt><dd>Šišanje, sreda u 16:30</dd></div>
              </dl>
            </div>
            <figcaption>Primer iz demoa. Imena i brojevi su izmišljeni.</figcaption>
          </figure>
        </section>

        <div className="demo-section-wrap"><ConversationDemo /></div>

        <section className="how-section container" id="how-it-works" aria-labelledby="how-title">
          <div className="section-heading split-heading">
            <h2 id="how-title">Kako asistent upoznaje vaš posao</h2>
            <p>Vi upišete ono što klijenti najčešće pitaju. Asistent odgovara iz toga, a ostalo prepušta vama.</p>
          </div>
          <ol className="steps">
            <li className="step">
              <h3>Upišete podatke o poslu</h3>
              <p>Usluge, radno vreme i odgovori na česta pitanja: sve što želite da klijenti znaju.</p>
            </li>
            <li className="step">
              <h3>Izaberete kako zvuči</h3>
              <p>Smiren i profesionalan ili srdačan i opušten. Vi birate kako vas asistent predstavlja.</p>
            </li>
            <li className="step">
              <h3>Isprobate ga pre klijenata</h3>
              <p>Razgovarate sa asistentom i prilagodite odgovore pre prvog razgovora sa klijentom.</p>
            </li>
          </ol>
          <p className="section-footnote">Ovde možete istražiti primer tog iskustva. Povezivanje vašeg posla dolazi u sledećoj fazi.</p>
        </section>

        <AssistantChannels />

        <section className="workspace-section container" id="possibilities" aria-labelledby="workspace-title">
          <div className="section-heading split-heading">
            <h2 id="workspace-title">Svi razgovori i zahtevi na jednom mestu</h2>
            <p>Ko je zvao, šta je pitao i šta čeka vaš tim. Bez preslušavanja snimaka.</p>
          </div>
          <DashboardPreview />
          <div className="workspace-cta">
            <Link className="text-link text-link-accent" href="/onboarding/">Podesite svog asistenta <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link className="text-link" href="/workspace/?primer">Otvorite demo radni prostor <ArrowRight size={16} aria-hidden="true" /></Link>
            <p>Primer podataka, bez prijave. Podešavanje se čuva samo u ovoj kartici pregledača.</p>
          </div>
        </section>

        <section className="human-section container" aria-labelledby="human-title">
          <h2 id="human-title">Kada asistent ne zna odgovor, javlja vašem timu</h2>
          <p>Ako pitanja nema u vašim podacima, asistent je podešen da ne nagađa. Zabeleži ime i broj klijenta i ostavi zahtev u Razgovorima, gde ga neko iz tima preuzme i označi kao urađen.</p>
        </section>

        <section className="faq-section container" id="questions" aria-labelledby="faq-title">
          <div className="faq-intro"><h2 id="faq-title">Česta pitanja</h2><p>O demou i o onome što tek dolazi.</p></div>
          <div className="faq-list">
            {questions.map((item, index) => (
              <details key={item.question} open={index === 0}>
                <summary>{item.question}<Plus size={18} aria-hidden="true" /></summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="closing-section" aria-labelledby="closing-title">
          <div className="container closing-content">
            <div>
              <h2 id="closing-title">Pogledajte kako bi asistent razgovarao sa vašim klijentima</h2>
              <p>Kratka tekstualna simulacija za salon, ordinaciju, auto-servis ili restoran. Bez prijave.</p>
            </div>
            <a className="button button-blue button-large" href="#demo">Isprobajte demo <ArrowRight size={19} aria-hidden="true" /></a>
          </div>
        </section>
      </main>

      <footer className="site-footer container">
        <div><a className="footer-brand" href="#" aria-label="aisistent početna"><Brand /></a><p>Za posao koji ne staje kada telefon zazvoni.</p></div>
        <nav aria-label="Navigacija u podnožju"><a href="#how-it-works">Kako radi</a><a href="#demo">Isprobajte demo</a><Link href="/workspace/">Demo radni prostor</Link><a href="#questions">Pitanja</a><a href="/app/">Prijava</a></nav>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} aisistent</span><span>Interaktivni prototip · Bez stvarnih poziva i naplate</span><a href="#main">Na vrh <ArrowDown size={13} aria-hidden="true" /></a></div>
      </footer>
      <SupportChat />
    </>
  );
}

function ArrowUpRight() {
  return <ArrowRight size={16} className="arrow-diagonal" aria-hidden="true" />;
}
