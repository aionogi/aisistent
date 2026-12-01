import { randomUUID } from "node:crypto";
import { assistantConfig } from "../../../../lib/assistant/config.ts";
import { getPool } from "../../../../lib/db/pool.ts";
import { openVoiceSession } from "../../../../lib/db/voice.ts";
import { logEvent } from "../../../../lib/operations/logging.ts";
import { checkRateLimit, clientIdentity } from "../../../../lib/operations/rate-limits.ts";
import { voiceConfig } from "../../../../lib/voice/config.ts";
import { isSessionId, voiceSessionSettings } from "../../../../lib/voice/session.ts";
import { workerAuthorized } from "../../../../lib/voice/worker-auth.ts";
import { draftFromStored } from "../../../../lib/workspace/persistence.ts";

// The voice worker opens a test call here once, with VOICE_AGENT_SECRET, and
// gets the greeting and the instructions built from the firm's settings. It
// never gets database access or the firm's raw data.
//   POST {"sessionId":"<uuid>"} → {greeting, instructions, assistantName, maxSeconds, model}
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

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
  const body = await request.json().catch(() => null) as { sessionId?: unknown } | null;
  if (!isSessionId(body?.sessionId)) return Response.json({ error: "invalid" }, { status: 400, headers: NO_STORE });
  try {
    const opened = await openVoiceSession(pool, body.sessionId);
    if (!opened) return Response.json({ error: "unavailable" }, { status: 404, headers: NO_STORE });
    const draft = draftFromStored(opened.config, opened.knowledge, opened.configUpdatedAt);
    if (!draft) return Response.json({ error: "unavailable" }, { status: 404, headers: NO_STORE });
    return Response.json({ ...voiceSessionSettings(draft, new Date()), model: assistant.model }, { headers: NO_STORE });
  } catch (cause) {
    logEvent("action.failed", { operation: "voice.worker", outcome: "error", requestId }, cause);
    return Response.json({ error: "error" }, { status: 500, headers: NO_STORE });
  }
}
