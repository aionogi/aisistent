import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { PoolClient } from "pg";
import { withOrganization } from "../../lib/db/context.ts";
import { listConversations } from "../../lib/db/conversations.ts";
import { createOrganization, provisionUser, saveWorkspace } from "../../lib/db/repositories.ts";
import { listRequests } from "../../lib/db/requests.ts";
import { finishVoiceSession, openVoiceSession, recordVoiceRequest, recordVoiceUsage, startVoiceSession, voiceSessionTranscript, VoiceSessionError } from "../../lib/db/voice.ts";
import { startTestDatabase, type TestDatabase } from "./harness.ts";

let db: TestDatabase;
let ana: string, mila: string, org: string;

before(async () => {
  db = await startTestDatabase();
  ana = await provisionUser(db.appPool, { subject: "mock|ana", email: "ana@example.test", displayName: "Ana" });
  mila = await provisionUser(db.appPool, { subject: "mock|mila", email: "mila@example.test", displayName: "Mila" });
  org = await createOrganization(db.appPool, ana, "Salon Ana");
  await db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [org, mila]);
  await as(ana, (client) => saveWorkspace(client, { config: { business: { name: "Salon Ana" } }, knowledge: [{ id: "k1", question: "Parking?", answer: "Iza zgrade." }], expectedRevision: 0 }));
});
after(async () => { await db?.stop(); });

function as<T>(userId: string, work: (client: PoolClient) => Promise<T>) {
  return withOrganization(db.appPool, { userId, organizationId: org }, work);
}
const unavailable = (error: unknown) => error instanceof VoiceSessionError && error.code === "unavailable";
const call = [{ speaker: "assistant" as const, body: "Dobar dan, ovde Lena, AI asistent." }, { speaker: "customer" as const, body: "Imate li parking?" }, { speaker: "assistant" as const, body: "Da, iza zgrade." }];

test("an editor starts a test call; the worker opens it once and gets the firm's data", async () => {
  await assert.rejects(as(mila, (client) => startVoiceSession(client)), /editor_required/);
  const id = await as(ana, (client) => startVoiceSession(client));
  const opened = await openVoiceSession(db.appPool, id);
  assert.equal(opened?.organizationId, org);
  assert.deepEqual(opened?.config, { business: { name: "Salon Ana" } });
  assert.deepEqual(opened?.knowledge.map((entry) => entry.answer), ["Iza zgrade."]);
  assert.equal(await openVoiceSession(db.appPool, id), null, "a second open gets nothing");
  assert.equal(await openVoiceSession(db.appPool, "00000000-0000-4000-8000-000000000000"), null);
});

test("an expired session cannot be opened", async () => {
  const id = await as(ana, (client) => startVoiceSession(client));
  await db.admin.query("UPDATE app.voice_sessions SET expires_at = now() - interval '1 second' WHERE id = $1", [id]);
  assert.equal(await openVoiceSession(db.appPool, id), null);
});

test("finishing stores the call as a 'Probni poziv' conversation once, and an unopened or old session refuses", async () => {
  const id = await as(ana, (client) => startVoiceSession(client));
  await assert.rejects(finishVoiceSession(db.appPool, id, call), unavailable, "not opened yet");
  await openVoiceSession(db.appPool, id);
  await assert.rejects(finishVoiceSession(db.appPool, id, [{ speaker: "team", body: "x" }] as never), (error) => error instanceof VoiceSessionError && error.code === "invalid");
  const conversation = await finishVoiceSession(db.appPool, id, call);
  assert.ok(conversation);
  await assert.rejects(finishVoiceSession(db.appPool, id, call), unavailable, "finished once");
  const stored = (await as(mila, (client) => listConversations(client))).find((row) => row.id === conversation)!;
  assert.deepEqual([stored.channel, stored.summary], ["test_call", "Imate li parking?"]);
  assert.deepEqual((await voiceSessionTranscript(db.appPool, id))?.map((message) => message.body), call.map((message) => message.body));

  const silent = await as(ana, (client) => startVoiceSession(client));
  await openVoiceSession(db.appPool, silent);
  assert.equal(await finishVoiceSession(db.appPool, silent, []), null, "nothing said, nothing stored");

  const old = await as(ana, (client) => startVoiceSession(client));
  await openVoiceSession(db.appPool, old);
  await db.admin.query("UPDATE app.voice_sessions SET opened_at = now() - interval '2 hours' WHERE id = $1", [old]);
  await assert.rejects(finishVoiceSession(db.appPool, old, call), unavailable);
});

test("usage counts toward the daily total, and a finished call records a request for the team", async () => {
  const id = await as(ana, (client) => startVoiceSession(client));
  await assert.rejects(recordVoiceUsage(db.appPool, id, { inputTokens: 1, outputTokens: 1, costMicrodollars: 1 }), unavailable, "not opened");
  await openVoiceSession(db.appPool, id);
  await db.admin.query("DELETE FROM app.assistant_daily_spend");
  await recordVoiceUsage(db.appPool, id, { inputTokens: 3000, outputTokens: 120, costMicrodollars: 9000 });
  const spend = await db.admin.query("SELECT requests, cost_microdollars::int AS cost FROM app.assistant_daily_spend");
  assert.deepEqual(spend.rows, [{ requests: 1, cost: 9000 }]);

  await assert.rejects(recordVoiceRequest(db.appPool, id, { kind: "callback", name: "Jovan", phone: "064 111 2222", details: "Poziv.", preferred_time: null }), unavailable, "not finished");
  await finishVoiceSession(db.appPool, id, [{ speaker: "customer", body: "Jovan, 064 111 2222, pozovite me." }, { speaker: "assistant", body: "U redu." }]);
  await recordVoiceRequest(db.appPool, id, { kind: "callback", name: "Jovan", phone: "064 111 2222", details: "Poziv.", preferred_time: null });
  assert.ok((await as(mila, (client) => listRequests(client))).some((request) => request.customerName === "Jovan"));
});

test("the runtime cannot read or change sessions directly", async () => {
  await assert.rejects(db.appPool.query("SELECT * FROM app.voice_sessions"), /permission denied/);
  await assert.rejects(as(ana, (client) => client.query("UPDATE app.voice_sessions SET opened_at = NULL")), /permission denied/);
});
