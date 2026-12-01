import assert from "node:assert/strict";
import { test } from "node:test";
import { contentSecurityPolicy } from "../../lib/security/content-security-policy.ts";
import { livekitOrigins, MAX_TEST_CALL_SECONDS, voiceConfig } from "../../lib/voice/config.ts";
import { testCallRoom, testCallToken } from "../../lib/voice/livekit.ts";
import { voiceCostMicrodollars } from "../../lib/voice/pricing.ts";
import { parseFinishReport, spokenGreeting, voiceSessionSettings } from "../../lib/voice/session.ts";
import { chooseIndustry, createEmptyOrganizationDraft } from "../../lib/workspace/templates.ts";

const SECRET = "test-voice-agent-secret-0123456789abcdef";
const env = { VOICE_ENABLED: "true", LIVEKIT_URL: "wss://aisistent-test.livekit.cloud", LIVEKIT_API_KEY: "APIkey123", LIVEKIT_API_SECRET: "secret-0123456789abcdef0123456789", VOICE_AGENT_SECRET: SECRET };

test("voice stays off unless every setting is present and well formed", () => {
  assert.equal(voiceConfig({}), null);
  assert.equal(voiceConfig({ ...env, VOICE_ENABLED: "false" }), null, "the emergency stop");
  assert.deepEqual(voiceConfig(env), { livekitUrl: "wss://aisistent-test.livekit.cloud", apiKey: "APIkey123", apiSecret: "secret-0123456789abcdef0123456789", agentSecret: SECRET, agentName: "aisistent-voice" });
  for (const bad of [{ LIVEKIT_URL: "https://x.livekit.cloud" }, { LIVEKIT_URL: "ws://x.livekit.cloud" }, { LIVEKIT_URL: "wss://x.livekit.cloud/path" }, { VOICE_AGENT_SECRET: "short" }, { LIVEKIT_API_KEY: "" }, { VOICE_AGENT_NAME: "Bad Name" }]) {
    assert.equal(voiceConfig({ ...env, ...bad }), null, JSON.stringify(bad));
  }
  assert.equal(voiceConfig({ ...env, LIVEKIT_URL: "ws://127.0.0.1:7880" })?.livekitUrl, "ws://127.0.0.1:7880", "a local LiveKit server for development");
  assert.deepEqual(livekitOrigins({ livekitUrl: "wss://aisistent-test.livekit.cloud" }), ["wss://aisistent-test.livekit.cloud", "https://aisistent-test.livekit.cloud"]);
});

test("the call token admits one person to one room for ten minutes and dispatches the voice worker", async () => {
  const config = voiceConfig(env)!;
  const token = await testCallToken(config, { sessionId: "8b6f1c2e-1111-4222-8333-444455556666", identity: "user-1", name: "Vlasnik" });
  const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
  assert.equal(claims.sub, "user-1");
  assert.deepEqual([claims.video.room, claims.video.roomJoin, claims.video.roomCreate ?? false, claims.video.roomAdmin ?? false], [testCallRoom("8b6f1c2e-1111-4222-8333-444455556666"), true, false, false]);
  assert.equal(claims.exp - claims.nbf <= 600 || claims.exp - Math.floor(Date.now() / 1000) <= 600, true);
  assert.equal(claims.roomConfig.agents[0].agentName, "aisistent-voice");
});

test("a call always opens by saying an AI answers, and its instructions are for speech", () => {
  const draft = chooseIndustry(createEmptyOrganizationDraft(), "salon", "Salon Ana");
  assert.equal(spokenGreeting(draft), "Dobar dan, dobili ste Salon Ana. Ja sam Lena, AI asistent. Kako mogu da pomognem?");
  draft.assistant = { ...draft.assistant, name: "Mila", greeting: "Zdravo, Salon Ana!" };
  assert.equal(spokenGreeting(draft), "Zdravo, Salon Ana! Ja sam Mila, AI asistent.");
  draft.assistant = { ...draft.assistant, greeting: "Dobar dan, ovde Mila, AI asistent salona Ana." };
  assert.equal(spokenGreeting(draft), "Dobar dan, ovde Mila, AI asistent salona Ana.");

  draft.assistant = { ...draft.assistant, tone: "warm", greeting: "" };
  const settings = voiceSessionSettings(draft, new Date("2026-12-01T10:00:00Z"));
  assert.equal(settings.maxSeconds, MAX_TEST_CALL_SECONDS);
  assert.ok(settings.instructions.includes("answers customers of Salon Ana on the phone"));
  assert.ok(settings.instructions.includes("This call is a test from the business's workspace"));
  assert.ok(settings.instructions.includes("a voice reads every word you write aloud"));
  assert.ok(settings.instructions.includes(`The conversation started with your greeting: "${settings.greeting}"`));
  // The warm tone keeps its words but loses its emoji on a call.
  assert.ok(settings.instructions.includes("Vidimo se!") && !/\p{Extended_Pictographic}/u.test(settings.instructions));
});

test("the worker's report is checked before anything is stored", () => {
  const good = { sessionId: "8b6f1c2e-1111-4222-8333-444455556666", messages: [{ speaker: "assistant", body: " Dobar dan. " }, { speaker: "customer", body: "" }, { speaker: "customer", body: "Radite li subotom?" }], usage: { inputTokens: 5000, outputTokens: 200, sttSeconds: 95, ttsCharacters: 640 } };
  assert.deepEqual(parseFinishReport(good)?.messages, [{ speaker: "assistant", body: "Dobar dan." }, { speaker: "customer", body: "Radite li subotom?" }]);
  for (const bad of [
    { ...good, sessionId: "x" },
    { ...good, messages: [{ speaker: "team", body: "x" }] },
    { ...good, messages: Array(201).fill({ speaker: "customer", body: "x" }) },
    { ...good, usage: { ...good.usage, sttSeconds: -1 } },
    { ...good, usage: { ...good.usage, ttsCharacters: 1.5 } },
    { ...good, usage: undefined },
    null,
  ]) assert.equal(parseFinishReport(bad), null, JSON.stringify(bad)?.slice(0, 80));
});

test("a call's estimated cost adds speech to the model's tokens, and the page may talk to LiveKit", () => {
  assert.equal(voiceCostMicrodollars("claude-haiku-5-5", { inputTokens: 10_000, outputTokens: 400, sttSeconds: 120, ttsCharacters: 800 }), 10_000 * 0.1 + 400 * 0.5 + 120 * 34 + 800 * 16);
  const policy = contentSecurityPolicy("bm9uY2U=", false, null, null, ["wss://aisistent-test.livekit.cloud", "https://aisistent-test.livekit.cloud", "javascript:alert(1)"]);
  assert.ok(policy.includes("connect-src 'self' wss://aisistent-test.livekit.cloud https://aisistent-test.livekit.cloud;"));
});
