"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getCurrentAccount } from "../../../lib/auth/account.ts";
import { mfaRequired } from "../../../lib/auth/auth0.ts";
import { deletionPhrase, matchesDeletionPhrase } from "../../../lib/auth/deletion-phrase.ts";
import { processIdentityDeletions } from "../../../lib/auth/identity-deletion.ts";
import { AccountDeletionError, deleteAccount } from "../../../lib/db/account-deletion.ts";
import { withUser } from "../../../lib/db/context.ts";
import { getPool } from "../../../lib/db/pool.ts";
import { createOrganization } from "../../../lib/db/repositories.ts";
import { endMySessions } from "../../../lib/db/sessions.ts";
import { actionLimit, actionLog } from "../../../lib/operations/action-guard.ts";
import { reportFailure } from "../../../lib/operations/logging.ts";
import { LAST_ORGANIZATION_COOKIE } from "../../../lib/workspace/entry.ts";

export type CreateOrganizationState = { error: string | null; name: string };
export type SignOutEverywhereState = { error: string | null; done: boolean };
export type DeleteAccountState = { error: string | null };

/**
 * Creates an organization owned by the signed-in user. Identity, email
 * verification, and MFA are checked here on the server; the form only
 * supplies the name.
 */
export async function createOrganizationAction(_previous: CreateOrganizationState, formData: FormData): Promise<CreateOrganizationState> {
  const name = String(formData.get("name") ?? "").trim();
  const account = await getCurrentAccount();
  const pool = getPool();
  if (!account || !pool) redirect("/auth/login?returnTo=/account/");
  const limitError = await actionLimit(pool, "organization.create", account.userId);
  if (limitError) return { error: limitError, name };
  if (!account.emailVerified) return { error: "Potvrdite email adresu pre nego što napravite firmu.", name };
  if (mfaRequired() && !account.mfa) return { error: "Za pravljenje firme potrebna je prijava sa dvofaktorskom potvrdom.", name };
  if (name.length < 2 || name.length > 60) return { error: "Naziv firme mora imati od 2 do 60 znakova.", name };

  let organizationId: string;
  try {
    organizationId = await createOrganization(pool, account.userId, name);
    await actionLog("organization.create", "success");
  } catch (error) {
    await actionLog("organization.create", "error", error);
    return { error: "Firma nije napravljena. Pokušajte ponovo kasnije.", name };
  }
  // Start guided setup for the new organization right away.
  redirect(`/org/${organizationId}/onboarding/`);
}

/**
 * Ends every application session of the signed-in user on every device. The
 * form then sends this browser through /auth/logout to end the identity
 * provider's session here too; sessions at the provider on other devices are
 * not affected.
 */
export async function signOutEverywhereAction(_previous: SignOutEverywhereState): Promise<SignOutEverywhereState> {
  const account = await getCurrentAccount();
  const pool = getPool();
  if (!account || !pool) return { error: null, done: true };
  const limitError = await actionLimit(pool, "account.sessions", account.userId);
  if (limitError) return { error: limitError, done: false };
  try {
    await withUser(pool, account.userId, (client) => endMySessions(client));
  } catch (error) {
    await actionLog("account.sessions", "error", error);
    return { error: "Odjava sa svih uređaja trenutno nije moguća. Pokušajte ponovo kasnije.", done: false };
  }
  await actionLog("account.sessions", "success");
  return { error: null, done: true };
}

/**
 * Permanently deletes the signed-in person's account: MFA when required and
 * the repeated phrase, checked here; the database refuses the only owner of a
 * firm. The sign-in identity is removed at the provider after the response,
 * and by the daily job if that fails or is not configured yet.
 */
export async function deleteAccountAction(_previous: DeleteAccountState, formData: FormData): Promise<DeleteAccountState> {
  const confirmation = String(formData.get("confirmation") ?? "").slice(0, 320);
  const account = await getCurrentAccount();
  const pool = getPool();
  if (!account || !pool) return { error: "Sesija je istekla. Prijavite se ponovo." };
  const limitError = await actionLimit(pool, "account.delete", account.userId);
  if (limitError) return { error: limitError };
  if (mfaRequired() && !account.mfa) {
    await actionLog("account.delete", "denied");
    return { error: "Za brisanje naloga potrebna je prijava sa dvofaktorskom potvrdom." };
  }
  if (!matchesDeletionPhrase(confirmation, deletionPhrase(account.email))) return { error: "Potvrda se ne poklapa. Upišite tačno ono što piše iznad polja." };
  try {
    await withUser(pool, account.userId, (client) => deleteAccount(client));
  } catch (error) {
    await actionLog("account.delete", error instanceof AccountDeletionError ? "denied" : "error", error);
    if (error instanceof AccountDeletionError && error.code === "last_owner") return { error: "Jedini ste vlasnik bar jedne firme. Prvo na stranici Tim postavite drugog vlasnika ili obrišite firmu." };
    if (error instanceof AccountDeletionError && error.code === "memberships_changed") return { error: "Vaše firme su se upravo promenile. Osvežite stranicu i pokušajte ponovo." };
    return { error: "Brisanje naloga trenutno nije moguće. Pokušajte ponovo kasnije." };
  }
  await actionLog("account.delete", "success");
  after(async () => {
    try {
      await processIdentityDeletions(pool);
    } catch (error) {
      reportFailure("account.identity_deletion", { operation: "account.delete" }, error);
    }
  });
  (await cookies()).delete(LAST_ORGANIZATION_COOKIE);
  redirect("/account/?status=account-deleted");
}
