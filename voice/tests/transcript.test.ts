import assert from "node:assert/strict";
import { test } from "node:test";
import { callUsage, sessionIdFromRoom, Transcript } from "../lib/transcript.ts";

test("only test-call rooms with a session id are answered", () => {
  assert.equal(sessionIdFromRoom("test-call-0B5C3F4E-8A7D-4C21-9F11-2D3E4F5A6B7C"), "0b5c3f4e-8a7d-4c21-9f11-2d3e4f5a6b7c");
  assert.equal(sessionIdFromRoom("test-call-not-a-uuid"), null);
  assert.equal(sessionIdFromRoom("support-0b5c3f4e-8a7d-4c21-9f11-2d3e4f5a6b7c"), null);
  assert.equal(sessionIdFromRoom(undefined), null);
});

test("the transcript keeps the caller's and assistant's words, trimmed, in order", () => {
  const transcript = new Transcript();
  transcript.add("assistant", " Dobar dan, ja sam Lena. ");
  transcript.add("system", "instructions");
  transcript.add("user", "   ");
  transcript.add("user", "Da li radite subotom?");
  transcript.add("assistant", undefined);
  assert.deepEqual(transcript.messages(), [
    { speaker: "assistant", body: "Dobar dan, ja sam Lena." },
    { speaker: "customer", body: "Da li radite subotom?" },
  ]);
});

test("the transcript stays within what the site accepts", () => {
  const transcript = new Transcript();
  transcript.add("user", "a".repeat(5000));
  for (let index = 0; index < 250; index += 1) transcript.add("assistant", `odgovor ${index}`);
  const messages = transcript.messages();
  assert.equal(messages.length, 200);
  assert.equal(messages[0].body.length, 4000);
  assert.ok(messages[0].body.endsWith("…"));
});

test("usage totals add up each provider's summary", () => {
  assert.deepEqual(callUsage([
    { type: "llm_usage", inputTokens: 1200, outputTokens: 80 },
    { type: "llm_usage", inputTokens: 300, outputTokens: 20 },
    { type: "stt_usage", audioDurationMs: 12_400 },
    { type: "tts_usage", charactersCount: 230 },
    { type: "eot_usage" },
    { inputTokens: 5 },
  ]), { inputTokens: 1500, outputTokens: 100, sttSeconds: 13, ttsCharacters: 230 });
  assert.deepEqual(callUsage([]), { inputTokens: 0, outputTokens: 0, sttSeconds: 0, ttsCharacters: 0 });
  assert.deepEqual(callUsage([{ type: "llm_usage", inputTokens: -4, outputTokens: Number.NaN }]), { inputTokens: 0, outputTokens: 0, sttSeconds: 0, ttsCharacters: 0 });
});
