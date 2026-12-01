import type { Pool } from "pg";
import { assistantBudgetAvailable, getTestTranscript, recordAssistantUsage, type TestMessage } from "../db/assistant.ts";
import { withOrganization } from "../db/context.ts";
import { recordSiteChatRequest, recordTestRequest } from "../db/requests.ts";
import { getSiteThread, recordSiteChatUsage } from "../db/site-chat.ts";
import { recordVoiceRequest, recordVoiceUsage, voiceSessionTranscript } from "../db/voice.ts";
import { logEvent } from "../operations/logging.ts";
import { visitorTokenHash } from "../site-chat/token.ts";
import { askForJson } from "./anthropic.ts";
import type { AssistantConfig } from "./config.ts";
import { costMicrodollars, type ProviderUsage } from "./pricing.ts";
import { customerGavePhone, parseRequest, REQUEST_INSTRUCTIONS, REQUEST_SCHEMA, requestInput, type CustomerRequest } from "./requests.ts";

/**
 * Records a request for the team after a reply was sent, so the customer never
 * waits for it (the callers run it with Next.js `after()`). Only a
 * conversation in which the customer wrote something like a phone number
 * costs a provider request. Failures are logged with a fixed code and never
 * reach the customer.
 */

export type Extraction = { request: CustomerRequest | null; usage: ProviderUsage | null };

/** The request in a conversation, or null; no provider request without a phone number. */
export async function extractRequest(config: AssistantConfig, transcript: TestMessage[]): Promise<Extraction> {
  if (!customerGavePhone(transcript)) return { request: null, usage: null };
  const { value, usage } = await askForJson(config, REQUEST_INSTRUCTIONS, requestInput(transcript), REQUEST_SCHEMA);
  return { request: parseRequest(value, transcript), usage };
}

/** For a website visitor's conversation, found again by the visitor's token. */
export async function captureVisitorRequest(context: { pool: Pool; config: AssistantConfig | null; requestId?: string }, input: { publicId: string; token: string }): Promise<CustomerRequest | null> {
  const { pool, config, requestId } = context;
  const tokenHash = visitorTokenHash(input.token);
  if (!config || !tokenHash) return null;
  try {
    const thread = await getSiteThread(pool, input.publicId, tokenHash);
    if (!thread || !customerGavePhone(thread.messages)) return null;
    if (!(await assistantBudgetAvailable(pool, config.dailyBudgetMicrodollars))) return null;
    const { request, usage } = await extractRequest(config, thread.messages);
    if (usage) await recordSiteChatUsage(pool, input.publicId, { inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, costMicrodollars: costMicrodollars(config.model, usage) });
    if (request) await recordSiteChatRequest(pool, input.publicId, tokenHash, request);
    return request;
  } catch (cause) {
    logEvent("action.failed", { operation: "site.message", outcome: "error", requestId }, cause);
    return null;
  }
}

/** For an owner's or admin's test conversation. */
export async function captureTestRequest(context: { pool: Pool; config: AssistantConfig | null; userId: string; organizationId: string; requestId?: string }, conversationId: string): Promise<CustomerRequest | null> {
  const { pool, config, requestId } = context;
  if (!config) return null;
  const scope = { userId: context.userId, organizationId: context.organizationId };
  try {
    const transcript = await withOrganization(pool, scope, (client) => getTestTranscript(client, conversationId));
    if (!transcript || !customerGavePhone(transcript)) return null;
    if (!(await withOrganization(pool, scope, (client) => assistantBudgetAvailable(client, config.dailyBudgetMicrodollars)))) return null;
    const { request, usage } = await extractRequest(config, transcript);
    if (usage) await withOrganization(pool, scope, (client) => recordAssistantUsage(client, { inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, costMicrodollars: costMicrodollars(config.model, usage) }));
    if (request) await withOrganization(pool, scope, (client) => recordTestRequest(client, conversationId, request));
    return request;
  } catch (cause) {
    logEvent("action.failed", { operation: "assistant.message", outcome: "error", requestId }, cause);
    return null;
  }
}

/** For a finished test call, from the stored transcript. */
export async function captureVoiceRequest(context: { pool: Pool; config: AssistantConfig | null; requestId?: string }, sessionId: string): Promise<CustomerRequest | null> {
  const { pool, config, requestId } = context;
  if (!config) return null;
  try {
    const transcript = await voiceSessionTranscript(pool, sessionId);
    if (!transcript || !customerGavePhone(transcript)) return null;
    if (!(await assistantBudgetAvailable(pool, config.dailyBudgetMicrodollars))) return null;
    const { request, usage } = await extractRequest(config, transcript);
    if (usage) await recordVoiceUsage(pool, sessionId, { inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, costMicrodollars: costMicrodollars(config.model, usage) });
    if (request) await recordVoiceRequest(pool, sessionId, request);
    return request;
  } catch (cause) {
    logEvent("action.failed", { operation: "voice.call", outcome: "error", requestId }, cause);
    return null;
  }
}
