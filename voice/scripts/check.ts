import { workerConfig } from "../lib/config.ts";

/**
 * `npm run check`: confirms the settings before the first call, without
 * printing any value. It checks that every variable is present, that the
 * site accepts VOICE_AGENT_SECRET, and that the Azure key and region work and
 * offer the chosen voice. LiveKit, Anthropic and speech-to-text keys are
 * checked by the first call itself.
 */

const { config, problems } = workerConfig();
if (!config) {
  console.error(`Missing or malformed: ${problems.join(", ")}`);
  process.exit(1);
}
console.log("Settings: all present.");
let failed = false;

// An invalid session id is refused with 400 only after the secret is accepted.
try {
  const response = await fetch(`${config.appUrl}/api/voice/session/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.agentSecret}`, "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: "check" }),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  await response.body?.cancel();
  if (response.status === 400) console.log("Site: reachable, and it accepts VOICE_AGENT_SECRET.");
  else if (response.status === 401) { failed = true; console.error("Site: VOICE_AGENT_SECRET differs from the one on the site."); }
  else if (response.status === 503) { failed = true; console.error("Site: the voice test call is off there (VOICE_ENABLED, LiveKit values, VOICE_AGENT_SECRET and the AI assistant must all be set in Vercel)."); }
  else { failed = true; console.error(`Site: unexpected HTTP ${response.status}.`); }
} catch {
  failed = true;
  console.error("Site: could not be reached at AISISTENT_URL.");
}

try {
  const response = await fetch(`https://${config.azure.region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, {
    headers: { "Ocp-Apim-Subscription-Key": config.azure.key },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) {
    const voices = await response.json() as Array<{ ShortName?: string }>;
    const serbian = voices.map((voice) => voice.ShortName ?? "").filter((name) => name.startsWith("sr-"));
    if (serbian.includes(config.azure.voice)) console.log(`Azure: key and region work; ${config.azure.voice} is available.`);
    else { failed = true; console.error(`Azure: ${config.azure.voice} is not offered in this region. Serbian voices there: ${serbian.join(", ") || "none"}.`); }
  } else {
    await response.body?.cancel();
    failed = true;
    console.error(`Azure: HTTP ${response.status} (${response.status === 401 ? "wrong key or region" : "see the Azure portal"}).`);
  }
} catch {
  failed = true;
  console.error("Azure: could not be reached; check AZURE_SPEECH_REGION.");
}

process.exit(failed ? 1 : 0);
