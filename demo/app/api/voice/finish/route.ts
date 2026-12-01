import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { captureVoiceRequest } from "../../../../lib/assistant/capture.ts";
import { assistantConfig } from "../../../../lib/assistant/config.ts";
import { getPool } from "../../../../lib/db/pool.ts";
import { finishVoiceSession, recordVoiceUsage, VoiceSessionError } from "../../../../lib/db/voice.ts";
import { logEvent } from "../../../../lib/operations/logging.ts";
import { checkRateLimit, clientIdentity } from "../../../../lib/operations/rate-limits.ts";
import { voiceConfig } from "../../../../lib/voice/config.ts";
import { voiceCostMicrodollars } from "../../../../lib/voice/pricing.ts";
import { parseFinishReport } from "../../../../lib/voice/session.ts";
import { workerAuthorized } from "../../../../lib/voice/worker-auth.ts";

// The voice worker reports a finished test call here once: the transcript and
// what the call used. The call is stored as a "Probni poziv" conversation, its
// cost counts toward the daily budget, and a request for the team is taken
// from it afterwards.
//   POST {"sessionId","messages":[{speaker,body}],"usage":{inputTokens,outputTokens,sttSeconds,ttsCharacters}}
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 256 * 1024;

export async function POST(request: Request) {
  const requestId = randomUUID();
  const voice = voiceConfig();
  const assistant = assistantConfig();
  const pool = getPool();
  if (!voice || !assistant || !pool) return Response.json({ error: "not_configured" }, { status: 503, headers: NO_STORE });
  const limit = await checkRateLimit(pool, "voice.worker", clientIdentity(request.headers), requestId);
  if (!limit.allowed) return Response.json({ error: "limited" }, { status: limit.status, headers: NO_STORE });
  if (!workerAuthorized(request, voice)) {
    logEvent("request.blocked", { operation: "voice.worker", outcome: "denied", requestId });
    return Response.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) return Response.json({ error: "too_large" }, { status: 413, headers: NO_STORE });
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Handled below.
  }
  const report = parseFinishReport(parsed);
  if (!report) return Response.json({ error: "invalid" }, { status: 400, headers: NO_STORE });
  try {
    // Spending first, so a failed save still counts toward the daily limit.
    await recordVoiceUsage(pool, report.sessionId, { inputTokens: report.usage.inputTokens, outputTokens: report.usage.outputTokens, costMicrodollars: voiceCostMicrodollars(assistant.model, report.usage) });
    const conversationId = await finishVoiceSession(pool, report.sessionId, report.messages);
    if (conversationId) after(() => captureVoiceRequest({ pool, config: assistant, requestId }, report.sessionId));
    logEvent("action.completed", { operation: "voice.worker", outcome: "success", requestId });
    return Response.json({ conversationId }, { headers: NO_STORE });
  } catch (cause) {
    if (cause instanceof VoiceSessionError) return Response.json({ error: cause.code }, { status: cause.code === "invalid" ? 400 : 404, headers: NO_STORE });
    logEvent("action.failed", { operation: "voice.worker", outcome: "error", requestId }, cause);
    return Response.json({ error: "error" }, { status: 500, headers: NO_STORE });
  }
}
