import assert from "node:assert/strict";
import { test } from "node:test";
import { isAzureVoice, voiceLocale, workerConfig } from "../lib/config.ts";

const COMPLETE = {
  LIVEKIT_URL: "wss://example.livekit.cloud",
  LIVEKIT_API_KEY: "APIkey123",
  LIVEKIT_API_SECRET: "secret-value",
  AISISTENT_URL: "https://aisistent.example",
  VOICE_AGENT_SECRET: "a".repeat(40),
  ANTHROPIC_API_KEY: "test-anthropic",
  SONIOX_API_KEY: "test-soniox",
  AZURE_SPEECH_KEY: "test-azure",
  AZURE_SPEECH_REGION: "westeurope",
};

test("a complete environment gives Soniox and the Latin Serbian voice by default", () => {
  const { config, problems } = workerConfig(COMPLETE);
  assert.deepEqual(problems, []);
  assert.equal(config?.appUrl, "https://aisistent.example");
  assert.equal(config?.agentName, "aisistent-voice");
  assert.deepEqual(config?.stt, { provider: "soniox", apiKey: "test-soniox", model: "stt-rt-v4" });
  assert.deepEqual(config?.azure, { key: "test-azure", region: "westeurope", voice: "sr-Latn-RS-SophieNeural" });
});

test("Deepgram is chosen with STT_PROVIDER and needs its own key", () => {
  assert.deepEqual(workerConfig({ ...COMPLETE, STT_PROVIDER: "deepgram" }).problems, ["DEEPGRAM_API_KEY"]);
  const { config } = workerConfig({ ...COMPLETE, STT_PROVIDER: "deepgram", DEEPGRAM_API_KEY: "test-deepgram" });
  assert.deepEqual(config?.stt, { provider: "deepgram", apiKey: "test-deepgram", model: "nova-3" });
  assert.deepEqual(workerConfig({ ...COMPLETE, STT_PROVIDER: "whisper" }).problems, ["STT_PROVIDER (soniox or deepgram)"]);
});

test("problems name the variables and never include a value", () => {
  const { config, problems } = workerConfig({ ...COMPLETE, VOICE_AGENT_SECRET: "short-secret", AZURE_SPEECH_KEY: "", LIVEKIT_URL: "https://example.livekit.cloud" });
  assert.equal(config, null);
  assert.equal(problems.length, 3);
  assert.ok(problems.some((problem) => problem.startsWith("VOICE_AGENT_SECRET")));
  assert.ok(problems.includes("AZURE_SPEECH_KEY"));
  assert.ok(problems.some((problem) => problem.startsWith("LIVEKIT_URL")));
  assert.ok(!problems.join(" ").includes("short-secret"));
  assert.equal(workerConfig({}).problems.length, 9);
});

test("the site address must be https without a path (http only on this computer)", () => {
  for (const url of ["http://aisistent.example", "https://aisistent.example/app", "https://user:pass@aisistent.example", "https://aisistent.example/?x=1", "not a url"]) {
    assert.ok(workerConfig({ ...COMPLETE, AISISTENT_URL: url }).problems[0]?.startsWith("AISISTENT_URL"), url);
  }
  assert.equal(workerConfig({ ...COMPLETE, AISISTENT_URL: "http://127.0.0.1:4310" }).config?.appUrl, "http://127.0.0.1:4310");
  assert.equal(workerConfig({ ...COMPLETE, AISISTENT_URL: "https://aisistent.example/" }).config?.appUrl, "https://aisistent.example");
});

test("region and voice are checked before they reach a URL or SSML", () => {
  assert.ok(workerConfig({ ...COMPLETE, AZURE_SPEECH_REGION: "westeurope.evil.example" }).problems[0]?.startsWith("AZURE_SPEECH_REGION"));
  assert.ok(workerConfig({ ...COMPLETE, AZURE_SPEECH_VOICE: "sr-RS-Sophie'Neural" }).problems[0]?.startsWith("AZURE_SPEECH_VOICE"));
  assert.ok(workerConfig({ ...COMPLETE, VOICE_AGENT_NAME: "Aisistent Voice" }).problems[0]?.startsWith("VOICE_AGENT_NAME"));
  assert.ok(isAzureVoice("sr-RS-NicholasNeural"));
  assert.ok(isAzureVoice("sr-Latn-RS-SophieNeural"));
  assert.ok(!isAzureVoice("sr-Latn-RS-Sophie"));
  assert.equal(voiceLocale("sr-Latn-RS-SophieNeural"), "sr-Latn-RS");
  assert.equal(voiceLocale("sr-RS-NicholasNeural"), "sr-RS");
});
