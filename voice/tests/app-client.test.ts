import assert from "node:assert/strict";
import { test } from "node:test";
import { finishCall, openCall, parseCallSettings } from "../lib/app-client.ts";
import { workerConfig } from "../lib/config.ts";

const { config } = workerConfig({
  LIVEKIT_URL: "wss://example.livekit.cloud",
  LIVEKIT_API_KEY: "APIkey123",
  LIVEKIT_API_SECRET: "secret-value",
  AISISTENT_URL: "https://aisistent.example",
  VOICE_AGENT_SECRET: "s".repeat(40),
  ANTHROPIC_API_KEY: "test-anthropic",
  SONIOX_API_KEY: "test-soniox",
  AZURE_SPEECH_KEY: "test-azure",
  AZURE_SPEECH_REGION: "westeurope",
});
if (!config) throw new Error("test configuration");

const SESSION = "0b5c3f4e-8a7d-4c21-9f11-2d3e4f5a6b7c";
const SETTINGS = { greeting: "Dobar dan, dobili ste Salon Lana. Ja sam Lena, AI asistent.", instructions: "Ti si Lena.", assistantName: "Lena", maxSeconds: 300, model: "claude-haiku-5-5" };

type Call = { url: string; init: RequestInit };
function fakeFetch(responses: Array<Response | Error>): { fetch: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = responses.shift();
    if (!next) throw new Error("no more responses");
    if (next instanceof Error) throw next;
    return next;
  }) as typeof fetch;
  return { fetch: fetchImpl, calls };
}

test("openCall sends the session with the secret, refuses redirects and returns the settings", async () => {
  const { fetch, calls } = fakeFetch([Response.json(SETTINGS)]);
  assert.deepEqual(await openCall(config, SESSION, fetch), SETTINGS);
  assert.equal(calls[0].url, "https://aisistent.example/api/voice/session/");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.redirect, "error");
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, `Bearer ${"s".repeat(40)}`);
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), { sessionId: SESSION });
});

test("openCall returns null for an unknown session and throws on other errors", async () => {
  assert.equal(await openCall(config, SESSION, fakeFetch([Response.json({ error: "unavailable" }, { status: 404 })]).fetch), null);
  await assert.rejects(openCall(config, SESSION, fakeFetch([Response.json({ error: "unauthorized" }, { status: 401 })]).fetch), /HTTP 401/);
});

test("settings from the site are checked before they reach a provider", () => {
  assert.deepEqual(parseCallSettings(SETTINGS), SETTINGS);
  assert.equal(parseCallSettings({ ...SETTINGS, model: "gpt-5" }), null);
  assert.equal(parseCallSettings({ ...SETTINGS, maxSeconds: 99999 }), null);
  assert.equal(parseCallSettings({ ...SETTINGS, greeting: "  " }), null);
  assert.equal(parseCallSettings({ ...SETTINGS, instructions: 42 }), null);
  assert.equal(parseCallSettings(null), null);
});

const REPORT = { sessionId: SESSION, messages: [{ speaker: "assistant" as const, body: "Dobar dan." }, { speaker: "customer" as const, body: "Da li radite subotom?" }], usage: { inputTokens: 900, outputTokens: 40, sttSeconds: 12, ttsCharacters: 60 } };

test("finishCall posts the report once when the site stores it", async () => {
  const { fetch, calls } = fakeFetch([Response.json({ conversationId: "c" })]);
  assert.equal(await finishCall(config, REPORT, fetch, []), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://aisistent.example/api/voice/finish/");
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), REPORT);
});

test("finishCall retries a failed connection or server error, but not a refusal", async () => {
  const retried = fakeFetch([new TypeError("fetch failed"), new Response("", { status: 503 }), Response.json({ conversationId: "c" })]);
  assert.equal(await finishCall(config, REPORT, retried.fetch, [0, 0]), true);
  assert.equal(retried.calls.length, 3);

  const refused = fakeFetch([Response.json({ error: "unavailable" }, { status: 404 })]);
  assert.equal(await finishCall(config, REPORT, refused.fetch, [0, 0]), false);
  assert.equal(refused.calls.length, 1);

  const down = fakeFetch([new TypeError("fetch failed"), new TypeError("fetch failed"), new TypeError("fetch failed")]);
  assert.equal(await finishCall(config, REPORT, down.fetch, [0, 0]), false);
  assert.equal(down.calls.length, 3);
});
