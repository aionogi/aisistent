"use client";

import { ArrowLeft, Clock, MapPin } from "lucide-react";
import { useEffect } from "react";
import { DAY_IDS, DAY_LABELS } from "../../lib/workspace/templates";
import { useDraft } from "../workspace/DraftProvider";
import styles from "./site-preview.module.css";

/**
 * Loads the real embed script, as a firm's website would, and removes the
 * chat button again when the page closes, so it never stays behind on
 * workspace pages after a client-side navigation.
 */
function EmbeddedChat({ publicId }: { publicId: string }) {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "/widget.js";
    script.async = true;
    script.dataset.aisistent = publicId;
    document.body.appendChild(script);
    return () => {
      script.remove();
      document.querySelectorAll("[data-aisistent-widget]").forEach((element) => element.remove());
      Reflect.deleteProperty(window, "aisistentChatLoaded");
    };
  }, [publicId]);
  return null;
}

/**
 * An invented website built from the firm's own settings, with its website
 * chat. Empty fields show a neutral placeholder, never invented details.
 */
export default function SitePreview({ chat, assistantEnabled, channelsHref }: {
  chat: { publicId: string; enabled: boolean } | null;
  assistantEnabled: boolean;
  channelsHref: string;
}) {
  const { draft } = useDraft();
  const { business, hours } = draft;
  const name = business.name.trim();
  const services = business.services.filter((service) => service.name.trim());
  const place = [business.address.trim(), business.city.trim()].filter(Boolean).join(", ");
  const status = !chat
    ? "Chat još nije podešen. Uključite ga na stranici Kanali."
    : !chat.enabled
      ? "Chat je isključen, pa dugme prikazuje da nije dostupan. Uključite ga na stranici Kanali."
      : !assistantEnabled
        ? "AI servis na ovom serveru nije uključen, pa chat prikazuje da nije dostupan."
        : "Kliknite plavo dugme dole desno. Poruke su pravi razgovori: vide se u Razgovorima i troše dnevni limit.";

  return (
    <div className={styles.page}>
      <div className={styles.bar} role="region" aria-label="Probna stranica">
        <p><strong>Probna stranica.</strong> Ovako posetioci vide chat na vašem sajtu. Stranica nije javna. {status}</p>
        {/* A full page load, so the chat button is removed with this page. */}
        <a href={channelsHref} className={styles.back}><ArrowLeft size={15} aria-hidden="true" />Nazad na Kanali</a>
      </div>

      <header className={styles.siteHeader}>
        <span className={styles.logo} aria-hidden="true">{(name || "F").charAt(0).toUpperCase()}</span>
        <span className={name ? styles.siteName : `${styles.siteName} ${styles.placeholder}`}>{name || "Naziv vaše firme"}</span>
      </header>

      <main className={styles.site}>
        <section className={styles.hero} aria-labelledby="preview-title">
          <h1 id="preview-title">{name ? `Dobro došli u ${name}` : "Dobro došli"}</h1>
          <p className={business.description.trim() ? undefined : styles.placeholder}>{business.description.trim() || "Ovde stoji opis vaše firme sa vašeg sajta."}</p>
          {place && <p className={styles.place}><MapPin size={16} aria-hidden="true" />{place}</p>}
        </section>

        <div className={styles.columns}>
          <section aria-labelledby="preview-services">
            <h2 id="preview-services">Usluge</h2>
            {services.length > 0
              ? <ul className={styles.list}>{services.map((service) => <li key={service.id}><span>{service.name}</span>{service.duration.trim() && <span className={styles.muted}>{service.duration}</span>}</li>)}</ul>
              : <p className={styles.placeholder}>Ovde stoje vaše usluge.</p>}
          </section>
          <section aria-labelledby="preview-hours">
            <h2 id="preview-hours"><Clock size={18} aria-hidden="true" />Radno vreme</h2>
            <ul className={styles.list}>
              {DAY_IDS.map((day) => (
                <li key={day}><span>{DAY_LABELS[day].long}</span><span className={styles.muted}>{hours[day].open && hours[day].from && hours[day].to ? `${hours[day].from}–${hours[day].to}` : "Zatvoreno"}</span></li>
              ))}
            </ul>
          </section>
        </div>
      </main>

      <footer className={styles.siteFooter}>{name || "Naziv vaše firme"} · izmišljena stranica za probu chata</footer>
      {chat && <EmbeddedChat publicId={chat.publicId} />}
    </div>
  );
}
