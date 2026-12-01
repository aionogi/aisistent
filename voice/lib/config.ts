/**
 * The voice worker's settings, read from the environment once at start. The
 * worker refuses to start with a list of the missing or malformed variable
 * names; it never prints a value.
 */

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
export const DEFAULT_AGENT_NAME = "aisistent-voice";
/** Azure's Serbian voice in Latin script; the assistant writes Latin. */
export const DEFAULT_AZURE_VOICE = "sr-Latn-RS-SophieNeural";

export type SttConfig =
  | { provider: "soniox"; apiKey: string; model: string }
  | { provider: "deepgram"; apiKey: string; model: string };

export type AzureConfig = { key: string; region: string; voice: string };

export type WorkerConfig = {
  /** The aisistent site, e.g. https://aisistent-jsxx.vercel.app (http only on this computer). */
  appUrl: string;
  /** Shared with the site (VOICE_AGENT_SECRET there); opens and finishes calls. */
  agentSecret: string;
  /** The name calls are dispatched to; the same VOICE_AGENT_NAME as on the site. */
  agentName: string;
  anthropicApiKey: string;
  stt: SttConfig;
  azure: AzureConfig;
};

type Env = Record<string, string | undefined>;

const value = (env: Env, name: string): string => env[name]?.trim() ?? "";
const secretLooksValid = (secret: string): boolean => secret.length > 0 && !/\s/.test(secret);

function appUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) return null;
    if (url.protocol === "https:" || (url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname))) return url.origin;
  } catch {
    // Reported below by name.
  }
  return null;
}

function livekitUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "wss:" || (url.protocol === "ws:" && LOOPBACK_HOSTS.has(url.hostname));
  } catch {
    return false;
  }
}

/** The settings, or the names of the variables to fix. */
export function workerConfig(env: Env = process.env): { config: WorkerConfig; problems: [] } | { config: null; problems: string[] } {
  const problems: string[] = [];

  // Read by the LiveKit worker itself; checked here for a clear message.
  if (!livekitUrl(value(env, "LIVEKIT_URL"))) problems.push("LIVEKIT_URL (wss://…)");
  if (!secretLooksValid(value(env, "LIVEKIT_API_KEY"))) problems.push("LIVEKIT_API_KEY");
  if (!secretLooksValid(value(env, "LIVEKIT_API_SECRET"))) problems.push("LIVEKIT_API_SECRET");

  const site = appUrl(value(env, "AISISTENT_URL"));
  if (!site) problems.push("AISISTENT_URL (https://…, without a path)");
  const agentSecret = value(env, "VOICE_AGENT_SECRET");
  if (!secretLooksValid(agentSecret) || agentSecret.length < 32) problems.push("VOICE_AGENT_SECRET (at least 32 characters, the same as on the site)");
  const agentName = value(env, "VOICE_AGENT_NAME") || DEFAULT_AGENT_NAME;
  if (!/^[a-z0-9-]{1,60}$/.test(agentName)) problems.push("VOICE_AGENT_NAME (lowercase letters, digits and hyphens)");

  const anthropicApiKey = value(env, "ANTHROPIC_API_KEY");
  if (!secretLooksValid(anthropicApiKey)) problems.push("ANTHROPIC_API_KEY");

  const provider = value(env, "STT_PROVIDER") || "soniox";
  let stt: SttConfig | null = null;
  if (provider === "soniox") {
    const apiKey = value(env, "SONIOX_API_KEY");
    if (secretLooksValid(apiKey)) stt = { provider, apiKey, model: value(env, "SONIOX_MODEL") || "stt-rt-v4" };
    else problems.push("SONIOX_API_KEY");
  } else if (provider === "deepgram") {
    const apiKey = value(env, "DEEPGRAM_API_KEY");
    if (secretLooksValid(apiKey)) stt = { provider, apiKey, model: value(env, "DEEPGRAM_MODEL") || "nova-3" };
    else problems.push("DEEPGRAM_API_KEY");
  } else {
    problems.push("STT_PROVIDER (soniox or deepgram)");
  }

  const key = value(env, "AZURE_SPEECH_KEY");
  const region = value(env, "AZURE_SPEECH_REGION");
  const voice = value(env, "AZURE_SPEECH_VOICE") || DEFAULT_AZURE_VOICE;
  if (!secretLooksValid(key)) problems.push("AZURE_SPEECH_KEY");
  if (!/^[a-z0-9]{2,40}$/.test(region)) problems.push("AZURE_SPEECH_REGION (e.g. westeurope)");
  if (!isAzureVoice(voice)) problems.push("AZURE_SPEECH_VOICE (e.g. sr-Latn-RS-SophieNeural)");

  if (problems.length > 0 || !site || !stt) return { config: null, problems };
  return { config: { appUrl: site, agentSecret, agentName, anthropicApiKey, stt, azure: { key, region, voice } }, problems: [] };
}

/** A neural voice name: a locale and a name ending in "Neural", e.g. sr-Latn-RS-SophieNeural. */
export const isAzureVoice = (voice: string): boolean => /^[a-z]{2,3}(-[A-Za-z]{2,4}){1,2}-[A-Za-z]+Neural$/.test(voice);

/** The locale part of a voice name: sr-Latn-RS-SophieNeural → sr-Latn-RS. */
export const voiceLocale = (voice: string): string => voice.slice(0, voice.lastIndexOf("-"));
