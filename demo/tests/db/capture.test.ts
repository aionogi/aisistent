import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { captureTestRequest, captureVisitorRequest } from "../../lib/assistant/capture.ts";
import type { AssistantConfig } from "../../lib/assistant/config.ts";
import { appendTestMessages } from "../../lib/db/assistant.ts";
import { withOrganization } from "../../lib/db/context.ts";
import { createOrganization, provisionUser } from "../../lib/db/repositories.ts";
import { listRequests } from "../../lib/db/requests.ts";
import { appendSiteMessages, setSiteChat } from "../../lib/db/site-chat.ts";
import { newVisitorToken, visitorTokenHash } from "../../lib/site-chat/token.ts";
import { startMockAnthropic, type MockAnthropic, type MockRequest } from "../support/mock-anthropic.ts";
import { startTestDatabase, type TestDatabase } from "./harness.ts";

let db: TestDatabase;
let mock: MockAnthropic;
let owner: string, member: string, org: string, widget: string;

before(async () => {
  db = await startTestDatabase();
  mock = await startMockAnthropic(4598);
  owner = await provisionUser(db.appPool, { subject: "mock|ana", email: "ana@example.test", displayName: "Ana" });
  member = await provisionUser(db.appPool, { subject: "mock|mila", email: "mila@example.test", displayName: "Mila" });
  org = await createOrganization(db.appPool, owner, "Salon Ana");
  await db.admin.query("INSERT INTO app.memberships (organization_id, user_id, role) VALUES ($1, $2, 'member')", [org, member]);
  widget = await withOrganization(db.appPool, { userId: owner, organizationId: org }, (client) => setSiteChat(client, { enabled: true, allowedOrigins: [], dailyMessageLimit: 300 }));
});
after(async () => {
  await mock?.stop();
  await db?.stop();
});
beforeEach(async () => {
  await db.admin.query("DELETE FROM app.assistant_daily_spend");
  mock.respond(null);
});

const config = (): AssistantConfig => ({ apiKey: "test-only-anthropic-key", model: "claude-haiku-5-5", dailyBudgetMicrodollars: 1_000_000, baseURL: mock.url });
const extraction = (request: unknown) => (incoming: MockRequest) => (incoming.body.output_config as { format?: unknown } | undefined)?.format
  ? { text: JSON.stringify({ request }), inputTokens: 700, outputTokens: 30 }
  : { text: "?" };
const exchange = (question: string, answer: string) => [{ speaker: "customer" as const, body: question }, { speaker: "assistant" as const, body: answer }];
const requests = () => withOrganization(db.appPool, { userId: owner, organizationId: org }, (client) => listRequests(client));
const spend = async () => Number((await db.admin.query("SELECT coalesce(sum(requests), 0) AS n FROM app.assistant_daily_spend")).rows[0].n);

async function visitorSaying(text: string): Promise<string> {
  const token = newVisitorToken();
  await appendSiteMessages(db.appPool, widget, visitorTokenHash(token)!, 0, exchange(text, "Hvala, tim će vas kontaktirati."), { offTopic: false, end: false });
  return token;
}

test("a visitor who left a name and phone gets a request, read from the stored conversation", async () => {
  const token = await visitorSaying("Može termin za šišanje u petak? Jelena, 063 222 3333");
  mock.respond(extraction({ kind: "appointment", name: "Jelena", phone: "063 222 3333", details: "Šišanje.", preferred_time: "u petak" }));
  const start = mock.requests.length;
  const captured = await captureVisitorRequest({ pool: db.appPool, config: config() }, { publicId: widget, token });
  assert.equal(captured?.name, "Jelena");
  const sent = mock.requests[start].body;
  assert.ok(String(sent.messages[0].content).includes("Customer: Može termin za šišanje u petak? Jelena, 063 222 3333"));
  assert.ok((await requests()).some((request) => request.customerName === "Jelena" && request.preferredTime === "u petak"));
  assert.equal(await spend(), 1, "the extraction counts toward the daily spending");
});

test("no phone number means no provider request; a made-up number or a spent budget records nothing", async () => {
  const before = mock.requests.length;
  const quiet = await visitorSaying("Radite li subotom?");
  assert.equal(await captureVisitorRequest({ pool: db.appPool, config: config() }, { publicId: widget, token: quiet }), null);
  assert.equal(mock.requests.length, before);

  const token = await visitorSaying("Pozovite me, Petar 064 777 8888");
  mock.respond(extraction({ kind: "callback", name: "Petar", phone: "065 000 1111", details: "Poziv.", preferred_time: null }));
  assert.equal(await captureVisitorRequest({ pool: db.appPool, config: config() }, { publicId: widget, token }), null);
  assert.ok(!(await requests()).some((request) => request.customerName === "Petar"));

  // The made-up number still cost a request, so today's row exists already.
  await db.admin.query("INSERT INTO app.assistant_daily_spend (usage_day, cost_microdollars) VALUES ((now() AT TIME ZONE 'UTC')::date, 2000000) ON CONFLICT (usage_day) DO UPDATE SET cost_microdollars = 2000000");
  const count = mock.requests.length;
  assert.equal(await captureVisitorRequest({ pool: db.appPool, config: config() }, { publicId: widget, token }), null);
  assert.equal(mock.requests.length, count, "no request once the budget is spent");
  assert.equal(await captureVisitorRequest({ pool: db.appPool, config: null }, { publicId: widget, token }), null);
});

test("a provider failure is logged and swallowed: the customer already has the reply", async () => {
  const token = await visitorSaying("Zovem se Ivana, 062 333 4444, imam žalbu.");
  mock.respond(() => ({ status: 500 }));
  assert.equal(await captureVisitorRequest({ pool: db.appPool, config: config() }, { publicId: widget, token }), null);
  assert.ok(!(await requests()).some((request) => request.customerName === "Ivana"));
});

test("an owner's test conversation records a request; a member's context records nothing", async () => {
  const scope = { userId: owner, organizationId: org };
  const id = await withOrganization(db.appPool, scope, (client) => appendTestMessages(client, null, exchange("Žalba: auto kuca. Nikola, 061 444 5555", "Prosleđujem timu.")));
  mock.respond(extraction({ kind: "complaint", name: "Nikola", phone: "061 444 5555", details: "Auto kuca posle servisa.", preferred_time: null }));
  assert.equal((await captureTestRequest({ pool: db.appPool, config: config(), ...scope }, id))?.kind, "complaint");
  assert.ok((await requests()).some((request) => request.conversationId === id));

  const other = await withOrganization(db.appPool, scope, (client) => appendTestMessages(client, null, exchange("Marija, 060 111 2222, pozovite me", "U redu.")));
  assert.equal(await captureTestRequest({ pool: db.appPool, config: config(), userId: member, organizationId: org }, other), null);
  assert.ok(!(await requests()).some((request) => request.conversationId === other));
});
