import type { Pool, PoolClient } from "pg";
import type { CustomerRequest } from "../assistant/requests.ts";
import type { TestMessage } from "./assistant.ts";

/**
 * Test calls by voice (migration 0013). An editor starts a session inside
 * withOrganization(); the voice worker opens and finishes it through the
 * application's secret-protected endpoints, which call these with the pool.
 */

type Queryable = Pool | PoolClient;

export type OpenedVoiceSession = {
  organizationId: string;
  config: unknown;
  configUpdatedAt: Date | null;
  knowledge: Array<{ id: string; question: string; answer: string }>;
};

export class VoiceSessionError extends Error {
  readonly code: "unavailable" | "invalid";
  constructor(code: "unavailable" | "invalid") {
    super(code);
    this.name = "VoiceSessionError";
    this.code = code;
  }
}

function translated(error: unknown): unknown {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("voice_session_unavailable")) return new VoiceSessionError("unavailable");
  if (message.includes("invalid_messages") || message.includes("invalid_usage") || message.includes("invalid_request")) return new VoiceSessionError("invalid");
  return error;
}

/** Starts a test call in the current organization (owners and admins); returns the session id. */
export async function startVoiceSession(client: PoolClient): Promise<string> {
  const { rows } = await client.query<{ id: string }>("SELECT app.start_voice_session() AS id");
  return rows[0].id;
}

/** Opens a session once, before it expires; null otherwise. */
export async function openVoiceSession(pool: Queryable, sessionId: string): Promise<OpenedVoiceSession | null> {
  const { rows } = await pool.query<{ organization_id: string; config: unknown; config_updated_at: Date | null; knowledge: OpenedVoiceSession["knowledge"] }>(
    "SELECT organization_id, config, config_updated_at, knowledge FROM app.open_voice_session($1)",
    [sessionId],
  );
  const row = rows[0];
  return row ? { organizationId: row.organization_id, config: row.config, configUpdatedAt: row.config_updated_at, knowledge: row.knowledge } : null;
}

/** Stores the transcript of an opened session; returns the conversation id, or null when nothing was said. */
export async function finishVoiceSession(pool: Queryable, sessionId: string, messages: TestMessage[]): Promise<string | null> {
  try {
    const { rows } = await pool.query<{ id: string | null }>("SELECT app.finish_voice_session($1, $2) AS id", [sessionId, JSON.stringify(messages)]);
    return rows[0].id;
  } catch (error) {
    throw translated(error);
  }
}

export async function recordVoiceUsage(pool: Queryable, sessionId: string, usage: { inputTokens: number; outputTokens: number; costMicrodollars: number }): Promise<void> {
  try {
    await pool.query("SELECT app.record_voice_usage($1, $2, $3, $4)", [sessionId, usage.inputTokens, usage.outputTokens, usage.costMicrodollars]);
  } catch (error) {
    throw translated(error);
  }
}

/** The stored transcript of a finished session, or null. */
export async function voiceSessionTranscript(pool: Queryable, sessionId: string): Promise<TestMessage[] | null> {
  const { rows } = await pool.query<{ messages: TestMessage[] | null }>("SELECT app.voice_session_transcript($1) AS messages", [sessionId]);
  return rows[0]?.messages ?? null;
}

export async function recordVoiceRequest(pool: Queryable, sessionId: string, request: CustomerRequest): Promise<void> {
  try {
    await pool.query("SELECT app.record_voice_request($1, $2)", [sessionId, JSON.stringify(request)]);
  } catch (error) {
    throw translated(error);
  }
}
