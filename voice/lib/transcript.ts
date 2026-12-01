import type { CallUsage, TranscriptMessage } from "./app-client.ts";

/**
 * What the worker keeps from a call: the words as text (never audio) and
 * the amounts each provider used, sent to the site once at the end.
 */

const MAX_MESSAGES = 200;
const MAX_BODY = 4000;
const ROOM_PREFIX = "test-call-";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The session id in a test call's room name (test-call-<uuid>), or null for any other room. */
export function sessionIdFromRoom(name: string | undefined): string | null {
  if (!name?.startsWith(ROOM_PREFIX)) return null;
  const id = name.slice(ROOM_PREFIX.length);
  return UUID.test(id) ? id.toLowerCase() : null;
}

export class Transcript {
  #messages: TranscriptMessage[] = [];

  /** Adds what the caller (role "user") or the assistant said; other roles and empty text are ignored. */
  add(role: string, text: string | undefined): void {
    const speaker = role === "user" ? "customer" : role === "assistant" ? "assistant" : null;
    const body = text?.trim();
    if (!speaker || !body || this.#messages.length >= MAX_MESSAGES) return;
    this.#messages.push({ speaker, body: body.length > MAX_BODY ? `${body.slice(0, MAX_BODY - 1)}…` : body });
  }

  messages(): TranscriptMessage[] {
    return this.#messages.map((message) => ({ ...message }));
  }
}

type ModelUsage = { type?: string; inputTokens?: number; outputTokens?: number; audioDurationMs?: number; charactersCount?: number };

const amount = (value: number | undefined): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);

/** Totals from the session's usage summaries (one per provider and model). */
export function callUsage(modelUsage: readonly ModelUsage[]): CallUsage {
  let inputTokens = 0;
  let outputTokens = 0;
  let sttMs = 0;
  let ttsCharacters = 0;
  for (const usage of modelUsage) {
    if (usage.type === "llm_usage") {
      inputTokens += amount(usage.inputTokens);
      outputTokens += amount(usage.outputTokens);
    } else if (usage.type === "stt_usage") {
      sttMs += amount(usage.audioDurationMs);
    } else if (usage.type === "tts_usage") {
      ttsCharacters += amount(usage.charactersCount);
    }
  }
  return { inputTokens: Math.round(inputTokens), outputTokens: Math.round(outputTokens), sttSeconds: Math.ceil(sttMs / 1000), ttsCharacters: Math.round(ttsCharacters) };
}
