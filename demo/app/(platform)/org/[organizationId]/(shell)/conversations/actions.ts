"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentAccount } from "../../../../../../lib/auth/account.ts";
import { mfaRequired } from "../../../../../../lib/auth/auth0.ts";
import { canManage, ForbiddenError, withOrganization } from "../../../../../../lib/db/context.ts";
import { deleteConversation } from "../../../../../../lib/db/conversations.ts";
import { getPool } from "../../../../../../lib/db/pool.ts";
import { setRequestStatus } from "../../../../../../lib/db/requests.ts";
import { actionLimit, actionLog } from "../../../../../../lib/operations/action-guard.ts";

export type ConversationActionResult = { error: string | null };

/** Deletes one stored conversation: owners and admins, with MFA when required; RLS enforces the same. */
export async function deleteConversationAction(organizationId: string, conversationId: string): Promise<ConversationActionResult> {
  const account = await getCurrentAccount();
  const pool = getPool();
  if (!account || !pool) return { error: "Sesija je istekla. Prijavite se ponovo." };
  const limitError = await actionLimit(pool, "workspace.save", account.userId);
  if (limitError) return { error: limitError };
  if (mfaRequired() && !account.mfa) return { error: "Za brisanje razgovora potrebna je prijava sa dvofaktorskom potvrdom." };
  let deleted: boolean;
  try {
    deleted = await withOrganization(pool, { userId: account.userId, organizationId }, (client, role) => canManage(role) ? deleteConversation(client, conversationId) : Promise.resolve(false));
  } catch (error) {
    await actionLog("workspace.save", error instanceof ForbiddenError ? "denied" : "error", error);
    return { error: error instanceof ForbiddenError ? "Nemate pristup ovoj firmi." : "Brisanje trenutno nije moguće. Pokušajte ponovo kasnije." };
  }
  await actionLog("workspace.save", deleted ? "success" : "denied");
  if (!deleted) return { error: "Razgovor nije obrisan: ne postoji više ili nemate pravo da ga obrišete." };
  revalidatePath(`/org/${organizationId}/conversations/`);
  redirect(`/org/${organizationId}/conversations/`);
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Any member marks a request for the team done, or open again; the database checks membership and the organization. */
export async function setRequestStatusAction(organizationId: string, requestId: unknown, status: unknown): Promise<ConversationActionResult> {
  const account = await getCurrentAccount();
  const pool = getPool();
  if (!account || !pool) return { error: "Sesija je istekla. Prijavite se ponovo." };
  const limitError = await actionLimit(pool, "request.status", account.userId);
  if (limitError) return { error: limitError };
  if (typeof requestId !== "string" || !uuidPattern.test(requestId) || (status !== "open" && status !== "done")) return { error: "Neispravan zahtev." };
  try {
    await withOrganization(pool, { userId: account.userId, organizationId }, (client) => setRequestStatus(client, requestId, status));
  } catch (error) {
    await actionLog("request.status", error instanceof ForbiddenError ? "denied" : "error", error);
    return { error: error instanceof ForbiddenError ? "Nemate pristup ovoj firmi." : "Izmena trenutno nije moguća. Pokušajte ponovo." };
  }
  await actionLog("request.status", "success");
  revalidatePath(`/org/${organizationId}/conversations/`);
  revalidatePath(`/org/${organizationId}/`);
  return { error: null };
}
