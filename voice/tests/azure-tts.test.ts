import assert from "node:assert/strict";
import { test } from "node:test";
import { initializeLogger } from "@livekit/agents";
import { AzureTTS, azureEndpoint, ssml } from "../lib/azure-tts.ts";

const CONFIG = { key: "test-azure-key", region: "westeurope", voice: "sr-Latn-RS-SophieNeural" };
const NO_RETRY = { maxRetry: 0, retryIntervalMs: 0, timeoutMs: 5000 };
// The worker's CLI starts the logger; tests start it themselves, quietly.
initializeLogger({ pretty: false, level: "fatal" });

test("SSML names the voice and its locale and escapes the text", () => {
  assert.equal(
    ssml(`Radimo 9–17h & subotom <do 14h>, "Lana's"`, "sr-Latn-RS-SophieNeural"),
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='sr-Latn-RS'><voice name='sr-Latn-RS-SophieNeural'>Radimo 9–17h &amp; subotom &lt;do 14h&gt;, &quot;Lana&apos;s&quot;</voice></speak>`,
  );
  assert.equal(azureEndpoint("westeurope"), "https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1");
});

test("synthesis sends one SSML request and turns the PCM into 24 kHz frames, the last one final", async () => {
  const requests: Array<{ url: string; init: RequestInit }> = [];
  const pcm = new Uint8Array(24_000 * 2 * 0.5); // half a second of 16-bit mono audio
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    requests.push({ url: String(url), init: init ?? {} });
    return new Response(pcm);
  }) as typeof fetch;
  const voice = new AzureTTS(CONFIG, fetchImpl);
  assert.equal(voice.sampleRate, 24_000);
  assert.equal(voice.capabilities.streaming, false);

  const frames = [];
  for await (const audio of voice.synthesize("Dobar dan.", NO_RETRY)) frames.push(audio);
  assert.equal(requests.length, 1);
  const headers = requests[0].init.headers as Record<string, string>;
  assert.equal(requests[0].url, "https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1");
  assert.equal(headers["Ocp-Apim-Subscription-Key"], "test-azure-key");
  assert.equal(headers["X-Microsoft-OutputFormat"], "raw-24khz-16bit-mono-pcm");
  assert.equal(requests[0].init.redirect, "error");
  assert.match(String(requests[0].init.body), /<voice name='sr-Latn-RS-SophieNeural'>Dobar dan\.<\/voice>/);

  assert.ok(frames.length > 1);
  const samples = frames.reduce((total, audio) => total + audio.frame.samplesPerChannel, 0);
  assert.equal(samples, 12_000);
  assert.ok(frames.every((audio) => audio.frame.sampleRate === 24_000));
  assert.deepEqual(frames.map((audio) => audio.final), [...frames.slice(1).map(() => false), true]);
  await voice.close();
});

test("an Azure refusal surfaces as a TTS error without the response body", async () => {
  const fetchImpl = (async () => new Response("secret echo", { status: 401 })) as typeof fetch;
  const voice = new AzureTTS(CONFIG, fetchImpl);
  const errors: Error[] = [];
  voice.on("error", (event) => errors.push(event.error as Error));
  const frames = [];
  try {
    for await (const audio of voice.synthesize("Dobar dan.", NO_RETRY)) frames.push(audio);
  } catch (cause) {
    errors.push(cause as Error);
  }
  assert.equal(frames.length, 0);
  assert.ok(errors.length > 0);
  assert.match(errors[0].message, /HTTP 401/);
  assert.ok(errors.every((error) => !error.message.includes("secret echo")));
  await voice.close();
});
