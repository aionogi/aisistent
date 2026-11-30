import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { PoolClient } from "pg";
import { appendTestMessages } from "../../lib/db/assistant.ts";
import { withOrganization } from "../../lib/db/context.ts";
import { deleteConversation, listConversations } from "../../lib/db/conversations.ts";
import { createOrganization, provisionUser } from "../../lib/db/repositories.ts";
import { countOpenRequests, listRequests, recordSiteChatRequest, recordTestRequest, setRequestStatus } from "../../lib/db/requests.ts";
import { appendSiteMessages, setSiteChat } from "../../lib/db/site-chat.ts";
import { exportOrganization } from "../../lib/db/team.ts";
import type { CustomerRequest } from "../../lib/assistant/requests.ts";
import { newVisitorToken, visitorTokenHash } from "../../lib/site-chat/token.ts";
import { startTestDatabase, type TestDatabase } from "./harness.ts";

let db: TestDatabase;
let ana: string, mila: string, stranger: string;
let org: string, otherOrg: string, widget: string;

before(async () => {
  db = await startTestDatabase();
  ana = await provisionUser(db.appPool, { subject: "mock|ana", email: "ana@example.test", displayName: "Ana" });
  mila = await provisionUser(db.appPool, { subject: "mock|mila", email: "mila@example.test", displayName: "Mila" });
  stranger = await provisionUser(db.appPool, { subject: "mock|stranger", email: "stranger@example.test", displayName: "Stranger" });
  org = await createOrganization(db.appPool, ana, "Salon Ana");
  otherOrg = await createOrganization(db.appPool, stranger, "Druga firma");
  await db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [org, mila]);
  widget = await as(ana, (client) => setSiteChat(client, { enabled: true, allowedOrigins: [], dailyMessageLimit: 300 }));
});
after(async () => { await db?.stop(); });

function as<T>(userId: string, work: (client: PoolClient) => Promise<T>, organizationId = org) {
  return withOrganization(db.appPool, { userId, organizationId }, work);
}
const request = (overrides: Partial<CustomerRequest> = {}): CustomerRequest => ({ kind: "appointment", name: "Marko Marković", phone: "064 123 4567", details: "Želi zamenu guma.", preferred_time: "sutra u 10", ...overrides });
const exchange = (question: string, answer: string) => [{ speaker: "customer" as const, body: question }, { speaker: "assistant" as const, body: answer }];

async function visitor(): Promise<Buffer> {
  const hash = visitorTokenHash(newVisitorToken())!;
  await appendSiteMessages(db.appPool, widget, hash, 0, exchange("Može termin sutra u 10? Marko, 064 123 4567", "Može, tim će potvrditi."), { offTopic: false, end: false });
  return hash;
}

test("a visitor's request is recorded once per conversation, and the conversation shows the customer and goes to the team", async () => {
  const hash = await visitor();
  await recordSiteChatRequest(db.appPool, widget, hash, request());
  // A later turn updates the same request instead of adding another.
  await recordSiteChatRequest(db.appPool, widget, hash, request({ details: "Želi zamenu guma i balansiranje." }));
  const [stored, ...rest] = await as(mila, (client) => listRequests(client));
  assert.equal(rest.length, 0);
  assert.deepEqual([stored.kind, stored.customerName, stored.customerPhone, stored.details, stored.preferredTime, stored.status], ["appointment", "Marko Marković", "064 123 4567", "Želi zamenu guma i balansiranje.", "sutra u 10", "open"]);
  const conversation = (await as(mila, (client) => listConversations(client))).find((row) => row.id === stored.conversationId)!;
  assert.deepEqual([conversation.customerName, conversation.customerContact, conversation.outcome], ["Marko Marković", "064 123 4567", "handoff"]);
  assert.equal(await as(mila, (client) => countOpenRequests(client)), 1);
});

test("requests are checked again in the database, and an unknown or foreign visitor records nothing", async () => {
  const hash = await visitor();
  for (const bad of [request({ kind: "spam" as never }), request({ name: " " }), request({ phone: "123" }), request({ details: "x".repeat(501) }), request({ preferred_time: "x".repeat(121) })]) {
    await assert.rejects(recordSiteChatRequest(db.appPool, widget, hash, bad), /invalid_request/);
  }
  await assert.rejects(recordSiteChatRequest(db.appPool, widget, visitorTokenHash(newVisitorToken())!, request()), /site_chat_unavailable/);
  const otherWidget = await as(stranger, (client) => setSiteChat(client, { enabled: true, allowedOrigins: [], dailyMessageLimit: 300 }), otherOrg);
  await assert.rejects(recordSiteChatRequest(db.appPool, otherWidget, hash, request()), /site_chat_unavailable/);
  assert.equal((await as(stranger, (client) => listRequests(client), otherOrg)).length, 0);
});

test("test conversations record requests only for owners and admins, and only on their own test conversations", async () => {
  const id = await as(ana, (client) => appendTestMessages(client, null, exchange("Pozovite me, Ana 061 555 444", "U redu.")));
  await as(ana, (client) => recordTestRequest(client, id, request({ kind: "callback", name: "Ana", phone: "061 555 444", preferred_time: null })));
  const stored = (await as(ana, (client) => listRequests(client))).find((row) => row.conversationId === id);
  assert.deepEqual([stored?.kind, stored?.preferredTime], ["callback", null]);
  await assert.rejects(as(mila, (client) => recordTestRequest(client, id, request())), /editor_required/);
  const visitorConversation = (await as(ana, (client) => listConversations(client))).find((row) => row.channel === "web")!;
  await assert.rejects(as(ana, (client) => recordTestRequest(client, visitorConversation.id, request())), /conversation_not_found/);
  await assert.rejects(as(stranger, (client) => recordTestRequest(client, id, request()), otherOrg), /conversation_not_found/);
});

test("any member marks a request done or open again; it is recorded, and nobody outside changes it", async () => {
  const [first] = await as(ana, (client) => listRequests(client));
  assert.equal(await as(mila, (client) => setRequestStatus(client, first.id, "done")), true);
  assert.equal(await as(mila, (client) => setRequestStatus(client, first.id, "done")), false, "already done");
  const done = (await as(ana, (client) => listRequests(client))).find((row) => row.id === first.id)!;
  assert.equal(done.status, "done");
  assert.ok(done.handledAt);
  assert.equal(await as(ana, (client) => setRequestStatus(client, first.id, "open")), true);
  assert.equal((await as(ana, (client) => listRequests(client))).find((row) => row.id === first.id)?.handledAt, null);
  assert.equal(await as(stranger, (client) => setRequestStatus(client, first.id, "done"), otherOrg), false);
  await assert.rejects(as(ana, (client) => setRequestStatus(client, first.id, "deleted" as never)), /invalid_status/);
  const { rows } = await db.admin.query("SELECT action FROM app.audit_events WHERE organization_id = $1 AND action LIKE 'request.%' ORDER BY id", [org]);
  assert.deepEqual(rows.map((row) => row.action), ["request.done", "request.reopen"]);
});

test("the runtime cannot write requests directly, the export holds them, and deleting the conversation removes its request", async () => {
  await assert.rejects(as(ana, (client) => client.query("INSERT INTO app.customer_requests (organization_id, conversation_id, kind, customer_name, customer_phone, details) SELECT organization_id, id, 'other', 'X', '0641234567', 'x' FROM app.conversations LIMIT 1")), /permission denied/);
  await assert.rejects(as(ana, (client) => client.query("UPDATE app.customer_requests SET status = 'done'")), /permission denied/);
  await assert.rejects(as(ana, (client) => client.query("SELECT app.upsert_customer_request(app.current_organization_id(), gen_random_uuid(), '{}'::jsonb)")), /permission denied/);
  assert.equal((await db.appPool.query("SELECT 1 FROM app.customer_requests")).rowCount, 0, "outside an organization nothing is visible");

  const document = await as(ana, (client) => exportOrganization(client)) as { requests: Array<{ customerName: string; status: string }> };
  assert.ok(document.requests.some((item) => item.customerName === "Marko Marković"));

  const [stored] = await as(ana, (client) => listRequests(client));
  await as(ana, (client) => deleteConversation(client, stored.conversationId));
  assert.ok(!(await as(ana, (client) => listRequests(client))).some((row) => row.id === stored.id));
});
