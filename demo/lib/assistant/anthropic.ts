import Anthropic from "@anthropic-ai/sdk";
import type { TestMessage } from "../db/assistant.ts";
import { DEFAULT_ASSISTANT_EFFORT, type AssistantConfig } from "./config.ts";
import { unusableReply } from "./reply-check.ts";
import type { ProviderUsage } from "./pricing.ts";

/**
 * Anthropic's Messages API, the only code that knows the AI provider. A
 * different provider replaces this file and keeps `replyToCustomer`'s shape.
 */

const TIMEOUT_MS = 25_000;
// Room for the model's reasoning at medium effort plus a short answer; only what is used is billed.
const MAX_TOKENS = 4000;

export type ReplyOutcome = "answered" | "refused" | "incomplete";
/**
 * `rejected` holds replies the checks in reply-check.ts kept from the customer.
 * Only the evaluation prints them; the app never shows, stores or logs them.
 */
export type ProviderReply = { text: string | null; outcome: ReplyOutcome; usage: ProviderUsage; rejected?: string[] };
export type ProviderFailure = "key_rejected" | "rate_limited" | "overloaded" | "request_rejected" | "timeout" | "unreachable" | "provider_error";

/**
 * Carries only a fixed code: it reaches logs and error reporting, so never the
 * conversation or the provider's reply. Codes stay under 20 characters, which
 * error reporting would otherwise replace as possible tokens.
 */
export class AssistantProviderError extends Error {
  readonly code: ProviderFailure;
  constructor(code: ProviderFailure) {
    super(code);
    this.name = "AssistantProviderError";
    this.code = code;
  }
}

/** The transcript as API turns: it starts with the customer's first message (the greeting is in the instructions). */
export function providerMessages(transcript: TestMessage[]): Anthropic.MessageParam[] {
  const start = transcript.findIndex((message) => message.speaker === "customer");
  if (start < 0) return [];
  return transcript.slice(start).map((message) => ({ role: message.speaker === "customer" ? "user" : "assistant", content: message.body }));
}

function failureFor(error: unknown): ProviderFailure {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return "key_rejected";
  if (error instanceof Anthropic.RateLimitError) return "rate_limited";
  if (error instanceof Anthropic.APIConnectionTimeoutError) return "timeout";
  if (error instanceof Anthropic.APIConnectionError) return "unreachable";
  if (error instanceof Anthropic.InternalServerError) return error.status === 529 ? "overloaded" : "provider_error";
  if (error instanceof Anthropic.APIError && typeof error.status === "number" && error.status >= 400 && error.status < 500) return "request_rejected";
  return "provider_error";
}

/**
 * Asks the model for the assistant's next reply to the customer's last message.
 * A reply that must not be shown (the model talking to itself, or English to a
 * customer who wrote in another language: lib/assistant/reply-check.ts) is
 * asked for once more; if the second one is unusable too, no text is returned
 * and the caller shows its fallback. Usage covers both requests.
 */
export async function replyToCustomer(config: AssistantConfig, instructions: string, transcript: TestMessage[]): Promise<ProviderReply> {
  const messages = providerMessages(transcript);
  if (messages.length === 0 || messages[messages.length - 1].role !== "user") throw new AssistantProviderError("request_rejected");
  const client = new Anthropic({ apiKey: config.apiKey, baseURL: config.baseURL, timeout: TIMEOUT_MS, maxRetries: 1 });
  const last = messages[messages.length - 1].content;
  const customerMessage = typeof last === "string" ? last : "";
  const first = await requestReply(client, config, instructions, messages);
  if (first.text === null || !unusableReply(customerMessage, first.text)) return first;
  const second = await requestReply(client, config, instructions, messages);
  const usage: ProviderUsage = {
    inputTokens: first.usage.inputTokens + second.usage.inputTokens,
    outputTokens: first.usage.outputTokens + second.usage.outputTokens,
    cacheCreationInputTokens: (first.usage.cacheCreationInputTokens ?? 0) + (second.usage.cacheCreationInputTokens ?? 0),
    cacheReadInputTokens: (first.usage.cacheReadInputTokens ?? 0) + (second.usage.cacheReadInputTokens ?? 0),
  };
  if (second.text !== null && unusableReply(customerMessage, second.text)) return { text: null, outcome: "incomplete", usage, rejected: [first.text, second.text] };
  return { ...second, usage, rejected: [first.text] };
}

async function requestReply(client: Anthropic, config: AssistantConfig, instructions: string, messages: Anthropic.MessageParam[]): Promise<ProviderReply> {
  let response: Anthropic.Message;
  try {
    response = await client.messages.create({
      model: config.model,
      max_tokens: MAX_TOKENS,
      // Thinking stays at the model's default (adaptive). Medium effort gives it room to think before
      // replying; at low it sometimes corrected itself in the visible reply instead.
      output_config: { effort: config.effort ?? DEFAULT_ASSISTANT_EFFORT },
      system: instructions,
      messages,
    });
  } catch (error) {
    throw new AssistantProviderError(failureFor(error));
  }

  const usage: ProviderUsage = {
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
    cacheCreationInputTokens: response.usage.cache_creation_input_tokens ?? 0,
    cacheReadInputTokens: response.usage.cache_read_input_tokens ?? 0,
  };
  if (response.stop_reason === "refusal") return { text: null, outcome: "refused", usage };
  // A response can begin with thinking blocks; only text blocks are the answer.
  const text = response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("").trim();
  if (!text) return { text: null, outcome: "incomplete", usage };
  return { text: text.slice(0, 2000), outcome: "answered", usage };
}

export type JsonReply = { value: unknown; usage: ProviderUsage };

/**
 * One request whose answer must follow a JSON schema (structured output), for
 * reading a conversation rather than replying to it. Low effort: the task is
 * extraction. Returns null as the value when the model refused or the answer
 * was not JSON.
 */
export async function askForJson(config: AssistantConfig, instructions: string, input: string, schema: Record<string, unknown>): Promise<JsonReply> {
  const client = new Anthropic({ apiKey: config.apiKey, baseURL: config.baseURL, timeout: TIMEOUT_MS, maxRetries: 1 });
  let response: Anthropic.Message;
  try {
    response = await client.messages.create({
      model: config.model,
      max_tokens: MAX_TOKENS,
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      system: instructions,
      messages: [{ role: "user", content: input }],
    });
  } catch (error) {
    throw new AssistantProviderError(failureFor(error));
  }
  const usage: ProviderUsage = {
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
    cacheCreationInputTokens: response.usage.cache_creation_input_tokens ?? 0,
    cacheReadInputTokens: response.usage.cache_read_input_tokens ?? 0,
  };
  if (response.stop_reason !== "end_turn") return { value: null, usage };
  const text = response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
  try {
    return { value: JSON.parse(text), usage };
  } catch {
    return { value: null, usage };
  }
}
