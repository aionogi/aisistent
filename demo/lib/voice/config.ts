/**
 * Server configuration of the voice test call (M4 telephony, step 1). Off
 * unless the operator sets VOICE_ENABLED=true and every value below; the AI
 * assistant itself must be on too (lib/assistant/config.ts). LiveKit carries
 * the audio; the voice worker (voice/) reaches this site with VOICE_AGENT_SECRET.
 */

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
export const DEFAULT_VOICE_AGENT_NAME = "aisistent-voice";
/** Longest test call; the worker ends the call at this point. */
export const MAX_TEST_CALL_SECONDS = 300;

export type VoiceConfig = {
  /** LiveKit project address, wss:// (ws:// only on this computer). */
  livekitUrl: string;
  apiKey: string;
  apiSecret: string;
  /** Shared with the voice worker; guards the two worker endpoints. */
  agentSecret: string;
  /** The name the worker registers under; calls are dispatched to it. */
  agentName: string;
};

function livekitUrl(value: string | undefined): string | null {
  try {
    const url = new URL(value?.trim() ?? "");
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
    if (url.protocol === "wss:" || (url.protocol === "ws:" && LOOPBACK_HOSTS.has(url.hostname))) return url.origin;
  } catch {
    // A malformed address leaves voice off.
  }
  return null;
}

export function voiceConfig(env: Record<string, string | undefined> = process.env): VoiceConfig | null {
  if (env.VOICE_ENABLED?.trim() !== "true") return null;
  const url = livekitUrl(env.LIVEKIT_URL);
  const apiKey = env.LIVEKIT_API_KEY?.trim();
  const apiSecret = env.LIVEKIT_API_SECRET?.trim();
  const agentSecret = env.VOICE_AGENT_SECRET?.trim();
  const agentName = env.VOICE_AGENT_NAME?.trim() || DEFAULT_VOICE_AGENT_NAME;
  if (!url || !apiKey || !apiSecret || /\s/.test(apiKey + apiSecret) || !agentSecret || agentSecret.length < 32 || /\s/.test(agentSecret) || !/^[a-z0-9-]{1,60}$/.test(agentName)) return null;
  return { livekitUrl: url, apiKey, apiSecret, agentSecret, agentName };
}

/** The https origin a browser also talks to for this LiveKit project (region lookup), next to the wss one. */
export function livekitOrigins(config: Pick<VoiceConfig, "livekitUrl">): string[] {
  const url = new URL(config.livekitUrl);
  const secure = url.protocol === "wss:";
  return [url.origin, `${secure ? "https" : "http"}://${url.host}`];
}
