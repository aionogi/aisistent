import { buildInstructions } from "../assistant/instructions.ts";
import type { TestMessage } from "../db/assistant.ts";
import { greetingDisclosesAi, greetingWithAiDisclosure } from "../workspace/disclosure.ts";
import type { WorkspaceDraft } from "../workspace/types.ts";
import { MAX_TEST_CALL_SECONDS } from "./config.ts";
import type { VoiceUsage } from "./pricing.ts";

/**
 * What the voice worker gets for a call and what it sends back, checked here
 * because the worker is a separate program on another host.
 */

/** The first words of a call. It always says that an AI answers, even when the firm's greeting does not. */
export function spokenGreeting(draft: WorkspaceDraft): string {
  const name = draft.assistant.name.trim() || "Lena";
  const business = draft.business.name.trim();
  const configured = draft.assistant.greeting.trim();
  if (!configured) return business ? `Dobar dan, dobili ste ${business}. Ja sam ${name}, AI asistent. Kako mogu da pomognem?` : `Dobar dan, ja sam ${name}, AI asistent. Kako mogu da pomognem?`;
  return greetingDisclosesAi(configured) ? configured : greetingWithAiDisclosure(configured, name, 1000) ?? configured;
}

export type VoiceSessionSettings = { greeting: string; instructions: string; assistantName: string; maxSeconds: number };

export function voiceSessionSettings(draft: WorkspaceDraft, now: Date): VoiceSessionSettings {
  const greeting = spokenGreeting(draft);
  const withGreeting: WorkspaceDraft = { ...draft, assistant: { ...draft.assistant, greeting } };
  return {
    greeting,
    instructions: buildInstructions(withGreeting, now, "test-call"),
    assistantName: draft.assistant.name.trim() || "Lena",
    maxSeconds: MAX_TEST_CALL_SECONDS,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isSessionId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

const count = (value: unknown, max: number): number | null => (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max ? value : null);

/** The worker's report at the end of a call, or null when it does not hold up. */
export function parseFinishReport(body: unknown): { sessionId: string; messages: TestMessage[]; usage: VoiceUsage } | null {
  if (!body || typeof body !== "object") return null;
  const { sessionId, messages, usage } = body as Record<string, unknown>;
  if (!isSessionId(sessionId) || !Array.isArray(messages) || messages.length > 200 || !usage || typeof usage !== "object") return null;
  const transcript: TestMessage[] = [];
  for (const message of messages) {
    const { speaker, body: text } = (message ?? {}) as Record<string, unknown>;
    if ((speaker !== "customer" && speaker !== "assistant") || typeof text !== "string") return null;
    const trimmed = text.trim();
    if (!trimmed) continue;
    if (trimmed.length > 4000) return null;
    transcript.push({ speaker, body: trimmed });
  }
  const raw = usage as Record<string, unknown>;
  const inputTokens = count(raw.inputTokens, 10_000_000);
  const outputTokens = count(raw.outputTokens, 1_000_000);
  const sttSeconds = count(raw.sttSeconds, 7200);
  const ttsCharacters = count(raw.ttsCharacters, 1_000_000);
  if (inputTokens === null || outputTokens === null || sttSeconds === null || ttsCharacters === null) return null;
  return { sessionId, messages: transcript, usage: { inputTokens, outputTokens, sttSeconds, ttsCharacters } };
}
