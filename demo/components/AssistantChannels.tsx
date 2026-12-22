import { ArrowRight, Mail, MessageCircle, MessagesSquare, Phone, type LucideIcon } from "lucide-react";
import styles from "./AssistantChannels.module.css";

type Channel = { id: string; label: string; icon: LucideIcon; tone: "phone" | "whatsapp" | "mail" | "chat" } & ({ href: string } | { status: string });

// Only the phone assistant can be tried here (as a text simulation). The website chat
// works for test firms; the rest are planned. Each one says so instead of linking anywhere.
const channels: Channel[] = [
  { id: "phone", label: "Telefonski asistent", icon: Phone, tone: "phone", href: "#demo" },
  { id: "chat", label: "Chat za sajt", icon: MessagesSquare, tone: "chat", status: "U testiranju" },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle, tone: "whatsapp", status: "Planirano" },
  { id: "mail", label: "E-pošta", icon: Mail, tone: "mail", status: "Planirano" },
];

/** The assistant's channels, after the workflow steps. The page's one main action, "Isprobajte demo", lives in the header, the hero and the closing section. */
export default function AssistantChannels() {
  return (
    <section className={styles.section} aria-labelledby="channels-title">
      <div className={`section-heading split-heading ${styles.heading}`}>
        <h2 id="channels-title">Gde asistent razgovara sa klijentima</h2>
        <p>Telefonski razgovor možete da isprobate u simulaciji. Ostali kanali su u izradi.</p>
      </div>
      <ul className={styles.channels}>
        {channels.map(({ id, label, icon: Icon, tone, ...state }) => {
          const content = (
            <>
              <span className={`${styles.icon} ${styles[tone]}`}><Icon size={19} strokeWidth={1.9} aria-hidden="true" /></span>
              <span className={styles.text}>
                <span className={styles.label}>{label}</span>
                {"href" in state ? <span className={styles.meta}>Isprobajte simulaciju</span> : <span className={styles.soon}>{state.status}</span>}
              </span>
              {"href" in state && <ArrowRight size={17} className={styles.arrow} aria-hidden="true" />}
            </>
          );
          return (
            <li key={id}>
              {"href" in state
                // The visible text is the link's name, so voice control users can say what they see.
                ? <a href={state.href} className={styles.card}>{content}</a>
                : <div className={`${styles.card} ${styles.planned}`}>{content}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
