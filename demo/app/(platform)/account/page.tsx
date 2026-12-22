import type { Metadata } from "next";
import { CircleAlert, CircleCheck, LogIn, ShieldCheck } from "lucide-react";
import AccountFrame from "../../../components/account/AccountFrame";
import CreateOrganizationForm from "../../../components/account/CreateOrganizationForm";
import DeleteAccountForm from "../../../components/account/DeleteAccountForm";
import OrganizationList from "../../../components/account/OrganizationList";
import SignOutEverywhereForm from "../../../components/account/SignOutEverywhereForm";
import styles from "../../../components/account/account.module.css";
import { Notice } from "../../../components/workspace/FormControls";
import { getCurrentAccount } from "../../../lib/auth/account.ts";
import { getAuth0, MFA_STEP_UP_PATH, mfaRequired } from "../../../lib/auth/auth0.ts";
import { deletionPhrase } from "../../../lib/auth/deletion-phrase.ts";
import { identityDeletionConfig } from "../../../lib/auth/identity-deletion.ts";
import { listSoleOwnerships } from "../../../lib/db/account-deletion.ts";
import { withUser } from "../../../lib/db/context.ts";
import { untilMigrated } from "../../../lib/db/missing-migration.ts";
import { getPool } from "../../../lib/db/pool.ts";
import { listMemberships } from "../../../lib/db/repositories.ts";
import { listMySessions } from "../../../lib/db/sessions.ts";
import { APP_HOME_PATH, organizationHomePath } from "../../../lib/workspace/entry.ts";
import { deleteAccountAction, signOutEverywhereAction } from "./actions.ts";

export const metadata: Metadata = { title: "Nalog — aisistent" };

// Server-rendered, so the zone is explicit: the server may run in UTC.
const sessionTime = new Intl.DateTimeFormat("sr-Latn-RS", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Belgrade" });

const STATUS_MESSAGES: Record<string, { tone: "success" | "warning"; text: string }> = {
  created: { tone: "success", text: "Firma je napravljena. Vi ste njen vlasnik." },
  "login-failed": { tone: "warning", text: "Prijava nije uspela. Pokušajte ponovo." },
  left: { tone: "success", text: "Napustili ste firmu." },
  "organization-deleted": { tone: "success", text: "Firma i njeni podaci su trajno obrisani." },
};

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const { status } = await searchParams;
  const message = typeof status === "string" ? STATUS_MESSAGES[status] : undefined;

  if (!getAuth0()) {
    return (
      <AccountFrame signedIn={false}>
        <section className={styles.card} aria-labelledby="account-title">
          <h1 id="account-title">Prijava još nije podešena</h1>
          <p className={styles.lead}>Na ovom serveru nisu postavljeni podaci za Auth0 i bazu podataka. Demo radni prostor sa primerima i dalje radi bez prijave.</p>
          <a href="/workspace/" className={styles.primaryLink}>Otvori demo radni prostor</a>
        </section>
      </AccountFrame>
    );
  }

  const account = await getCurrentAccount();
  if (!account && status === "account-deleted") {
    // No sign-in button here: the provider's session may still be open, and one click would open a new account.
    return (
      <AccountFrame signedIn={false}>
        <section className={styles.card} aria-labelledby="account-title">
          <h1 id="account-title">Nalog je obrisan</h1>
          <p className={styles.lead}>Vaši podaci, članstva u firmama i sve prijave su trajno obrisani iz aplikacije. Ostaje još da se u ovom pregledaču odjavite i kod servisa za prijavu.</p>
          <a href="/auth/logout" className={styles.primaryLink}>Završi odjavu</a>
        </section>
      </AccountFrame>
    );
  }
  if (!account) {
    return (
      <AccountFrame signedIn={false}>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <section className={styles.card} aria-labelledby="account-title">
          <h1 id="account-title">Prijavite se</h1>
          <p className={styles.lead}>Prijava se obavlja preko Auth0. Posle prijave možete da napravite svoju firmu i podesite asistenta.</p>
          <a href={`/auth/login?returnTo=${APP_HOME_PATH}`} className={styles.primaryLink}><LogIn size={16} aria-hidden="true" />Prijava</a>
        </section>
      </AccountFrame>
    );
  }

  const memberships = await listMemberships(getPool()!, account.userId);
  const sessions = await withUser(getPool()!, account.userId, (client) => listMySessions(client));
  // Null until migration 0014 is applied: the page then has no deletion section.
  const soleOwnerships = await untilMigrated(withUser(getPool()!, account.userId, (client) => listSoleOwnerships(client)), null);
  const needsMfa = mfaRequired() && !account.mfa;

  return (
    <AccountFrame signedIn>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <section className={styles.card} aria-labelledby="account-title">
        <h1 id="account-title">Vaš nalog</h1>
        <div className={styles.identity}>
          <strong>{account.name ?? account.email ?? "Korisnik"}</strong>
          {account.email && <span className={styles.lead}>{account.email}</span>}
        </div>
        <div className={styles.identity}>
          {account.emailVerified
            ? <span className={styles.chip}><CircleCheck size={13} aria-hidden="true" />Email potvrđen</span>
            : <span className={`${styles.chip} ${styles.chipWarn}`}><CircleAlert size={13} aria-hidden="true" />Email nije potvrđen</span>}
          {account.mfa
            ? <span className={styles.chip}><ShieldCheck size={13} aria-hidden="true" />Ova prijava: sa dvofaktorskom potvrdom</span>
            : <span className={`${styles.chip} ${styles.chipWarn}`}><CircleAlert size={13} aria-hidden="true" />Ova prijava: bez dvofaktorske potvrde</span>}
        </div>
      </section>

      <section className={styles.card} aria-labelledby="organizations-title">
        <h2 id="organizations-title">Vaše firme</h2>
        {memberships.length === 0
          ? <p className={styles.empty}>Još niste član nijedne firme.</p>
          : <OrganizationList memberships={memberships} />}
        <p className={styles.note}>Otvorite firmu da biste podesili asistenta i bazu znanja. Podaci se čuvaju za firmu; demo radni prostor i dalje koristi samo primere iz pregledača.</p>
      </section>

      <section id="nova-firma" className={styles.card} aria-labelledby="create-title">
        <h2 id="create-title">Nova firma</h2>
        {!account.emailVerified && <Notice tone="warning">Potvrdite email adresu preko poruke koju vam je poslao Auth0, pa se ponovo prijavite.</Notice>}
        {needsMfa && (
          <Notice tone="warning" action={<a href={MFA_STEP_UP_PATH} className={styles.textLink}>Potvrdi</a>}>
            Za pravljenje firme potrebna je prijava sa dvofaktorskom potvrdom.
          </Notice>
        )}
        <CreateOrganizationForm disabled={!account.emailVerified || needsMfa} />
      </section>

      <section className={styles.card} aria-labelledby="sessions-title">
        <h2 id="sessions-title">Prijave na uređajima</h2>
        <p className={styles.lead}>{sessions.length <= 1 ? "Trenutno ste prijavljeni samo ovde." : `Aktivnih prijava: ${sessions.length}. Svaki uređaj ili pregledač ima svoju prijavu.`}</p>
        {sessions.length > 0 && (
          <ul className={styles.sessions}>
            {sessions.map((session, index) => (
              <li key={index}>
                <strong>Prijava {sessionTime.format(session.createdAt)}</strong>
                <span>Poslednja aktivnost {sessionTime.format(session.updatedAt)} · ističe {sessionTime.format(session.expiresAt)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className={styles.note}>Ako ne prepoznajete neku prijavu ili ste izgubili uređaj, odjavite se sa svih uređaja, pa se ponovo prijavite ovde. Ako sumnjate da je neko saznao vašu lozinku, promenite je. Ne čuvamo podatke o uređaju ni lokaciji, samo vreme prijave.</p>
        <SignOutEverywhereForm action={signOutEverywhereAction} />
      </section>

      {soleOwnerships && <section className={`${styles.card} ${styles.dangerCard}`} aria-labelledby="delete-title">
        <h2 id="delete-title">Brisanje naloga</h2>
        <p className={styles.lead}>
          Trajno briše vaše ime, email adresu, članstva u firmama i sve prijave. {identityDeletionConfig() ? "Briše se i vaša prijava kod servisa Auth0." : "Prijava kod servisa Auth0 briše se naknadno."} Ono što ste uneli u firme ostaje tim firmama, bez vašeg imena. Ovo ne može da se poništi.
        </p>
        {soleOwnerships.length > 0 ? (
          <>
            <Notice tone="warning">Nalog još ne može da se obriše, jer ste jedini vlasnik {soleOwnerships.length === 1 ? "ove firme. Postavite drugog vlasnika na stranici Tim ili je obrišite na stranici Firma." : "ovih firmi. Svakoj postavite drugog vlasnika na stranici Tim ili je obrišite na stranici Firma."}</Notice>
            <ul className={styles.organizations}>
              {soleOwnerships.map(({ organizationId, organizationName }) => (
                <li key={organizationId} className={styles.blockingOrganization}>
                  <strong>{organizationName}</strong>
                  <span className={styles.blockingLinks}>
                    <a href={`${organizationHomePath(organizationId)}team/`} className={styles.textLink} aria-label={`Tim: ${organizationName}`}>Tim</a>
                    <a href={`${organizationHomePath(organizationId)}settings/`} className={styles.textLink} aria-label={`Firma: ${organizationName}`}>Firma</a>
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : needsMfa ? (
          <Notice tone="warning" action={<a href={MFA_STEP_UP_PATH} className={styles.textLink}>Potvrdi</a>}>
            Za brisanje naloga potrebna je prijava sa dvofaktorskom potvrdom.
          </Notice>
        ) : (
          <DeleteAccountForm phrase={deletionPhrase(account.email)} action={deleteAccountAction} />
        )}
      </section>}
    </AccountFrame>
  );
}
