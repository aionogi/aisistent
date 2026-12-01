"use server";

import { headers } from "next/headers";
import { assistantConfig } from "../../../../../../../lib/assistant/config.ts";
import { getCurrentAccount } from "../../../../../../../lib/auth/account.ts";
import { mfaRequired } from "../../../../../../../lib/auth/auth0.ts";
import { assistantBudgetAvailable } from "../../../../../../../lib/db/assistant.ts";
import { canManage, ForbiddenError, withOrganization } from "../../../../../../../lib/db/context.ts";
import { getPool } from "../../../../../../../lib/db/pool.ts";
import { startVoiceSession } from "../../../../../../../lib/db/voice.ts";
import { actionLimit, actionLog } from "../../../../../../../lib/operations/action-guard.ts";
import { checkRateLimit, limitMessage } from "../../../../../../../lib/operations/rate-limits.ts";
import { MAX_TEST_CALL_SECONDS, voiceConfig } from "../../../../../../../lib/voice/config.ts";
import { testCallToken } from "../../../../../../../lib/voice/livekit.ts";

export type TestCallStart =
  | { status: "ok"; serverUrl: string; token: string; maxSeconds: number }
  | { status: "error"; message: string };

const error = (message: string): TestCallStart => ({ status: "error", message });

/**
 * Starts a voice test call: owner or admin with MFA, within the per-person and
 * per-firm limits and the daily budget. Returns a 10-minute LiveKit token for
 * one room; the voice worker joins it and opens the session once.
 */
export async function startTestCallAction(organizationId: string): Promise<TestCallStart> {
  const voice = voiceConfig();
  const assistant = assistantConfig();
  if (!voice || !assistant) return error("Probni poziv nije uključen na ovom serveru.");
  const account = await getCurrentAccount();
  const pool = getPool();
  if (!account || !pool) return error("Sesija je istekla. Prijavite se ponovo.");
  const rateError = await actionLimit(pool, "voice.call", account.userId);
  if (rateError) return error(rateError);
  if (mfaRequired() && !account.mfa) {
    await actionLog("voice.call", "denied");
    return error("Za probni poziv potrebna je prijava sa dvofaktorskom potvrdom.");
  }

  let sessionId: string | null;
  try {
    sessionId = await withOrganization(pool, { userId: account.userId, organizationId }, async (client, role) => {
      if (!canManage(role)) return null;
      if (!(await assistantBudgetAvailable(client, assistant.dailyBudgetMicrodollars))) return "budget";
      return startVoiceSession(client);
    });
  } catch (cause) {
    if (cause instanceof ForbiddenError) return error("Nemate pristup ovoj firmi.");
    await actionLog("voice.call", "error", cause);
    return error("Probni poziv trenutno nije dostupan. Pokušajte ponovo.");
  }
  if (sessionId === null) {
    await actionLog("voice.call", "denied");
    return error("Probni poziv je dostupan vlasniku i administratorima firme.");
  }
  if (sessionId === "budget") return error("Dnevni limit troška za AI na ovom serveru je potrošen. Pokušajte sutra.");

  // Counted only after membership is confirmed, so outsiders cannot use up a firm's allowance.
  const requestId = (await headers()).get("x-request-id") ?? undefined;
  const daily = await checkRateLimit(pool, "voice.daily", organizationId, requestId);
  if (!daily.allowed) return error(daily.status === 429 ? "Dnevni broj probnih poziva za ovu firmu je potrošen. Pokušajte sutra." : limitMessage(daily));

  const token = await testCallToken(voice, { sessionId, identity: account.userId, name: "Vlasnik" });
  await actionLog("voice.call", "success");
  return { status: "ok", serverUrl: voice.livekitUrl, token, maxSeconds: MAX_TEST_CALL_SECONDS };
}
