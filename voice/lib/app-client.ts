import type { WorkerConfig } from "./config.ts";

/**
 * The worker's only connection to the aisistent site: it opens a call once to
 * get the greeting and instructions built from the firm's settings, and
 * reports the transcript and usage once at the end. Both requests carry
 * VOICE_AGENT_SECRET; redirects are refused so the secret never goes to
 * another address.
 */

export type CallSettings = {
  greeting: string;
  instructions: string;
  assistantName: string;
  maxSeconds: number;
  model: string;
};

export type TranscriptMessage = { speaker: "customer" | "assistant"; body: string };
export type CallUsage = { inputTokens: number; outputTokens: number; sttSeconds: number; ttsCharacters: number };
export type FinishReport = { sessionId: string; messages: TranscriptMessage[]; usage: CallUsage };

type Fetch = typeof fetch;
const TIMEOUT_MS = 10_000;

function post(config: WorkerConfig, path: string, body: unknown, fetchImpl: Fetch): Promise<Response> {
  return fetchImpl(`${config.appUrl}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.agentSecret}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

const text = (value: unknown, max: number): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= max;

/** Checks what the site sent, since the worker passes it to paid providers. */
export function parseCallSettings(body: unknown): CallSettings | null {
  if (!body || typeof body !== "object") return null;
  const { greeting, instructions, assistantName, maxSeconds, model } = body as Record<string, unknown>;
  if (!text(greeting, 2000) || !text(instructions, 200_000) || !text(assistantName, 200)) return null;
  if (typeof maxSeconds !== "number" || !Number.isInteger(maxSeconds) || maxSeconds < 30 || maxSeconds > 3600) return null;
  if (typeof model !== "string" || !/^claude-[a-z0-9.-]{1,80}$/.test(model)) return null;
  return { greeting: greeting.trim(), instructions, assistantName: assistantName.trim(), maxSeconds, model };
}

/** Opens a call; null when the site does not know the session or it was already opened. */
export async function openCall(config: WorkerConfig, sessionId: string, fetchImpl: Fetch = fetch): Promise<CallSettings | null> {
  const response = await post(config, "/api/voice/session/", { sessionId }, fetchImpl);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The site refused to open the call (HTTP ${response.status}).`);
  return parseCallSettings(await response.json());
}

/**
 * Reports a finished call. Retries a failed connection or a server error a
 * few times; a refusal (4xx) is final. Returns whether the site stored it.
 */
export async function finishCall(config: WorkerConfig, report: FinishReport, fetchImpl: Fetch = fetch, delays: number[] = [1000, 3000]): Promise<boolean> {
  for (let attempt = 0; ; attempt += 1) {
    let status = 0;
    try {
      const response = await post(config, "/api/voice/finish/", report, fetchImpl);
      status = response.status;
      await response.body?.cancel();
      if (response.ok) return true;
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) return false;
    } catch {
      // A failed connection or timeout; retried below.
    }
    const delay = delays[attempt];
    if (delay === undefined) return false;
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}
